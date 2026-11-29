import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import type { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';

type TabBarFn = NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>;
type CurvedTabBarProps = Parameters<TabBarFn>[0];

const TAB_BAR_BODY_HEIGHT = 64;
const FAB_SIZE = 56;
const NOTCH_RADIUS = 38;

/**
 * Generates an SVG path for a docked pill-shouldered bottom bar with a smooth
 * U-shaped cradle around the centered floating action button.
 */
function buildNotchedBarPath(width: number, height: number): string {
  const cx = width / 2;
  const cornerR = 22;
  const bottomR = 16;
  const notchWidthHalf = NOTCH_RADIUS + 20;
  const notchDepth = 36;

  const leftStart = cx - notchWidthHalf;
  const rightEnd = cx + notchWidthHalf;

  return [
    `M 0 ${cornerR}`,
    `Q 0 0 ${cornerR} 0`,
    `L ${leftStart} 0`,
    `C ${leftStart + 18} 0, ${cx - NOTCH_RADIUS} ${notchDepth}, ${cx} ${notchDepth}`,
    `C ${cx + NOTCH_RADIUS} ${notchDepth}, ${rightEnd - 18} 0, ${rightEnd} 0`,
    `L ${width - cornerR} 0`,
    `Q ${width} 0 ${width} ${cornerR}`,
    `L ${width} ${height - bottomR}`,
    `Q ${width} ${height} ${width - bottomR} ${height}`,
    `L ${bottomR} ${height}`,
    `Q 0 ${height} 0 ${height - bottomR}`,
    'Z',
  ].join(' ');
}

function getTabIcon(routeName: string, focused: boolean): keyof typeof Ionicons.glyphMap {
  switch (routeName) {
    case 'vault':
      return focused ? 'home' : 'home-outline';
    case 'reminders':
      return focused ? 'notifications' : 'notifications-outline';
    case 'circle':
      return focused ? 'people' : 'people-outline';
    case 'profile':
      return focused ? 'person' : 'person-outline';
    default:
      return 'ellipse-outline';
  }
}

export function CurvedTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: CurvedTabBarProps) {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { urgentReminderCount, unreadCircleCount } = useAuth();

  const horizontalMargin = 8;
  const barWidth = Math.max(280, windowWidth - horizontalMargin * 2);
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 8);
  const barHeight = TAB_BAR_BODY_HEIGHT;

  const svgPath = buildNotchedBarPath(barWidth, barHeight);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerWrapper,
        {
          paddingBottom: bottomInset,
          paddingHorizontal: horizontalMargin,
        },
      ]}
    >
      <View style={[styles.barContainer, { width: barWidth, height: barHeight }]}>
        {/* Curved Notched Vector Background */}
        <Svg width={barWidth} height={barHeight} style={StyleSheet.absoluteFill}>
          <Path
            d={svgPath}
            fill="#071226"
            stroke="rgba(56, 189, 248, 0.28)"
            strokeWidth={1.2}
          />
        </Svg>

        {/* Tab Items Row */}
        <View style={styles.tabRow}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === index;
            const isCenterUpload = route.name === 'upload';

            const onPress = () => {
              if (isCenterUpload) {
                router.push('/upload-sheet');
                return;
              }
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            };

            if (isCenterUpload) {
              return (
                <View key={route.key} style={styles.centerSlot}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Upload to Vault"
                    onPress={onPress}
                    activeOpacity={0.86}
                    style={styles.fabTouch}
                  >
                    <LinearGradient
                      colors={
                        isFocused
                          ? ['#60A5FA', '#0EA5E9', '#0284C7']
                          : ['#38BDF8', '#0284C7', '#0055D4']
                      }
                      start={{ x: 0.1, y: 0 }}
                      end={{ x: 0.9, y: 1 }}
                      style={styles.fabCircle}
                    >
                      <Ionicons name="add" size={29} color="#FFFFFF" />
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              );
            }

            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title || route.name;
            const tintColor = isFocused ? '#38BDF8' : '#64748B';

            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                onPress={onPress}
                activeOpacity={0.75}
                style={styles.tabSlot}
              >
                <View style={styles.iconWrap}>
                  <Ionicons
                    name={getTabIcon(route.name, isFocused)}
                    size={21}
                    color={tintColor}
                  />
                  {route.name === 'reminders' && urgentReminderCount > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {urgentReminderCount > 9 ? '9+' : urgentReminderCount}
                      </Text>
                    </View>
                  ) : null}
                  {route.name === 'circle' && unreadCircleCount > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {unreadCircleCount > 9 ? '9+' : unreadCircleCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.tabLabel, { color: tintColor }]} numberOfLines={1}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  barContainer: {
    position: 'relative',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 16,
  },
  tabRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  tabSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  iconWrap: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#071226',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 3,
  },
  centerSlot: {
    width: NOTCH_RADIUS * 2 + 8,
    alignItems: 'center',
    justifyContent: 'flex-start',
    height: '100%',
  },
  fabTouch: {
    marginTop: -(FAB_SIZE / 2) + 4,
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.55,
    shadowRadius: 14,
    elevation: 12,
  },
  fabCircle: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(186, 230, 253, 0.45)',
  },
});
