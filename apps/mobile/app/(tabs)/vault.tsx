import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  ImageBackground,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Transition from 'react-native-screen-transitions';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import { useAuth } from '../../src/context/AuthContext';
import { api, VaultCategory, VaultDocument, formatBytes } from '../../src/services/api';
import { CATEGORY_ORDER, CATEGORY_IMAGES } from '../../src/constants/categories';
import { categoryZoomId } from '../../src/constants/transitionState';
import { listOfflineDocuments } from '../../src/services/offlineVaultService';

const FIVE_GB_BYTES = 5 * 1024 * 1024 * 1024;

function formatUploadDate(isoDate?: string): string {
  if (!isoDate) return 'Recently';
  try {
    const d = new Date(isoDate);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (isToday) return `Today, ${timeStr}`;

    const dateStr = d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
    return `${dateStr}`;
  } catch {
    return 'Recently';
  }
}

/**
 * Pure React Native Circular Progress Ring (works in Expo Go without native SVG deps)
 */
function CircularQuotaRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  // Show a crisp minimum arc when any bytes are stored so ring feels alive
  const visualPct = clamped > 0 ? Math.max(clamped, 6) : 0;
  const rightRotation = visualPct <= 50 ? (visualPct / 50) * 180 - 180 : 0;
  const leftRotation = visualPct > 50 ? ((visualPct - 50) / 50) * 180 - 180 : -180;

  return (
    <View style={ringStyles.container}>
      <View style={ringStyles.trackRing} />
      {/* Right Half Clipped */}
      <View style={ringStyles.halfClipRight}>
        <View
          style={[
            ringStyles.halfArcRight,
            {
              borderColor: visualPct > 0 ? '#38BDF8' : 'transparent',
              transform: [{ rotate: `${rightRotation}deg` }],
            },
          ]}
        />
      </View>
      {/* Left Half Clipped */}
      <View style={ringStyles.halfClipLeft}>
        <View
          style={[
            ringStyles.halfArcLeft,
            {
              borderColor: visualPct > 50 ? '#38BDF8' : 'transparent',
              transform: [{ rotate: `${leftRotation}deg` }],
            },
          ]}
        />
      </View>
      <View style={ringStyles.innerCenter}>
        <Text style={ringStyles.pctText}>{clamped}%</Text>
      </View>
    </View>
  );
}

