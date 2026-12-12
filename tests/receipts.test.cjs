const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

// Compile only test-imported TypeScript in memory; no generated project files.
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: filename,
  });
  module._compile(outputText, filename);
};
const { parseReceiptText, receiptAmountToCents, receiptLinesToText } = require('../src/receipts/parser.ts');
const { readCapturedReceipt } = require('../src/receipts/workflow.ts');

function captureHarness(overrides = {}) {
  const calls = [];
  const selected = { canceled: false, assets: [{ uri: 'file:///cache/photo.HEIC', fileName: 'photo.HEIC' }] };
  const deps = {
    'expo-image-picker': {
      requestCameraPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
      launchCameraAsync: async options => { calls.push(['camera', options]); return selected; },
      launchImageLibraryAsync: async options => { calls.push(['gallery', options]); return selected; },
      getPendingResultAsync: async () => selected,
    },
    'expo-file-system/legacy': {
      documentDirectory: 'file:///documents/',
      makeDirectoryAsync: async uri => { calls.push(['directory', uri]); },
      copyAsync: async options => { calls.push(['copy', options]); },
    },
    'expo': { requireOptionalNativeModule: () => ({ recognize: async uri => { calls.push(['recognize', uri]); return { text: '1 LOMO 25.00\nTOTAL 25.00' }; } }) },
    'react-native': { Platform: { OS: 'ios' } },
    './workflow': require('../src/receipts/workflow.ts'),
    './parser': require('../src/receipts/parser.ts'),
  };
  for (const [name, value] of Object.entries(overrides)) deps[name] = { ...deps[name], ...value };
  const source = fs.readFileSync(require.resolve('../src/receipts/index.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const sandbox = { exports: {}, require: name => { if (!(name in deps)) throw new Error(`Unexpected import ${name}`); return deps[name]; } };
  require('node:vm').runInNewContext(outputText, sandbox);
  return { api: sandbox.exports, calls };
}

test('Peruvian receipt: keeps quantity and row total, excludes fiscal and payment information', () => {
  const result = parseReceiptText([
    'RESTAURANTE EL SABOR', 'RUC 20123456789', 'BOLETA B001-1234',
    'FECHA 20/09/2026', 'MESA 5', 'CANTIDAD DESCRIPCION P.UNIT IMPORTE',
    '2 LOMO SALTADO 25.00 50.00', '1 JARRA CHICHA 15.00',
    'SUB TOTAL 55.08', 'IGV 9.92', 'TOTAL S/ 65.00', 'EFECTIVO 100.00', 'VUELTO 35.00',
  ].join('\n'));
  assert.deepEqual(result.items.map(({ name, quantity, totalCents }) => ({ name, quantity, totalCents })), [
    { name: 'LOMO SALTADO', quantity: 2, totalCents: 5000 },
    { name: 'JARRA CHICHA', quantity: 1, totalCents: 1500 },
  ]);
  assert.equal(result.detectedTotalCents, 6500);
  assert.equal(result.warnings.length, 2);
  assert.match(result.warnings[0], /Revisa/);
  assert.ok(result.warnings.some(warning => warning.includes('ya está incluido')));
  assert.deepEqual(result.items[0].participantIds, []);
});

test('money uses cents with either decimal style and rejects invalid precision', () => {
  assert.equal(receiptAmountToCents('S/ 1,234.56'), 123456);
  assert.equal(receiptAmountToCents('PEN 1.234,56'), 123456);
  assert.equal(receiptAmountToCents('0,10'), 10);
  assert.equal(receiptAmountToCents('-10.25'), -1025);
  assert.equal(receiptAmountToCents('12.3456'), null);
  assert.equal(receiptAmountToCents('30'), null);
  assert.equal(receiptAmountToCents('NaN'), null);
  assert.equal(receiptAmountToCents('12.34.56'), null);
});

test('a separate service charge is shared when it completes the grand total', () => {
  const result = parseReceiptText('1 ARROZ CON POLLO 25,00\n1 LIMONADA 10,00\nPROPINA 3,50\nTOTAL 38,50');
  assert.equal(result.items.length, 3);
  assert.deepEqual(result.items[2], { id: 'receipt-2-charge', name: 'Propina', quantity: 1, totalCents: 350, participantIds: [], sharedByAll: true });
  assert.equal(result.detectedTotalCents, 3850);
  assert.ok(result.warnings.some(warning => warning.includes('todas las personas')));
});

test('explicit and implicit quantities are preserved without multiplying a row total twice', () => {
  const result = parseReceiptText('2 x CEVICHE 30.00 60.00\n2x AGUA 10.00\nTORTA CHOCOLATE 8.50\nTOTAL 78.50');
  assert.deepEqual(result.items.map(item => [item.name, item.quantity, item.totalCents]), [
    ['CEVICHE', 2, 6000], ['AGUA', 2, 1000], ['TORTA CHOCOLATE', 1, 850],
  ]);
  assert.ok(result.warnings.some(warning => warning.includes('total de sus 2 unidades')));
});

test('unit price mismatch is made visible instead of silently correcting money', () => {
  const result = parseReceiptText('2 POLLO 25.00 40.00\nTOTAL 40.00');
  assert.equal(result.items[0].totalCents, 4000);
  assert.ok(result.warnings.some(warning => warning.includes('no coinciden')));
});

test('rows containing only a price rejoin with description and a separated grand total', () => {
  const result = parseReceiptText('1 LOMO SALTADO\nS/ 29.90\nTOTAL A PAGAR\nS/ 29.90');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].name, 'LOMO SALTADO');
  assert.equal(result.items[0].totalCents, 2990);
  assert.equal(result.detectedTotalCents, 2990);
});

