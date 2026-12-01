import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
  Platform,
  Linking,
  KeyboardAvoidingView,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { biometricService } from '../../src/services/biometricService';
import { ShareSecurityModal } from '../../src/components/ShareSecurityModal';
import { CreateShareModal } from '../../src/components/CreateShareModal';
import {
  api,
  DocumentDetailResponse,
  VaultCategory,
  formatBytes,
} from '../../src/services/api';
import { decryptFileToCache } from '../../src/services/e2eeService';
import {
  getOfflineDocument,
  OfflinePinnedDoc,
  openOfflineDecryptedCacheUri,
  pinDocumentOffline,
  unpinDocumentOffline,
} from '../../src/services/offlineVaultService';
import { getUserFriendlyError } from '../../src/services/userFriendlyError';

const SESSION_UNLOCK_SECONDS = 300; // 5-minute auto-lock privacy timer

function formatCountdown(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatReadableDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString([], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function getExpiryBadgeInfo(expiryDate?: string): {
  label: string;
  color: string;
  bg: string;
} | null {
  if (!expiryDate) return null;
  const expMs = new Date(expiryDate).getTime();
  if (Number.isNaN(expMs)) return null;
  const daysLeft = Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24));
  if (daysLeft < 0) {
    return { label: 'Expired', color: '#FCA5A5', bg: 'rgba(239, 68, 68, 0.2)' };
  }
  if (daysLeft <= 30) {
    return { label: `${daysLeft}d left`, color: '#FCD34D', bg: 'rgba(245, 158, 11, 0.2)' };
  }
  if (daysLeft >= 365) {
    const yrs = Math.floor(daysLeft / 365);
    return { label: `Valid • ${yrs}y+`, color: '#86EFAC', bg: 'rgba(34, 197, 94, 0.18)' };
  }
  return { label: `Valid • ${daysLeft}d`, color: '#86EFAC', bg: 'rgba(34, 197, 94, 0.18)' };
}

