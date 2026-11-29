// Regierungsviertel der Hauptstadt (PRD §9 „Isometrische Ansicht“, Daniels Wunsch): Unter und um jede Hauptstadt sind die
// Stadtzellen gesperrt (CITY.fobMargin, dort erscheinen neue Einheiten); die Fläche lag bisher leer da. Jetzt füllt sie ein kleines
// Regierungsviertel um das Regierungsgebäude (cityhall.js): Rasen mit Hecke, vier Prachtstraßen mit Laternen und Bannern in
// Teamfarbe, Zufahrt mit Wache, Schranke, Fahnen und Obelisk, ein klassisches und ein modernes Ministerium, Park mit Brunnen und
// Bänken, Parkplatz mit Dienstwagen.
// - Boden (Rasen, Wege, Platz mit Rand in Teamfarbe, Parkplätze): ein Bild in Weltkoordinaten über genau den gesperrten Zellen,
//   in 2D und Iso gleich (Iso legt es wie die Straßen in citylayer.js mit drei Ecken aufs Gelände, passt also zu jeder Drehung).
// - Teile mit Höhe stehen nur im inneren Quadrat (Fußabdruck ±48 + Rand 64 = ±112), weil ein Mauerring der Festung die äußeren
//   Streifen belegen kann. Iso: acht Gruppen um die Mitte (Ecken und Seiten), jede ein eigenes Bild je Drehung und mit eigener
//   Tiefe, damit Einheiten im Viertel richtig davor oder dahinter stehen. Steht in einer Gruppe ein anderes Gebäude (Bunker,
//   Turm …), entfällt sie. 2D: alle Teile in einem Bild.
// - Die Anlage ist je Team gedreht (TURN: Team 1 um 180°, Teams 2 und 3 um 90° bzw. 270°): Zufahrt und Parkplatz liegen für alle Teams
//   auf der Seite ihrer Stadt, die zur Kartenmitte zeigt.
// Alle Bilder über spritecache.js je Maßstab; unter Zoom 0,42 ohne Fenster, Laternen und Bänke. Nur Darstellung, keine Spielregeln:
// Wege, Auswahl und Trefferprüfung bleiben beim Fußabdruck der Hauptstadt.
import { CITY } from '../data/city.js';
import { ROT } from './camera.js';
import { sprite, blit, spriteDpr } from './spritecache.js';
import { circle, rectF, polyF, HEDGE } from './isokit.js';

const TILE = 32;
export const FOOT = 48; // halber Fußabdruck der Hauptstadt (3 × 3 Kacheln)
export const INNER = 112; // inneres Quadrat: Fußabdruck + CITY.fobMargin; nur hier stehen Teile mit Höhe
const AV = 9; // halbe Breite der Prachtstraßen

// Farben
const SAND = '#e8dcbf'; // klassisches Ministerium
const RED = '#ad5a40'; // Ziegeldach
const STONE = '#f4efe3';
const MOD = '#eceae4'; // modernes Ministerium
const MGLASS = '#4a7898';
const GUARD = '#dcd6c8';
const GOLD = '#e2b444';
const OFFICIAL = ['#23272c', '#e8e6e0', '#1f2c42', '#a9b0b6', '#23272c', '#3a3f45', '#e8e6e0']; // Dienstwagen: schwarz, weiß, dunkelblau, silber
const FLOWERS = ['#e0525a', '#f2c94c', '#f08ac0', '#ffffff', '#9b6ad6'];

/** Hauptstadt mit Regierungsviertel? (erste FOB, fertig, lebt) */
export const isCapital = (b) => !!b && b.alive && b.main && b.built && b.type === 'fob';

/**
 * Fläche des Viertels in Weltpixeln ab der Mitte der Hauptstadt: genau die Stadtzellen, die nearMain (js/game/city/cells.js) unter und
 * um die Hauptstadt sperrt (Zellen CITY.cell, die das Rechteck Fußabdruck + CITY.fobMargin schneiden). { x0, x1, y0, y1 }
 */
