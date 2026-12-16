// Versionen vergeben (seit v5.81): Damit parallele Agenten sich nicht in Versionsnummern, Cache-Version und Änderungsverlauf
// in die Quere kommen, schreibt jedes Paket seinen Eintrag als eigene Datei nach docs/changes/ (ohne Versionsnummer). Erst beim
// Zusammenführen auf main vergibt dieses Skript die Nummern: je Datei die nächste freie Version (oben im Änderungsverlauf),
// einmal je Lauf CACHE_VERSION in sw.js + 1, dann löscht es die eingesammelten Dateien.
//
// Eintrag (docs/changes/<thema>.md, eine Zeile, Markdown wie im Änderungsverlauf, ohne „- vX.YY:“):
//   **Staubwolke am Bagger** (§6 „Bagger“, nur Bild): Solange ein Bagger …
// Aufruf (im Repo-Wurzelordner, auf dem neuesten main):  npm run release        (nur ansehen: npm run release -- --dry)
// Hauptversion (selten, nur auf Daniels Auftrag):  npm run release -- --major   (--dry geht auch)
//   Der erste Eintrag des Laufs bekommt die nächste Hauptversion mit .0 (v5.449 → v6.0), weitere Einträge desselben Laufs
//   zählen von dort weiter (v6.1 …); CACHE_VERSION wie immer einmal + 1, js/version.js auf die oberste Version.
import { readFileSync, writeFileSync, readdirSync, statSync, unlinkSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
export const CHANGES_DIR = HERE('docs/changes/');
const CHANGELOG = HERE('docs/changelog.md');
const SW = HERE('sw.js');
const VERSION_JS = HERE('js/version.js');

/** Einträge in docs/changes/ (ohne README.md), älteste zuerst (Dateizeit, dann Name). */
export function pendingChanges(dir = CHANGES_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .map((f) => ({ file: dir + f, name: f, t: statSync(dir + f).mtimeMs, text: readFileSync(dir + f, 'utf8').trim() }))
    .sort((a, b) => a.t - b.t || a.name.localeCompare(b.name));
}

/** Prüft einen Eintrag: eine Zeile, beginnt mit **Titel**, keine eigene Versionsnummer. Rückgabe: Fehlertext oder null. */
export function checkChange(text) {
  if (!text) return 'leer';
  if (text.includes('\n')) return 'mehr als eine Zeile';
  if (!text.startsWith('**')) return 'muss mit **Titel** beginnen';
  if (/^-?\s*v\d+\.\d+/.test(text)) return 'keine Versionsnummer angeben (vergibt npm run release)';
  return null;
}

/** Höchste Version oben im Änderungsverlauf, z. B. [5, 80]. */
export function topVersion(log) {
  const m = log.match(/^- v(\d+)\.(\d+)/m);
  if (!m) throw new Error('docs/changelog.md: keine Version gefunden');
  return [Number(m[1]), Number(m[2])];
}

/** Inhalt von js/version.js für die oberste Version (Spielversion, seit SP1 in Spielstände geschrieben). */
export function versionSource(version) {
  return `export const GAME_VERSION = '${version}';\n`;
}

/** Neuer Änderungsverlauf und neues sw.js für die Einträge (rein, ohne Dateizugriff).
 *  Mit `major` beginnt der erste Eintrag die nächste Hauptversion (v5.80 → v6.0), die übrigen zählen von dort weiter. */
export function applyRelease(log, sw, changes, { major: nextMajor = false } = {}) {
  let [major, minor] = topVersion(log);
  if (nextMajor && changes.length) {
    major++;
    minor = -1; // der erste Eintrag zählt unten auf .0
  }
  const m = sw.match(/const CACHE_VERSION = 'frontline-v(\d+)';/);
  if (!m) throw new Error('sw.js: CACHE_VERSION nicht gefunden');
  const cache = Number(m[1]) + 1;
  const lines = changes.map((c) => {
    minor++;
    return `- v${major}.${minor}: ${c.text} Cache v${cache}.`;
  });
  const i = log.search(/^- v\d+\.\d+/m);
  const newLog = log.slice(0, i) + lines.reverse().join('\n') + '\n' + log.slice(i);
  const newSw = sw.replace(m[0], `const CACHE_VERSION = 'frontline-v${cache}';`);
  const versions = lines.map((l) => l.slice(2, l.indexOf(':'))).reverse();
  return { newLog, newSw, versions, cache, top: versions[versions.length - 1] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dry = process.argv.includes('--dry');
  const major = process.argv.includes('--major');
  const changes = pendingChanges();
  if (!changes.length) {
    console.log('Keine Einträge in docs/changes/: nichts zu tun.');
    process.exit(0);
  }
  const bad = changes.map((c) => [c.name, checkChange(c.text)]).filter(([, e]) => e);
  if (bad.length) {
    for (const [n, e] of bad) console.error(`docs/changes/${n}: ${e}`);
    process.exit(1);
  }
  const { newLog, newSw, versions, cache, top } = applyRelease(readFileSync(CHANGELOG, 'utf8'), readFileSync(SW, 'utf8'), changes, { major });
  changes.forEach((c, k) => console.log(`${versions[k]}  ← docs/changes/${c.name}`));
  console.log(`CACHE_VERSION → frontline-v${cache}, js/version.js → ${top}`);
  if (dry) process.exit(0);
  writeFileSync(CHANGELOG, newLog);
  writeFileSync(SW, newSw);
  writeFileSync(VERSION_JS, versionSource(top));
  for (const c of changes) unlinkSync(c.file);
  // Erzeugte Doku gleich mit (Paket „Aussagekräftige Tests“): Symbol-Index und PRD-Tabellen, sonst blieben die Form-Tests rot
  for (const tool of ['tools/index.mjs', 'tools/doc-tables.mjs']) {
    const r = spawnSync(process.execPath, [HERE(tool)], { stdio: 'inherit' });
    if (r.status) process.exit(r.status);
  }
  console.log('Eingetragen, Symbol-Index und PRD-Tabellen neu erzeugt. Jetzt npm test, committen, nach main pushen.');
}
