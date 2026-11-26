import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Animated,
  Easing,
  BackHandler,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { api, VaultDocument, formatBytes } from '../../src/services/api';
import { CATEGORY_IMAGES, CATEGORY_SUBTITLES } from '../../src/constants/categories';

type FilterTab = 'ALL' | 'VERIFIED' | 'PENDING';

/**
 * Checks whether an active document requires attention (expiring within 30 days or already expired)
 * or is not yet ACTIVE, so it appears cleanly under the Pending filter tab.
 */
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
  const { id, slug, name, ox, oy, ow, oh } = useLocalSearchParams<{
    id: string;
    slug?: string;
    name?: string;
    ox?: string;
    oy?: string;
    ow?: string;
    oh?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { token } = useAuth();

  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const originMetrics = useMemo(() => {
    const sw = Math.max(320, screenWidth);
    const sh = Math.max(640, screenHeight);
    const cardW = ow ? parseFloat(ow) : sw * 0.44;
    const cardH = oh ? parseFloat(oh) : 92;
    const cardX = ox ? parseFloat(ox) : sw / 2 - cardW / 2;
    const cardY = oy ? parseFloat(oy) : sh * 0.45;
    return { sw, sh, cardX, cardY, cardW, cardH };
  }, [ox, oy, ow, oh, screenWidth, screenHeight]);

  // Animated values (clipped window bounds + separate opacity fade at final merge)
  const zoomProgress = useRef(new Animated.Value(0)).current;
  const windowOpacity = useRef(new Animated.Value(1)).current;
  const isClosingRef = useRef(false);

  useEffect(() => {
    Animated.timing(zoomProgress, {
      toValue: 1,
      duration: 430,
      easing: Easing.bezier(0.2, 0.9, 0.25, 1),
      useNativeDriver: false,
    }).start();
  }, [zoomProgress]);

  const handleBackZoomOut = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    Animated.sequence([
      Animated.timing(zoomProgress, {
        toValue: 0,
        duration: 380,
        easing: Easing.bezier(0.32, 0.05, 0.22, 1),
        useNativeDriver: false,
      }),
      Animated.timing(windowOpacity, {
        toValue: 0,
        duration: 70,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start(() => {
      router.back();
    });
  }, [zoomProgress, windowOpacity, router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackZoomOut();
      return true;
    });
    return () => sub.remove();
  }, [handleBackZoomOut]);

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

  const animLeft = zoomProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [originMetrics.cardX, 0],
  });
  const animTop = zoomProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [originMetrics.cardY, 0],
  });
  const animWidth = zoomProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [originMetrics.cardW, originMetrics.sw],
  });
  const animHeight = zoomProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [originMetrics.cardH, originMetrics.sh],
  });
  const animRadius = zoomProgress.interpolate({
    inputRange: [0, 0.85, 1],
    outputRange: [16, 16, 0],
  });
  const backdropOpacity = zoomProgress.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0, 0.55, 0.88],
  });
  const cardCoverOpacity = zoomProgress.interpolate({
    inputRange: [0, 0.25, 0.55, 1],
    outputRange: [1, 0.85, 0, 0],
  });
  const detailOpacity = zoomProgress.interpolate({
    inputRange: [0, 0.22, 0.68, 1],
    outputRange: [0, 0.25, 0.92, 1],
  });

  return (
    <View style={styles.transparentHost}>
      {/* Dimmed Home screen remains visible underneath during expand & reverse merge */}
      <Animated.View style={[styles.scrimBackdrop, { opacity: backdropOpacity }]} />

      <Animated.View
        style={[
          styles.flyingWindow,
          {
            left: animLeft,
            top: animTop,
            width: animWidth,
            height: animHeight,
            borderRadius: animRadius,
            opacity: windowOpacity,
          },
        ]}
      >
        {/* Full-Width Detail Content anchored at (0,0) inside clipped window */}
        <Animated.View
          style={[
            styles.fixedPageCanvas,
            {
              width: originMetrics.sw,
              height: originMetrics.sh,
              opacity: detailOpacity,
            },
          ]}
        >
          {/* Deep midnight obsidian gradient backdrop */}
          <LinearGradient
            colors={['#050B16', '#081326', '#040914']}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 96, 110) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#38BDF8" />
        }
      >
        {/* 1. FULL-BLEED HERO IMAGE HEADER (fadeDuration=0 prevents white/empty frame on Android) */}
        <View style={[styles.heroBanner, { paddingTop: Math.max(insets.top + 8, 44) }]}>
          <Image
            source={heroSource}
            fadeDuration={0}
            resizeMode="cover"
            style={styles.heroBannerImage}
          />
          {/* Top-and-bottom seamless dark gradient scrim */}
          <LinearGradient
            colors={[
              'rgba(5, 11, 22, 0.72)',
              'rgba(5, 11, 22, 0.18)',
              'rgba(5, 11, 22, 0.78)',
              '#050B16',
            ]}
            locations={[0, 0.36, 0.78, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          {/* Header Bar */}
          <View style={styles.heroNavRow}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={handleBackZoomOut}
              activeOpacity={0.75}
            >
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.heroTitle} numberOfLines={1}>
              {categoryTitle}
            </Text>
            <View style={{ width: 38 }} />
          </View>

          {/* Hero Bottom Subtitle */}
          <View style={styles.heroFooterTextWrap}>
            <Text style={styles.heroSubtitle}>{heroSubtitle}</Text>
          </View>
        </View>

        {/* 2. FILTER PILLS + LIST */}
        <View>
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

        {/* 3. DOCUMENTS LIST */}
        <View style={styles.listContainer}>
          {loading ? (
            <ActivityIndicator color="#38BDF8" size="large" style={{ marginTop: 32 }} />
          ) : displayedDocs.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="folder-open-outline" size={30} color="#38BDF8" />
              </View>
              <Text style={styles.emptyTitle}>
                {activeFilter === 'PENDING'
                  ? 'No Pending Documents'
                  : 'No Documents Yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {activeFilter === 'PENDING'
                  ? 'All documents in this category are verified and up to date.'
                  : `Tap "Upload Document" below to secure your first file in ${categoryTitle}.`}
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
                  {/* Left Rounded Status Icon Tile */}
                  <LinearGradient
                    colors={
                      pending
                        ? ['#F59E0B', '#D97706']
                        : ['#3B82F6', '#1D4ED8']
                    }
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

                  {/* Center Title & Date */}
                  <View style={styles.docCenter}>
                    <Text style={styles.docTitle} numberOfLines={2}>
                      {doc.displayName}
                    </Text>
                    <Text style={styles.docSubtitle} numberOfLines={1}>
                      {formatUploadedDate(doc.createdAt)} • {formatBytes(doc.sizeBytes)}
                    </Text>
                  </View>

                  {/* Right Status Circle */}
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
        </View>
      </ScrollView>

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
        </Animated.View>

        {/* Exact Card Cover Layer (visible at progress=0 so shrink merges pixel-cleanly into card) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.cardCoverLayer, { opacity: cardCoverOpacity }]}
        >
          <Image
            source={heroSource}
            fadeDuration={0}
            resizeMode="cover"
            style={styles.heroBannerImage}
          />
          <LinearGradient
            colors={[
              'rgba(6, 12, 26, 0.96)',
              'rgba(6, 12, 26, 0.74)',
              'rgba(6, 12, 26, 0.14)',
            ]}
            locations={[0, 0.48, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.cardCoverTextWrap}>
            <Text style={styles.cardCoverTitle} numberOfLines={2}>
              {categoryTitle}
            </Text>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  transparentHost: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrimBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#02060E',
  },
  flyingWindow: {
    position: 'absolute',
    backgroundColor: '#050B16',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 22,
    elevation: 20,
  },
  fixedPageCanvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: '#050B16',
  },
  cardCoverLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    padding: 12,
  },
  cardCoverTextWrap: {
    justifyContent: 'center',
    maxWidth: '68%',
  },
  cardCoverTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroBanner: {
    height: 265,
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  heroBannerImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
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
    fontSize: 18,
    fontWeight: '700',
    marginHorizontal: 10,
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroFooterTextWrap: {
    maxWidth: '78%',
  },
  heroSubtitle: {
    color: '#E2E8F0',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  pillsRow: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    gap: 10,
    marginTop: 4,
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
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(15, 29, 58, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  pillTextInactive: {
    color: '#CBD5E1',
    fontSize: 12.5,
    fontWeight: '600',
  },
  listContainer: {
    paddingHorizontal: 18,
    gap: 12,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(13, 25, 48, 0.85)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.14)',
    gap: 14,
  },
  docLeftBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docCenter: {
    flex: 1,
  },
  docTitle: {
    color: '#FFFFFF',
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
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 30,
    backgroundColor: 'rgba(13, 25, 48, 0.85)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.18)',
    gap: 8,
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    paddingTop: 12,
    backgroundColor: 'rgba(5, 11, 22, 0.92)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(56, 189, 248, 0.12)',
  },
  uploadCtaWrapper: {
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.45)',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  uploadCtaGradient: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  uploadCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
