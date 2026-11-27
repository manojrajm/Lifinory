import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { api, ShareLinkItem } from '../../src/services/api';
import { QrCodeMatrix } from '../../src/components/QrCodeMatrix';

function formatRemaining(expiresAt: string): string {
  const diffSec = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
  if (diffSec <= 0) return 'Expired';
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    return `${d}d ${h % 24}h left`;
  }
  if (h > 0) return `${h}h ${m}m left`;
  return `${Math.max(1, m)}m left`;
}

export default function ActiveSharesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [tab, setTab] = useState<'ACTIVE' | 'HISTORY'>('ACTIVE');
  const [items, setItems] = useState<ShareLinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [qrTarget, setQrTarget] = useState<ShareLinkItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadShares = useCallback(async (isRefresh = false) => {
    if (!token) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const list = await api.listShares(token);
      setItems(list);
    } catch (err: any) {
      Alert.alert('Shares Error', err?.message || 'Unable to load shared links.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    loadShares(false);
  }, [loadShares]);

  const activeItems = useMemo(
    () => items.filter((i) => i.effectiveStatus === 'ACTIVE'),
    [items]
  );
  const historyItems = useMemo(
    () => items.filter((i) => i.effectiveStatus !== 'ACTIVE'),
    [items]
  );
  const visibleItems = tab === 'ACTIVE' ? activeItems : historyItems;

  const handleCopy = async (item: ShareLinkItem) => {
    await Clipboard.setStringAsync(item.shareUrl);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleRevoke = (item: ShareLinkItem) => {
    if (!token) return;
    Alert.alert(
      'Revoke Share Link',
      `Immediately block "${item.recipientLabel}" from viewing "${item.documentTitle}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke Now',
          style: 'destructive',
          onPress: async () => {
            setRevokingId(item.id);
            try {
              const updated = await api.revokeShareLink(token, item.id);
              setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
            } catch (err: any) {
              Alert.alert('Revoke Failed', err?.message || 'Could not revoke link.');
            } finally {
              setRevokingId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 48) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Active Secure Shares</Text>
          <Text style={styles.headerSub}>Instant kill switch & view telemetry</Text>
        </View>
        <TouchableOpacity onPress={() => loadShares(true)} style={styles.iconBtn}>
          <Ionicons name="refresh" size={18} color="#38BDF8" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'ACTIVE' && styles.tabBtnActive]}
          onPress={() => setTab('ACTIVE')}
        >
          <Text style={[styles.tabText, tab === 'ACTIVE' && styles.tabTextActive]}>
            Active ({activeItems.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'HISTORY' && styles.tabBtnActive]}
          onPress={() => setTab('HISTORY')}
        >
          <Text style={[styles.tabText, tab === 'HISTORY' && styles.tabTextActive]}>
            Revoked / Expired ({historyItems.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadShares(true)}
              tintColor="#38BDF8"
            />
          }
        >
          {visibleItems.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="link-outline" size={34} color="#475569" />
              <Text style={styles.emptyTitle}>
                {tab === 'ACTIVE' ? 'No Active Share Links' : 'No Share History Yet'}
              </Text>
              <Text style={styles.emptySub}>
                Open any Vault document and tap Share → Time-Limited Share Link to issue a PIN-protected link.
              </Text>
            </View>
          ) : (
            visibleItems.map((item) => {
              const isActive = item.effectiveStatus === 'ACTIVE';
              return (
                <View key={item.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.docTitle} numberOfLines={1}>
                        {item.documentTitle}
                      </Text>
                      <Text style={styles.recipientText}>
                        Recipient: {item.recipientLabel}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusPill,
                        isActive ? styles.statusActive : styles.statusRevoked,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: isActive ? '#34D399' : '#FCA5A5' },
                        ]}
                      >
                        {item.effectiveStatus}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaStrip}>
                    <Text style={styles.metaItem}>
                      {isActive ? formatRemaining(item.expiresAt) : item.effectiveStatus}
                    </Text>
                    <Text style={styles.metaItem}>•</Text>
                    <Text style={styles.metaItem}>
                      {item.viewCount} view{item.viewCount === 1 ? '' : 's'}
                      {item.maxViews ? ` / ${item.maxViews}` : ''}
                    </Text>
                    <Text style={styles.metaItem}>•</Text>
                    <Text style={styles.metaItem}>
                      {item.allowDownload ? 'Download OK' : 'View-Only'}
                    </Text>
                    {item.pinProtected ? (
                      <>
                        <Text style={styles.metaItem}>•</Text>
                        <Text style={[styles.metaItem, { color: '#FCD34D' }]}>PIN</Text>
                      </>
                    ) : null}
                  </View>

                  {isActive ? (
                    <View style={styles.cardActions}>
                      <TouchableOpacity style={styles.miniBtn} onPress={() => handleCopy(item)}>
                        <Ionicons
                          name={copiedId === item.id ? 'checkmark' : 'copy-outline'}
                          size={14}
                          color="#38BDF8"
                        />
                        <Text style={styles.miniBtnText}>
                          {copiedId === item.id ? 'Copied' : 'Copy'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.miniBtn} onPress={() => setQrTarget(item)}>
                        <Ionicons name="qr-code-outline" size={14} color="#38BDF8" />
                        <Text style={styles.miniBtnText}>QR</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.revokeBtn}
                        onPress={() => handleRevoke(item)}
                        disabled={revokingId === item.id}
                      >
                        {revokingId === item.id ? (
                          <ActivityIndicator size="small" color="#FCA5A5" />
                        ) : (
                          <>
                            <Ionicons name="close-circle-outline" size={14} color="#FCA5A5" />
                            <Text style={styles.revokeText}>Revoke</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <Modal visible={Boolean(qrTarget)} transparent animationType="fade" onRequestClose={() => setQrTarget(null)}>
        <View style={styles.qrBackdrop}>
          <View style={styles.qrModal}>
            <Text style={styles.qrTitle}>{qrTarget?.documentTitle}</Text>
            <Text style={styles.qrSub}>Shared with {qrTarget?.recipientLabel}</Text>
            {qrTarget ? <QrCodeMatrix value={qrTarget.shareUrl} size={190} /> : null}
            <TouchableOpacity style={styles.qrCloseBtn} onPress={() => setQrTarget(null)}>
              <Text style={styles.qrCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#040914' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#0A1529',
    borderWidth: 1,
    borderColor: '#1E3252',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  headerSub: { color: '#94A3B8', fontSize: 12, marginTop: 1 },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: '#0A1529',
    borderWidth: 1,
    borderColor: '#1E3252',
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
    borderColor: '#38BDF8',
  },
  tabText: { color: '#94A3B8', fontSize: 12.5, fontWeight: '600' },
  tabTextActive: { color: '#38BDF8', fontWeight: '700' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 16, gap: 12 },
  emptyCard: {
    backgroundColor: '#0A1529',
    borderWidth: 1,
    borderColor: '#1E3252',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    marginTop: 24,
  },
  emptyTitle: { color: '#F8FAFC', fontSize: 15, fontWeight: '700', marginTop: 10 },
  emptySub: { color: '#94A3B8', fontSize: 12.5, textAlign: 'center', marginTop: 6, lineHeight: 18 },
  card: {
    backgroundColor: '#0A1529',
    borderWidth: 1,
    borderColor: '#1E3252',
    borderRadius: 16,
    padding: 15,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  docTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  recipientText: { color: '#94A3B8', fontSize: 12.5, marginTop: 2 },
  statusPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  statusActive: { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderColor: 'rgba(16, 185, 129, 0.35)' },
  statusRevoked: { backgroundColor: 'rgba(239, 68, 68, 0.14)', borderColor: 'rgba(239, 68, 68, 0.35)' },
  statusText: { fontSize: 10.5, fontWeight: '800' },
  metaStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  metaItem: { color: '#CBD5E1', fontSize: 11.5 },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: '#162844',
  },
  miniBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 10,
    paddingVertical: 9,
  },
  miniBtnText: { color: '#38BDF8', fontSize: 12, fontWeight: '700' },
  revokeBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 10,
    paddingVertical: 9,
  },
  revokeText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },
  qrBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  qrModal: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0A1529',
    borderWidth: 1,
    borderColor: '#1E3252',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
  },
  qrTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', textAlign: 'center' },
  qrSub: { color: '#94A3B8', fontSize: 12.5, marginTop: 4, marginBottom: 16 },
  qrCloseBtn: {
    marginTop: 18,
    width: '100%',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  qrCloseText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
});