export default function VaultHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const { user, token, urgentReminderCount, refreshReminderBadge } = useAuth();

  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllDocs, setShowAllDocs] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineDocIds, setOfflineDocIds] = useState<Set<string>>(new Set());

  const fetchData = useCallback(async () => {
    if (!token) return;
    const pinnedList = await listOfflineDocuments();
    setOfflineDocIds(new Set(pinnedList.map((p) => p.docId)));

    try {
      const [catList, docList] = await Promise.all([
        api.getCategories(token),
        api.getDocuments(token),
      ]);
      setCategories(catList);
      setDocuments(docList);
      setOfflineMode(false);
    } catch (e) {
      console.warn('Failed to fetch vault data, checking offline vault', e);
      if (pinnedList.length > 0) {
        setOfflineMode(true);
        setDocuments(
          pinnedList.map((p) => ({
            id: p.docId,
            categoryId: p.categoryId,
            displayName: p.displayName,
            documentType: p.documentType,
            expiryDate: p.expiryDate,
            sizeBytes: p.sizeBytes,
            encrypted: p.isEncrypted,
            status: 'ACTIVE',
            createdAt: p.pinnedAt,
          }))
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
      refreshReminderBadge();
    }, [fetchData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const orderedCategories = useMemo(() => {
    const sorted = [...categories].sort((a, b) => {
      const idxA = CATEGORY_ORDER.indexOf(a.slug);
      const idxB = CATEGORY_ORDER.indexOf(b.slug);
      const rankA = idxA === -1 ? 99 : idxA;
      const rankB = idxB === -1 ? 99 : idxB;
      return rankA - rankB;
    });
    return showAllCategories ? sorted : sorted.slice(0, 6);
  }, [categories, showAllCategories]);

  const totalUsedBytes = useMemo(
    () => documents.reduce((acc, doc) => acc + (doc.sizeBytes || 0), 0),
    [documents]
  );

  const quotaPercent = useMemo(() => {
    if (totalUsedBytes <= 0) return 0;
    return Math.min(100, Math.round((totalUsedBytes / FIVE_GB_BYTES) * 100));
  }, [totalUsedBytes]);

  const filteredDocuments = useMemo(() => {
    const list = selectedCategoryId
      ? documents.filter((d) => d.categoryId === selectedCategoryId)
      : documents;
    return showAllDocs || selectedCategoryId ? list : list.slice(0, 5);
  }, [documents, selectedCategoryId, showAllDocs]);

  const activeCategoryName = useMemo(() => {
    if (!selectedCategoryId) return null;
    return categories.find((c) => c.id === selectedCategoryId)?.name || 'Filtered';
  }, [categories, selectedCategoryId]);

  const userInitial = user?.fullName?.trim().charAt(0).toUpperCase() || 'M';
  const firstNameDisplay = user?.fullName?.trim() || 'ManojRaj';

  const handleManagePress = () => {
    setSelectedCategoryId(null);
    setShowAllDocs(true);
    scrollRef.current?.scrollToEnd({ animated: true });
  };

  return (
    <View style={styles.container}>
      {/* Deep midnight sapphire background matching center mockup */}
      <LinearGradient
        colors={['#050B16', '#0A1830', '#060F20', '#040914']}
        locations={[0, 0.25, 0.65, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* 1. BRAND TOP HEADER BAR */}
      <View style={[styles.headerBar, { paddingTop: Math.max(insets.top + 8, 44) }]}>
        <View style={styles.brandLeft}>
          <Image
            source={require('../../assets/logooo.png')}
            style={styles.brandIcon}
            resizeMode="contain"
          />
          <View>
            <Text style={styles.brandName}>LiFNORY</Text>
            <Text style={styles.brandTagline}>Your Life. Secure in One Place.</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.bellButton}
            onPress={() => router.push('/(tabs)/reminders')}
            activeOpacity={0.75}
          >
            <Ionicons name="notifications-outline" size={20} color="#E2E8F0" />
            {urgentReminderCount > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {urgentReminderCount > 9 ? '9+' : urgentReminderCount}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.avatarButton}
            onPress={() => router.push('/(tabs)/profile')}
            activeOpacity={0.8}
          >
            {user?.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
            ) : (
              <LinearGradient
                colors={['#38BDF8', '#0284C7']}
                style={styles.avatarGradient}
              >
                <Text style={styles.avatarText}>{userInitial}</Text>
              </LinearGradient>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <Transition.ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#38BDF8" />
        }
      >
        {/* 2. HERO WELCOME BANNER CARD (Full-bleed TopCard artwork) */}
        <ImageBackground
          source={require('../../assets/Cards/Welcome_BG.png')}
          resizeMode="cover"
          style={styles.heroCard}
          imageStyle={styles.heroCardBgImage}
        >
          <View style={styles.heroTintOverlay} />

          <View style={styles.heroContentRow}>
            <View style={styles.heroLeft}>
              <Text style={styles.heroGreeting}>Welcome back,</Text>
              <Text style={styles.heroName} numberOfLines={1}>
                {firstNameDisplay} 👋
              </Text>
              <Text style={styles.heroSubtitle}>Your digital vault, always with you.</Text>
            </View>

            <View style={styles.heroBottomRight}>
              <View style={styles.vaultSecurePill}>
                <Ionicons name="checkmark-circle" size={13} color="#4ADE80" />
                <Text style={styles.vaultSecureText}>Vault Secure</Text>
              </View>
            </View>
          </View>
        </ImageBackground>

        {/* 3. VAULT STORAGE QUOTA CARD WITH CIRCULAR PROGRESS RING */}
        <View style={styles.storageCard}>
          <CircularQuotaRing percent={quotaPercent} />

          <View style={styles.storageCenter}>
            <Text style={styles.storageLabel}>Vault Storage</Text>
            <View style={styles.storageSizeRow}>
              <Text style={styles.storageUsed}>{formatBytes(totalUsedBytes)}</Text>
              <Text style={styles.storageTotal}> / 5 GB</Text>
            </View>
            <View style={styles.encryptedRow}>
              <View style={styles.greenDot} />
              <Text style={styles.encryptedText}>End-to-End Encrypted</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.manageButton}
            onPress={handleManagePress}
            activeOpacity={0.8}
          >
            <Text style={styles.manageButtonText}>Manage →</Text>
          </TouchableOpacity>
        </View>

        {/* 4. VAULT CATEGORIES 2-COLUMN IMAGE GRID */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Vault Categories</Text>
          <TouchableOpacity
            onPress={() => setShowAllCategories((prev) => !prev)}
            activeOpacity={0.7}
          >
            <Text style={styles.viewAllLink}>
              {showAllCategories ? 'Show Less' : 'View All →'}
            </Text>
          </TouchableOpacity>
        </View>

        {activeCategoryName && (
          <TouchableOpacity
            style={styles.activeFilterChip}
            onPress={() => setSelectedCategoryId(null)}
            activeOpacity={0.8}
          >
            <Text style={styles.activeFilterText}>
              Showing: {activeCategoryName}
            </Text>
            <Ionicons name="close-circle" size={16} color="#38BDF8" />
          </TouchableOpacity>
        )}

        <View style={styles.categoryGrid}>
          {orderedCategories.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            const catCount = documents.filter((d) => d.categoryId === cat.id).length;
            const bgSource =
              CATEGORY_IMAGES[cat.slug] || require('../../assets/Cards/Finance.jpeg');

            return (
              <Transition.Boundary
                key={cat.id}
                id={cat.id}
                anchor="top"
                scaleMode="uniform"
                style={[styles.categoryCard, isSelected && styles.categoryCardSelected]}
                onPress={() => {
                  categoryZoomId.value = cat.id;
                  router.push({
                    pathname: '/category/[id]',
                    params: { id: cat.id, slug: cat.slug, name: cat.name },
                  });
                }}
              >
                <ImageBackground
                  source={bgSource}
                  style={styles.catBg}
                  imageStyle={styles.catBgImage}
                  resizeMode="cover"
                  fadeDuration={0}
                >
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

                  <View style={styles.catOverlayContent}>
                    <Text style={styles.catTitle} numberOfLines={2}>
                      {cat.name}
                    </Text>

                    <View style={styles.catBottomRow}>
                      <Text style={styles.catFileCount}>
                        {catCount} {catCount === 1 ? 'File' : 'Files'}
                      </Text>
                      <View style={styles.catChevronCircle}>
                        <Ionicons name="chevron-forward" size={12} color="#E2E8F0" />
                      </View>
                    </View>
                  </View>
                </ImageBackground>
              </Transition.Boundary>
            );
          })}
        </View>

        {/* 5. RECENT DOCUMENTS SECTION */}
        {offlineMode && (
          <View style={styles.offlineBanner}>
            <Ionicons name="cloud-offline-outline" size={16} color="#FBBF24" />
            <Text style={styles.offlineBannerText}>
              Offline Mode — Showing {offlineDocIds.size} pinned vault{' '}
              {offlineDocIds.size === 1 ? 'document' : 'documents'}
            </Text>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {activeCategoryName ? `${activeCategoryName} Files` : 'Recent Documents'}
          </Text>
          {documents.length > 0 && (
            <TouchableOpacity
              onPress={() => setShowAllDocs((prev) => !prev)}
              activeOpacity={0.7}
            >
              <Text style={styles.viewAllLink}>
                {showAllDocs ? 'Show Recent' : 'View All →'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <ActivityIndicator color="#38BDF8" style={{ marginTop: 18 }} />
        ) : filteredDocuments.length === 0 ? (
          <TouchableOpacity
            style={styles.emptyCard}
            onPress={() => router.push('/upload-sheet')}
            activeOpacity={0.85}
          >
            <Ionicons name="cloud-upload-outline" size={30} color="#38BDF8" />
            <Text style={styles.emptyTitle}>
              {documents.length === 0
                ? 'Your Vault is Empty'
                : 'No Files in This Category'}
            </Text>
            <Text style={styles.emptySubtitle}>
              Tap the + button below to upload your first encrypted document.
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.docList}>
            {filteredDocuments.map((doc) => (
              <TouchableOpacity
                key={doc.id}
                style={styles.docCard}
                onPress={() => router.push(`/document/${doc.id}`)}
                activeOpacity={0.82}
              >
                <View style={styles.docThumbBox}>
                  <Ionicons name="document-text-outline" size={22} color="#38BDF8" />
                </View>

                <View style={styles.docInfo}>
                  <Text style={styles.docTitle} numberOfLines={1}>
                    {doc.displayName}
                  </Text>
                  <Text style={styles.docMeta} numberOfLines={1}>
                    Uploaded {formatUploadDate(doc.createdAt)} • {formatBytes(doc.sizeBytes)}
                  </Text>
                </View>

                <View style={styles.docRightGroup}>
                  {offlineDocIds.has(doc.id) ? (
                    <View style={styles.docOfflinePill}>
                      <Ionicons name="cloud-done-outline" size={11} color="#38BDF8" />
                      <Text style={styles.docOfflineText}>Offline</Text>
                    </View>
                  ) : null}
                  {doc.encrypted ? (
                    <Ionicons name="lock-closed" size={13} color="#4ADE80" />
                  ) : null}
                  <View style={styles.docActivePill}>
                    <View style={styles.docActiveDot} />
                    <Text style={styles.docActiveText}>Active</Text>
                  </View>
                  <Ionicons name="ellipsis-vertical" size={16} color="#64748B" />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </Transition.ScrollView>
    </View>
  );
}

const ringStyles = StyleSheet.create({
  container: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  trackRing: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 5,
    borderColor: '#1B2A47',
  },
  halfClipRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 28,
    height: 56,
    overflow: 'hidden',
  },
  halfArcRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 5,
    borderLeftColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  halfClipLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 28,
    height: 56,
    overflow: 'hidden',
  },
  halfArcLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 5,
    borderRightColor: 'transparent',
    borderTopColor: 'transparent',
  },
  innerCenter: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0A172E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pctText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#040914',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIcon: {
    width: 36,
    height: 36,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  brandTagline: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellButton: {
    position: 'relative',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15, 29, 58, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#040914',
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#909598',
  },
  avatarGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 112,
  },
  heroCard: {
    borderRadius: 20,
    minHeight: 156,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    marginBottom: 14,
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
    position: 'relative',
  },
  heroCardBgImage: {
    borderRadius: 20,
  },
  heroTintOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(4, 10, 22, 0.36)',
  },
  heroContentRow: {
    flex: 1,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    minHeight: 156,
  },
  heroLeft: {
    flex: 1,
    paddingRight: 10,
    justifyContent: 'center',
  },
  heroGreeting: {
    color: '#E2E8F0',
    fontSize: 13.5,
    fontWeight: '600',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  heroName: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
    marginTop: 3,
    letterSpacing: 0.3,
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  heroSubtitle: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  heroBottomRight: {
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
  },
  vaultSecurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(20, 83, 45, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.5)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  vaultSecureText: {
    color: '#DCFCE7',
    fontSize: 10.5,
    fontWeight: '700',
  },
  storageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 23, 46, 0.88)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.22)',
    gap: 14,
    marginBottom: 20,
  },
  storageCenter: {
    flex: 1,
  },
  storageLabel: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  storageSizeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
  },
  storageUsed: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  storageTotal: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  encryptedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#22C55E',
  },
  encryptedText: {
    color: '#94A3B8',
    fontSize: 11,
  },
  manageButton: {
    backgroundColor: 'rgba(30, 58, 138, 0.38)',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  manageButtonText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  viewAllLink: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontWeight: '600',
  },
  activeFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    marginBottom: 12,
  },
  activeFilterText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 22,
  },
  categoryCard: {
    width: '48.3%',
    height: 92,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    backgroundColor: '#0A172E',
  },
  categoryAnimatedInner: {
    flex: 1,
  },
  categoryCardSelected: {
    borderColor: '#38BDF8',
    borderWidth: 1.8,
  },
  catBg: {
    flex: 1,
  },
  catBgImage: {
    borderRadius: 15,
  },
  catOverlayContent: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  catTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 17,
    maxWidth: '72%',
  },
  catBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catFileCount: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '500',
  },
  catChevronCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docList: {
    gap: 10,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 23, 46, 0.88)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.18)',
  },
  docThumbBox: {
    width: 44,
    height: 44,
    borderRadius: 11,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  docInfo: {
    flex: 1,
    paddingRight: 8,
  },
  docTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  docMeta: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 3,
  },
  docRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docActivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(20, 83, 45, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.45)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  docActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ADE80',
  },
  docActiveText: {
    color: '#86EFAC',
    fontSize: 10.5,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 26,
    backgroundColor: 'rgba(11, 23, 46, 0.85)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    gap: 8,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  offlineBannerText: {
    flex: 1,
    color: '#FDE68A',
    fontSize: 12,
    fontWeight: '600',
  },
  docOfflinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },
  docOfflineText: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '700',
  },
});
