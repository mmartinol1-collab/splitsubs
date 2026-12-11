import type { Reminder } from './scheduler';

// A static PWA cannot reliably schedule local notifications while it is closed.
// Do not request browser permission or suggest that a timer is a delivery service.
export const WEB_REMINDER_MESSAGE = 'Las fechas de cobro están guardadas. En esta versión web debes abrir SplitSubs para consultar tus pendientes; todavía no enviamos avisos con la app cerrada.';

export async function requestReminderPermission(): Promise<boolean> {
  return false;
}

export async function reconcileReminders(_candidates: Reminder[], enabled: boolean): Promise<string | null> {
  return enabled ? WEB_REMINDER_MESSAGE : null;
}
