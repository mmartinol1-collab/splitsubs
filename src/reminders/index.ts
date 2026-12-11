import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Reminder, ReminderHistory, ReminderPort, syncReminders } from './scheduler';

const KEY = '@splitsubs/reminders/v1';
const CHANNEL = 'cobros';
let queue: Promise<unknown> = Promise.resolve();
const port: ReminderPort = {
  list: async () => (await Notifications.getAllScheduledNotificationsAsync()).map(item => ({
    identifier: item.identifier,
    fingerprint: item.content.data?.splitsubsFingerprint as string | undefined,
    fireAt: typeof item.content.data?.splitsubsFireAt === 'number' ? item.content.data.splitsubsFireAt : undefined,
    legacy: !!item.content.data?.subscriptionId,
  })),
  cancel: id => Notifications.cancelScheduledNotificationAsync(id),
  schedule: async (item, fingerprint) => {
    await Notifications.scheduleNotificationAsync({
      identifier: item.identifier,
      content: { title: item.title, body: item.body, sound: 'default', data: { ...item.data, splitsubsFingerprint: fingerprint, splitsubsFireAt: item.date.getTime() } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.date, channelId: CHANNEL },
    });
  },
  readHistory: async () => {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as ReminderHistory;
    if (!data || typeof data !== 'object' || Array.isArray(data) || Object.values(data).some(item => !item || !Number.isFinite(item.fireAt))) {
      throw new Error('No se pudo leer el historial de recordatorios.');
    }
    return data;
  },
  writeHistory: history => AsyncStorage.setItem(KEY, JSON.stringify(history)),
};

async function channel() {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Cobros pendientes', importance: Notifications.AndroidImportance.HIGH, sound: 'default',
  });
}
function permitted(permission: Notifications.NotificationPermissionsStatus) {
  return permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}
export async function requestReminderPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await channel();
  const permission = await Notifications.getPermissionsAsync();
  return permitted(permission) || permitted(await Notifications.requestPermissionsAsync());
}

/** Serializing prevents an older async effect from reinstalling a paid debt. */
export function reconcileReminders(candidates: Reminder[], enabled: boolean): Promise<string | null> {
  const job = queue.then(async () => {
    if (Platform.OS === 'web') return enabled ? 'Los recordatorios se reciben en la aplicación Android o iOS.' : null;
    if (!enabled) { await syncReminders(port, candidates, false); return null; }
    await channel();
    const allowed = permitted(await Notifications.getPermissionsAsync());
    const result = await syncReminders(port, candidates, enabled && allowed);
    if (enabled && !allowed) return 'Las fechas están guardadas, pero faltan permisos para avisarte. Actívalos en los ajustes del teléfono.';
    if (result.deferred) return `Quedan ${result.deferred} avisos posteriores por programar. Abre la app de nuevo al pasar los primeros cobros para cargar los siguientes.`;
    return null;
  }).catch(() => 'Las cuentas están guardadas, pero no pudimos actualizar los avisos. Abre la aplicación de nuevo para reintentarlo.');
  queue = job;
  return job;
}
