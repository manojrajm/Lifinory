import { Platform } from 'react-native';

// Auto-detect IP address: LAN IP for physical device, localhost for web/emulator
export const API_BASE_URL = Platform.select({
  web: 'http://localhost:8085/api/v1',
  android: 'http://192.168.0.111:8085/api/v1',
  ios: 'http://192.168.0.111:8085/api/v1',
  default: 'http://192.168.0.111:8085/api/v1',
});

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phoneE164?: string;
  status: string;
  mfaEnabled: boolean;
  vaultId: string;
  createdAt: string;
}

export interface VaultCategory {
  id: string;
  name: string;
  slug: string;
  iconKey: string;
  isSystem: boolean;
}

export interface VaultDocument {
  id: string;
  categoryId?: string;
  displayName: string;
  documentType: string;
  expiryDate?: string;
  sizeBytes: number;
  status: string;
  createdAt: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  userId: string;
  vaultId: string;
  expiresIn: number;
}

export const api = {
  async login(email: string, password: string): Promise<LoginResponse> {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Invalid email or password.');
    }

    return res.json();
  },

  async getCurrentUser(token: string): Promise<UserProfile> {
    const res = await fetch(`${API_BASE_URL}/users/me`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error('Failed to retrieve user profile');
    }

    return res.json();
  },

  async getCategories(token: string): Promise<VaultCategory[]> {
    const res = await fetch(`${API_BASE_URL}/vault/categories`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) return [];
    return res.json();
  },

  async getDocuments(token: string): Promise<VaultDocument[]> {
    const res = await fetch(`${API_BASE_URL}/documents`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) return [];
    return res.json();
  },
};
