import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import {
  api,
  ReminderFeedResponse,
  ReminderItem,
  ReminderRecurrence,
  VaultDocument,
} from '../../src/services/api';
import { DatePickerField, TimePickerField, toIsoDateString, formatReadableDate } from '../../src/components/DatePickerField';
import {
  ensureNotificationPermissions,
  getNotificationPermissionGranted,
  syncLocalReminderNotifications,
  triggerSamplePushPreview,
} from '../../src/services/notificationService';

type FilterTab = 'ALL' | 'URGENT' | 'UPCOMING' | 'DONE';

const LEAD_OFFSET_OPTIONS = [
  { label: '30d Before', value: 30 },
  { label: '7d Before', value: 7 },
  { label: '1d Before', value: 1 },
  { label: 'Same Day', value: 0 },
];

const RECURRENCE_OPTIONS: { label: string; value: ReminderRecurrence }[] = [
  { label: 'One-Time', value: 'NONE' },
  { label: 'Monthly', value: 'MONTHLY' },
  { label: 'Yearly', value: 'YEARLY' },
];

function getAccentColor(item: ReminderItem): string {
  if (item.status === 'COMPLETED') return '#10B981';
  if (item.status === 'SNOOZED') return '#64748B';
  if (item.urgency === 'OVERDUE') return '#EF4444';
  if (item.urgency === 'CRITICAL') return '#F59E0B';
  if (item.urgency === 'UPCOMING') return '#38BDF8';
  return '#10B981';
}

function formatCountdownPill(item: ReminderItem): string {
  if (item.status === 'COMPLETED') return 'DONE';
  if (item.status === 'SNOOZED') return 'SNOOZED';
  const d = item.daysRemaining;
  if (d < 0) return `-${Math.abs(d)}D`;
  if (d === 0) return 'TODAY';
  return `D-${d}`;
}

function getCategoryIcon(slug: string, sourceType: string): any {
  if (slug.includes('property')) return 'car-outline';
  if (slug.includes('travel')) return 'airplane-outline';
  if (slug.includes('health')) return 'medkit-outline';
  if (slug.includes('insurance')) return 'shield-checkmark-outline';
  if (slug.includes('finance')) return 'card-outline';
  if (slug.includes('legal')) return 'document-text-outline';
  if (slug.includes('identity')) return 'id-card-outline';
  return sourceType === 'DOCUMENT' ? 'folder-open-outline' : 'notifications-outline';
}

