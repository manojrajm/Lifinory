import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../src/context/AuthContext';

export default function RegisterScreen() {
  const router = useRouter();
  const { email: prefilledEmail } = useLocalSearchParams<{ email?: string }>();
  const insets = useSafeAreaInsets();
  const { registerAndLogin } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(prefilledEmail || '');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleCreateAccount = async () => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2) {
      setErrorMessage('Full name must be at least 2 characters.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (cleanPhone && !/^\+?[1-9]\d{1,14}$/.test(cleanPhone)) {
      setErrorMessage('Phone number must be in E.164 format (e.g., +919876543210).');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Master password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Master password and confirmation do not match.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    try {
      await registerAndLogin({
        fullName: cleanName,
        email: cleanEmail,
        password,
        phone: cleanPhone || undefined,
      });
      router.replace('/(tabs)/vault');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not create vault account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <LinearGradient
        colors={['#EBF5FF', '#99CDFA', '#2972C4', '#0A2550', '#041024', '#020814']}
        locations={[0, 0.14, 0.28, 0.46, 0.72, 1.0]}
        start={{ x: 0.12, y: 0 }}
        end={{ x: 0.88, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 12, 42),
              paddingBottom: Math.max(insets.bottom + 28, 36),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back Row */}
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
            activeOpacity={0.78}
          >
            <Ionicons name="arrow-back" size={20} color="#0F172A" />
          </TouchableOpacity>

          {/* Header */}
          <View style={styles.header}>
            <Image
              source={require('../assets/Lifinory_Logo.png')}
              style={styles.brandLogo}
              resizeMode="contain"
            />
            <Text style={styles.title}>Create Sovereign Vault</Text>
            <Text style={styles.subtitle}>
              Set up your encrypted vault & accept Trusted Circle nominations
            </Text>

            <View style={styles.shieldDividerRow}>
              <LinearGradient
                colors={['transparent', 'rgba(96, 165, 250, 0.45)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.shieldDividerLine}
              />
              <MaterialCommunityIcons
                name="shield-plus-outline"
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

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color="#EF4444" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <Text style={styles.label}>FULL NAME *</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="person-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="e.g., AravindRaj M"
                placeholderTextColor="#64748B"
                editable={!loading}
              />
            </View>

            <Text style={styles.label}>EMAIL ADDRESS *</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="mail-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="aravind040806@gmail.com"
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!loading}
              />
            </View>

            <Text style={styles.label}>PHONE NUMBER (OPTIONAL)</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="call-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="+919876543210"
                placeholderTextColor="#64748B"
                keyboardType="phone-pad"
                editable={!loading}
              />
            </View>

            <Text style={styles.label}>MASTER PASSWORD (MIN 8 CHARS) *</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Create strong master password"
                placeholderTextColor="#64748B"
                secureTextEntry={!showPassword}
                editable={!loading}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="#94A3B8"
                />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>CONFIRM MASTER PASSWORD *</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="checkmark-done-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter master password"
                placeholderTextColor="#64748B"
                secureTextEntry={!showConfirm}
                editable={!loading}
              />
              <TouchableOpacity
                onPress={() => setShowConfirm((prev) => !prev)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="#94A3B8"
                />
              </TouchableOpacity>
            </View>

            <View style={styles.infoNote}>
              <Ionicons name="shield-checkmark-outline" size={16} color="#38BDF8" />
              <Text style={styles.infoNoteText}>
                Auto-provisions your Personal Vault, 8 Categories, and links Trusted Circle invitations sent to this email.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.submitButtonWrapper, loading && { opacity: 0.65 }]}
              onPress={handleCreateAccount}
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
                  <Text style={styles.submitButtonText}>CREATE VAULT & SIGN IN</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.switchAuthRow}
              onPress={() => router.back()}
              activeOpacity={0.78}
            >
              <Text style={styles.switchAuthText}>
                Already have a vault? <Text style={styles.switchAuthLink}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020814',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  header: {
    alignItems: 'center',
    marginBottom: 18,
  },
  brandLogo: {
    width: 165,
    height: 70,
    marginBottom: 4,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: '#CBD5E1',
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  shieldDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '65%',
    marginTop: 12,
    gap: 10,
  },
  shieldDividerLine: {
    flex: 1,
    height: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(127, 29, 29, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.55)',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
    gap: 8,
  },
  errorText: {
    color: '#FECACA',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  form: {
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 1,
    marginTop: 11,
    marginBottom: 5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(6, 18, 40, 0.72)',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.3)',
    paddingHorizontal: 14,
    height: 50,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14.5,
  },
  eyeButton: {
    padding: 6,
  },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(6, 22, 50, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    marginTop: 14,
  },
  infoNoteText: {
    flex: 1,
    color: '#94A3B8',
    fontSize: 11.5,
    lineHeight: 16,
  },
  submitButtonWrapper: {
    borderRadius: 13,
    overflow: 'hidden',
    marginTop: 18,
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
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  switchAuthRow: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  switchAuthText: {
    color: '#94A3B8',
    fontSize: 13.5,
  },
  switchAuthLink: {
    color: '#38BDF8',
    fontWeight: '700',
  },
});
