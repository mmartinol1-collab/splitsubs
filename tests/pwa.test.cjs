const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { buildPwa, collectAssets, contentVersion, createServiceWorker, isStaticAsset, writeIcons } = require('../scripts/build-pwa.cjs');
const root = path.resolve(__dirname, '..');

function workerHarness(files = ['index.html', '_expo/static/js/web/app-hash.js']) {
  const handlers = {};
  const stored = new Map();
  const deleted = [];
  const scope = 'https://splitsubs.test/';
  const cacheName = 'splitsubs-shell-' + encodeURIComponent(scope) + '-build123';
  let rejectInstall = false;
  let networkCalls = 0;
  const cache = {
    async addAll(requests) {
      if (rejectInstall) throw new Error('network failed');
      for (const request of requests) stored.set(request.url, 'cached:' + request.url);
    },
    async match(url) { return stored.get(url); },
  };
  const context = {
    self: { registration: { scope }, addEventListener: (event, handler) => { handlers[event] = handler; } },
    caches: {
      async open(name) { assert.equal(name, cacheName); return cache; },
      async keys() { return [cacheName, cacheName.replace('build123', 'oldbuild'), 'unrelated-app', 'splitsubs-shell-other-scope-old']; },
      async delete(name) { deleted.push(name); },
    },
    URL, Request,
    async fetch() { networkCalls += 1; return 'network'; },
  };
  vm.runInNewContext(createServiceWorker(files, 'build123'), context);
  return {
    handlers, stored, deleted, cacheName,
    failInstall() { rejectInstall = true; },
    networkCalls: () => networkCalls,
    async lifecycle(name) {
      let pending;
      handlers[name]({ waitUntil(promise) { pending = promise; } });
      await pending;
    },
    async fetch(url, options = {}) {
      let response;
      let intercepted = false;
      const request = { url, method: 'GET', mode: 'cors', headers: new Headers(), ...options };
      handlers.fetch({ request, respondWith(promise) { intercepted = true; response = promise; } });
      return { intercepted, response: await response };
    },
  };
}

test('PWA manifest has Spanish identity, relative scope and installable icons', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.json'), 'utf8'));
  assert.equal(manifest.name, 'SplitSubs');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'es-PE');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  assert.deepEqual(manifest.icons.map(icon => icon.sizes), ['192x192', '512x512']);
  assert.match(manifest.icons[1].purpose, /maskable/);
});

test('HTML explains installation/storage and never reloads or caches development', () => {
  const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  assert.match(html, /lang="es-PE"/);
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /Compartir → Añadir a pantalla de inicio/);
  assert.match(html, /no se sincronizan/);
  assert.match(html, /Guarda tus cambios/);
  assert.match(html, /var production = false/);
  assert.match(html, /production && 'serviceWorker' in navigator && window.isSecureContext/);
  assert.doesNotMatch(html, /location\.reload|skipWaiting\(|https?:\/\/[^\s<]+/);
});

test('precache includes only allowlisted compiled app files, never backup/API/source maps', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'splitsubs-pwa-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  for (const file of ['index.html', 'manifest.json', '_expo/static/js/web/app-abc.js', 'icons/icon-512.png', 'assets/font.ttf', 'backup.json', 'receipts/photo.png', '.env', 'sw.js', '_expo/static/js/web/app-abc.js.map']) {
    const target = path.join(directory, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, file);
  }
  assert.deepEqual(collectAssets(directory), ['_expo/static/js/web/app-abc.js', 'assets/font.ttf', 'icons/icon-512.png', 'index.html', 'manifest.json']);
  assert.equal(isStaticAsset('api/accounts.json'), false);
  assert.equal(isStaticAsset('storage/users.json'), false);
  const files = collectAssets(directory);
  const initial = contentVersion(directory, files);
  assert.equal(contentVersion(directory, files), initial);
  fs.appendFileSync(path.join(directory, 'index.html'), 'updated');
  assert.notEqual(contentVersion(directory, files), initial);
});

test('worker precaches build atomically and activation preserves other apps caches', async () => {
  const worker = workerHarness();
  await worker.lifecycle('install');
  assert.equal(worker.stored.size, 2);
  await worker.lifecycle('activate');
  assert.deepEqual(worker.deleted, [worker.cacheName.replace('build123', 'oldbuild')]);
});

