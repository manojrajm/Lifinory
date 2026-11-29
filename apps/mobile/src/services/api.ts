import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { File, UploadType } from 'expo-file-system';

/**
 * Dynamically resolves the backend API base URL.
 * Uses the active Metro host IP from Expo Constants so DHCP IP changes
 * on the local Wi-Fi network never break physical-device connectivity.
 */
function resolveApiBaseUrl(): string {
  const configuredEnvUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configuredEnvUrl) {
    return configuredEnvUrl.replace(/\/+$/, '');
  }

  if (Platform.OS === 'web') {
    return 'http://localhost:8085/api/v1';
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri && typeof hostUri === 'string') {
    const hostIp = hostUri.split(':')[0];
    if (
      hostIp &&
      hostIp !== 'localhost' &&
      hostIp !== '127.0.0.1' &&
      !hostIp.includes('exp.direct')
    ) {
      return `http://${hostIp}:8085/api/v1`;
    }
  }

  return 'http://192.168.1.8:8085/api/v1';
}

export const API_BASE_URL = resolveApiBaseUrl();

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phoneE164?: string;
  status: string;
  mfaEnabled: boolean;
  mfaEnabledAt?: string;
  vaultId: string;
  createdAt: string;
  avatarUrl?: string | null;
  hasAvatar?: boolean;
  recoveryKeyConfigured?: boolean;
  recoveryKeyHint?: string | null;
  recoveryKeyCreatedAt?: string | null;
  passwordUpdatedAt?: string | null;
  storageUsedBytes?: number;
  storageQuotaBytes?: number;
  activeSessionCount?: number;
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
  encrypted?: boolean;
  status: string;
  createdAt: string;
}

