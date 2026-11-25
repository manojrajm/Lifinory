import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  TextInput,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { api, VaultCategory, VaultDocument, formatBytes } from '../../src/services/api';
import { Ionicons } from '@expo/vector-icons';

const FIVE_GB_BYTES = 5 * 1024 * 1024 * 1024;

export default function VaultHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();
  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!token) return;
    try {
      const [catList, docList] = await Promise.all([
        api.getCategories(token),
        api.getDocuments(token),
      ]);
      setCategories(catList);
      setDocuments(docList);
    } catch (e) {
      console.warn('Failed to fetch vault data', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const totalUsedBytes = useMemo(
    () => documents.reduce((acc, doc) => acc + (doc.sizeBytes || 0), 0),
    [documents]
  );

  const quotaPercent = useMemo(() => {
    if (totalUsedBytes <= 0) return 0;
    return Math.max(2, Math.min(100, Math.round((totalUsedBytes / FIVE_GB_BYTES) * 100)));
  }, [totalUsedBytes]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (selectedCategoryId && doc.categoryId !== selectedCategoryId) {
        return false;
      }
      if (q) {
        return (
          doc.displayName.toLowerCase().includes(q) ||
          doc.documentType.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [documents, selectedCategoryId, searchQuery]);

  const getCategoryIcon = (slug: string) => {
    switch (slug) {
      case 'identity': return 'id-card-outline';
      case 'insurance': return 'shield-outline';
      case 'finance': return 'cash-outline';
      case 'property': return 'home-outline';
      case 'health': return 'fitness-outline';
      case 'legal': return 'document-text-outline';
      default: return 'folder-outline';
    }
  };

  const activeCategoryName = useMemo(() => {
    if (!selectedCategoryId) return null;
    return categories.find((c) => c.id === selectedCategoryId)?.name || 'Filtered';
  }, [categories, selectedCategoryId]);

  return (
    <View style={styles.container}>
      {/* 1. TOP BAR: Welcome with user's name */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 12, 52) }]}>
        <View>
          <Text style={styles.welcomeGreeting}>Welcome back,</Text>
          <Text style={styles.userName}>{user?.fullName || 'Vault Owner'}</Text>
        </View>
        <View style={styles.badgeRow}>
          <View style={styles.statusPill}>
            <View style={styles.greenDot} />
            <Text style={styles.statusPillText}>VAULT SECURE</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#38BDF8" />
        }
      >
        {/* Real Storage Quota Card */}
        <View style={styles.storageCard}>
          <View style={styles.storageHeader}>
            <Text style={styles.storageTitle}>Private Storage (MinIO S3)</Text>
            <Text style={styles.storageValue}>{formatBytes(totalUsedBytes)} / 5 GB</Text>
          </View>
          <View style={styles.progressBarBackground}>
            <View style={[styles.progressBarFill, { width: `${quotaPercent}%` }]} />
          </View>
          <Text style={styles.storageSubtitle}>
            End-to-End Encrypted Bucket: <Text style={styles.monoText}>lifnory-vault-private</Text>
          </Text>
        </View>

        {/* Search + Quick Upload Bar */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color="#64748B" />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search vault documents..."
              placeholderTextColor="#475569"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={styles.quickUploadBtn}
            onPress={() => router.push('/(tabs)/upload')}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* 6 System Categories Grid */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>VAULT CATEGORIES</Text>
          {selectedCategoryId ? (
            <TouchableOpacity onPress={() => setSelectedCategoryId(null)}>
              <Text style={styles.clearFilterBadge}>CLEAR FILTER ✕</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.sectionBadge}>{categories.length || 6} SYSTEM</Text>
          )}
        </View>

        <View style={styles.categoryGrid}>
          {categories.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            const catDocCount = documents.filter((d) => d.categoryId === cat.id).length;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryCard, isSelected && styles.categoryCardActive]}
                onPress={() =>
                  setSelectedCategoryId(isSelected ? null : cat.id)
                }
                activeOpacity={0.8}
              >
                <View style={styles.catTopRow}>
                  <View style={styles.catIconCircle}>
                    <Ionicons name={getCategoryIcon(cat.slug) as any} size={22} color="#38BDF8" />
                  </View>
                  <Text style={styles.catCount}>{catDocCount}</Text>
                </View>
                <Text style={styles.catName} numberOfLines={1}>{cat.name}</Text>
                <Text style={styles.catSlug}>[{cat.slug}]</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Recent Verified Documents */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {activeCategoryName ? `${activeCategoryName.toUpperCase()} DOCUMENTS` : 'VERIFIED DOCUMENTS'}
          </Text>
          <Text style={styles.sectionBadge}>{filteredDocuments.length} ACTIVE</Text>
        </View>

        {loading ? (
          <ActivityIndicator color="#38BDF8" style={{ marginTop: 20 }} />
        ) : filteredDocuments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="document-outline" size={32} color="#64748B" />
            <Text style={styles.emptyText}>
              {documents.length === 0
                ? 'No documents in vault yet. Tap + to upload.'
                : 'No matching documents in this filter.'}
            </Text>
          </View>
        ) : (
          <View style={styles.docList}>
            {filteredDocuments.map((doc) => (
              <TouchableOpacity
                key={doc.id}
                style={styles.docCard}
                onPress={() => router.push(`/document/${doc.id}`)}
                activeOpacity={0.8}
              >
                <View style={styles.docIconBox}>
                  <Ionicons name="document-text" size={24} color="#38BDF8" />
                </View>
                <View style={styles.docInfo}>
                  <Text style={styles.docName} numberOfLines={1}>
                    {doc.displayName}
                  </Text>
                  <Text style={styles.docMeta}>
                    {doc.documentType} • {formatBytes(doc.sizeBytes)}
                    {doc.expiryDate ? ` • Exp: ${doc.expiryDate}` : ''}
                  </Text>
                </View>
                <View style={styles.activePill}>
                  <Text style={styles.activePillText}>{doc.status}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#475569" style={{ marginLeft: 6 }} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B14',
  },
  topBar: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: '#0B1120',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  welcomeGreeting: {
    fontSize: 13,
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  userName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  badgeRow: {
    alignItems: 'flex-end',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#22C55E',
  },
  statusPillText: {
    color: '#22C55E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  storageCard: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 16,
  },
  storageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  storageTitle: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  storageValue: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '700',
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: '#1E293B',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#38BDF8',
  },
  storageSubtitle: {
    color: '#64748B',
    fontSize: 11,
  },
  monoText: {
    color: '#94A3B8',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13.5,
  },
  quickUploadBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1,
  },
  sectionBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  clearFilterBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  categoryCard: {
    width: '48%',
    backgroundColor: '#0F172A',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'flex-start',
  },
  categoryCardActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
  },
  catTopRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  catIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  catCount: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  catName: {
    color: '#F1F5F9',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  catSlug: {
    color: '#64748B',
    fontSize: 10,
    textTransform: 'uppercase',
  },
  docList: {
    gap: 10,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  docIconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  docInfo: {
    flex: 1,
  },
  docName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 3,
  },
  docMeta: {
    color: '#64748B',
    fontSize: 11,
  },
  activePill: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  activePillText: {
    color: '#22C55E',
    fontSize: 10,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 30,
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 8,
  },
  emptyText: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
  },
});
