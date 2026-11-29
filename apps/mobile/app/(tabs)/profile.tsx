import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
  Image,
  Modal,
  Share,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { api, formatBytes } from '../../src/services/api';
import { CREATOR_PROFILE } from '../../src/constants/creatorProfile';
import { CreatorProfileModal } from '../../src/components/CreatorProfileModal';

const FIXED_AVATAR_PX = 512;
const LOCK_TIMER_OPTIONS = [
  { label: '1 Min', seconds: 60 },
  { label: '3 Mins', seconds: 180 },
  { label: '5 Mins', seconds: 300 },
];

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    token,
    user,
    logout,
    refreshProfile,
    updateUserProfileState,
    isBiometricsEnabled,
    biometricCapability,
    setBiometricsPreference,
    requireDocPassword,
    setRequireDocPasswordPreference,
    docLockTimeoutSeconds,
    setDocLockTimeoutPreference,
  } = useAuth();

  const [biometricToggling, setBiometricToggling] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  // Edit Profile Modal
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [creatorModalVisible, setCreatorModalVisible] = useState(false);

  const handleShareApk = async () => {
    try {
      await Share.share({
        title: `${CREATOR_PROFILE.appName} ${CREATOR_PROFILE.appVersion}`,
        message: `Check out ${CREATOR_PROFILE.appName} (${CREATOR_PROFILE.appVersion}) — secure personal document vault & emergency handover app:\n${CREATOR_PROFILE.shareApkUrl}`,
        url: CREATOR_PROFILE.shareApkUrl,
      });
    } catch {}
  };

  // Refresh latest profile metadata (storage quota, session count, 2FA/recovery state) on focus
  useFocusEffect(
    useCallback(() => {
      refreshProfile();
    }, [])
  );

  // Security Score Computation (max 100%)
  const securityStatus = useMemo(() => {
    let score = 0;
    const checks = {
      biometric: isBiometricsEnabled,
      docLock: requireDocPassword,
      twoFactor: Boolean(user?.mfaEnabled),
      recoveryKey: Boolean(user?.recoveryKeyConfigured),
      profileComplete: Boolean(user?.hasAvatar || user?.phoneE164),
    };
    if (checks.biometric) score += 20;
    if (checks.docLock) score += 20;
    if (checks.twoFactor) score += 30;
    if (checks.recoveryKey) score += 20;
    if (checks.profileComplete) score += 10;

    let label = 'Basic Protection';
    let color = '#FBBF24';
    if (score >= 90) {
      label = 'Fortress Grade';
      color = '#4ADE80';
    } else if (score >= 60) {
      label = 'Strong • Enable 2FA';
      color = '#38BDF8';
    }
    return { score, label, color, checks };
  }, [isBiometricsEnabled, requireDocPassword, user]);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const handleToggleBiometrics = async (val: boolean) => {
    if (!biometricCapability.hasHardware || !biometricCapability.isEnrolled) {
      Alert.alert(
        'Biometrics Unavailable',
        'Your device does not have enrolled fingerprints or facial recognition. Please enroll them in device settings first.'
      );
      return;
    }

    setBiometricToggling(true);
    const success = await setBiometricsPreference(val);
    setBiometricToggling(false);

    if (!success && val) {
      Alert.alert('Verification Failed', 'Could not verify biometric credentials.');
    }
  };

  const processAndUploadAvatar = async (asset: ImagePicker.ImagePickerAsset) => {
    if (!token) return;
    setAvatarUploading(true);
    try {
      // 1. Center square crop + normalize to fixed 512x512 JPEG
      const actions: ImageManipulator.Action[] = [];
      if (asset.width && asset.height && asset.width !== asset.height) {
        const square = Math.min(asset.width, asset.height);
        actions.push({
          crop: {
            originX: Math.floor((asset.width - square) / 2),
            originY: Math.floor((asset.height - square) / 2),
            width: square,
            height: square,
          },
        });
      }
      actions.push({ resize: { width: FIXED_AVATAR_PX, height: FIXED_AVATAR_PX } });

      const normalized = await ImageManipulator.manipulateAsync(asset.uri, actions, {
        compress: 0.84,
        format: ImageManipulator.SaveFormat.JPEG,
      });

      const fileBlobRes = await fetch(normalized.uri);
      const blob = await fileBlobRes.blob();
      const sizeBytes = blob.size || 65536;

      // 2. Request pre-signed S3 PUT URL for avatars/{userId}/
      const auth = await api.createAvatarUploadUrl(token, 'image/jpeg', sizeBytes);

      // 3. Upload 512x512 JPEG directly to MinIO/S3
      await api.uploadBinaryToS3(auth.uploadUrl, normalized.uri, auth.requiredHeaders);

      // 4. Confirm upload & clean up previous avatar object
      const updatedProfile = await api.confirmAvatarUpload(token, auth.objectKey);
      updateUserProfileState(updatedProfile);
    } catch (err: any) {
      Alert.alert('Avatar Upload Failed', err.message || 'Could not upload profile photo.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleAvatarPress = () => {
    if (avatarUploading) return;
    const buttons: any[] = [
      {
        text: 'Take Photo (Camera)',
        onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            Alert.alert('Permission Needed', 'Allow camera access to capture your profile photo.');
            return;
          }
          const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.9,
          });
          if (!result.canceled && result.assets[0]) {
            await processAndUploadAvatar(result.assets[0]);
          }
        },
      },
      {
        text: 'Choose from Gallery',
        onPress: async () => {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) {
            Alert.alert('Permission Needed', 'Allow photo library access to pick a profile photo.');
            return;
          }
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.9,
          });
          if (!result.canceled && result.assets[0]) {
            await processAndUploadAvatar(result.assets[0]);
          }
        },
      },
    ];

    if (user?.hasAvatar && token) {
      buttons.push({
        text: 'Remove Current Photo',
        style: 'destructive',
        onPress: async () => {
          setAvatarUploading(true);
          try {
            const updated = await api.removeAvatar(token);
            updateUserProfileState(updated);
          } catch (err: any) {
            Alert.alert('Error', err.message || 'Could not remove photo.');
          } finally {
            setAvatarUploading(false);
          }
        },
      });
    }

    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Profile Photo (512×512 Auto-Crop)', 'Choose an image source:', buttons);
  };

  const openEditProfile = () => {
    setEditName(user?.fullName || '');
    setEditPhone(user?.phoneE164 || '');
    setEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (!token || !editName.trim()) {
      Alert.alert('Name Required', 'Full name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await api.updateProfile(token, editName.trim(), editPhone.trim());
      updateUserProfileState(updated);
      setEditModalVisible(false);
    } catch (err: any) {
      Alert.alert('Update Failed', err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const storageUsed = user?.storageUsedBytes ?? 0;
  const storageQuota = user?.storageQuotaBytes ?? 5 * 1024 * 1024 * 1024;
  const storageRatio = Math.min(1, storageUsed / Math.max(1, storageQuota));

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top + 14, 52), paddingBottom: insets.bottom + 104 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar */}
      <View style={styles.topRow}>
        <Text style={styles.pageTitle}>Profile & Security</Text>
        <TouchableOpacity style={styles.editPill} onPress={openEditProfile} activeOpacity={0.8}>
          <Ionicons name="create-outline" size={14} color="#38BDF8" />
          <Text style={styles.editPillText}>Edit</Text>
        </TouchableOpacity>
      </View>

      {/* Avatar & Identity Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleAvatarPress} activeOpacity={0.85} style={styles.avatarWrap}>
          {user?.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
          ) : (
            <LinearGradient colors={['#38BDF8', '#0284C7', '#1E3A8A']} style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {user?.fullName?.charAt(0).toUpperCase() || 'M'}
              </Text>
            </LinearGradient>
          )}
          <View style={styles.cameraBadge}>
            {avatarUploading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="camera" size={14} color="#FFFFFF" />
            )}
          </View>
        </TouchableOpacity>

        <Text style={styles.userName}>{user?.fullName || 'Vault Owner'}</Text>
        <Text style={styles.userEmail}>{user?.email || '—'}</Text>
        {user?.phoneE164 ? <Text style={styles.userPhone}>{user.phoneE164}</Text> : null}

        <View style={styles.vaultMetaPill}>
          <View style={styles.greenDot} />
          <Text style={styles.vaultMetaText}>
            {user?.status || 'ACTIVE'} • ID {user?.vaultId?.slice(0, 8) || 'VAULT'}
          </Text>
        </View>
      </View>

      {/* Vault Security Score Card */}
      <LinearGradient
        colors={['#0E203F', '#091529']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.scoreCard}
      >
        <View style={styles.scoreHeaderRow}>
          <View style={styles.scoreTitleWrap}>
            <MaterialCommunityIcons name="shield-check" size={18} color={securityStatus.color} />
            <Text style={styles.scoreHeading}>VAULT SECURITY SCORE</Text>
          </View>
          <Text style={[styles.scorePct, { color: securityStatus.color }]}>
            {securityStatus.score}% • {securityStatus.label}
          </Text>
        </View>

        <View style={styles.scoreBarTrack}>
          <View
            style={[
              styles.scoreBarFill,
              { width: `${securityStatus.score}%`, backgroundColor: securityStatus.color },
            ]}
          />
        </View>

        <View style={styles.scoreChipsRow}>
          <Text style={[styles.scoreChip, securityStatus.checks.biometric && styles.scoreChipOk]}>
            {securityStatus.checks.biometric ? '✓' : '○'} Biometrics
          </Text>
          <Text style={[styles.scoreChip, securityStatus.checks.docLock && styles.scoreChipOk]}>
            {securityStatus.checks.docLock ? '✓' : '○'} Doc Lock
          </Text>
          <Text style={[styles.scoreChip, securityStatus.checks.recoveryKey && styles.scoreChipOk]}>
            {securityStatus.checks.recoveryKey ? '✓' : '○'} Recovery
          </Text>
          <Text style={[styles.scoreChip, securityStatus.checks.twoFactor && styles.scoreChipOk]}>
            {securityStatus.checks.twoFactor ? '✓' : '⚠'} 2FA
          </Text>
        </View>
      </LinearGradient>

      {/* Section 1: Access & Locks */}
      <Text style={styles.sectionHeader}>ACCESS & VAULT LOCKS</Text>
      <View style={styles.settingsGroup}>
        <View style={styles.settingItemWithToggle}>
          <View style={styles.settingLeft}>
            <View style={[styles.iconBadge, isBiometricsEnabled && styles.iconBadgeActive]}>
              <Ionicons
                name={biometricCapability.biometricType === 'Face ID' ? 'scan-outline' : 'finger-print'}
                size={20}
                color={isBiometricsEnabled ? '#38BDF8' : '#64748B'}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingTitle}>
                {biometricCapability.biometricType !== 'None'
                  ? biometricCapability.biometricType
                  : 'Biometric'}{' '}
                Unlock
              </Text>
              <Text style={styles.settingSubtitle}>
                {isBiometricsEnabled ? 'Active • Fast sovereign access' : 'Disabled • Tap to enable'}
              </Text>
            </View>
          </View>
          <Switch
            value={isBiometricsEnabled}
            onValueChange={handleToggleBiometrics}
            disabled={biometricToggling}
            trackColor={{ false: '#1E293B', true: '#0284C7' }}
            thumbColor={isBiometricsEnabled ? '#38BDF8' : '#64748B'}
          />
        </View>

        <View style={styles.settingItemWithToggle}>
          <View style={styles.settingLeft}>
            <View style={[styles.iconBadge, requireDocPassword && styles.iconBadgeActive]}>
              <Ionicons
                name="lock-closed"
                size={19}
                color={requireDocPassword ? '#38BDF8' : '#64748B'}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingTitle}>Document View Lock</Text>
              <Text style={styles.settingSubtitle}>
                {requireDocPassword
                  ? 'Active • Step-up password/biometrics per file'
                  : 'Off • Files open directly'}
              </Text>
            </View>
          </View>
          <Switch
            value={requireDocPassword}
            onValueChange={setRequireDocPasswordPreference}
            trackColor={{ false: '#1E293B', true: '#0284C7' }}
            thumbColor={requireDocPassword ? '#38BDF8' : '#64748B'}
          />
        </View>

        {/* Auto-Lock Timer Selector */}
        <View style={styles.timerRow}>
          <View style={styles.settingLeft}>
            <View style={[styles.iconBadge, styles.iconBadgeActive]}>
              <Ionicons name="timer-outline" size={19} color="#38BDF8" />
            </View>
            <View>
              <Text style={styles.settingTitle}>Auto-Lock Timer</Text>
              <Text style={styles.settingSubtitle}>Re-lock document after session</Text>
            </View>
          </View>
          <View style={styles.timerPills}>
            {LOCK_TIMER_OPTIONS.map((opt) => {
              const selected = docLockTimeoutSeconds === opt.seconds;
              return (
                <TouchableOpacity
                  key={opt.seconds}
                  style={[styles.timerChip, selected && styles.timerChipActive]}
                  onPress={() => setDocLockTimeoutPreference(opt.seconds)}
                >
                  <Text style={[styles.timerChipText, selected && styles.timerChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      {/* Section 2: Password, Recovery & 2FA */}
      <Text style={styles.sectionHeader}>PASSWORD, RECOVERY & 2FA</Text>
      <View style={styles.settingsGroup}>
        <TouchableOpacity
          style={styles.settingItem}
          onPress={() => router.push('/security/recovery')}
          activeOpacity={0.75}
        >
          <View
            style={[
              styles.iconBadge,
              user?.recoveryKeyConfigured ? styles.iconBadgeGreen : styles.iconBadgeAmber,
            ]}
          >
            <Ionicons
              name="key-outline"
              size={19}
              color={user?.recoveryKeyConfigured ? '#4ADE80' : '#FBBF24'}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingTitle}>Recovery Password & Vault Kit</Text>
            <Text style={styles.settingSubtitle}>
              {user?.recoveryKeyConfigured
                ? `Recovery Key active (••••${user.recoveryKeyHint}) + Change Password`
                : 'Generate 24-char Recovery Key or change password'}
            </Text>
          </View>
          <View
            style={[
              styles.pillBadge,
              user?.recoveryKeyConfigured ? styles.pillGreen : styles.pillAmber,
            ]}
          >
            <Text
              style={[
                styles.pillBadgeText,
                { color: user?.recoveryKeyConfigured ? '#4ADE80' : '#FBBF24' },
              ]}
            >
              {user?.recoveryKeyConfigured ? 'Active' : 'Setup'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.settingItem, { borderBottomWidth: 0 }]}
          onPress={() => router.push('/security/two-factor')}
          activeOpacity={0.75}
        >
          <View
            style={[
              styles.iconBadge,
              user?.mfaEnabled ? styles.iconBadgeGreen : styles.iconBadgeActive,
            ]}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={19}
              color={user?.mfaEnabled ? '#4ADE80' : '#38BDF8'}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingTitle}>Two-Factor Authentication (2FA)</Text>
            <Text style={styles.settingSubtitle}>
              {user?.mfaEnabled
                ? 'TOTP Authenticator + 8 Backup Codes active'
                : 'Protect sign-in with Authenticator App'}
            </Text>
          </View>
          <View
            style={[
              styles.pillBadge,
              user?.mfaEnabled ? styles.pillGreen : styles.pillCyan,
            ]}
          >
            <Text
              style={[
                styles.pillBadgeText,
                { color: user?.mfaEnabled ? '#4ADE80' : '#38BDF8' },
              ]}
            >
              {user?.mfaEnabled ? 'ON' : 'Enable'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </TouchableOpacity>
      </View>

      {/* Section 3: Devices & Storage */}
      <Text style={styles.sectionHeader}>DEVICES & STORAGE QUOTA</Text>
      <View style={styles.settingsGroup}>
        <TouchableOpacity
          style={styles.settingItem}
          onPress={() => router.push('/security/sessions')}
          activeOpacity={0.75}
        >
          <View style={[styles.iconBadge, styles.iconBadgeActive]}>
            <Ionicons name="phone-portrait-outline" size={19} color="#38BDF8" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingTitle}>Active Devices & Sessions</Text>
            <Text style={styles.settingSubtitle}>Manage or sign out connected devices</Text>
          </View>
          <View style={[styles.pillBadge, styles.pillCyan]}>
            <Text style={[styles.pillBadgeText, { color: '#38BDF8' }]}>
              {user?.activeSessionCount ?? 1} Active
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.settingItem}
          onPress={() => router.push('/security/shares')}
          activeOpacity={0.75}
        >
          <View style={[styles.iconBadge, styles.iconBadgeActive]}>
            <Ionicons name="link-outline" size={19} color="#38BDF8" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingTitle}>Active Secure Shares</Text>
            <Text style={styles.settingSubtitle}>Track expiring share links or revoke now</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.settingItem}
          onPress={() => router.push('/security/audit')}
          activeOpacity={0.75}
        >
          <View style={[styles.iconBadge, styles.iconBadgeGreen]}>
            <Ionicons name="pulse-outline" size={19} color="#4ADE80" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingTitle}>Security & Audit Activity</Text>
            <Text style={styles.settingSubtitle}>View share opens, handovers & logins</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </TouchableOpacity>

        <View style={styles.storageBlock}>
          <View style={styles.storageTopRow}>
            <Text style={styles.settingTitle}>Private S3 Vault Storage</Text>
            <Text style={styles.storageUsedText}>
              {formatBytes(storageUsed)} / {formatBytes(storageQuota)}
            </Text>
          </View>
          <View style={styles.scoreBarTrack}>
            <View
              style={[
                styles.scoreBarFill,
                {
                  width: `${Math.max(storageUsed > 0 ? 3 : 0, Math.round(storageRatio * 100))}%`,
                  backgroundColor: '#38BDF8',
                },
              ]}
            />
          </View>
        </View>
      </View>

      {/* Logout Button */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.85}>
        <Ionicons name="log-out-outline" size={20} color="#EF4444" style={{ marginRight: 8 }} />
        <Text style={styles.logoutText}>LOG OUT OF VAULT</Text>
      </TouchableOpacity>

      {/* Share APK & Creator Profile Pills */}
      <TouchableOpacity style={styles.footerActionPill} onPress={handleShareApk} activeOpacity={0.82}>
        <View style={[styles.footerPillIconBox, { backgroundColor: 'rgba(14, 165, 233, 0.16)' }]}>
          <Ionicons name="rocket-outline" size={17} color="#38BDF8" />
        </View>
        <Text style={styles.footerPillMain} numberOfLines={1}>
          Share {CREATOR_PROFILE.appName}{' '}
          <Text style={styles.footerPillMuted}>• {CREATOR_PROFILE.appVersion} APK</Text>
        </Text>
        <View style={styles.footerPillCtaRow}>
          <Text style={styles.footerPillCta}>Share</Text>
          <Ionicons name="chevron-forward" size={14} color="#38BDF8" />
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.footerActionPill}
        onPress={() => setCreatorModalVisible(true)}
        activeOpacity={0.82}
      >
        <View style={[styles.footerPillIconBox, { backgroundColor: 'rgba(245, 158, 11, 0.16)' }]}>
          <Ionicons name="code-slash-outline" size={17} color="#FBBF24" />
        </View>
        <Text style={styles.footerPillMain} numberOfLines={1}>
          {CREATOR_PROFILE.name}{' '}
          <Text style={styles.footerPillMuted}>• Lead Architect</Text>
        </Text>
        <View style={styles.footerPillCtaRow}>
          <Text style={styles.footerPillCta}>View Profile</Text>
          <Ionicons name="chevron-forward" size={14} color="#38BDF8" />
        </View>
      </TouchableOpacity>

      <Text style={styles.versionNote}>
        {CREATOR_PROFILE.appName} • {CREATOR_PROFILE.appVersion}
      </Text>

      <CreatorProfileModal
        visible={creatorModalVisible}
        onClose={() => setCreatorModalVisible(false)}
      />

      {/* Edit Profile Modal */}
      <Modal visible={editModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profile Details</Text>

            <Text style={styles.modalLabel}>FULL NAME</Text>
            <TextInput
              style={styles.modalInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="Your Full Name"
              placeholderTextColor="#64748B"
            />

            <Text style={styles.modalLabel}>PHONE NUMBER (OPTIONAL)</Text>
            <TextInput
              style={styles.modalInput}
              value={editPhone}
              onChangeText={setEditPhone}
              placeholder="+91 98765 43210"
              placeholderTextColor="#64748B"
              keyboardType="phone-pad"
            />

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveProfile}
                disabled={savingProfile}
              >
                {savingProfile ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalSaveText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#040914' },
  content: { paddingHorizontal: 20 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  pageTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  editPillText: { color: '#38BDF8', fontSize: 12, fontWeight: '700' },
  header: { alignItems: 'center', marginBottom: 22 },
  avatarWrap: { position: 'relative', marginBottom: 12 },
  avatarCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#38BDF8',
  },
  avatarImage: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 2,
    borderColor: '#38BDF8',
    backgroundColor: '#0B162C',
  },
  avatarText: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#0284C7',
    borderWidth: 2,
    borderColor: '#040914',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginBottom: 3 },
  userEmail: { color: '#94A3B8', fontSize: 13 },
  userPhone: { color: '#64748B', fontSize: 12, marginTop: 2 },
  vaultMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: '#0B162C',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#172A4A',
  },
  greenDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ADE80' },
  vaultMetaText: { color: '#94A3B8', fontSize: 11, fontWeight: '600', fontFamily: 'monospace' },
  scoreCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1B3358',
    marginBottom: 22,
  },
  scoreHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  scoreTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scoreHeading: { color: '#CBD5E1', fontSize: 11, fontWeight: '800', letterSpacing: 0.9 },
  scorePct: { fontSize: 12, fontWeight: '800' },
  scoreBarTrack: {
    height: 7,
    backgroundColor: '#060D1A',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 10,
  },
  scoreBarFill: { height: '100%', borderRadius: 999 },
  scoreChipsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  scoreChip: { color: '#64748B', fontSize: 11, fontWeight: '600' },
  scoreChipOk: { color: '#CBD5E1' },
  sectionHeader: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 8,
    marginLeft: 4,
  },
  settingsGroup: {
    backgroundColor: '#0B162C',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#172A4A',
    marginBottom: 20,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#13233F',
    gap: 12,
  },
  settingItemWithToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#13233F',
    gap: 12,
  },
  timerRow: {
    padding: 15,
    gap: 12,
  },
  timerPills: { flexDirection: 'row', gap: 8, paddingLeft: 48 },
  timerChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#060D1A',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  timerChipActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderColor: '#38BDF8',
  },
  timerChipText: { color: '#94A3B8', fontSize: 11.5, fontWeight: '600' },
  timerChipTextActive: { color: '#38BDF8', fontWeight: '700' },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(100, 116, 139, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeActive: { backgroundColor: 'rgba(56, 189, 248, 0.15)' },
  iconBadgeGreen: { backgroundColor: 'rgba(34, 197, 94, 0.15)' },
  iconBadgeAmber: { backgroundColor: 'rgba(251, 191, 36, 0.15)' },
  settingTitle: { color: '#E2E8F0', fontSize: 14, fontWeight: '600' },
  settingSubtitle: { color: '#94A3B8', fontSize: 11.5, marginTop: 2 },
  pillBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillGreen: { backgroundColor: 'rgba(34, 197, 94, 0.14)' },
  pillAmber: { backgroundColor: 'rgba(251, 191, 36, 0.14)' },
  pillCyan: { backgroundColor: 'rgba(56, 189, 248, 0.14)' },
  pillBadgeText: { fontSize: 10.5, fontWeight: '700' },
  storageBlock: { padding: 15 },
  storageTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  storageUsedText: { color: '#38BDF8', fontSize: 12, fontWeight: '700' },
  logoutButton: {
    flexDirection: 'row',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  logoutText: { color: '#EF4444', fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  footerActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: 'rgba(13, 27, 51, 0.85)',
    borderWidth: 1,
    borderColor: '#1E3A5F',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 10,
  },
  footerPillIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerPillMain: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  footerPillMuted: {
    color: '#94A3B8',
    fontWeight: '500',
  },
  footerPillCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  footerPillCta: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  versionNote: { color: '#64748B', fontSize: 11.5, textAlign: 'center', letterSpacing: 0.8, marginTop: 4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.84)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#0B162C',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1E3A5F',
  },
  modalTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginBottom: 16 },
  modalLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: '#060D1A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    height: 46,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 14,
  },
  modalBtnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#071122',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { color: '#94A3B8', fontWeight: '700' },
  modalSaveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveText: { color: '#FFFFFF', fontWeight: '700' },
});