export interface DocumentDetailResponse {
  id: string;
  vaultId: string;
  categoryId?: string;
  displayName: string;
  description?: string;
  documentType: string;
  issueDate?: string;
  expiryDate?: string;
  status: string;
  currentVersionNumber: number;
  originalFilename?: string;
  contentType?: string;
  sizeBytes: number;
  encrypted?: boolean;
  encryptionAlgo?: string | null;
  wrappedDek?: string | null;
  ivBase64?: string | null;
  plaintextSizeBytes?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface InitiateUploadPayload {
  displayName: string;
  documentType: string;
  description?: string;
  categoryId?: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  issueDate?: string;
  expiryDate?: string;
  encrypted?: boolean;
  encryptionAlgo?: string;
  wrappedDek?: string;
  ivBase64?: string;
  plaintextSizeBytes?: number;
}

export interface InitiateUploadResponse {
  documentId: string;
  versionId: string;
  objectKey: string;
  uploadUrl: string;
  httpMethod: string;
  requiredHeaders: Record<string, string>;
  expiresAt: string;
}

export interface DownloadAuthorization {
  objectKey: string;
  downloadUrl: string;
  expiresAt: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface RegisterResponse {
  userId: string;
  email: string;
  fullName: string;
  status: string;
  vaultId: string;
  message: string;
}

export interface LoginResponse {
  accessToken?: string | null;
  tokenType: string;
  userId: string;
  email?: string;
  fullName?: string;
  vaultId: string;
  expiresIn: number;
  mfaRequired?: boolean;
  challengeToken?: string | null;
}

export interface MfaSetupResponse {
  secret: string;
  otpAuthUri: string;
  issuer: string;
  accountEmail: string;
}

export interface MfaEnableResponse {
  mfaEnabled: boolean;
  mfaEnabledAt: string;
  backupCodes: string[];
}

export interface RecoveryKeyResponse {
  recoveryKey: string;
  hint: string;
  createdAt: string;
}

export interface UserSessionInfo {
  id: string;
  deviceName: string;
  ipAddress: string;
  current: boolean;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

export interface AvatarUploadAuthorization {
  objectKey: string;
  uploadUrl: string;
  httpMethod: string;
  requiredHeaders: Record<string, string>;
  expiresAt: string;
}

export type ReminderRecurrence = 'NONE' | 'MONTHLY' | 'YEARLY';
export type ReminderUrgency = 'OVERDUE' | 'CRITICAL' | 'UPCOMING' | 'SCHEDULED' | 'COMPLETED';

export interface ReminderItem {
  id: string;
  sourceType: 'DOCUMENT' | 'CUSTOM';
  documentId?: string | null;
  reminderId?: string | null;
  title: string;
  notes?: string | null;
  categoryName: string;
  categorySlug: string;
  dueDate: string;
  daysRemaining: number;
  urgency: ReminderUrgency;
  recurrence: ReminderRecurrence;
  leadDays: number[];
  alertHour: number;
  alertMinute: number;
  status: 'ACTIVE' | 'SNOOZED' | 'COMPLETED';
  snoozedUntil?: string | null;
  completedAt?: string | null;
}

export interface ReminderFeedResponse {
  compliancePercent: number;
  totalActiveCount: number;
  overdueCount: number;
  due7Count: number;
  due30Count: number;
  healthyCount: number;
  urgentBadgeCount: number;
  items: ReminderItem[];
}

export interface CreateReminderPayload {
  title: string;
  notes?: string;
  dueDate: string;
  documentId?: string;
  recurrence?: ReminderRecurrence;
  leadDays?: number[];
  alertHour?: number;
  alertMinute?: number;
}

export interface HandoverRequestInfo {
  id: string;
  nomineeLinkId: string;
  nomineeName: string;
  nomineeEmail: string;
  ownerName: string;
  reason: string;
  status: 'COUNTDOWN' | 'REJECTED' | 'APPROVED' | 'REVOKED';
  requestedAt: string;
  releaseAt: string;
  resolvedAt?: string | null;
  allowedCategoryNames: string[];
}

export interface TrustedNomineeItem {
  id: string;
  nomineeName: string;
  nomineeEmail?: string | null;
  nomineePhoneE164?: string | null;
  linkedAccount?: boolean;
  relationship: string;
  delayHours: number;
  status: 'PENDING' | 'VERIFIED' | 'REVOKED';
  inviteToken: string;
  allowedCategoryIds: string[];
  allowedCategoryNames: string[];
  latestHandover?: HandoverRequestInfo | null;
  createdAt: string;
}

export interface MatchedContactItem {
  hash: string;
  kind: 'EMAIL' | 'PHONE';
  userId: string;
  fullName: string;
  maskedEmail?: string | null;
  maskedPhone?: string | null;
}

export interface NominationItem {
  id: string;
  ownerName: string;
  ownerEmail: string;
  relationship: string;
  delayHours: number;
  status: 'PENDING' | 'VERIFIED' | 'REVOKED';
  allowedCategoryNames: string[];
  latestHandover?: HandoverRequestInfo | null;
  createdAt: string;
}

export interface CircleOverviewResponse {
  myNominees: TrustedNomineeItem[];
  incomingAlerts: HandoverRequestInfo[];
  myNominations: NominationItem[];
  verifiedNomineeCount: number;
  activeChallengeCount: number;
}

export interface CreateNomineePayload {
  nomineeName: string;
  nomineeEmail?: string;
  nomineePhoneE164?: string;
  nomineeUserId?: string;
  relationship: string;
  allowedCategoryIds: string[];
  delayHours: number;
}

export interface UpdateNomineePayload {
  relationship?: string;
  allowedCategoryIds: string[];
  delayHours?: number;
}

export interface HandoverDocumentItem {
  id: string;
  categoryId: string;
  categoryName: string;
  displayName: string;
  documentType: string;
  expiryDate?: string;
  sizeBytes: number;
  originalFilename?: string;
  contentType?: string;
  createdAt: string;
}

export interface AppNotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  targetRoute?: string | null;
  resourceId?: string | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationFeedResponse {
  unreadCount: number;
  items: AppNotificationItem[];
}

/**
 * Formats byte count into a human-readable string (e.g., "1.4 MB", "420 KB").
 */
export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${i === 0 ? value : value.toFixed(1)} ${units[i]}`;
}

function formatS3UploadError(status: number, responseBody?: string | null): string {
  const body = responseBody?.trim() || '';
  const codeMatch = body.match(/<Code>([^<]+)<\/Code>/i);
  const msgMatch = body.match(/<Message>([^<]+)<\/Message>/i);
  const awsCode = codeMatch?.[1]?.trim();
  const awsMessage = msgMatch?.[1]?.trim();

  if (awsCode && awsMessage) {
    return `Direct S3 upload failed with HTTP ${status} (${awsCode}): ${awsMessage}`;
  }
  if (awsCode) {
    return `Direct S3 upload failed with HTTP ${status} (${awsCode})`;
  }
  return `Direct S3 upload failed with HTTP ${status}`;
}

async function uploadViaXhr(
  uploadUrl: string,
  fileUri: string,
  requiredHeaders: Record<string, string>,
  onProgress?: (percent: number) => void
): Promise<void> {
  const fileRes = await fetch(fileUri);
  const blob = await fileRes.blob();

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);

    Object.entries(requiredHeaders || {}).forEach(([key, val]) => {
      xhr.setRequestHeader(key, val);
    });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(formatS3UploadError(xhr.status, xhr.responseText)));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during Direct-to-S3 upload'));
    xhr.send(blob);
  });
}

export interface CreateShareLinkPayload {
  documentId: string;
  recipientLabel: string;
  expiryHours: number;
  allowDownload: boolean;
  pin?: string;
  singleView: boolean;
}

export interface ShareLinkItem {
  id: string;
  documentId: string;
  documentTitle: string;
  documentType: string;
  contentType: string;
  shareToken: string;
  shareUrl: string;
  recipientLabel: string;
  allowDownload: boolean;
  pinProtected: boolean;
  maxViews?: number | null;
  viewCount: number;
  effectiveStatus: 'ACTIVE' | 'REVOKED' | 'EXPIRED' | 'EXHAUSTED';
  expiresAt: string;
  revokedAt?: string | null;
  lastAccessedAt?: string | null;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  category: 'AUTH' | 'VAULT' | 'SHARE' | 'CIRCLE' | 'SECURITY';
  action: string;
  summary: string;
  actorLabel?: string | null;
  resourceId?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

export const api = {
  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    return jsonRequest<RegisterResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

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
        Authorization: `Bearer ${token}`,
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
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) return [];
    return res.json();
  },

  async getDocuments(token: string, categoryId?: string): Promise<VaultDocument[]> {
    const query = categoryId ? `?categoryId=${encodeURIComponent(categoryId)}` : '';
    const res = await fetch(`${API_BASE_URL}/documents${query}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) return [];
    return res.json();
  },