export function quarterRect(b) {
  const S = CITY.cell;
  const m = CITY.fobMargin;
  const X0 = Math.floor((b.cx * TILE - m) / S) * S;
  const X1 = Math.ceil(((b.cx + b.w) * TILE + m) / S) * S;
  const Y0 = Math.floor((b.cy * TILE - m) / S) * S;
  const Y1 = Math.ceil(((b.cy + b.h) * TILE + m) / S) * S;
  return { x0: X0 - b.x, x1: X1 - b.x, y0: Y0 - b.y, y1: Y1 - b.y };
}

/**
 * Drehung der Anlage je Team (Index in ROT wie camera.js). Die Zufahrt liegt bei Team 0 (unten links) im Nordosten, also zur Kartenmitte:
 * Team 1 (oben rechts) dreht um 180° (2), Team 2 (oben links, Mitte im Südosten) um 90° (1), Team 3 (unten rechts, Mitte im Nordwesten) um 270° (3).
 */
const TURN = [0, 2, 1, 3];
const turnOf = (b) => TURN[b.team] ?? 0;
const tv = (r, x, y) => {
  const m = ROT[r];
  return [m[0] * x + m[1] * y, m[2] * x + m[3] * y];
};
function tRect(r, x0, x1, y0, y1) {
  const [a, b] = tv(r, x0, y0);
  const [c, d] = tv(r, x1, y1);
  return [Math.min(a, c), Math.max(a, c), Math.min(b, d), Math.max(b, d)];
}
/** Achse 'x'/'y' der Anlage → 'u'/'v' im Bild (bei 90°/270° vertauscht). */
const tAxis = (r, ax) => ((r % 2 === 1) === (ax === 'x') ? 'v' : 'u');

/** Ausdehnung in Anlage-Koordinaten (Team gedreht): { W, E, N, S } ab der Mitte, je mindestens INNER. */
function extOf(b) {
  const q = quarterRect(b);
  const t = turnOf(b);
  // Welt = Drehung um t × Anlage, also Anlage = Drehung um -t × Welt (bei 0 und 180° dasselbe, bei 90° und 270° nicht)
  const [x0, x1, y0, y1] = tRect((4 - t) % 4, q.x0, q.x1, q.y0, q.y1);
  return { W: -x0, E: x1, N: -y0, S: y1 };
}

// ---------- Plan (Anlage-Koordinaten wie Team 0: x nach Osten, y nach Süden; Zufahrt von Nordosten) ----------

/** Teile mit Höhe: { k, x, y } bzw. Rechteck { k, x0, x1, y0, y1 }; Zusätze je Art. Alles innerhalb ±INNER. */
function plan() {
  const P = [];
  const at = (k, x, y, o = {}) => P.push({ k, x, y, ...o });
  const rect = (k, x0, x1, y0, y1, o = {}) => P.push({ k, x0, x1, y0, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, ...o });
  // Ministerien: klassisch im Nordwesten, modern im Südosten
  rect('minA', -104, -60, -100, -64);
  rect('minB', 60, 104, 64, 100);
  // Zufahrt im Nordosten (die Diagonale von der Ecke zum Platz): Obelisk im Rondell, Wache mit Schilderhaus und Schranke, Fahnen
  at('obelisk', 80, -80);
  rect('guard', 86, 106, -72, -56);
  rect('booth', 103, 109, -96, -90);
  at('barrier', 106, -93, { x2: 92, y2: -107 });
  for (const t of [0, 1, 2]) at('flag', 54 + t * 12, -78 - t * 12);
  // Park mit Brunnen im Südwesten
  at('fountain', -80, 80);
  for (const [x, y, ax] of [[-80, 58, 'x'], [-80, 102, 'x'], [-58, 80, 'y'], [-102, 80, 'y']]) at('bench', x, y, { ax });
  for (const [x, y, t] of [[-104, 56, 0], [-56, 104, 1], [-104, 104, 2], [-58, 58, 1]]) at('tree', x, y, { s: 0.95, t });
  // Parkplatz mit Dienstwagen im Süden (beiderseits der Straße)
  let n = 0;
  for (const side of [-1, 1]) {
    for (const y of [67, 97]) {
      for (const x of [17.5, 25.5, 33.5, 41.5]) {
        if (side > 0 && y === 97 && x === 41.5) continue; // eine Lücke
        at('car', side * x, y, { ax: 'y', c: OFFICIAL[n++ % OFFICIAL.length] });
      }
    }
  }
  // Alleen: Bäume in den Seitenstreifen (nicht im Süden: Parkplatz)
  for (const [x, y, t] of [
    [-28, -70, 0], [28, -70, 1], [-28, -100, 2], [28, -100, 0],
    [-70, -28, 1], [-70, 28, 2], [-100, -28, 0], [-100, 28, 1],
    [70, -28, 2], [70, 28, 0], [100, -28, 1], [100, 28, 2],
  ]) at('tree', x, y, { s: 0.9, t });
  // Laternen mit Bannern in Teamfarbe an allen vier Straßen
  for (const d of [62, 94]) {
    for (const s of [-1, 1]) {
      at('lamp', s * 12.5, -d);
      at('lamp', s * 12.5, d);
      at('lamp', -d, s * 12.5);
      at('lamp', d, s * 12.5);
    }
  }
  return P;
}
const PLAN = plan();

