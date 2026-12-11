const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { create, act } = require('react-test-renderer');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const OUTINGS_KEY = '@splitsubs/outings/v1';
const THEME_KEY = '@splitsubs/appearance/v1';
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};

function loadTS(relative, mocks = {}) {
  const filename = path.resolve(__dirname, '..', relative);
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = module.paths;
  loaded.require = id => Object.hasOwn(mocks, id) ? mocks[id] : module.require(id);
  loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, filename);
  return loaded.exports;
}

function memoryStorage(entries = []) {
  const data = new Map(entries);
  const control = { readsFail: 0, writesFail: 0, activeWrites: 0, maximumActiveWrites: 0, writes: [], beforeRead: null, beforeWrite: null };
  const api = {
    async getItem(key) {
      if (control.beforeRead) await control.beforeRead(key);
      if (control.readsFail > 0) { control.readsFail--; throw new Error('storage unavailable'); }
      return data.get(key) ?? null;
    },
    async setItem(key, value) {
      control.activeWrites++;
      control.maximumActiveWrites = Math.max(control.maximumActiveWrites, control.activeWrites);
      control.writes.push({ key, value });
      try {
        if (control.beforeWrite) await control.beforeWrite(key, value);
        if (control.writesFail > 0) { control.writesFail--; throw new Error('disk full'); }
        data.set(key, value);
      } finally { control.activeWrites--; }
    },
    async removeItem(key) { data.delete(key); },
  };
  return { api, data, control };
}

const fixture = overrides => ({
  id: 'meal-1', title: 'Comida del domingo', date: '2026-09-20', mode: 'equal', createdAt: '2026-09-20T18:00:00.000Z',
  participants: [{ id: 'ana', name: 'Ana' }, { id: 'bea', name: 'Bea' }],
  items: [{ id: 'lomo', name: 'Lomo saltado', quantity: 2, totalCents: 7001, participantIds: [] }],
  ...overrides,
});
const ledger = outings => JSON.stringify({ version: 1, outings });
const model = loadTS('src/outings/model.ts');

async function mountStore(t, storage) {
  const { useOutings } = loadTS('src/outings/store.ts', { '@react-native-async-storage/async-storage': storage.api, './model': model });
  let latest;
  let renderer;
  function Probe() { latest = useOutings(); return null; }
  await act(async () => { renderer = create(React.createElement(Probe)); });
  const harness = { get value() { return latest; }, unmount: async () => { if (renderer) { await act(async () => renderer.unmount()); renderer = null; } } };
  t.after(harness.unmount);
  return harness;
}

test('outing store commits complete records, reloads them and persists deletion', async t => {
  const storage = memoryStorage();
  const first = await mountStore(t, storage);
  assert.equal(first.value.ready, true);
  assert.deepEqual(first.value.outings, []);
  assert.equal(storage.control.writes.length, 0, 'hydration must not overwrite storage');
  const meal = fixture({ receiptUri: 'file:///receipt.jpg', receiptText: '2 LOMO 70.01', participants: [
    { id: 'ana', name: 'Ana', paidAt: '2026-09-21T03:30:00.000Z' },
    { id: 'bea', name: 'Bea', dueDate: '2026-09-26' },
  ] });
  await act(async () => first.value.save(meal));
  assert.deepEqual(first.value.outings, [meal]);
  assert.deepEqual(JSON.parse(storage.data.get(OUTINGS_KEY)), { version: 1, outings: [meal] });
  await first.unmount();
  const restored = await mountStore(t, storage);
  assert.deepEqual(restored.value.outings, [meal]);
  await act(async () => restored.value.remove(meal.id));
  assert.deepEqual(restored.value.outings, []);
  assert.deepEqual(JSON.parse(storage.data.get(OUTINGS_KEY)).outings, []);
});

