import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { api, LoginResponse, RegisterPayload, UserProfile } from '../services/api';
import { biometricService, BiometricCapability } from '../services/biometricService';
import { syncLocalReminderNotifications } from '../services/notificationService';

export interface LoginOutcome {
  mfaRequired: boolean;
  challengeToken?: string;
  email?: string;
}

interface AuthContextType {
  token: string | null;
  user: UserProfile | null;
  isLoading: boolean;
  biometricCapability: BiometricCapability;
  isBiometricsEnabled: boolean;
  requireDocPassword: boolean;
  docLockTimeoutSeconds: number;
  urgentReminderCount: number;
  login: (email: string, password: string) => Promise<LoginOutcome>;
  registerAndLogin: (payload: RegisterPayload) => Promise<void>;
  completeTwoFactorLogin: (challengeToken: string, code: string, email: string) => Promise<void>;
  loginWithBiometrics: () => Promise<boolean>;
  setBiometricsPreference: (enabled: boolean) => Promise<boolean>;
  setRequireDocPasswordPreference: (enabled: boolean) => Promise<void>;
  setDocLockTimeoutPreference: (seconds: number) => Promise<void>;
  setUrgentReminderCount: (count: number) => void;
  refreshReminderBadge: () => Promise<void>;
  updateUserProfileState: (profile: UserProfile) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const defaultBiometricCapability: BiometricCapability = {
  hasHardware: false,
  isEnrolled: false,
  biometricType: 'None',
};

const AuthContext = createContext<AuthContextType>({
  token: null,
  user: null,
  isLoading: true,
  biometricCapability: defaultBiometricCapability,
  isBiometricsEnabled: false,
  requireDocPassword: true,
  docLockTimeoutSeconds: 300,
  urgentReminderCount: 0,
  login: async () => ({ mfaRequired: false }),
  registerAndLogin: async () => {},
  completeTwoFactorLogin: async () => {},
  loginWithBiometrics: async () => false,
  setBiometricsPreference: async () => false,
  setRequireDocPasswordPreference: async () => {},
  setDocLockTimeoutPreference: async () => {},
  setUrgentReminderCount: () => {},
  refreshReminderBadge: async () => {},
  updateUserProfileState: () => {},
  logout: async () => {},
  refreshProfile: async () => {},
});

const TOKEN_KEY = 'lifnory_auth_token';
const DOC_PASSWORD_KEY = 'lifnory_require_doc_password';
const DOC_LOCK_TIMEOUT_KEY = 'lifnory_doc_lock_seconds';

const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try { return localStorage.getItem(key); } catch { return null; }
    }
    return SecureStore.getItemAsync(key);
  },
  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      try { localStorage.setItem(key, value); } catch {}
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  async deleteItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      try { localStorage.removeItem(key); } catch {}
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [biometricCapability, setBiometricCapability] = useState<BiometricCapability>(defaultBiometricCapability);
  const [isBiometricsEnabled, setIsBiometricsEnabled] = useState<boolean>(false);
  const [requireDocPassword, setRequireDocPassword] = useState<boolean>(true);
  const [docLockTimeoutSeconds, setDocLockTimeoutSeconds] = useState<number>(300);
  const [urgentReminderCount, setUrgentReminderCount] = useState<number>(0);

  useEffect(() => {
    initAuthAndBiometrics();
  }, []);

  const initAuthAndBiometrics = async () => {
    try {
      const capabilities = await biometricService.checkCapabilities();
      setBiometricCapability(capabilities);

      const biometricsEnabled = await biometricService.isBiometricsEnabled();
      setIsBiometricsEnabled(biometricsEnabled);

      const docLockPref = await secureStorage.getItem(DOC_PASSWORD_KEY);
      setRequireDocPassword(docLockPref !== 'false');

      const timeoutPref = await secureStorage.getItem(DOC_LOCK_TIMEOUT_KEY);
      if (timeoutPref) {
        const parsed = parseInt(timeoutPref, 10);
        if (!Number.isNaN(parsed) && parsed >= 0) {
          setDocLockTimeoutSeconds(parsed);
        }
      }

      const storedToken = await secureStorage.getItem(TOKEN_KEY);
      if (storedToken) {
        setToken(storedToken);
        try {
          const profile = await api.getCurrentUser(storedToken);
          setUser(profile);
          api.getReminderFeed(storedToken)
            .then((feed) => {
              setUrgentReminderCount(feed.urgentBadgeCount);
              syncLocalReminderNotifications(feed.items);
            })
            .catch(() => {});
        } catch {
          await secureStorage.deleteItem(TOKEN_KEY);
          setToken(null);
          setUser(null);
        }
      }
    } catch {
      await secureStorage.deleteItem(TOKEN_KEY);
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const finalizeAuthenticatedSession = async (authRes: LoginResponse, email: string) => {
    if (!authRes.accessToken) {
      throw new Error('Authentication did not return an access token.');
    }
    await secureStorage.setItem(TOKEN_KEY, authRes.accessToken);
    setToken(authRes.accessToken);
    await biometricService.saveLastUserEmail(email.trim());

    if (isBiometricsEnabled) {
      await biometricService.setBiometricsEnabled(true, authRes.accessToken);
    }

    const profile = await api.getCurrentUser(authRes.accessToken);
    setUser(profile);
    api.getReminderFeed(authRes.accessToken)
      .then((feed) => {
        setUrgentReminderCount(feed.urgentBadgeCount);
        syncLocalReminderNotifications(feed.items);
      })
      .catch(() => {});
  };

  const login = async (email: string, password: string): Promise<LoginOutcome> => {
    setIsLoading(true);
    try {
      const authRes = await api.login(email.trim(), password);
      if (authRes.mfaRequired && authRes.challengeToken) {
        return {
          mfaRequired: true,
          challengeToken: authRes.challengeToken,
          email: authRes.email || email.trim(),
        };
      }
      await finalizeAuthenticatedSession(authRes, email);
      return { mfaRequired: false };
    } finally {
      setIsLoading(false);
    }
  };

  const registerAndLogin = async (payload: RegisterPayload): Promise<void> => {
    setIsLoading(true);
    try {
      await api.register({
        fullName: payload.fullName.trim(),
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        phone: payload.phone?.trim() ? payload.phone.trim() : undefined,
      });
      const authRes = await api.login(payload.email.trim().toLowerCase(), payload.password);
      await finalizeAuthenticatedSession(authRes, payload.email);
    } finally {
      setIsLoading(false);
    }
  };

  const completeTwoFactorLogin = async (
    challengeToken: string,
    code: string,
    email: string
  ): Promise<void> => {
    setIsLoading(true);
    try {
      const authRes = await api.verifyTwoFactorLogin(challengeToken, code);
      await finalizeAuthenticatedSession(authRes, email);
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithBiometrics = async (): Promise<boolean> => {
    try {
      const authenticated = await biometricService.authenticate('Unlock Lifnory Sovereign Vault');
      if (!authenticated) return false;

      const storedToken =
        (await biometricService.getBiometricToken()) || (await secureStorage.getItem(TOKEN_KEY));
      if (!storedToken) return false;

      setIsLoading(true);
      try {
        const profile = await api.getCurrentUser(storedToken);
        setToken(storedToken);
        setUser(profile);
        return true;
      } catch {
        return false;
      } finally {
        setIsLoading(false);
      }
    } catch {
      return false;
    }
  };

  const setBiometricsPreference = async (enabled: boolean): Promise<boolean> => {
    if (enabled) {
      const confirmed = await biometricService.authenticate(
        'Verify identity to enable biometric unlock'
      );
      if (!confirmed) return false;

      await biometricService.setBiometricsEnabled(true, token || undefined);
      setIsBiometricsEnabled(true);
      return true;
    } else {
      await biometricService.setBiometricsEnabled(false);
      setIsBiometricsEnabled(false);
      return true;
    }
  };

  const setRequireDocPasswordPreference = async (enabled: boolean) => {
    await secureStorage.setItem(DOC_PASSWORD_KEY, enabled ? 'true' : 'false');
    setRequireDocPassword(enabled);
  };

  const setDocLockTimeoutPreference = async (seconds: number) => {
    await secureStorage.setItem(DOC_LOCK_TIMEOUT_KEY, String(seconds));
    setDocLockTimeoutSeconds(seconds);
  };

  const updateUserProfileState = (profile: UserProfile) => {
    setUser(profile);
  };

  const logout = async () => {
    await secureStorage.deleteItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setUrgentReminderCount(0);
  };

  const refreshProfile = async () => {
    if (!token) return;
    try {
      const profile = await api.getCurrentUser(token);
      setUser(profile);
    } catch {}
  };

  const refreshReminderBadge = async () => {
    if (!token) return;
    try {
      const feed = await api.getReminderFeed(token);
      setUrgentReminderCount(feed.urgentBadgeCount);
      await syncLocalReminderNotifications(feed.items);
    } catch {}
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isLoading,
        biometricCapability,
        isBiometricsEnabled,
        requireDocPassword,
        docLockTimeoutSeconds,
        urgentReminderCount,
        login,
        registerAndLogin,
        completeTwoFactorLogin,
        loginWithBiometrics,
        setBiometricsPreference,
        setRequireDocPasswordPreference,
        setDocLockTimeoutPreference,
        setUrgentReminderCount,
        refreshReminderBadge,
        updateUserProfileState,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