// ---------- Boden (Weltbild, in Anlage-Koordinaten gemalt) ----------

function groundColors(season) {
  const winter = season === 'winter';
  const autumn = season === 'autumn';
  return {
    winter,
    lawn: winter ? '#e4e9ec' : autumn ? '#8fa656' : '#7cab55',
    lawn2: winter ? '#dde3e7' : autumn ? '#98ad5d' : '#86b45d',
    hedge: winter ? '#c9d4cf' : HEDGE,
    curb: winter ? '#d9dcdc' : '#cfc8b8',
    path: winter ? '#d6d8d8' : '#dcd2bb',
    pathEdge: winter ? 'rgba(120,130,140,0.35)' : 'rgba(120,100,70,0.35)',
    plaza: winter ? '#dfe2e3' : '#ddd5c4',
    joint: winter ? 'rgba(120,130,140,0.25)' : 'rgba(110,95,70,0.22)',
    asph: winter ? '#9a9fa2' : '#80847f',
    mark: winter ? 'rgba(255,255,255,0.5)' : 'rgba(245,245,240,0.8)',
    bed: winter ? '#c7cbcb' : '#6d5a43',
    water: winter ? '#b8d3e0' : '#5aa6c9',
  };
}

/** Linie (Weltkoordinaten, ohne Pfadbeginn). */
function seg(c, x0, y0, x1, y1) {
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
}

