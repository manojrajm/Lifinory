import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { biometricService } from '../src/services/biometricService';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

export default function LoginScreen() {
  const router = useRouter();
  const {
    login,
    loginWithBiometrics,
    isBiometricsEnabled,
    biometricCapability,
    setBiometricsPreference,
  } = useAuth();

  const [email, setEmail] = useState('manojemorite@gmail.com');
  const [password, setPassword] = useState('ManojRaj@1');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Load last user email if available
  useEffect(() => {
    biometricService.getLastUserEmail().then((savedEmail) => {
      if (savedEmail) {
        setEmail(savedEmail);
      }
    });
  }, []);

  const handleBiometricUnlock = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const ok = await loginWithBiometrics();
      if (ok) {
        router.replace('/(tabs)/vault');
      } else {
        setErrorMessage('Biometric verification cancelled or unavailable. Please use password.');
      }
    } catch {
      setErrorMessage('Biometric verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      await login(email.trim(), password);

      // If device supports biometrics and user hasn't enabled yet, offer fast unlock opt-in
      if (
        biometricCapability.hasHardware &&
        biometricCapability.isEnrolled &&
        !isBiometricsEnabled
      ) {
        Alert.alert(
          `Enable ${biometricCapability.biometricType} Unlock?`,
          `Would you like to use ${biometricCapability.biometricType} for instant, sovereign access next time?`,
          [
            {
              text: 'Not Now',
              style: 'cancel',
              onPress: () => router.replace('/(tabs)/vault'),
            },
            {
              text: 'Enable',
              onPress: async () => {
                await setBiometricsPreference(true);
                router.replace('/(tabs)/vault');
              },
            },
          ]
        );
      } else {
        router.replace('/(tabs)/vault');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Header Logo */}
        <View style={styles.header}>
          <Image
            source={require('../assets/Logo.png')}
            style={styles.brandLogo}
            resizeMode="contain"
          />
          <Text style={styles.title}>Unlock Your Vault</Text>
          <Text style={styles.subtitle}>Enter your sovereign credentials</Text>
        </View>

        {/* Error Alert */}
        {errorMessage ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color="#EF4444" />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {/* Form Inputs */}
        <View style={styles.form}>
          {/* Email Input */}
          <Text style={styles.label}>EMAIL ADDRESS</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={20} color="#64748B" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="name@example.com"
              placeholderTextColor="#475569"
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          {/* Password Input */}
          <Text style={styles.label}>MASTER PASSWORD</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={20} color="#64748B" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••••••"
              placeholderTextColor="#475569"
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeButton}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#64748B"
              />
            </TouchableOpacity>
          </View>

          {/* Demo Helper Tag */}
          <View style={styles.demoCard}>
            <Ionicons name="information-circle-outline" size={16} color="#38BDF8" />
            <Text style={styles.demoText}>
              Pre-filled with registered account: <Text style={styles.demoEmail}>manojemorite@gmail.com</Text>
            </Text>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>ACCESS VAULT</Text>
            )}
          </TouchableOpacity>

          {/* Quick Biometric Unlock (Realistic iOS Face ID / Fingerprint) */}
          {biometricCapability.hasHardware &&
            biometricCapability.isEnrolled &&
            isBiometricsEnabled && (
              <View style={styles.biometricSection}>
                <View style={styles.biometricDividerRow}>
                  <View style={styles.biometricDividerLine} />
                  <Text style={styles.biometricDividerLabel}>OR QUICK UNLOCK</Text>
                  <View style={styles.biometricDividerLine} />
                </View>

                <TouchableOpacity
                  style={styles.biometricCard}
                  onPress={handleBiometricUnlock}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  <View style={styles.biometricIconBadge}>
                    <MaterialCommunityIcons
                      name={
                        biometricCapability.biometricType === 'Face ID'
                          ? 'face-recognition'
                          : 'fingerprint'
                      }
                      size={28}
                      color="#38BDF8"
                    />
                  </View>
                  <View style={styles.biometricTextCol}>
                    <Text style={styles.biometricCardTitle}>
                      {biometricCapability.biometricType === 'Face ID'
                        ? 'Unlock with Face ID'
                        : 'Unlock with Fingerprint'}
                    </Text>
                    <Text style={styles.biometricCardSub}>
                      {biometricCapability.biometricType === 'Face ID'
                        ? 'Glance at camera to unlock'
                        : 'Touch sensor for instant vault entry'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" />
                </TouchableOpacity>
              </View>
            )}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Protected by Spring Boot Security & AES-256 HMAC
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B14',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  brandLogo: {
    width: 220,
    height: 75,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 6,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: '#EF4444',
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
    gap: 8,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    flex: 1,
  },
  form: {
    gap: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 1,
    marginTop: 12,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
  },
  eyeButton: {
    padding: 6,
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    padding: 10,
    borderRadius: 8,
    marginTop: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
  },
  demoText: {
    color: '#94A3B8',
    fontSize: 11,
    flex: 1,
  },
  demoEmail: {
    color: '#38BDF8',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#0284C7',
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  biometricSection: {
    marginTop: 20,
  },
  biometricDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  biometricDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#1E293B',
  },
  biometricDividerLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  biometricCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 14,
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  biometricIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  biometricTextCol: {
    flex: 1,
  },
  biometricCardTitle: {
    color: '#F1F5F9',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  biometricCardSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  footer: {
    alignItems: 'center',
    marginTop: 40,
  },
  footerText: {
    color: '#475569',
    fontSize: 11,
    letterSpacing: 0.8,
  },
});