export default function DocumentViewerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    token,
    requireDocPassword,
    docLockTimeoutSeconds,
    isBiometricsEnabled,
    biometricCapability,
  } = useAuth();

  const effectiveLockSeconds =
    docLockTimeoutSeconds > 0 ? docLockTimeoutSeconds : SESSION_UNLOCK_SECONDS;

  // Step-up Privacy Curtain states
  const [isUnlocked, setIsUnlocked] = useState(!requireDocPassword);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(effectiveLockSeconds);

  // Document states (ONLY fetched once unlocked)
  const [doc, setDoc] = useState<DocumentDetailResponse | null>(null);
  const [categoryName, setCategoryName] = useState<string>('General Vault');
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [decryptedLocalUri, setDecryptedLocalUri] = useState<string | null>(null);
  const [pinnedOffline, setPinnedOffline] = useState<OfflinePinnedDoc | null>(null);
  const [pinningOffline, setPinningOffline] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [shareAuthVisible, setShareAuthVisible] = useState(false);
  const [pendingShareMode, setPendingShareMode] = useState<'LINK' | 'FILE'>('LINK');
  const [createShareOpen, setCreateShareOpen] = useState(false);

  const lockNow = useCallback(() => {
    setIsUnlocked(false);
    setDownloadUrl(null);
    setDecryptedLocalUri(null);
    setDoc(null);
    setPasswordInput('');
    setVerifyError('');
    setSecondsLeft(effectiveLockSeconds);
  }, [effectiveLockSeconds]);

  // Auto-lock countdown when unlocked and Document View Lock is active
  useEffect(() => {
    if (!isUnlocked || !requireDocPassword) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          lockNow();
          return effectiveLockSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isUnlocked, requireDocPassword, lockNow, effectiveLockSeconds]);

  // Load metadata & pre-signed S3 stream ONLY after unlock succeeds
  useEffect(() => {
    if (!isUnlocked || !token || !id) return;

    let cancelled = false;
    setLoading(true);

    const load = async () => {
      const offlineEntry = await getOfflineDocument(id);
      if (!cancelled) setPinnedOffline(offlineEntry);

      try {
        const [detail, auth, cats] = await Promise.all([
          api.getDocument(token, id),
          api.getDownloadUrl(token, id),
          api.getCategories(token),
        ]);
        if (cancelled) return;
        setDoc(detail);
        setDownloadUrl(auth.downloadUrl);
        setIsOfflineMode(false);
        setImageError(false);
        if (detail.categoryId) {
          const match = cats.find((c: VaultCategory) => c.id === detail.categoryId);
          if (match) setCategoryName(match.name);
        }

        if (detail.encrypted && detail.wrappedDek && detail.ivBase64) {
          if (offlineEntry) {
            const plainUri = await openOfflineDecryptedCacheUri(offlineEntry);
            if (!cancelled) setDecryptedLocalUri(plainUri);
          } else if (Platform.OS !== 'web') {
            const encCache = new File(Paths.cache, `enc_dl_${detail.id}_${Date.now()}.enc`);
            await File.downloadFileAsync(auth.downloadUrl, encCache, { idempotent: true });
            const targetName =
              detail.originalFilename || `${detail.displayName}${inferExtension(detail.contentType)}`;
            const plainUri = await decryptFileToCache(
              encCache.uri,
              targetName,
              detail.wrappedDek,
              detail.ivBase64
            );
            try {
              encCache.delete();
            } catch {}
            if (!cancelled) setDecryptedLocalUri(plainUri);
          } else {
            const plainUri = await decryptFileToCache(
              auth.downloadUrl,
              detail.originalFilename || detail.displayName,
              detail.wrappedDek,
              detail.ivBase64
            );
            if (!cancelled) setDecryptedLocalUri(plainUri);
          }
        } else if (offlineEntry) {
          const plainUri = await openOfflineDecryptedCacheUri(offlineEntry);
          if (!cancelled) setDecryptedLocalUri(plainUri);
        } else {
          setDecryptedLocalUri(null);
        }
      } catch (err: any) {
        if (offlineEntry && !cancelled) {
          try {
            const plainUri = await openOfflineDecryptedCacheUri(offlineEntry);
            if (cancelled) return;
            setIsOfflineMode(true);
            setCategoryName(offlineEntry.categoryName);
            setDecryptedLocalUri(plainUri);
            setDoc({
              id: offlineEntry.docId,
              vaultId: 'offline',
              categoryId: offlineEntry.categoryId,
              displayName: offlineEntry.displayName,
              documentType: offlineEntry.documentType,
              expiryDate: offlineEntry.expiryDate,
              status: 'ACTIVE',
              currentVersionNumber: 1,
              originalFilename: offlineEntry.originalFilename,
              contentType: offlineEntry.contentType,
              sizeBytes: offlineEntry.sizeBytes,
              encrypted: offlineEntry.isEncrypted,
              wrappedDek: offlineEntry.wrappedDek,
              ivBase64: offlineEntry.ivBase64,
              createdAt: offlineEntry.pinnedAt,
              updatedAt: offlineEntry.pinnedAt,
            });
            setImageError(false);
            return;
          } catch {}
        }
        if (!cancelled) {
          const friendly = getUserFriendlyError(err, 'load');
          console.warn(`[${friendly.logCode}] Could not load vault document`, err);
          Alert.alert(friendly.title, friendly.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isUnlocked, token, id]);

  const handleVerifyPassword = async () => {
    if (!token) {
      setVerifyError('Session expired. Please sign in again.');
      return;
    }
    if (!passwordInput) {
      setVerifyError('Please enter your master password.');
      return;
    }

    setVerifying(true);
    setVerifyError('');
    try {
      const ok = await api.verifyPassword(token, passwordInput);
      if (ok) {
        setPasswordInput('');
        setSecondsLeft(effectiveLockSeconds);
        setIsUnlocked(true);
      } else {
        setVerifyError('Incorrect master password.');
      }
    } catch (err: any) {
      setVerifyError(err.message || 'Incorrect master password.');
    } finally {
      setVerifying(false);
    }
  };

  const handleBiometricStepUp = async () => {
    setVerifyError('');
    setVerifying(true);
    try {
      const ok = await biometricService.authenticate('Verify identity to view vault document');
      if (ok) {
        setSecondsLeft(effectiveLockSeconds);
        setIsUnlocked(true);
      } else {
        setVerifyError('Biometric scan cancelled. Enter master password.');
      }
    } catch {
      setVerifyError('Biometric verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const isImage = Boolean(doc?.contentType?.startsWith('image/'));

  const inferExtension = (mime?: string): string => {
    switch (mime) {
      case 'application/pdf': return '.pdf';
      case 'image/jpeg': return '.jpg';
      case 'image/png': return '.png';
      case 'image/webp': return '.webp';
      case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': return '.xlsx';
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': return '.docx';
      case 'text/plain': return '.txt';
      default: return '.bin';
    }
  };

  const downloadToLocalCache = async (): Promise<File | null> => {
    if (!doc) return null;
    if (decryptedLocalUri && Platform.OS !== 'web') {
      return new File(decryptedLocalUri);
    }
    if (!downloadUrl) return null;
    const baseName =
      doc.originalFilename || `${doc.displayName}${inferExtension(doc.contentType)}`;
    const safeFilename = baseName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const destination = new File(Paths.cache, safeFilename);
    return File.downloadFileAsync(downloadUrl, destination, { idempotent: true });
  };

  const handleToggleOfflinePin = async () => {
    if (!doc) return;
    if (pinnedOffline) {
      setPinningOffline(true);
      try {
        await unpinDocumentOffline(doc.id);
        setPinnedOffline(null);
      } finally {
        setPinningOffline(false);
      }
      return;
    }

    if (!downloadUrl) {
      Alert.alert('Offline Unavailable', 'Connect to the internet first to download and pin.');
      return;
    }

    setPinningOffline(true);
    try {
      const entry = await pinDocumentOffline(doc, categoryName, downloadUrl);
      setPinnedOffline(entry);
      Alert.alert('Saved for Offline Use', `"${doc.displayName}" is now encrypted locally on this device.`);
    } catch (err: any) {
      const friendly = getUserFriendlyError(err, 'offline-pin');
      console.warn(`[${friendly.logCode}] Could not pin document offline`, err);
      Alert.alert(friendly.title, friendly.message);
    } finally {
      setPinningOffline(false);
    }
  };

  const handlePreviewNative = async () => {
    if (!doc || (!downloadUrl && !decryptedLocalUri)) return;
    if (Platform.OS === 'web') {
      const target = decryptedLocalUri || downloadUrl;
      if (target) Linking.openURL(target);
      return;
    }

    setDownloading(true);
    try {
      const localFile = await downloadToLocalCache();
      if (!localFile) return;

      try {
        const canPreview = await localFile.canPreview({ mimeType: doc.contentType });
        if (canPreview) {
          await localFile.preview({
            title: doc.displayName,
            mimeType: doc.contentType,
          });
          return;
        }
      } catch {
        // Smooth fallback to system share/open sheet
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(localFile.uri, { mimeType: doc.contentType });
      }
    } catch (err: any) {
      const friendly = getUserFriendlyError(err, 'preview');
      console.warn(`[${friendly.logCode}] Could not preview vault document`, err);
      Alert.alert(friendly.title, friendly.message, friendly.canRetry
        ? [{ text: 'Try Again', onPress: () => void handlePreviewNative() }, { text: 'OK', style: 'cancel' }]
        : [{ text: 'OK' }]);
    } finally {
      setDownloading(false);
    }
  };

  const executeShareOrSave = async () => {
    if (!doc || (!downloadUrl && !decryptedLocalUri)) return;
    if (Platform.OS === 'web') {
      const target = decryptedLocalUri || downloadUrl;
      if (target) Linking.openURL(target);
      return;
    }

    setDownloading(true);
    try {
      const localFile = await downloadToLocalCache();
      if (!localFile) return;

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(localFile.uri, {
          mimeType: doc.contentType,
          dialogTitle: `Save or Share ${doc.displayName}`,
        });
      } else {
        Alert.alert('Downloaded', `Saved to cache: ${localFile.uri}`);
      }
    } catch (err: any) {
      const friendly = getUserFriendlyError(err, 'download');
      console.warn(`[${friendly.logCode}] Could not download vault document`, err);
      Alert.alert(friendly.title, friendly.message, friendly.canRetry
        ? [{ text: 'Try Again', onPress: () => void executeShareOrSave() }, { text: 'OK', style: 'cancel' }]
        : [{ text: 'OK' }]);
    } finally {
      setDownloading(false);
    }
  };

  const handleShareOrSave = () => {
    if (!doc || (!downloadUrl && !decryptedLocalUri)) return;
    const options: { text: string; onPress?: () => void; style?: 'cancel' | 'destructive' }[] = [];
    if (!doc.encrypted && !isOfflineMode) {
      options.push({
        text: 'Time-Limited Share Link (Recommended)',
        onPress: () => {
          setPendingShareMode('LINK');
          setShareAuthVisible(true);
        },
      });
    }
    options.push({
      text: doc.encrypted ? 'Decrypt & Export File Copy' : 'Save / Export Raw File',
      onPress: () => {
        setPendingShareMode('FILE');
        setShareAuthVisible(true);
      },
    });
    options.push({ text: 'Cancel', style: 'cancel' });

    Alert.alert(
      'Share Document',
      doc.encrypted
        ? `"${doc.displayName}" is Zero-Knowledge encrypted — decrypt locally to share or save a copy.`
        : `Choose how to share "${doc.displayName}":`,
      options
    );
  };

  const handleDelete = () => {
    if (!token || !doc) return;
    Alert.alert(
      'Delete Document',
      `Permanently remove "${doc.displayName}" from your vault and S3 storage?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await api.deleteDocument(token, doc.id);
              await unpinDocumentOffline(doc.id).catch(() => {});
              router.replace('/(tabs)/vault');
            } catch (err: any) {
              Alert.alert('Delete Failed', err.message || 'Could not delete document.');
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const expiryBadge = getExpiryBadgeInfo(doc?.expiryDate);
  const fileExtLabel = (
    doc?.originalFilename?.split('.').pop() ||
    doc?.contentType?.split('/').pop() ||
    'FILE'
  ).toUpperCase();

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#050B16', '#0A1830', '#040914']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 10, 48) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.topTitle} numberOfLines={1}>
          {!isUnlocked ? 'Protected Vault Asset' : doc?.displayName || 'Vault Viewer'}
        </Text>

        {!isUnlocked ? (
          <View style={styles.lockedBadge}>
            <Ionicons name="lock-closed" size={12} color="#F59E0B" />
            <Text style={styles.lockedBadgeText}>LOCKED</Text>
          </View>
        ) : requireDocPassword ? (
          <TouchableOpacity style={styles.timerPill} onPress={lockNow} activeOpacity={0.75}>
            <Ionicons name="lock-closed-outline" size={12} color="#38BDF8" />
            <Text style={styles.timerPillText}>{formatCountdown(secondsLeft)}</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 38 }} />
        )}
      </View>

      {/* STATE 1: CRYPTOGRAPHIC PRIVACY CURTAIN (LOCKED) */}
      {!isUnlocked ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.lockScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <LinearGradient
              colors={['rgba(12, 29, 58, 0.92)', 'rgba(8, 19, 38, 0.96)']}
              style={styles.lockCard}
            >
              {/* Glowing LiFNORY Emblem */}
              <View style={styles.lockEmblemWrap}>
                <View style={styles.lockHalo} />
                <Image
                  source={require('../../assets/logooo.png')}
                  style={styles.lockLogoImage}
                  resizeMode="contain"
                />
              </View>

              <Text style={styles.lockHeading}>Verify Identity to View</Text>
              <Text style={styles.lockSubheading}>
                Pre-signed S3 stream stays sealed until your master password is verified.
              </Text>

              {verifyError ? (
                <View style={styles.verifyErrorBox}>
                  <Ionicons name="alert-circle" size={16} color="#FCA5A5" />
                  <Text style={styles.verifyErrorText}>{verifyError}</Text>
                </View>
              ) : null}

              <View style={styles.pwInputWrap}>
                <Text style={styles.pwLabel}>MASTER PASSWORD</Text>
                <View style={styles.pwField}>
                  <Ionicons name="key-outline" size={18} color="#94A3B8" />
                  <TextInput
                    style={styles.pwTextInput}
                    value={passwordInput}
                    onChangeText={(t) => {
                      setPasswordInput(t);
                      if (verifyError) setVerifyError('');
                    }}
                    placeholder="Enter master password"
                    placeholderTextColor="#475569"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    returnKeyType="done"
                    onSubmitEditing={handleVerifyPassword}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={{ padding: 4 }}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color="#94A3B8"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.unlockCtaWrap, verifying && { opacity: 0.7 }]}
                onPress={handleVerifyPassword}
                disabled={verifying}
                activeOpacity={0.86}
              >
                <LinearGradient
                  colors={['#22B8FF', '#0284C7', '#0055D4']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.unlockCtaGradient}
                >
                  {verifying ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="lock-open-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.unlockCtaText}>UNLOCK DOCUMENT VIEW</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Optional Biometric Step-Up */}
              {biometricCapability.hasHardware &&
                biometricCapability.isEnrolled &&
                isBiometricsEnabled && (
                  <>
                    <View style={styles.bioDividerRow}>
                      <View style={styles.bioDividerLine} />
                      <Text style={styles.bioDividerText}>OR VERIFY WITH SENSOR</Text>
                      <View style={styles.bioDividerLine} />
                    </View>

                    <TouchableOpacity
                      style={styles.bioStepUpBtn}
                      onPress={handleBiometricStepUp}
                      disabled={verifying}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons
                        name={
                          biometricCapability.biometricType === 'Face ID'
                            ? 'face-recognition'
                            : 'fingerprint'
                        }
                        size={24}
                        color="#38BDF8"
                      />
                      <Text style={styles.bioStepUpText}>
                        Use {biometricCapability.biometricType}
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
            </LinearGradient>

            <Text style={styles.zeroLeakFooter}>
              🔒 Zero-Leak Curtain • Stream authorized only after verification
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      ) : loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#38BDF8" />
          <Text style={styles.loadingText}>Decrypting & authorizing S3 stream...</Text>
        </View>
      ) : !doc ? (
        <View style={styles.centerBox}>
          <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
          <Text style={styles.loadingText}>Document not found.</Text>
        </View>
      ) : (
        /* STATE 2: INNOVATIVE UNLOCKED VAULT VIEWER */
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Hero Scanner Frame Preview */}
          <View style={styles.previewFrameCard}>
            {/* Corner Reticle Brackets */}
            <View style={[styles.reticle, styles.reticleTL]} pointerEvents="none" />
            <View style={[styles.reticle, styles.reticleTR]} pointerEvents="none" />
            <View style={[styles.reticle, styles.reticleBL]} pointerEvents="none" />
            <View style={[styles.reticle, styles.reticleBR]} pointerEvents="none" />

            {isImage && (decryptedLocalUri || downloadUrl) && !imageError ? (
              <TouchableOpacity activeOpacity={0.92} onPress={handlePreviewNative}>
                <Image
                  source={{ uri: decryptedLocalUri || downloadUrl! }}
                  style={styles.previewImage}
                  resizeMode="contain"
                  onError={() => setImageError(true)}
                />
              </TouchableOpacity>
            ) : (
              <View style={styles.docPreviewStage}>
                <LinearGradient
                  colors={['rgba(56, 189, 248, 0.2)', 'rgba(37, 99, 235, 0.1)']}
                  style={styles.docBigIcon}
                >
                  <Ionicons
                    name={doc.contentType === 'application/pdf' ? 'document-text' : 'document'}
                    size={42}
                    color="#38BDF8"
                  />
                </LinearGradient>
                <Text style={styles.fileNameTitle} numberOfLines={2}>
                  {doc.originalFilename || doc.displayName}
                </Text>
                <Text style={styles.fileMimeText}>
                  {doc.contentType || 'Private Vault Object'}
                </Text>
              </View>
            )}

            {/* Bottom Integrity Footer inside Preview Card */}
            <View style={styles.frameFooterBar}>
              <View style={styles.extPill}>
                <Text style={styles.extPillText}>
                  {fileExtLabel} • {formatBytes(doc.sizeBytes)}
                </Text>
              </View>
              <View style={styles.integrityBadge}>
                <Ionicons name="shield-checkmark" size={13} color="#4ADE80" />
                <Text style={styles.integrityText}>
                  {doc.encrypted ? 'Zero-Knowledge E2EE' : 'AES-256 • S3 Verified'}
                </Text>
              </View>
            </View>
          </View>

          {Platform.OS !== 'web' && (
            <View style={styles.offlineCard}>
              <View style={styles.offlineIconCircle}>
                <Ionicons
                  name={pinnedOffline ? 'cloud-done' : 'cloud-download-outline'}
                  size={18}
                  color={pinnedOffline ? '#4ADE80' : '#38BDF8'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.offlineCardTitle}>
                  {pinnedOffline
                    ? isOfflineMode
                      ? 'Viewing from Offline Vault'
                      : 'Available Offline'
                    : 'Save for Offline Access'}
                </Text>
                <Text style={styles.offlineCardSub}>
                  {pinnedOffline
                    ? 'Encrypted on this device for zero-network emergencies'
                    : 'Keep an encrypted local copy when internet is unavailable'}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.offlineActionBtn, pinnedOffline && styles.offlineActionBtnPinned]}
                onPress={handleToggleOfflinePin}
                disabled={pinningOffline}
                activeOpacity={0.82}
              >
                {pinningOffline ? (
                  <ActivityIndicator size="small" color="#38BDF8" />
                ) : (
                  <Text
                    style={[
                      styles.offlineActionText,
                      pinnedOffline && { color: '#4ADE80' },
                    ]}
                  >
                    {pinnedOffline ? 'Pinned ✓' : 'Pin Offline'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* 3-Button Glass Quick Actions Dock */}
          <Text style={styles.sectionLabel}>QUICK ACTIONS</Text>
          <View style={styles.dockRow}>
            <TouchableOpacity
              style={styles.dockTile}
              onPress={handlePreviewNative}
              disabled={downloading || deleting}
              activeOpacity={0.8}
            >
              <View style={[styles.dockIconCircle, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
                <Ionicons name="eye-outline" size={20} color="#38BDF8" />
              </View>
              <Text style={styles.dockLabel}>Full Preview</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dockTile}
              onPress={handleShareOrSave}
              disabled={downloading || deleting}
              activeOpacity={0.8}
            >
              <View style={[styles.dockIconCircle, { backgroundColor: 'rgba(59, 130, 246, 0.18)' }]}>
                {downloading ? (
                  <ActivityIndicator size="small" color="#60A5FA" />
                ) : (
                  <Ionicons name="share-social-outline" size={20} color="#60A5FA" />
                )}
              </View>
              <Text style={styles.dockLabel}>Share / Save</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dockTile}
              onPress={lockNow}
              disabled={deleting}
              activeOpacity={0.8}
            >
              <View style={[styles.dockIconCircle, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                <Ionicons name="lock-closed-outline" size={20} color="#FBBF24" />
              </View>
              <Text style={styles.dockLabel}>Lock View</Text>
            </TouchableOpacity>
          </View>

          {/* Cryptographic Asset Passport Card */}
          <Text style={styles.sectionLabel}>CRYPTOGRAPHIC ASSET PASSPORT</Text>
          <View style={styles.metaCard}>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Vault Status</Text>
              <View style={styles.activeBadge}>
                <View style={styles.greenDot} />
                <Text style={styles.activeBadgeText}>{doc.status}</Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Category</Text>
              <Text style={styles.metaVal}>{categoryName}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Type & Version</Text>
              <Text style={styles.metaVal}>
                {doc.documentType} • v{doc.currentVersionNumber}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Uploaded</Text>
              <Text style={styles.metaVal}>{formatReadableDate(doc.createdAt)}</Text>
            </View>
            {doc.expiryDate ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Expiry Guard</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.metaVal}>{doc.expiryDate}</Text>
                  {expiryBadge ? (
                    <View style={[styles.expiryPill, { backgroundColor: expiryBadge.bg }]}>
                      <Text style={[styles.expiryPillText, { color: expiryBadge.color }]}>
                        {expiryBadge.label}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}
            {doc.description ? (
              <View
                style={[
                  styles.metaRow,
                  {
                    borderBottomWidth: 0,
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 4,
                  },
                ]}
              >
                <Text style={styles.metaKey}>Notes</Text>
                <Text style={styles.metaVal}>{doc.description}</Text>
              </View>
            ) : null}
          </View>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={handleDelete}
            disabled={deleting || downloading}
            activeOpacity={0.8}
          >
            {deleting ? (
              <ActivityIndicator color="#EF4444" size="small" />
            ) : (
              <>
                <Ionicons name="trash-outline" size={18} color="#EF4444" />
                <Text style={styles.deleteBtnText}>DELETE FROM VAULT</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      )}

      <ShareSecurityModal
        visible={shareAuthVisible}
        token={token}
        documentTitle={doc?.displayName || 'Vault Document'}
        biometricCapability={biometricCapability}
        onCancel={() => setShareAuthVisible(false)}
        onVerified={() => {
          setShareAuthVisible(false);
          if (pendingShareMode === 'LINK') {
            setCreateShareOpen(true);
          } else {
            executeShareOrSave();
          }
        }}
      />

      {doc ? (
        <CreateShareModal
          visible={createShareOpen}
          token={token}
          documentId={doc.id}
          documentTitle={doc.displayName}
          onClose={() => setCreateShareOpen(false)}
          onOpenManageShares={() => router.push('/security/shares')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#040914',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: 'rgba(8, 17, 34, 0.9)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(56, 189, 248, 0.14)',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15, 29, 58, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  topTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginHorizontal: 10,
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  lockedBadgeText: {
    color: '#FBBF24',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  timerPillText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  lockScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    paddingBottom: 40,
  },
  lockCard: {
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    alignItems: 'center',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 8,
  },
  lockEmblemWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  lockHalo: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
  },
  lockLogoImage: {
    width: 76,
    height: 76,
  },
  lockHeading: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  lockSubheading: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 20,
  },
  verifyErrorBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(127, 29, 29, 0.65)',
    borderWidth: 1,
    borderColor: '#F87171',
    padding: 11,
    borderRadius: 12,
    marginBottom: 14,
  },
  verifyErrorText: {
    color: '#FECACA',
    fontSize: 12.5,
    flex: 1,
  },
  pwInputWrap: {
    width: '100%',
    marginBottom: 16,
  },
  pwLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 7,
  },
  pwField: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(5, 11, 22, 0.78)',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    paddingHorizontal: 14,
    height: 50,
    gap: 10,
  },
  pwTextInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14.5,
  },
  unlockCtaWrap: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  unlockCtaGradient: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  unlockCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  bioDividerRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
    gap: 10,
  },
  bioDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(148, 163, 184, 0.2)',
  },
  bioDividerText: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  bioStepUpBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.45)',
  },
  bioStepUpText: {
    color: '#E2E8F0',
    fontSize: 13.5,
    fontWeight: '700',
  },
  zeroLeakFooter: {
    color: '#64748B',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 18,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 42,
  },
  previewFrameCard: {
    position: 'relative',
    backgroundColor: 'rgba(11, 23, 46, 0.92)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.24)',
    overflow: 'hidden',
    marginBottom: 22,
  },
  reticle: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderColor: '#38BDF8',
    zIndex: 5,
  },
  reticleTL: {
    top: 10,
    left: 10,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 5,
  },
  reticleTR: {
    top: 10,
    right: 10,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 5,
  },
  reticleBL: {
    bottom: 48,
    left: 10,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 5,
  },
  reticleBR: {
    bottom: 48,
    right: 10,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomRightRadius: 5,
  },
  previewImage: {
    width: '100%',
    height: 265,
    backgroundColor: '#060F20',
  },
  docPreviewStage: {
    alignItems: 'center',
    paddingVertical: 34,
    paddingHorizontal: 22,
  },
  docBigIcon: {
    width: 78,
    height: 78,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    marginBottom: 14,
  },
  fileNameTitle: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  fileMimeText: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 5,
  },
  frameFooterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(5, 11, 22, 0.88)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(56, 189, 248, 0.14)',
  },
  extPill: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  extPillText: {
    color: '#38BDF8',
    fontSize: 10.5,
    fontWeight: '700',
  },
  integrityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  integrityText: {
    color: '#86EFAC',
    fontSize: 11,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1,
    marginBottom: 10,
  },
  dockRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },
  dockTile: {
    flex: 1,
    backgroundColor: 'rgba(11, 23, 46, 0.88)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    gap: 8,
  },
  dockIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockLabel: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '700',
  },
  metaCard: {
    backgroundColor: 'rgba(11, 23, 46, 0.88)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.18)',
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(30, 41, 59, 0.85)',
  },
  metaKey: {
    color: '#64748B',
    fontSize: 12.5,
  },
  metaVal: {
    color: '#F1F5F9',
    fontSize: 13,
    fontWeight: '600',
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(20, 83, 45, 0.55)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ADE80',
  },
  activeBadgeText: {
    color: '#86EFAC',
    fontSize: 10.5,
    fontWeight: '700',
  },
  expiryPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  expiryPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.38)',
    height: 48,
    borderRadius: 14,
  },
  deleteBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  offlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(13, 27, 51, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
  },
  offlineIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineCardTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  offlineCardSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  offlineActionBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
  },
  offlineActionBtnPinned: {
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  offlineActionText: {
    color: '#38BDF8',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