export default function RemindersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token, setUrgentReminderCount } = useAuth();

  const [feed, setFeed] = useState<ReminderFeedResponse | null>(null);
  const [vaultDocs, setVaultDocs] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [pushGranted, setPushGranted] = useState(false);
  const [scheduledCount, setScheduledCount] = useState(0);

  // Create / Edit Modal state
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toIsoDateString(d);
  });
  const [alertHour, setAlertHour] = useState(9);
  const [alertMinute, setAlertMinute] = useState(0);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>('NONE');
  const [leadDays, setLeadDays] = useState<number[]>([30, 7, 1, 0]);
  const [saving, setSaving] = useState(false);
  const [docPickerVisible, setDocPickerVisible] = useState(false);

  // Context Menu & Quick Renew Date Modal
  const [menuItem, setMenuItem] = useState<ReminderItem | null>(null);
  const [renewTarget, setRenewTarget] = useState<ReminderItem | null>(null);
  const [renewDate, setRenewDate] = useState('');
  const [renewSaving, setRenewSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    try {
      const [feedData, docs, granted] = await Promise.all([
        api.getReminderFeed(token),
        api.getDocuments(token),
        getNotificationPermissionGranted(),
      ]);
      setFeed(feedData);
      setVaultDocs(docs);
      setPushGranted(granted);
      setUrgentReminderCount(feedData.urgentBadgeCount);
      if (granted) {
        const count = await syncLocalReminderNotifications(feedData.items);
        setScheduledCount(count);
      }
    } catch (err: any) {
      Alert.alert('Load Error', err.message || 'Could not load reminders.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, setUrgentReminderCount]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleEnablePush = async () => {
    const ok = await ensureNotificationPermissions();
    setPushGranted(ok);
    if (!ok) {
      Alert.alert(
        'Notifications Disabled',
        'Enable notifications for Expo Go / Lifnory in your device Settings to receive local expiry alerts.'
      );
      return;
    }
    if (feed?.items) {
      const count = await syncLocalReminderNotifications(feed.items);
      setScheduledCount(count);
    }
    await triggerSamplePushPreview();
    Alert.alert('Device Alerts Active', 'A preview alert will fire in 2 seconds. All upcoming expiries are synced.');
  };

  const filteredSections = useMemo(() => {
    const items = feed?.items ?? [];
    const list = items.filter((item) => {
      if (filter === 'DONE') return item.status === 'COMPLETED';
      if (item.status === 'COMPLETED') return false;
      if (filter === 'URGENT') return item.daysRemaining <= 7;
      if (filter === 'UPCOMING') return item.daysRemaining > 7;
      return true;
    });

    if (filter === 'DONE') {
      return list.length ? [{ label: 'COMPLETED HISTORY', data: list }] : [];
    }

    const urgent = list.filter((i) => i.daysRemaining <= 7);
    const next30 = list.filter((i) => i.daysRemaining > 7 && i.daysRemaining <= 30);
    const later = list.filter((i) => i.daysRemaining > 30);

    const sections: { label: string; data: ReminderItem[] }[] = [];
    if (urgent.length) sections.push({ label: 'ACTION REQUIRED', data: urgent });
    if (next30.length) sections.push({ label: 'NEXT 30 DAYS', data: next30 });
    if (later.length) sections.push({ label: 'SCHEDULED LATER', data: later });
    return sections;
  }, [feed, filter]);

  const openCreateModal = () => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    setEditingReminderId(null);
    setTitle('');
    setNotes('');
    setDueDate(toIsoDateString(d));
    setAlertHour(9);
    setAlertMinute(0);
    setSelectedDocId(null);
    setRecurrence('NONE');
    setLeadDays([30, 7, 1, 0]);
    setEditorVisible(true);
  };

  const openEditModal = (item: ReminderItem) => {
    if (!item.reminderId) return;
    setEditingReminderId(item.reminderId);
    setTitle(item.title);
    setNotes(item.notes?.startsWith('Linked: ') ? '' : item.notes || '');
    setDueDate(item.dueDate);
    setAlertHour(item.alertHour);
    setAlertMinute(item.alertMinute);
    setSelectedDocId(item.documentId || null);
    setRecurrence(item.recurrence || 'NONE');
    setLeadDays(item.leadDays?.length ? item.leadDays : [30, 7, 1, 0]);
    setEditorVisible(true);
  };

  const toggleLeadDay = (val: number) => {
    setLeadDays((prev) => {
      if (prev.includes(val)) {
        return prev.length > 1 ? prev.filter((d) => d !== val) : prev;
      }
      return [...prev, val].sort((a, b) => b - a);
    });
  };

  const handleSaveReminder = async () => {
    if (!token) return;
    if (!title.trim()) {
      Alert.alert('Title Required', 'Enter a short title for this reminder.');
      return;
    }
    if (!dueDate) {
      Alert.alert('Date Required', 'Pick a due date using the calendar selector.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        notes: notes.trim() || undefined,
        dueDate,
        documentId: selectedDocId || undefined,
        recurrence,
        leadDays,
        alertHour,
        alertMinute,
      };
      if (editingReminderId) {
        await api.updateReminder(token, editingReminderId, payload);
      } else {
        await api.createReminder(token, payload);
      }
      setEditorVisible(false);
      await loadData();
    } catch (err: any) {
      Alert.alert('Save Failed', err.message || 'Could not save reminder.');
    } finally {
      setSaving(false);
    }
  };

  const handlePrimaryAction = async (item: ReminderItem) => {
    if (!token) return;
    if (item.sourceType === 'DOCUMENT' && item.documentId) {
      if (item.urgency === 'OVERDUE') {
        const nextYr = new Date();
        nextYr.setFullYear(nextYr.getFullYear() + 1);
        setRenewDate(toIsoDateString(nextYr));
        setRenewTarget(item);
      } else {
        router.push(`/document/${item.documentId}`);
      }
      return;
    }

    if (item.reminderId) {
      try {
        await api.completeReminder(token, item.reminderId);
        await loadData();
      } catch (err: any) {
        Alert.alert('Error', err.message || 'Action failed.');
      }
    }
  };

  const handleSnooze = async (item: ReminderItem, days: number) => {
    if (!token) return;
    setMenuItem(null);
    try {
      if (item.sourceType === 'DOCUMENT' && item.documentId) {
        await api.snoozeDocumentReminder(token, item.documentId, days);
      } else if (item.reminderId) {
        await api.snoozeReminder(token, item.reminderId, days);
      }
      await loadData();
    } catch (err: any) {
      Alert.alert('Snooze Failed', err.message || 'Could not snooze alert.');
    }
  };

  const handleConfirmRenew = async () => {
    if (!token || !renewTarget?.documentId || !renewDate) return;
    setRenewSaving(true);
    try {
      await api.renewDocumentExpiry(token, renewTarget.documentId, renewDate);
      setRenewTarget(null);
      await loadData();
    } catch (err: any) {
      Alert.alert('Renew Failed', err.message || 'Could not update expiry date.');
    } finally {
      setRenewSaving(false);
    }
  };

  const handleDeleteReminder = async (item: ReminderItem) => {
    if (!token || !item.reminderId) return;
    setMenuItem(null);
    Alert.alert('Delete Reminder?', `Remove "${item.title}" permanently?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteReminder(token, item.reminderId!);
            await loadData();
          } catch (err: any) {
            Alert.alert('Delete Failed', err.message || 'Could not delete reminder.');
          }
        },
      },
    ]);
  };

  const compliance = feed?.compliancePercent ?? 100;
  const totalActive = Math.max(1, feed?.totalActiveCount ?? 1);
  const overduePct = ((feed?.overdueCount ?? 0) / totalActive) * 100;
  const due7Pct = ((feed?.due7Count ?? 0) / totalActive) * 100;
  const due30Pct = ((feed?.due30Count ?? 0) / totalActive) * 100;
  const healthyPct = Math.max(0, 100 - overduePct - due7Pct - due30Pct);

  const selectedDocObj = vaultDocs.find((d) => d.id === selectedDocId);

  return (
    <View style={styles.container}>
      {/* Executive Header */}
      <View style={[styles.headerRow, { paddingTop: Math.max(insets.top + 12, 48) }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pageTitle}>Reminders</Text>
          <Text style={styles.pageSubtitle}>Expiry Compliance & Device Alerts</Text>
        </View>

        <TouchableOpacity
          style={[styles.pushPill, pushGranted && styles.pushPillActive]}
          onPress={handleEnablePush}
          activeOpacity={0.8}
        >
          <Ionicons
            name={pushGranted ? 'notifications' : 'notifications-off-outline'}
            size={14}
            color={pushGranted ? '#4ADE80' : '#FBBF24'}
          />
          <Text style={[styles.pushPillText, { color: pushGranted ? '#4ADE80' : '#FBBF24' }]}>
            {pushGranted ? `Synced (${scheduledCount})` : 'Enable Push'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.addBtn} onPress={openCreateModal} activeOpacity={0.85}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 104 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor="#38BDF8"
          />
        }
      >
        {/* Executive Compliance Card */}
        <LinearGradient
          colors={['#0E1F3D', '#081326']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.complianceCard}
        >
          <View style={styles.compTopRow}>
            <Text style={styles.compLabel}>COMPLIANCE STATUS</Text>
            <Text
              style={[
                styles.compScore,
                { color: compliance >= 80 ? '#4ADE80' : compliance >= 50 ? '#FBBF24' : '#EF4444' },
              ]}
            >
              {compliance}% On Track
            </Text>
          </View>

          <View style={styles.horizonTrack}>
            {feed && feed.totalActiveCount > 0 ? (
              <>
                {overduePct > 0 && <View style={[styles.seg, { width: `${overduePct}%`, backgroundColor: '#EF4444' }]} />}
                {due7Pct > 0 && <View style={[styles.seg, { width: `${due7Pct}%`, backgroundColor: '#F59E0B' }]} />}
                {due30Pct > 0 && <View style={[styles.seg, { width: `${due30Pct}%`, backgroundColor: '#38BDF8' }]} />}
                {healthyPct > 0 && <View style={[styles.seg, { width: `${healthyPct}%`, backgroundColor: '#10B981' }]} />}
              </>
            ) : (
              <View style={[styles.seg, { width: '100%', backgroundColor: '#10B981' }]} />
            )}
          </View>

          <View style={styles.compMetricsRow}>
            <View style={styles.metricBit}>
              <View style={[styles.metricDot, { backgroundColor: '#EF4444' }]} />
              <Text style={styles.metricText}>{feed?.overdueCount ?? 0} Overdue</Text>
            </View>
            <View style={styles.metricBit}>
              <View style={[styles.metricDot, { backgroundColor: '#F59E0B' }]} />
              <Text style={styles.metricText}>{feed?.due7Count ?? 0} Due ≤7d</Text>
            </View>
            <View style={styles.metricBit}>
              <View style={[styles.metricDot, { backgroundColor: '#38BDF8' }]} />
              <Text style={styles.metricText}>{feed?.due30Count ?? 0} Next 30d</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Segmented Filter Tabs */}
        <View style={styles.segmentWrap}>
          {(
            [
              { key: 'ALL', label: `All (${feed?.totalActiveCount ?? 0})` },
              { key: 'URGENT', label: `Urgent (${(feed?.overdueCount ?? 0) + (feed?.due7Count ?? 0)})` },
              { key: 'UPCOMING', label: 'Upcoming' },
              { key: 'DONE', label: 'Done' },
            ] as { key: FilterTab; label: string }[]
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                onPress={() => setFilter(tab.key)}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <ActivityIndicator color="#38BDF8" size="large" style={{ marginTop: 48 }} />
        ) : filteredSections.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="shield-checkmark-outline" size={30} color="#38BDF8" />
            </View>
            <Text style={styles.emptyTitle}>All Clear</Text>
            <Text style={styles.emptySub}>
              No deadlines in this view. Upload documents with an expiry date or tap + New to schedule a reminder.
            </Text>
          </View>
        ) : (
          filteredSections.map((section) => (
            <View key={section.label} style={{ marginBottom: 18 }}>
              <Text style={styles.sectionHeader}>{section.label}</Text>

              {section.data.map((item) => {
                const accent = getAccentColor(item);
                const pillLabel = formatCountdownPill(item);
                const primaryLabel =
                  item.sourceType === 'DOCUMENT'
                    ? item.urgency === 'OVERDUE'
                      ? 'Update Expiry Date'
                      : 'Open Vault Document'
                    : item.status === 'COMPLETED'
                    ? 'Completed'
                    : item.recurrence !== 'NONE'
                    ? 'Mark Paid & Advance'
                    : 'Mark Completed';

                return (
                  <View key={item.id} style={styles.card}>
                    <View style={[styles.cardRail, { backgroundColor: accent }]} />

                    <View style={styles.cardBody}>
                      <View style={styles.cardTop}>
                        <View style={[styles.iconTile, { borderColor: `${accent}40` }]}>
                          <Ionicons
                            name={getCategoryIcon(item.categorySlug, item.sourceType)}
                            size={18}
                            color={accent}
                          />
                        </View>

                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitle} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={styles.cardMeta} numberOfLines={1}>
                            {item.categoryName} • {formatReadableDate(item.dueDate)}
                            {item.recurrence !== 'NONE' ? ` • ${item.recurrence}` : ''}
                          </Text>
                        </View>

                        <View style={[styles.countdownPill, { backgroundColor: `${accent}18`, borderColor: `${accent}45` }]}>
                          <Text style={[styles.countdownText, { color: accent }]}>{pillLabel}</Text>
                        </View>
                      </View>

                      {item.snoozedUntil ? (
                        <Text style={styles.snoozedNote}>
                          Snoozed until {formatReadableDate(item.snoozedUntil)}
                        </Text>
                      ) : null}

                      <View style={styles.cardFooter}>
                        <TouchableOpacity
                          style={styles.primaryInlineBtn}
                          onPress={() => handlePrimaryAction(item)}
                          disabled={item.status === 'COMPLETED'}
                        >
                          <Text style={styles.primaryInlineText}>{primaryLabel}</Text>
                          {item.status !== 'COMPLETED' ? (
                            <Ionicons name="arrow-forward" size={14} color="#38BDF8" />
                          ) : null}
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.moreBtn}
                          onPress={() => setMenuItem(item)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="ellipsis-horizontal" size={18} color="#94A3B8" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      {/* Create / Edit Reminder Sheet */}
      <Modal visible={editorVisible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom + 18, 24) }]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {editingReminderId ? 'Edit Reminder' : 'Schedule Reminder'}
              </Text>
              <TouchableOpacity onPress={() => setEditorVisible(false)}>
                <Ionicons name="close" size={22} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>REMINDER TITLE *</Text>
              <TextInput
                style={styles.textInput}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g., Health Insurance Renewal"
                placeholderTextColor="#475569"
              />

              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>DUE DATE *</Text>
                  <DatePickerField
                    value={dueDate}
                    onChange={setDueDate}
                    placeholder="Select due date"
                    allowClear={false}
                  />
                </View>
                <View style={{ width: 132 }}>
                  <Text style={styles.fieldLabel}>ALERT TIME</Text>
                  <TimePickerField
                    hour={alertHour}
                    minute={alertMinute}
                    onChange={(h, m) => {
                      setAlertHour(h);
                      setAlertMinute(m);
                    }}
                  />
                </View>
              </View>

              <Text style={[styles.fieldLabel, { marginTop: 14 }]}>LINK DOCUMENT (OPTIONAL)</Text>
              <TouchableOpacity
                style={styles.selectorRow}
                onPress={() => setDocPickerVisible((prev) => !prev)}
              >
                <Ionicons name="document-attach-outline" size={18} color="#38BDF8" />
                <Text style={styles.selectorText} numberOfLines={1}>
                  {selectedDocObj ? selectedDocObj.displayName : 'None — Standalone reminder'}
                </Text>
                <Ionicons
                  name={docPickerVisible ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color="#64748B"
                />
              </TouchableOpacity>

              {docPickerVisible ? (
                <View style={styles.docListBox}>
                  <TouchableOpacity
                    style={styles.docListOption}
                    onPress={() => {
                      setSelectedDocId(null);
                      setDocPickerVisible(false);
                    }}
                  >
                    <Text style={[styles.docListText, !selectedDocId && { color: '#38BDF8' }]}>
                      None (Standalone)
                    </Text>
                  </TouchableOpacity>
                  {vaultDocs.map((doc) => (
                    <TouchableOpacity
                      key={doc.id}
                      style={styles.docListOption}
                      onPress={() => {
                        setSelectedDocId(doc.id);
                        setDocPickerVisible(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.docListText,
                          selectedDocId === doc.id && { color: '#38BDF8' },
                        ]}
                        numberOfLines={1}
                      >
                        {doc.displayName}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}

              <Text style={[styles.fieldLabel, { marginTop: 14 }]}>RECURRENCE</Text>
              <View style={styles.chipRow}>
                {RECURRENCE_OPTIONS.map((opt) => {
                  const active = recurrence === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setRecurrence(opt.value)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { marginTop: 14 }]}>LOCAL PUSH CADENCE</Text>
              <View style={styles.chipRow}>
                {LEAD_OFFSET_OPTIONS.map((opt) => {
                  const active = leadDays.includes(opt.value);
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => toggleLeadDay(opt.value)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { marginTop: 14 }]}>NOTES (OPTIONAL)</Text>
              <TextInput
                style={styles.textInput}
                value={notes}
                onChangeText={setNotes}
                placeholder="Policy no. or renewal checklist..."
                placeholderTextColor="#475569"
              />

              <TouchableOpacity
                style={styles.saveBtnWrap}
                onPress={handleSaveReminder}
                disabled={saving}
              >
                <LinearGradient colors={['#0EA5E9', '#0369A1']} style={styles.saveBtn}>
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save & Sync Local Alerts</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Overflow Context Action Sheet */}
      <Modal visible={Boolean(menuItem)} transparent animationType="fade">
        <TouchableOpacity
          style={styles.centerBackdrop}
          activeOpacity={1}
          onPress={() => setMenuItem(null)}
        >
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle} numberOfLines={1}>
              {menuItem?.title}
            </Text>

            {menuItem?.documentId ? (
              <TouchableOpacity
                style={styles.menuOption}
                onPress={() => {
                  const docId = menuItem.documentId!;
                  setMenuItem(null);
                  router.push(`/document/${docId}`);
                }}
              >
                <Ionicons name="eye-outline" size={18} color="#38BDF8" />
                <Text style={styles.menuOptionText}>Open Vault Document</Text>
              </TouchableOpacity>
            ) : null}

            {menuItem?.sourceType === 'DOCUMENT' && menuItem.documentId ? (
              <TouchableOpacity
                style={styles.menuOption}
                onPress={() => {
                  const target = menuItem;
                  setMenuItem(null);
                  const nextYr = new Date();
                  nextYr.setFullYear(nextYr.getFullYear() + 1);
                  setRenewDate(toIsoDateString(nextYr));
                  setRenewTarget(target);
                }}
              >
                <Ionicons name="calendar-outline" size={18} color="#4ADE80" />
                <Text style={styles.menuOptionText}>Renew / Update Expiry Date</Text>
              </TouchableOpacity>
            ) : null}

            {menuItem && menuItem.status !== 'COMPLETED' ? (
              <>
                <TouchableOpacity style={styles.menuOption} onPress={() => handleSnooze(menuItem, 3)}>
                  <Ionicons name="time-outline" size={18} color="#FBBF24" />
                  <Text style={styles.menuOptionText}>Snooze 3 Days</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuOption} onPress={() => handleSnooze(menuItem, 7)}>
                  <Ionicons name="alarm-outline" size={18} color="#FBBF24" />
                  <Text style={styles.menuOptionText}>Snooze 7 Days</Text>
                </TouchableOpacity>
              </>
            ) : null}

            {menuItem?.sourceType === 'CUSTOM' && menuItem.reminderId ? (
              <>
                <TouchableOpacity
                  style={styles.menuOption}
                  onPress={() => {
                    const target = menuItem;
                    setMenuItem(null);
                    openEditModal(target);
                  }}
                >
                  <Ionicons name="create-outline" size={18} color="#E2E8F0" />
                  <Text style={styles.menuOptionText}>Edit Reminder</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.menuOption, { borderBottomWidth: 0 }]}
                  onPress={() => handleDeleteReminder(menuItem)}
                >
                  <Ionicons name="trash-outline" size={18} color="#EF4444" />
                  <Text style={[styles.menuOptionText, { color: '#EF4444' }]}>Delete Reminder</Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Quick Renew Document Expiry Date Modal */}
      <Modal visible={Boolean(renewTarget)} transparent animationType="fade">
        <View style={styles.centerBackdrop}>
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>Renew Document Expiry</Text>
            <Text style={styles.renewSub}>
              Pick the updated expiry date for &ldquo;{renewTarget?.title}&rdquo;:
            </Text>

            <DatePickerField
              value={renewDate}
              onChange={setRenewDate}
              placeholder="Choose new expiry date"
              allowClear={false}
            />

            <View style={styles.renewBtnRow}>
              <TouchableOpacity
                style={styles.renewCancelBtn}
                onPress={() => setRenewTarget(null)}
              >
                <Text style={styles.renewCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.renewConfirmBtn}
                onPress={handleConfirmRenew}
                disabled={renewSaving}
              >
                {renewSaving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.renewConfirmText}>Save Renewal</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#040914' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 14,
    gap: 8,
  },
  pageTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '800', letterSpacing: -0.2 },
  pageSubtitle: { color: '#94A3B8', fontSize: 11.5, marginTop: 2 },
  pushPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
  },
  pushPillActive: {
    backgroundColor: 'rgba(74, 222, 128, 0.12)',
    borderColor: 'rgba(74, 222, 128, 0.35)',
  },
  pushPillText: { fontSize: 11, fontWeight: '700' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0284C7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  scrollContent: { paddingHorizontal: 18, paddingTop: 4 },
  complianceCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#162844',
    marginBottom: 16,
  },
  compTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  compLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  compScore: { fontSize: 13, fontWeight: '800' },
  horizonTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#070E1C',
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 12,
  },
  seg: { height: '100%' },
  compMetricsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metricBit: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metricDot: { width: 7, height: 7, borderRadius: 3.5 },
  metricText: { color: '#CBD5E1', fontSize: 11.5, fontWeight: '600' },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#0B162C',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: '#162844',
    marginBottom: 18,
  },
  segmentBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: '#0284C7' },
  segmentText: { color: '#94A3B8', fontSize: 11.5, fontWeight: '600' },
  segmentTextActive: { color: '#FFFFFF', fontWeight: '700' },
  sectionHeader: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 8,
    marginLeft: 2,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#0B162C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#162844',
    marginBottom: 10,
    overflow: 'hidden',
  },
  cardRail: { width: 3.5 },
  cardBody: { flex: 1, padding: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#071020',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: '#F8FAFC', fontSize: 14.5, fontWeight: '700' },
  cardMeta: { color: '#94A3B8', fontSize: 11.5, marginTop: 2 },
  countdownPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  countdownText: { fontFamily: 'monospace', fontSize: 11.5, fontWeight: '800' },
  snoozedNote: { color: '#64748B', fontSize: 11, marginTop: 8, fontStyle: 'italic' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#132440',
  },
  primaryInlineBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  primaryInlineText: { color: '#38BDF8', fontSize: 12.5, fontWeight: '700' },
  moreBtn: { paddingHorizontal: 4, paddingVertical: 2 },
  emptyState: {
    alignItems: 'center',
    backgroundColor: '#0B162C',
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: '#162844',
    marginTop: 12,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', marginBottom: 6 },
  emptySub: { color: '#94A3B8', fontSize: 12.5, textAlign: 'center', lineHeight: 18 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.84)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: '#0B162C',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#1E3A5F',
    maxHeight: '88%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sheetTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  fieldLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 7,
  },
  textInput: {
    backgroundColor: '#070F1E',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 14,
  },
  twoColRow: { flexDirection: 'row', gap: 10 },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#070F1E',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 14,
  },
  selectorText: { flex: 1, color: '#E2E8F0', fontSize: 13.5, fontWeight: '600' },
  docListBox: {
    marginTop: 6,
    backgroundColor: '#070F1E',
    borderWidth: 1,
    borderColor: '#1E3A5F',
    borderRadius: 12,
    maxHeight: 160,
    overflow: 'hidden',
  },
  docListOption: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#132440',
  },
  docListText: { color: '#CBD5E1', fontSize: 13 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#070F1E',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  chipActive: { backgroundColor: 'rgba(56, 189, 248, 0.16)', borderColor: '#38BDF8' },
  chipText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#38BDF8', fontWeight: '700' },
  saveBtnWrap: { borderRadius: 12, overflow: 'hidden', marginTop: 8 },
  saveBtn: { height: 50, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  centerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.84)',
    justifyContent: 'center',
    padding: 20,
  },
  menuCard: {
    backgroundColor: '#0B162C',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E3A5F',
  },
  menuTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 12,
  },
  menuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#132440',
  },
  menuOptionText: { color: '#E2E8F0', fontSize: 14, fontWeight: '600' },
  renewSub: { color: '#94A3B8', fontSize: 13, marginBottom: 14, lineHeight: 18 },
  renewBtnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  renewCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#071122',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  renewCancelText: { color: '#94A3B8', fontWeight: '700' },
  renewConfirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  renewConfirmText: { color: '#FFFFFF', fontWeight: '700' },
});
