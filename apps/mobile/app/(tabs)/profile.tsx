import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Ionicons } from '@expo/vector-icons';

export default function ProfileScreen() {
  const router = useRouter();
  const {
    user,
    logout,
    isBiometricsEnabled,
    biometricCapability,
    setBiometricsPreference,
    requireDocPassword,
    setRequireDocPasswordPreference,
  } = useAuth();
  const [biometricToggling, setBiometricToggling] = useState(false);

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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>
            {user?.fullName?.charAt(0).toUpperCase() || 'M'}
          </Text>
        </View>
        <Text style={styles.userName}>{user?.fullName || 'Manoj Raj'}</Text>
        <Text style={styles.userEmail}>{user?.email || 'manojemorite@gmail.com'}</Text>
        {user?.phoneE164 ? (
          <Text style={styles.userPhone}>{user.phoneE164}</Text>
        ) : null}
      </View>

      {/* Vault Info */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>VAULT IDENTIFIER</Text>
        <Text style={styles.monoValue}>{user?.vaultId || 'f0507e72-8158-454c-8f66-02c3803465a6'}</Text>

        <Text style={[styles.cardLabel, { marginTop: 14 }]}>ACCOUNT STATUS</Text>
        <View style={styles.statusRow}>
          <View style={styles.greenDot} />
          <Text style={styles.statusText}>{user?.status || 'PENDING_VERIFICATION'}</Text>
        </View>
      </View>

      {/* Security Settings */}
      <View style={styles.settingsGroup}>
        {/* Biometric Toggle */}
        <View style={styles.settingItemWithToggle}>
          <View style={styles.settingLeft}>
            <View
              style={[
                styles.iconBadge,
                isBiometricsEnabled && styles.iconBadgeActive,
              ]}
            >
              <Ionicons
                name={
                  biometricCapability.biometricType === 'Face ID'
                    ? 'scan-outline'
                    : 'finger-print'
                }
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
                {isBiometricsEnabled
                  ? 'Active • Fast sovereign access'
                  : 'Disabled • Tap toggle to enable'}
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

        {/* Document View Lock Toggle */}
        <View style={styles.settingItemWithToggle}>
          <View style={styles.settingLeft}>
            <View
              style={[
                styles.iconBadge,
                requireDocPassword && styles.iconBadgeActive,
              ]}
            >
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
                  ? 'Active • Password required to view files'
                  : 'Off • Files open without step-up prompt'}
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

        <View style={styles.settingItem}>
          <Ionicons name="key-outline" size={20} color="#64748B" />
          <Text style={styles.settingText}>Vault Master Key Recovery</Text>
          <Text style={styles.devBadge}>Dev</Text>
        </View>

        <View style={styles.settingItem}>
          <Ionicons name="shield-checkmark-outline" size={20} color="#64748B" />
          <Text style={styles.settingText}>Two-Factor Authentication (2FA)</Text>
          <Text style={styles.devBadge}>Dev</Text>
        </View>
      </View>

      {/* Logout Button */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.85}>
        <Ionicons name="log-out-outline" size={20} color="#EF4444" style={{ marginRight: 8 }} />
        <Text style={styles.logoutText}>LOG OUT OF VAULT</Text>
      </TouchableOpacity>

      <Text style={styles.versionNote}>Lifnory Mobile v1.0.0 (Alpha)</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B14',
  },
  content: {
    padding: 24,
    paddingTop: 64,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#0284C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#38BDF8',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
  },
  userName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  userEmail: {
    color: '#94A3B8',
    fontSize: 13,
  },
  userPhone: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
  },
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 20,
  },
  cardLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  monoValue: {
    color: '#E2E8F0',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22C55E',
  },
  statusText: {
    color: '#22C55E',
    fontSize: 12,
    fontWeight: '600',
  },
  settingsGroup: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 28,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    gap: 12,
  },
  settingItemWithToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    gap: 12,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(100, 116, 139, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
  },
  settingTitle: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '600',
  },
  settingSubtitle: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  settingText: {
    color: '#E2E8F0',
    fontSize: 13,
    flex: 1,
  },
  devBadge: {
    color: '#F59E0B',
    fontSize: 10,
    fontWeight: '700',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  logoutButton: {
    flexDirection: 'row',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  logoutText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  versionNote: {
    color: '#475569',
    fontSize: 11,
    textAlign: 'center',
    letterSpacing: 0.8,
  },
});
