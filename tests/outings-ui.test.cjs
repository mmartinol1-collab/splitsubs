const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { create, act } = require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT = true;

function harness({ storedDraft, saveError, receipt, initial = [], platform = 'ios' } = {}) {
  const disk = new Map(storedDraft ? [['@splitsubs/outing-draft/v1', storedDraft]] : []);
  const saved = []; const alerts = []; let permissions = 0; let captures = 0;
  const rn = {
    ...Object.fromEntries(['ActivityIndicator', 'Image', 'KeyboardAvoidingView', 'Modal', 'Pressable', 'ScrollView', 'Text', 'TextInput', 'View'].map(key => [key, key])),
    Platform: { OS: platform }, StyleSheet: { create: value => value },
    BackHandler: { addEventListener: () => ({ remove() {} }) },
    Alert: { alert: (...args) => alerts.push(args) }, Share: { share: async () => ({}) },
  };
  const mocks = {
    react: React, 'react-native': rn,
    '@react-native-async-storage/async-storage': { getItem: async key => disk.get(key) ?? null, setItem: async (key, value) => disk.set(key, value), removeItem: async key => disk.delete(key) },
    '@react-native-community/datetimepicker': 'DateTimePicker',
    '../theme': { useTheme: () => ({ isDark: false, colors: new Proxy({}, { get: () => '#6558e8' }) }) },
    '../receipts': { isReceiptOcrAvailable: () => !!receipt, recoverPendingReceipt: async () => null, captureReceipt: async () => { captures++; return receipt ?? null; } },
  };
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const loaded = new Module(filename, module); loaded.filename = filename; loaded.paths = module.paths; cache.set(filename, loaded);
    loaded.require = id => {
      if (id in mocks) return mocks[id];
      if (id.startsWith('.')) {
        const base = path.resolve(path.dirname(filename), id);
        for (const suffix of ['.ts', '.tsx', '/index.ts']) if (fs.existsSync(base + suffix)) return load(base + suffix);
      }
      return require(id);
    };
    loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText, filename);
    return loaded.exports;
  }
  const { OutingsScreen } = load(path.resolve(__dirname, '../src/outings/OutingsScreen.tsx'));
  function App() {
    const [outings, setOutings] = React.useState(initial);
    return React.createElement(OutingsScreen, {
      name: 'Ana', outings, ready: true, loadError: null, notificationsEnabled: true, reminderIssue: null, navigation: null,
      save: async outing => { if (saveError) throw new Error('Storage full'); saved.push(outing); setOutings(list => [outing, ...list.filter(item => item.id !== outing.id)]); },
      remove: async id => setOutings(list => list.filter(item => item.id !== id)),
      enableReminders: async () => { permissions++; return true; },
    });
  }
  let tree;
  const all = type => tree.root.findAllByType(type);
  const textOf = node => typeof node === 'string' ? node : (node.children || []).map(textOf).join('');
  const press = async node => { assert.ok(node, 'button exists'); assert.ok(!node.props.disabled, 'button enabled'); await act(async () => node.props.onPress()); };
  return {
    disk, saved, alerts, load, get permissions() { return permissions; }, get captures() { return captures; },
    mount: async () => { await act(async () => { tree = create(React.createElement(App), { createNodeMock: () => ({ scrollTo() {} }) }); }); },
    unmount: async () => { await act(async () => tree.unmount()); },
    text: () => all('Text').map(textOf).join('\n'),
    byText: label => all('Pressable').find(node => textOf(node) === label),
    button: async label => press(all('Pressable').find(node => textOf(node) === label)),
    buttonStarts: async label => press(all('Pressable').find(node => textOf(node).startsWith(label))),
    id: async id => press(all('Pressable').find(node => node.props.testID === id)),
    check: async label => press(all('Pressable').find(node => node.props.accessibilityLabel === label)),
    enter: async (label, value, index = 0) => { await act(async () => all('TextInput').filter(node => node.props.accessibilityLabel === label)[index].props.onChangeText(value)); },
    selectDate: async value => { await act(async () => all('DateTimePicker')[0].props.onChange({ type: 'set' }, value)); },
    cancelAndroidDate: async () => { await act(async () => all('DateTimePicker')[0].props.onChange({ type: 'dismissed' })); },
    confirm: async () => { const alert = alerts.at(-1); assert.ok(alert, 'confirmation exists'); await act(async () => alert[2].at(-1).onPress()); },
  };
}
const bill = () => ({ id: 'dinner', title: 'Cena', date: '2026-09-20', mode: 'equal', createdAt: '2026-09-20T18:00:00Z', participants: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bruno' }], items: [{ id: 'lomo', name: 'Lomo saltado', quantity: 1, totalCents: 3001, participantIds: [] }] });
const receipt = { uri: 'file:///boleta.jpg', text: 'Lomo 28\nPasta 22\nJarra 15\nTOTAL 65', warnings: ['Revisa los importes.'], detectedTotalCents: 6500, ocrAvailable: true, items: [
  { id: 'lomo', name: 'Lomo saltado', quantity: 1, totalCents: 2800, participantIds: [] },
  { id: 'pasta', name: 'Pasta', quantity: 1, totalCents: 2200, participantIds: [] },
  { id: 'jarra', name: 'Jarra de chicha', quantity: 1, totalCents: 1500, participantIds: [] },
] };

test('real wizard: equal split validates amounts, saves exact cents and records/undoes a payment', async () => {
  const h = harness(); await h.mount();
  await h.id('new-outing'); await h.id('outing-next');
  assert.match(h.text(), /Dale un nombre/);
  await h.enter('Nombre de la salida', 'Cena'); await h.enter('Plato o bebida 1', 'Lomo');
  await h.enter('Importe de la línea (S/)', '30,01'); await h.button('☐Revisé cantidades, importes y total.');
  await h.id('outing-next'); await h.enter('Persona 2', 'Bruno');
  await h.id('outing-next'); await h.id('outing-next');
  assert.match(h.text(), /S\/ 15.01/); assert.match(h.text(), /S\/ 15.00/);
  await h.id('outing-save'); assert.equal(h.saved.length, 1); assert.equal(h.saved[0].items[0].totalCents, 3001);
  await h.check('Pago de Ana'); await h.confirm(); assert.ok(h.saved[1].participants[0].paidAt);
  await h.check('Pago de Ana'); await h.confirm(); assert.equal(h.saved[2].participants[0].paidAt, undefined);
  assert.equal(h.disk.has('@splitsubs/outing-draft/v1'), false);
  await h.unmount();
});
test('real wizard: receipt, individual dishes and shared jar produce Ana 35.50 / Bruno 29.50', async () => {
  const h = harness({ receipt }); await h.mount(); await h.id('new-outing');
  await h.enter('Nombre de la salida', 'Almuerzo'); await h.button('📷 Cámara'); assert.equal(h.captures, 1);
  await h.id('outing-next'); assert.match(h.text(), /Confirma que revisaste/);
  await h.button('☐Revisé cantidades, importes y total.'); await h.id('outing-next');
  await h.enter('Persona 2', 'Bruno'); await h.id('outing-next');
  await h.button('🍜Por platoElegir quién pidió cada consumo. Las bebidas se pueden compartir.○'); await h.id('outing-next');
  assert.match(h.text(), /¿Quién pidió Lomo saltado/);
  await h.id('outing-next'); assert.match(h.text(), /Elige quién consumió/);
  await h.button('Ana☐'); await h.id('outing-next');
  await h.button('Bruno☐'); await h.id('outing-next');
  await h.button('Compartido entre todos, por igual'); await h.id('outing-next');
  assert.match(h.text(), /S\/ 35.50/); assert.match(h.text(), /S\/ 29.50/);
  await h.id('outing-save'); const saved = h.saved[0];
  assert.equal(saved.receiptUri, receipt.uri); assert.equal(saved.items[2].participantIds.length, 2);
  await h.unmount();
});
test('iOS calendar only commits on Save, cancel keeps debt unchanged', async () => {
  const h = harness({ initial: [bill()] }); await h.mount();
  await h.buttonStarts('CenaS/ 30.01');
  await h.check('Elegir fecha de pago de Ana');
  await h.selectDate(new Date(2026, 10, 4)); await h.button('Cancelar'); assert.equal(h.saved.length, 0);
  await h.check('Elegir fecha de pago de Ana'); await h.selectDate(new Date(2026, 10, 4)); await h.button('Guardar fecha');
  assert.equal(h.saved[0].participants[0].dueDate, '2026-11-04'); assert.equal(h.permissions, 1);
  await h.button('Quitar fecha y recordatorio'); assert.equal(h.saved[1].participants[0].dueDate, undefined);
  await h.unmount();
});
test('failed due-date save never requests notification permission or reports success', async () => {
  const h = harness({ initial: [bill()], saveError: true }); await h.mount();
  await h.buttonStarts('CenaS/ 30.01');
  await h.check('Elegir fecha de pago de Ana'); await h.selectDate(new Date(2026, 10, 4)); await h.button('Guardar fecha');
  assert.equal(h.permissions, 0); assert.match(h.text(), /No pudimos guardar el cambio/); assert.equal(h.saved.length, 0);
  await h.unmount();
});
test('damaged draft is preserved verbatim and must be explicitly discarded', async () => {
  const raw = '{"version":1,"draft":{"participants":null}}'; const h = harness({ storedDraft: raw });
  await h.mount(); assert.match(h.text(), /No pudimos recuperar el borrador/);
  assert.equal(h.disk.get('@splitsubs/outing-draft/v1'), raw);
  await h.button('Descartar borrador no recuperado'); await h.confirm();
  assert.equal(h.disk.has('@splitsubs/outing-draft/v1'), false);
  await h.id('new-outing'); await h.unmount();
});
test('Android date selection commits local date, dismissing dialog does not change it', async () => {
  const h = harness({ initial: [bill()], platform: 'android' }); await h.mount();
  await h.buttonStarts('CenaS/ 30.01'); await h.check('Elegir fecha de pago de Ana');
  await h.cancelAndroidDate(); assert.equal(h.saved.length, 0);
  await h.check('Elegir fecha de pago de Ana'); await h.selectDate(new Date(2026, 11, 8, 23));
  assert.equal(h.saved[0].participants[0].dueDate, '2026-12-08');
  await h.unmount();
});
test('receipt mismatch prevents continuing and a draft restores after closing the screen', async () => {
  const h = harness({ receipt: { ...receipt, detectedTotalCents: 7000 } }); await h.mount();
  await h.id('new-outing'); await h.enter('Nombre de la salida', 'Almuerzo'); await h.button('Galería');
  await h.button('☐Revisé cantidades, importes y total.'); await h.id('outing-next');
  assert.match(h.text(), /no coincide con el total/);
  const raw = h.disk.get('@splitsubs/outing-draft/v1'); await h.unmount();
  const resumed = harness({ storedDraft: raw }); await resumed.mount(); await resumed.button('Continuar borrador');
  const restored = JSON.parse(resumed.disk.get('@splitsubs/outing-draft/v1')).draft;
  assert.equal(restored.title, 'Almuerzo'); assert.equal(restored.lines.length, 3); assert.equal(restored.declaredTotal, '70.00');
  await resumed.unmount();
});
