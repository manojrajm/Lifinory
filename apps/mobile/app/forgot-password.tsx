import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/services/api';

type RecoveryMode = 'EMAIL_OTP' | 'RECOVERY_KEY';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<RecoveryMode>('EMAIL_OTP');
  const [email, setEmail] = useState('manojemorite@gmail.com');
  const [otpCode, setOtpCode] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resetting, setResetting] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    if (!email.trim()) {
      Alert.alert('Email Required', 'Enter your Vault email address first.');
      return;
    }
    setSendingOtp(true);
    setStatusBanner('');
    try {
      const msg = await api.forgotPassword(email.trim());
      setOtpSent(true);
      setCooldown(60);
      setStatusBanner(msg);
    } catch (err: any) {
      Alert.alert('Unable to Send Code', err.message || 'SMTP request failed.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim() || !newPassword || !confirmPassword) {
      Alert.alert('Missing Fields', 'Fill in your email and new Master Password.');
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert('Weak Password', 'New Master Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    if (mode === 'EMAIL_OTP' && !/^\d{6}$/.test(otpCode.trim())) {
      Alert.alert('OTP Required', 'Enter the 6-digit recovery code sent to your email.');
      return;
    }
    if (mode === 'RECOVERY_KEY' && recoveryKey.trim().length < 16) {
      Alert.alert('Recovery Key Required', 'Enter your 24-character Sovereign Recovery Key.');
      return;
    }

    setResetting(true);
    try {
      const msg = await api.resetPassword({
        email: email.trim(),
        otpCode: mode === 'EMAIL_OTP' ? otpCode.trim() : undefined,
        recoveryKey: mode === 'RECOVERY_KEY' ? recoveryKey.trim() : undefined,
        newPassword,
      });
      Alert.alert('Password Reset Complete', msg, [
        { text: 'Back to Login', onPress: () => router.replace('/login') },
      ]);
    } catch (err: any) {
      Alert.alert('Reset Failed', err.message || 'Could not verify recovery credentials.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 22) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Account Recovery</Text>
        <View style={{ width: 38 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 36 }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Method Tabs */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabPill, mode === 'EMAIL_OTP' && styles.tabPillActive]}
              onPress={() => setMode('EMAIL_OTP')}
            >
              <Ionicons
                name="mail-outline"
                size={15}
                color={mode === 'EMAIL_OTP' ? '#FFFFFF' : '#94A3B8'}
              />
              <Text style={[styles.tabText, mode === 'EMAIL_OTP' && styles.tabTextActive]}>
                Email OTP (SMTP)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabPill, mode === 'RECOVERY_KEY' && styles.tabPillActive]}
              onPress={() => setMode('RECOVERY_KEY')}
            >
              <Ionicons
                name="key-outline"
                size={15}
                color={mode === 'RECOVERY_KEY' ? '#FFFFFF' : '#94A3B8'}
              />
              <Text style={[styles.tabText, mode === 'RECOVERY_KEY' && styles.tabTextActive]}>
                24-Char Recovery Key
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {mode === 'EMAIL_OTP' ? 'Reset via Email OTP' : 'Reset via Sovereign Recovery Key'}
            </Text>
            <Text style={styles.cardDesc}>
              {mode === 'EMAIL_OTP'
                ? 'We will email a 6-digit one-time verification code via SMTP valid for 10 minutes.'
                : 'Enter the 24-character Recovery Key you generated inside Profile → Recovery Kit.'}
            </Text>

            {statusBanner ? (
              <View style={styles.infoBanner}>
                <Ionicons name="checkmark-circle" size={16} color="#4ADE80" />
                <Text style={styles.infoBannerText}>{statusBanner}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>VAULT EMAIL ADDRESS</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="name@example.com"
              placeholderTextColor="#64748B"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            {mode === 'EMAIL_OTP' ? (
              <>
                <TouchableOpacity
                  style={[styles.sendOtpBtn, (sendingOtp || cooldown > 0) && { opacity: 0.6 }]}
                  onPress={handleSendOtp}
                  disabled={sendingOtp || cooldown > 0}
                >
                  {sendingOtp ? (
                    <ActivityIndicator color="#38BDF8" size="small" />
                  ) : (
                    <>
                      <Ionicons name="paper-plane-outline" size={16} color="#38BDF8" />
                      <Text style={styles.sendOtpText}>
                        {cooldown > 0
                          ? `Resend OTP in ${cooldown}s`
                          : otpSent
                          ? 'Resend 6-Digit OTP'
                          : 'Send 6-Digit OTP via Email'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <Text style={styles.label}>6-DIGIT EMAIL OTP CODE</Text>
                <TextInput
                  style={[styles.input, styles.otpInput]}
                  value={otpCode}
                  onChangeText={setOtpCode}
                  placeholder="000000"
                  placeholderTextColor="#475569"
                  keyboardType="number-pad"
                  maxLength={6}
                />
              </>
            ) : (
              <>
                <Text style={styles.label}>24-CHARACTER RECOVERY KEY</Text>
                <TextInput
                  style={[styles.input, { fontFamily: 'monospace' }]}
                  value={recoveryKey}
                  onChangeText={setRecoveryKey}
                  placeholder="LFNY-XXXX-XXXX-XXXX-XXXX-XXXX"
                  placeholderTextColor="#475569"
                  autoCapitalize="characters"
                />
              </>
            )}

            <Text style={styles.label}>NEW MASTER PASSWORD</Text>
            <View style={styles.pwRow}>
              <TextInput
                style={styles.pwInput}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="At least 8 characters"
                placeholderTextColor="#64748B"
                secureTextEntry={!showPw}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowPw((p) => !p)}>
                <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={18} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>CONFIRM NEW MASTER PASSWORD</Text>
            <TextInput
              style={styles.input}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter new password"
              placeholderTextColor="#64748B"
              secureTextEntry={!showPw}
              autoCapitalize="none"
            />

            <TouchableOpacity style={styles.primaryBtnWrap} onPress={handleResetPassword} disabled={resetting}>
              <LinearGradient colors={['#0EA5E9', '#0369A1']} style={styles.primaryBtn}>
                {resetting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Reset Master Password</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: { backgroundColor: '#0284C7' },
  tabText: { color: '#94A3B8', fontSize: 12.5, fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  card: {
    backgroundColor: '#0B162C',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#172A4A',
  },
  cardTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginBottom: 6 },
  cardDesc: { color: '#94A3B8', fontSize: 13, lineHeight: 19, marginBottom: 16 },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  infoBannerText: { color: '#86EFAC', fontSize: 12.5, flex: 1 },
  label: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 7,
  },
  input: {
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
  sendOtpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 11,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    marginBottom: 16,
  },
  sendOtpText: { color: '#38BDF8', fontSize: 13, fontWeight: '700' },
  pwRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#060D1A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  pwInput: { flex: 1, color: '#FFFFFF', fontSize: 14 },
  primaryBtnWrap: { borderRadius: 12, overflow: 'hidden', marginTop: 4 },
  primaryBtn: { height: 50, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
});
