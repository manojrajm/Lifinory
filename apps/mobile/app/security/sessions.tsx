import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { api, UserSessionInfo } from '../../src/services/api';

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Unknown';
  try {
    const d = new Date(iso);
    return `${d.toLocaleDateString([], { day: '2-digit', month: 'short' })} • ${d.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  } catch {
    return iso;
  }
}

export default function ActiveSessionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token, refreshProfile } = useAuth();

  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api.listSessions(token);
      setSessions(data);
    } catch (err: any) {
      Alert.alert('Load Failed', err.message || 'Could not load active sessions.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleRevokeSession = (session: UserSessionInfo) => {
    if (!token || session.current) return;
    Alert.alert(
      'Revoke Device Session?',
      `Sign out "${session.deviceName}" (${session.ipAddress}) immediately?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.revokeSession(token, session.id);
              await loadSessions();
              await refreshProfile();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Could not revoke session.');
            }
          },
        },
      ]
    );
  };

  const handleRevokeOthers = () => {
    if (!token) return;
    Alert.alert(
      'Sign Out All Other Devices?',
      'Only this current phone session will stay active.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out Others',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.revokeOtherSessions(token);
              await loadSessions();
              await refreshProfile();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Could not revoke other sessions.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 22) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Active Sessions</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 36 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadSessions();
            }}
            tintColor="#38BDF8"
          />
        }
      >
        <Text style={styles.subtitle}>
          Signed-in devices holding live Vault JWT authorization. Revoking a session blocks access immediately.
        </Text>

        {loading ? (
          <ActivityIndicator color="#38BDF8" size="large" style={{ marginTop: 40 }} />
        ) : (
          <>
            {sessions.map((s) => (
              <View key={s.id} style={[styles.sessionCard, s.current && styles.sessionCardCurrent]}>
                <View style={styles.sessionIconWrap}>
                  <Ionicons
                    name={s.deviceName.toLowerCase().includes('web') ? 'laptop-outline' : 'phone-portrait-outline'}
                    size={22}
                    color={s.current ? '#38BDF8' : '#94A3B8'}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.deviceTitle}>{s.deviceName}</Text>
                    {s.current ? (
                      <View style={styles.currentPill}>
                        <Text style={styles.currentPillText}>THIS DEVICE</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.metaText}>IP: {s.ipAddress}</Text>
                  <Text style={styles.metaText}>Signed in: {formatRelativeTime(s.createdAt)}</Text>
                </View>

                {!s.current ? (
                  <TouchableOpacity style={styles.revokeBtn} onPress={() => handleRevokeSession(s)}>
                    <Ionicons name="log-out-outline" size={18} color="#FCA5A5" />
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}

            {sessions.filter((s) => !s.current).length > 0 ? (
              <TouchableOpacity style={styles.revokeAllBtn} onPress={handleRevokeOthers}>
                <Ionicons name="shield-outline" size={18} color="#FCA5A5" />
                <Text style={styles.revokeAllText}>Sign Out All Other Sessions</Text>
              </TouchableOpacity>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#040914' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0E1A30',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  scrollContent: { paddingHorizontal: 18, paddingTop: 6 },
  subtitle: { color: '#94A3B8', fontSize: 13, lineHeight: 19, marginBottom: 18 },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#0B162C',
    borderWidth: 1,
    borderColor: '#172A4A',
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
  },
  sessionCardCurrent: { borderColor: 'rgba(56, 189, 248, 0.45)' },
  sessionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#071122',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  deviceTitle: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  currentPill: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  currentPillText: { color: '#38BDF8', fontSize: 9.5, fontWeight: '800' },
  metaText: { color: '#94A3B8', fontSize: 11.5, marginTop: 1 },
  revokeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  revokeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    marginTop: 8,
  },
  revokeAllText: { color: '#FCA5A5', fontSize: 13.5, fontWeight: '700' },
});
