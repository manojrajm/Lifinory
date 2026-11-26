import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { CATEGORY_IMAGES } from '../constants/categories';

export interface OriginRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CategoryZoomPayload {
  id: string;
  slug: string;
  name: string;
  originRect: OriginRect;
}

interface HeroZoomContextType {
  launchCategoryZoom: (payload: CategoryZoomPayload) => void;
}

const HeroZoomContext = createContext<HeroZoomContextType>({
  launchCategoryZoom: () => {},
});

const TARGET_HERO_HEIGHT = 265;

export const HeroZoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();

  const [activeZoom, setActiveZoom] = useState<CategoryZoomPayload | null>(null);
  const animProgress = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const isAnimatingRef = useRef(false);

  const launchCategoryZoom = useCallback(
    (payload: CategoryZoomPayload) => {
      if (isAnimatingRef.current) return;
      isAnimatingRef.current = true;

      setActiveZoom(payload);
      animProgress.setValue(0);
      overlayOpacity.setValue(1);
      backdropOpacity.setValue(0);

      // Push category route mid-flight once dark #050B16 backdrop is fully opaque
      const navTimer = setTimeout(() => {
        router.push({
          pathname: '/category/[id]',
          params: {
            id: payload.id,
            slug: payload.slug,
            name: payload.name,
            heroZoom: '1',
          },
        });
      }, 310);

      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(animProgress, {
          toValue: 1,
          duration: 520,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Hold briefly at full hero size, then smoothly cross-fade onto screen underneath
        Animated.parallel([
          Animated.timing(overlayOpacity, {
            toValue: 0,
            duration: 220,
            delay: 80,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(backdropOpacity, {
            toValue: 0,
            duration: 220,
            delay: 80,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]).start(() => {
          clearTimeout(navTimer);
          setActiveZoom(null);
          isAnimatingRef.current = false;
        });
      });
    },
    [animProgress, backdropOpacity, overlayOpacity, router]
  );

  const renderOverlay = () => {
    if (!activeZoom) return null;

    const { originRect, slug, name } = activeZoom;
    const tw = Math.max(320, screenWidth);
    const th = TARGET_HERO_HEIGHT;

    const originCenterX = originRect.x + originRect.width / 2;
    const originCenterY = originRect.y + originRect.height / 2;
    const targetCenterX = tw / 2;
    const targetCenterY = th / 2;

    const startTranslateX = originCenterX - targetCenterX;
    const startTranslateY = originCenterY - targetCenterY;
    const startScaleX = Math.max(0.15, originRect.width / tw);
    const startScaleY = Math.max(0.15, originRect.height / th);

    const translateX = animProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [startTranslateX, 0],
    });
    const translateY = animProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [startTranslateY, 0],
    });
    const scaleX = animProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [startScaleX, 1],
    });
    const scaleY = animProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [startScaleY, 1],
    });
    const titleOpacity = animProgress.interpolate({
      inputRange: [0, 0.55, 1],
      outputRange: [1, 0.35, 0],
    });

    const source = CATEGORY_IMAGES[slug.toLowerCase()] || require('../../assets/Cards/Finance.jpeg');

    return (
      <View pointerEvents="none" style={styles.portalRoot}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]} />
        <Animated.View
          style={[
            styles.morphBox,
            {
              width: tw,
              height: th,
              opacity: overlayOpacity,
              transform: [{ translateX }, { translateY }, { scaleX }, { scaleY }],
            },
          ]}
        >
          <Image
            source={source}
            fadeDuration={0}
            resizeMode="cover"
            style={styles.morphImg}
          />
          <LinearGradient
            colors={[
              'rgba(5, 11, 22, 0.68)',
              'rgba(5, 11, 22, 0.2)',
              'rgba(5, 11, 22, 0.8)',
              '#050B16',
            ]}
            locations={[0, 0.36, 0.78, 1]}
            style={styles.fillLayer}
          />
          <Animated.View style={[styles.labelWrap, { opacity: titleOpacity }]}>
            <Text style={styles.morphTitle} numberOfLines={2}>
              {name}
            </Text>
          </Animated.View>
        </Animated.View>
      </View>
    );
  };

  return (
    <HeroZoomContext.Provider value={{ launchCategoryZoom }}>
      {children}
      {renderOverlay()}
    </HeroZoomContext.Provider>
  );
};

export const useHeroZoom = () => useContext(HeroZoomContext);

const styles = StyleSheet.create({
  portalRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    elevation: 999,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#050B16',
  },
  morphBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
    borderRadius: 16,
    justifyContent: 'flex-end',
    padding: 18,
  },
  morphImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  fillLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  labelWrap: {
    justifyContent: 'flex-end',
  },
  morphTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
});
