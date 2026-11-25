import React, { useState, useCallback } from 'react';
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
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../src/context/AuthContext';
import { api, VaultCategory, formatBytes } from '../../src/services/api';

interface SelectedFile {
  uri: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  isImage: boolean;
}

const DOC_TYPE_PRESETS = ['PASSPORT', 'ID_CARD', 'INSURANCE', 'TAX', 'MEDICAL', 'LEGAL', 'OTHER'];

export default function UploadScreen() {
  const router = useRouter();
  const { categoryId: initialCategoryId } = useLocalSearchParams<{ categoryId?: string }>();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [selectedFile, setSelectedFile] = useState<SelectedFile | null>(null);
  const [sha256Preview, setSha256Preview] = useState<string>('');
  const [displayName, setDisplayName] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const [documentType, setDocumentType] = useState('PASSPORT');
  const [expiryDate, setExpiryDate] = useState('');
  const [description, setDescription] = useState('');

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState('');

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

  const computeSha256 = async (uri: string): Promise<string | undefined> => {
    if (Platform.OS === 'web') return undefined;
    try {
      const file = new File(uri);
      const digest = await file.digest('SHA-256');
      return digest;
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
        // On Android in Expo Go, copying to shared host cacheDir hits FilePermissionService restrictions.
        // Using the direct SAF content:// URI on Android preserves full READ & SHA-256 access.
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
    setUploadProgress(0);
    setUploadStage('');
  };

  const handleEncryptAndUpload = async () => {
    if (!token) {
      Alert.alert('Session Expired', 'Please sign in again.');
      return;
    }
    if (!selectedFile) {
      Alert.alert('Select a Document', 'Scan with camera or pick a file from your device first.');
      return;
    }
    if (!displayName.trim()) {
      Alert.alert('Name Required', 'Please enter a display name for this document.');
      return;
    }
    if (!documentType.trim()) {
      Alert.alert('Type Required', 'Please select or enter a document type.');
      return;
    }

    const trimmedExpiry = expiryDate.trim();
    if (trimmedExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedExpiry)) {
      Alert.alert('Invalid Expiry Date', 'Use YYYY-MM-DD format (for example: 2034-10-15).');
      return;
    }

    setUploading(true);
    setUploadProgress(5);
    setUploadStage('1/3 Initiating encrypted S3 session...');

    try {
      // Step 1: Initiate Upload Session & Get Pre-Signed PUT URL
      const session = await api.initiateUpload(token, {
        displayName: displayName.trim(),
        documentType: documentType.trim().toUpperCase(),
        description: description.trim() || undefined,
        categoryId: selectedCategoryId,
        originalFilename: selectedFile.name,
        contentType: selectedFile.mimeType,
        sizeBytes: selectedFile.sizeBytes,
        expiryDate: trimmedExpiry || undefined,
      });

      setUploadProgress(15);
      setUploadStage('2/3 Streaming directly to MinIO S3...');

      // Step 2: Direct-to-S3 Binary PUT
      await api.uploadBinaryToS3(
        session.uploadUrl,
        selectedFile.uri,
        session.requiredHeaders || { 'Content-Type': selectedFile.mimeType },
        (pct) => {
          // Map 0-100 upload progress into 15-90% overall bar
          setUploadProgress(15 + Math.round(pct * 0.75));
        }
      );

      setUploadProgress(94);
      setUploadStage('3/3 Verifying integrity & activating...');

      // Step 3: Complete & Verify Upload in PostgreSQL + S3 HEAD
      const completed = await api.completeUpload(
        token,
        session.documentId,
        sha256Preview || undefined
      );

      setUploadProgress(100);
      setUploadStage('Vault Ingestion Complete!');

      Alert.alert(
        'Secured in Vault',
        `"${completed.displayName}" has been verified in MinIO S3 and activated.`,
        [
          {
            text: 'View Vault',
            onPress: () => {
              resetForm();
              router.replace('/(tabs)/vault');
            },
          },
          {
            text: 'Open Viewer',
            onPress: () => {
              resetForm();
              router.push(`/document/${completed.id}`);
            },
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Upload Failed', err.message || 'Could not complete direct-to-S3 upload.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 12, 52) }]}>
        <View>
          <Text style={styles.headerTitle}>Add to Sovereign Vault</Text>
          <Text style={styles.headerSub}>Direct-to-S3 Private Ingestion • Zero Proxy Bottleneck</Text>
        </View>
        <View style={styles.shieldPill}>
          <Ionicons name="lock-closed" size={13} color="#38BDF8" />
          <Text style={styles.shieldPillText}>S3 PUT</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Source Picker Row */}
        <View style={styles.sourceRow}>
          <TouchableOpacity
            style={styles.sourceCard}
            onPress={handleScanCamera}
            disabled={uploading}
            activeOpacity={0.8}
          >
            <View style={[styles.sourceIconCircle, { backgroundColor: 'rgba(56, 189, 248, 0.14)' }]}>
              <Ionicons name="camera-outline" size={26} color="#38BDF8" />
            </View>
            <Text style={styles.sourceTitle}>Scan Document</Text>
            <Text style={styles.sourceSub}>Camera Capture</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sourceCard}
            onPress={handlePickDocument}
            disabled={uploading}
            activeOpacity={0.8}
          >
            <View style={[styles.sourceIconCircle, { backgroundColor: 'rgba(52, 211, 153, 0.14)' }]}>
              <Ionicons name="document-attach-outline" size={26} color="#34D399" />
            </View>
            <Text style={styles.sourceTitle}>Choose File</Text>
            <Text style={styles.sourceSub}>PDF, Image, Docs</Text>
          </TouchableOpacity>
        </View>

        {/* Selected File Card */}
        {selectedFile && (
          <View style={styles.previewCard}>
            {selectedFile.isImage ? (
              <Image source={{ uri: selectedFile.uri }} style={styles.thumbImage} />
            ) : (
              <View style={styles.thumbFileBox}>
                <Ionicons name="document-text" size={24} color="#38BDF8" />
              </View>
            )}
            <View style={styles.previewInfo}>
              <Text style={styles.previewName} numberOfLines={1}>
                {selectedFile.name}
              </Text>
              <Text style={styles.previewMeta}>
                {formatBytes(selectedFile.sizeBytes)} • {selectedFile.mimeType}
              </Text>
              {sha256Preview ? (
                <Text style={styles.hashText}>
                  SHA-256: {sha256Preview.slice(0, 10)}...{sha256Preview.slice(-6)}
                </Text>
              ) : null}
            </View>
            {!uploading && (
              <TouchableOpacity onPress={resetForm} style={styles.clearButton}>
                <Ionicons name="close-circle" size={22} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Document Name */}
        <Text style={styles.label}>DOCUMENT NAME *</Text>
        <TextInput
          style={styles.input}
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="e.g., Indian Passport 2026"
          placeholderTextColor="#475569"
          editable={!uploading}
        />

        {/* Category Chips */}
        <Text style={styles.label}>VAULT CATEGORY *</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {categories.map((cat) => {
            const active = cat.id === selectedCategoryId;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedCategoryId(cat.id)}
                disabled={uploading}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Document Type Presets + Input */}
        <Text style={styles.label}>DOCUMENT TYPE *</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {DOC_TYPE_PRESETS.map((preset) => {
            const active = documentType.toUpperCase() === preset;
            return (
              <TouchableOpacity
                key={preset}
                style={[styles.chipSmall, active && styles.chipActive]}
                onPress={() => setDocumentType(preset)}
                disabled={uploading}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {preset}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Expiry Date */}
        <Text style={styles.label}>EXPIRY DATE (OPTIONAL • YYYY-MM-DD)</Text>
        <TextInput
          style={styles.input}
          value={expiryDate}
          onChangeText={setExpiryDate}
          placeholder="e.g., 2034-10-15"
          placeholderTextColor="#475569"
          editable={!uploading}
        />

        {/* Description */}
        <Text style={styles.label}>NOTES (OPTIONAL)</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={description}
          onChangeText={setDescription}
          placeholder="Policy number, issuing authority, or notes..."
          placeholderTextColor="#475569"
          multiline
          numberOfLines={2}
          editable={!uploading}
        />

        {/* Progress Bar */}
        {uploading && (
          <View style={styles.progressBox}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressStageText}>{uploadStage}</Text>
              <Text style={styles.progressPctText}>{uploadProgress}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${uploadProgress}%` }]} />
            </View>
          </View>
        )}

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.uploadButtonWrapper, uploading && styles.uploadButtonDisabled]}
          onPress={handleEncryptAndUpload}
          disabled={uploading}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['#0EA5E9', '#0284C7', '#0369A1']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.uploadGradient}
          >
            {uploading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={20} color="#FFFFFF" />
                <Text style={styles.uploadButtonText}>UPLOAD DIRECT TO S3 VAULT</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B14',
  },
  topBar: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: '#0B1120',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  shieldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  shieldPillText: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  sourceRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  sourceCard: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 16,
    alignItems: 'center',
  },
  sourceIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  sourceTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  sourceSub: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    padding: 12,
    marginBottom: 18,
    gap: 12,
  },
  thumbImage: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#1E293B',
  },
  thumbFileBox: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewInfo: {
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
    marginTop: 2,
  },
  hashText: {
    color: '#34D399',
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 3,
  },
  clearButton: {
    padding: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.9,
    marginTop: 14,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    color: '#FFFFFF',
    fontSize: 14,
    paddingHorizontal: 14,
    height: 48,
  },
  textArea: {
    height: 74,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  chipsScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  chipSmall: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  chipActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderColor: '#38BDF8',
  },
  chipText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  progressBox: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    marginTop: 20,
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
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#1E293B',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#38BDF8',
  },
  uploadButtonWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 24,
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  uploadButtonDisabled: {
    opacity: 0.65,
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
});
