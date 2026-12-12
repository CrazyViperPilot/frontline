// Dateilisten der Doku: Jede Datei unter js/ steht in der CLAUDE.md ihres Ordners oder eines Elternordners unter js/
// (Zeile mit Zweck und Exporten) oder in ARCHITEKTUR.md (§7 nennt die kleinen Ordner direkt). Ausgenommen ist nur der
// Karteneditor (js/editor/, Zeile in docs/feature-landkarte.md). Fehlt eine Datei, steht sie in der Meldung; dann in der CLAUDE.md
// ihres Ordners nachtragen. Dazu Größengrenzen, damit die Doku billig zu lesen bleibt: Ordnerdateien höchstens 4 KB und
// 200 Zeichen je Zeile, ARCHITEKTUR.md unter 30 000 Bytes und 250 Zeichen je Zeile, Feature-Landkarte höchstens 20 000 Bytes.
// Erklärungen zu einem Ordner gehören nach docs/architektur/<ordner>.md, nicht in die Ordnerdatei.
import test from './formtest.js';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, basename, dirname } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXEMPT = ['js/editor/'];
const FOLDER_MAX_BYTES = 4096;
const FOLDER_MAX_LINE = 200;
const ARCH_MAX_BYTES = 30000;
const ARCH_MAX_LINE = 250;
const MAP_MAX_BYTES = 20000;

/** Alle Dateien unter js/ mit der Endung `ext` (relativ zur Wurzel, Pfade mit /). */
function filesUnderJs(ext, dir = join(ROOT, 'js'), out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) filesUnderJs(ext, path, out);
    else if (name.endsWith(ext)) out.push(relative(ROOT, path).split('\\').join('/'));
  }
  return out.sort();
}

const jsFiles = () => filesUnderJs('.js');
const folderDocs = () => filesUnderJs('CLAUDE.md');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = (text, file) => new RegExp(`(?<![\\w-])${escapeRe(basename(file))}(?![\\w-])`).test(text);

/** CLAUDE.md-Texte des Ordners von `file` und aller Elternordner bis js/. */
function docsAbove(file) {
  const out = [];
  for (let dir = dirname(file); dir === 'js' || dir.startsWith('js/'); dir = dirname(dir)) {
    const doc = `${dir}/CLAUDE.md`;
    if (existsSync(join(ROOT, doc))) out.push(read(doc));
  }
  return out;
}

test('Jede Datei unter js/ steht in der CLAUDE.md ihres Ordners (oder darüber) oder in ARCHITEKTUR.md', () => {
  const arch = read('ARCHITEKTUR.md');
  const missing = jsFiles()
    .filter((f) => !EXEMPT.some((p) => f.startsWith(p)))
    .filter((f) => !names(arch, f) && !docsAbove(f).some((doc) => names(doc, f)));
  assert.deepEqual(missing, [], `Dateien unter js/ ohne Eintrag (in der CLAUDE.md ihres Ordners nachtragen):\n${missing.join('\n')}`);
});

test('Ordnerdateien js/**/CLAUDE.md: höchstens 4 KB, keine Zeile über 200 Zeichen, nur vorhandene Dateien', () => {
  const docs = folderDocs();
  assert.ok(docs.length >= 5, `zu wenige Ordnerdateien gefunden: ${docs.join(', ')}`);
  const known = new Set(jsFiles().map((f) => basename(f)));
  for (const doc of docs) {
    const text = read(doc);
    const bytes = Buffer.byteLength(text, 'utf8');
    assert.ok(bytes <= FOLDER_MAX_BYTES, `${doc}: ${bytes} Bytes (höchstens ${FOLDER_MAX_BYTES})`);
    text.split('\n').forEach((line, i) => {
      assert.ok(line.length <= FOLDER_MAX_LINE, `${doc}:${i + 1}: ${line.length} Zeichen (höchstens ${FOLDER_MAX_LINE})`);
    });
    const stale = [...text.matchAll(/`(?:[\w-]+\/)*([\w-]+\.js)`/g)].map((m) => m[1]).filter((n) => !known.has(n));
    assert.deepEqual(stale, [], `${doc} nennt Dateien, die es unter js/ nicht gibt`);
  }
});

test('Ordnerdateien des Server-Teils (api/CLAUDE.md, admin/ darin oder eigene): höchstens 4 KB, keine Zeile über 200 Zeichen', () => {
  const docs = ['api/CLAUDE.md', 'admin/CLAUDE.md'].filter((d) => existsSync(join(ROOT, d)));
  assert.ok(docs.includes('api/CLAUDE.md'), 'api/CLAUDE.md fehlt');
  for (const doc of docs) {
    const text = read(doc);
    const bytes = Buffer.byteLength(text, 'utf8');
    assert.ok(bytes <= FOLDER_MAX_BYTES, `${doc}: ${bytes} Bytes (höchstens ${FOLDER_MAX_BYTES})`);
    text.split('\n').forEach((line, i) => {
      assert.ok(line.length <= FOLDER_MAX_LINE, `${doc}:${i + 1}: ${line.length} Zeichen (höchstens ${FOLDER_MAX_LINE})`);
    });
    const names = new Set([...readdirSync(join(ROOT, 'api')), ...readdirSync(join(ROOT, 'api/lib')), ...readdirSync(join(ROOT, 'admin'))]);
    const stale = [...text.matchAll(/`(?:[\w-]+\/)*([\w-]+\.(?:php|js|css|html))`/g)].map((m) => m[1])
      .filter((n) => !names.has(n) && n !== 'config.php' && n !== 'balance.js' && n !== 'sw.js' && !n.endsWith('.test.js'));
    assert.deepEqual(stale, [], `${doc} nennt Dateien, die es in api/ oder admin/ nicht gibt`);
  }
});

