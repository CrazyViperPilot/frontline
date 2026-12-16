// Versionen vergeben (tools/release.mjs, seit v5.81): Einträge aus docs/changes/ bekommen fortlaufende Versionen, der Cache wird
// einmal erhöht, offene Einträge sind gültig. Mit major (npm run release -- --major) bekommt der erste Eintrag die nächste
// Hauptversion mit .0 (v5.80 → v6.0), weitere Einträge desselben Laufs zählen von dort weiter (v6.1 …).
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyRelease, checkChange, pendingChanges, topVersion } from '../tools/release.mjs';

const LOG = '# Änderungsverlauf\n\n> Hinweis\n\n- v5.80: **Alt**: Text. Cache v191.\n- v5.79: **Älter**.\n';
const SW = "const CACHE_VERSION = 'frontline-v191';\nconst X = 1;\n";

test('release: zwei Einträge werden v5.81 und v5.82 (neueste oben), Cache einmal + 1', () => {
  const { newLog, newSw, versions, cache } = applyRelease(LOG, SW, [{ text: '**Erst**: a.' }, { text: '**Dann**: b.' }]);
  assert.deepEqual(versions, ['v5.81', 'v5.82']);
  assert.equal(cache, 192);
  assert.match(newSw, /frontline-v192/);
  const tops = [...newLog.matchAll(/^- (v\d+\.\d+)/gm)].map((m) => m[1]);
  assert.deepEqual(tops, ['v5.82', 'v5.81', 'v5.80', 'v5.79']);
  assert.ok(newLog.includes('- v5.82: **Dann**: b. Cache v192.'));
  assert.ok(newLog.startsWith('# Änderungsverlauf\n\n> Hinweis\n\n- v5.82'));
});

test('release: Einträge prüfen (eine Zeile, Titel, keine Versionsnummer)', () => {
  assert.equal(checkChange('**Titel**: Text.'), null);
  assert.ok(checkChange('Titel ohne Sterne'));
  assert.ok(checkChange('**A**\n**B**'));
  assert.ok(checkChange('- v5.90: **A**'));
  assert.deepEqual(topVersion(LOG), [5, 80]);
});

test('release: offene Einträge in docs/changes/ sind gültig', () => {
  for (const c of pendingChanges()) assert.equal(checkChange(c.text), null, `docs/changes/${c.name}`);
});

test('release: major – ein Eintrag wird v6.0, Cache einmal + 1, oberste Version v6.0', () => {
  const { newLog, newSw, versions, cache, top } = applyRelease(LOG, SW, [{ text: '**Sechs**: a.' }], { major: true });
  assert.deepEqual(versions, ['v6.0']);
  assert.equal(top, 'v6.0');
  assert.equal(cache, 192);
  assert.match(newSw, /frontline-v192/);
  assert.ok(newLog.includes('- v6.0: **Sechs**: a. Cache v192.\n- v5.80:'));
  assert.deepEqual(topVersion(newLog), [6, 0]);
});

test('release: major – weitere Einträge zählen von v6.0 an weiter (v6.1, v6.2), neueste oben', () => {
  const { newLog, versions, top } = applyRelease(LOG, SW, [{ text: '**A**: a.' }, { text: '**B**: b.' }, { text: '**C**: c.' }], { major: true });
  assert.deepEqual(versions, ['v6.0', 'v6.1', 'v6.2']);
  assert.equal(top, 'v6.2');
  const tops = [...newLog.matchAll(/^- (v\d+\.\d+)/gm)].map((m) => m[1]);
  assert.deepEqual(tops, ['v6.2', 'v6.1', 'v6.0', 'v5.80', 'v5.79']);
  assert.ok(newLog.includes('- v6.0: **A**: a.'));
});

test('release: nach einem 6.0-Eintrag ist topVersion [6, 0] und ohne major geht es mit v6.1 weiter', () => {
  const { newLog } = applyRelease(LOG, SW, [{ text: '**Sechs**: a.' }], { major: true });
  assert.deepEqual(topVersion(newLog), [6, 0]);
  const next = applyRelease(newLog, SW, [{ text: '**Danach**: b.' }]);
  assert.deepEqual(next.versions, ['v6.1']);
  const again = applyRelease(newLog, SW, [{ text: '**Noch ein Hauptsprung**: c.' }], { major: true });
  assert.deepEqual(again.versions, ['v7.0']);
});

test('release: ohne major (auch major: false) bleibt alles wie bisher', () => {
  const a = applyRelease(LOG, SW, [{ text: '**Erst**: a.' }, { text: '**Dann**: b.' }]);
  const b = applyRelease(LOG, SW, [{ text: '**Erst**: a.' }, { text: '**Dann**: b.' }], { major: false });
  assert.deepEqual(b, a);
  assert.deepEqual(a.versions, ['v5.81', 'v5.82']);
});
