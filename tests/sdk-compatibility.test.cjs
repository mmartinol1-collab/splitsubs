const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = require('../package.json');
const expoFile = require.resolve('expo/package.json');
const installedExpo = require(expoFile);
const bundled = require(path.join(path.dirname(expoFile), 'bundledNativeModules.json'));
const semver = require(require.resolve('semver', { paths: [path.dirname(expoFile)] }));

test('project and installed Expo match the iPhone SDK 57', () => {
  assert.equal(semver.major(installedExpo.version), 57);
  assert.ok(semver.satisfies(installedExpo.version, manifest.dependencies.expo));
  const app = require('../app.json').expo;
  assert.ok(!app.sdkVersion || app.sdkVersion === '57.0.0');
});
test('every bundled native dependency is compatible with the installed Expo SDK', () => {
  for (const name of Object.keys(manifest.dependencies)) {
    if (!bundled[name]) continue;
    const installed = require(path.join(root, 'node_modules', name, 'package.json')).version;
    assert.ok(semver.satisfies(installed, bundled[name]), `${name}: ${installed} must satisfy ${bundled[name]}`);
  }
  assert.equal(require('react/package.json').version, require('react-test-renderer/package.json').version);
});
test('native theme plugin and custom OCR iOS target are configured for SDK 57', () => {
  assert.ok(require('../app.json').expo.plugins.includes('expo-system-ui'));
  const podspec = fs.readFileSync(path.join(root, 'modules/receipt-text/ios/ReceiptText.podspec'), 'utf8');
  assert.match(podspec, /:ios => '16\.4'/);
});
test('Windows launcher selects the project folder and uses local Expo, never a downloaded npx package', () => {
  const launcher = fs.readFileSync(path.join(root, 'INICIAR-SPLITSUBS.cmd'), 'utf8');
  assert.match(launcher, /cd \/d "%~dp0"/);
  assert.match(launcher, /call npm start -- --clear/);
  assert.doesNotMatch(launcher, /npx/);
});
