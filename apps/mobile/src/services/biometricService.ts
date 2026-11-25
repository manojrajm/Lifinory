import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const BIOMETRIC_ENABLED_KEY = 'lifnory_biometrics_enabled';
const BIOMETRIC_TOKEN_KEY = 'lifnory_biometric_token';
const LAST_USER_EMAIL_KEY = 'lifnory_last_user_email';

export interface BiometricCapability {
  hasHardware: boolean;
  isEnrolled: boolean;
  biometricType: 'Fingerprint' | 'Face ID' | 'Biometrics' | 'None';
}

export const biometricService = {
  /**
   * Check if device hardware supports biometrics and if fingerprints/face are enrolled
   */
  async checkCapabilities(): Promise<BiometricCapability> {
    if (Platform.OS === 'web') {
      return {
        hasHardware: false,
        isEnrolled: false,
        biometricType: 'None',
      };
    }

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const supportedTypes = await LocalAuthentication.supportedAuthenticationTypesAsync();

      let biometricType: 'Fingerprint' | 'Face ID' | 'Biometrics' | 'None' = 'None';
      if (hasHardware && isEnrolled) {
        if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
          biometricType = 'Face ID';
        } else if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
          biometricType = 'Fingerprint';
        } else {
          biometricType = 'Biometrics';
        }
      }

      return {
        hasHardware,
        isEnrolled,
        biometricType,
      };
    } catch (e) {
      console.warn('Biometric capability check failed:', e);
      return {
        hasHardware: false,
        isEnrolled: false,
        biometricType: 'None',
      };
    }
  },

  /**
   * Prompts the native Android/iOS biometric dialog
   */
  async authenticate(promptMessage: string = 'Unlock Lifnory Vault'): Promise<boolean> {
    if (Platform.OS === 'web') return false;

    try {
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Use Password',
        disableDeviceFallback: false,
      });

      return res.success;
    } catch (e) {
      console.warn('Biometric authentication error:', e);
      return false;
    }
  },

  /**
   * Checks if user has enabled biometric unlock in settings
   */
  async isBiometricsEnabled(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    try {
      const val = await SecureStore.getItemAsync(BIOMETRIC_ENABLED_KEY);
      return val === 'true';
    } catch {
      return false;
    }
  },

  /**
   * Sets the user's biometric unlock preference
   */
  async setBiometricsEnabled(enabled: boolean, token?: string): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      if (enabled) {
        await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, 'true');
        if (token) {
          await SecureStore.setItemAsync(BIOMETRIC_TOKEN_KEY, token);
        }
      } else {
        await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, 'false');
        await SecureStore.deleteItemAsync(BIOMETRIC_TOKEN_KEY);
      }
    } catch (e) {
      console.warn('Failed to save biometric preference:', e);
    }
  },

  /**
   * Retrieves the hardware-secured token if biometric unlock is enabled
   */
  async getBiometricToken(): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    try {
      const isEnabled = await this.isBiometricsEnabled();
      if (!isEnabled) return null;
      return await SecureStore.getItemAsync(BIOMETRIC_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  /**
   * Saves the last authenticated user's email for pre-filling login
   */
  async saveLastUserEmail(email: string): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await SecureStore.setItemAsync(LAST_USER_EMAIL_KEY, email);
    } catch {}
  },

  /**
   * Gets the last authenticated user's email
   */
  async getLastUserEmail(): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    try {
      return await SecureStore.getItemAsync(LAST_USER_EMAIL_KEY);
    } catch {
      return null;
    }
  },
};
