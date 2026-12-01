import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  ImageBackground,
  Switch,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';
import Transition, {
  useScreenAnimation,
  useScreenState,
} from 'react-native-screen-transitions';
import { useAuth } from '../src/context/AuthContext';
import { api, VaultCategory, formatBytes } from '../src/services/api';
import { CATEGORY_IMAGES, CATEGORY_ORDER } from '../src/constants/categories';
import { DatePickerField } from '../src/components/DatePickerField';
import {
  CloudSyncStatus,
  CloudUploadTransition,
} from '../src/components/CloudUploadTransition';
import { encryptFileForUpload } from '../src/services/e2eeService';
import { getUserFriendlyError } from '../src/services/userFriendlyError';

interface SelectedFile {
  uri: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  isImage: boolean;
}

const DOC_TYPE_OPTIONS = [
  { key: 'PASSPORT', label: 'Passport', icon: 'book-outline' },
  { key: 'ID_CARD', label: 'ID Card', icon: 'id-card-outline' },
  { key: 'INSURANCE', label: 'Insurance', icon: 'shield-checkmark-outline' },
  { key: 'TAX', label: 'Finance', icon: 'cash-outline' },
  { key: 'MEDICAL', label: 'Medical', icon: 'fitness-outline' },
  { key: 'LEGAL', label: 'Legal', icon: 'document-text-outline' },
  { key: 'TRAVEL', label: 'Visa / Travel', icon: 'airplane-outline' },
  { key: 'OTHER', label: 'Other', icon: 'pricetag-outline' },
];

