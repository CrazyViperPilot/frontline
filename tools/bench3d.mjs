// Messwerkzeug Ansicht 3D (Paket „Leistungsmessung 3D“): feste Szenen deterministisch in Node (tools/node3d.mjs), je Szene Zoom 1,0 und 0,5,
// stehend und Schwenk 8 px/Bild, je Lauf ein Aufwärmbild und dann N Bilder des Durchlaufs „Objekte“ (objScene). Gemessen wird, was an die
// GPU ginge, nicht wie schnell sie es zeichnet (headless-Chromium rechnet mit Software-WebGL, Bildzeiten von dort sind wertlos):
//   Draw    sichtbare Draw-Calls: Meshes, Linien, Punkte mit Instanzen auf Ebene 0 (Teilbaum sichtbar, count > 0, drawRange > 0)
//   Schatten  Draw-Calls der Schattenkarte: dieselben auf Ebene CAST mit castShadow
//   S-Drei  Dreiecke der Schattenkarte: trisOf(geo) × Instanzen der Werfer (Ebene CAST mit castShadow)
//   Dreiecke  sichtbare Dreiecke: trisOf(geo) (Index und drawRange berücksichtigt) × Instanzen
//   Ecken   position.count aller benutzten Geometrien (je Geometrie einmal, ohne Instanzen)
//   KB      Geometriespeicher: Bytes der Attribute und des Index aller benutzten Geometrien (je Puffer einmal)
//   Upl/B   Hochladungen je Bild: Puffer (Attribut, Index, instanceMatrix, instanceColor) mit gestiegener Version oder neu
//   ms      Mittel der Zeit für objects3d (CPU, Node; Vergleich nur auf demselben Rechner)
// Bis auf ms sind alle Zahlen je Seed gleich (Spiel steht still, Zeit läuft 16 ms je Bild). Mittel über die N Bilder.
//
// Aufruf (im Repo-Wurzelordner):
//   npm run bench3d -- [--frames 120] [--scene seed7-mitte,wald] [--shadows off|mid|high] [--fov 20] [--by] [--json]
// --fov: Bildwinkel der Kamera in Grad (Standard wie im Spiel BALANCE.camera3d.fov; 0 = parallel).
// --levels: statt der Standardreihe Nahsicht, taktische Untergrenze und Lagekarte (nur 3D-Kosten, Canvas-Attrappe ohne echte Bildrate).
// --by: Hochladungen je Bild nach Gruppe (Name des nächsten benannten Elternteils, z. B. bridges, billboards, einheiten).
// --json: eine Zeile JSON (Liste der Läufe mit allen Spalten und uploadsBy) statt der Tabellen.
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { Game } from '../js/game/game.js';
import { addUnitWreck } from '../js/game/scars.js';
import { Minimap } from '../js/render/minimap.js';
import { Camera } from '../js/render/camera.js';
import { BALANCE } from '../js/data/balance.js';
import { CAST } from '../js/render3d/sun3d.js';
import { trisOf } from '../js/render3d/solids3d.js';
import { makeCanvas, makeRenderer3D, frameFlags3D, snapshotVersions, uploadsSince } from './node3d.mjs';

export const ZOOMS = [1, 0.5];
export const MOTIONS = ['stehend', 'schwenk'];
const PAN_PX = 8; // Schwenk je Bild (Bildschirm-px)

/** Dichteste Stelle der Waldbäume (Deko) in Feldern zu 1024 px: Mitte des Felds. */
function forestSpot(r) {
  const C = 1024;
  const grid = new Map();
  for (const t of r.deco.trees) {
    const k = Math.floor(t.x / C) * 1000 + Math.floor(t.y / C);
    grid.set(k, (grid.get(k) ?? 0) + 1);
  }
  let best = 0;
  let n = -1;
  for (const [k, v] of grid) if (v > n || (v === n && k < best)) (best = k), (n = v);
  return { x: (Math.floor(best / 1000) + 0.5) * C, y: ((best % 1000) + 0.5) * C };
}

/** Brücke nächst der Kartenmitte. */
function bridgeSpot(g) {
  const cx = g.map.width / 2;
  const cy = g.map.height / 2;
  let b0 = null;
  for (const b of g.bridges ?? []) if (!b0 || Math.hypot(b.x - cx, b.y - cy) < Math.hypot(b0.x - cx, b0.y - cy)) b0 = b;
  return b0 ? { x: b0.x, y: b0.y } : { x: cx, y: cy };
}

