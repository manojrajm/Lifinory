import React, { useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  Platform,
  Image,
  Text,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAuth } from '../src/context/AuthContext';

const { width, height } = Dimensions.get('window');
const videoSource = require('../assets/splash.mp4');

export default function SplashScreenPureVideo() {
  const router = useRouter();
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

  // Video Player: single play, no loop
  const player = useVideoPlayer(videoSource, (p) => {
    try {
      p.loop = false;
      p.muted = true;
      p.play();
    } catch {
      // Fallback only if native video fails completely
      setTimeout(navigateNext, 3000);
    }
  });

  const handleSkip = useCallback(() => {
    try {
      player.pause();
    } catch {}
    void navigateNext();
  }, [navigateNext, player]);

  // Track playback to ensure the FULL video plays to the very end
  useEffect(() => {
    try {
      player.play();
    } catch {}

    // 1. Listen for playToEnd event (guarded: only fires after video actually ran)
    const endSub = player.addListener('playToEnd', () => {
      if (player.currentTime >= 9 || player.duration >= 9) {
        navigateNext();
      }
    });

    // 2. Continuous time tracker: when playback reaches the end of the 10.9s video
    const timeSub = player.addListener('timeUpdate', (payload) => {
      // splash.mp4 is 10.92s long
      if (payload.currentTime >= 10.6 || (player.duration > 0 && payload.currentTime >= player.duration - 0.2)) {
        navigateNext();
      }
    });

    return () => {
      endSub.remove();
      timeSub.remove();
    };
  }, [player, navigateNext]);

  return (
    <View style={styles.container}>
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
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Skip splash video"
        style={styles.skipButton}
        onPress={handleSkip}
        activeOpacity={0.8}
      >
        <Text style={styles.skipButtonText}>Skip</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B14',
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
  skipButton: {
    position: 'absolute',
    top: Platform.select({ ios: 58, android: 42, default: 28 }),
    right: 20,
    minWidth: 64,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(5, 15, 28, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.55)',
  },
  skipButtonText: {
    color: '#E0F2FE',
    fontSize: 14,
    fontWeight: '700',
  },
});
