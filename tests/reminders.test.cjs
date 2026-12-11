const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const filename = path.resolve(__dirname, '../src/reminders/scheduler.ts');
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = module.paths;
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const { syncReminders } = loaded.exports;
const NOW = new Date('2026-09-20T12:00:00Z').getTime();
function reminder(id = 'meal:ana', offset = 60000) {
  return { identifier: `splitsubs-${id}`, title: 'Almuerzo', body: 'Ana debe S/ 25.00', date: new Date(NOW + offset), data: { outingId: 'meal', personId: 'ana' } };
}
function fakePort() {
  const scheduled = new Map(); let history = {}; const cancelled = []; const created = [];
  return {
    scheduled, cancelled, created,
    port: {
      list: async () => [...scheduled.values()],
      cancel: async id => { cancelled.push(id); scheduled.delete(id); },
      schedule: async (item, fingerprint) => { created.push(item); scheduled.set(item.identifier, { identifier: item.identifier, fingerprint, fireAt: item.date.getTime() }); },
      readHistory: async () => structuredClone(history),
      writeHistory: async value => { history = structuredClone(value); },
    },
  };
}
test('subscriptions and meals coexist and repeated effects do not duplicate alarms', async () => {
  const { port, created, scheduled } = fakePort();
  const items = [reminder(), reminder('sub:netflix')];
  await syncReminders(port, items, true, NOW);
  await syncReminders(port, items, true, NOW + 500);
  assert.equal(created.length, 2); assert.equal(scheduled.size, 2);
});
test('mark paid or remove date cancels only that person, retaining unrelated alarms', async () => {
  const { port, scheduled, cancelled } = fakePort();
  scheduled.set('another-feature', { identifier: 'another-feature' });
  const ana = reminder(); const bob = reminder('meal:bob');
  await syncReminders(port, [ana, bob], true, NOW);
  await syncReminders(port, [bob], true, NOW);
  assert.deepEqual(cancelled, [ana.identifier]);
  assert.ok(scheduled.has('another-feature')); assert.ok(scheduled.has(bob.identifier));
});
test('editing amount updates content while changing due date replaces the old alarm', async () => {
  const { port, created, cancelled } = fakePort(); const first = reminder();
  await syncReminders(port, [first], true, NOW);
  await syncReminders(port, [{ ...first, body: 'Ana debe S/ 30.00' }], true, NOW);
  const changedDate = reminder('meal:ana:new-date', 100000);
  await syncReminders(port, [changedDate], true, NOW);
  assert.equal(cancelled.length, 2); assert.equal(created.length, 3);
  assert.equal(created[1].body, 'Ana debe S/ 30.00');
});
test('delivered overdue reminders do not repeat on reopening the app', async () => {
  const { port, scheduled, created } = fakePort(); const first = reminder();
  await syncReminders(port, [first], true, NOW);
  scheduled.clear(); // OS delivered the alarm.
  const tomorrow = NOW + 86400000;
  await syncReminders(port, [{ ...first, date: new Date(tomorrow + 60000) }], true, tomorrow);
  assert.equal(created.length, 1);
});
test('undo payment is allowed to schedule a reminder again', async () => {
  const { port, scheduled, created } = fakePort(); const first = reminder();
  await syncReminders(port, [first], true, NOW); scheduled.clear();
  await syncReminders(port, [], true, NOW + 120000);
  await syncReminders(port, [first], true, NOW + 120000);
  assert.equal(created.length, 2);
  assert.ok(created[1].date.getTime() > NOW + 120000);
});
test('disable and re-enable retains debt without confusing cancellation with delivery', async () => {
  const { port, created, scheduled } = fakePort(); const first = reminder();
  await syncReminders(port, [first], true, NOW);
  await syncReminders(port, [first], false, NOW + 1000);
  assert.equal(scheduled.size, 0);
  await syncReminders(port, [first], true, NOW + 120000);
  assert.equal(created.length, 2);
});
test('old subscription-only notifications migrate without leaving duplicate reminders', async () => {
  const { port, scheduled, cancelled } = fakePort();
  scheduled.set('legacy-random-id', { identifier: 'legacy-random-id', legacy: true });
  await syncReminders(port, [reminder('sub:netflix')], true, NOW);
  assert.deepEqual(cancelled, ['legacy-random-id']); assert.equal(scheduled.size, 1);
});
test('capacity schedules nearest first and replenishes after delivered alarms, without silently claiming all are scheduled', async () => {
  const { port, scheduled } = fakePort();
  const items = Array.from({ length: 65 }, (_, i) => reminder(String(i), (i + 1) * 60000)).reverse();
  const result = await syncReminders(port, items, true, NOW);
  assert.deepEqual(result, { scheduled: 60, deferred: 5 });
  assert.ok(scheduled.has('splitsubs-0')); assert.ok(!scheduled.has('splitsubs-64'));
  scheduled.delete('splitsubs-0');
  const next = await syncReminders(port, items, true, NOW + 61000);
  assert.equal(next.deferred, 4); assert.ok(scheduled.has('splitsubs-60'));
});
test('schedule failure surfaces to caller and can retry instead of recording false success', async () => {
  const { port, created } = fakePort(); const original = port.schedule;
  port.schedule = async () => { throw new Error('OS rejected'); };
  await assert.rejects(syncReminders(port, [reminder()], true, NOW), /OS rejected/);
  port.schedule = original;
  await syncReminders(port, [reminder()], true, NOW);
  assert.equal(created.length, 1);
});
test('turning reminders off works even when history cannot be read', async () => {
  const { port, scheduled } = fakePort();
  await syncReminders(port, [reminder()], true, NOW);
  port.readHistory = async () => { throw new Error('corrupt history'); };
  await syncReminders(port, [reminder()], false, NOW);
  assert.equal(scheduled.size, 0);
});
test('partial scheduling failure preserves first success so delivery does not repeat it', async () => {
  const { port, scheduled, created } = fakePort(); const original = port.schedule;
  const items = [reminder('a'), reminder('b')];
  port.schedule = async (item, fingerprint) => { if (item.identifier === 'splitsubs-b') throw new Error('OS full'); await original(item, fingerprint); };
  await assert.rejects(syncReminders(port, items, true, NOW));
  port.schedule = original;
  await syncReminders(port, items, true, NOW + 1000); scheduled.clear();
  await syncReminders(port, items.map(item => ({ ...item, date: new Date(NOW + 180000) })), true, NOW + 120000);
  assert.equal(created.length, 2);
});
test('native metadata restores a missing history after a successful schedule', async () => {
  const { port, scheduled, created } = fakePort(); const item = reminder();
  await syncReminders(port, [item], true, NOW);
  await port.writeHistory({});
  await syncReminders(port, [item], true, NOW + 1000);
  scheduled.clear();
  await syncReminders(port, [{ ...item, date: new Date(NOW + 180000) }], true, NOW + 120000);
  assert.equal(created.length, 1);
});
