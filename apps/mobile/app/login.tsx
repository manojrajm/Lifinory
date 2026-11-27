import React, { useState, useEffect, useRef } from 'react';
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
  Animated,
  Easing,
  Pressable,
  Dimensions,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../src/context/AuthContext';
import { biometricService } from '../src/services/biometricService';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

interface BiometricButtonProps {
  biometricType: 'Face ID' | 'Fingerprint' | 'Biometrics' | 'None';
  onPress: () => void;
  loading: boolean;
}

/**
 * Realistic MNC-Standard Biometric Button with subtle native breathing halo
 * and tactile spring compression. Free of gimmicks, adhering to Google Material 3
 * and Apple Human Interface Guidelines.
 */
function AnimatedBiometricButton({
  biometricType,
  onPress,
  loading,
}: BiometricButtonProps) {
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [pulseAnim]);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.97,
      useNativeDriver: true,
      speed: 40,
      bounciness: 3,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 3,
    }).start();
  };

  const haloScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.15],
  });

  const haloOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.25, 0.7],
  });

  const iconOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1.0],
  });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={loading}
    >
      <Animated.View
        style={[
          styles.biometricCard,
          { transform: [{ scale: pressScale }] },
        ]}
      >
        <View style={styles.biometricIconWrapper}>
          <Animated.View
            style={[
              styles.biometricHalo,
              {
                transform: [{ scale: haloScale }],
                opacity: haloOpacity,
              },
            ]}
          />
          <View style={styles.biometricIconBadge}>
            <Animated.View style={{ opacity: iconOpacity }}>
              <MaterialCommunityIcons
                name={
                  biometricType === 'Face ID'
                    ? 'face-recognition'
                    : 'fingerprint'
                }
                size={28}
                color="#38BDF8"
              />
            </Animated.View>
          </View>
        </View>

        <View style={styles.biometricTextCol}>
          <Text style={styles.biometricCardTitle}>
            {biometricType === 'Face ID'
              ? 'Unlock with Face ID'
              : 'Unlock with Fingerprint'}
          </Text>
          <Text style={styles.biometricCardSub}>
            {biometricType === 'Face ID'
              ? 'Glance at camera to unlock'
              : 'Touch sensor for instant vault entry'}
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator size="small" color="#38BDF8" />
        ) : (
          <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
        )}
      </Animated.View>
    </Pressable>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    login,
    completeTwoFactorLogin,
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

  // 2FA Step-up Modal State
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [mfaChallengeEmail, setMfaChallengeEmail] = useState<string>('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaError, setMfaError] = useState('');
  const [mfaVerifying, setMfaVerifying] = useState(false);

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

  const proceedAfterLoginSuccess = () => {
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
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      const outcome = await login(email.trim(), password);
      if (outcome.mfaRequired && outcome.challengeToken) {
        setMfaChallengeToken(outcome.challengeToken);
        setMfaChallengeEmail(outcome.email || email.trim());
        setMfaCode('');
        setMfaError('');
        return;
      }

      proceedAfterLoginSuccess();
    } catch (err: any) {
      setErrorMessage(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfaLogin = async () => {
    if (!mfaChallengeToken || !mfaCode.trim()) {
      setMfaError('Enter the 6-digit authenticator code or 8-char backup code.');
      return;
    }
    setMfaVerifying(true);
    setMfaError('');
    try {
      await completeTwoFactorLogin(mfaChallengeToken, mfaCode.trim(), mfaChallengeEmail);
      setMfaChallengeToken(null);
      setMfaCode('');
      proceedAfterLoginSuccess();
    } catch (err: any) {
      setMfaError(err.message || 'Invalid 2FA verification code.');
    } finally {
      setMfaVerifying(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Base diagonal silky sky-to-midnight gradient matching reference layout */}
      <LinearGradient
        colors={['#EBF5FF', '#99CDFA', '#2972C4', '#0A2550', '#041024', '#020814']}
        locations={[0, 0.16, 0.30, 0.48, 0.74, 1.0]}
        start={{ x: 0.12, y: 0 }}
        end={{ x: 0.88, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Sweeping architectural light arcs (top-left sheen & bottom horizon curve) */}
      <View style={styles.topLeftSheenArc} pointerEvents="none" />
      <View style={styles.topRightSoftArc} pointerEvents="none" />
      <View style={styles.bottomHorizonArc} pointerEvents="none" />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 22, 52),
              paddingBottom: Math.max(insets.bottom + 24, 36),
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header Logo + Title + Shield Divider */}
          <View style={styles.header}>
            <Image
              source={require('../assets/Lifinory_Logo.png')}
              style={styles.brandLogo}
              resizeMode="contain"
            />
            <Text style={styles.title}>Unlock Your Vault</Text>
            <Text style={styles.subtitle}>Enter your sovereign credentials</Text>

            {/* Centered Shield-Lock Emblem Divider */}
            <View style={styles.shieldDividerRow}>
              <LinearGradient
                colors={['transparent', 'rgba(96, 165, 250, 0.45)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.shieldDividerLine}
              />
              <MaterialCommunityIcons
                name="shield-lock-outline"
                size={18}
                color="#60A5FA"
              />
              <LinearGradient
                colors={['rgba(96, 165, 250, 0.45)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.shieldDividerLine}
              />
            </View>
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
              <Ionicons name="mail-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            {/* Password Input */}
            <View style={styles.passwordLabelRow}>
              <Text style={styles.label}>MASTER PASSWORD</Text>
              <TouchableOpacity onPress={() => router.push('/forgot-password')} activeOpacity={0.75}>
                <Text style={styles.forgotLink}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••••••"
                placeholderTextColor="#64748B"
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="#94A3B8"
                />
              </TouchableOpacity>
            </View>

            {/* Vibrant Gradient Primary CTA Button */}
            <TouchableOpacity
              style={[styles.submitButtonWrapper, loading && styles.submitButtonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.86}
            >
              <LinearGradient
                colors={['#22B8FF', '#0088FF', '#0066E6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitGradient}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>ACCESS VAULT</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Create New Account CTA */}
            <TouchableOpacity
              style={styles.createAccountCard}
              onPress={() =>
                router.push({
                  pathname: '/register',
                  params: email.trim() && email.trim() !== 'manojemorite@gmail.com'
                    ? { email: email.trim() }
                    : {},
                })
              }
              activeOpacity={0.82}
            >
              <Ionicons name="person-add-outline" size={16} color="#38BDF8" />
              <Text style={styles.demoText}>
                New to LiFNORY?{' '}
                <Text style={styles.demoEmail}>Create New Account →</Text>
              </Text>
            </TouchableOpacity>

            {/* Realistic Micro-Animated Biometric Quick Unlock */}
            {biometricCapability.hasHardware &&
              biometricCapability.isEnrolled &&
              isBiometricsEnabled && (
                <View style={styles.biometricSection}>
                  <View style={styles.biometricDividerRow}>
                    <View style={styles.biometricDividerLine} />
                    <Text style={styles.biometricDividerLabel}>OR QUICK UNLOCK</Text>
                    <View style={styles.biometricDividerLine} />
                  </View>

                  <AnimatedBiometricButton
                    biometricType={biometricCapability.biometricType}
                    onPress={handleBiometricUnlock}
                    loading={loading}
                  />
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

      {/* Two-Factor Authentication Login Challenge Modal */}
      <Modal visible={Boolean(mfaChallengeToken)} transparent animationType="fade">
        <View style={styles.mfaBackdrop}>
          <View style={styles.mfaCard}>
            <View style={styles.mfaIconWrap}>
              <MaterialCommunityIcons name="shield-key-outline" size={28} color="#38BDF8" />
            </View>
            <Text style={styles.mfaTitle}>Two-Factor Security Check</Text>
            <Text style={styles.mfaSub}>
              Enter the 6-digit code from your Authenticator app (or an 8-char Backup Code) for{' '}
              {mfaChallengeEmail}.
            </Text>

            {mfaError ? (
              <View style={styles.mfaErrorBox}>
                <Ionicons name="alert-circle" size={15} color="#FCA5A5" />
                <Text style={styles.mfaErrorText}>{mfaError}</Text>
              </View>
            ) : null}

            <TextInput
              style={styles.mfaInput}
              value={mfaCode}
              onChangeText={setMfaCode}
              placeholder="000000 or XXXX-XXXX"
              placeholderTextColor="#475569"
              autoCapitalize="characters"
              autoFocus
            />

            <TouchableOpacity
              style={styles.mfaVerifyBtn}
              onPress={handleVerifyMfaLogin}
              disabled={mfaVerifying}
            >
              {mfaVerifying ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.mfaVerifyText}>Verify & Unlock Vault</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mfaCancelBtn}
              onPress={() => {
                setMfaChallengeToken(null);
                setMfaCode('');
              }}
            >
              <Text style={styles.mfaCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020814',
    overflow: 'hidden',
  },
  topLeftSheenArc: {
    position: 'absolute',
    width: width * 1.45,
    height: width * 1.45,
    borderRadius: width * 0.725,
    top: -width * 1.02,
    left: -width * 0.42,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  topRightSoftArc: {
    position: 'absolute',
    width: width * 1.6,
    height: width * 1.6,
    borderRadius: width * 0.8,
    top: -width * 0.92,
    right: -width * 0.52,
    backgroundColor: 'rgba(186, 230, 253, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(224, 242, 254, 0.22)',
  },
  bottomHorizonArc: {
    position: 'absolute',
    width: width * 1.85,
    height: width * 1.85,
    borderRadius: width * 0.925,
    bottom: -width * 1.62,
    left: -width * 0.22,
    backgroundColor: 'rgba(14, 165, 233, 0.10)',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.42)',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 22,
  },
  brandLogo: {
    width: 265,
    height: 88,
    marginBottom: 20,
  },
  title: {
    fontSize: 25,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(2, 10, 28, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  subtitle: {
    fontSize: 13.5,
    color: '#E2E8F0',
    marginTop: 6,
    textShadowColor: 'rgba(2, 10, 28, 0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  shieldDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    width: 160,
    gap: 10,
  },
  shieldDividerLine: {
    flex: 1,
    height: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(127, 29, 29, 0.72)',
    borderWidth: 1,
    borderColor: '#F87171',
    padding: 12,
    borderRadius: 12,
    marginBottom: 18,
    gap: 8,
  },
  errorText: {
    color: '#FECACA',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  form: {
    gap: 6,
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
    backgroundColor: 'rgba(6, 18, 40, 0.62)',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.28)',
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
  createAccountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6, 22, 50, 0.72)',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 13,
    marginTop: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(6, 22, 50, 0.65)',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginTop: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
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
  submitButtonWrapper: {
    borderRadius: 13,
    overflow: 'hidden',
    marginTop: 22,
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 8,
  },
  submitGradient: {
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  biometricSection: {
    marginTop: 22,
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
    backgroundColor: 'rgba(148, 163, 184, 0.22)',
  },
  biometricDividerLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  biometricCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(6, 20, 46, 0.68)',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.55)',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 14,
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
  },
  biometricIconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 48,
  },
  biometricHalo: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
  },
  biometricIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.45)',
  },
  biometricTextCol: {
    flex: 1,
  },
  biometricCardTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  biometricCardSub: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 2,
  },
  footer: {
    alignItems: 'center',
    marginTop: 32,
  },
  footerText: {
    color: '#64748B',
    fontSize: 11,
    letterSpacing: 0.6,
  },
  passwordLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  forgotLink: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  mfaBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.88)',
    justifyContent: 'center',
    padding: 20,
  },
  mfaCard: {
    backgroundColor: '#0B162C',
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: '#1E3A5F',
    alignItems: 'center',
  },
  mfaIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  mfaTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginBottom: 6 },
  mfaSub: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  mfaErrorBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  mfaErrorText: { color: '#FCA5A5', fontSize: 12, flex: 1 },
  mfaInput: {
    width: '100%',
    height: 52,
    backgroundColor: '#060D1A',
    borderWidth: 1,
    borderColor: '#1E3A5F',
    borderRadius: 12,
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: 18,
    fontFamily: 'monospace',
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 14,
  },
  mfaVerifyBtn: {
    width: '100%',
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  mfaVerifyText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  mfaCancelBtn: { paddingVertical: 8 },
  mfaCancelText: { color: '#94A3B8', fontSize: 13, fontWeight: '600' },
});