test('failed offline installation discards only the incomplete new build cache', async () => {
  const worker = workerHarness();
  worker.failInstall();
  await assert.rejects(worker.lifecycle('install'), /network failed/);
  assert.deepEqual(worker.deleted, [worker.cacheName]);
});

test('installed app root and exact assets are available without the network', async () => {
  const worker = workerHarness();
  await worker.lifecycle('install');
  for (const url of ['https://splitsubs.test/', 'https://splitsubs.test/index.html']) {
    const result = await worker.fetch(url, { mode: 'navigate' });
    assert.equal(result.response, 'cached:https://splitsubs.test/index.html');
  }
  const asset = await worker.fetch('https://splitsubs.test/_expo/static/js/web/app-hash.js');
  assert.equal(asset.intercepted, true);
  assert.match(asset.response, /^cached:/);
  assert.equal(worker.networkCalls(), 0);
});

test('worker ignores private/dynamic requests, parameters, ranges and other origins', async () => {
  const worker = workerHarness();
  for (const [url, options] of [
    ['https://splitsubs.test/api/groups', {}],
    ['https://splitsubs.test/backup.json', {}],
    ['https://splitsubs.test/receipts/photo.png', {}],
    ['https://splitsubs.test/index.html?token=secret', { mode: 'navigate' }],
    ['https://splitsubs.test/account', { mode: 'navigate' }],
    ['https://other.test/index.html', { mode: 'navigate' }],
    ['https://splitsubs.test/index.html', { method: 'POST' }],
    ['https://splitsubs.test/index.html', { headers: new Headers({ range: 'bytes=0-5' }) }],
  ]) assert.equal((await worker.fetch(url, options)).intercepted, false, url);
});

test('updates cannot replace a running form or delete browser data', () => {
  const code = createServiceWorker(['index.html'], 'test');
  assert.doesNotMatch(code, /self\.skipWaiting\(|self\.clients\.claim\(|indexedDB|localStorage|\.reload\(/);
  assert.match(code, /name\.startsWith\(CACHE_PREFIX\)/);
  assert.match(code, /cache: 'reload'/);
});

test('generated branded PNG icons have actual install dimensions and opaque background', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'splitsubs-pwa-icons-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  await writeIcons(directory);
  const Jimp = require('jimp-compact');
  for (const [name, pixels] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
    const icon = await Jimp.read(path.join(directory, name));
    assert.equal(icon.bitmap.width, pixels);
    assert.equal(icon.bitmap.height, pixels);
    assert.equal(icon.getPixelColor(0, 0), 0x6558e8ff);
  }
});

test('production build generates a deterministic hashed worker and hosting headers from the export', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'splitsubs-pwa-build-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.mkdirSync(path.join(directory, 'public'), { recursive: true });
  fs.mkdirSync(path.join(directory, 'dist-web/_expo/static/js/web'), { recursive: true });
  for (const file of ['index.html', 'manifest.json', 'icon.svg']) {
    fs.copyFileSync(path.join(root, 'public', file), path.join(directory, 'public', file));
  }
  fs.copyFileSync(path.join(directory, 'public/index.html'), path.join(directory, 'dist-web/index.html'));
  fs.writeFileSync(path.join(directory, 'dist-web/_expo/static/js/web/index-0123.js'), 'console.log("app");');
  const first = await buildPwa(directory);
  assert.match(fs.readFileSync(path.join(first.output, 'index.html'), 'utf8'), /var production = true/);
  const worker = fs.readFileSync(path.join(first.output, 'sw.js'), 'utf8');
  assert.ok(worker.includes(first.version));
  assert.ok(worker.includes('_expo/static/js/web/index-0123.js'));
  assert.ok(first.files.includes('icons/apple-touch-icon.png'));
  const headers = fs.readFileSync(path.join(first.output, '_headers'), 'utf8');
  assert.match(headers, /\/sw\.js\n  Cache-Control: no-cache, no-store/);
  assert.equal((await buildPwa(directory)).version, first.version);
});
