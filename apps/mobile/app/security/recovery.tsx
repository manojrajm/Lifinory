import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
  Share,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/services/api';

type ActiveTab = 'RECOVERY_KEY' | 'CHANGE_PASSWORD';

export default function SecurityRecoveryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token, user, refreshProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('RECOVERY_KEY');

  // Recovery Key generation state
  const [rkPassword, setRkPassword] = useState('');
  const [rkLoading, setRkLoading] = useState(false);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [ackSaved, setAckSaved] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleGenerateRecoveryKey = async () => {
    if (!token) return;
    if (!rkPassword) {
      Alert.alert('Master Password Required', 'Verify your current Master Password first.');
      return;
    }

    setRkLoading(true);
    try {
      const res = await api.generateRecoveryKey(token, rkPassword);
      setGeneratedKey(res.recoveryKey);
      setAckSaved(false);
      setShowKeyModal(true);
      setRkPassword('');
      await refreshProfile();
    } catch (err: any) {
      Alert.alert('Generation Failed', err.message || 'Could not generate recovery key.');
    } finally {
      setRkLoading(false);
    }
  };

  const handleCopyRecoveryKey = async () => {
    if (!generatedKey) return;
    await Clipboard.setStringAsync(generatedKey);
    Alert.alert('Copied', '24-character Recovery Key copied to clipboard.');
  };

  const handleExportRecoveryKit = async () => {
    if (!generatedKey) return;
    await Share.share({
      title: 'LiFNORY Sovereign Vault Recovery Kit',
      message: `LiFNORY SOVEREIGN RECOVERY KIT\nAccount: ${user?.email}\nVault ID: ${user?.vaultId}\nRecovery Key: ${generatedKey}\n\nKeep this offline in a safe place. It is shown only once.`,
    });
  };

  const handleChangePassword = async () => {
    if (!token) return;
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Missing Fields', 'Please complete all password fields.');
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert('Weak Password', 'New Master Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'New password and confirmation do not match.');
      return;
    }

    setPwLoading(true);
    try {
      const msg = await api.changePassword(token, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refreshProfile();
      Alert.alert('Password Updated', `${msg} All other sessions have been signed out.`);
    } catch (err: any) {
      Alert.alert('Update Failed', err.message || 'Could not update Master Password.');
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 22) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Recovery & Password</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 36 }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Tab Switcher */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabPill, activeTab === 'RECOVERY_KEY' && styles.tabPillActive]}
            onPress={() => setActiveTab('RECOVERY_KEY')}
          >
            <Text style={[styles.tabText, activeTab === 'RECOVERY_KEY' && styles.tabTextActive]}>
              Recovery Key Kit
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabPill, activeTab === 'CHANGE_PASSWORD' && styles.tabPillActive]}
            onPress={() => setActiveTab('CHANGE_PASSWORD')}
          >
            <Text style={[styles.tabText, activeTab === 'CHANGE_PASSWORD' && styles.tabTextActive]}>
              Change Password
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'RECOVERY_KEY' ? (
          <View style={styles.card}>
            <View style={styles.badgeRow}>
              <View style={[styles.statusBadge, user?.recoveryKeyConfigured ? styles.badgeOk : styles.badgeWarn]}>
                <Ionicons
                  name={user?.recoveryKeyConfigured ? 'checkmark-circle' : 'alert-circle'}
                  size={14}
                  color={user?.recoveryKeyConfigured ? '#4ADE80' : '#FBBF24'}
                />
                <Text style={[styles.statusText, { color: user?.recoveryKeyConfigured ? '#4ADE80' : '#FBBF24' }]}>
                  {user?.recoveryKeyConfigured
                    ? `Active • Ending in ${user.recoveryKeyHint}`
                    : 'Not Configured Yet'}
                </Text>
              </View>
            </View>

            <Text style={styles.cardTitle}>24-Char Sovereign Recovery Key</Text>
            <Text style={styles.cardDesc}>
              If you forget your Master Password, you can reset it using either an SMTP 6-digit email OTP or this offline 24-character Recovery Key. Only its cryptographic hash is stored on our servers.
            </Text>

            {user?.recoveryKeyConfigured ? (
              <View style={styles.maskedKeyBox}>
                <Text style={styles.maskedKeyText}>
                  LFNY - **** - **** - **** - **** - {user.recoveryKeyHint}
                </Text>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>VERIFY MASTER PASSWORD TO GENERATE / ROTATE</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={18} color="#94A3B8" />
              <TextInput
                style={styles.input}
                value={rkPassword}
                onChangeText={setRkPassword}
                placeholder="Enter current Master Password"
                placeholderTextColor="#64748B"
                secureTextEntry
                autoCapitalize="none"
              />
            </View>

            <TouchableOpacity
              style={styles.primaryBtnWrap}
              onPress={handleGenerateRecoveryKey}
              disabled={rkLoading}
              activeOpacity={0.85}
            >
              <LinearGradient colors={['#0EA5E9', '#0369A1']} style={styles.primaryBtn}>
                {rkLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="key-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      {user?.recoveryKeyConfigured ? 'Rotate New Recovery Key' : 'Generate Recovery Key'}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Change Master Password</Text>
            <Text style={styles.cardDesc}>
              Updating your Master Password automatically signs out all other active devices and sends a security notification via SMTP email.
            </Text>

            <Text style={styles.inputLabel}>CURRENT MASTER PASSWORD</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={18} color="#94A3B8" />
              <TextInput
                style={styles.input}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="Current password"
                placeholderTextColor="#64748B"
                secureTextEntry={!showPw}
                autoCapitalize="none"
              />
            </View>

            <Text style={styles.inputLabel}>NEW MASTER PASSWORD (MIN 8 CHARS)</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="shield-outline" size={18} color="#94A3B8" />
              <TextInput
                style={styles.input}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="New strong password"
                placeholderTextColor="#64748B"
                secureTextEntry={!showPw}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowPw((p) => !p)}>
                <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={18} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>CONFIRM NEW PASSWORD</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="checkmark-done-outline" size={18} color="#94A3B8" />
              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Repeat new password"
                placeholderTextColor="#64748B"
                secureTextEntry={!showPw}
                autoCapitalize="none"
              />
            </View>

            <TouchableOpacity
              style={styles.primaryBtnWrap}
              onPress={handleChangePassword}
              disabled={pwLoading}
              activeOpacity={0.85}
            >
              <LinearGradient colors={['#0EA5E9', '#0369A1']} style={styles.primaryBtn}>
                {pwLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Update Master Password</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* One-time Recovery Key Reveal Modal */}
      <Modal visible={showKeyModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalWarnHeader}>
              <Ionicons name="warning" size={22} color="#FBBF24" />
              <Text style={styles.modalTitle}>Save Your Recovery Key Now</Text>
            </View>
            <Text style={styles.modalSubtitle}>
              For your privacy, this full key is shown ONLY ONCE and cannot be retrieved later.
            </Text>

            <View style={styles.revealKeyBox}>
              <Text style={styles.revealKeyText} selectable>
                {generatedKey}
              </Text>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={handleCopyRecoveryKey}>
                <Ionicons name="copy-outline" size={16} color="#38BDF8" />
                <Text style={styles.secondaryBtnText}>Copy Key</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryBtn} onPress={handleExportRecoveryKit}>
                <Ionicons name="share-outline" size={16} color="#38BDF8" />
                <Text style={styles.secondaryBtnText}>Export Kit</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.ackRow}
              onPress={() => setAckSaved((prev) => !prev)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={ackSaved ? 'checkbox' : 'square-outline'}
                size={20}
                color={ackSaved ? '#38BDF8' : '#64748B'}
              />
              <Text style={styles.ackText}>I have safely backed up my 24-character Recovery Key.</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.doneBtn, !ackSaved && { opacity: 0.45 }]}
              disabled={!ackSaved}
              onPress={() => {
                setShowKeyModal(false);
                setGeneratedKey(null);
              }}
            >
              <Text style={styles.doneBtnText}>Done & Seal Key</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#0B162C',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: '#172A4A',
    marginBottom: 18,
  },
  tabPill: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabPillActive: { backgroundColor: '#0284C7' },
  tabText: { color: '#94A3B8', fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  card: {
    backgroundColor: '#0B162C',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#172A4A',
  },
  badgeRow: { flexDirection: 'row', marginBottom: 12 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeOk: { backgroundColor: 'rgba(34, 197, 94, 0.14)' },
  badgeWarn: { backgroundColor: 'rgba(251, 191, 36, 0.14)' },
  statusText: { fontSize: 11.5, fontWeight: '700' },
  cardTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  cardDesc: { color: '#94A3B8', fontSize: 13, lineHeight: 19, marginBottom: 18 },
  maskedKeyBox: {
    backgroundColor: '#060D1A',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E3A5F',
    marginBottom: 18,
    alignItems: 'center',
  },
  maskedKeyText: { color: '#BAE6FD', fontFamily: 'monospace', fontSize: 13, fontWeight: '700' },
  inputLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#060D1A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 16,
  },
  input: { flex: 1, color: '#FFFFFF', fontSize: 14 },
  primaryBtnWrap: { borderRadius: 12, overflow: 'hidden', marginTop: 4 },
  primaryBtn: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.86)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#0B162C',
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: '#1E3A5F',
  },
  modalWarnHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  modalTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  modalSubtitle: { color: '#94A3B8', fontSize: 13, lineHeight: 19, marginBottom: 16 },
  revealKeyBox: {
    backgroundColor: '#050B16',
    borderWidth: 1,
    borderColor: '#0284C7',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    alignItems: 'center',
  },
  revealKeyText: {
    color: '#38BDF8',
    fontFamily: 'monospace',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.8,
  },
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  secondaryBtnText: { color: '#38BDF8', fontSize: 13, fontWeight: '700' },
  ackRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  ackText: { color: '#CBD5E1', fontSize: 12.5, flex: 1 },
  doneBtn: {
    backgroundColor: '#0284C7',
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
});
