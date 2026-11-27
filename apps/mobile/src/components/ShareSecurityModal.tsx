import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { api } from '../services/api';
import { BiometricCapability, biometricService } from '../services/biometricService';

interface ShareSecurityModalProps {
  visible: boolean;
  token: string | null;
  documentTitle: string;
  biometricCapability: BiometricCapability;
  onCancel: () => void;
  onVerified: () => void;
  badgeText?: string;
  headingText?: string;
  subheadingText?: string;
  actionButtonLabel?: string;
  actionIconName?: keyof typeof Ionicons.glyphMap;
}

/**
 * Step-up identity verification gate required before sensitive vault actions
 * (sharing documents, nominating trusted contacts, or approving emergency handover).
 * Supports Face ID / Fingerprint biometrics and Master Password verification.
 */
export function ShareSecurityModal({
  visible,
  token,
  documentTitle,
  biometricCapability,
  onCancel,
  onVerified,
  badgeText = 'SHARE SECURITY GUARD',
  headingText = 'Verify Identity to Share',
  subheadingText,
  actionButtonLabel = 'Authorize Share',
  actionIconName = 'share-social-outline',
}: ShareSecurityModalProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const autoPromptedRef = useRef(false);

  const canUseBiometrics =
    biometricCapability.hasHardware && biometricCapability.isEnrolled;

  const resetLocalState = () => {
    setPassword('');
    setShowPassword(false);
    setErrorMsg('');
    setVerifying(false);
  };

  const handleClose = () => {
    if (verifying) return;
    resetLocalState();
    onCancel();
  };

  const handleBiometricVerify = async () => {
    if (!canUseBiometrics || verifying) return;
    setErrorMsg('');
    setVerifying(true);
    try {
      const ok = await biometricService.authenticate(
        `Verify ${biometricCapability.biometricType} to share document`
      );
      if (ok) {
        resetLocalState();
        onVerified();
        return;
      }
      setErrorMsg('Biometric verification cancelled. Enter your master password to share.');
    } catch {
      setErrorMsg('Biometric authentication failed. Enter your master password.');
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (!visible) {
      autoPromptedRef.current = false;
      resetLocalState();
      return;
    }

    if (canUseBiometrics && !autoPromptedRef.current) {
      autoPromptedRef.current = true;
      const timer = setTimeout(() => {
        handleBiometricVerify();
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [visible, canUseBiometrics]);

  const handlePasswordVerify = async () => {
    if (!token) {
      setErrorMsg('Session expired. Please sign in again.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your master password.');
      return;
    }

    setVerifying(true);
    setErrorMsg('');
    try {
      const ok = await api.verifyPassword(token, password);
      if (ok) {
        resetLocalState();
        onVerified();
      } else {
        setErrorMsg('Incorrect master password.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Incorrect master password.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View
          entering={FadeIn.duration(180)}
          style={StyleSheet.absoluteFill}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={handleClose}
          />
        </Animated.View>

        <Animated.View
          entering={ZoomIn.duration(220).springify().damping(22)}
          style={styles.cardWrap}
        >
          <LinearGradient
            colors={['rgba(12, 29, 58, 0.98)', 'rgba(6, 15, 32, 0.99)']}
            style={styles.card}
          >
            {/* Glowing LiFNORY Emblem Header */}
            <View style={styles.logoWrap}>
              <View style={styles.logoHalo} />
              <Image
                source={require('../../assets/logooo.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>

            <View style={styles.guardBadge}>
              <Ionicons name="shield-checkmark" size={12} color="#38BDF8" />
              <Text style={styles.guardBadgeText}>{badgeText}</Text>
            </View>

            <Text style={styles.heading}>{headingText}</Text>
            <Text style={styles.subheading} numberOfLines={2}>
              {subheadingText || (
                <>
                  Confirm ownership before exporting{' '}
                  <Text style={styles.docHighlight}>"{documentTitle}"</Text> outside Lifnory.
                </>
              )}
            </Text>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color="#FCA5A5" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            {/* Primary Biometric Prompt Trigger */}
            {canUseBiometrics && (
              <TouchableOpacity
                style={styles.bioButton}
                onPress={handleBiometricVerify}
                disabled={verifying}
                activeOpacity={0.82}
              >
                <LinearGradient
                  colors={['rgba(56, 189, 248, 0.22)', 'rgba(37, 99, 235, 0.14)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.bioGradient}
                >
                  <MaterialCommunityIcons
                    name={
                      biometricCapability.biometricType === 'Face ID'
                        ? 'face-recognition'
                        : 'fingerprint'
                    }
                    size={22}
                    color="#38BDF8"
                  />
                  <Text style={styles.bioText}>
                    Verify with {biometricCapability.biometricType}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            )}

            {canUseBiometrics && (
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR MASTER PASSWORD</Text>
                <View style={styles.dividerLine} />
              </View>
            )}

            {/* Master Password Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>MASTER PASSWORD</Text>
              <View style={styles.inputBox}>
                <Ionicons name="key-outline" size={18} color="#94A3B8" />
                <TextInput
                  style={styles.textInput}
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Enter master password"
                  placeholderTextColor="#475569"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={handlePasswordVerify}
                  editable={!verifying}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  style={{ padding: 4 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color="#94A3B8"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Footer Action Buttons */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={handleClose}
                disabled={verifying}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmWrap, verifying && { opacity: 0.7 }]}
                onPress={handlePasswordVerify}
                disabled={verifying}
                activeOpacity={0.86}
              >
                <LinearGradient
                  colors={['#22B8FF', '#0284C7', '#0055D4']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.confirmGradient}
                >
                  {verifying ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name={actionIconName} size={17} color="#FFFFFF" />
                      <Text style={styles.confirmText}>{actionButtonLabel}</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cardWrap: {
    width: '100%',
    maxWidth: 400,
  },
  card: {
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    alignItems: 'center',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 16,
  },
  logoWrap: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  logoHalo: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.32)',
  },
  logoImage: {
    width: 52,
    height: 52,
  },
  guardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 10,
  },
  guardBadgeText: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  subheading: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 14,
  },
  docHighlight: {
    color: '#E2E8F0',
    fontWeight: '700',
  },
  errorBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(127, 29, 29, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.45)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '600',
  },
  bioButton: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.42)',
  },
  bioGradient: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  bioText: {
    color: '#E0F2FE',
    fontSize: 14,
    fontWeight: '700',
  },
  dividerRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
  },
  dividerText: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  inputGroup: {
    width: '100%',
    marginBottom: 16,
  },
  inputLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginBottom: 7,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(4, 10, 22, 0.88)',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    paddingHorizontal: 13,
    height: 48,
    gap: 10,
  },
  textInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 0.9,
    height: 48,
    borderRadius: 13,
    backgroundColor: 'rgba(15, 28, 52, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    color: '#CBD5E1',
    fontSize: 13.5,
    fontWeight: '700',
  },
  confirmWrap: {
    flex: 1.4,
    borderRadius: 13,
    overflow: 'hidden',
  },
  confirmGradient: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  confirmText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
