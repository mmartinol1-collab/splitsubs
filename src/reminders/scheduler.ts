export type Reminder = {
  identifier: string; title: string; body: string; date: Date;
  data: Record<string, string>;
};
export type ScheduledReminder = { identifier: string; fingerprint?: string; fireAt?: number; legacy?: boolean };
export type ReminderHistory = Record<string, { fireAt: number }>;
export type ReminderPort = {
  list(): Promise<ScheduledReminder[]>;
  cancel(identifier: string): Promise<void>;
  schedule(reminder: Reminder, fingerprint: string): Promise<void>;
  readHistory(): Promise<ReminderHistory>;
  writeHistory(history: ReminderHistory): Promise<void>;
};

const owned = (item: ScheduledReminder) => item.identifier.startsWith('splitsubs-') || item.legacy;
const fingerprintOf = (item: Reminder) => JSON.stringify([item.title, item.body, item.data]);

/** Only reconcile our own notifications. A consumed past reminder is never
 * re-created just because an overdue date was recalculated on app launch. */
export async function syncReminders(port: ReminderPort, candidates: Reminder[], enabled: boolean, now = Date.now()) {
  const desired = new Map(candidates.map(item => [item.identifier, item]));
  const scheduled = await port.list();
  if (!enabled) {
    const ours = scheduled.filter(owned);
    for (const item of ours) await port.cancel(item.identifier);
    // Disabling must work even when the bookkeeping file is damaged.
    let previous: ReminderHistory;
    try { previous = await port.readHistory(); } catch { return { scheduled: 0, deferred: 0 }; }
    for (const item of ours) delete previous[item.identifier];
    for (const id of Object.keys(previous)) if (!desired.has(id) || previous[id].fireAt > now) delete previous[id];
    await port.writeHistory(previous);
    return { scheduled: 0, deferred: 0 };
  }
  const history = await port.readHistory();
  for (const id of Object.keys(history)) if (!desired.has(id)) delete history[id];
  const existing = new Map(scheduled.filter(owned).map(item => [item.identifier, item]));
  for (const item of existing.values()) {
    const candidate = desired.get(item.identifier);
    if (candidate && !history[item.identifier]) {
      // Native metadata repairs bookkeeping after a partial storage failure.
      history[item.identifier] = { fireAt: item.fireAt ?? candidate.date.getTime() };
    }
  }
  const pending = [...desired.values()].filter(item =>
    existing.has(item.identifier) || !history[item.identifier] || history[item.identifier].fireAt > now
  ).sort((a, b) => a.date.getTime() - b.date.getTime() || a.identifier.localeCompare(b.identifier));
  // Leave headroom under iOS's 64 pending local-notification limit.
  const capacity = Math.max(0, 60 - scheduled.filter(item => !owned(item)).length);
  const chosen = new Map(pending.slice(0, capacity).map(item => [item.identifier, item]));
  for (const item of existing.values()) {
    const next = chosen.get(item.identifier);
    if (!next || item.fingerprint !== fingerprintOf(next)) {
      await port.cancel(item.identifier);
      existing.delete(item.identifier);
      // Cancellation is not delivery, including a disabled reminder whose date
      // has passed while the process was asleep.
      delete history[item.identifier];
    }
  }
  await port.writeHistory(history);
  for (const item of chosen.values()) {
    if (existing.has(item.identifier)) continue;
    const next = { ...item, date: new Date(Math.max(now + 1000, item.date.getTime())) };
    await port.schedule(next, fingerprintOf(item));
    history[item.identifier] = { fireAt: next.date.getTime() };
    await port.writeHistory(history);
  }
  return { scheduled: chosen.size, deferred: Math.max(0, pending.length - capacity) };
}
