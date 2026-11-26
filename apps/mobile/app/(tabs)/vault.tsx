import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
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
import { useAuth } from '../../src/context/AuthContext';
import { api, VaultCategory, VaultDocument, formatBytes } from '../../src/services/api';
import { CATEGORY_ORDER, CATEGORY_IMAGES } from '../../src/constants/categories';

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

/**
 * Layered Metallic 3D-Styled Vault Safe Emblem for Hero Card
 */
function VaultSafeGraphic() {
  return (
    <View style={safeStyles.wrapper}>
      <View style={safeStyles.ambientGlow} />
      <LinearGradient
        colors={['#254A7D', '#102749', '#081326']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={safeStyles.outerBody}
      >
        {/* Left door hinge bolts */}
        <View style={safeStyles.hingeTop} />
        <View style={safeStyles.hingeBottom} />

        {/* Recessed door bevel */}
        <LinearGradient
          colors={['#0B1B36', '#142E57', '#081428']}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={safeStyles.innerDoor}
        >
          {/* Glowing circular vault dial */}
          <LinearGradient
            colors={['#38BDF8', '#0284C7', '#0C2447']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={safeStyles.dialRing}
          >
            <View style={safeStyles.dialCore}>
              <MaterialCommunityIcons name="lock" size={16} color="#BAE6FD" />
            </View>
          </LinearGradient>
        </LinearGradient>
      </LinearGradient>
    </View>
  );
}

export default function VaultHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { user, token, urgentReminderCount, refreshReminderBadge } = useAuth();

  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllDocs, setShowAllDocs] = useState(false);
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

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#38BDF8" />
        }
      >
        {/* 2. HERO WELCOME BANNER CARD */}
        <LinearGradient
          colors={['#0C1D3A', '#132D58', '#09162D']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroLeft}>
            <Text style={styles.heroGreeting}>Welcome back,</Text>
            <Text style={styles.heroName} numberOfLines={1}>
              {firstNameDisplay} 👋
            </Text>
            <Text style={styles.heroSubtitle}>Your digital vault, always with you.</Text>
          </View>

          <View style={styles.heroRight}>
            <VaultSafeGraphic />
            <View style={styles.vaultSecurePill}>
              <Ionicons name="checkmark-circle" size={13} color="#4ADE80" />
              <Text style={styles.vaultSecureText}>Vault Secure</Text>
            </View>
          </View>
        </LinearGradient>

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
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryCard, isSelected && styles.categoryCardSelected]}
                onPress={() =>
                  router.push({
                    pathname: '/category/[id]',
                    params: { id: cat.id, slug: cat.slug, name: cat.name },
                  })
                }
                activeOpacity={0.86}
              >
                <ImageBackground
                  source={bgSource}
                  style={styles.catBg}
                  imageStyle={styles.catBgImage}
                  resizeMode="cover"
                >
                  {/* Left-to-right gradient scrim: sharp readable text on left, vivid card art on right */}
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
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 5. RECENT DOCUMENTS SECTION */}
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
            onPress={() => router.push('/(tabs)/upload')}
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
      </ScrollView>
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

const safeStyles = StyleSheet.create({
  wrapper: {
    width: 84,
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ambientGlow: {
    position: 'absolute',
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
  },
  outerBody: {
    width: 78,
    height: 76,
    borderRadius: 16,
    padding: 7,
    borderWidth: 1.5,
    borderColor: 'rgba(96, 165, 250, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  hingeTop: {
    position: 'absolute',
    left: -2,
    top: 14,
    width: 5,
    height: 12,
    borderRadius: 2,
    backgroundColor: '#60A5FA',
  },
  hingeBottom: {
    position: 'absolute',
    left: -2,
    bottom: 14,
    width: 5,
    height: 12,
    borderRadius: 2,
    backgroundColor: '#60A5FA',
  },
  innerDoor: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialRing: {
    width: 38,
    height: 38,
    borderRadius: 19,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  dialCore: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#0A1931',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(186, 230, 253, 0.4)',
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
    borderColor: '#38BDF8',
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
    paddingBottom: 34,
  },
  heroCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 6,
  },
  heroLeft: {
    flex: 1,
    paddingRight: 10,
  },
  heroGreeting: {
    color: '#CBD5E1',
    fontSize: 13.5,
    fontWeight: '500',
  },
  heroName: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
    marginTop: 3,
    letterSpacing: 0.3,
  },
  heroSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 8,
  },
  heroRight: {
    alignItems: 'center',
    gap: 6,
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
});
