import React, { useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../src/context/AuthContext';

const { width, height } = Dimensions.get('window');
const videoSource = require('../assets/splash.mp4');

export default function SplashScreenPureVideo() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token, isLoading, isBiometricsEnabled, loginWithBiometrics } = useAuth();
  const hasNavigated = useRef(false);

  // Safe navigation function with Biometric verification
  const navigateNext = useCallback(async () => {
    if (hasNavigated.current) return;
    hasNavigated.current = true;

    if (!isLoading && token) {
      if (isBiometricsEnabled) {
        // Enforce biometric challenge on app open
        const success = await loginWithBiometrics();
        if (success) {
          router.replace('/(tabs)/vault');
          return;
        }
        // Cancelled or failed -> fallback to password login screen
        router.replace('/login');
        return;
      }

      router.replace('/(tabs)/vault');
      return;
    }

    router.replace('/login');
  }, [token, isLoading, isBiometricsEnabled, loginWithBiometrics, router]);

  // Video Player (single play, no loop so playToEnd fires naturally)
  const player = useVideoPlayer(videoSource, (p) => {
    try {
      p.loop = false;
      p.muted = true;
      p.play();
    } catch {
      // If video playback fails, transition immediately
      navigateNext();
    }
  });

  // Play video on mount & listen for end of playback
  useEffect(() => {
    try {
      player.play();
    } catch {}

    const subscription = player.addListener('playToEnd', () => {
      navigateNext();
    });

    return () => {
      subscription.remove();
    };
  }, [player, navigateNext]);

  // Fallback timer: Video is ~10.9s; transition automatically if event doesn't fire
  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      navigateNext();
    }, 11200);

    return () => clearTimeout(fallbackTimer);
  }, [navigateNext]);

  return (
    <View style={styles.container}>
      {/* Tap anywhere on the full-screen splash video to skip directly to login */}
      <TouchableOpacity
        style={styles.fullTouchArea}
        activeOpacity={1}
        onPress={navigateNext}
      >
        {Platform.OS !== 'web' ? (
          <VideoView
            style={styles.video}
            player={player}
            contentFit="cover"
            nativeControls={false}
          />
        ) : (
          <Image
            source={require('../assets/Logo.png')}
            style={styles.fallbackImage}
            resizeMode="cover"
          />
        )}

        {/* Minimalist, subtle Skip control in safe top-right */}
        <View style={[styles.skipContainer, { top: Math.max(insets.top + 10, 24) }]}>
          <TouchableOpacity
            style={styles.skipButton}
            onPress={navigateNext}
            activeOpacity={0.65}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.skipText}>Skip</Text>
            <Ionicons name="chevron-forward" size={13} color="#94A3B8" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B14',
  },
  fullTouchArea: {
    flex: 1,
    width: width,
    height: height,
  },
  video: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: width,
    height: height,
  },
  fallbackImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: width,
    height: height,
  },
  skipContainer: {
    position: 'absolute',
    right: 18,
    zIndex: 10,
  },
  skipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  skipText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});
