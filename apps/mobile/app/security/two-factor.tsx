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
  Share,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useAuth } from '../../src/context/AuthContext';
import { api, MfaSetupResponse } from '../../src/services/api';
import { QrCodeMatrix } from '../../src/components/QrCodeMatrix';

export default function TwoFactorScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token, user, refreshProfile } = useAuth();

  // Setup wizard states when 2FA is currently OFF
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [setupPassword, setSetupPassword] = useState('');
  const [setupData, setSetupData] = useState<MfaSetupResponse | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Management states when 2FA is already ON
  const [managePassword, setManagePassword] = useState('');
  const [manageCode, setManageCode] = useState('');
  const [showManageForm, setShowManageForm] = useState<'NONE' | 'DISABLE' | 'ROTATE'>('NONE');

  const handleStartSetup = async () => {
    if (!token || !setupPassword) {
      Alert.alert('Password Required', 'Enter your Master Password to begin 2FA enrollment.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.initiateTwoFactorSetup(token, setupPassword);
      setSetupData(res);
      setSetupPassword('');
      setStep(2);
    } catch (err: any) {
      Alert.alert('Verification Failed', err.message || 'Could not start 2FA setup.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopySecret = async () => {
    if (!setupData?.secret) return;
    await Clipboard.setStringAsync(setupData.secret);
    Alert.alert('Secret Copied', 'Paste this key into Google Authenticator or Authy.');
  };

  const handleVerifyAndEnable = async () => {
    if (!token) return;
    const cleaned = totpCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      Alert.alert('Invalid Code', 'Enter the 6-digit code shown in your Authenticator app.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.enableTwoFactor(token, cleaned);
      setBackupCodes(res.backupCodes);
      setTotpCode('');
      setStep(3);
      await refreshProfile();
    } catch (err: any) {
      Alert.alert('Code Invalid', err.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyBackupCodes = async (codes: string[]) => {
    await Clipboard.setStringAsync(codes.join('\n'));
    Alert.alert('Copied', 'All 8 single-use backup codes copied.');
  };

  const handleShareBackupCodes = async (codes: string[]) => {
    await Share.share({
      title: 'LiFNORY 2FA Backup Recovery Codes',
      message: `LiFNORY 2FA BACKUP CODES (${user?.email})\nKeep these offline. Each code works once:\n\n${codes.join('\n')}`,
    });
  };

  const handleManageSubmit = async () => {
    if (!token || !managePassword || !manageCode) {
      Alert.alert('Missing Credentials', 'Enter both Master Password and current 2FA code.');
      return;
    }
    setLoading(true);
    try {
      if (showManageForm === 'DISABLE') {
        const msg = await api.disableTwoFactor(token, managePassword, manageCode);
        setManagePassword('');
        setManageCode('');
        setShowManageForm('NONE');
        setStep(1);
        await refreshProfile();
        Alert.alert('2FA Disabled', msg);
      } else if (showManageForm === 'ROTATE') {
        const freshCodes = await api.regenerateBackupCodes(token, managePassword, manageCode);
        setBackupCodes(freshCodes);
        setManagePassword('');
        setManageCode('');
        setShowManageForm('NONE');
        Alert.alert('Backup Codes Rotated', 'Old backup codes invalidated. Save your new codes below.');
      }
    } catch (err: any) {
      Alert.alert('Action Failed', err.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const isEnabledView = Boolean(user?.mfaEnabled) && step !== 3;

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 22) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Two-Factor Auth (2FA)</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 36 }]}
        keyboardShouldPersistTaps="handled"
      >
        {isEnabledView ? (
          <View style={styles.card}>
            <View style={styles.activeHeader}>
              <View style={styles.activeShield}>
                <Ionicons name="shield-checkmark" size={26} color="#4ADE80" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>2FA Protection Active</Text>
                <Text style={styles.activeSub}>
                  TOTP Authenticator required on every new sign-in.
                </Text>
              </View>
            </View>

            {backupCodes.length > 0 ? (
              <View style={styles.codesBoxWrap}>
                <Text style={styles.codesHeader}>NEW SINGLE-USE BACKUP CODES</Text>
                <View style={styles.codesGrid}>
                  {backupCodes.map((c) => (
                    <View key={c} style={styles.codeChip}>
                      <Text style={styles.codeChipText}>{c}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleCopyBackupCodes(backupCodes)}
                  >
                    <Ionicons name="copy-outline" size={16} color="#38BDF8" />
                    <Text style={styles.secondaryBtnText}>Copy All</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleShareBackupCodes(backupCodes)}
                  >
                    <Ionicons name="share-outline" size={16} color="#38BDF8" />
                    <Text style={styles.secondaryBtnText}>Save Kit</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            <View style={styles.rowGap}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setShowManageForm((prev) => (prev === 'ROTATE' ? 'NONE' : 'ROTATE'))}
              >
                <Ionicons name="refresh-outline" size={16} color="#38BDF8" />
                <Text style={styles.secondaryBtnText}>Rotate Backup Codes</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.dangerOutlineBtn}
                onPress={() => setShowManageForm((prev) => (prev === 'DISABLE' ? 'NONE' : 'DISABLE'))}
              >
                <Ionicons name="close-circle-outline" size={16} color="#FCA5A5" />
                <Text style={styles.dangerOutlineText}>Disable 2FA</Text>
              </TouchableOpacity>
            </View>

            {showManageForm !== 'NONE' ? (
              <View style={styles.manageForm}>
                <Text style={styles.formBanner}>
                  {showManageForm === 'DISABLE'
                    ? 'Confirm Master Password + 2FA Code to disable protection:'
                    : 'Confirm Master Password + 2FA Code to generate 8 fresh backup codes:'}
                </Text>

                <TextInput
                  style={styles.plainInput}
                  value={managePassword}
                  onChangeText={setManagePassword}
                  placeholder="Master Password"
                  placeholderTextColor="#64748B"
                  secureTextEntry
                  autoCapitalize="none"
                />
                <TextInput
                  style={styles.plainInput}
                  value={manageCode}
                  onChangeText={setManageCode}
                  placeholder="6-digit TOTP or Backup Code"
                  placeholderTextColor="#64748B"
                  autoCapitalize="characters"
                />

                <TouchableOpacity
                  style={[
                    styles.confirmActionBtn,
                    showManageForm === 'DISABLE' && { backgroundColor: '#DC2626' },
                  ]}
                  onPress={handleManageSubmit}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.confirmActionText}>
                      {showManageForm === 'DISABLE' ? 'Confirm Disable 2FA' : 'Generate New Codes'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        ) : (
          <>
            {/* Step Progress Indicator */}
            <View style={styles.stepper}>
              {[1, 2, 3].map((num) => (
                <View key={num} style={styles.stepItem}>
                  <View style={[styles.stepDot, step >= num && styles.stepDotActive]}>
                    <Text style={styles.stepDotText}>{num}</Text>
                  </View>
                  <Text style={[styles.stepLabel, step >= num && { color: '#E2E8F0' }]}>
                    {num === 1 ? 'Verify' : num === 2 ? 'Link App' : 'Backup Codes'}
                  </Text>
                </View>
              ))}
            </View>

            {step === 1 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Enable Two-Factor Security</Text>
                <Text style={styles.cardDesc}>
                  Add TOTP Authenticator verification (Google Authenticator, Authy, or 1Password) as a mandatory second lock whenever your Vault signs in.
                </Text>

                <Text style={styles.inputLabel}>MASTER PASSWORD</Text>
                <TextInput
                  style={styles.plainInput}
                  value={setupPassword}
                  onChangeText={setSetupPassword}
                  placeholder="Enter current Master Password"
                  placeholderTextColor="#64748B"
                  secureTextEntry
                  autoCapitalize="none"
                />

                <TouchableOpacity style={styles.primaryBtnWrap} onPress={handleStartSetup} disabled={loading}>
                  <LinearGradient colors={['#0EA5E9', '#0369A1']} style={styles.primaryBtn}>
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Continue to QR Setup →</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}

            {step === 2 && setupData && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Link Authenticator App</Text>
                <Text style={styles.cardDesc}>
                  Scan this QR code or copy the setup key into your Authenticator app, then enter the generated 6-digit code below.
                </Text>

                <View style={styles.qrCenter}>
                  <QrCodeMatrix value={setupData.otpAuthUri} size={184} />
                </View>

                <Text style={styles.inputLabel}>MANUAL SETUP SECRET KEY</Text>
                <TouchableOpacity style={styles.secretRow} onPress={handleCopySecret} activeOpacity={0.8}>
                  <Text style={styles.secretText} numberOfLines={1}>
                    {setupData.secret}
                  </Text>
                  <Ionicons name="copy-outline" size={18} color="#38BDF8" />
                </TouchableOpacity>

                <Text style={styles.inputLabel}>ENTER 6-DIGIT CODE FROM APP</Text>
                <TextInput
                  style={[styles.plainInput, styles.otpInput]}
                  value={totpCode}
                  onChangeText={setTotpCode}
                  placeholder="000000"
                  placeholderTextColor="#475569"
                  keyboardType="number-pad"
                  maxLength={6}
                />

                <TouchableOpacity style={styles.primaryBtnWrap} onPress={handleVerifyAndEnable} disabled={loading}>
                  <LinearGradient colors={['#0EA5E9', '#0369A1']} style={styles.primaryBtn}>
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Verify & Generate Backup Codes</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}

            {step === 3 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>2FA Enabled! Save Backup Codes</Text>
                <Text style={styles.cardDesc}>
                  Each code below works ONCE if you ever lose access to your Authenticator app. Store them offline securely.
                </Text>

                <View style={styles.codesGrid}>
                  {backupCodes.map((c) => (
                    <View key={c} style={styles.codeChip}>
                      <Text style={styles.codeChipText}>{c}</Text>
                    </View>
                  ))}
                </View>

                <View style={[styles.rowGap, { marginTop: 12, marginBottom: 16 }]}>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleCopyBackupCodes(backupCodes)}
                  >
                    <Ionicons name="copy-outline" size={16} color="#38BDF8" />
                    <Text style={styles.secondaryBtnText}>Copy All</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleShareBackupCodes(backupCodes)}
                  >
                    <Ionicons name="share-outline" size={16} color="#38BDF8" />
                    <Text style={styles.secondaryBtnText}>Export Codes</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.primaryBtnWrap} onPress={() => router.back()}>
                  <LinearGradient colors={['#16A34A', '#15803D']} style={styles.primaryBtn}>
                    <Text style={styles.primaryBtnText}>Finish & Return to Profile</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </ScrollView>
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
  stepper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 18,
    paddingHorizontal: 12,
  },
  stepItem: { alignItems: 'center', gap: 6 },
  stepDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#0F1C34',
    borderWidth: 1,
    borderColor: '#1E3A5F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: { backgroundColor: '#0284C7', borderColor: '#38BDF8' },
  stepDotText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  stepLabel: { color: '#64748B', fontSize: 11.5, fontWeight: '600' },
  card: {
    backgroundColor: '#0B162C',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#172A4A',
  },
  activeHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  activeShield: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeSub: { color: '#94A3B8', fontSize: 12.5, marginTop: 2 },
  cardTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginBottom: 6 },
  cardDesc: { color: '#94A3B8', fontSize: 13, lineHeight: 19, marginBottom: 18 },
  inputLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
  },
  plainInput: {
    backgroundColor: '#060D1A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 14,
  },
  otpInput: {
    textAlign: 'center',
    fontSize: 22,
    fontFamily: 'monospace',
    fontWeight: '800',
    letterSpacing: 8,
  },
  qrCenter: { alignItems: 'center', marginBottom: 18 },
  secretRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#060D1A',
    borderWidth: 1,
    borderColor: '#1E3A5F',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 16,
  },
  secretText: { color: '#38BDF8', fontFamily: 'monospace', fontSize: 13, fontWeight: '700', flex: 1 },
  primaryBtnWrap: { borderRadius: 12, overflow: 'hidden' },
  primaryBtn: { height: 50, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  codesBoxWrap: {
    backgroundColor: '#060D1A',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E3A5F',
    marginBottom: 16,
  },
  codesHeader: {
    color: '#38BDF8',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
  codesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  codeChip: {
    width: '48%',
    backgroundColor: '#091529',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  codeChipText: { color: '#E2E8F0', fontFamily: 'monospace', fontSize: 13.5, fontWeight: '700' },
  rowGap: { flexDirection: 'row', gap: 10, marginTop: 10 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 11,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  secondaryBtnText: { color: '#38BDF8', fontSize: 12.5, fontWeight: '700' },
  dangerOutlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 11,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.38)',
  },
  dangerOutlineText: { color: '#FCA5A5', fontSize: 12.5, fontWeight: '700' },
  manageForm: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#172A4A',
  },
  formBanner: { color: '#CBD5E1', fontSize: 12.5, marginBottom: 12 },
  confirmActionBtn: {
    backgroundColor: '#0284C7',
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmActionText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