test('outing store serializes concurrent edits against the latest successful state', async t => {
  const storage = memoryStorage([[OUTINGS_KEY, ledger([fixture()])]]);
  const store = await mountStore(t, storage);
  const gate = deferred();
  storage.control.beforeWrite = async () => { if (storage.control.writes.length === 1) await gate.promise; };
  await act(async () => {
    const payment = store.value.update(items => items.map(item => ({ ...item, participants: item.participants.map(person => person.id === 'ana' ? { ...person, paidAt: '2026-09-20T18:30:00.000Z' } : person) })));
    const date = store.value.update(items => items.map(item => ({ ...item, participants: item.participants.map(person => person.id === 'bea' ? { ...person, dueDate: '2026-09-28' } : person) })));
    await flush();
    assert.equal(storage.control.writes.length, 1, 'second edit waits for first persistence');
    assert.equal(store.value.outings[0].participants[0].paidAt, undefined, 'UI must not claim uncommitted payment');
    gate.resolve();
    await Promise.all([payment, date]);
  });
  const [ana, bea] = store.value.outings[0].participants;
  assert.equal(ana.paidAt, '2026-09-20T18:30:00.000Z');
  assert.equal(bea.dueDate, '2026-09-28');
  assert.equal(storage.control.maximumActiveWrites, 1);
  assert.deepEqual(JSON.parse(storage.data.get(OUTINGS_KEY)).outings, store.value.outings);
});

test('failed outing write changes neither ledger nor UI and the next queued edit still works', async t => {
  const original = fixture();
  const storage = memoryStorage([[OUTINGS_KEY, ledger([original])]]);
  const store = await mountStore(t, storage);
  storage.control.writesFail = 1;
  await act(async () => {
    const failed = assert.rejects(store.value.save({ ...original, title: 'Not saved' }), /disk full/);
    const next = store.value.update(items => items.map(item => ({ ...item, participants: item.participants.map(person => person.id === 'bea' ? { ...person, dueDate: '2026-09-29' } : person) })));
    await Promise.all([failed, next]);
  });
  assert.equal(store.value.outings[0].title, original.title);
  assert.equal(store.value.outings[0].participants[1].dueDate, '2026-09-29');
  assert.deepEqual(JSON.parse(storage.data.get(OUTINGS_KEY)).outings, store.value.outings);
  assert.equal(storage.control.maximumActiveWrites, 1);
});

test('unreadable, malformed or duplicate saved outings are retained and writes are blocked', async t => {
  for (const [label, raw, failRead] of [
    ['read failure', ledger([fixture()]), true],
    ['invalid JSON', '{damaged', false],
    ['unknown version', JSON.stringify({ version: 20, outings: [] }), false],
    ['invalid record', ledger([null]), false],
    ['duplicate identifiers', ledger([fixture(), fixture()]), false],
  ]) {
    const storage = memoryStorage([[OUTINGS_KEY, raw]]);
    storage.control.readsFail = failRead ? 1 : 0;
    const store = await mountStore(t, storage);
    assert.equal(store.value.ready, true, label);
    assert.match(store.value.error, /conservaron/, label);
    await act(async () => { await assert.rejects(store.value.save(fixture({ id: 'replacement' })), /carguen correctamente/); });
    assert.equal(storage.data.get(OUTINGS_KEY), raw, label);
    assert.equal(storage.control.writes.length, 0, label);
    await store.unmount();
  }
});

test('invalid updates are rejected before writing and do not poison later store operations', async t => {
  const storage = memoryStorage([[OUTINGS_KEY, ledger([fixture()])]]);
  const store = await mountStore(t, storage);
  await act(async () => {
    await assert.rejects(store.value.update(items => [...items, items[0]]), /mismo identificador/);
    await assert.rejects(store.value.save(fixture({ title: '' })), /nombre/);
  });
  assert.equal(storage.control.writes.length, 0);
  assert.equal(store.value.outings.length, 1);
  await act(async () => store.value.save(fixture({ title: 'Updated safely' })));
  assert.equal(store.value.outings[0].title, 'Updated safely');
});

function nativeAppearance(initial = 'light') {
  let system = initial;
  let override = null;
  const listeners = new Set();
  const calls = [];
  const alerts = [];
  const emit = () => listeners.forEach(listener => listener());
  const mock = {
    View: 'View', Text: 'Text',
    Alert: { alert: (...args) => alerts.push(args) },
    Appearance: { setColorScheme: mode => { override = mode === 'unspecified' ? null : mode; calls.push(mode); emit(); } },
    useColorScheme: () => React.useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener); }, () => override ?? system),
  };
  return { mock, calls, alerts, setSystem: value => { system = value; emit(); } };
}

async function mountTheme(t, storage, native) {
  const theme = loadTS('src/theme.tsx', { '@react-native-async-storage/async-storage': storage.api, 'react-native': native.mock, 'expo-status-bar': { StatusBar: 'StatusBar' } });
  let latest;
  let renderer;
  function Probe() { latest = theme.useTheme(); return React.createElement('ThemeProbe', { mode: latest.mode }); }
  await act(async () => { renderer = create(React.createElement(theme.ThemeProvider, null, React.createElement(Probe))); });
  const harness = { get value() { return latest; }, get renderer() { return renderer; }, unmount: async () => { if (renderer) { await act(async () => renderer.unmount()); renderer = null; } } };
  t.after(harness.unmount);
  return harness;
}