  async initiateUpload(
    token: string,
    payload: InitiateUploadPayload
  ): Promise<InitiateUploadResponse> {
    const res = await fetch(`${API_BASE_URL}/documents/upload-sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Could not initiate upload session');
    }

    return res.json();
  },

  /**
   * Streams raw binary directly from the device to MinIO/S3 via pre-signed PUT URL.
   */
  async uploadBinaryToS3(
    uploadUrl: string,
    fileUri: string,
    requiredHeaders: Record<string, string>,
    onProgress?: (percent: number) => void
  ): Promise<void> {
    if (Platform.OS === 'web') {
      await uploadViaXhr(uploadUrl, fileUri, requiredHeaders, onProgress);
      return;
    }

    if (uploadUrl.includes('://127.0.0.1:') || uploadUrl.includes('://localhost:')) {
      throw new Error(
        'Backend returned a localhost MinIO URL. Restart the Spring Boot API server so LAN pre-signing is active.'
      );
    }

    try {
      const localFile = new File(fileUri);
      const task = localFile.createUploadTask(uploadUrl, {
        httpMethod: 'PUT',
        uploadType: UploadType.BINARY_CONTENT,
        headers: requiredHeaders,
        onProgress: ({ bytesSent, totalBytes }) => {
          if (totalBytes > 0) {
            onProgress?.(Math.min(100, Math.round((bytesSent / totalBytes) * 100)));
          }
        },
      });

      const result = await task.uploadAsync();
      if (result.status < 200 || result.status >= 300) {
        throw new Error(formatS3UploadError(result.status, result.body));
      }
      onProgress?.(100);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.includes('permission') || msg.includes('READ')) {
        // Fallback for Expo Go scoped filesystem cache paths
        await uploadViaXhr(uploadUrl, fileUri, requiredHeaders, onProgress);
        return;
      }
      throw err;
    }
  },

  async completeUpload(
    token: string,
    documentId: string,
    checksumSha256?: string
  ): Promise<DocumentDetailResponse> {
    const res = await fetch(`${API_BASE_URL}/documents/${documentId}/complete`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ checksumSha256: checksumSha256 || null }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Upload verification failed on server');
    }

    return res.json();
  },

  async getDocument(token: string, documentId: string): Promise<DocumentDetailResponse> {
    const res = await fetch(`${API_BASE_URL}/documents/${documentId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error('Failed to load document metadata');
    }

    return res.json();
  },

  async getDownloadUrl(token: string, documentId: string): Promise<DownloadAuthorization> {
    const res = await fetch(`${API_BASE_URL}/documents/${documentId}/download-url`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error('Could not obtain secure S3 download authorization');
    }

    return res.json();
  },

  async deleteDocument(token: string, documentId: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/documents/${documentId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Failed to delete document');
    }
  },

  async verifyPassword(token: string, password: string): Promise<boolean> {
    const res = await fetch(`${API_BASE_URL}/users/me/verify-password`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password }),
    });

    if (!res.ok) {
      if (res.status === 401) {
        throw new Error('Incorrect master password.');
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Verification failed.');
    }

    const data = await res.json();
    return Boolean(data?.verified);
  },

  async verifyTwoFactorLogin(challengeToken: string, code: string): Promise<LoginResponse> {
    return jsonRequest<LoginResponse>('/auth/login/verify-2fa', {
      method: 'POST',
      body: JSON.stringify({ challengeToken, code }),
    });
  },

  async forgotPassword(email: string): Promise<string> {
    const res = await jsonRequest<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return res.message;
  },

  async resetPassword(payload: {
    email: string;
    otpCode?: string;
    recoveryKey?: string;
    newPassword: string;
  }): Promise<string> {
    const res = await jsonRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.message;
  },

  async updateProfile(token: string, fullName: string, phoneE164?: string): Promise<UserProfile> {
    return jsonRequest<UserProfile>('/users/me', {
      method: 'PATCH',
      token,
      body: JSON.stringify({ fullName, phoneE164: phoneE164 || '' }),
    });
  },

  async changePassword(token: string, currentPassword: string, newPassword: string): Promise<string> {
    const res = await jsonRequest<{ message: string }>('/users/me/change-password', {
      method: 'POST',
      token,
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    return res.message;
  },

  async generateRecoveryKey(token: string, currentPassword: string): Promise<RecoveryKeyResponse> {
    return jsonRequest<RecoveryKeyResponse>('/users/me/recovery-key/generate', {
      method: 'POST',
      token,
      body: JSON.stringify({ currentPassword }),
    });
  },

  async createAvatarUploadUrl(
    token: string,
    contentType: string,
    sizeBytes: number
  ): Promise<AvatarUploadAuthorization> {
    return jsonRequest<AvatarUploadAuthorization>('/users/me/avatar/upload-url', {
      method: 'POST',
      token,
      body: JSON.stringify({ contentType, sizeBytes }),
    });
  },

  async confirmAvatarUpload(token: string, objectKey: string): Promise<UserProfile> {
    return jsonRequest<UserProfile>('/users/me/avatar/confirm', {
      method: 'POST',
      token,
      body: JSON.stringify({ objectKey }),
    });
  },

  async removeAvatar(token: string): Promise<UserProfile> {
    return jsonRequest<UserProfile>('/users/me/avatar', {
      method: 'DELETE',
      token,
    });
  },

  async initiateTwoFactorSetup(token: string, currentPassword: string): Promise<MfaSetupResponse> {
    return jsonRequest<MfaSetupResponse>('/users/me/2fa/setup', {
      method: 'POST',
      token,
      body: JSON.stringify({ currentPassword }),
    });
  },

  async enableTwoFactor(token: string, code: string): Promise<MfaEnableResponse> {
    return jsonRequest<MfaEnableResponse>('/users/me/2fa/enable', {
      method: 'POST',
      token,
      body: JSON.stringify({ code }),
    });
  },

  async disableTwoFactor(token: string, currentPassword: string, code: string): Promise<string> {
    const res = await jsonRequest<{ message: string }>('/users/me/2fa/disable', {
      method: 'POST',
      token,
      body: JSON.stringify({ currentPassword, code }),
    });
    return res.message;
  },

  async regenerateBackupCodes(
    token: string,
    currentPassword: string,
    code: string
  ): Promise<string[]> {
    const res = await jsonRequest<{ backupCodes: string[] }>('/users/me/2fa/backup-codes/regenerate', {
      method: 'POST',
      token,
      body: JSON.stringify({ currentPassword, code }),
    });
    return res.backupCodes;
  },

  async listSessions(token: string): Promise<UserSessionInfo[]> {
    return jsonRequest<UserSessionInfo[]>('/users/me/sessions', {
      method: 'GET',
      token,
    });
  },

  async revokeSession(token: string, sessionId: string): Promise<void> {
    await jsonRequest<{ message: string }>(`/users/me/sessions/${sessionId}`, {
      method: 'DELETE',
      token,
    });
  },

  async revokeOtherSessions(token: string): Promise<void> {
    await jsonRequest<{ message: string }>('/users/me/sessions/other', {
      method: 'DELETE',
      token,
    });
  },

  async getReminderFeed(token: string): Promise<ReminderFeedResponse> {
    return jsonRequest<ReminderFeedResponse>('/reminders/feed', {
      method: 'GET',
      token,
    });
  },

  async createReminder(token: string, payload: CreateReminderPayload): Promise<{ id: string }> {
    return jsonRequest<{ id: string }>('/reminders', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    });
  },

  async updateReminder(
    token: string,
    reminderId: string,
    payload: Partial<CreateReminderPayload>
  ): Promise<void> {
    await jsonRequest<{ message: string }>(`/reminders/${reminderId}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    });
  },

  async completeReminder(token: string, reminderId: string): Promise<void> {
    await jsonRequest<{ message: string }>(`/reminders/${reminderId}/complete`, {
      method: 'POST',
      token,
    });
  },

  async snoozeReminder(token: string, reminderId: string, days: number): Promise<void> {
    await jsonRequest<{ message: string }>(`/reminders/${reminderId}/snooze`, {
      method: 'POST',
      token,
      body: JSON.stringify({ days }),
    });
  },

  async deleteReminder(token: string, reminderId: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/reminders/${reminderId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error('Failed to delete reminder.');
    }
  },

  async snoozeDocumentReminder(token: string, documentId: string, days: number): Promise<void> {
    await jsonRequest<{ message: string }>(`/reminders/documents/${documentId}/snooze`, {
      method: 'POST',
      token,
      body: JSON.stringify({ days }),
    });
  },

  async renewDocumentExpiry(
    token: string,
    documentId: string,
    newExpiryDate: string
  ): Promise<void> {
    await jsonRequest<{ message: string }>(`/reminders/documents/${documentId}/renew`, {
      method: 'POST',
      token,
      body: JSON.stringify({ newExpiryDate }),
    });
  },

  async getCircleOverview(token: string): Promise<CircleOverviewResponse> {
    return jsonRequest<CircleOverviewResponse>('/circle/overview', {
      method: 'GET',
      token,
    });
  },

  async matchCircleContacts(
    token: string,
    emailHashes: string[],
    phoneHashes: string[]
  ): Promise<MatchedContactItem[]> {
    return jsonRequest<MatchedContactItem[]>('/circle/contacts/match', {
      method: 'POST',
      token,
      body: JSON.stringify({ emailHashes, phoneHashes }),
    });
  },

  async addTrustedNominee(
    token: string,
    payload: CreateNomineePayload
  ): Promise<TrustedNomineeItem> {
    return jsonRequest<TrustedNomineeItem>('/circle/nominees', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    });
  },

  async updateTrustedNominee(
    token: string,
    nomineeId: string,
    payload: UpdateNomineePayload
  ): Promise<void> {
    await jsonRequest<{ message: string }>(`/circle/nominees/${nomineeId}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    });
  },

  async revokeTrustedNominee(token: string, nomineeId: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/circle/nominees/${nomineeId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error('Failed to remove nominee.');
    }
  },

  async acceptCircleNomination(token: string, nomineeId: string): Promise<void> {
    await jsonRequest<{ message: string }>(`/circle/nominations/${nomineeId}/accept`, {
      method: 'POST',
      token,
    });
  },

  async requestEmergencyHandover(
    token: string,
    nomineeLinkId: string,
    reason: string
  ): Promise<HandoverRequestInfo> {
    return jsonRequest<HandoverRequestInfo>('/circle/handovers/request', {
      method: 'POST',
      token,
      body: JSON.stringify({ nomineeLinkId, reason }),
    });
  },

  async rejectEmergencyHandover(token: string, handoverId: string): Promise<void> {
    await jsonRequest<{ message: string }>(`/circle/handovers/${handoverId}/reject`, {
      method: 'POST',
      token,
    });
  },

  async approveEmergencyHandover(token: string, handoverId: string): Promise<void> {
    await jsonRequest<{ message: string }>(`/circle/handovers/${handoverId}/approve`, {
      method: 'POST',
      token,
    });
  },

  async listHandoverDocuments(
    token: string,
    handoverId: string
  ): Promise<HandoverDocumentItem[]> {
    return jsonRequest<HandoverDocumentItem[]>(`/circle/handovers/${handoverId}/documents`, {
      method: 'GET',
      token,
    });
  },

  async getHandoverDocumentDownloadUrl(
    token: string,
    handoverId: string,
    documentId: string
  ): Promise<DownloadAuthorization> {
    return jsonRequest<DownloadAuthorization>(
      `/circle/handovers/${handoverId}/documents/${documentId}/download-url`,
      {
        method: 'GET',
        token,
      }
    );
  },

  async createShareLink(
    token: string,
    payload: CreateShareLinkPayload
  ): Promise<ShareLinkItem> {
    return jsonRequest<ShareLinkItem>('/shares', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    });
  },

  async listShares(token: string): Promise<ShareLinkItem[]> {
    return jsonRequest<ShareLinkItem[]>('/shares', {
      method: 'GET',
      token,
    });
  },

  async revokeShareLink(token: string, shareId: string): Promise<ShareLinkItem> {
    return jsonRequest<ShareLinkItem>(`/shares/${shareId}/revoke`, {
      method: 'POST',
      token,
    });
  },

  async listAuditLogs(token: string, category?: string): Promise<AuditLogItem[]> {
    const query = category && category !== 'ALL' ? `?category=${encodeURIComponent(category)}` : '';
    return jsonRequest<AuditLogItem[]>(`/security/audit${query}`, {
      method: 'GET',
      token,
    });
  },

  async registerPushToken(
    token: string,
    expoPushToken: string,
    platform: string
  ): Promise<void> {
    await jsonRequest<{ message: string }>('/notifications/push-token', {
      method: 'POST',
      token,
      body: JSON.stringify({ expoPushToken, platform }),
    });
  },

  async unregisterPushToken(token: string, expoPushToken: string): Promise<void> {
    await fetch(
      `${API_BASE_URL}/notifications/push-token?token=${encodeURIComponent(expoPushToken)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    ).catch(() => {});
  },

  async getNotifications(token: string): Promise<NotificationFeedResponse> {
    return jsonRequest<NotificationFeedResponse>('/notifications', {
      method: 'GET',
      token,
    });
  },

  async markAllNotificationsRead(token: string): Promise<void> {
    await jsonRequest<{ message: string }>('/notifications/read-all', {
      method: 'POST',
      token,
    });
  },

  async markNotificationRead(token: string, notificationId: string): Promise<void> {
    await jsonRequest<{ message: string }>(`/notifications/${notificationId}/read`, {
      method: 'POST',
      token,
    });
  },
};

async function jsonRequest<T>(
  path: string,
  options: { method: string; token?: string; body?: string }
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method,
    headers,
    body: options.body,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const fieldMsg = errData?.fieldErrors
      ? Object.values(errData.fieldErrors).join(', ')
      : null;
    throw new Error(errData?.message || fieldMsg || `Request failed (${res.status})`);
  }

  return res.json();
}