/** Nachgestellter Belastungstest (?stress=1): 4 Teams, je Team 40 Einheiten im Bild, 40 Fahrzeugwracks, alles aufgedeckt. */
function stressGame() {
  const g = new Game({ conquest: true, players: 4, seed: 7, river: true });
  const cx = g.map.width / 2;
  const cy = g.map.height / 2;
  const mix = ['tank', 'ifv', 'rifleman', 'rifleman', 'truck', 'at', 'mortarteam', 'gunship'];
  for (let team = 0; team < 4; team++) {
    const ox = cx + (team % 2 ? 1 : -1) * 260;
    const oy = cy + (team < 2 ? -1 : 1) * 160;
    for (let i = 0; i < 40; i++) {
      const u = g.spawnUnit(mix[i % mix.length], team, ox + (i % 8) * 34 - 120, oy + Math.floor(i / 8) * 34 - 70);
      u.angle = (i * 0.7 + team) % (2 * Math.PI);
    }
  }
  const tmp = [];
  for (let i = 0; i < 40; i++) {
    const u = g.spawnUnit(i % 2 ? 'tank' : 'ifv', i % 4, cx - 500 + (i % 10) * 100, cy + 330 + Math.floor(i / 10) * 60);
    u.angle = i * 0.9;
    addUnitWreck(g, u);
    tmp.push(u);
  }
  g.units = g.units.filter((u) => !tmp.includes(u));
  return g;
}

/** Feste Szenen: Spiel, Kamerapunkt, Jahreszeit, aufgedeckt. */
export const SCENES = [
  { name: 'seed7-mitte', make: () => new Game({ seed: 7, weather: 'summer', river: true }), at: (g) => ({ x: g.map.width / 2, y: g.map.height / 2 }) },
  {
    name: 'seed3-kartenstadt',
    make: () => new Game({ seed: 3, weather: 'summer', river: true }),
    at: (g) => {
      const bs = g.map.town?.buildings ?? [];
      if (!bs.length) return { x: g.map.width / 2, y: g.map.height / 2 };
      let x = 0;
      let y = 0;
      for (const b of bs) (x += b.x), (y += b.y);
      return { x: x / bs.length, y: y / bs.length };
    },
  },
  { name: 'wald', make: () => new Game({ seed: 7, weather: 'summer', river: true }), at: (g, r) => forestSpot(r) },
  { name: 'winter-bruecke', make: () => new Game({ seed: 7, weather: 'winter', river: true }), at: (g) => bridgeSpot(g), season: 'winter' },
  { name: 'stress', make: stressGame, at: (g) => ({ x: g.map.width / 2, y: g.map.height / 2 }), reveal: true },
];

/** Benutzte Geometrien und Zahlen der objScene im Zustand nach dem letzten Bild. */
export function sceneStats(scene) {
  let draw = 0;
  let shadow = 0;
  let tris = 0;
  let stris = 0;
  const geos = new Set();
  const visit = (o) => {
    if (!o.visible) return;
    if ((o.isMesh || o.isLine || o.isPoints) && o.geometry) {
      const n = o.isInstancedMesh ? o.count : 1;
      const range = o.geometry.drawRange.count;
      if (n > 0 && range > 0) {
        const vis = o.layers.isEnabled(0);
        const cast = o.castShadow && o.layers.isEnabled(CAST);
        if (vis) draw++;
        if (cast) shadow++;
        if (cast && o.isMesh) stris += trisOf(o.geometry) * n;
        if (vis && o.isMesh) tris += trisOf(o.geometry) * n;
        if (vis || cast) geos.add(o.geometry);
      }
    }
    for (const c of o.children) visit(c);
  };
  visit(scene);
  let verts = 0;
  const arrays = new Set();
  for (const g of geos) {
    verts += g.getAttribute('position')?.count ?? 0;
    for (const a of Object.values(g.attributes)) arrays.add(a.isInterleavedBufferAttribute ? a.data.array : a.array);
    if (g.index) arrays.add(g.index.array);
  }
  let bytes = 0;
  for (const a of arrays) bytes += a.byteLength;
  return { draw, shadow, tris: Math.round(tris), stris: Math.round(stris), verts, bytes };
}

/** Ein Lauf: Kamera auf p, Zoom z, Bewegung; Aufwärmbild, dann frames Bilder. */
function runOnce(r, cam, p, zoom, motion, frames) {
  cam.zoom = zoom;
  cam.centerOn(p.x, p.y);
  let now = 100000;
  const frame = () => {
    frameFlags3D(r);
    const f = r.frameOf({}, now);
    f.relief = r.camera.relief;
    const { items, air } = r.isoItems(f);
    f.items = items;
    f.air = air;
    const t0 = performance.now();
    r.objects3d(f);
    now += 16;
    return performance.now() - t0;
  };
  frame(); // Aufwärmbild (Neuaufbau der statischen Schichten)
  const sum = { draw: 0, shadow: 0, tris: 0, stris: 0, verts: 0, bytes: 0, uploads: 0, ms: 0 };
  const by = {};
  for (let i = 0; i < frames; i++) {
    if (motion === 'schwenk') cam.pan(PAN_PX, 0);
    const snap = snapshotVersions(r.objScene);
    sum.ms += frame();
    sum.uploads += uploadsSince(r.objScene, snap, by);
    const s = sceneStats(r.objScene);
    for (const k of ['draw', 'shadow', 'tris', 'stris', 'verts', 'bytes']) sum[k] += s[k];
  }
  const avg = (v, d = 0) => Math.round((v / frames) * 10 ** d) / 10 ** d;
  const uploadsBy = {};
  for (const k of Object.keys(by).sort()) uploadsBy[k] = avg(by[k], 2);
  return { draw: avg(sum.draw, 1), shadow: avg(sum.shadow, 1), tris: avg(sum.tris), stris: avg(sum.stris), verts: avg(sum.verts), bytes: avg(sum.bytes), uploads: avg(sum.uploads, 2), ms: avg(sum.ms, 3), uploadsBy };
}