test('ARCHITEKTUR.md bleibt schlank: unter 30 000 Bytes, keine Zeile über 250 Zeichen', () => {
  const text = read('ARCHITEKTUR.md');
  const bytes = Buffer.byteLength(text, 'utf8');
  assert.ok(bytes < ARCH_MAX_BYTES, `ARCHITEKTUR.md: ${bytes} Bytes (unter ${ARCH_MAX_BYTES}); Dateilisten gehören in die CLAUDE.md der Ordner`);
  const long = text.split('\n').map((line, i) => [i + 1, line.length]).filter(([, n]) => n > ARCH_MAX_LINE);
  assert.deepEqual(long, [], 'ARCHITEKTUR.md: Zeilen über 250 Zeichen ([Zeile, Länge]) an Satzgrenzen umbrechen');
});

test('Feature-Landkarte docs/feature-landkarte.md: höchstens 20 000 Bytes, keine Zeile über 250 Zeichen', () => {
  const text = read('docs/feature-landkarte.md');
  const bytes = Buffer.byteLength(text, 'utf8');
  assert.ok(bytes <= MAP_MAX_BYTES, `docs/feature-landkarte.md: ${bytes} Bytes (höchstens ${MAP_MAX_BYTES}); Zeilen kürzen oder zusammenfassen`);
  const long = text.split('\n').map((line, i) => [i + 1, line.length]).filter(([, n]) => n > ARCH_MAX_LINE);
  assert.deepEqual(long, [], 'docs/feature-landkarte.md: Zeilen über 250 Zeichen ([Zeile, Länge])');
});

// Paket „Doku-Wächter“: Die Spalten der Feature-Landkarte und die Index-Verweise der Ordnerdateien zeigen auf echte Dateien.
const ticks = (s) => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

test('Feature-Landkarte: jede PRD-Datei, jedes Hauptmodul und jede Testdatei der Tabelle gibt es', () => {
  const rows = read('docs/feature-landkarte.md').split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Feature'));
  assert.ok(rows.length >= 50, `zu wenige Zeilen in der Feature-Landkarte gefunden (${rows.length}): Muster prüfen`);
  const jsNames = new Set(jsFiles().map((f) => basename(f)));
  const problems = [];
  for (const row of rows) {
    const [feature, prd, main, , tests] = row.split('|').slice(1, -1).map((c) => c.trim());
    for (const p of ticks(prd)) {
      const ok = p === 'PRD.md' || existsSync(join(ROOT, 'docs/prd', `${p}.md`)) || (p.includes('/') && existsSync(join(ROOT, p)));
      if (!ok) problems.push(`${feature}: PRD \`${p}\` (Name unter docs/prd/ ohne .md, oder PRD.md)`);
    }
    // Spalte Hauptmodul: Pfade unter js/ (sonst ab Wurzel); ein bloßer Dateiname liegt im Ordner davor (irgendwo unter js/)
    // oder in der Wurzel (`sw.js`); Bezeichner werden übersprungen.
    for (const p of ticks(main).filter((x) => /\.(?:js|php|html)$/.test(x))) {
      const ok = p.includes('/') ? existsSync(join(ROOT, 'js', p)) || existsSync(join(ROOT, p)) : jsNames.has(p) || existsSync(join(ROOT, p));
      if (!ok) problems.push(`${feature}: Hauptmodul \`${p}\``);
    }
    for (const t of ticks(tests)) {
      if (!existsSync(join(ROOT, 'test', `${t}.test.js`))) problems.push(`${feature}: Test \`${t}\` (test/${t}.test.js fehlt)`);
    }
  }
  assert.deepEqual(problems, [], 'Feature-Landkarte nennt Dateien, die es nicht gibt: Spalte korrigieren '
    + '(Test aufgeteilt? die passenden Dateien wie `game-regeln` eintragen)');
});

test('Ordnerdateien: jede Datei aus „Exporte dieses Ordners“ gibt es unter docs/index/ (`*` als Platzhalter)', () => {
  const index = readdirSync(join(ROOT, 'docs/index'));
  const problems = [];
  for (const doc of folderDocs()) {
    for (const line of read(doc).split('\n').filter((l) => l.startsWith('Exporte dieses Ordners'))) {
      for (const name of ticks(line).filter((t) => t.endsWith('.md')).map((t) => t.replace(/^docs\/index\//, ''))) {
        const re = new RegExp(`^${name.split('*').map(escapeRe).join('.*')}$`);
        if (!index.some((f) => re.test(f))) problems.push(`${doc}: ${name}`);
      }
    }
  }
  assert.deepEqual(problems, [], 'Index-Verweise ohne Datei unter docs/index/ (geteilte Indexe allgemein als `docs/index/<ordner>-*.md` nennen)');
});
