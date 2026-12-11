const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { create, act } = require('react-test-renderer');

global.IS_REACT_ACT_ENVIRONMENT = true;

function load(relative, mocks = {}) {
  const filename = path.resolve(__dirname, '..', relative);
  const loaded = new Module(filename, module);
  loaded.filename = filename; loaded.paths = module.paths;
  loaded.require = id => {
    if (id in mocks) return mocks[id];
    if (id.startsWith('.')) {
      const base = path.resolve(path.dirname(filename), id);
      for (const suffix of ['.ts', '.tsx']) if (fs.existsSync(base + suffix)) return load(path.relative(path.resolve(__dirname, '..'), base + suffix), mocks);
    }
    return require(id);
  };
  loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, filename);
  return loaded.exports;
}

test('web informational alerts show title/message and invoke acknowledgement only once', () => {
  const calls = []; let acknowledged = 0;
  global.window = { alert: text => calls.push(text) };
  try {
    const { Alert } = load('src/ui/alerts.web.ts');
    Alert.alert('Guardado', 'Tus datos se guardaron.');
    Alert.alert('Listo', undefined, [{ text: 'Entendido', onPress: () => acknowledged++ }]);
    assert.deepEqual(calls, ['Guardado\n\nTus datos se guardaron.', 'Listo']);
    assert.equal(acknowledged, 1);
  } finally { delete global.window; }
});

test('web destructive and payment confirmations obey Cancel and never auto-confirm', () => {
  let accepted = false; let deleted = 0; let cancelled = 0; const prompts = [];
  global.window = { confirm: text => { prompts.push(text); return accepted; } };
  try {
    const { Alert } = load('src/ui/alerts.web.ts');
    const buttons = [{ text: 'Cancelar', style: 'cancel', onPress: () => cancelled++ }, { text: 'Eliminar', style: 'destructive', onPress: () => deleted++ }];
    Alert.alert('Eliminar salida', '¿Estás segura?', buttons);
    assert.equal(deleted, 0); assert.equal(cancelled, 1);
    accepted = true; Alert.alert('Eliminar salida', '¿Estás segura?', buttons);
    assert.equal(deleted, 1); assert.equal(cancelled, 1);
    assert.match(prompts[0], /Aceptar: Eliminar/);
    let payments = 0;
    Alert.alert('Confirmar pago', '¿Ya pagó Ana?', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sí, ya pagó', onPress: () => payments++ }]);
    assert.equal(payments, 1);
  } finally { delete global.window; }
});

test('web alerts do not execute callbacks without a browser or for unsupported multi-choice actions', () => {
  let executed = 0; let dismissed = 0;
  const { Alert } = load('src/ui/alerts.web.ts');
  const buttons = [{ text: 'Eliminar', onPress: () => executed++ }];
  Alert.alert('Delete', '', buttons);
  assert.equal(executed, 0);
  global.window = { alert() {}, confirm() { throw new Error('must not choose an arbitrary action'); } };
  try {
    Alert.alert('Opciones', '', [...buttons, { text: 'Editar', onPress: () => executed++ }, { text: 'Cancelar', style: 'cancel' }], { onDismiss: () => dismissed++ });
    assert.equal(executed, 0); assert.equal(dismissed, 1);
  } finally { delete global.window; }
});

test('native alert adapter preserves the original implementation', () => {
  const native = { alert() {} };
  assert.equal(load('src/ui/alerts.ts', { 'react-native': { Alert: native } }).Alert, native);
});

async function calendar(value = '2026-09-20') {
  const saved = []; let cancelled = 0; let opened = 0; let closed = 0;
  const mocks = { react: React, '../theme': { useTheme: () => ({ isDark: false, colors: new Proxy({}, { get: () => '#6558e8' }) }) } };
  const { DateSheet } = load('src/outings/DateSheet.web.tsx', mocks);
  let tree;
  await act(async () => { tree = create(React.createElement(DateSheet, { value, title: 'Fecha de pago de Ana', onSave: date => saved.push(date), onCancel: () => cancelled++ }), {
    createNodeMock: element => element.type === 'dialog' ? { showModal() { opened++; }, close() { closed++; } } : null,
  }); });
  return {
    tree, saved, get cancelled() { return cancelled; }, get opened() { return opened; }, get closed() { return closed; },
    change: async value => { await act(async () => tree.root.findByType('input').props.onChange({ currentTarget: { value } })); },
    submit: async () => { await act(async () => tree.root.findByType('form').props.onSubmit({ preventDefault() {} })); },
    cancel: async () => { await act(async () => tree.root.findAllByType('button')[1].props.onClick()); },
    escape: async () => { await act(async () => tree.root.findByType('dialog').props.onCancel({ preventDefault() {} })); },
    unmount: async () => { await act(async () => tree.unmount()); },
  };
}

test('web calendar exposes full date, month and year selection and saves exact local date only on Save', async () => {
  const h = await calendar();
  assert.equal(h.opened, 1);
  assert.equal(h.tree.root.findByType('input').props.type, 'date');
  assert.equal(h.tree.root.findByType('input').props.value, '2026-09-20');
  assert.equal(h.tree.root.findByType('label').props.htmlFor, h.tree.root.findByType('input').props.id);
  await h.change('2028-02-29'); assert.equal(h.saved.length, 0);
  await h.submit(); assert.deepEqual(h.saved, ['2028-02-29']);
  await h.unmount(); assert.equal(h.closed, 1);
});

test('web calendar cancel and Escape leave the saved date untouched', async () => {
  const h = await calendar();
  await h.change('2027-12-31'); await h.cancel(); await h.escape();
  assert.equal(h.cancelled, 2); assert.equal(h.saved.length, 0);
  await h.unmount();
});

test('web calendar rejects missing and impossible dates and recovers from an invalid starting date', async () => {
  const h = await calendar('broken');
  assert.match(h.tree.root.findByType('input').props.value, /^\d{4}-\d{2}-\d{2}$/);
  for (const date of ['', '2027-02-29', '1899-12-31', 'not-a-date']) {
    await h.change(date);
    assert.equal(h.tree.root.findAllByType('button')[0].props.disabled, true);
    assert.equal(h.tree.root.findByType('input').props['aria-invalid'], true);
    await h.submit();
  }
  assert.equal(h.saved.length, 0);
  await h.unmount();
});
