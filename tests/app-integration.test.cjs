const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { create, act } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const DATA_KEY = '@splitsubs/data/v1';
const ACCOUNT_KEY = '@splitsubs/account/v1';
const OUTINGS_KEY = '@splitsubs/outings/v1';
const account = () => ({ name: 'Ana Test', email: 'ana@example.test', password: 'local-test-only', avatar: '🌸' });
const appData = (dueDate = '2026-12-15') => ({
  name: 'Ana Test', email: 'ana@example.test', avatar: '🌸', loggedIn: true, notificationsEnabled: true,
  subscriptions: [{
    id: 'custom-subscription', name: 'Servicio guardado', icon: 'S', color: '#6558E8', total: 48.50,
    dueDate, code: 'SUB-SAVED', role: 'Administrador',
    members: [{ id: 'ana', name: 'Ana Test', initials: 'AT', amount: 48.50, dueDate: '2026-12-15', status: 'pending' }],
    history: [{ id: 'historic-payment', memberName: 'Ana Test', amount: 48.50, paidAt: '2026-08-15T19:00:00.000Z' }],
  }],
});
const outing = () => ({
  id: 'meal-1', title: 'Almuerzo guardado', date: '2026-09-20', mode: 'equal', createdAt: '2026-09-20T18:00:00.000Z',
  participants: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bea' }],
  items: [{ id: 'one', name: 'Lomo saltado', quantity: 2, totalCents: 6000, participantIds: [] }],
});

function harness({ data = JSON.stringify(appData()), savedAccount = JSON.stringify(account()), readFailure, issue = null } = {}) {
  const disk = new Map([[DATA_KEY, data], [ACCOUNT_KEY, savedAccount], [OUTINGS_KEY, JSON.stringify({ version: 1, outings: [outing()] })]]);
  const writes = [];
  const reconciliations = [];
  const alerts = [];
  let permissions = 0;
  let failureRemaining = !!readFailure;
  const native = {
    ...Object.fromEntries(['ActivityIndicator', 'Image', 'KeyboardAvoidingView', 'Modal', 'Pressable', 'ScrollView', 'Text', 'TextInput', 'View'].map(name => [name, name])),
    Platform: { OS: 'ios' }, StyleSheet: { create: value => value, absoluteFill: {} },
    AppState: { addEventListener: () => ({ remove() {} }) }, BackHandler: { addEventListener: () => ({ remove() {} }) },
    Appearance: { setColorScheme() {} }, useColorScheme: () => 'light',
    Alert: { alert: (...args) => alerts.push(args) }, Share: { share: async () => ({}) },
  };
  const mocks = {
    react: React, 'react-native': native,
    'react-native-safe-area-context': { SafeAreaProvider: 'SafeAreaProvider', SafeAreaView: 'SafeAreaContextView' },
    '@react-native-async-storage/async-storage': {
      getItem: async key => { if (key === readFailure && failureRemaining) { failureRemaining = false; throw new Error('Storage read failure'); } return disk.get(key) ?? null; },
      setItem: async (key, value) => { writes.push({ key, value }); disk.set(key, value); },
      removeItem: async key => disk.delete(key),
    },
    '@react-native-community/datetimepicker': 'DateTimePicker',
    'expo-status-bar': { StatusBar: 'StatusBar' },
    'expo-clipboard': { setStringAsync: async () => {} },
    'expo-notifications': { setNotificationHandler() {} },
    './src/reminders': {
      reconcileReminders: async (candidates, enabled) => { reconciliations.push({ candidates, enabled }); return enabled ? issue : null; },
      requestReminderPermission: async () => { permissions++; return true; },
    },
    '../receipts': { isReceiptOcrAvailable: () => false, recoverPendingReceipt: async () => null, captureReceipt: async () => null },
  };
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const loaded = new Module(filename, module); loaded.filename = filename; loaded.paths = module.paths; cache.set(filename, loaded);
    loaded.require = id => {
      if (Object.hasOwn(mocks, id)) return mocks[id];
      if (id.startsWith('.')) {
        const base = path.resolve(path.dirname(filename), id);
        for (const suffix of ['.ts', '.tsx', '/index.ts']) if (fs.existsSync(base + suffix)) return load(base + suffix);
      }
      return module.require(id);
    };
    loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText, filename);
    return loaded.exports;
  }
  const App = load(path.resolve(__dirname, '../App.tsx')).default;
  const textOf = node => typeof node === 'string' ? node : (node.children || []).map(textOf).join('');
  let tree;
  const press = async button => { assert.ok(button, 'requested control exists'); assert.ok(!button.props.disabled); await act(async () => button.props.onPress()); };
  const api = {
    disk, writes, reconciliations, alerts, get permissions() { return permissions; },
    mount: async t => {
      await act(async () => { tree = create(React.createElement(App), { createNodeMock: () => ({ scrollTo() {} }) }); });
      t.after(async () => { if (tree) { await act(async () => tree.unmount()); tree = null; } });
    },
    text: () => tree.root.findAllByType('Text').map(textOf).join('\n'),
    safeArea: () => ({
      providerCount: tree.root.findAllByType('SafeAreaProvider').length,
      viewCount: tree.root.findAllByType('SafeAreaContextView').length,
      viewsWithinProvider: tree.root.findAllByType('SafeAreaProvider').flatMap(provider => provider.findAllByType('SafeAreaContextView')).length,
    }),
    pressText: label => press(tree.root.findAllByType('Pressable').find(node => textOf(node) === label)),
    pressLabel: label => press(tree.root.findAllByType('Pressable').find(node => node.props.accessibilityLabel === label)),
    labelled: label => tree.root.findAllByType('Pressable').find(node => node.props.accessibilityLabel === label),
  };
  return api;
}