/** Boden in Anlage-Koordinaten: ext = { W, E, N, S }. fine = Feinheiten (Fugen, Markierungen, Blumen). */
function paintGround(c, ext, color, season, fine) {
  const { W, E, N, S } = ext;
  const C = groundColors(season);
  // Rasen mit Mähstreifen
  rectF(c, -W, -N, E, S, C.lawn);
  if (fine && !C.winter) for (let x = -W; x < E; x += 16) rectF(c, x, -N, x + 8, S, C.lawn2);
  // Rand: Bordstein und Hecke (Lücken an den Straßen und an der Zufahrt)
  rectF(c, -W, -N, E, -N + 2, C.curb);
  rectF(c, -W, S - 2, E, S, C.curb);
  rectF(c, -W, -N, -W + 2, S, C.curb);
  rectF(c, E - 2, -N, E, S, C.curb);
  c.fillStyle = C.hedge;
  for (const [x0, y0, x1, y1] of [
    [-W + 2, -N + 2, -AV - 3, -N + 5], [AV + 3, -N + 2, E - 30, -N + 5], // Norden (Zufahrt an der Ostecke)
    [-W + 2, S - 5, -AV - 3, S - 2], [AV + 3, S - 5, E - 2, S - 2],
    [-W + 2, -N + 2, -W + 5, -AV - 3], [-W + 2, AV + 3, -W + 5, S - 2],
    [E - 5, -N + 30, E - 2, -AV - 3], [E - 5, AV + 3, E - 2, S - 2],
  ]) c.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Wege im Park und zu den Ministerien
  c.fillStyle = C.path;
  for (const [x0, y0, x1, y1] of [
    [-84, AV, -76, 62], [-62, 76, -AV, 84], // Park
    [-84, -62, -76, -AV], [-62, -84, -AV, -76], // Ministerium Nordwest
    [76, AV, 84, 62], [62, 76, AV + 4, 84], // Ministerium Südost
  ]) c.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Brunnenplatz mit Blumenring
  c.beginPath();
  c.arc(-80, 80, 21, 0, Math.PI * 2);
  c.fill();
  if (fine) {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      if (Math.abs(Math.sin(a * 2)) < 0.25) continue; // Lücken für die Wege
      circle(c, -80 + Math.cos(a) * 24, 80 + Math.sin(a) * 24, 1.6, C.winter ? C.bed : FLOWERS[i % FLOWERS.length]);
    }
  }
  // Vorplätze der Ministerien
  rectF(c, -108, -60, -56, -54, C.path);
  rectF(c, -60, -104, -54, -56, C.path);
  rectF(c, 56, 54, 108, 60, C.path);
  rectF(c, 54, 56, 60, 108, C.path);
  // Prachtstraßen
  c.fillStyle = C.path;
  c.fillRect(-AV, -N, AV * 2, N - FOOT);
  c.fillRect(-AV, FOOT, AV * 2, S - FOOT);
  c.fillRect(-W, -AV, W - FOOT, AV * 2);
  c.fillRect(FOOT, -AV, E - FOOT, AV * 2);
  // Zufahrt: Diagonale von der Nordostecke zum Platz, Rondell um den Obelisk, Hof vor der Wache
  const D = 8.5 * Math.SQRT2;
  polyF(c, [[E - D, -N], [E, -N], [E, -N + D], [FOOT + D, -FOOT], [FOOT, -FOOT], [FOOT, -FOOT - D]], C.path);
  c.fillStyle = C.path;
  c.beginPath();
  c.arc(80, -80, 17, 0, Math.PI * 2);
  c.fill();
  rectF(c, 82, -76, 110, -52, C.path);
  circle(c, 80, -80, 8.5, C.lawn);
  // Parkplätze (Asphalt mit Markierung)
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-46, -13] : [13, 46];
    rectF(c, x0, 58, x1, 106, C.asph);
    rectF(c, s < 0 ? -13 : AV, 75, s < 0 ? -AV : 13, 85, C.asph); // Einfahrt von der Straße
    if (!fine) continue;
    c.strokeStyle = C.mark;
    c.lineWidth = 0.6;
    c.beginPath();
    for (let k = 0; k <= 4; k++) {
      const x = s * (13.5 + k * 8); // Trennstriche zwischen den Stellplätzen beider Reihen
      seg(c, x, 61, x, 73);
      seg(c, x, 91, x, 103);
    }
    c.stroke();
  }
  // Blumenbeete am Platz
  if (fine) {
    for (const [x0, y0, x1, y1] of [
      [-40, -56, -15, -51], [15, -56, 40, -51], [-40, 51, -15, 56], [15, 51, 40, 56],
      [-56, -40, -51, -15], [-56, 15, -51, 40], [51, -40, 56, -15], [51, 15, 56, 40],
    ]) {
      rectF(c, x0, y0, x1, y1, C.bed);
      if (C.winter) continue;
      const along = x1 - x0 > y1 - y0;
      const len = along ? x1 - x0 : y1 - y0;
      for (let i = 0; i < len / 2.6; i++) {
        const a = (along ? x0 : y0) + 1.3 + i * 2.6;
        circle(c, along ? a : (x0 + x1) / 2, along ? (y0 + y1) / 2 : a, 1.2, FLOWERS[(i + Math.round(x0 + y0)) % FLOWERS.length]);
      }
    }
  }
  // Kanten der Wege
  if (fine) {
    c.strokeStyle = C.pathEdge;
    c.lineWidth = 0.5;
    c.beginPath();
    for (const s of [-1, 1]) {
      seg(c, s * AV, -N, s * AV, -FOOT);
      seg(c, s * AV, FOOT, s * AV, S);
      seg(c, -W, s * AV, -FOOT, s * AV);
      seg(c, FOOT, s * AV, E, s * AV);
    }
    c.stroke();
  }
  // Platz um das Regierungsgebäude: Steinplatten, Rand in Teamfarbe
  rectF(c, -FOOT, -FOOT, FOOT, FOOT, C.plaza);
  if (fine) {
    c.strokeStyle = C.joint;
    c.lineWidth = 0.5;
    c.beginPath();
    for (let a = -FOOT + 8; a < FOOT; a += 8) {
      seg(c, a, -FOOT, a, FOOT);
      seg(c, -FOOT, a, FOOT, a);
    }
    c.stroke();
  }
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.strokeRect(-FOOT + 1.5, -FOOT + 1.5, FOOT * 2 - 3, FOOT * 2 - 3);
}