function computeFutureIsoDate(yearsToAdd: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + yearsToAdd);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function UploadSheetScreen() {
  const router = useRouter();
  const { categoryId: initialCategoryId } = useLocalSearchParams<{ categoryId?: string }>();
  const insets = useSafeAreaInsets();
  const { token, refreshReminderBadge } = useAuth();
  const { snapTo } = useScreenState();
  const screenAnimation = useScreenAnimation();

  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [selectedFile, setSelectedFile] = useState<SelectedFile | null>(null);
  const [sha256Preview, setSha256Preview] = useState<string>('');
  const [displayName, setDisplayName] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const [selectedTypeKey, setSelectedTypeKey] = useState('PASSPORT');
  const [customDocType, setCustomDocType] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [description, setDescription] = useState('');
  const [e2eeEnabled, setE2eeEnabled] = useState(true);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState('');
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [uploadedDocId, setUploadedDocId] = useState<string | null>(null);
  const [uploadedDocTitle, setUploadedDocTitle] = useState('');
  const [syncError, setSyncError] = useState('');

  const topSafePadding = Math.max(insets.top + 6, 36);

  // Smoothly grows top padding as sheet expands from half-screen (0.56) -> full-screen (1.0)
  const topInsetSpacerStyle = useAnimatedStyle(() => {
    const progress = screenAnimation.value.progress;
    const height = interpolate(
      progress,
      [0.56, 1],
      [6, topSafePadding],
      Extrapolation.CLAMP
    );
    return { height };
  }, [topSafePadding]);

  // Subtle pull-up hint visible in half-screen state, fades away cleanly on expand
  const pullHintAnimatedStyle = useAnimatedStyle(() => {
    const progress = screenAnimation.value.progress;
    const opacity = interpolate(progress, [0.56, 0.82], [1, 0], Extrapolation.CLAMP);
    const maxHeight = interpolate(progress, [0.56, 0.86], [36, 0], Extrapolation.CLAMP);
    return {
      opacity,
      maxHeight,
      overflow: 'hidden',
    };
  });

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      api.getCategories(token).then((list) => {
        setCategories(list);
        if (initialCategoryId && list.some((c) => c.id === initialCategoryId)) {
          setSelectedCategoryId(initialCategoryId);
        } else if (list.length > 0 && !selectedCategoryId) {
          setSelectedCategoryId(list[0].id);
        }
      });
    }, [token, initialCategoryId])
  );

  const orderedCategories = useMemo(() => {
    return [...categories].sort((a, b) => {
      const iA = CATEGORY_ORDER.indexOf(a.slug);
      const iB = CATEGORY_ORDER.indexOf(b.slug);
      return (iA === -1 ? 99 : iA) - (iB === -1 ? 99 : iB);
    });
  }, [categories]);

  const computeSha256 = async (uri: string): Promise<string | undefined> => {
    if (Platform.OS === 'web') return undefined;
    try {
      const file = new File(uri);
      return await file.digest('SHA-256');
    } catch {
      return undefined;
    }
  };

  const applySelectedFile = async (file: SelectedFile) => {
    setSelectedFile(file);
    const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
    if (!displayName.trim()) {
      setDisplayName(baseName || 'Scanned Document');
    }
    setSha256Preview('');
    // Smoothly expand to full-screen once a document is picked so classification is immediately ready
    snapTo(1);
    const hash = await computeSha256(file.uri);
    if (hash) {
      setSha256Preview(hash);
    }
  };

  const handleScanCamera = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Camera Permission Needed',
          'Please allow camera access in your device settings to scan documents.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: true,
      });

      if (!result.canceled && result.assets.length > 0) {
        const asset = result.assets[0];
        let size = asset.fileSize || 0;
        if (size <= 0 && Platform.OS !== 'web') {
          try {
            size = new File(asset.uri).size;
          } catch {}
        }
        const filename = asset.fileName || `scan_${Date.now()}.jpg`;
        await applySelectedFile({
          uri: asset.uri,
          name: filename,
          mimeType: asset.mimeType || 'image/jpeg',
          sizeBytes: Math.max(size, 1),
          isImage: true,
        });
      }
    } catch (err: any) {
      Alert.alert('Camera Error', err.message || 'Could not capture photo.');
    }
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*', '*/*'],
        copyToCacheDirectory: Platform.OS === 'ios',
        multiple: false,
      });

      if (!result.canceled && result.assets.length > 0) {
        const asset = result.assets[0];
        let size = asset.size || 0;
        if (size <= 0 && Platform.OS !== 'web') {
          try {
            size = new File(asset.uri).size;
          } catch {}
        }
        const mime = asset.mimeType || 'application/octet-stream';
        await applySelectedFile({
          uri: asset.uri,
          name: asset.name || `document_${Date.now()}`,
          mimeType: mime,
          sizeBytes: Math.max(size, 1),
          isImage: mime.startsWith('image/'),
        });
      }
    } catch (err: any) {
      Alert.alert('File Picker Error', err.message || 'Could not select document.');
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setSha256Preview('');
    setDisplayName('');
    setExpiryDate('');
    setDescription('');
    setCustomDocType('');
    setUploadProgress(0);
    setUploadStage('');
  };

  const resolvedDocType =
    selectedTypeKey === 'OTHER' && customDocType.trim()
      ? customDocType.trim().toUpperCase().replace(/\s+/g, '_')
      : selectedTypeKey;

  const handleEncryptAndUpload = async () => {
    if (!token) {
      Alert.alert('Session Expired', 'Please sign in again.');
      return;
    }
    if (!selectedFile) {
      Alert.alert('Select a Document', 'Scan with camera or browse a file first.');
      return;
    }
    if (!displayName.trim()) {
      Alert.alert('Name Required', 'Please enter a display name for this document.');
      return;
    }

    const trimmedExpiry = expiryDate.trim();
    if (trimmedExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedExpiry)) {
      Alert.alert('Invalid Expiry Date', 'Use YYYY-MM-DD format (e.g., 2034-10-15).');
      return;
    }

    snapTo(1);
    setUploading(true);
    setSyncStatus('uploading');
    setSyncError('');
    setUploadedDocId(null);
    setUploadedDocTitle(displayName.trim());
    setUploadProgress(6);
    setUploadStage(
      e2eeEnabled
        ? '1/4 Encrypting locally (AES-256-GCM)...'
        : '1/3 Signing Pre-Authorized S3 Session...'
    );

    try {
      let uploadUri = selectedFile.uri;
      let uploadSizeBytes = selectedFile.sizeBytes;
      let e2eeMeta:
        | {
            encrypted: boolean;
            encryptionAlgo: string;
            wrappedDek: string;
            ivBase64: string;
            plaintextSizeBytes: number;
          }
        | undefined;

      if (e2eeEnabled) {
        const artifact = await encryptFileForUpload(selectedFile.uri);
        uploadUri = artifact.encryptedUri;
        uploadSizeBytes = artifact.encryptedSizeBytes;
        e2eeMeta = {
          encrypted: true,
          encryptionAlgo: artifact.encryptionAlgo,
          wrappedDek: artifact.wrappedDek,
          ivBase64: artifact.ivBase64,
          plaintextSizeBytes: artifact.plaintextSizeBytes,
        };
        setUploadProgress(16);
        setUploadStage('2/4 Signing Pre-Authorized S3 Session...');
      }

      const session = await api.initiateUpload(token, {
        displayName: displayName.trim(),
        documentType: resolvedDocType,
        description: description.trim() || undefined,
        categoryId: selectedCategoryId,
        originalFilename: selectedFile.name,
        contentType: selectedFile.mimeType,
        sizeBytes: uploadSizeBytes,
        expiryDate: trimmedExpiry || undefined,
        ...(e2eeMeta || { encrypted: false }),
      });

      setUploadProgress(24);
      setUploadStage(
        e2eeEnabled
          ? '3/4 Streaming Zero-Knowledge Ciphertext to S3...'
          : '2/3 Streaming Encrypted File to S3 Cloud...'
      );

      await api.uploadBinaryToS3(
        session.uploadUrl,
        uploadUri,
        session.requiredHeaders || {
          'Content-Type': e2eeEnabled ? 'application/octet-stream' : selectedFile.mimeType,
        },
        (pct) => {
          setUploadProgress(24 + Math.round(pct * 0.68));
        }
      );

      setUploadProgress(94);
      setUploadStage(
        e2eeEnabled
          ? '4/4 Sealing Wrapped DEK & Activating...'
          : '3/3 Verifying SHA-256 Seal & Activating...'
      );

      const completed = await api.completeUpload(
        token,
        session.documentId,
        sha256Preview || undefined
      );

      setUploadProgress(100);
      setUploadStage('Vault Ingestion Complete!');
      setUploadedDocId(completed.id);
      setUploadedDocTitle(completed.displayName);
      setSyncStatus('success');
      refreshReminderBadge();
    } catch (err: unknown) {
      const friendly = getUserFriendlyError(err, 'upload');
      console.warn(`[${friendly.logCode}] Could not upload vault document`, err);
      setSyncError(friendly.message);
      setSyncStatus('error');
    } finally {
      setUploading(false);
    }
  };

  // Pipeline Stepper active phase calculation
  const step1Done = Boolean(selectedFile);
  const step2Done = Boolean(selectedFile && displayName.trim() && selectedCategoryId);
  const step3Active = uploading || uploadProgress === 100;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <LinearGradient
        colors={['#050B16', '#0A1830', '#040914']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Top Safe-Area Dynamic Spacer + Grabber Pill */}
      <View style={styles.sheetChromeTop}>
        <Animated.View style={topInsetSpacerStyle} />
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => snapTo(1)}
          style={styles.grabberTouch}
        >
          <View style={styles.grabberPill} />
        </TouchableOpacity>

        {/* Executive Top Header */}
        <View style={styles.topBar}>
          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle}>Vault Ingestion Studio</Text>
            <Text style={styles.headerSub}>Zero-Proxy Direct-to-S3 Pipeline</Text>
          </View>

          <View style={styles.headerRightActions}>
            <TouchableOpacity
              onPress={() => snapTo(1)}
              style={styles.expandChipBtn}
              activeOpacity={0.78}
            >
              <Ionicons name="expand-outline" size={14} color="#38BDF8" />
              <Text style={styles.expandChipText}>Full</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.closeIconBtn}
              activeOpacity={0.78}
              accessibilityLabel="Close upload sheet"
            >
              <Ionicons name="close" size={18} color="#CBD5E1" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Subtle pull-up hint while in half-screen mode */}
        <Animated.View style={pullHintAnimatedStyle}>
          <TouchableOpacity
            onPress={() => snapTo(1)}
            activeOpacity={0.8}
            style={styles.pullHintStrip}
          >
            <Ionicons name="chevron-up" size={14} color="#38BDF8" />
            <Text style={styles.pullHintText}>Pull up for full screen & metadata</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* Interactive 3-Step Visual Pipeline Stepper */}
      <View style={styles.stepperBar}>
        <View style={styles.stepNode}>
          <View style={[styles.stepDot, step1Done ? styles.stepDotDone : styles.stepDotActive]}>
            {step1Done ? (
              <Ionicons name="checkmark" size={12} color="#052E16" />
            ) : (
              <Text style={styles.stepNum}>1</Text>
            )}
          </View>
          <Text style={[styles.stepText, step1Done && styles.stepTextDone]}>Select</Text>
        </View>

        <View style={[styles.stepConnector, step1Done && styles.stepConnectorDone]} />

        <View style={styles.stepNode}>
          <View
            style={[
              styles.stepDot,
              step2Done
                ? styles.stepDotDone
                : step1Done
                ? styles.stepDotActive
                : styles.stepDotIdle,
            ]}
          >
            {step2Done ? (
              <Ionicons name="checkmark" size={12} color="#052E16" />
            ) : (
              <Text style={styles.stepNum}>2</Text>
            )}
          </View>
          <Text style={[styles.stepText, step2Done && styles.stepTextDone]}>Classify</Text>
        </View>

        <View style={[styles.stepConnector, step2Done && styles.stepConnectorDone]} />

        <View style={styles.stepNode}>
          <View
            style={[
              styles.stepDot,
              step3Active ? styles.stepDotActive : styles.stepDotIdle,
            ]}
          >
            <Text style={styles.stepNum}>3</Text>
          </View>
          <Text style={[styles.stepText, step3Active && { color: '#38BDF8' }]}>
            Seal & S3
          </Text>
        </View>
      </View>

      <Transition.ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 36, 52) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces
        overScrollMode="always"
      >
        {/* Step 1: Futuristic Dropzone OR Sealed Asset Preview */}
        {!selectedFile ? (
          <View style={styles.dropzoneBox}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            <Text style={styles.dropzoneTitle}>Capture or Pick Sovereign Document</Text>
            <Text style={styles.dropzoneSub}>
              Files stream directly from your device to private MinIO S3 storage
            </Text>

            <View style={styles.sourceRow}>
              <TouchableOpacity
                style={styles.sourceTile}
                onPress={handleScanCamera}
                disabled={uploading}
                activeOpacity={0.82}
              >
                <LinearGradient
                  colors={['rgba(56, 189, 248, 0.22)', 'rgba(14, 165, 233, 0.08)']}
                  style={styles.sourceIconCircle}
                >
                  <Ionicons name="camera-outline" size={26} color="#38BDF8" />
                </LinearGradient>
                <Text style={styles.sourceTitle}>Camera Scan</Text>
                <Text style={styles.sourceHint}>Snap Paper Doc</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sourceTile}
                onPress={handlePickDocument}
                disabled={uploading}
                activeOpacity={0.82}
              >
                <LinearGradient
                  colors={['rgba(52, 211, 153, 0.22)', 'rgba(16, 185, 129, 0.08)']}
                  style={styles.sourceIconCircle}
                >
                  <Ionicons name="document-attach-outline" size={26} color="#34D399" />
                </LinearGradient>
                <Text style={styles.sourceTitle}>Browse Files</Text>
                <Text style={styles.sourceHint}>PDF, Image, XLSX</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.formatsStrip}>
              <Text style={styles.formatsText}>
                PDF • JPG • PNG • XLSX • DOCX • Max 100 MB Direct Stream
              </Text>
            </View>
          </View>
        ) : (
          <LinearGradient
            colors={['rgba(12, 29, 58, 0.95)', 'rgba(8, 19, 38, 0.95)']}
            style={styles.sealedFileCard}
          >
            <View style={styles.sealedRow}>
              {selectedFile.isImage ? (
                <Image source={{ uri: selectedFile.uri }} style={styles.thumbImage} />
              ) : (
                <View style={styles.thumbFileBox}>
                  <Ionicons name="document-text" size={26} color="#38BDF8" />
                </View>
              )}
              <View style={styles.sealedInfo}>
                <Text style={styles.previewName} numberOfLines={1}>
                  {selectedFile.name}
                </Text>
                <Text style={styles.previewMeta} numberOfLines={1}>
                  {formatBytes(selectedFile.sizeBytes)} • {selectedFile.mimeType}
                </Text>
              </View>
              {!uploading && (
                <TouchableOpacity onPress={resetForm} style={styles.clearBtn}>
                  <Ionicons name="close-circle" size={22} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            {sha256Preview ? (
              <View style={styles.shaBadgeRow}>
                <Ionicons name="finger-print" size={14} color="#4ADE80" />
                <Text style={styles.hashText} numberOfLines={1}>
                  SHA-256 Verified: {sha256Preview.slice(0, 14)}...{sha256Preview.slice(-8)}
                </Text>
              </View>
            ) : null}
          </LinearGradient>
        )}

        {/* Step 2: Classify */}
        <Text style={styles.sectionLabel}>DOCUMENT NAME *</Text>
        <View style={styles.inputBox}>
          <Ionicons name="create-outline" size={18} color="#64748B" />
          <TextInput
            style={styles.textInput}
            value={displayName}
            onChangeText={setDisplayName}
            onFocus={() => snapTo(1)}
            placeholder="e.g., Indian Passport 2026"
            placeholderTextColor="#475569"
            editable={!uploading}
          />
        </View>

        {/* Rich Image-Card Category Carousel */}
        <Text style={styles.sectionLabel}>VAULT CATEGORY *</Text>
        {orderedCategories.length === 0 ? (
          <ActivityIndicator color="#38BDF8" style={{ alignSelf: 'flex-start', marginVertical: 10 }} />
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catCarousel}
          >
            {orderedCategories.map((cat) => {
              const active = cat.id === selectedCategoryId;
              const imgSource =
                CATEGORY_IMAGES[cat.slug] || require('../assets/Cards/Finance.jpeg');
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => setSelectedCategoryId(cat.id)}
                  disabled={uploading}
                  activeOpacity={0.85}
                  style={[styles.miniCatCard, active && styles.miniCatCardActive]}
                >
                  <ImageBackground
                    source={imgSource}
                    style={styles.miniCatBg}
                    imageStyle={{ borderRadius: 12 }}
                    resizeMode="cover"
                  >
                    <LinearGradient
                      colors={['rgba(5, 11, 22, 0.94)', 'rgba(5, 11, 22, 0.55)']}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <View style={styles.miniCatContent}>
                      <Text style={styles.miniCatTitle} numberOfLines={2}>
                        {cat.name}
                      </Text>
                      {active ? (
                        <View style={styles.miniCatCheck}>
                          <Ionicons name="checkmark" size={11} color="#052E16" />
                        </View>
                      ) : null}
                    </View>
                  </ImageBackground>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Icon-Paired Document Type Chips */}
        <Text style={styles.sectionLabel}>DOCUMENT TYPE *</Text>
        <View style={styles.typeGrid}>
          {DOC_TYPE_OPTIONS.map((opt) => {
            const active = selectedTypeKey === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.typeChip, active && styles.typeChipActive]}
                onPress={() => setSelectedTypeKey(opt.key)}
                disabled={uploading}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={opt.icon as any}
                  size={14}
                  color={active ? '#38BDF8' : '#94A3B8'}
                />
                <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {selectedTypeKey === 'OTHER' && (
          <View style={[styles.inputBox, { marginTop: 10 }]}>
            <Ionicons name="pricetag-outline" size={18} color="#38BDF8" />
            <TextInput
              style={styles.textInput}
              value={customDocType}
              onChangeText={setCustomDocType}
              onFocus={() => snapTo(1)}
              placeholder="Custom type (e.g., RENTAL_DEED)"
              placeholderTextColor="#475569"
              editable={!uploading}
            />
          </View>
        )}

        {/* Expiry Date + Quick Validity Presets */}
        <View style={styles.expiryHeaderRow}>
          <Text style={[styles.sectionLabel, { marginTop: 16, marginBottom: 6 }]}>
            EXPIRY GUARD (OPTIONAL)
          </Text>
          <View style={styles.quickPresetsRow}>
            {[
              { label: '+1 Yr', yrs: 1 },
              { label: '+5 Yrs', yrs: 5 },
              { label: '+10 Yrs', yrs: 10 },
            ].map((p) => (
              <TouchableOpacity
                key={p.label}
                style={styles.quickPresetBtn}
                onPress={() => setExpiryDate(computeFutureIsoDate(p.yrs))}
                disabled={uploading}
              >
                <Text style={styles.quickPresetText}>{p.label}</Text>
              </TouchableOpacity>
            ))}
            {expiryDate.length > 0 && (
              <TouchableOpacity
                style={[styles.quickPresetBtn, { borderColor: 'rgba(239, 68, 68, 0.35)' }]}
                onPress={() => setExpiryDate('')}
                disabled={uploading}
              >
                <Text style={[styles.quickPresetText, { color: '#F87171' }]}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <DatePickerField
          value={expiryDate}
          onChange={setExpiryDate}
          placeholder="Select expiry date (e.g., 15 Oct 2034)"
          disabled={uploading}
          allowClear
        />

        {/* Notes */}
        <Text style={styles.sectionLabel}>NOTES (OPTIONAL)</Text>
        <View style={[styles.inputBox, styles.textAreaBox]}>
          <TextInput
            style={[styles.textInput, styles.textAreaInput]}
            value={description}
            onChangeText={setDescription}
            onFocus={() => snapTo(1)}
            placeholder="Policy number, issuing authority, or vault notes..."
            placeholderTextColor="#475569"
            multiline
            numberOfLines={2}
            editable={!uploading}
          />
        </View>

        {/* Zero-Knowledge Client-Side E2EE Toggle */}
        <View style={styles.e2eeCard}>
          <View style={styles.e2eeHeaderRow}>
            <View style={styles.e2eeIconBadge}>
              <Ionicons name="lock-closed" size={16} color="#4ADE80" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.e2eeTitle}>Zero-Knowledge On-Device Encryption</Text>
              <Text style={styles.e2eeSub}>
                AES-256-GCM encrypts bytes locally before S3 upload (public web share links disabled)
              </Text>
            </View>
            <Switch
              value={e2eeEnabled}
              onValueChange={setE2eeEnabled}
              disabled={uploading}
              trackColor={{ false: '#1E293B', true: 'rgba(34, 197, 94, 0.45)' }}
              thumbColor={e2eeEnabled ? '#4ADE80' : '#64748B'}
            />
          </View>
        </View>

        {/* Live S3 Streaming Progress Card */}
        {uploading && (
          <View style={styles.progressBox}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressStageText}>{uploadStage}</Text>
              <Text style={styles.progressPctText}>{uploadProgress}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <LinearGradient
                colors={['#38BDF8', '#2563EB']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.progressFill, { width: `${uploadProgress}%` }]}
              />
            </View>
          </View>
        )}

        {/* Primary CTA */}
        <TouchableOpacity
          style={[styles.uploadButtonWrapper, uploading && { opacity: 0.7 }]}
          onPress={handleEncryptAndUpload}
          disabled={uploading}
          activeOpacity={0.86}
        >
          <LinearGradient
            colors={['#22B8FF', '#0284C7', '#0055D4']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.uploadGradient}
          >
            {uploading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={20} color="#FFFFFF" />
                <Text style={styles.uploadButtonText}>ENCRYPT & UPLOAD TO S3 VAULT</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </Transition.ScrollView>

      <CloudUploadTransition
        status={syncStatus}
        progress={uploadProgress}
        stageLabel={uploadStage}
        documentName={uploadedDocTitle || displayName.trim() || 'Vault Document'}
        fileSizeLabel={selectedFile ? formatBytes(selectedFile.sizeBytes) : undefined}
        sha256Preview={sha256Preview}
        errorMessage={syncError}
        onOpenViewer={() => {
          const targetId = uploadedDocId;
          setSyncStatus('idle');
          resetForm();
          if (targetId) {
            router.replace(`/document/${targetId}`);
          } else {
            router.back();
          }
        }}
        onDone={() => {
          setSyncStatus('idle');
          resetForm();
          router.back();
        }}
        onRetry={() => {
          setSyncStatus('idle');
          handleEncryptAndUpload();
        }}
        onBackToForm={() => setSyncStatus('idle')}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#040914',
    borderTopWidth: 1,
    borderTopColor: 'rgba(56, 189, 248, 0.25)',
  },
  sheetChromeTop: {
    backgroundColor: 'rgba(8, 17, 34, 0.96)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(56, 189, 248, 0.14)',
  },
  grabberTouch: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  grabberPill: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.45)',
  },
  topBar: {
    paddingHorizontal: 18,
    paddingBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  expandChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  expandChipText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(30, 41, 59, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pullHintStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingBottom: 8,
  },
  pullHintText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '600',
  },
  stepperBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 24,
    backgroundColor: 'rgba(6, 14, 28, 0.75)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(30, 41, 59, 0.7)',
  },
  stepNode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotIdle: {
    backgroundColor: '#1E293B',
  },
  stepDotActive: {
    backgroundColor: '#0284C7',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  stepDotDone: {
    backgroundColor: '#4ADE80',
  },
  stepNum: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  stepText: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  stepTextDone: {
    color: '#86EFAC',
  },
  stepConnector: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#1E293B',
    marginHorizontal: 8,
  },
  stepConnectorDone: {
    backgroundColor: '#22C55E',
  },
  scrollContent: {
    padding: 18,
  },
  dropzoneBox: {
    position: 'relative',
    backgroundColor: 'rgba(11, 23, 46, 0.78)',
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(56, 189, 248, 0.38)',
    padding: 16,
    marginBottom: 8,
  },
  corner: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderColor: '#38BDF8',
  },
  cornerTL: {
    top: -1,
    left: -1,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: -1,
    right: -1,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: -1,
    right: -1,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomRightRadius: 6,
  },
  dropzoneTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  dropzoneSub: {
    color: '#94A3B8',
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  sourceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sourceTile: {
    flex: 1,
    backgroundColor: 'rgba(6, 15, 32, 0.85)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.22)',
    paddingVertical: 14,
    alignItems: 'center',
  },
  sourceIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  sourceTitle: {
    color: '#F8FAFC',
    fontSize: 13.5,
    fontWeight: '700',
  },
  sourceHint: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  formatsStrip: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(30, 41, 59, 0.8)',
    alignItems: 'center',
  },
  formatsText: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  sealedFileCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    padding: 12,
    marginBottom: 8,
  },
  sealedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumbImage: {
    width: 50,
    height: 50,
    borderRadius: 10,
    backgroundColor: '#1E293B',
  },
  thumbFileBox: {
    width: 50,
    height: 50,
    borderRadius: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealedInfo: {
    flex: 1,
  },
  previewName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  previewMeta: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 3,
  },
  clearBtn: {
    padding: 4,
  },
  shaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: 'rgba(30, 41, 59, 0.8)',
  },
  hashText: {
    color: '#4ADE80',
    fontSize: 10.5,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    flex: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.9,
    marginTop: 16,
    marginBottom: 8,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 23, 46, 0.85)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    paddingHorizontal: 13,
    height: 48,
    gap: 10,
  },
  textInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
  },
  textAreaBox: {
    height: 76,
    alignItems: 'flex-start',
    paddingTop: 11,
  },
  textAreaInput: {
    textAlignVertical: 'top',
  },
  catCarousel: {
    gap: 10,
    paddingVertical: 2,
  },
  miniCatCard: {
    width: 142,
    height: 66,
    borderRadius: 13,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
  },
  miniCatCardActive: {
    borderColor: '#38BDF8',
    borderWidth: 2,
  },
  miniCatBg: {
    flex: 1,
  },
  miniCatContent: {
    flex: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniCatTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
    lineHeight: 15,
  },
  miniCatCheck: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#4ADE80',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(11, 23, 46, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.18)',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 16,
  },
  typeChipActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.18)',
    borderColor: '#38BDF8',
  },
  typeChipText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  typeChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  expiryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickPresetsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  quickPresetBtn: {
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  quickPresetText: {
    color: '#38BDF8',
    fontSize: 10.5,
    fontWeight: '700',
  },
  progressBox: {
    backgroundColor: 'rgba(11, 23, 46, 0.92)',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    marginTop: 18,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressStageText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  progressPctText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '800',
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#1E293B',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  uploadButtonWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 22,
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.42,
    shadowRadius: 14,
    elevation: 6,
  },
  uploadGradient: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  uploadButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
  },
  e2eeCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.28)',
    borderRadius: 14,
    padding: 13,
    marginTop: 16,
  },
  e2eeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  e2eeIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  e2eeTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  e2eeSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
});