test('root App provides safe-area context around the app content and outings', async t => {
  const h = harness(); await h.mount(t);
  assert.deepEqual(h.safeArea(), { providerCount: 1, viewCount: 1, viewsWithinProvider: 1 });
  await h.pressLabel('Salidas');
  assert.deepEqual(h.safeArea(), { providerCount: 1, viewCount: 1, viewsWithinProvider: 1 });
  assert.match(h.text(), /La cuenta, clara/);
});

for (const scenario of [
  { name: 'reading app data', options: { readFailure: DATA_KEY } },
  { name: 'reading account', options: { readFailure: ACCOUNT_KEY } },
  { name: 'parsing app data', options: { data: '{invalid-data' } },
  { name: 'parsing account', options: { savedAccount: '{invalid-account' } },
  { name: 'validating app data', options: { data: JSON.stringify({ ...appData(), subscriptions: [{ broken: true }] }) } },
  { name: 'validating account', options: { savedAccount: JSON.stringify({ name: 'Ana', password: null }) } },
]) {
  test(`root App preserves storage after failure ${scenario.name} and safely retries`, async t => {
    const h = harness(scenario.options);
    const originalData = h.disk.get(DATA_KEY);
    const originalAccount = h.disk.get(ACCOUNT_KEY);
    await h.mount(t);
    assert.match(h.text(), /No pudimos leer tus datos/);
    assert.equal(h.disk.get(DATA_KEY), originalData);
    assert.equal(h.disk.get(ACCOUNT_KEY), originalAccount);
    assert.equal(h.writes.filter(write => write.key === DATA_KEY).length, 0, 'failure must never overwrite saved subscriptions with demo data');
    assert.equal(h.reconciliations.length, 0, 'failed hydration must not delete valid native reminders');
    // Simulate storage availability/repaired data before the explicit retry.
    h.disk.set(DATA_KEY, JSON.stringify(appData()));
    h.disk.set(ACCOUNT_KEY, JSON.stringify(account()));
    await h.pressText('Volver a intentar');
    assert.doesNotMatch(h.text(), /No pudimos leer tus datos/);
    assert.match(h.text(), /Hola, Ana/);
    assert.match(h.text(), /Servicio guardado/);
    const persisted = JSON.parse(h.disk.get(DATA_KEY));
    assert.deepEqual(persisted.subscriptions, appData().subscriptions);
    assert.equal(persisted.name, 'Ana Test');
    assert.equal(persisted.loggedIn, true);
    assert.ok(h.reconciliations.length > 0);
  });
}

test('root App restores previous subscription reference dates without blocking existing users', async t => {
  const original = appData('15 sep');
  const h = harness({ data: JSON.stringify(original) });
  await h.mount(t);
  assert.doesNotMatch(h.text(), /No pudimos leer tus datos/);
  assert.match(h.text(), /Servicio guardado/);
  assert.deepEqual(JSON.parse(h.disk.get(DATA_KEY)).subscriptions, original.subscriptions);
});

test('logged-in root App navigates to the real outings screen and back without losing subscriptions', async t => {
  const h = harness(); await h.mount(t);
  assert.match(h.text(), /Hola, Ana/);
  await h.pressLabel('Salidas');
  assert.match(h.text(), /La cuenta, clara/);
  assert.match(h.text(), /Almuerzo guardado/);
  assert.equal(h.labelled('Salidas').props.accessibilityState.selected, true);
  await h.pressLabel('Inicio');
  assert.match(h.text(), /Servicio guardado/);
  assert.deepEqual(JSON.parse(h.disk.get(DATA_KEY)).subscriptions, appData().subscriptions);
});

for (const issue of [
  'Quedan 5 avisos posteriores por programar.',
  'Las cuentas están guardadas, pero no pudimos actualizar los avisos.',
]) {
  test(`profile can disable reminders despite scheduler issue: ${issue}`, async t => {
    const h = harness({ issue }); await h.mount(t);
    await h.pressLabel('Perfil');
    assert.equal(h.labelled('Notificaciones').props.accessibilityState.checked, true);
    assert.ok(h.text().includes(issue));
    await h.pressLabel('Notificaciones');
    assert.equal(h.labelled('Notificaciones').props.accessibilityState.checked, false);
    assert.match(h.text(), /Desactivadas/);
    assert.equal(h.permissions, 0, 'turning off must never request permission or reactivate reminders');
    assert.equal(h.reconciliations.at(-1).enabled, false);
    assert.equal(JSON.parse(h.disk.get(DATA_KEY)).notificationsEnabled, false);
    assert.equal(h.text().includes(issue), false);
  });
}
