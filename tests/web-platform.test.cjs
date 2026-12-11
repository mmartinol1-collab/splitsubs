const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(source, dependencies = {}, browser = {}) {
  const { outputText } = ts.transpileModule(fs.readFileSync(require.resolve(source), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const sandbox = { exports: {}, setTimeout, clearTimeout, ...browser, require: name => {
    if (!(name in dependencies)) throw new Error(`Unexpected native/network dependency: ${name}`);
    return dependencies[name];
  } };
  vm.runInNewContext(outputText, sandbox);
  return sandbox.exports;
}

function receiptHarness(overrides = {}) {
  const calls = [];
  const asset = { uri: 'blob:local-receipt', width: 3000, height: 4000, type: 'image', fileSize: 5_000_000, ...overrides.asset };
  const selected = overrides.selected ?? { canceled: false, assets: [asset] };
  const canvas = {
    width: 0, height: 0,
    getContext: () => overrides.noContext ? null : {
      fillRect: () => {},
      drawImage: () => calls.push(['draw', canvas.width, canvas.height]),
    },
    toDataURL: (type, quality) => {
      calls.push(['encode', type, quality]);
      return overrides.encode ? overrides.encode(type, quality, canvas.width, canvas.height) : 'data:image/jpeg;base64,YWJjZA==';
    },
  };
  class BrowserImage {
    naturalWidth = 3000;
    naturalHeight = 4000;
    set src(uri) {
      calls.push(['decode', uri]);
      if (overrides.badImage) this.onerror?.();
      else this.onload?.();
    }
  }
  const picker = {
    CameraType: { back: 'back' },
    launchCameraAsync: async options => { calls.push(['camera', options]); if (overrides.pickerFails) throw new Error('denied'); return selected; },
    launchImageLibraryAsync: async options => { calls.push(['library', options]); return selected; },
  };
  const api = load('../src/receipts/index.web.ts', { 'expo-image-picker': picker, './parser': { parseReceiptText: () => ({}) } }, {
    Image: BrowserImage,
    document: { createElement: name => { assert.equal(name, 'canvas'); return canvas; } },
    URL: { revokeObjectURL: uri => calls.push(['revoke', uri]) },
  });
  return { api, calls };
}

test('web reminders never request misleading permissions or import native notification APIs', async () => {
  const api = load('../src/reminders/index.web.ts');
  assert.equal(await api.requestReminderPermission(), false);
  assert.equal(await api.reconcileReminders([], false), null);
  const warning = await api.reconcileReminders([{ date: new Date() }], true);
  assert.match(warning, /fechas de cobro están guardadas/);
  assert.match(warning, /todavía no enviamos avisos con la app cerrada/);
});

test('web camera returns a bounded durable photo URI, keeps manual entry, and releases the temporary blob', async () => {
  const { api, calls } = receiptHarness();
  const result = await api.captureReceipt('camera');
  assert.ok(result.uri.startsWith('data:image/jpeg;base64,'));
  assert.ok(result.uri.length <= api.MAX_RECEIPT_DATA_URL_LENGTH);
  assert.equal(JSON.parse(JSON.stringify(result)).uri, result.uri);
  assert.equal(result.ocrAvailable, false);
  assert.equal(result.items.length, 0);
  assert.match(result.warnings[0], /manualmente/);
  assert.match(result.warnings[0], /al guardar la cuenta/);
  assert.deepEqual(calls.map(call => call[0]), ['camera', 'decode', 'draw', 'encode', 'revoke']);
  assert.deepEqual(calls.find(call => call[0] === 'draw'), ['draw', 1200, 1600]);
  assert.equal(calls[0][1].base64, false);
  assert.equal(calls[0][1].cameraType, 'back');
});

test('web library reduces oversized photos further instead of storing original base64', async () => {
  const { api, calls } = receiptHarness({ encode: (type, quality, width) => 'data:image/jpeg;base64,' + 'A'.repeat(width > 768 ? 250_001 : 100) });
  const result = await api.captureReceipt('library');
  assert.ok(result.uri.length < api.MAX_RECEIPT_DATA_URL_LENGTH);
  assert.equal(calls[0][0], 'library');
  assert.equal(calls.filter(call => call[0] === 'draw').length, 3);
});

test('web declines a photo that remains too large and still releases its blob', async () => {
  const { api, calls } = receiptHarness({ encode: () => 'data:image/jpeg;base64,' + 'A'.repeat(250_001) });
  await assert.rejects(api.captureReceipt('library'), /imagen JPG o PNG más pequeña/);
  assert.equal(calls.at(-1)[0], 'revoke');
  assert.equal(calls.filter(call => call[0] === 'encode').length, 12);
});

test('web image cancellation never stores, decodes, or invents a receipt', async () => {
  const { api, calls } = receiptHarness({ selected: { canceled: true, assets: null } });
  assert.equal(await api.captureReceipt('library'), null);
  assert.deepEqual(calls.map(call => call[0]), ['library']);
});

test('web unsupported or corrupt photos fail visibly and release temporary URLs', async () => {
  for (const overrides of [{ badImage: true }, { noContext: true }, { asset: { fileSize: 26 * 1024 * 1024 } }, { asset: { type: 'video' } }]) {
    const { api, calls } = receiptHarness(overrides);
    await assert.rejects(api.captureReceipt('library'), /añade los consumos manualmente/);
    assert.deepEqual(calls.at(-1), ['revoke', 'blob:local-receipt']);
  }
});

test('web capture rejects remote URIs without making a network request', async () => {
  const { api, calls } = receiptHarness({ asset: { uri: 'https://example.com/private-receipt.png' } });
  await assert.rejects(api.captureReceipt('library'), /No pudimos preparar esta foto/);
  assert.deepEqual(calls.map(call => call[0]), ['library']);
});

test('web file dialog failure is actionable and no native OCR recovery runs', async () => {
  const { api, calls } = receiptHarness({ pickerFails: true });
  await assert.rejects(api.captureReceipt('camera'), /abrir la cámara o la galería/);
  assert.equal(api.isReceiptOcrAvailable(), false);
  assert.equal(await api.recoverPendingReceipt(), null);
  assert.deepEqual(calls.map(call => call[0]), ['camera']);
});