test('prices from independent OCR columns are joined by geometry in reading order', () => {
  const line = (text, x, y) => ({ text, x, y, width: 0.15, height: 0.03 });
  const text = receiptLinesToText([
    line('50.00', 0.8, 0.100), line('15.00', 0.8, 0.153),
    line('2', 0.01, 0.102), line('LOMO SALTADO', 0.15, 0.10), line('25.00', 0.65, 0.099),
    line('1 JARRA CHICHA', 0.1, 0.150), line('TOTAL', 0.4, 0.2), line('65.00', 0.8, 0.2),
  ]);
  const result = parseReceiptText(text);
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].name, 'LOMO SALTADO');
  assert.equal(result.items[0].totalCents, 5000);
  assert.equal(result.items[1].totalCents, 1500);
  assert.equal(result.detectedTotalCents, 6500);
});

test('fiscal header, discounts and blank recognition never create invented dishes', () => {
  for (const text of ['', 'RUC 20123456789\nIGV 18.00\nTOTAL 118.00', 'DESCUENTO -10.00\nVISA 90.00']) {
    const result = parseReceiptText(text);
    assert.deepEqual(result.items, []);
    assert.ok(result.warnings.some(warning => warning.includes('manualmente')));
  }
});

test('duplicate purchases are not deduplicated', () => {
  const result = parseReceiptText('1 AGUA 5.00\n1 AGUA 5.00\nTOTAL 10.00');
  assert.equal(result.items.length, 2);
  assert.notEqual(result.items[0].id, result.items[1].id);
});

test('tax-summary variations on Peruvian receipts do not inflate the food total', () => {
  const result = parseReceiptText('1 CEVICHE 59.00\nOP. GRAVADAS S/ 50.00\nOP EXONERADAS S/ 0.00\nOPE. INAFECTAS S/ 0.00\nSUB-TOTAL 50.00\nI.G.V. 9.00\nTOTAL 59.00');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].totalCents, 5900);
  assert.equal(result.warnings.length, 2);
  assert.ok(result.warnings.some(warning => warning.includes('ya está incluido')));
});

test('IGV becomes a shared line only when it is not already included in item prices', () => {
  const result = parseReceiptText('1 CEVICHE 50.00\nIGV 9.00\nTOTAL 59.00');
  assert.equal(result.items.length, 2);
  assert.deepEqual(result.items[1], { id: 'receipt-1-charge', name: 'IGV', quantity: 1, totalCents: 900, participantIds: [], sharedByAll: true });
});

test('decimal-formatted quantities are not misread as a unit-price column', () => {
  const result = parseReceiptText('2.00 AGUA 10.00\nTOTAL 10.00');
  assert.equal(result.items[0].quantity, 2);
  assert.equal(result.items[0].name, 'AGUA');
  assert.equal(result.items[0].totalCents, 1000);
  assert.ok(result.warnings.some(warning => warning.includes('total de sus 2 unidades')));
  assert.equal(result.warnings.some(warning => warning.includes('no coinciden')), false);
});

