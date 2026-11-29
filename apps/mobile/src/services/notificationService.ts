import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import type { ReminderItem } from './api';

const ANDROID_CHANNEL_ID = 'lifnory-expiry-alerts';
const MAX_SCHEDULED_TRIGGERS = 45;

let handlerConfigured = false;

export function configureNotifications(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  configureNotifications();

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Vault Expiry & Compliance Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: '#38BDF8',
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;

    const req = await Notifications.requestPermissionsAsync();
    return req.status === 'granted';
  } catch {
    return false;
  }
}

export async function getNotificationPermissionGranted(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const res = await Notifications.getPermissionsAsync();
    return res.status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Synchronizes active Vault Reminders & Document Expiries into local device notifications
 * across 30d / 7d / 1d / Same-Day lead offsets without spamming email.
 */
export async function syncLocalReminderNotifications(items: ReminderItem[]): Promise<number> {
  if (Platform.OS === 'web') return 0;
  configureNotifications();

  try {
    const granted = await getNotificationPermissionGranted();
    if (!granted) return 0;

    await Notifications.cancelAllScheduledNotificationsAsync();

    const nowMs = Date.now();
    const candidates: {
      triggerDate: Date;
      title: string;
      body: string;
      data: Record<string, string>;
    }[] = [];

    for (const item of items) {
      if (item.status === 'COMPLETED' || item.status === 'SNOOZED') continue;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.dueDate)) continue;

      const [y, m, d] = item.dueDate.split('-').map(Number);
      const offsets = item.leadDays?.length ? item.leadDays : [30, 7, 1, 0];

      for (const offsetDays of offsets) {
        const triggerDate = new Date(
          y,
          m - 1,
          d - offsetDays,
          item.alertHour ?? 9,
          item.alertMinute ?? 0,
          0
        );

        if (triggerDate.getTime() <= nowMs + 15_000) continue;

        const urgencyLabel =
          offsetDays === 0
            ? 'Due today'
            : offsetDays === 1
            ? 'Due tomorrow'
            : `Due in ${offsetDays} days`;

        candidates.push({
          triggerDate,
          title: `LiFNORY Alert • ${item.title}`,
          body: `${urgencyLabel} (${item.dueDate}) • ${item.categoryName}`,
          data: {
            sourceType: item.sourceType,
            documentId: item.documentId || '',
            reminderId: item.reminderId || '',
          },
        });
      }
    }

    candidates.sort((a, b) => a.triggerDate.getTime() - b.triggerDate.getTime());
    const toSchedule = candidates.slice(0, MAX_SCHEDULED_TRIGGERS);

    for (const entry of toSchedule) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: entry.title,
          body: entry.body,
          data: entry.data,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: entry.triggerDate,
          channelId: Platform.OS === 'android' ? ANDROID_CHANNEL_ID : undefined,
        },
      });
    }

    return toSchedule.length;
  } catch {
    return 0;
  }
}

export async function registerForExpoPushToken(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    const granted = await ensureNotificationPermissions();
    if (!granted) return null;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId;

    const tokenRes = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    return tokenRes?.data || null;
  } catch {
    return null;
  }
}

export async function presentImmediateCircleNotification(
  title: string,
  body: string,
  data: Record<string, string>
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const granted = await ensureNotificationPermissions();
    if (!granted) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
        repeats: false,
        channelId: Platform.OS === 'android' ? ANDROID_CHANNEL_ID : undefined,
      },
    });
  } catch {
    // Non-fatal on simulators or restricted devices
  }
}

export async function triggerSamplePushPreview(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const ok = await ensureNotificationPermissions();
  if (!ok) return false;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'LiFNORY Vault Alert Active',
      body: 'Expiry reminders (30d, 7d, 1d, Same Day) are synced locally on this device.',
      data: { sourceType: 'TEST' },
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
      repeats: false,
      channelId: Platform.OS === 'android' ? ANDROID_CHANNEL_ID : undefined,
    },
  });
  return true;
}
