const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { create, act } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const KEY = '@splitsubs/outing-draft/v1';
const flush = () => new Promise(resolve => setImmediate(resolve));
function deferred() { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; }
const initialDraft = () => ({
  id: 'meal-draft', title: 'Título anterior', date: '2026-09-20', mode: 'equal', declaredTotal: '', reviewed: false,
  createdAt: '2026-09-20T12:00:00.000Z', participants: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bea' }],
  lines: [{ id: 'line-1', name: 'Lomo', quantity: '1', amount: '30.00', participantIds: [] }],
});

function harness() {
  const disk = new Map([[KEY, JSON.stringify({ version: 1, draft: initialDraft() })]]);
  const alerts = [];
  const gate = deferred();
  const control = { reads: 0, pending: 0, maximumPending: 0, delayWrites: false, delayRemovals: false };
  const storage = {
    getItem: async key => { control.reads++; return disk.get(key) ?? null; },
    setItem: async (key, value) => {
      control.pending++; control.maximumPending = Math.max(control.maximumPending, control.pending);
      try {
        if (control.delayWrites && JSON.parse(value).draft.title === 'Primera edición') await gate.promise;
        disk.set(key, value);
      } finally { control.pending--; }
    },
    removeItem: async key => {
      control.pending++; control.maximumPending = Math.max(control.maximumPending, control.pending);
      try { if (control.delayRemovals) await gate.promise; disk.delete(key); }
      finally { control.pending--; }
    },
  };
  const native = {
    ...Object.fromEntries(['ActivityIndicator', 'Image', 'KeyboardAvoidingView', 'Modal', 'Pressable', 'ScrollView', 'Text', 'TextInput', 'View'].map(name => [name, name])),
    Platform: { OS: 'ios' }, StyleSheet: { create: styles => styles },
    BackHandler: { addEventListener: () => ({ remove() {} }) },
    Alert: { alert: (...args) => alerts.push(args) }, Share: { share: async () => ({}) },
  };
  const mocks = {
    react: React, 'react-native': native,
    '@react-native-async-storage/async-storage': storage,
    '@react-native-community/datetimepicker': 'DateTimePicker',
    '../theme': { useTheme: () => ({ isDark: false, colors: new Proxy({}, { get: () => '#6558e8' }) }) },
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
  const { OutingsScreen } = load(path.resolve(__dirname, '../src/outings/OutingsScreen.tsx'));
  const textOf = node => typeof node === 'string' ? node : (node.children || []).map(textOf).join('');
  async function mount(t) {
    let tree;
    await act(async () => {
      tree = create(React.createElement(OutingsScreen, {
        name: 'Ana', outings: [], ready: true, loadError: null, notificationsEnabled: false, reminderIssue: null,
        navigation: null, save: async () => {}, remove: async () => {}, enableReminders: async () => false,
      }), { createNodeMock: () => ({ scrollTo() {} }) });
    });
    const instance = {
      text: () => tree.root.findAllByType('Text').map(textOf).join('\n'),
      press: async label => {
        const button = tree.root.findAllByType('Pressable').find(node => textOf(node) === label);
        assert.ok(button, `Button: ${label}`);
        await act(async () => button.props.onPress());
      },
      editTitle: async title => {
        await act(async () => tree.root.findAllByType('TextInput').find(node => node.props.testID === 'outing-title').props.onChangeText(title));
      },
      title: () => tree.root.findAllByType('TextInput').find(node => node.props.testID === 'outing-title').props.value,
      unmount: async () => { if (tree) { await act(async () => tree.unmount()); tree = null; } },
    };
    t.after(instance.unmount);
    return instance;
  }
  return { disk, alerts, gate, control, mount };
}

test('remount waits for every pending draft write and restores the newest edit', async t => {
  const h = harness();
  t.after(async () => { h.gate.resolve(); await flush(); });
  const first = await h.mount(t);
  await first.press('Continuar borrador');
  h.control.delayWrites = true;
  await first.editTitle('Primera edición');
  await first.editTitle('Última edición');
  assert.equal(h.control.pending, 1);
  await first.unmount();
  const readsBeforeRemount = h.control.reads;
  const second = await h.mount(t);
  assert.equal(h.control.reads, readsBeforeRemount, 'must not read stale storage while previous mount is writing');
  await act(async () => { h.gate.resolve(); await flush(); });
  await second.press('Continuar borrador');
  assert.equal(second.title(), 'Última edición');
  assert.equal(JSON.parse(h.disk.get(KEY)).draft.title, 'Última edición');
  assert.equal(h.control.maximumPending, 1, 'all mounts share one ordered persistence queue');
});

test('remount waits for pending discard and cannot resurrect a deleted draft', async t => {
  const h = harness();
  t.after(async () => { h.gate.resolve(); await flush(); });
  const first = await h.mount(t);
  h.control.delayRemovals = true;
  await first.press('Descartar borrador');
  await act(async () => h.alerts.at(-1)[2].at(-1).onPress());
  assert.equal(h.control.pending, 1);
  await first.unmount();
  const readsBeforeRemount = h.control.reads;
  const second = await h.mount(t);
  assert.equal(h.control.reads, readsBeforeRemount);
  await act(async () => { h.gate.resolve(); await flush(); });
  assert.equal(h.disk.has(KEY), false);
  assert.doesNotMatch(second.text(), /Tienes un borrador/);
  assert.match(second.text(), /Dividir una nueva cuenta/);
  assert.equal(h.control.maximumPending, 1);
});