test('theme hydrates saved dark mode, updates status bar and restores a saved light choice', async t => {
  const storage = memoryStorage([[THEME_KEY, 'dark']]);
  const native = nativeAppearance('light');
  const dark = await mountTheme(t, storage, native);
  assert.equal(dark.value.mode, 'dark');
  assert.equal(dark.value.isDark, true);
  assert.equal(dark.renderer.root.findByType('StatusBar').props.style, 'light');
  assert.equal(native.calls.at(-1), 'dark');
  const darkBackground = dark.value.colors.bg;
  await act(async () => { dark.value.setMode('light'); await flush(); });
  assert.equal(dark.value.isDark, false);
  assert.notEqual(dark.value.colors.bg, darkBackground);
  assert.equal(dark.renderer.root.findByType('StatusBar').props.style, 'dark');
  assert.equal(storage.data.get(THEME_KEY), 'light');
  await dark.unmount();
  assert.equal(native.calls.at(-1), 'unspecified', 'unmount releases native appearance override');
  const restored = await mountTheme(t, storage, native);
  assert.equal(restored.value.mode, 'light');
  assert.equal(restored.value.isDark, false);
});

test('automatic theme follows device changes while explicit selection stays fixed', async t => {
  const storage = memoryStorage();
  const native = nativeAppearance('light');
  const app = await mountTheme(t, storage, native);
  assert.equal(app.value.mode, 'system');
  await act(async () => native.setSystem('dark'));
  assert.equal(app.value.isDark, true);
  await act(async () => { app.value.setMode('light'); await flush(); });
  await act(async () => native.setSystem('dark'));
  assert.equal(app.value.isDark, false);
  await act(async () => { app.value.setMode('system'); await flush(); });
  assert.equal(app.value.isDark, true);
  assert.equal(native.calls.at(-1), 'unspecified');
  assert.equal(storage.data.get(THEME_KEY), 'system');
  await act(async () => native.setSystem('light'));
  assert.equal(app.value.isDark, false);
});

test('rapid theme choices persist in order and the last choice survives restart', async t => {
  const storage = memoryStorage();
  const native = nativeAppearance('light');
  const app = await mountTheme(t, storage, native);
  const gate = deferred();
  storage.control.beforeWrite = async () => { if (storage.control.writes.length === 1) await gate.promise; };
  await act(async () => {
    app.value.setMode('dark');
    app.value.setMode('light');
    app.value.setMode('system');
    await flush();
    assert.equal(storage.control.writes.length, 1);
    gate.resolve();
    await flush();
  });
  assert.deepEqual(storage.control.writes.map(write => write.value), ['dark', 'light', 'system']);
  assert.equal(storage.control.maximumActiveWrites, 1);
  assert.equal(storage.data.get(THEME_KEY), 'system');
  await app.unmount();
  const restored = await mountTheme(t, storage, native);
  assert.equal(restored.value.mode, 'system');
});

test('theme write failure is disclosed, remains usable and permits a later successful save', async t => {
  const storage = memoryStorage([[THEME_KEY, 'light']]);
  const native = nativeAppearance('light');
  const app = await mountTheme(t, storage, native);
  storage.control.writesFail = 1;
  await act(async () => { app.value.setMode('dark'); await flush(); });
  assert.equal(app.value.isDark, true);
  assert.equal(storage.data.get(THEME_KEY), 'light');
  assert.ok(native.alerts.some(args => /no pudimos guardarlo/.test(args[1])));
  await act(async () => { app.value.setMode('system'); await flush(); });
  assert.equal(storage.data.get(THEME_KEY), 'system');
  assert.equal(app.value.mode, 'system');
});

test('theme read failure falls back to device appearance without overwriting preference', async t => {
  const storage = memoryStorage([[THEME_KEY, 'light']]);
  storage.control.readsFail = 1;
  const native = nativeAppearance('dark');
  const app = await mountTheme(t, storage, native);
  assert.equal(app.value.mode, 'system');
  assert.equal(app.value.isDark, true);
  assert.equal(storage.data.get(THEME_KEY), 'light');
  assert.equal(storage.control.writes.length, 0);
  assert.ok(native.alerts.some(args => /recuperar el tema/.test(args[1])));
});
