import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { DarkTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider } from '../src/context/AuthContext';
import { configureNotifications } from '../src/services/notificationService';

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

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, string> | undefined;
      if (data?.documentId) {
        router.push(`/document/${data.documentId}`);
      } else {
        router.push('/(tabs)/reminders');
      }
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
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: '#040914' },
                animation: 'slide_from_right',
                animationDuration: 300,
                gestureEnabled: true,
              }}
            >
              <Stack.Screen name="index" options={{ animation: 'fade', animationDuration: 240 }} />
              <Stack.Screen name="login" options={{ animation: 'fade', animationDuration: 280 }} />
              <Stack.Screen name="forgot-password" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="(tabs)" options={{ animation: 'fade', animationDuration: 260 }} />
              <Stack.Screen
                name="category/[id]"
                options={{
                  presentation: 'transparentModal',
                  animation: 'none',
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              />
              <Stack.Screen
                name="document/[id]"
                options={{ animation: 'fade_from_bottom', animationDuration: 300 }}
              />
              <Stack.Screen name="security/recovery" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="security/two-factor" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="security/sessions" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="+not-found" options={{ animation: 'fade' }} />
            </Stack>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
