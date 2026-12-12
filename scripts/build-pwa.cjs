const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const OUTPUT_DIRECTORY = 'dist-web';
const GENERATED_FILES = new Set(['sw.js', '_headers', '_redirects']);
const ROOT_ASSETS = new Set(['index.html', 'manifest.json', 'icon.svg', 'favicon.ico']);
const STATIC_EXTENSION = /\.(?:js|css|png|jpg|jpeg|gif|webp|avif|svg|ico|ttf|otf|woff2?)$/i;
const BRAND_STROKE = [[325, 170], [210, 170], [175, 205], [175, 230], [210, 256], [298, 256], [337, 287], [337, 315], [302, 342], [187, 342]];

function isStaticAsset(relativePath) {
  if (ROOT_ASSETS.has(relativePath)) return true;
  return /^(?:_expo\/static\/|assets\/|icons\/)/.test(relativePath) && STATIC_EXTENSION.test(relativePath);
}

function collectAssets(directory) {
  const files = [];
  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error(`No se permiten enlaces simbólicos en la publicación: ${entry.name}`);
      const absolutePath = path.join(current, entry.name);
      if (entry.isDirectory()) walk(absolutePath);
      else {
        const relativePath = path.relative(directory, absolutePath).split(path.sep).join('/');
        if (!GENERATED_FILES.has(relativePath) && isStaticAsset(relativePath)) files.push(relativePath);
      }
    }
  }
  walk(directory);
  return files.sort();
}

function contentVersion(directory, files) {
  const hash = crypto.createHash('sha256');
  // Worker logic changes need a new cache too, even when app assets are unchanged.
  hash.update(createServiceWorker(files, 'content-version-placeholder'));
  for (const file of files) hash.update(file).update('\0').update(fs.readFileSync(path.join(directory, file))).update('\0');
  return hash.digest('hex').slice(0, 20);
}

function createServiceWorker(files, version) {
  return `/* Generated from exported assets. Never cache receipts, backups, API calls or user data. */
'use strict';
const VERSION = ${JSON.stringify(version)};
const FILES = ${JSON.stringify(files, null, 2)};
const SCOPE = new URL(self.registration.scope);
const CACHE_PREFIX = 'splitsubs-shell-' + encodeURIComponent(SCOPE.href) + '-';
const CACHE_NAME = CACHE_PREFIX + VERSION;
const ASSETS = new Set(FILES.map(file => new URL(file, SCOPE).href));
const INDEX = new URL('index.html', SCOPE).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      await cache.addAll([...ASSETS].map(url => new Request(url, { cache: 'reload', credentials: 'same-origin' })));
    } catch (error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }
    // Do not skipWaiting: let all open forms finish before activating an update.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME).map(name => caches.delete(name)));
    // Do not clients.claim(): an open page keeps its own application version.
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE.origin) return;
  const isAppNavigation = request.mode === 'navigate' && (url.pathname === SCOPE.pathname || url.pathname === new URL('index.html', SCOPE).pathname);
  if (!isAppNavigation && (url.search || url.hash)) return;
  if (!isAppNavigation && !ASSETS.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (isAppNavigation) {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) return fresh;
      } catch { /* Use the installed shell while offline. */ }
      return (await cache.match(INDEX)) || Response.error();
    }
    const saved = await cache.match(url.href);
    return saved || fetch(request);
  })());
});
`;
}

async function writeIcons(destination) {
  // A code-native vector mark matching public/icon.svg, rasterized at 2x for crisp edges.
  const Jimp = require('jimp-compact');
  const size = 1024;
  const image = new Jimp(size, size, 0x6558e8ff);
  image.scan(0, 0, size, size, function (x, y, index) {
    const px = (x + 0.5) / 2;
    const py = (y + 0.5) / 2;
    for (let segment = 1; segment < BRAND_STROKE.length; segment += 1) {
      const [ax, ay] = BRAND_STROKE[segment - 1];
      const [bx, by] = BRAND_STROKE[segment];
      const dx = bx - ax;
      const dy = by - ay;
      const fraction = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(px - ax - fraction * dx, py - ay - fraction * dy) <= 21) {
        this.bitmap.data.writeUInt32BE(0xffffffff, index);
        break;
      }
    }
  });
  fs.mkdirSync(destination, { recursive: true });
  for (const [name, pixels] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
    await image.clone().resize(pixels, pixels, Jimp.RESIZE_BICUBIC).writeAsync(path.join(destination, name));
  }
}

async function buildPwa(projectDirectory = root) {
  const output = path.join(projectDirectory, OUTPUT_DIRECTORY);
  const indexFile = path.join(output, 'index.html');
  if (!fs.existsSync(indexFile)) throw new Error('Primero exporta la web con Expo a dist-web.');
  const html = fs.readFileSync(indexFile, 'utf8');
  if (!html.includes('SPLITSUBS_PWA_PRODUCTION')) throw new Error('Falta la plantilla web de SplitSubs.');
  fs.writeFileSync(indexFile, html.replace('var production = false; /* SPLITSUBS_PWA_PRODUCTION */', 'var production = true; /* SPLITSUBS_PWA_PRODUCTION */'));
  await writeIcons(path.join(projectDirectory, 'public', 'icons'));
  fs.mkdirSync(path.join(output, 'icons'), { recursive: true });
  for (const name of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
    fs.copyFileSync(path.join(projectDirectory, 'public', 'icons', name), path.join(output, 'icons', name));
  }
  for (const name of ['manifest.json', 'icon.svg']) fs.copyFileSync(path.join(projectDirectory, 'public', name), path.join(output, name));
  const files = collectAssets(output);
  if (!files.some(file => /^_expo\/static\/.*\.js$/.test(file))) throw new Error('Falta el código compilado de Expo en dist-web.');
  const version = contentVersion(output, files);
  fs.writeFileSync(path.join(output, 'sw.js'), createServiceWorker(files, version));
  fs.writeFileSync(path.join(output, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: same-origin\n  X-Frame-Options: DENY\n/sw.js\n  Cache-Control: no-cache, no-store, must-revalidate\n/index.html\n  Cache-Control: no-cache, must-revalidate\n/\n  Cache-Control: no-cache, must-revalidate\n/manifest.json\n  Cache-Control: no-cache, must-revalidate\n/_expo/static/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
  fs.writeFileSync(path.join(output, '_redirects'), '/* /index.html 200\n');
  console.log(`SplitSubs PWA: ${files.length} archivos sin datos personales; versión ${version}. Publica dist-web mediante HTTPS.`);
  return { output, files, version };
}

module.exports = { buildPwa, collectAssets, contentVersion, createServiceWorker, isStaticAsset, writeIcons };
if (require.main === module) buildPwa().catch(error => { console.error(error.message); process.exitCode = 1; });
