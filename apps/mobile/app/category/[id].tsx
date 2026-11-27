import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Transition from 'react-native-screen-transitions';
import { useAuth } from '../../src/context/AuthContext';
import { api, VaultDocument, formatBytes } from '../../src/services/api';
import { CATEGORY_IMAGES, CATEGORY_SUBTITLES } from '../../src/constants/categories';

type FilterTab = 'ALL' | 'VERIFIED' | 'PENDING';

function isDocumentPending(doc: VaultDocument): boolean {
  if (doc.status !== 'ACTIVE') return true;
  if (!doc.expiryDate) return false;
  const expiryMs = new Date(doc.expiryDate).getTime();
  if (Number.isNaN(expiryMs)) return false;
  const thirtyDaysFromNow = Date.now() + 30 * 24 * 60 * 60 * 1000;
  return expiryMs <= thirtyDaysFromNow;
}

function formatUploadedDate(isoDate?: string): string {
  if (!isoDate) return 'Uploaded recently';
  try {
    const d = new Date(isoDate);
    const formatted = d.toLocaleDateString([], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    return `Uploaded on ${formatted}`;
  } catch {
    return 'Uploaded recently';
  }
}

export default function CategoryDetailScreen() {
  const { id, slug, name } = useLocalSearchParams<{
    id: string;
    slug?: string;
    name?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchCategoryDocs = useCallback(async () => {
    if (!token || !id) return;
    try {
      const docs = await api.getDocuments(token, id);
      setDocuments(docs);
    } catch (e) {
      console.warn('Failed to fetch category documents', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, id]);

  useFocusEffect(
    useCallback(() => {
      fetchCategoryDocs();
    }, [fetchCategoryDocs])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchCategoryDocs();
  };

  const verifiedCount = useMemo(
    () => documents.filter((d) => !isDocumentPending(d)).length,
    [documents]
  );
  const pendingCount = useMemo(
    () => documents.filter((d) => isDocumentPending(d)).length,
    [documents]
  );

  const displayedDocs = useMemo(() => {
    if (activeFilter === 'VERIFIED') {
      return documents.filter((d) => !isDocumentPending(d));
    }
    if (activeFilter === 'PENDING') {
      return documents.filter((d) => isDocumentPending(d));
    }
    return documents;
  }, [documents, activeFilter]);

  const categorySlug = (slug || 'finance').toLowerCase();
  const categoryTitle = name || 'Vault Category';
  const heroSource =
    CATEGORY_IMAGES[categorySlug] || require('../../assets/Cards/Finance.jpeg');
  const heroSubtitle =
    CATEGORY_SUBTITLES[categorySlug] ||
    'Keep your sovereign vault documents safe and organized.';

  return (
    <View style={styles.container}>
      {/* Deep midnight obsidian gradient backdrop */}
      <LinearGradient
        colors={['#050B16', '#081326', '#040914']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <Transition.ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 104, 118) },
        ]}
        showsVerticalScrollIndicator={false}
        bounces
        overScrollMode="always"
        nestedScrollEnabled
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#38BDF8" />
        }
      >
        {/* 1. FULL-BLEED HERO IMAGE HEADER */}
        <View style={styles.heroBanner}>
          <Image
            source={heroSource}
            fadeDuration={0}
            resizeMode="cover"
            style={styles.heroBannerImage}
          />
          <LinearGradient
            colors={[
              'rgba(5, 11, 22, 0.5)',
              'rgba(5, 11, 22, 0.04)',
              'rgba(5, 11, 22, 0.35)',
              '#050B16',
            ]}
            locations={[0, 0.38, 0.78, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          <View style={[styles.heroContent, { paddingTop: Math.max(insets.top + 8, 44) }]}>
            <View style={styles.heroNavRow}>
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => router.back()}
                activeOpacity={0.75}
              >
                <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.heroTitle} numberOfLines={1}>
                {categoryTitle}
              </Text>
              <View style={{ width: 38 }} />
            </View>

            <View style={styles.heroFooterTextWrap}>
              <Text style={styles.heroSubtitle}>{heroSubtitle}</Text>
            </View>
          </View>
        </View>

        {/* 2. FILTER PILLS: All | Verified | Pending */}
        <View style={styles.pillsRow}>
          <TouchableOpacity
            onPress={() => setActiveFilter('ALL')}
            activeOpacity={0.8}
            style={styles.pillWrapper}
          >
            {activeFilter === 'ALL' ? (
              <LinearGradient
                colors={['#60A5FA', '#2563EB']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.pillActive}
              >
                <Text style={styles.pillTextActive}>All ({documents.length})</Text>
              </LinearGradient>
            ) : (
              <View style={styles.pillInactive}>
                <Text style={styles.pillTextInactive}>All ({documents.length})</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveFilter('VERIFIED')}
            activeOpacity={0.8}
            style={styles.pillWrapper}
          >
            {activeFilter === 'VERIFIED' ? (
              <LinearGradient
                colors={['#60A5FA', '#2563EB']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.pillActive}
              >
                <Text style={styles.pillTextActive}>Verified ({verifiedCount})</Text>
              </LinearGradient>
            ) : (
              <View style={styles.pillInactive}>
                <Text style={styles.pillTextInactive}>Verified ({verifiedCount})</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveFilter('PENDING')}
            activeOpacity={0.8}
            style={styles.pillWrapper}
          >
            {activeFilter === 'PENDING' ? (
              <LinearGradient
                colors={['#60A5FA', '#2563EB']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.pillActive}
              >
                <Text style={styles.pillTextActive}>Pending ({pendingCount})</Text>
              </LinearGradient>
            ) : (
              <View style={styles.pillInactive}>
                <Text style={styles.pillTextInactive}>Pending ({pendingCount})</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* 3. DOCUMENT CARDS LIST */}
        <View style={styles.listContainer}>
          {loading ? (
            <ActivityIndicator color="#38BDF8" size="large" style={{ marginTop: 32 }} />
          ) : displayedDocs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="folder-open-outline" size={38} color="#38BDF8" />
              <Text style={styles.emptyTitle}>No Documents Found</Text>
              <Text style={styles.emptySubtitle}>
                {activeFilter === 'ALL'
                  ? `Tap "Upload Document" below to add files to ${categoryTitle}.`
                  : `No ${activeFilter.toLowerCase()} documents in this category right now.`}
              </Text>
            </View>
          ) : (
            displayedDocs.map((doc) => {
              const pending = isDocumentPending(doc);
              return (
                <TouchableOpacity
                  key={doc.id}
                  style={styles.docCard}
                  onPress={() => router.push(`/document/${doc.id}`)}
                  activeOpacity={0.82}
                >
                  <LinearGradient
                    colors={pending ? ['#F59E0B', '#B45309'] : ['#3B82F6', '#1D4ED8']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.docLeftBadge}
                  >
                    <Ionicons
                      name={pending ? 'shield-half-outline' : 'document-text'}
                      size={22}
                      color="#FFFFFF"
                    />
                  </LinearGradient>

                  <View style={styles.docCenter}>
                    <Text style={styles.docTitle} numberOfLines={2}>
                      {doc.displayName}
                    </Text>
                    <Text style={styles.docSubtitle} numberOfLines={1}>
                      {formatUploadedDate(doc.createdAt)} • {formatBytes(doc.sizeBytes)}
                    </Text>
                  </View>

                  {pending ? (
                    <View style={styles.pendingCircle}>
                      <Ionicons name="time-outline" size={16} color="#F59E0B" />
                    </View>
                  ) : (
                    <View style={styles.verifiedCircle}>
                      <Ionicons name="checkmark" size={14} color="#052E16" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </Transition.ScrollView>

      {/* 4. STICKY BOTTOM UPLOAD BUTTON */}
      <View
        style={[
          styles.stickyFooter,
          { paddingBottom: Math.max(insets.bottom + 12, 20) },
        ]}
      >
        <TouchableOpacity
          style={styles.uploadCtaWrapper}
          onPress={() =>
            router.push({
              pathname: '/(tabs)/upload',
              params: { categoryId: id },
            })
          }
          activeOpacity={0.86}
        >
          <LinearGradient
            colors={['#2563EB', '#1D4ED8', '#1E3A8A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.uploadCtaGradient}
          >
            <Ionicons name="cloud-upload-outline" size={20} color="#FFFFFF" />
            <Text style={styles.uploadCtaText}>Upload Document</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050B16',
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroBanner: {
    width: '100%',
    height: 265,
    overflow: 'hidden',
    position: 'relative',
  },
  heroBannerImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  heroContent: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  heroNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(5, 11, 22, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  heroTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    paddingHorizontal: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  heroFooterTextWrap: {
    marginTop: 'auto',
  },
  heroSubtitle: {
    color: '#E2E8F0',
    fontSize: 13,
    lineHeight: 19,
    maxWidth: '88%',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    marginTop: 6,
    marginBottom: 18,
  },
  pillWrapper: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  pillActive: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
  },
  pillInactive: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: 'rgba(15, 28, 52, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  pillTextInactive: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  listContainer: {
    paddingHorizontal: 18,
    gap: 12,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(12, 23, 46, 0.88)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    gap: 14,
  },
  docLeftBadge: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docCenter: {
    flex: 1,
  },
  docTitle: {
    color: '#F8FAFC',
    fontSize: 14.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  docSubtitle: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 4,
  },
  verifiedCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(12, 23, 46, 0.72)',
    borderRadius: 18,
    padding: 28,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    marginTop: 12,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySubtitle: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  stickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    elevation: 12,
    paddingHorizontal: 18,
    paddingTop: 12,
    backgroundColor: 'rgba(5, 11, 22, 0.92)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(56, 189, 248, 0.12)',
  },
  uploadCtaWrapper: {
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  uploadCtaGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 54,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.45)',
  },
  uploadCtaText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
});
