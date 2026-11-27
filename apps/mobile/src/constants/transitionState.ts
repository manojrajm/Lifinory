import { Extrapolation, interpolate, makeMutable } from 'react-native-reanimated';
import Transition, { type ScreenTransitionConfig } from 'react-native-screen-transitions';

/**
 * Shared mutable boundary ID tracking the currently tapped Vault Category card.
 */
export const categoryZoomId = makeMutable<string | null>(null);

export const slideFromRightOptions: ScreenTransitionConfig = {
  gestureEnabled: true,
  gestureDirection: 'horizontal',
  screenStyleInterpolator: ({ progress, layouts: { screen } }) => {
    'worklet';
    const x = interpolate(progress, [0, 1, 2], [screen.width, 0, -screen.width * 0.25]);
    const opacity = interpolate(progress, [0, 1, 2], [0.4, 1, 0.7], Extrapolation.CLAMP);
    return {
      content: {
        style: {
          transform: [{ translateX: x }],
          opacity,
        },
      },
    };
  },
  transitionSpec: {
    open: Transition.Specs.DefaultSpec,
    close: Transition.Specs.DefaultSpec,
  },
};

export const fadeScreenOptions: ScreenTransitionConfig = {
  gestureEnabled: false,
  screenStyleInterpolator: ({ progress }) => {
    'worklet';
    const opacity = interpolate(progress, [0, 1, 2], [0, 1, 0.85], Extrapolation.CLAMP);
    return {
      content: {
        style: { opacity },
      },
    };
  },
  transitionSpec: {
    open: Transition.Specs.DefaultSpec,
    close: Transition.Specs.DefaultSpec,
  },
};

export const categoryZoomOptions: ScreenTransitionConfig = {
  gestureEnabled: true,
  gestureDirection: ['horizontal', 'vertical'],
  transitionSpec: {
    open: { stiffness: 360, damping: 36, mass: 1 },
    close: { stiffness: 420, damping: 38, mass: 1 },
  },
  screenStyleInterpolator: ({ bounds, active, focused, transitionProgress }) => {
    'worklet';
    const id = categoryZoomId.value;
    if (!id) {
      return {};
    }
    const zoomStyles = bounds(id).navigation.zoom({
      borderRadius: 36,
      backgroundScale: 0.94,
      backdropColor: '#02060E',
      backdropOpacity: 0.55,
      keepFocusedVisible: true,
    });

    if (
      focused &&
      !active.animating &&
      !active.closing &&
      active.gesture.dragging === 0 &&
      transitionProgress >= 0.999
    ) {
      const settledContent =
        zoomStyles.content && 'style' in zoomStyles.content
          ? {
              ...zoomStyles.content,
              style: {
                ...zoomStyles.content.style,
                borderRadius: 0,
              },
            }
          : zoomStyles.content;

      return {
        ...zoomStyles,
        clip: undefined,
        content: settledContent,
      };
    }

    return zoomStyles;
  },
};

export const uploadSheetOptions: ScreenTransitionConfig = {
  snapPoints: [0.56, 1.0],
  initialSnapIndex: 0,
  gestureEnabled: true,
  gestureDirection: 'vertical',
  sheetScrollGestureBehavior: 'expand-and-collapse',
  sheetSnapBehavior: 'continuous',
  backdropBehavior: 'dismiss',
  transitionSpec: {
    open: { stiffness: 210, damping: 28, mass: 1.15 },
    expand: { stiffness: 220, damping: 28, mass: 1.1 },
    collapse: { stiffness: 240, damping: 30, mass: 1.0 },
    close: { stiffness: 260, damping: 30, mass: 1.0 },
  },
  screenStyleInterpolator: ({ progress, focused, layouts: { screen } }) => {
    'worklet';
    if (!focused) {
      const bgScale = interpolate(
        progress,
        [1, 1.56, 2],
        [1, 0.97, 0.94],
        Extrapolation.CLAMP
      );
      return {
        content: {
          style: {
            transform: [{ scale: bgScale }],
          },
        },
      };
    }

    const translateY = interpolate(
      progress,
      [0, 1],
      [screen.height, 0],
      Extrapolation.CLAMP
    );
    const radius = interpolate(
      progress,
      [0.56, 0.95, 1],
      [28, 12, 0],
      Extrapolation.CLAMP
    );
    const backdropOpacity = interpolate(
      progress,
      [0, 0.56, 1],
      [0, 0.58, 0.78],
      Extrapolation.CLAMP
    );

    return {
      backdrop: {
        style: {
          backgroundColor: '#02060E',
          opacity: backdropOpacity,
        },
      },
      content: {
        style: {
          transform: [{ translateY }],
          borderTopLeftRadius: radius,
          borderTopRightRadius: radius,
          overflow: 'hidden',
        },
      },
    };
  },
};
