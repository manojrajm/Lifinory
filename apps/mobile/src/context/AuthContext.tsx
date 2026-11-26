import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { api, UserProfile } from '../services/api';
import { biometricService, BiometricCapability } from '../services/biometricService';

interface AuthContextType {
  token: string | null;
  user: UserProfile | null;
  isLoading: boolean;
  biometricCapability: BiometricCapability;
  isBiometricsEnabled: boolean;
  requireDocPassword: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithBiometrics: () => Promise<boolean>;
  setBiometricsPreference: (enabled: boolean) => Promise<boolean>;
  setRequireDocPasswordPreference: (enabled: boolean) => Promise<void>;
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
  login: async () => {},
  loginWithBiometrics: async () => false,
  setBiometricsPreference: async () => false,
  setRequireDocPasswordPreference: async () => {},
  logout: async () => {},
  refreshProfile: async () => {},
});

const TOKEN_KEY = 'lifnory_auth_token';
const DOC_PASSWORD_KEY = 'lifnory_require_doc_password';

// Safe secure storage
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

  useEffect(() => {
    initAuthAndBiometrics();
  }, []);

  const initAuthAndBiometrics = async () => {
    try {
      // 1. Check Biometric capabilities & document lock preference
      const capabilities = await biometricService.checkCapabilities();
      setBiometricCapability(capabilities);

      const biometricsEnabled = await biometricService.isBiometricsEnabled();
      setIsBiometricsEnabled(biometricsEnabled);

      const docLockPref = await secureStorage.getItem(DOC_PASSWORD_KEY);
      if (docLockPref === 'false') {
        setRequireDocPassword(false);
      } else {
        setRequireDocPassword(true);
      }

      // 2. Load stored session
      const storedToken = await secureStorage.getItem(TOKEN_KEY);
      if (storedToken) {
        setToken(storedToken);
        try {
          const profile = await api.getCurrentUser(storedToken);
          setUser(profile);
        } catch {
          // Token expired or invalid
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

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const authRes = await api.login(email.trim(), password);
      await secureStorage.setItem(TOKEN_KEY, authRes.accessToken);
      setToken(authRes.accessToken);

      await biometricService.saveLastUserEmail(email.trim());

      // If user had previously enabled biometrics, re-sync the fresh token
      if (isBiometricsEnabled) {
        await biometricService.setBiometricsEnabled(true, authRes.accessToken);
      }

      const profile = await api.getCurrentUser(authRes.accessToken);
      setUser(profile);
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
        // Expired token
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
      // Prompt user to verify biometric ownership before enabling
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

  const logout = async () => {
    await secureStorage.deleteItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  const refreshProfile = async () => {
    if (!token) return;
    try {
      const profile = await api.getCurrentUser(token);
      setUser(profile);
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
        login,
        loginWithBiometrics,
        setBiometricsPreference,
        setRequireDocPasswordPreference,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