test('missing native OCR keeps photo and explains Expo Go limitation', async () => {
  const result = await readCapturedReceipt('file:///receipt.jpg', null);
  assert.equal(result.uri, 'file:///receipt.jpg');
  assert.equal(result.ocrAvailable, false);
  assert.equal(result.text, '');
  assert.deepEqual(result.items, []);
  assert.match(result.warnings[0], /Expo Go/);
});

test('failed native OCR keeps photo and offers manual entry', async () => {
  const result = await readCapturedReceipt('file:///receipt.jpg', { recognize: async () => { throw new Error('Native decode error'); } });
  assert.equal(result.uri, 'file:///receipt.jpg');
  assert.equal(result.ocrAvailable, true);
  assert.deepEqual(result.items, []);
  assert.match(result.warnings[0], /manualmente/);
});

test('OCR timeout ends the busy state and preserves photo', async () => {
  const result = await readCapturedReceipt('file:///receipt.jpg', { recognize: () => new Promise(() => {}) }, 5);
  assert.equal(result.uri, 'file:///receipt.jpg');
  assert.deepEqual(result.items, []);
  assert.match(result.warnings[0], /No se pudo leer/);
});

test('recognized native output becomes editable unassigned dishes', async () => {
  const result = await readCapturedReceipt('file:///receipt.jpg', { recognize: async () => ({ text: '1 LOMO 25.00\nTOTAL 25.00' }) });
  assert.equal(result.ocrAvailable, true);
  assert.equal(result.items[0].name, 'LOMO');
  assert.deepEqual(result.items[0].participantIds, []);
  assert.equal(result.detectedTotalCents, 2500);
});

test('camera capture persists the image before native recognition and keeps the real extension', async () => {
  const { api, calls } = captureHarness();
  const result = await api.captureReceipt('camera');
  assert.match(result.uri, /^file:\/\/\/documents\/receipts\/boleta-.*\.heic$/);
  assert.deepEqual(calls.map(call => call[0]), ['camera', 'directory', 'copy', 'recognize']);
  assert.equal(calls[2][1].from, 'file:///cache/photo.HEIC');
  assert.equal(calls[2][1].to, result.uri);
  assert.equal(calls[3][1], result.uri);
  assert.equal(result.items[0].totalCents, 2500);
});

test('denying camera permission does not launch the camera or write files', async () => {
  const { api, calls } = captureHarness({ 'expo-image-picker': { requestCameraPermissionsAsync: async () => ({ granted: false, canAskAgain: false }) } });
  await assert.rejects(api.captureReceipt('camera'), /Actívala en Ajustes/);
  assert.equal(calls.length, 0);
});

test('cancelled gallery selection does not create a receipt', async () => {
  const { api, calls } = captureHarness({ 'expo-image-picker': { launchImageLibraryAsync: async () => ({ canceled: true, assets: null }) } });
  assert.equal(await api.captureReceipt('library'), null);
  assert.equal(calls.length, 0);
});

test('disk-full error does not claim the photo was saved or attempt OCR', async () => {
  const { api, calls } = captureHarness({ 'expo-file-system/legacy': { makeDirectoryAsync: async () => { throw new Error('ENOSPC'); } } });
  await assert.rejects(api.captureReceipt('library'), /Revisa el espacio/);
  assert.equal(calls.some(call => call[0] === 'recognize'), false);
});

test('picker failure reports a recoverable action in Spanish', async () => {
  const { api } = captureHarness({ 'expo-image-picker': { launchCameraAsync: async () => { throw new Error('No camera'); } } });
  await assert.rejects(api.captureReceipt('camera'), /añade los consumos manualmente/);
});

test('Android activity recreation can recover the selected image', async () => {
  const { api, calls } = captureHarness({ 'react-native': { Platform: { OS: 'android' } } });
  const result = await api.recoverPendingReceipt();
  assert.ok(result.uri.startsWith('file:///documents/receipts/'));
  assert.deepEqual(calls.map(call => call[0]), ['directory', 'copy', 'recognize']);
});
