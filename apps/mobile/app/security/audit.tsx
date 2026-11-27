import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { api, AuditLogItem } from '../../src/services/api';

const FILTERS = ['ALL', 'SHARE', 'CIRCLE', 'VAULT', 'AUTH'] as const;

function iconForCategory(category: AuditLogItem['category']): {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
} {
  switch (category) {
    case 'SHARE':
      return { name: 'share-social-outline', color: '#38BDF8', bg: 'rgba(14, 165, 233, 0.16)' };
    case 'CIRCLE':
      return { name: 'people-outline', color: '#A78BFA', bg: 'rgba(139, 92, 246, 0.16)' };
    case 'VAULT':
      return { name: 'document-lock-outline', color: '#34D399', bg: 'rgba(16, 185, 129, 0.16)' };
    default:
      return { name: 'shield-checkmark-outline', color: '#FBBF24', bg: 'rgba(245, 158, 11, 0.16)' };
  }
}

export default function AuditLogScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ALL');
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadLogs = useCallback(
    async (isRefresh = false) => {
      if (!token) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await api.listAuditLogs(token, filter);
        setLogs(res);
      } catch (err: any) {
        Alert.alert('Audit Error', err?.message || 'Unable to load security activity.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, filter]
  );

  useEffect(() => {
    loadLogs(false);
  }, [loadLogs]);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 48) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Security & Audit Log</Text>
          <Text style={styles.sub}>Immutable activity timeline for your vault</Text>
        </View>
        <TouchableOpacity onPress={() => loadLogs(true)} style={styles.iconBtn}>
          <Ionicons name="refresh" size={18} color="#38BDF8" />
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map((f) => {
          const active = filter === f;
          return (
            <TouchableOpacity
              key={f}
              style={[styles.filterPill, active && styles.filterPillActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{f}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadLogs(true)}
              tintColor="#38BDF8"
            />
          }
        >
          {logs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="pulse-outline" size={34} color="#475569" />
              <Text style={styles.emptyTitle}>No Activity Recorded Yet</Text>
              <Text style={styles.emptySub}>
                New logins, document uploads, Trusted Circle handovers, and secure share views appear here automatically.
              </Text>
            </View>
          ) : (
            logs.map((row) => {
              const badge = iconForCategory(row.category);
              const when = new Date(row.createdAt).toLocaleString([], {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <View key={row.id} style={styles.logCard}>
                  <View style={[styles.logIcon, { backgroundColor: badge.bg }]}>
                    <Ionicons name={badge.name} size={18} color={badge.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.logTop}>
                      <Text style={styles.logAction}>{row.action.replace(/_/g, ' ')}</Text>
                      <Text style={styles.logTime}>{when}</Text>
                    </View>
                    <Text style={styles.logSummary}>{row.summary}</Text>
                    {row.actorLabel || row.ipAddress ? (
                      <Text style={styles.logMeta}>
                        {[row.actorLabel, row.ipAddress].filter(Boolean).join(' • ')}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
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
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  sub: { color: '#94A3B8', fontSize: 12, marginTop: 1 },
  filterScroll: { maxHeight: 46, marginBottom: 10 },
  filterRow: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#0A1529',
    borderWidth: 1,
    borderColor: '#1E3252',
  },
  filterPillActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
    borderColor: '#38BDF8',
  },
  filterText: { color: '#94A3B8', fontSize: 12, fontWeight: '700' },
  filterTextActive: { color: '#38BDF8' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { paddingHorizontal: 16, gap: 10 },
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
  logCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#0A1529',
    borderWidth: 1,
    borderColor: '#1E3252',
    borderRadius: 14,
    padding: 13,
  },
  logIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  logAction: { color: '#38BDF8', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  logTime: { color: '#64748B', fontSize: 11 },
  logSummary: { color: '#F8FAFC', fontSize: 13.5, fontWeight: '600', marginTop: 3 },
  logMeta: { color: '#94A3B8', fontSize: 11.5, marginTop: 4 },
});
