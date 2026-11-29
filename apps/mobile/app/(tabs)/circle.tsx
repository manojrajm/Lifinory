import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import {
  api,
  CircleOverviewResponse,
  HandoverRequestInfo,
  NominationItem,
  TrustedNomineeItem,
  VaultCategory,
} from '../../src/services/api';
import { ShareSecurityModal } from '../../src/components/ShareSecurityModal';
import {
  ContactPickerModal,
  SelectedPhoneContact,
} from '../../src/components/ContactPickerModal';

type CircleTab = 'NOMINEES' | 'NOMINATIONS';

const RELATION_PRESETS = ['Spouse', 'Parent', 'Sibling', 'Child', 'Trusted Friend'];
const DELAY_OPTIONS = [
  { hours: 24, label: '24 Hours' },
  { hours: 48, label: '48 Hours (Recommended)' },
  { hours: 72, label: '72 Hours' },
];

function formatCountdownRemaining(releaseAtIso: string, nowMs: number): {
  text: string;
  percentElapsed: number;
} {
  const releaseMs = new Date(releaseAtIso).getTime();
  if (Number.isNaN(releaseMs)) return { text: '00h 00m 00s', percentElapsed: 0 };
  const diffSec = Math.max(0, Math.floor((releaseMs - nowMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const text = `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  return { text, percentElapsed: diffSec === 0 ? 100 : Math.max(8, Math.min(95, 100 - Math.round((diffSec / (48 * 3600)) * 100))) };
}

export default function TrustedCircleScreen() {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const insets = useSafeAreaInsets();
  const {
    token,
    biometricCapability,
    appNotifications,
    refreshAppNotifications,
    markAllAppNotificationsRead,
    markAppNotificationRead,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<CircleTab>(
    tab === 'NOMINATIONS' ? 'NOMINATIONS' : 'NOMINEES'
  );
  const [overview, setOverview] = useState<CircleOverviewResponse | null>(null);
  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [circleLoadError, setCircleLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Add / Edit Nominee Sheet State
  const [nomineeModalOpen, setNomineeModalOpen] = useState(false);
  const [editingNominee, setEditingNominee] = useState<TrustedNomineeItem | null>(null);
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeEmail, setNomineeEmail] = useState('');
  const [nomineePhone, setNomineePhone] = useState('');
  const [matchedUserId, setMatchedUserId] = useState<string | null>(null);
  const [matchedHint, setMatchedHint] = useState<string | null>(null);
  const [contactPickerOpen, setContactPickerOpen] = useState(false);
  const [relationship, setRelationship] = useState('Spouse');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [delayHours, setDelayHours] = useState<number>(48);
  const [savingNominee, setSavingNominee] = useState(false);

  // Emergency Access Request Modal (when user acts as nominee)
  const [requestTarget, setRequestTarget] = useState<NominationItem | null>(null);
  const [emergencyReason, setEmergencyReason] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  // Biometric / Password Security Gate before Nominee add/update or Instant Handover Grant
  const [securityGate, setSecurityGate] = useState<{
    visible: boolean;
    title: string;
    badge: string;
    heading: string;
    subheading: string;
    actionLabel: string;
    onSuccess: (() => Promise<void>) | null;
  }>({
    visible: false,
    title: 'Trusted Circle Action',
    badge: 'CIRCLE SECURITY GUARD',
    heading: 'Verify Identity',
    subheading: '',
    actionLabel: 'Confirm',
    onSuccess: null,
  });

  const loadCategoriesOnly = useCallback(async () => {
    if (!token) return [] as VaultCategory[];
    setCategoriesLoading(true);
    try {
      const catList = await api.getCategories(token);
      setCategories(catList);
      return catList;
    } catch {
      return [] as VaultCategory[];
    } finally {
      setCategoriesLoading(false);
    }
  }, [token]);

  const fetchCircleData = useCallback(async () => {
    if (!token) return;
    setCircleLoadError(null);
    try {
      const [circleResult, catsResult] = await Promise.allSettled([
        api.getCircleOverview(token),
        api.getCategories(token),
      ]);

      if (circleResult.status === 'fulfilled') {
        setOverview(circleResult.value);
      } else {
        setCircleLoadError(
          circleResult.reason?.message ||
            'Trusted Circle service unavailable. Restart API server to apply V6 updates.'
        );
      }

      if (catsResult.status === 'fulfilled' && catsResult.value.length > 0) {
        setCategories(catsResult.value);
      }
    } catch (err: any) {
      setCircleLoadError(err?.message || 'Unable to sync Trusted Circle data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    if (tab === 'NOMINATIONS' || tab === 'NOMINEES') {
      setActiveTab(tab);
    }
  }, [tab]);

  useFocusEffect(
    useCallback(() => {
      fetchCircleData();
      refreshAppNotifications();
    }, [fetchCircleData, refreshAppNotifications])
  );

  // Live 1-second timer tick for active emergency challenge countdowns
  useEffect(() => {
    const hasCountdowns =
      Boolean(overview?.incomingAlerts.length) ||
      Boolean(overview?.myNominations.some((n) => n.latestHandover?.status === 'COUNTDOWN'));
    if (!hasCountdowns) return;

    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [overview]);

  const applyDefaultCategories = (list: VaultCategory[]) => {
    const defaultCats = list
      .filter((c) => c.slug === 'health' || c.slug === 'insurance')
      .map((c) => c.id);
    setSelectedCategoryIds(
      defaultCats.length > 0 ? defaultCats : list.slice(0, 2).map((c) => c.id)
    );
  };

  const openAddNomineeModal = () => {
    setEditingNominee(null);
    setNomineeName('');
    setNomineeEmail('');
    setNomineePhone('');
    setMatchedUserId(null);
    setMatchedHint(null);
    setRelationship('Spouse');
    setDelayHours(48);
    if (categories.length > 0) {
      applyDefaultCategories(categories);
    } else {
      setSelectedCategoryIds([]);
      loadCategoriesOnly().then((list) => {
        if (list.length > 0) applyDefaultCategories(list);
      });
    }
    setNomineeModalOpen(true);
  };

  const openEditNomineeModal = (item: TrustedNomineeItem) => {
    setEditingNominee(item);
    setNomineeName(item.nomineeName);
    setNomineeEmail(item.nomineeEmail || '');
    setNomineePhone(item.nomineePhoneE164 || '');
    setMatchedUserId(null);
    setMatchedHint(null);
    setRelationship(item.relationship);
    setDelayHours(item.delayHours);
    setSelectedCategoryIds(item.allowedCategoryIds);
    setNomineeModalOpen(true);
  };

  const handleContactPicked = (contact: SelectedPhoneContact) => {
    setContactPickerOpen(false);
    setNomineeName(contact.name);
    setNomineeEmail(contact.email || '');
    setNomineePhone(contact.phoneE164 || '');
    setMatchedUserId(contact.matchedUserId || null);
    setMatchedHint(
      contact.matchedUserId
        ? `Linked LiFNORY Account (${contact.matchedAccountName || contact.name}${contact.maskedIdentifier ? ` • ${contact.maskedIdentifier}` : ''})`
        : null
    );
  };

  const handleShareNomineeInvite = async (item: {
    nomineeName: string;
    nomineeEmail?: string | null;
    nomineePhoneE164?: string | null;
    delayHours: number;
  }) => {
    const contactTarget = item.nomineePhoneE164 || item.nomineeEmail || 'your phone/email';
    const message = `Hi ${item.nomineeName}, I added you as my Trusted Circle emergency nominee on LiFNORY (${item.delayHours}h safety delay). Download or open LiFNORY and register/sign in with ${contactTarget} to accept under Circle -> My Nominations.`;
    try {
      await Share.share({ message, title: 'LiFNORY Trusted Circle Invite' });
    } catch {}
  };

  const toggleCategorySelection = (catId: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const persistNominee = async () => {
    if (!token) return;
    setSavingNominee(true);
    try {
      if (editingNominee) {
        await api.updateTrustedNominee(token, editingNominee.id, {
          relationship,
          allowedCategoryIds: selectedCategoryIds,
          delayHours,
        });
        setNomineeModalOpen(false);
        await fetchCircleData();
      } else {
        const created = await api.addTrustedNominee(token, {
          nomineeName: nomineeName.trim(),
          nomineeEmail: nomineeEmail.trim() || undefined,
          nomineePhoneE164: nomineePhone.trim() || undefined,
          nomineeUserId: matchedUserId || undefined,
          relationship,
          allowedCategoryIds: selectedCategoryIds,
          delayHours,
        });
        setNomineeModalOpen(false);
        await fetchCircleData();

        if (!created.linkedAccount) {
          Alert.alert(
            'Trusted Nominee Added',
            `${created.nomineeName} does not have a linked LiFNORY account yet. Send them an invite via WhatsApp or SMS so they can register and accept.`,
            [
              { text: 'Later', style: 'cancel' },
              {
                text: 'Send Invite',
                onPress: () => handleShareNomineeInvite(created),
              },
            ]
          );
        }
      }
    } catch (err: any) {
      Alert.alert('Nominee Error', err?.message || 'Could not save trusted nominee.');
    } finally {
      setSavingNominee(false);
    }
  };

  const handleNomineeSavePress = () => {
    if (!editingNominee) {
      if (!nomineeName.trim()) {
        Alert.alert('Name Required', 'Enter your nominee’s full name.');
        return;
      }
      const hasEmail = Boolean(nomineeEmail.trim() && nomineeEmail.includes('@'));
      const hasPhone = Boolean(nomineePhone.trim() && nomineePhone.replace(/[^0-9]/g, '').length >= 10);
      if (!hasEmail && !hasPhone && !matchedUserId) {
        Alert.alert(
          'Contact Info Required',
          'Pick a contact from your phonebook or enter a valid email address / 10-digit phone number.'
        );
        return;
      }
    }
    if (selectedCategoryIds.length === 0) {
      Alert.alert('Select Categories', 'Choose at least one category your nominee can access.');
      return;
    }

    setSecurityGate({
      visible: true,
      title: nomineeName.trim() || 'Trusted Nominee',
      badge: 'NOMINEE SECURITY GUARD',
      heading: editingNominee ? 'Authorize Scope Update' : 'Verify to Add Nominee',
      subheading: `Confirm with biometrics or master password before granting ${delayHours}h emergency access rules to ${nomineeName.trim()}.`,
      actionLabel: editingNominee ? 'Update Nominee' : 'Authorize & Invite',
      onSuccess: persistNominee,
    });
  };

  const handleRevokeNominee = (nominee: TrustedNomineeItem) => {
    if (!token) return;
    Alert.alert(
      'Remove Nominee',
      `Revoke "${nominee.nomineeName}" from your Trusted Circle immediately?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: async () => {
            setBusyActionId(nominee.id);
            try {
              await api.revokeTrustedNominee(token, nominee.id);
              await fetchCircleData();
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Could not remove nominee.');
            } finally {
              setBusyActionId(null);
            }
          },
        },
      ]
    );
  };

  const handleRejectHandover = (alertItem: HandoverRequestInfo) => {
    if (!token) return;
    Alert.alert(
      'Reject & Lock Vault',
      `Deny ${alertItem.nomineeName}'s emergency access request immediately?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject & Lock',
          style: 'destructive',
          onPress: async () => {
            setBusyActionId(alertItem.id);
            try {
              await api.rejectEmergencyHandover(token, alertItem.id);
              await fetchCircleData();
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Could not reject handover request.');
            } finally {
              setBusyActionId(null);
            }
          },
        },
      ]
    );
  };

  const handleApproveHandover = (alertItem: HandoverRequestInfo) => {
    if (!token) return;
    setSecurityGate({
      visible: true,
      title: `${alertItem.nomineeName} Emergency Request`,
      badge: 'EMERGENCY GRANT GUARD',
      heading: 'Approve Emergency Access Now?',
      subheading: `Confirming will immediately unlock [${alertItem.allowedCategoryNames.join(', ')}] read-only for ${alertItem.nomineeName}.`,
      actionLabel: 'Approve Handover',
      onSuccess: async () => {
        setBusyActionId(alertItem.id);
        try {
          await api.approveEmergencyHandover(token, alertItem.id);
          await fetchCircleData();
        } catch (err: any) {
          Alert.alert('Approval Error', err?.message || 'Could not approve handover.');
        } finally {
          setBusyActionId(null);
        }
      },
    });
  };

  const handleAcceptNomination = async (nom: NominationItem) => {
    if (!token) return;
    setBusyActionId(nom.id);
    try {
      await api.acceptCircleNomination(token, nom.id);
      await fetchCircleData();
    } catch (err: any) {
      Alert.alert('Accept Failed', err?.message || 'Could not accept nomination.');
    } finally {
      setBusyActionId(null);
    }
  };

  const submitEmergencyRequest = async () => {
    if (!token || !requestTarget) return;
    if (!emergencyReason.trim()) {
      Alert.alert('Reason Required', 'Briefly explain the emergency for the vault owner.');
      return;
    }
    setSubmittingRequest(true);
    try {
      await api.requestEmergencyHandover(token, requestTarget.id, emergencyReason.trim());
      setRequestTarget(null);
      setEmergencyReason('');
      await fetchCircleData();
    } catch (err: any) {
      Alert.alert('Request Failed', err?.message || 'Could not initiate emergency challenge.');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const incomingAlerts = overview?.incomingAlerts ?? [];
  const myNominees = overview?.myNominees ?? [];
  const myNominations = overview?.myNominations ?? [];

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#050B16', '#0A1830', '#040914']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Executive Header */}
      <View style={[styles.headerBar, { paddingTop: Math.max(insets.top + 8, 44) }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Trusted Circle</Text>
          <Text style={styles.headerSub}>Emergency Handover & Delay Protocol</Text>
        </View>
        <TouchableOpacity
          style={styles.addHeaderBtn}
          onPress={openAddNomineeModal}
          activeOpacity={0.85}
        >
          <Ionicons name="person-add-outline" size={16} color="#FFFFFF" />
          <Text style={styles.addHeaderText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 112, 124) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchCircleData();
            }}
            tintColor="#38BDF8"
          />
        }
      >
        {/* 1. PROTOCOL STATUS HERO CARD */}
        <LinearGradient
          colors={
            incomingAlerts.length > 0
              ? ['rgba(127, 29, 29, 0.48)', 'rgba(11, 23, 46, 0.94)']
              : ['rgba(12, 29, 58, 0.95)', 'rgba(7, 17, 36, 0.96)']
          }
          style={[
            styles.protocolCard,
            incomingAlerts.length > 0 && styles.protocolCardAlert,
          ]}
        >
          <View style={styles.protocolRow}>
            <View
              style={[
                styles.protocolIconWrap,
                incomingAlerts.length > 0 && { backgroundColor: 'rgba(239, 68, 68, 0.2)' },
              ]}
            >
              <Ionicons
                name={incomingAlerts.length > 0 ? 'warning' : 'shield-checkmark'}
                size={24}
                color={incomingAlerts.length > 0 ? '#FCA5A5' : '#4ADE80'}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.protocolTitle}>
                {incomingAlerts.length > 0
                  ? `${incomingAlerts.length} Active Emergency Challenge`
                  : 'Emergency Protocol: All Clear'}
              </Text>
              <Text style={styles.protocolSub}>
                {overview?.verifiedNomineeCount ?? 0} verified nominees •{' '}
                {incomingAlerts.length > 0
                  ? 'Tap Reject to veto or Approve to grant now'
                  : 'Time-locked release protects your sovereign vault'}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* 2. UNREAD CIRCLE ACTIVITY ALERTS (In-App Notification Feed) */}
        {(() => {
          const unreadAlerts = appNotifications.filter((n) => !n.read);
          if (unreadAlerts.length === 0) return null;
          return (
            <View style={styles.notifInboxCard}>
              <View style={styles.notifInboxHeader}>
                <View style={styles.notifInboxTitleRow}>
                  <Ionicons name="notifications" size={15} color="#38BDF8" />
                  <Text style={styles.notifInboxTitle}>
                    Circle Alerts ({unreadAlerts.length} new)
                  </Text>
                </View>
                <TouchableOpacity onPress={markAllAppNotificationsRead} activeOpacity={0.8}>
                  <Text style={styles.notifMarkAllText}>Mark all read</Text>
                </TouchableOpacity>
              </View>
              {unreadAlerts.slice(0, 4).map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.notifRow}
                  activeOpacity={0.82}
                  onPress={async () => {
                    await markAppNotificationRead(item.id);
                    if (item.targetRoute?.includes('/circle/handover/')) {
                      router.push(item.targetRoute as any);
                    } else if (item.type === 'NOMINEE_ADDED' || item.type === 'HANDOVER_REJECTED') {
                      setActiveTab('NOMINATIONS');
                    } else {
                      setActiveTab('NOMINEES');
                    }
                  }}
                >
                  <View style={styles.notifDot} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifRowTitle}>{item.title}</Text>
                    <Text style={styles.notifRowBody}>{item.body}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={14} color="#64748B" />
                </TouchableOpacity>
              ))}
            </View>
          );
        })()}

        {/* 3. ACTIVE OWNER CHALLENGE ALERTS (With BOTH Reject AND Approve buttons) */}
        {incomingAlerts.map((alertItem) => {
          const countdown = formatCountdownRemaining(alertItem.releaseAt, nowMs);
          const busy = busyActionId === alertItem.id;
          return (
            <View key={alertItem.id} style={styles.challengeCard}>
              <View style={styles.challengeTopRow}>
                <View style={styles.alertPill}>
                  <Ionicons name="time-outline" size={13} color="#FCA5A5" />
                  <Text style={styles.alertPillText}>EMERGENCY CHALLENGE</Text>
                </View>
                <Text style={styles.countdownMono}>{countdown.text}</Text>
              </View>

              <Text style={styles.challengeHeading}>
                {alertItem.nomineeName} requested emergency access
              </Text>
              <Text style={styles.challengeScope}>
                Scope: {alertItem.allowedCategoryNames.join(', ')}
              </Text>
              <Text style={styles.challengeReason}>Reason: "{alertItem.reason}"</Text>

              <View style={styles.challengeTrack}>
                <View
                  style={[
                    styles.challengeFill,
                    { width: `${countdown.percentElapsed}%` },
                  ]}
                />
              </View>

              <View style={styles.challengeBtnRow}>
                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={() => handleRejectHandover(alertItem)}
                  disabled={busy}
                  activeOpacity={0.82}
                >
                  {busy ? (
                    <ActivityIndicator size="small" color="#FCA5A5" />
                  ) : (
                    <>
                      <Ionicons name="close-circle-outline" size={17} color="#FCA5A5" />
                      <Text style={styles.rejectBtnText}>Deny & Lock</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.approveBtnWrap}
                  onPress={() => handleApproveHandover(alertItem)}
                  disabled={busy}
                  activeOpacity={0.86}
                >
                  <LinearGradient
                    colors={['#10B981', '#059669']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.approveBtnGradient}
                  >
                    <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
                    <Text style={styles.approveBtnText}>Approve Now</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}

        {circleLoadError ? (
          <TouchableOpacity
            style={styles.errorBanner}
            onPress={fetchCircleData}
            activeOpacity={0.85}
          >
            <Ionicons name="cloud-offline-outline" size={18} color="#FCA5A5" />
            <Text style={styles.errorBannerText}>{circleLoadError}</Text>
            <Text style={styles.errorBannerRetry}>Retry</Text>
          </TouchableOpacity>
        ) : null}

        {/* 3. SEGMENTED SWITCHER */}
        <View style={styles.segmentWrap}>
          <TouchableOpacity
            style={[styles.segmentBtn, activeTab === 'NOMINEES' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('NOMINEES')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.segmentText,
                activeTab === 'NOMINEES' && styles.segmentTextActive,
              ]}
            >
              My Nominees ({myNominees.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeTab === 'NOMINATIONS' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveTab('NOMINATIONS')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.segmentText,
                activeTab === 'NOMINATIONS' && styles.segmentTextActive,
              ]}
            >
              My Nominations ({myNominations.length})
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color="#38BDF8" size="large" style={{ marginTop: 32 }} />
        ) : activeTab === 'NOMINEES' ? (
          /* TAB 1: DESIGNATED NOMINEES BY OWNER */
          myNominees.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="people-outline" size={38} color="#A855F7" />
              <Text style={styles.emptyTitle}>No Trusted Nominees Yet</Text>
              <Text style={styles.emptySub}>
                Nominate a spouse or family member with a 24–72 hour safety delay before scoped categories can unlock.
              </Text>
              <TouchableOpacity
                style={styles.emptyCtaBtn}
                onPress={openAddNomineeModal}
                activeOpacity={0.85}
              >
                <Text style={styles.emptyCtaText}>+ Add Trusted Nominee</Text>
              </TouchableOpacity>
            </View>
          ) : (
            myNominees.map((item) => {
              const verified = item.status === 'VERIFIED';
              const isBusy = busyActionId === item.id;
              return (
                <View key={item.id} style={styles.nomineeCard}>
                  <View style={styles.nomineeHeader}>
                    <View style={styles.avatarCircle}>
                      <Text style={styles.avatarInitial}>
                        {item.nomineeName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.nomineeName}>{item.nomineeName}</Text>
                      <Text style={styles.nomineeMeta}>
                        {item.relationship} • {item.nomineeEmail || item.nomineePhoneE164 || 'Linked Contact'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        verified ? styles.statusVerified : styles.statusPending,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: verified ? '#86EFAC' : '#FCD34D' },
                        ]}
                      >
                        {verified ? 'VERIFIED' : 'PENDING'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.delayMetaRow}>
                    <Ionicons name="hourglass-outline" size={14} color="#38BDF8" />
                    <Text style={styles.delayMetaText}>
                      Challenge Delay: {item.delayHours} Hours
                    </Text>
                  </View>

                  <View style={styles.chipWrap}>
                    {item.allowedCategoryNames.map((catName) => (
                      <View key={catName} style={styles.scopeChip}>
                        <Text style={styles.scopeChipText}>{catName}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.cardFooter}>
                    <TouchableOpacity
                      onPress={() => openEditNomineeModal(item)}
                      style={styles.linkAction}
                      disabled={isBusy}
                    >
                      <Ionicons name="options-outline" size={15} color="#38BDF8" />
                      <Text style={styles.linkActionText}>Edit Scope</Text>
                    </TouchableOpacity>

                    {!verified && (
                      <TouchableOpacity
                        onPress={() => handleShareNomineeInvite(item)}
                        style={styles.linkAction}
                        disabled={isBusy}
                      >
                        <Ionicons name="share-social-outline" size={15} color="#4ADE80" />
                        <Text style={[styles.linkActionText, { color: '#4ADE80' }]}>
                          Share Invite
                        </Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      onPress={() => handleRevokeNominee(item)}
                      style={styles.revokeBtn}
                      disabled={isBusy}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#F87171" />
                      ) : (
                        <>
                          <Ionicons name="trash-outline" size={14} color="#F87171" />
                          <Text style={styles.revokeText}>Revoke</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )
        ) : /* TAB 2: VAULTS WHERE USER IS NOMINEE */
        myNominations.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="shield-outline" size={38} color="#38BDF8" />
            <Text style={styles.emptyTitle}>No Nominations Received</Text>
            <Text style={styles.emptySub}>
              When a family member nominates your email in their Trusted Circle, their vault invitation appears here.
            </Text>
          </View>
        ) : (
          myNominations.map((nom) => {
            const latest = nom.latestHandover;
            const isCountdown = latest?.status === 'COUNTDOWN';
            const isApproved = latest?.status === 'APPROVED';
            const countdown = isCountdown
              ? formatCountdownRemaining(latest.releaseAt, nowMs)
              : null;
            const isBusy = busyActionId === nom.id;

            return (
              <View key={nom.id} style={styles.nomineeCard}>
                <View style={styles.nomineeHeader}>
                  <View style={[styles.avatarCircle, { backgroundColor: 'rgba(168, 85, 247, 0.22)' }]}>
                    <Text style={[styles.avatarInitial, { color: '#D8B4FE' }]}>
                      {nom.ownerName.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nomineeName}>{nom.ownerName}'s Vault</Text>
                    <Text style={styles.nomineeMeta}>
                      Relation: {nom.relationship} • Wait Window: {nom.delayHours}h
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      nom.status === 'VERIFIED' ? styles.statusVerified : styles.statusPending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: nom.status === 'VERIFIED' ? '#86EFAC' : '#FCD34D' },
                      ]}
                    >
                      {nom.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.chipWrap}>
                  {nom.allowedCategoryNames.map((catName) => (
                    <View key={catName} style={styles.scopeChip}>
                      <Text style={styles.scopeChipText}>{catName}</Text>
                    </View>
                  ))}
                </View>

                {nom.status === 'PENDING' ? (
                  <TouchableOpacity
                    style={styles.acceptNomBtn}
                    onPress={() => handleAcceptNomination(nom)}
                    disabled={isBusy}
                    activeOpacity={0.85}
                  >
                    {isBusy ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.acceptNomText}>Accept Trusted Nomination</Text>
                    )}
                  </TouchableOpacity>
                ) : isCountdown && countdown ? (
                  <View style={styles.nomCountdownBox}>
                    <Ionicons name="hourglass-outline" size={16} color="#FCD34D" />
                    <Text style={styles.nomCountdownText}>
                      Challenge Active • Releases in {countdown.text}
                    </Text>
                  </View>
                ) : isApproved && latest ? (
                  <TouchableOpacity
                    style={styles.openVaultBtn}
                    onPress={() =>
                      router.push({
                        pathname: '/circle/handover/[id]',
                        params: { id: latest.id, ownerName: nom.ownerName },
                      })
                    }
                    activeOpacity={0.86}
                  >
                    <Ionicons name="folder-open-outline" size={17} color="#FFFFFF" />
                    <Text style={styles.openVaultText}>Open Emergency Vault</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.emergencyTriggerBtn}
                    onPress={() => {
                      setRequestTarget(nom);
                      setEmergencyReason('');
                    }}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="alert-circle-outline" size={17} color="#FCA5A5" />
                    <Text style={styles.emergencyTriggerText}>Request Emergency Access</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ADD / EDIT NOMINEE MODAL */}
      <Modal
        visible={nomineeModalOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setNomineeModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom + 18, 24) }]}>
            <View style={styles.grabber} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingNominee ? 'Update Nominee Scope' : 'Add Trusted Nominee'}
              </Text>
              <TouchableOpacity
                onPress={() => setNomineeModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={19} color="#CBD5E1" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {!editingNominee && (
                <>
                  <TouchableOpacity
                    style={styles.pickContactBanner}
                    onPress={() => setContactPickerOpen(true)}
                    activeOpacity={0.84}
                  >
                    <View style={styles.pickContactIcon}>
                      <Ionicons name="person-circle-outline" size={24} color="#38BDF8" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickContactTitle}>Pick from Phone Contacts</Text>
                      <Text style={styles.pickContactSub}>
                        Auto-detects contacts already on LiFNORY
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#38BDF8" />
                  </TouchableOpacity>

                  {matchedHint ? (
                    <View style={styles.linkedMatchBanner}>
                      <Ionicons name="checkmark-circle" size={16} color="#4ADE80" />
                      <Text style={styles.linkedMatchText}>{matchedHint}</Text>
                    </View>
                  ) : null}

                  <Text style={styles.fieldLabel}>FULL NAME *</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={nomineeName}
                    onChangeText={setNomineeName}
                    placeholder="e.g., Priya Raj"
                    placeholderTextColor="#475569"
                  />

                  <Text style={styles.fieldLabel}>EMAIL ADDRESS (OR PHONE BELOW)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={nomineeEmail}
                    onChangeText={(val) => {
                      setNomineeEmail(val);
                      setMatchedUserId(null);
                      setMatchedHint(null);
                    }}
                    placeholder="priya@example.com"
                    placeholderTextColor="#475569"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />

                  <Text style={styles.fieldLabel}>PHONE NUMBER (FOR SMS / CONTACT LINKING)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={nomineePhone}
                    onChangeText={(val) => {
                      setNomineePhone(val);
                      setMatchedUserId(null);
                      setMatchedHint(null);
                    }}
                    placeholder="+919876543210"
                    placeholderTextColor="#475569"
                    keyboardType="phone-pad"
                  />
                </>
              )}

              <Text style={styles.fieldLabel}>RELATIONSHIP</Text>
              <View style={styles.chipWrap}>
                {RELATION_PRESETS.map((rel) => {
                  const active = relationship === rel;
                  return (
                    <TouchableOpacity
                      key={rel}
                      style={[styles.selectChip, active && styles.selectChipActive]}
                      onPress={() => setRelationship(rel)}
                    >
                      <Text
                        style={[
                          styles.selectChipText,
                          active && styles.selectChipTextActive,
                        ]}
                      >
                        {rel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>PERMITTED VAULT CATEGORIES *</Text>
              {categoriesLoading ? (
                <View style={styles.catLoadingRow}>
                  <ActivityIndicator size="small" color="#38BDF8" />
                  <Text style={styles.catLoadingText}>Loading vault categories...</Text>
                </View>
              ) : categories.length === 0 ? (
                <TouchableOpacity
                  style={styles.catRetryBtn}
                  onPress={() =>
                    loadCategoriesOnly().then((list) => {
                      if (list.length > 0 && selectedCategoryIds.length === 0) {
                        applyDefaultCategories(list);
                      }
                    })
                  }
                  activeOpacity={0.82}
                >
                  <Ionicons name="refresh" size={15} color="#38BDF8" />
                  <Text style={styles.catRetryText}>
                    Categories unavailable — Tap to Retry
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.chipWrap}>
                  {categories.map((cat) => {
                    const selected = selectedCategoryIds.includes(cat.id);
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.selectChip, selected && styles.selectChipActive]}
                        onPress={() => toggleCategorySelection(cat.id)}
                      >
                        <Ionicons
                          name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                          size={14}
                          color={selected ? '#38BDF8' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.selectChipText,
                            selected && styles.selectChipTextActive,
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <Text style={styles.fieldLabel}>CHALLENGE WAIT WINDOW *</Text>
              <View style={styles.chipWrap}>
                {DELAY_OPTIONS.map((opt) => {
                  const active = delayHours === opt.hours;
                  return (
                    <TouchableOpacity
                      key={opt.hours}
                      style={[styles.selectChip, active && styles.selectChipActive]}
                      onPress={() => setDelayHours(opt.hours)}
                    >
                      <Text
                        style={[
                          styles.selectChipText,
                          active && styles.selectChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.modalSaveWrap}
                onPress={handleNomineeSavePress}
                disabled={savingNominee}
                activeOpacity={0.86}
              >
                <LinearGradient
                  colors={['#22B8FF', '#0284C7', '#0055D4']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.modalSaveGrad}
                >
                  {savingNominee ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="shield-checkmark-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.modalSaveText}>
                        {editingNominee ? 'Verify & Save Scope' : 'Verify & Invite Nominee'}
                      </Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* REQUEST EMERGENCY ACCESS MODAL */}
      <Modal
        visible={Boolean(requestTarget)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setRequestTarget(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdropCenter}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.requestCard}>
            <Text style={styles.modalTitle}>Request Emergency Access</Text>
            <Text style={styles.requestSub}>
              Notifies {requestTarget?.ownerName} immediately via Email. Access unlocks automatically after{' '}
              {requestTarget?.delayHours} hours unless rejected.
            </Text>

            <Text style={styles.fieldLabel}>EMERGENCY REASON *</Text>
            <TextInput
              style={[styles.fieldInput, { height: 84, textAlignVertical: 'top', paddingTop: 10 }]}
              value={emergencyReason}
              onChangeText={setEmergencyReason}
              placeholder="e.g., Hospital admission policy copy needed urgently"
              placeholderTextColor="#475569"
              multiline
            />

            <View style={styles.challengeBtnRow}>
              <TouchableOpacity
                style={styles.rejectBtn}
                onPress={() => setRequestTarget(null)}
                disabled={submittingRequest}
              >
                <Text style={[styles.rejectBtnText, { color: '#CBD5E1' }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.approveBtnWrap}
                onPress={submitEmergencyRequest}
                disabled={submittingRequest}
              >
                <LinearGradient
                  colors={['#EF4444', '#B91C1C']}
                  style={styles.approveBtnGradient}
                >
                  {submittingRequest ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.approveBtnText}>Start Countdown</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* REUSABLE LIFNORY BIOMETRIC / PASSWORD SECURITY GATE */}
      <ShareSecurityModal
        visible={securityGate.visible}
        token={token}
        documentTitle={securityGate.title}
        biometricCapability={biometricCapability}
        badgeText={securityGate.badge}
        headingText={securityGate.heading}
        subheadingText={securityGate.subheading}
        actionButtonLabel={securityGate.actionLabel}
        actionIconName="shield-checkmark-outline"
        onCancel={() => setSecurityGate((prev) => ({ ...prev, visible: false, onSuccess: null }))}
        onVerified={async () => {
          const fn = securityGate.onSuccess;
          setSecurityGate((prev) => ({ ...prev, visible: false, onSuccess: null }));
          if (fn) await fn();
        }}
      />

      <ContactPickerModal
        visible={contactPickerOpen}
        token={token}
        onClose={() => setContactPickerOpen(false)}
        onSelect={handleContactPicked}
      />
    </View>
  );
}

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
    paddingBottom: 14,
    backgroundColor: 'rgba(8, 17, 34, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(56, 189, 248, 0.14)',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
  },
  headerSub: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 2,
  },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0284C7',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.5)',
  },
  addHeaderText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 18,
    gap: 14,
  },
  protocolCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.28)',
  },
  protocolCardAlert: {
    borderColor: 'rgba(248, 113, 113, 0.55)',
  },
  protocolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  protocolIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  protocolTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  protocolSub: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  challengeCard: {
    backgroundColor: 'rgba(24, 14, 24, 0.94)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.45)',
    gap: 8,
  },
  challengeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  alertPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  alertPillText: {
    color: '#FCA5A5',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  countdownMono: {
    color: '#FCD34D',
    fontSize: 13,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  challengeHeading: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  challengeScope: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
  },
  challengeReason: {
    color: '#CBD5E1',
    fontSize: 12.5,
    fontStyle: 'italic',
  },
  challengeTrack: {
    height: 6,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    marginVertical: 4,
  },
  challengeFill: {
    height: '100%',
    backgroundColor: '#F59E0B',
  },
  challengeBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  rejectBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(127, 29, 29, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.45)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rejectBtnText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '700',
  },
  approveBtnWrap: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  approveBtnGradient: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  approveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: 'rgba(11, 23, 46, 0.85)',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.16)',
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#0284C7',
  },
  segmentText: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  nomineeCard: {
    backgroundColor: 'rgba(11, 23, 46, 0.88)',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    gap: 10,
  },
  nomineeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(14, 165, 233, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: '#38BDF8',
    fontSize: 16,
    fontWeight: '800',
  },
  nomineeName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  nomineeMeta: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusVerified: {
    backgroundColor: 'rgba(20, 83, 45, 0.45)',
    borderColor: 'rgba(74, 222, 128, 0.4)',
  },
  statusPending: {
    backgroundColor: 'rgba(120, 53, 15, 0.45)',
    borderColor: 'rgba(251, 191, 36, 0.4)',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  delayMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  delayMetaText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  scopeChip: {
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.26)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  scopeChipText: {
    color: '#BAE6FD',
    fontSize: 11,
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.14)',
  },
  linkAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  linkActionText: {
    color: '#38BDF8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  revokeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  revokeText: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: '700',
  },
  acceptNomBtn: {
    height: 42,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptNomText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  nomCountdownBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(120, 53, 15, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.4)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  nomCountdownText: {
    color: '#FCD34D',
    fontSize: 12,
    fontWeight: '700',
  },
  openVaultBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  openVaultText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  emergencyTriggerBtn: {
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(127, 29, 29, 0.32)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.42)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  emergencyTriggerText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(11, 23, 46, 0.85)',
    borderRadius: 18,
    padding: 26,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    gap: 10,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyCtaBtn: {
    marginTop: 4,
    backgroundColor: '#0284C7',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.78)',
    justifyContent: 'flex-end',
  },
  modalBackdropCenter: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.8)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalSheet: {
    maxHeight: '88%',
    backgroundColor: '#081326',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  grabber: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.45)',
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(30, 41, 59, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginTop: 14,
    marginBottom: 7,
  },
  fieldInput: {
    backgroundColor: 'rgba(4, 10, 22, 0.9)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    paddingHorizontal: 13,
    height: 46,
    color: '#FFFFFF',
    fontSize: 14,
  },
  selectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(11, 23, 46, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 14,
  },
  selectChipActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.18)',
    borderColor: '#38BDF8',
  },
  selectChipText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  selectChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalSaveWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 22,
    marginBottom: 8,
  },
  modalSaveGrad: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  requestCard: {
    backgroundColor: '#0A162C',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.38)',
  },
  requestSub: {
    color: '#94A3B8',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 6,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(127, 29, 29, 0.36)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.45)',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  errorBannerText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '600',
  },
  errorBannerRetry: {
    color: '#38BDF8',
    fontSize: 12.5,
    fontWeight: '800',
  },
  catLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  catLoadingText: {
    color: '#94A3B8',
    fontSize: 12.5,
  },
  catRetryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  catRetryText: {
    color: '#38BDF8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  pickContactBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  pickContactIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(14, 165, 233, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickContactTitle: {
    color: '#F8FAFC',
    fontSize: 13.5,
    fontWeight: '700',
  },
  pickContactSub: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 2,
  },
  linkedMatchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  linkedMatchText: {
    flex: 1,
    color: '#34D399',
    fontSize: 12,
    fontWeight: '600',
  },
  notifInboxCard: {
    backgroundColor: 'rgba(14, 165, 233, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    gap: 8,
  },
  notifInboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notifInboxTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifInboxTitle: {
    color: '#E0F2FE',
    fontSize: 12.5,
    fontWeight: '800',
  },
  notifMarkAllText: {
    color: '#38BDF8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  notifDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#38BDF8',
  },
  notifRowTitle: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  notifRowBody: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 1,
  },
});
