import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Contacts from 'expo-contacts';
import * as Crypto from 'expo-crypto';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, MatchedContactItem } from '../services/api';

export interface SelectedPhoneContact {
  name: string;
  email?: string;
  phoneE164?: string;
  matchedUserId?: string;
  matchedAccountName?: string;
  maskedIdentifier?: string;
}

interface InternalContactRow {
  id: string;
  name: string;
  email?: string;
  phoneDisplay?: string;
  phoneE164?: string;
  matchedUser?: MatchedContactItem;
}

interface ContactPickerModalProps {
  visible: boolean;
  token: string | null;
  onClose: () => void;
  onSelect: (contact: SelectedPhoneContact) => void;
}

function extractPhoneTail(raw?: string): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length < 10) return null;
  return digits.slice(-10);
}

function normalizePhoneE164(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/[\s\-()]/g, '');
  if (!trimmed) return undefined;
  return trimmed.slice(0, 20);
}

async function sha256(value: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
}

const HASH_BATCH_SIZE = 400;
const HASH_CONCURRENCY = 40;

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Searchable address-book contact picker that hashes normalized emails/phones locally
 * via SHA-256 and detects registered LiFNORY users without uploading raw contact lists.
 */
export function ContactPickerModal({
  visible,
  token,
  onClose,
  onSelect,
}: ContactPickerModalProps) {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [matchWarning, setMatchWarning] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [rows, setRows] = useState<InternalContactRow[]>([]);

  const loadAndMatchContacts = useCallback(async () => {
    setLoading(true);
    setPermissionDenied(false);
    setErrorMsg('');
    setMatchWarning('');

    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        setLoading(false);
        return;
      }

      const details = await Contacts.Contact.getAllDetails(
        [
          Contacts.ContactField.FULL_NAME,
          Contacts.ContactField.GIVEN_NAME,
          Contacts.ContactField.FAMILY_NAME,
          Contacts.ContactField.PHONES,
          Contacts.ContactField.EMAILS,
        ],
        {
          sortOrder: Contacts.ContactsSortOrder.GivenName,
        }
      );

      interface PendingContactEntry {
        id: string;
        name: string;
        email?: string;
        phoneDisplay?: string;
        phoneE164?: string;
        validEmails: string[];
        validTails: string[];
      }

      const rawEntries: PendingContactEntry[] = [];
      const uniqueEmailSet = new Set<string>();
      const uniqueTailSet = new Set<string>();

      for (const item of details || []) {
        const validEmails = (item.emails || [])
          .map((e) => e.address?.trim().toLowerCase())
          .filter((e): e is string => Boolean(e));
        const validPhones = (item.phones || [])
          .map((p) => p.number?.trim())
          .filter((p): p is string => Boolean(p));

        const primaryEmail = validEmails[0];
        const primaryPhone = validPhones[0];
        const phoneE164 = normalizePhoneE164(primaryPhone);

        if (!primaryEmail && !phoneE164) {
          continue;
        }

        const displayName = (
          item.fullName ||
          [item.givenName, item.familyName].filter(Boolean).join(' ') ||
          primaryPhone ||
          primaryEmail ||
          'Unnamed Contact'
        ).trim();

        const validTails = validPhones
          .map((ph) => extractPhoneTail(ph))
          .filter((t): t is string => Boolean(t));

        validEmails.forEach((em) => uniqueEmailSet.add(em));
        validTails.forEach((t) => uniqueTailSet.add(t));

        rawEntries.push({
          id: item.id || `${displayName}-${primaryEmail || phoneE164}`,
          name: displayName,
          email: primaryEmail,
          phoneDisplay: primaryPhone,
          phoneE164,
          validEmails,
          validTails,
        });
      }

      // Compute SHA-256 once per unique email/tail in parallel batches (never truncating at 450 contacts)
      const emailToHash = new Map<string, string>();
      for (const batch of chunkArray(Array.from(uniqueEmailSet), HASH_CONCURRENCY)) {
        const hashed = await Promise.all(batch.map(async (val) => [val, await sha256(val)] as const));
        hashed.forEach(([val, h]) => emailToHash.set(val, h));
      }

      const tailToHash = new Map<string, string>();
      for (const batch of chunkArray(Array.from(uniqueTailSet), HASH_CONCURRENCY)) {
        const hashed = await Promise.all(batch.map(async (val) => [val, await sha256(val)] as const));
        hashed.forEach(([val, h]) => tailToHash.set(val, h));
      }

      const allEmailHashes = Array.from(emailToHash.values());
      const allPhoneHashes = Array.from(tailToHash.values());
      const matchByHash = new Map<string, MatchedContactItem>();

      if (token && (allEmailHashes.length > 0 || allPhoneHashes.length > 0)) {
        const emailBatches = chunkArray(allEmailHashes, HASH_BATCH_SIZE);
        const phoneBatches = chunkArray(allPhoneHashes, HASH_BATCH_SIZE);
        const batchCount = Math.max(emailBatches.length, phoneBatches.length);

        try {
          const responses = await Promise.all(
            Array.from({ length: batchCount }, (_, idx) =>
              api.matchCircleContacts(token, emailBatches[idx] || [], phoneBatches[idx] || [])
            )
          );
          for (const matches of responses) {
            for (const m of matches) {
              matchByHash.set(m.hash, m);
            }
          }
        } catch (err: any) {
          setMatchWarning(
            err?.message || 'Could not match some contacts against LiFNORY right now.'
          );
        }
      }

      const enriched: InternalContactRow[] = rawEntries.map((entry) => {
        let matchedUser: MatchedContactItem | undefined;
        for (const em of entry.validEmails) {
          const h = emailToHash.get(em);
          if (h) {
            matchedUser = matchByHash.get(h);
            if (matchedUser) break;
          }
        }
        if (!matchedUser) {
          for (const tail of entry.validTails) {
            const h = tailToHash.get(tail);
            if (h) {
              matchedUser = matchByHash.get(h);
              if (matchedUser) break;
            }
          }
        }

        return {
          id: entry.id,
          name: entry.name,
          email: entry.email,
          phoneDisplay: entry.phoneDisplay,
          phoneE164: entry.phoneE164,
          matchedUser,
        };
      });

      // Float registered LiFNORY contacts to the top
      enriched.sort((a, b) => {
        if (Boolean(a.matchedUser) !== Boolean(b.matchedUser)) {
          return a.matchedUser ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });

      setRows(enriched);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not read phone contacts.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (visible) {
      setSearchQuery('');
      loadAndMatchContacts();
    }
  }, [visible, loadAndMatchContacts]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.email && r.email.includes(q)) ||
        (r.phoneDisplay && r.phoneDisplay.toLowerCase().includes(q)) ||
        (r.matchedUser && r.matchedUser.fullName.toLowerCase().includes(q))
    );
  }, [rows, searchQuery]);

  const onLifnoryCount = useMemo(
    () => filteredRows.filter((r) => Boolean(r.matchedUser)).length,
    [filteredRows]
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: Math.max(insets.top + 8, 44) }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Select Trusted Contact</Text>
            <Text style={styles.subtitle}>
              {onLifnoryCount > 0
                ? `${onLifnoryCount} contact(s) found on LiFNORY`
                : 'Privacy-safe SHA-256 contact lookup'}
            </Text>
          </View>
          <TouchableOpacity onPress={loadAndMatchContacts} style={styles.iconBtn}>
            <Ionicons name="refresh" size={18} color="#38BDF8" />
          </TouchableOpacity>
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search name, phone, or email..."
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#64748B" />
            </TouchableOpacity>
          ) : null}
        </View>

        {matchWarning ? (
          <TouchableOpacity
            style={styles.matchWarnBanner}
            onPress={loadAndMatchContacts}
            activeOpacity={0.85}
          >
            <Ionicons name="warning-outline" size={16} color="#FBBF24" />
            <Text style={styles.matchWarnText}>{matchWarning}</Text>
            <Text style={styles.matchWarnRetry}>Retry</Text>
          </TouchableOpacity>
        ) : null}

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color="#38BDF8" />
            <Text style={styles.stateText}>Scanning contacts & matching LiFNORY Vaults...</Text>
          </View>
        ) : permissionDenied ? (
          <View style={styles.centerState}>
            <Ionicons name="lock-closed-outline" size={42} color="#F59E0B" />
            <Text style={styles.stateTitle}>Contacts Permission Needed</Text>
            <Text style={styles.stateSub}>
              Allow Contacts access to pick trusted family members without typing emails, or close to enter manually.
            </Text>
            <TouchableOpacity style={styles.retryBtn} onPress={loadAndMatchContacts}>
              <Text style={styles.retryBtnText}>Grant Permission & Retry</Text>
            </TouchableOpacity>
          </View>
        ) : errorMsg ? (
          <View style={styles.centerState}>
            <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
            <Text style={styles.stateTitle}>Unable to Read Contacts</Text>
            <Text style={styles.stateSub}>{errorMsg}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={loadAndMatchContacts}>
              <Text style={styles.retryBtnText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={filteredRows}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom + 24, 32) },
            ]}
            ListEmptyComponent={
              <View style={styles.centerState}>
                <Ionicons name="people-outline" size={38} color="#64748B" />
                <Text style={styles.stateTitle}>No Matching Contacts</Text>
                <Text style={styles.stateSub}>
                  Try another name or close this picker to type details manually.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const matched = item.matchedUser;
              return (
                <TouchableOpacity
                  style={[styles.contactCard, matched && styles.contactCardMatched]}
                  onPress={() => {
                    onSelect({
                      name: matched ? matched.fullName : item.name,
                      email: item.email,
                      phoneE164: item.phoneE164,
                      matchedUserId: matched?.userId,
                      matchedAccountName: matched?.fullName,
                      maskedIdentifier: matched?.maskedEmail || matched?.maskedPhone || undefined,
                    });
                  }}
                  activeOpacity={0.82}
                >
                  <View
                    style={[
                      styles.avatar,
                      matched && { backgroundColor: 'rgba(34, 197, 94, 0.2)' },
                    ]}
                  >
                    <Text style={[styles.avatarText, matched && { color: '#4ADE80' }]}>
                      {item.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.contactMeta} numberOfLines={1}>
                      {item.phoneDisplay || item.email}
                      {item.phoneDisplay && item.email ? ` • ${item.email}` : ''}
                    </Text>
                  </View>

                  {matched ? (
                    <View style={styles.onLifnoryBadge}>
                      <Ionicons name="checkmark-circle" size={13} color="#4ADE80" />
                      <Text style={styles.onLifnoryText}>On LiFNORY</Text>
                    </View>
                  ) : (
                    <View style={styles.inviteBadge}>
                      <Text style={styles.inviteBadgeText}>Invite</Text>
                      <Ionicons name="chevron-forward" size={12} color="#38BDF8" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#040914',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(56, 189, 248, 0.14)',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15, 29, 58, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 23, 46, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 13,
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 13,
    height: 46,
    gap: 9,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
  },
  listContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 23, 46, 0.85)',
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
    gap: 12,
  },
  contactCardMatched: {
    borderColor: 'rgba(74, 222, 128, 0.4)',
    backgroundColor: 'rgba(11, 31, 44, 0.9)',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(14, 165, 233, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#38BDF8',
    fontSize: 15,
    fontWeight: '800',
  },
  contactName: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  contactMeta: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 2,
  },
  onLifnoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(20, 83, 45, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.45)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  onLifnoryText: {
    color: '#86EFAC',
    fontSize: 10.5,
    fontWeight: '700',
  },
  inviteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  inviteBadgeText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingTop: 40,
    gap: 10,
  },
  stateTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateText: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
  },
  stateSub: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  retryBtn: {
    marginTop: 6,
    backgroundColor: '#0284C7',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  matchWarnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  matchWarnText: {
    flex: 1,
    color: '#FDE68A',
    fontSize: 11.5,
    fontWeight: '600',
  },
  matchWarnRetry: {
    color: '#FBBF24',
    fontSize: 11.5,
    fontWeight: '800',
  },
});
