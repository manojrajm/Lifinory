import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CREATOR_PROFILE } from '../constants/creatorProfile';

interface CreatorProfileModalProps {
  visible: boolean;
  onClose: () => void;
}

export function CreatorProfileModal({ visible, onClose }: CreatorProfileModalProps) {
  const insets = useSafeAreaInsets();
  const [copiedUpi, setCopiedUpi] = useState(false);

  const openExternal = async (url: string, label: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unable to Open', `Could not open ${label} on this device.`);
    }
  };

  const handleCopyUpi = async () => {
    await Clipboard.setStringAsync(CREATOR_PROFILE.support.upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleSponsorUpi = () => {
    const upiUrl =
      `upi://pay?pa=${encodeURIComponent(CREATOR_PROFILE.support.upiId)}` +
      `&pn=${encodeURIComponent(CREATOR_PROFILE.support.upiPayeeName)}` +
      `&cu=INR`;
    openExternal(upiUrl, 'UPI Payment App');
  };

  const connectTiles = [
    {
      label: 'GitHub',
      icon: 'logo-github' as const,
      color: '#E2E8F0',
      onPress: () => openExternal(CREATOR_PROFILE.connectLinks.github, 'GitHub'),
    },
    {
      label: 'Chat',
      icon: 'chatbubble-ellipses-outline' as const,
      color: '#34D399',
      onPress: () => openExternal(CREATOR_PROFILE.connectLinks.chat, 'WhatsApp'),
    },
    {
      label: 'Call',
      icon: 'call-outline' as const,
      color: '#38BDF8',
      onPress: () => openExternal(CREATOR_PROFILE.connectLinks.call, 'Phone'),
    },
    {
      label: 'Mail',
      icon: 'mail-outline' as const,
      color: '#FBBF24',
      onPress: () => openExternal(CREATOR_PROFILE.connectLinks.mail, 'Email'),
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom + 20, 28) },
          ]}
        >
          <View style={styles.dragHandle} />

          <View style={styles.topRow}>
            <View style={styles.creatorPill}>
              <Text style={styles.creatorPillText}>{CREATOR_PROFILE.badge}</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.8}>
              <Ionicons name="close" size={18} color="#CBD5E1" />
            </TouchableOpacity>
          </View>

          <View style={styles.identityCenter}>
            <LinearGradient
              colors={['#38BDF8', '#0284C7', '#0F172A']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatarRing}
            >
              <View style={styles.avatarInner}>
                <Text style={styles.avatarInitials}>{CREATOR_PROFILE.initials}</Text>
              </View>
            </LinearGradient>

            <Text style={styles.name}>{CREATOR_PROFILE.name}</Text>
            <Text style={styles.role}>{CREATOR_PROFILE.role}</Text>
            <Text style={styles.location}>{CREATOR_PROFILE.location}</Text>
          </View>

          <Text style={styles.sectionLabel}>CONNECT & PROFILES</Text>
          <View style={styles.connectRow}>
            {connectTiles.map((tile) => (
              <TouchableOpacity
                key={tile.label}
                style={styles.connectTile}
                onPress={tile.onPress}
                activeOpacity={0.82}
              >
                <Ionicons name={tile.icon} size={20} color={tile.color} />
                <Text style={styles.connectLabel}>{tile.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.supportCard}>
            <Text style={styles.supportHeading}>{CREATOR_PROFILE.support.heading}</Text>
            <Text style={styles.supportDesc}>{CREATOR_PROFILE.support.description}</Text>

            <TouchableOpacity
              style={styles.upiBtn}
              onPress={handleSponsorUpi}
              activeOpacity={0.86}
            >
              <Ionicons name="heart" size={16} color="#052E16" />
              <Text style={styles.upiBtnText}>
                Sponsor via UPI (GPay • PhonePe • Paytm)
              </Text>
            </TouchableOpacity>

            <View style={styles.upiCopyRow}>
              <Text style={styles.upiLabel}>UPI ID:</Text>
              <Text style={styles.upiValue} numberOfLines={1}>
                {CREATOR_PROFILE.support.upiId}
              </Text>
              <TouchableOpacity
                style={styles.copyBtn}
                onPress={handleCopyUpi}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={copiedUpi ? 'checkmark' : 'copy-outline'}
                  size={13}
                  color={copiedUpi ? '#4ADE80' : '#E2E8F0'}
                />
                <Text style={[styles.copyBtnText, copiedUpi && { color: '#4ADE80' }]}>
                  {copiedUpi ? 'Copied' : 'Copy'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0A1324',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.22)',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  dragHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
    marginBottom: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  creatorPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(20, 184, 166, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.45)',
  },
  creatorPillText: {
    color: '#2DD4BF',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityCenter: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    padding: 2.5,
    marginBottom: 12,
  },
  avatarInner: {
    flex: 1,
    borderRadius: 37,
    backgroundColor: '#071122',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  role: {
    color: '#2DD4BF',
    fontSize: 13.5,
    fontWeight: '700',
    marginTop: 4,
  },
  location: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 3,
  },
  sectionLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginBottom: 10,
  },
  connectRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  connectTile: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  connectLabel: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '600',
  },
  supportCard: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 16,
    padding: 15,
  },
  supportHeading: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
  },
  supportDesc: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 14,
  },
  upiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#22C55E',
    borderRadius: 12,
    height: 44,
    marginBottom: 10,
  },
  upiBtnText: {
    color: '#052E16',
    fontSize: 12.5,
    fontWeight: '800',
  },
  upiCopyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#060D1A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  upiLabel: {
    color: '#64748B',
    fontSize: 11.5,
    fontWeight: '700',
  },
  upiValue: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  copyBtnText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
});
