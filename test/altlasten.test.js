// Altlasten-Bremse: Versionsvermerke („seit v…“) in Code-Kommentaren und Exporte ohne Nutzer dürfen nicht mehr werden.
// Geschichte gehört nach docs/changes/, Kommentare beschreiben den heutigen Stand. Weniger als die Grenze ist grün;
// wer aufräumt, darf die Grenzen unten auf den neuen Stand senken (nie erhöhen).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { findDeadExports } from '../tools/deadcode.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Obergrenzen (Stand 2026-12-03); beim Aufräumen senken.
const MAX_VERMERKE_JS = 546; // js/ ohne js/vendor
const MAX_VERMERKE_TOOLS_TEST = 84; // tools/ und test/
const MAX_EXPORTE_INTERN = 10; // Exporte, die nur die eigene Datei nutzt
const MAX_EXPORTE_TOT = 0; // Exporte, die niemand nutzt

const VERMERK = /seit v\d/g;
const HINWEIS = 'Neue Versionsvermerke nicht in Kommentare schreiben: Geschichte gehört nach docs/changes/. '
  + 'Beim Aufräumen darf die Grenze in test/altlasten.test.js gesenkt werden.';

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n.startsWith('.')) continue;
    const p = join(dir, n);
    if (p === join(ROOT, 'js', 'vendor')) continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(m?js)$/.test(n)) out.push(p);
  }
  return out;
}

/** Vermerke je Datei (relativer Pfad → Anzahl). */
function count(dirs) {
  const m = new Map();
  for (const d of dirs) for (const p of walk(join(ROOT, d))) {
    const k = (readFileSync(p, 'utf8').match(VERMERK) || []).length;
    if (k) m.set(relative(ROOT, p), k);
  }
  return m;
}

/** Dateien mit mehr Vermerken als in main; ohne Git die Treffer der Datei mit den meisten. */
function culprits(perFile) {
  try {
    const out = [];
    for (const [f, k] of perFile) {
      let old = 0;
      try { old = (execFileSync('git', ['show', `origin/main:${f}`], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().match(VERMERK) || []).length; } catch { /* neue Datei */ }
      if (k > old) out.push(`${f}: ${k} (main: ${old})`);
    }
    if (out.length) return 'Mehr als in main: ' + out.join(', ');
  } catch { /* kein Git */ }
  const [top] = [...perFile].sort((a, b) => b[1] - a[1]);
  if (!top) return '';
  const hits = readFileSync(join(ROOT, top[0]), 'utf8').split('\n')
    .map((l, i) => (VERMERK.test(l) ? `${top[0]}:${i + 1}` : null)).filter(Boolean);
  return 'Meiste Treffer: ' + hits.join(', ');
}

const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);

test('Versionsvermerke in js/ wachsen nicht', () => {
  const m = count(['js']);
  const n = sum(m);
  if (n > MAX_VERMERKE_JS) assert.fail(`${n} Vermerke in js/ (Grenze ${MAX_VERMERKE_JS}). ${HINWEIS}\n${culprits(m)}`);
});

test('Versionsvermerke in tools/ und test/ wachsen nicht', () => {
  const m = count(['tools', 'test']);
  const n = sum(m);
  if (n > MAX_VERMERKE_TOOLS_TEST) assert.fail(`${n} Vermerke in tools/ und test/ (Grenze ${MAX_VERMERKE_TOOLS_TEST}). ${HINWEIS}\n${culprits(m)}`);
});

test('Ungenutzte Exporte wachsen nicht (npm run deadcode) [langsam]', () => {
  const { intern, tot } = findDeadExports();
  const list = (a) => a.map((r) => `${r.name} (${r.file}:${r.line})`).join(', ');
  assert.ok(tot.length <= MAX_EXPORTE_TOT, `Ganz ungenutzte Exporte, Export und Code entfernen: ${list(tot)}`);
  assert.ok(intern.length <= MAX_EXPORTE_INTERN,
    `${intern.length} Exporte nur in der eigenen Datei genutzt (Grenze ${MAX_EXPORTE_INTERN}); Schlüsselwort export entfernen. `
    + `Beim Aufräumen Grenze senken. Alle: ${list(intern)}`);
});
