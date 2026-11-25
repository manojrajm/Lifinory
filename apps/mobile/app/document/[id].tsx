import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
  Platform,
  Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import {
  api,
  DocumentDetailResponse,
  VaultCategory,
  formatBytes,
} from '../../src/services/api';

export default function DocumentViewerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [doc, setDoc] = useState<DocumentDetailResponse | null>(null);
  const [categoryName, setCategoryName] = useState<string>('Uncategorized');
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    if (!token || !id) return;

    const load = async () => {
      try {
        const [detail, auth, cats] = await Promise.all([
          api.getDocument(token, id),
          api.getDownloadUrl(token, id),
          api.getCategories(token),
        ]);
        setDoc(detail);
        setDownloadUrl(auth.downloadUrl);
        if (detail.categoryId) {
          const match = cats.find((c: VaultCategory) => c.id === detail.categoryId);
          if (match) setCategoryName(match.name);
        }
      } catch (err: any) {
        Alert.alert('Vault Error', err.message || 'Could not load document.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [token, id]);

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
    if (!downloadUrl || !doc) return null;
    const baseName = doc.originalFilename || `${doc.displayName}${inferExtension(doc.contentType)}`;
    const safeFilename = baseName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const destination = new File(Paths.cache, safeFilename);
    return File.downloadFileAsync(downloadUrl, destination, { idempotent: true });
  };

  const handlePreviewNative = async () => {
    if (!downloadUrl || !doc) return;
    if (Platform.OS === 'web') {
      Linking.openURL(downloadUrl);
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
        // Fallback smoothly to native share/open sheet if File.preview fails
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(localFile.uri, { mimeType: doc.contentType });
      }
    } catch (err: any) {
      Alert.alert('Preview Error', err.message || 'Unable to open document preview.');
    } finally {
      setDownloading(false);
    }
  };

  const handleShareOrSave = async () => {
    if (!downloadUrl || !doc) return;
    if (Platform.OS === 'web') {
      Linking.openURL(downloadUrl);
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
      Alert.alert('Download Failed', err.message || 'Could not download file from MinIO S3.');
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = () => {
    if (!token || !doc) return;
    Alert.alert(
      'Delete Document',
      `Permanently remove "${doc.displayName}" from your vault and MinIO S3 storage?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await api.deleteDocument(token, doc.id);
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
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.topTitle} numberOfLines={1}>
          {doc?.displayName || 'Vault Viewer'}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#38BDF8" />
          <Text style={styles.loadingText}>Authorizing secure S3 stream...</Text>
        </View>
      ) : !doc ? (
        <View style={styles.centerBox}>
          <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
          <Text style={styles.loadingText}>Document not found.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Secure Preview Card */}
          <View style={styles.previewBox}>
            {isImage && downloadUrl && !imageError ? (
              <TouchableOpacity activeOpacity={0.9} onPress={handlePreviewNative}>
                <Image
                  source={{ uri: downloadUrl }}
                  style={styles.previewImage}
                  resizeMode="contain"
                  onError={() => setImageError(true)}
                />
                <View style={styles.tapHintBadge}>
                  <Ionicons name="expand-outline" size={12} color="#FFFFFF" />
                  <Text style={styles.tapHintText}>Tap for full screen</Text>
                </View>
              </TouchableOpacity>
            ) : (
              <View style={styles.docPreviewPlaceholder}>
                <View style={styles.docBigIcon}>
                  <Ionicons
                    name={doc.contentType === 'application/pdf' ? 'document-text' : 'document'}
                    size={42}
                    color="#38BDF8"
                  />
                </View>
                <Text style={styles.fileNameTitle}>{doc.originalFilename || doc.displayName}</Text>
                <Text style={styles.fileMimeText}>
                  {doc.contentType || 'Binary Object'} • {formatBytes(doc.sizeBytes)}
                </Text>
                <TouchableOpacity
                  style={styles.openPreviewBtn}
                  onPress={handlePreviewNative}
                  disabled={downloading}
                >
                  {downloading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="eye-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.openPreviewText}>OPEN DOCUMENT PREVIEW</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Metadata Card */}
          <Text style={styles.sectionLabel}>SECURITY & METADATA</Text>
          <View style={styles.metaCard}>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Status</Text>
              <View style={styles.activeBadge}>
                <Text style={styles.activeBadgeText}>{doc.status}</Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Category</Text>
              <Text style={styles.metaVal}>{categoryName}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Document Type</Text>
              <Text style={styles.metaVal}>{doc.documentType}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Storage Size</Text>
              <Text style={styles.metaVal}>{formatBytes(doc.sizeBytes)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Version</Text>
              <Text style={styles.metaVal}>v{doc.currentVersionNumber}</Text>
            </View>
            {doc.expiryDate ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Expiry Date</Text>
                <Text style={[styles.metaVal, { color: '#F59E0B' }]}>{doc.expiryDate}</Text>
              </View>
            ) : null}
            {doc.description ? (
              <View style={[styles.metaRow, { borderBottomWidth: 0, flexDirection: 'column', alignItems: 'flex-start', gap: 4 }]}>
                <Text style={styles.metaKey}>Notes</Text>
                <Text style={styles.metaVal}>{doc.description}</Text>
              </View>
            ) : null}
          </View>

          {/* Action Buttons: Open Preview + Download/Share */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.actionBtnHalf, styles.actionSecondaryBtn]}
              onPress={handlePreviewNative}
              disabled={downloading || deleting}
            >
              <Ionicons name="eye-outline" size={18} color="#38BDF8" />
              <Text style={styles.actionSecondaryText}>OPEN PREVIEW</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtnHalf, styles.actionPrimaryBtn]}
              onPress={handleShareOrSave}
              disabled={downloading || deleting}
            >
              {downloading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="share-social-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.actionPrimaryText}>SHARE / SAVE</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={handleDelete}
            disabled={deleting || downloading}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B14',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#0B1120',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  topTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginHorizontal: 10,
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
    padding: 20,
    paddingBottom: 44,
  },
  previewBox: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    overflow: 'hidden',
    marginBottom: 22,
  },
  previewImage: {
    width: '100%',
    height: 280,
    backgroundColor: '#0B1120',
  },
  tapHintBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(7, 11, 20, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  tapHintText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  docPreviewPlaceholder: {
    alignItems: 'center',
    padding: 28,
  },
  docBigIcon: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  fileNameTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  fileMimeText: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 18,
  },
  openPreviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0284C7',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  openPreviewText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1,
    marginBottom: 10,
  },
  metaCard: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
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
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  activeBadgeText: {
    color: '#22C55E',
    fontSize: 10,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  actionBtnHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 50,
    borderRadius: 12,
  },
  actionSecondaryBtn: {
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.45)',
  },
  actionSecondaryText: {
    color: '#38BDF8',
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  actionPrimaryBtn: {
    backgroundColor: '#0284C7',
  },
  actionPrimaryText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.6,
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
    borderRadius: 12,
  },
  deleteBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
});