/** Boden des Viertels zeichnen: dpr gesetzt, das Bild wird mit drei Ecken aufs Gelände gelegt. */
export function drawQuarterGround(ctx, cam, b, color, season = 'summer', dpr = 1) {
  const q = quarterRect(b);
  const ext = extOf(b);
  const t = turnOf(b);
  const key = `gqg|${t}|${ext.W},${ext.E},${ext.N},${ext.S}|${color}|${season}`;
  const paint = (c, s) => {
    c.scale(s, s);
    c.rotate((t * Math.PI) / 2); // Anlage → Welt, wie tv(t) in GROUPS
    paintGround(c, ext, color, season, s >= 0.6);
  };
  const e = sprite(key, cam.zoom * spriteDpr(), [q.x0, q.y0, q.x1, q.y1], paint);
  if (e === false) return;
  ctx.save();
  // wie die Straßen (citylayer.js): drei Ecken mit Gelände bestimmen die Lage, passt zu jeder Drehung
  const A = cam.worldToScreen(b.x + q.x0, b.y + q.y0);
  const B = cam.worldToScreen(b.x + q.x1, b.y + q.y0);
  const C = cam.worldToScreen(b.x + q.x0, b.y + q.y1);
  const w = q.x1 - q.x0;
  const h = q.y1 - q.y0;
  ctx.setTransform((dpr * (B.x - A.x)) / w, (dpr * (B.y - A.y)) / w, (dpr * (C.x - A.x)) / h, (dpr * (C.y - A.y)) / h, dpr * A.x, dpr * A.y);
  ctx.translate(-q.x0, -q.y0);
  if (e) blit(ctx, e, 0, 0, 1);
  else paint(ctx, 1); // ohne Canvas (Tests): direkt
  ctx.restore();
}

// ---------- Gruppen (Iso) ----------

/** Gruppe 0 … 8 eines Punkts der Welt (Spalte und Zeile an ±FOOT geteilt), 4 = Mitte (Regierungsgebäude). */
const groupAt = (x, y) => (x < -FOOT ? 0 : x > FOOT ? 2 : 1) + 3 * (y < -FOOT ? 0 : y > FOOT ? 2 : 1);
/** Rechteck einer Gruppe in der Welt (ab der Mitte), auf das innere Quadrat begrenzt. */
function groupRect(gi) {
  const lim = [[-INNER, -FOOT], [-FOOT, FOOT], [FOOT, INNER]];
  const [x0, x1] = lim[gi % 3];
  const [y0, y1] = lim[(gi / 3) | 0];
  return { x0, x1, y0, y1 };
}

