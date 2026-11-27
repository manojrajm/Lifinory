import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useAuth } from '../../../src/context/AuthContext';
import { api, formatBytes, HandoverDocumentItem } from '../../../src/services/api';

function formatDate(iso?: string): string {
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

export default function HandoverDocumentsScreen() {
  const { id, ownerName } = useLocalSearchParams<{ id: string; ownerName?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [docs, setDocs] = useState<HandoverDocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    if (!token || !id) return;
    try {
      const items = await api.listHandoverDocuments(token, id);
      setDocs(items);
    } catch (err: any) {
      Alert.alert('Emergency Access Unavailable', err?.message || 'Unable to load shared vault.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, id]);

  useFocusEffect(
    useCallback(() => {
      loadDocuments();
    }, [loadDocuments])
  );

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const handleOpenOrSave = async (doc: HandoverDocumentItem) => {
    if (!token || !id) return;
    setBusyDocId(doc.id);
    try {
      const auth = await api.getHandoverDocumentDownloadUrl(token, id, doc.id);
      if (Platform.OS === 'web') {
        Linking.openURL(auth.downloadUrl);
        return;
      }

      const rawName = doc.originalFilename || `${doc.displayName}.bin`;
      const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const targetFile = new File(Paths.cache, `handover_${safeName}`);
      const downloaded = await File.downloadFileAsync(auth.downloadUrl, targetFile, {
        idempotent: true,
      });

      try {
        if (await downloaded.canPreview({ mimeType: doc.contentType })) {
          await downloaded.preview({
            title: doc.displayName,
            mimeType: doc.contentType,
          });
          return;
        }
      } catch {
        // Fallback to native share/open sheet
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloaded.uri, {
          mimeType: doc.contentType,
          dialogTitle: doc.displayName,
        });
      } else {
        Alert.alert('Downloaded', `Saved to cache: ${downloaded.uri}`);
      }
    } catch (err: any) {
      Alert.alert('Unable to Open Document', err?.message || 'Could not download file.');
    } finally {
      setBusyDocId(null);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#050B16', '#0A1830', '#040914']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 44) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.topCenter}>
          <Text style={styles.topTitle} numberOfLines={1}>
            {ownerName ? `${ownerName}'s Vault` : 'Emergency Vault'}
          </Text>
          <Text style={styles.topSub}>Scoped Read-Only Handover Access</Text>
        </View>
        <View style={styles.readOnlyBadge}>
          <Ionicons name="shield-checkmark" size={12} color="#4ADE80" />
          <Text style={styles.readOnlyText}>READ ONLY</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 32, 48) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadDocuments();
            }}
            tintColor="#38BDF8"
          />
        }
      >
        <View style={styles.noticeCard}>
          <Ionicons name="information-circle-outline" size={20} color="#4ADE80" />
          <Text style={styles.noticeText}>
            Only categories explicitly permitted by the vault owner are visible here. Unscoped categories remain sealed.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color="#38BDF8" size="large" style={{ marginTop: 40 }} />
        ) : docs.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="folder-open-outline" size={38} color="#38BDF8" />
            <Text style={styles.emptyTitle}>No Documents in Permitted Scope</Text>
            <Text style={styles.emptySub}>
              The vault owner currently has no active files inside the shared categories.
            </Text>
          </View>
        ) : (
          docs.map((doc) => {
            const busy = busyDocId === doc.id;
            return (
              <TouchableOpacity
                key={doc.id}
                style={styles.docCard}
                onPress={() => handleOpenOrSave(doc)}
                disabled={busy}
                activeOpacity={0.82}
              >
                <LinearGradient
                  colors={['#0EA5E9', '#1D4ED8']}
                  style={styles.docIconBox}
                >
                  <Ionicons name="document-text-outline" size={22} color="#FFFFFF" />
                </LinearGradient>

                <View style={styles.docInfo}>
                  <Text style={styles.docTitle} numberOfLines={2}>
                    {doc.displayName}
                  </Text>
                  <Text style={styles.docMeta} numberOfLines={1}>
                    {doc.categoryName} • {formatBytes(doc.sizeBytes)} • {formatDate(doc.createdAt)}
                  </Text>
                </View>

                {busy ? (
                  <ActivityIndicator size="small" color="#38BDF8" />
                ) : (
                  <View style={styles.openPill}>
                    <Ionicons name="eye-outline" size={14} color="#38BDF8" />
                    <Text style={styles.openPillText}>Open</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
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
    backgroundColor: 'rgba(8, 17, 34, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(56, 189, 248, 0.14)',
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15, 29, 58, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCenter: {
    flex: 1,
  },
  topTitle: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '800',
  },
  topSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  readOnlyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(20, 83, 45, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.45)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  readOnlyText: {
    color: '#86EFAC',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  scrollContent: {
    padding: 18,
    gap: 12,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.28)',
    borderRadius: 14,
    padding: 13,
    marginBottom: 4,
  },
  noticeText: {
    flex: 1,
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 17,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 23, 46, 0.9)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    gap: 12,
  },
  docIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docInfo: {
    flex: 1,
  },
  docTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  docMeta: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 4,
  },
  openPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  openPillText: {
    color: '#38BDF8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(11, 23, 46, 0.85)',
    borderRadius: 18,
    padding: 28,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    marginTop: 12,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySub: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
});
