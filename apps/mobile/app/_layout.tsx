import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { DarkTheme, ThemeProvider, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Transition from 'react-native-screen-transitions';
import { BlankStack } from 'react-native-screen-transitions/expo-router';
import { AuthProvider } from '../src/context/AuthContext';
import { configureNotifications } from '../src/services/notificationService';
import {
  categoryZoomOptions,
  fadeScreenOptions,
  slideFromRightOptions,
  uploadSheetOptions,
} from '../src/constants/transitionState';

const LifnoryNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: '#38BDF8',
    background: '#040914',
    card: '#040914',
    text: '#FFFFFF',
    border: '#162844',
  },
};

function NotificationNavigationBridge() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'web') return;
    configureNotifications();

    const routeFromData = (data: Record<string, string> | undefined) => {
      if (!data) return;
      if (data.targetRoute) {
        router.push(data.targetRoute as any);
      } else if (data.documentId) {
        router.push(`/document/${data.documentId}`);
      } else {
        router.push('/(tabs)/reminders');
      }
    };

    Notifications.getLastNotificationResponseAsync()
      .then((initialResponse) => {
        if (initialResponse) {
          routeFromData(
            initialResponse.notification.request.content.data as Record<string, string> | undefined
          );
        }
      })
      .catch(() => {});

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, string> | undefined;
      routeFromData(data);
    });

    return () => sub.remove();
  }, [router]);

  return null;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#040914' }}>
      <SafeAreaProvider style={{ backgroundColor: '#040914' }}>
        <ThemeProvider value={LifnoryNavTheme}>
          <AuthProvider>
            <StatusBar style="light" />
            <NotificationNavigationBridge />
            <BlankStack screenOptions={slideFromRightOptions}>
              <BlankStack.Screen name="index" options={fadeScreenOptions} />
              <BlankStack.Screen name="login" options={fadeScreenOptions} />
              <BlankStack.Screen name="register" options={slideFromRightOptions} />
              <BlankStack.Screen name="forgot-password" options={slideFromRightOptions} />
              <BlankStack.Screen name="(tabs)" options={fadeScreenOptions} />
              <BlankStack.Screen name="upload-sheet" options={uploadSheetOptions} />
              <BlankStack.Screen name="category/[id]" options={categoryZoomOptions} />
              <BlankStack.Screen name="circle/handover/[id]" options={slideFromRightOptions} />
              <BlankStack.Screen
                name="document/[id]"
                options={{ ...Transition.Presets.SlideFromBottom() }}
              />
              <BlankStack.Screen name="security/recovery" options={slideFromRightOptions} />
              <BlankStack.Screen name="security/two-factor" options={slideFromRightOptions} />
              <BlankStack.Screen name="security/sessions" options={slideFromRightOptions} />
              <BlankStack.Screen name="security/shares" options={slideFromRightOptions} />
              <BlankStack.Screen name="security/audit" options={slideFromRightOptions} />
              <BlankStack.Screen name="+not-found" options={fadeScreenOptions} />
            </BlankStack>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