/** Teile je Gruppe für Team-Drehung t (Welt-Koordinaten ab der Mitte): Liste von 9 Listen. */
const GROUPS = [0, 1, 2, 3].map((t) => {
  const out = Array.from({ length: 9 }, () => []);
  for (const p of PLAN) {
    const [x, y] = tv(t, p.x, p.y);
    out[groupAt(x, y)].push(p);
  }
  return out;
});

/** Belegt ein anderes Gebäude Kacheln der Gruppe gi (Raster grid.struct)? Dann entfällt die Gruppe. */
function blockedGroup(grid, b, gi) {
  if (!grid?.struct) return false;
  const r = groupRect(gi);
  const c0 = Math.floor((b.x + r.x0) / TILE);
  const c1 = Math.ceil((b.x + r.x1) / TILE) - 1;
  const r0 = Math.floor((b.y + r.y0) / TILE);
  const r1 = Math.ceil((b.y + r.y1) / TILE) - 1;
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      if (!grid.inBounds(col, row)) continue;
      const id = grid.struct[grid.idx(col, row)];
      if (id && id !== b.id) return true;
    }
  }
  return false;
}

/** Bitmaske der Gruppen, die gezeichnet werden (Bit gi gesetzt = frei). */
export function quarterMask(grid, b) {
  let m = 0;
  for (let gi = 0; gi < 9; gi++) if (gi !== 4 && GROUPS[turnOf(b)][gi].length && !blockedGroup(grid, b, gi)) m |= 1 << gi;
  return m;
}

/** Iso: die Gruppen der Hauptstadt b als Objekte für die Tiefensortierung { x, y, b, gi } (x, y = Mitte der Gruppe in der Welt). */
export function quarterItems(grid, b) {
  const out = [];
  const m = quarterMask(grid, b);
  for (let gi = 0; gi < 9; gi++) {
    if (!(m & (1 << gi))) continue;
    const r = groupRect(gi);
    out.push({ x: b.x + (r.x0 + r.x1) / 2, y: b.y + (r.y0 + r.y1) / 2, b, gi });
  }
  return out;
}

// ---------- Teile (isometrisch, Bildkoordinaten u, v ab dem Ankerpunkt der Gruppe) ----------

/** Klassisches Ministerium: Sandstein, zwei Geschosse mit Sprossenfenstern, Gesims, Walmdach, Eingang mit Säulen. */

/** Modernes Ministerium: weißer Bau mit Fensterbändern, Glasfoyer, Band in Teamfarbe, Flachdach mit Technik. */

/** Wache: flacher Bau mit Band in Teamfarbe, Fenstern und Tür. */

/** Schilderhaus: kleines Häuschen mit Spitzdach, rot-weiß. */

/** Schranke: Pfosten und rot-weiß gestreifter Arm. */

/** Obelisk auf gestuftem Sockel mit goldener Spitze. */

/** Fahnenmast mit Sockel und Fahne in Teamfarbe. */

/** Springbrunnen: runde Steinschale, Wasser, Mittelschale mit Fontäne. */

/** Parkbank entlang der Achse ('u'/'v'). */

/** Laterne mit Banner in Teamfarbe. */

/** Ein Teil im Bild zeichnen: p = Plan-Eintrag, r = Drehung Anlage → Bild, (au, av) = Anker der Gruppe im Bild. */

/** Tiefe eines Teils im Bild (Mitte). */

// Höchster Punkt der Teile einer Gruppe (Weltpixel): Fahnen 23, Bäume 23, Ministerium mit Dach und Fahne 43
const TALL = 46;

/** Iso: eine Gruppe des Viertels (Objekt aus quarterItems) als Bild aus dem Zwischenspeicher. */

// ---------- 2D von oben (Weltkoordinaten ab der Mitte, Schatten nach rechts unten) ----------

/** Für Tests: Plan, Gruppen und Hilfen. */
export const _quarter = { PLAN, GROUPS, groupAt, groupRect, tv, tRect, tAxis, extOf, turnOf };

/** Farben für die 3D-Ansicht (render3d/gov3d.js). */
export const QUARTER_PAL = { SAND, RED, STONE, MOD, MGLASS, GUARD, GOLD, TALL };
