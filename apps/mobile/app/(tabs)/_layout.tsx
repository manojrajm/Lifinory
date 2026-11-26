import React from 'react';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CurvedTabBar } from '../../src/components/CurvedTabBar';

export default function TabLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          sceneStyle: { backgroundColor: '#040914' },
        }}
        tabBar={(props) => <CurvedTabBar {...props} />}
      >
        <Tabs.Screen name="vault" options={{ title: 'Vault' }} />
        <Tabs.Screen name="reminders" options={{ title: 'Reminders' }} />
        <Tabs.Screen name="upload" options={{ title: 'Upload' }} />
        <Tabs.Screen name="circle" options={{ title: 'Circle' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </>
  );
}
