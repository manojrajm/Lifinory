import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { api, ShareLinkItem } from '../services/api';
import { QrCodeMatrix } from './QrCodeMatrix';

interface CreateShareModalProps {
  visible: boolean;
  token: string | null;
  documentId: string;
  documentTitle: string;
  onClose: () => void;
  onOpenManageShares?: () => void;
}

const EXPIRY_OPTIONS = [
  { hours: 1, label: '1 Hour' },
  { hours: 24, label: '24 Hours' },
  { hours: 168, label: '7 Days' },
];

export function CreateShareModal({
  visible,
  token,
  documentId,
  documentTitle,
  onClose,
  onOpenManageShares,
}: CreateShareModalProps) {
  const [recipientLabel, setRecipientLabel] = useState('');
  const [expiryHours, setExpiryHours] = useState(24);
  const [allowDownload, setAllowDownload] = useState(false);
  const [singleView, setSingleView] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(true);
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdShare, setCreatedShare] = useState<ShareLinkItem | null>(null);
  const [plainPinShown, setPlainPinShown] = useState('');
  const [copied, setCopied] = useState(false);

  const generateRandomPin = () => {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    setPin(code);
  };

  useEffect(() => {
    if (visible) {
      setRecipientLabel('');
      setExpiryHours(24);
      setAllowDownload(false);
      setSingleView(false);
      setPinEnabled(true);
      generateRandomPin();
      setErrorMsg('');
      setCreatedShare(null);
      setPlainPinShown('');
      setCopied(false);
    }
  }, [visible]);

  const handleGenerate = async () => {
    if (!token) {
      setErrorMsg('Session expired. Please sign in again.');
      return;
    }
    const cleanLabel = recipientLabel.trim();
    if (!cleanLabel) {
      setErrorMsg('Enter who you are sharing this document with (e.g. HDFC Loan Agent).');
      return;
    }
    if (pinEnabled && !/^[0-9]{4,8}$/.test(pin.trim())) {
      setErrorMsg('Passcode PIN must be 4 to 8 digits.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const result = await api.createShareLink(token, {
        documentId,
        recipientLabel: cleanLabel,
        expiryHours,
        allowDownload,
        pin: pinEnabled ? pin.trim() : undefined,
        singleView,
      });
      setPlainPinShown(pinEnabled ? pin.trim() : '');
      setCreatedShare(result);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to generate secure share link.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!createdShare) return;
    await Clipboard.setStringAsync(createdShare.shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShareNative = async () => {
    if (!createdShare) return;
    const pinNote = plainPinShown ? `\nAccess PIN: ${plainPinShown}` : '';
    try {
      await Share.share({
        message: `LiFNORY Secure Document Share (${createdShare.documentTitle})\nOpen Link: ${createdShare.shareUrl}${pinNote}\nExpires automatically and can be revoked at any time.`,
      });
    } catch {
      Alert.alert('Share Cancelled');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {createdShare ? 'Secure Share Link Ready' : 'Create Time-Limited Share'}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                Document: {documentTitle}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {createdShare ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
              <View style={styles.qrCard}>
                <QrCodeMatrix value={createdShare.shareUrl} size={172} />
                <Text style={styles.qrHint}>
                  Scan QR or send the protected link below
                </Text>
                {plainPinShown ? (
                  <View style={styles.pinBadge}>
                    <Ionicons name="key-outline" size={14} color="#FCD34D" />
                    <Text style={styles.pinBadgeText}>PIN Lock: {plainPinShown}</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.linkBox}>
                <Text style={styles.linkText} numberOfLines={2}>
                  {createdShare.shareUrl}
                </Text>
              </View>

              <View style={styles.actionPair}>
                <TouchableOpacity style={styles.secondaryBtn} onPress={handleCopy}>
                  <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color="#38BDF8" />
                  <Text style={styles.secondaryBtnText}>{copied ? 'Copied!' : 'Copy Link'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.primaryBtnHalf} onPress={handleShareNative}>
                  <Ionicons name="share-social-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Send Link</Text>
                </TouchableOpacity>
              </View>

              {onOpenManageShares ? (
                <TouchableOpacity
                  style={styles.manageLinkBtn}
                  onPress={() => {
                    onClose();
                    onOpenManageShares();
                  }}
                >
                  <Text style={styles.manageLinkText}>Manage / Revoke in Active Shares →</Text>
                </TouchableOpacity>
              ) : null}
            </ScrollView>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {errorMsg ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={16} color="#FCA5A5" />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>RECIPIENT LABEL *</Text>
              <TextInput
                style={styles.input}
                value={recipientLabel}
                onChangeText={setRecipientLabel}
                placeholder="e.g. HDFC Bank Loan Agent, Hospital Desk"
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>LINK EXPIRY WINDOW</Text>
              <View style={styles.chipRow}>
                {EXPIRY_OPTIONS.map((opt) => {
                  const active = expiryHours === opt.hours;
                  return (
                    <TouchableOpacity
                      key={opt.hours}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setExpiryHours(opt.hours)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.toggleTitle}>Allow File Download</Text>
                  <Text style={styles.toggleSub}>
                    {allowDownload
                      ? 'Recipient can view and save a copy'
                      : 'View-Only stream inside protected viewer'}
                  </Text>
                </View>
                <Switch
                  value={allowDownload}
                  onValueChange={setAllowDownload}
                  trackColor={{ false: '#1E293B', true: '#0284C7' }}
                  thumbColor={allowDownload ? '#38BDF8' : '#64748B'}
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.toggleTitle}>Single-View (Burn After Read)</Text>
                  <Text style={styles.toggleSub}>Auto-exhausts immediately after 1st open</Text>
                </View>
                <Switch
                  value={singleView}
                  onValueChange={setSingleView}
                  trackColor={{ false: '#1E293B', true: '#0284C7' }}
                  thumbColor={singleView ? '#38BDF8' : '#64748B'}
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.toggleTitle}>Protect with 4-8 Digit PIN</Text>
                  <Text style={styles.toggleSub}>Recipient must enter PIN to unlock</Text>
                </View>
                <Switch
                  value={pinEnabled}
                  onValueChange={setPinEnabled}
                  trackColor={{ false: '#1E293B', true: '#0284C7' }}
                  thumbColor={pinEnabled ? '#38BDF8' : '#64748B'}
                />
              </View>

              {pinEnabled ? (
                <View style={styles.pinRow}>
                  <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 0, letterSpacing: 4, fontWeight: '700' }]}
                    value={pin}
                    onChangeText={setPin}
                    keyboardType="number-pad"
                    maxLength={8}
                    placeholder="4829"
                    placeholderTextColor="#64748B"
                  />
                  <TouchableOpacity style={styles.regenBtn} onPress={generateRandomPin}>
                    <Ionicons name="refresh" size={16} color="#38BDF8" />
                    <Text style={styles.regenText}>Random</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
                onPress={handleGenerate}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="link-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>Generate Secure Share Link</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0A1529',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: '#1E3252',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    maxHeight: '90%',
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#13223D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 12,
  },
  label: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 7,
    marginTop: 4,
  },
  input: {
    backgroundColor: '#060E1F',
    borderWidth: 1,
    borderColor: '#1E3252',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 12,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#060E1F',
    borderWidth: 1,
    borderColor: '#1E3252',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
    borderColor: '#38BDF8',
  },
  chipText: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#162844',
  },
  toggleTitle: {
    color: '#F8FAFC',
    fontSize: 13.5,
    fontWeight: '600',
  },
  toggleSub: {
    color: '#64748B',
    fontSize: 11.5,
    marginTop: 2,
  },
  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  regenText: {
    color: '#38BDF8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  submitBtn: {
    marginTop: 18,
    backgroundColor: '#0284C7',
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  qrCard: {
    alignItems: 'center',
    backgroundColor: '#060E1F',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1E3252',
    paddingVertical: 18,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  qrHint: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 10,
  },
  pinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  pinBadgeText: {
    color: '#FCD34D',
    fontSize: 12.5,
    fontWeight: '700',
  },
  linkBox: {
    backgroundColor: '#060E1F',
    borderWidth: 1,
    borderColor: '#1E3252',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  linkText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
  },
  actionPair: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 12,
    paddingVertical: 13,
  },
  secondaryBtnText: {
    color: '#38BDF8',
    fontSize: 13.5,
    fontWeight: '700',
  },
  primaryBtnHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0284C7',
    borderRadius: 12,
    paddingVertical: 13,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  manageLinkBtn: {
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 6,
  },
  manageLinkText: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '600',
  },
});
