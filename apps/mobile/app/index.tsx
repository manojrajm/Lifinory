import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAuth } from '../src/context/AuthContext';

const { width, height } = Dimensions.get('window');
const videoSource = require('../assets/Splash Screen.mp4');

export default function SplashScreenIntro() {
  const router = useRouter();
  const { token, isLoading } = useAuth();
  const [videoError, setVideoError] = useState(false);

  // Expo SDK 58 Video Player
  const player = useVideoPlayer(videoSource, (p) => {
    try {
      p.loop = true;
      p.muted = true;
      p.play();
    } catch {
      setVideoError(true);
    }
  });

  useEffect(() => {
    if (!isLoading && token) {
      router.replace('/(tabs)/vault');
    }
  }, [token, isLoading]);

  const handleContinue = () => {
    if (token) {
      router.replace('/(tabs)/vault');
    } else {
      router.push('/login');
    }
  };

  return (
    <View style={styles.container}>
      {/* Background Video Player (SDK 58) with Image Fallback */}
      {!videoError && Platform.OS !== 'web' ? (
        <VideoView
          style={styles.backgroundVideo}
          player={player}
          contentFit="cover"
          nativeControls={false}
        />
      ) : (
        <Image
          source={require('../assets/Logo.png')}
          style={styles.backgroundImage}
          resizeMode="cover"
        />
      )}

      {/* Dark Overlay gradient effect */}
      <View style={styles.overlay} />

      {/* Branding and Content */}
      <View style={styles.contentContainer}>
        <View style={styles.brandRow}>
          <Image
            source={require('../assets/Logoicon.png')}
            style={styles.logoIcon}
            resizeMode="contain"
          />
          <Text style={styles.brandTitle}>L I F N O R Y</Text>
          <Text style={styles.brandSubtitle}>Your Sovereign Life Vault</Text>
        </View>

        {/* Feature Pills */}
        <View style={styles.pillsContainer}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>🔒 Zero-Trust AES-256 Storage</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>⚡ Direct-to-S3 Private Upload</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>⏰ Expiry & Emergency Guard</Text>
          </View>
        </View>

        {/* CTA Button */}
        <View style={styles.bottomSection}>
          {isLoading ? (
            <ActivityIndicator size="large" color="#38BDF8" />
          ) : (
            <TouchableOpacity
              style={styles.ctaButton}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.ctaButtonText}>
                {token ? 'Enter Vault' : 'Unlock Your Vault'}
              </Text>
            </TouchableOpacity>
          )}

          <Text style={styles.footerNote}>
            Private • Sovereign • Encrypted
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B14',
  },
  backgroundVideo: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
    width: width,
    height: height,
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
    width: width,
    height: height,
    opacity: 0.25,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(7, 11, 20, 0.78)',
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 80,
    paddingBottom: 50,
  },
  brandRow: {
    alignItems: 'center',
    marginTop: 20,
  },
  logoIcon: {
    width: 84,
    height: 84,
    marginBottom: 16,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 6,
  },
  brandSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 6,
    letterSpacing: 1.5,
  },
  pillsContainer: {
    gap: 12,
    alignItems: 'center',
  },
  pill: {
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  pillText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  bottomSection: {
    alignItems: 'center',
    gap: 16,
  },
  ctaButton: {
    width: '100%',
    backgroundColor: '#0284C7',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  ctaButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
  footerNote: {
    color: '#64748B',
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
});