/** Alle Läufe. opts: frames (120), scenes (Namen, sonst alle), shadows ('off'), fov (Grad, Standard wie im Spiel). Ergebnis: Liste { scene, zoom, motion, … }. */
export function runBench({ frames = 120, scenes = null, levels = false, shadows = 'off', fov = BALANCE.camera3d.fov } = {}) {
  const out = [];
  for (const sc of SCENES) {
    if (scenes && !scenes.includes(sc.name)) continue;
    const g = sc.make();
    const cam = new Camera(g.map.width, g.map.height);
    const r = makeRenderer3D(g, cam, { shadows, fov });
    cam.resize(1280, 800);
    if (sc.season) r.season = sc.season;
    if (sc.reveal) r.revealAll = true;
    const p = sc.at(g, r);
    const zooms = levels ? [1.2, cam.zoomMin] : ZOOMS;
    for (const zoom of zooms) for (const motion of MOTIONS) {
      out.push({ scene: sc.name, zoom, motion, frames, ...runOnce(r, cam, p, zoom, motion, frames) });
    }
    if (levels) {
      const m = new Minimap(makeCanvas(), g, cam, 0);
      m.strategic = true;
      m.revealAll = r.revealAll;
      // Frische Szene ohne Einreichungen. Ein WebGL-Aufruf würde die letzte 3D-Szene einreichen.
      let submitted = { visible: false };
      const renderer = { render() { submitted = r.objScene; } };
      const t = performance.now();
      const versions = snapshotVersions(r.objScene);
      for (let i = 0; i < frames; i++) {
        m.redrawAt = 0; // jedes Messbild erzwingt die teurere Kartenauffrischung
        m.renderFrame(renderer, {});
      }
      const ms = (performance.now() - t) / frames;
      const uploadsBy = {};
      const uploads = uploadsSince(r.objScene, versions, uploadsBy) / frames;
      out.push({ scene: sc.name, zoom: cam.zoomMin, motion: 'Lagekarte', frames, ...sceneStats(submitted), uploads, uploadsBy, ms });
    }
    r.dispose();
  }
  return out;
}

/** Zahl mit d Nachkommastellen, deutsch (Komma, Tausenderpunkt). */
const de = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

const COLS = [
  ['Lauf', (r) => `Zoom ${r.zoom.toFixed(r.zoom === 0.35 ? 2 : 1).replace('.', ',')} ${r.motion}`],
  ['Draw', (r) => de(r.draw, 1)],
  ['Schatten', (r) => de(r.shadow, 1)],
  ['Dreiecke', (r) => r.tris.toLocaleString('de-DE')],
  ['S-Drei', (r) => r.stris.toLocaleString('de-DE')],
  ['Ecken', (r) => r.verts.toLocaleString('de-DE')],
  ['KB', (r) => Math.round(r.bytes / 1024).toLocaleString('de-DE')],
  ['Upl/B', (r) => de(r.uploads, 2)],
  ['ms', (r) => de(r.ms, 2)],
];

/** Ergebnis als Text: je Szene eine Tabelle (Markdown). by: Hochladungen nach Gruppe darunter. */
export function formatBench(rows, by = false) {
  const lines = [];
  for (const name of [...new Set(rows.map((r) => r.scene))]) {
    const rs = rows.filter((r) => r.scene === name);
    lines.push(`### ${name} (${rs[0].frames} Bilder)`, '', `| ${COLS.map((c) => c[0]).join(' | ')} |`, `|${COLS.map((c, i) => (i ? '---:' : '---')).join('|')}|`);
    for (const r of rs) lines.push(`| ${COLS.map((c) => c[1](r)).join(' | ')} |`);
    if (by) for (const r of rs) lines.push(`- ${COLS[0][1](r)}: ${Object.entries(r.uploadsBy).map(([k, v]) => `${k} ${v}`).join(', ') || '–'}`);
    lines.push('');
  }
  return lines.join('\n');
}

/** Befehlszeile lesen. */
export function parseArgs(argv) {
  const o = { frames: 120, scenes: null, shadows: 'off', fov: BALANCE.camera3d.fov, json: false, by: false };
  for (let k = 0; k < argv.length; k++) {
    const a = argv[k];
    if (a === '--frames') o.frames = Math.max(1, Number.parseInt(argv[++k], 10) || 120);
    else if (a === '--scene') o.scenes = argv[++k].split(',');
    else if (a === '--shadows') o.shadows = argv[++k];
    else if (a === '--fov') o.fov = Math.max(0, Number(argv[++k]) || 0);
    else if (a === '--json') o.json = true;
    else if (a === '--levels') o.levels = true;
    else if (a === '--by') o.by = true;
  }
  return o;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const o = parseArgs(process.argv.slice(2));
  const rows = runBench(o);
  process.stdout.write(o.json ? `${JSON.stringify(rows)}\n` : `${formatBench(rows, o.by)}\n`);
}
