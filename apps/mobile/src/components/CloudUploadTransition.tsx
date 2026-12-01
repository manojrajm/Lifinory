import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ZoomIn,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type CloudSyncStatus = 'idle' | 'uploading' | 'success' | 'error';

interface CloudUploadTransitionProps {
  status: CloudSyncStatus;
  progress: number;
  stageLabel: string;
  documentName: string;
  fileSizeLabel?: string;
  sha256Preview?: string;
  errorMessage?: string;
  onOpenViewer: () => void;
  onDone: () => void;
  onRetry: () => void;
  onBackToForm: () => void;
}

const RING_SIZE = 148;
const STROKE_WIDTH = 7;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const PIPELINE_STEPS = [
  { key: 'sign', label: 'Signing Pre-Authorized S3 Session', activeAt: 0, doneAt: 18 },
  { key: 'stream', label: 'Streaming Encrypted File to MinIO Cloud', activeAt: 18, doneAt: 94 },
  { key: 'seal', label: 'Verifying SHA-256 Seal & Activating', activeAt: 94, doneAt: 100 },
];

/**
 * Pro-level animated Cloud Update transition displayed while streaming to MinIO S3
 * and morphing into an emerald verification shield upon completion.
 */
export function CloudUploadTransition({
  status,
  progress,
  stageLabel,
  documentName,
  fileSizeLabel,
  sha256Preview,
  errorMessage,
  onOpenViewer,
  onDone,
  onRetry,
  onBackToForm,
}: CloudUploadTransitionProps) {
  const animatedProgress = useSharedValue(0);
  const pulse = useSharedValue(0);
  const floatY = useSharedValue(0);
  const successScale = useSharedValue(0.8);

  useEffect(() => {
    animatedProgress.value = withTiming(Math.max(0, Math.min(100, progress)), {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress]);

  useEffect(() => {
    if (status === 'uploading') {
      successScale.value = 0.8;
      pulse.value = withRepeat(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
      floatY.value = withRepeat(
        withTiming(-7, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
        -1,
        true
      );
    } else if (status === 'success') {
      pulse.value = withTiming(0, { duration: 300 });
      floatY.value = withTiming(0, { duration: 250 });
      successScale.value = withSpring(1, { damping: 12, stiffness: 190 });
    }
  }, [status]);

  const progressCircleProps = useAnimatedProps(() => {
    const offset = CIRCUMFERENCE * (1 - animatedProgress.value / 100);
    return {
      strokeDashoffset: offset,
    };
  });

  const outerPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.2]) }],
    opacity: interpolate(pulse.value, [0, 1], [0.45, 0.06]),
  }));

  const cloudIconFloatStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: status === 'uploading' ? floatY.value : 0 },
      { scale: status === 'success' ? successScale.value : 1 },
    ],
  }));

  if (status === 'idle') {
    return null;
  }

  const isSuccess = status === 'success';
  const isError = status === 'error';
  const ringStrokeColor = isSuccess ? '#22C55E' : isError ? '#EF4444' : '#38BDF8';

  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      exiting={FadeOut.duration(180)}
      style={styles.overlay}
    >
      <LinearGradient
        colors={['#040914', '#08152C', '#040914']}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View
        entering={ZoomIn.duration(280).springify().damping(20)}
        style={styles.centerStage}
      >
        {/* Orbital Halo + SVG Progress Ring + Cloud Core */}
        <View style={styles.ringStage}>
          {status === 'uploading' && (
            <Animated.View style={[styles.pulseRing, outerPulseStyle]} />
          )}
          {isSuccess && <View style={styles.successHalo} />}

          <Svg width={RING_SIZE} height={RING_SIZE} style={styles.svgRing}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              stroke="rgba(56, 189, 248, 0.14)"
              strokeWidth={STROKE_WIDTH}
              fill="none"
            />
            <AnimatedCircle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              stroke={ringStrokeColor}
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              animatedProps={progressCircleProps}
              fill="none"
              originX={RING_SIZE / 2}
              originY={RING_SIZE / 2}
              rotation={-90}
            />
          </Svg>

          <Animated.View
            style={[
              styles.coreCircle,
              isSuccess && styles.coreCircleSuccess,
              isError && styles.coreCircleError,
              cloudIconFloatStyle,
            ]}
          >
            <Ionicons
              name={
                isSuccess
                  ? 'cloud-done'
                  : isError
                  ? 'cloud-offline-outline'
                  : 'cloud-upload'
              }
              size={44}
              color={isSuccess ? '#4ADE80' : isError ? '#FCA5A5' : '#38BDF8'}
            />
          </Animated.View>
        </View>

        {/* Live Counter / Status Headline */}
        {status === 'uploading' && (
          <>
            <Text style={styles.pctCounter}>{Math.round(progress)}%</Text>
            <Text style={styles.stageTitle}>Syncing to Lifnory Cloud</Text>
            <Text style={styles.stageSubtitle} numberOfLines={1}>
              {stageLabel || 'Preparing sovereign stream...'}
            </Text>

            {/* 3-Stage Live Telemetry Checklist */}
            <View style={styles.telemetryBox}>
              {PIPELINE_STEPS.map((step) => {
                const isDone = progress >= step.doneAt;
                const isActive = !isDone && progress >= step.activeAt;
                return (
                  <View key={step.key} style={styles.telemetryRow}>
                    <View
                      style={[
                        styles.telemetryIcon,
                        isDone && styles.telemetryIconDone,
                        isActive && styles.telemetryIconActive,
                      ]}
                    >
                      {isDone ? (
                        <Ionicons name="checkmark" size={12} color="#052E16" />
                      ) : isActive ? (
                        <ActivityIndicator size={11} color="#38BDF8" />
                      ) : (
                        <View style={styles.idleDot} />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.telemetryText,
                        isDone && styles.telemetryTextDone,
                        isActive && styles.telemetryTextActive,
                      ]}
                    >
                      {step.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {isSuccess && (
          <Animated.View entering={FadeIn.duration(260)} style={styles.successBlock}>
            <View style={styles.cloudVerifiedPill}>
              <Ionicons name="shield-checkmark" size={13} color="#4ADE80" />
              <Text style={styles.cloudVerifiedText}>CLOUD VAULT SYNCED</Text>
            </View>

            <Text style={styles.stageTitle}>Secured in MinIO Cloud</Text>
            <Text style={styles.docSummaryText} numberOfLines={2}>
              "{documentName}"{fileSizeLabel ? ` • ${fileSizeLabel}` : ''}
            </Text>

            {sha256Preview ? (
              <View style={styles.shaPill}>
                <Ionicons name="finger-print" size={14} color="#4ADE80" />
                <Text style={styles.shaPillText} numberOfLines={1}>
                  SHA-256 Sealed • {sha256Preview.slice(0, 12)}...{sha256Preview.slice(-6)}
                </Text>
              </View>
            ) : null}

            <View style={styles.ctaCol}>
              <TouchableOpacity
                style={styles.primaryCtaWrap}
                onPress={onOpenViewer}
                activeOpacity={0.86}
              >
                <LinearGradient
                  colors={['#22B8FF', '#0284C7', '#0055D4']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryCtaGradient}
                >
                  <Ionicons name="eye-outline" size={19} color="#FFFFFF" />
                  <Text style={styles.primaryCtaText}>Open Vault Viewer</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryCtaBtn}
                onPress={onDone}
                activeOpacity={0.8}
              >
                <Text style={styles.secondaryCtaText}>Done</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {isError && (
          <Animated.View entering={FadeIn.duration(220)} style={styles.successBlock}>
            <Text style={styles.stageTitle}>Upload Could Not Finish</Text>
            <Text style={styles.errorDetailText}>
              {errorMessage || 'Could not complete direct-to-S3 stream.'}
            </Text>

            <View style={styles.ctaCol}>
              <TouchableOpacity
                style={styles.primaryCtaWrap}
                onPress={onRetry}
                activeOpacity={0.86}
              >
                <LinearGradient
                  colors={['#22B8FF', '#0284C7', '#0055D4']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryCtaGradient}
                >
                  <Ionicons name="refresh" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryCtaText}>Retry Cloud Upload</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryCtaBtn}
                onPress={onBackToForm}
                activeOpacity={0.8}
              >
                <Text style={styles.secondaryCtaText}>Back to Form</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  centerStage: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
  },
  ringStage: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  svgRing: {
    position: 'absolute',
  },
  pulseRing: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.4)',
  },
  successHalo: {
    position: 'absolute',
    width: RING_SIZE + 14,
    height: RING_SIZE + 14,
    borderRadius: (RING_SIZE + 14) / 2,
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.3)',
  },
  coreCircle: {
    width: 102,
    height: 102,
    borderRadius: 51,
    backgroundColor: 'rgba(11, 25, 52, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coreCircleSuccess: {
    backgroundColor: 'rgba(6, 40, 24, 0.92)',
    borderColor: 'rgba(74, 222, 128, 0.5)',
  },
  coreCircleError: {
    backgroundColor: 'rgba(60, 14, 22, 0.92)',
    borderColor: 'rgba(248, 113, 113, 0.5)',
  },
  pctCounter: {
    color: '#38BDF8',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  stageTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  stageSubtitle: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 22,
  },
  telemetryBox: {
    width: '100%',
    backgroundColor: 'rgba(10, 22, 46, 0.88)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.22)',
    gap: 13,
  },
  telemetryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  telemetryIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0F1F3D',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  telemetryIconActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
  },
  telemetryIconDone: {
    borderColor: '#4ADE80',
    backgroundColor: '#4ADE80',
  },
  idleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#475569',
  },
  telemetryText: {
    flex: 1,
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '600',
  },
  telemetryTextActive: {
    color: '#E2E8F0',
    fontWeight: '700',
  },
  telemetryTextDone: {
    color: '#86EFAC',
    fontWeight: '600',
  },
  successBlock: {
    width: '100%',
    alignItems: 'center',
  },
  cloudVerifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(20, 83, 45, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    marginBottom: 10,
  },
  cloudVerifiedText: {
    color: '#86EFAC',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  docSummaryText: {
    color: '#CBD5E1',
    fontSize: 13.5,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  shaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    backgroundColor: 'rgba(11, 23, 46, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.3)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  shaPillText: {
    color: '#4ADE80',
    fontSize: 11,
    fontWeight: '600',
  },
  errorDetailText: {
    color: '#FCA5A5',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  ctaCol: {
    width: '100%',
    gap: 10,
    marginTop: 22,
  },
  primaryCtaWrap: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.36,
    shadowRadius: 14,
    elevation: 6,
  },
  primaryCtaGradient: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  secondaryCtaBtn: {
    width: '100%',
    height: 46,
    borderRadius: 13,
    backgroundColor: 'rgba(15, 28, 52, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryCtaText: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '700',
  },
});
