// Stadt (PRD §15), Zellgeometrie und Straßenzugang: Raster, Großbauten (Anker, Quadrat), Zelle frei, Straße daneben, Zugangszellen.
// Blattmodul ohne Rückimporte (nur Daten und die importfreie Breitensuche gridbfs.js): transport.js, aircraft.js, research.js und die Darstellung lesen hier, ohne einen
// Importzyklus zu bilden (Review A-01, seit v5.60). Kein DOM, deterministisch.
import { CITY } from '../../data/city.js';
import { KINDS, KIND_ID, FLAT_KINDS } from '../../data/citykinds.js';
import { gridBfs } from './gridbfs.js'; // Blattmodul ohne Importe (Paket „Rastersuche“)

/** Flache Zellen (seit v5.35): Straße, Start-/Landebahn und Rollfeld (seit v5.37) wachsen nicht und haben kein Gebäude. Nur die Straße zählt
 *  als Verkehrsweg und Anschluss (roadAt); Bahn und Rollfeld sind Fahrflächen der Flugzeuge (taxiable). */
const FLAT_ID = new Uint8Array(KINDS.length + 1);
for (const k of FLAT_KINDS) FLAT_ID[KIND_ID[k]] = 1;
export const isFlat = (id) => FLAT_ID[id] === 1;

/** Liegt die Zelle mit linker oberer Ecke (cx0, cy0) unter oder am Rand einer Hauptstadt (CITY.fobMargin)? */
export function nearMain(mains, T, cx0, cy0) {
  const S = CITY.cell;
  const m = CITY.fobMargin;
  return mains.some((b) => cx0 < (b.cx + b.w) * T + m && cx0 + S > b.cx * T - m && cy0 < (b.cy + b.h) * T + m && cy0 + S > b.cy * T - m);
}

/** Zelle (Spalte, Zeile) eines Weltpunkts. */
export function cellAt(c, x, y) {
  return [Math.floor((x - c.x0) / c.cell), Math.floor((y - c.y0) / c.cell)];
}

/** Zellindex aus Spalte und Zeile. */
export const idx = (c, col, row) => row * c.cols + col;

// ---- Großbauten (seit v5.00, CITY.size): ein Gebäude über n × n Zellen, verwaltet über seine Mittelzelle (Anker) ----

/** Kantenlänge (Zellen) eines Gebäudes dieser Art: CITY.size oder 1. */
export function sizeOf(kind) {
  return CITY.size[kind] ?? 1;
}

/** Mittelzelle des Großbaus oder linke obere Ecke des zusammengelegten Grundstücks, zu dem Zelle i gehört; bei Einzelzellen i selbst. */
export function anchorOf(c, i) {
  const p = c.part?.[i] || c.plot?.[i];
  return p ? p - 1 : i;
}

/**
 * Anker des Hauptlagers der Stadt (Paket „Rathaus und Lager“, Art depot) oder -1: Ziel der Werke, sein Vorrat ist der des Teams
 * (Rathaus `store`). c.depotMain hält es fest, solange es steht (syncDepot in economy.js wählt nach einer Zerstörung das nächste Lager
 * zum Rathaus). Ohne c.depotMain (Stadt ohne Wirtschaftsschritt, z. B. frisch gebaut im Test) das erste fertige Lager.
 */
export function depotCell(c) {
  if (!c) return -1;
  if (c.depotMain != null) return depotReady(c, c.depotMain) ? c.depotMain : -1;
  for (const i of c.list) if (depotReady(c, i)) return i;
  return -1;
}

/** Fertiges Lager mit Anker a (Art depot, Stufe ≥ 1, Mitte des Großbaus). */
export function depotReady(c, a) {
  return a >= 0 && c.kind[a] === KIND_ID.depot && c.level[a] > 0 && !isPart(c, a);
}

/**
 * Außenlager (Paket „Ein Lagertyp“): jedes Lager außer dem Hauptlager (es ersetzt die stillgelegte Lagerhalle). Es füllt
 * sich über seinen Straßenweg aus dem Hauptlager (economy.js fillWarehouses), LKW laden dort, Einheiten im Umkreis füllen nach.
 */
export function isHall(c, a) {
  return c.kind[a] === KIND_ID.depot && !isPart(c, a) && a !== depotCell(c);
}

/** Zelle i gehört zu einem Großbau oder zusammengelegten Grundstück, ist aber nicht dessen Anker (wächst, zählt und trifft nicht selbst). */
export function isPart(c, i) {
  const p = c.part?.[i] || c.plot?.[i];
  return !!p && p - 1 !== i;
}

/** Breite und Höhe (Zellen) eines zusammengelegten Grundstücks am Anker a; [1, 1] sonst. */
export function plotSize(c, a) {
  if (c.plot?.[a] !== a + 1) return [1, 1];
  const w = c.plotW?.[a] || 1;
  const h = c.plotH?.[a] || 1;
  return [w, h];
}

/** Zellenzahl eines zusammengelegten Grundstücks am Anker a (1 bei Einzelzelle oder Großbau). */
export function plotCount(c, a) {
  const [w, h] = plotSize(c, a);
  return w * h;
}

/** Alle Zellen eines zusammengelegten Grundstücks mit Anker a (linke obere Ecke) und Maß w × h. */
export function plotCells(c, a) {
  const [w, h] = plotSize(c, a);
  const q0 = a % c.cols;
  const r0 = (a - q0) / c.cols;
  const out = [];
  for (let y = r0; y < r0 + h; y++) for (let x = q0; x < q0 + w; x++) out.push(y * c.cols + x);
  return out;
}

/** Mitte und Maß (px) eines zusammengelegten Grundstücks mit Anker a. */
export function plotCenter(c, a) {
  const [w, h] = plotSize(c, a);
  const q0 = a % c.cols;
  const r0 = (a - q0) / c.cols;
  return {
    x: c.x0 + (q0 + w / 2) * c.cell,
    y: c.y0 + (r0 + h / 2) * c.cell,
    w: w * c.cell,
    h: h * c.cell,
    cols: w,
    rows: h,
  };
}

/** Anzeigename eines zusammengelegten Wohn- oder Gewerbegebäudes nach Art, Stufe, Größe und Stil. */
export function plotName(kind, lv, w, h, style = 0) {
  const s = style & 1;
  const area = w * h;
  if (kind === 'com') {
    if (area >= 32) return 'Einkaufszentrum';
    if (area >= 16) return s ? 'Fachmarktzentrum' : 'Einkaufszentrum';
    if (area >= 4) {
      if (lv <= 1) return s ? 'Autohaus' : 'Supermarkt';
      if (lv === 2) return s ? 'Stadthotel' : 'Bürokomplex';
      return s ? 'Business-Turm' : 'Konzernzentrale';
    }
    if (lv <= 1) return s ? 'Tankstelle' : 'Ladenzeile';
    if (lv === 2) return s ? 'Gewerbehof' : 'Geschäftshaus';
    return s ? 'Bankzentrale' : 'Bürohochhaus';
  }
  if (kind === 'res') {
    if (area >= 4) {
      if (lv <= 1) return s ? 'Landhaus-Anwesen' : 'Park-Villa';
      if (lv === 2) return s ? 'Hofblock' : 'Wohnanlage';
      return s ? 'Wohnturm-Ensemble' : 'Wohnsiedlung';
    }
    if (lv <= 1) return s ? 'Stadtvillen' : 'Reihenhäuser';
    if (lv === 2) return s ? 'Wohnzeile' : 'Sozialbau-Wohnblock';
    return s ? 'Wohnriegel' : 'Plattenbau-Riegel';
  }
  return null;
}

/**
 * Ausdehnung eines n × n-Großbaus um seinen Anker in Zellen: [lo, hi] (Zellen links/oben bzw. rechts/unten des Ankers). Ungerade n:
 * der Anker ist die Mitte; gerade n (seit v5.03): der Anker ist die linke obere der vier Mittelzellen (eine Zelle mehr nach rechts unten).
 */
export function bigSpan(n) {
  const lo = Math.floor((n - 1) / 2);
  return [lo, n - 1 - lo];
}

/** Mitte (px) und halbe Kantenlänge eines n × n-Großbaus mit Anker a. */
export function bigCenter(c, a, n) {
  const [lo, hi] = bigSpan(n);
  const q = a % c.cols;
  const r = (a - q) / c.cols;
  const off = ((hi - lo) / 2 + 0.5) * c.cell;
  return { x: c.x0 + q * c.cell + off, y: c.y0 + r * c.cell + off, half: (n * c.cell) / 2 };
}

/**
 * Anker des n × n-Quadrats eines Großbaus der Art `kind`, dessen Mitte dem Weltpunkt (x, y) am nächsten liegt (seit v5.08, Bauvorschau:
 * das Quadrat folgt dem Finger; bei gerader Kantenlänge liegt der Finger nahe der Mitte statt in der linken oberen Mittelzelle).
 */
export function bigAnchorAt(c, kind, x, y) {
  const n = sizeOf(kind);
  const [lo] = bigSpan(n);
  const q = Math.round((x - c.x0) / c.cell - n / 2) + lo;
  const r = Math.round((y - c.y0) / c.cell - n / 2) + lo;
  return [Math.min(c.cols - 1, Math.max(0, q)), Math.min(c.rows - 1, Math.max(0, r))];
}

/** Zellen des n × n-Quadrats um den Anker a (ohne Prüfung der Kartengrenzen; bigFits prüft sie). */
export function bigCells(c, a, n) {
  const [lo, hi] = bigSpan(n);
  const q = a % c.cols;
  const r = (a - q) / c.cols;
  const out = [];
  for (let y = r - lo; y <= r + hi; y++) for (let x = q - lo; x <= q + hi; x++) out.push(y * c.cols + x);
  return out;
}

/** Gehört Zelle i zu einem Megawerk (4 × 4 verschmolzene Werke)? */
export function isMega(c, i) {
  return !!c?.mega?.[i];
}

/** Kantenlänge (Zellen) des konkreten Gebäudes in Zelle i: bei Megawerken CITY.mega.size (4), sonst sizeOf(Art). */
export function bigSizeAt(c, i) {
  const a = anchorOf(c, i);
  if (c?.mega?.[a]) return CITY.mega.size;
  return sizeOf(KINDS[c.kind[a] - 1]);
}

/** Alle Zellen des Gebäudes in Zelle i (Großbau: das ganze Quadrat, zusammengelegtes Grundstück: das Rechteck, sonst nur i). */
export function cellsOf(c, i) {
  if (c.part?.[i]) {
    const a = c.part[i] - 1;
    return bigCells(c, a, bigSizeAt(c, a));
  }
  if (c.plot?.[i]) return plotCells(c, c.plot[i] - 1);
  return [i];
}

/**
 * Passt ein n × n-Großbau mit Mitte a? Alle Zellen auf der Karte, ausweisbar, ohne Hindernis oder fremdes Gebäude und `free(j)`
 * (Standard: leer).
 */
export function bigFits(game, c, a, n, free = (j) => !c.kind[j], ok = (j) => canZone(game, c, j)) {
  const [lo, hi] = bigSpan(n);
  const q = a % c.cols;
  const r = (a - q) / c.cols;
  if (q - lo < 0 || r - lo < 0 || q + hi >= c.cols || r + hi >= c.rows) return false;
  for (let y = r - lo; y <= r + hi; y++) {
    for (let x = q - lo; x <= q + hi; x++) {
      const j = y * c.cols + x;
      if (!ok(j) || !free(j) || !cellFree(game, c, x, y)) return false;
    }
  }
  return true;
}

/**
 * Mitte für einen Großbau der Art `kind`, der die Zelle (col, row) enthält: zuerst genau dort, sonst so weit verschoben,
 * dass er passt (erst gerade, dann schräg). −1, wenn nichts passt.
 */
export function fitBig(game, c, col, row, kind, free, ok) {
  const n = sizeOf(kind);
  const [lo, hi] = bigSpan(n);
  const offs = [];
  for (let dy = -hi; dy <= lo; dy++) for (let dx = -hi; dx <= lo; dx++) offs.push([dx, dy]); // Anker so, dass (col, row) im Quadrat liegt
  offs.sort((p, o) => Math.abs(p[0]) + Math.abs(p[1]) - Math.abs(o[0]) - Math.abs(o[1]) || Math.max(Math.abs(p[0]), Math.abs(p[1])) - Math.max(Math.abs(o[0]), Math.abs(o[1])));
  for (const [dx, dy] of offs) {
    const x = col + dx;
    const y = row + dy;
    if (x < 0 || y < 0 || x >= c.cols || y >= c.rows) continue;
    if (!bigFits(game, c, y * c.cols + x, n, free, ok)) continue;
    // Mit Prüfung `ok` und Baugebiet: Gebiet (Kaserne, Fabrikhalle: eine Zelle genügt) und Anschlusspflicht des ganzen Großbaus (eine
    // Randzelle an einer Straße zum Lager genügt)
    if (ok) {
      const cs = bigCells(c, y * c.cols + x, n);
      if (claimWhy(game, c, cs, kind) || roadLinkWhy(game, c, cs, kind) || airLinkWhy(c, cs, kind)) continue;
    }
    return y * c.cols + x;
  }
  return -1;
}

/** Rechteck einer Stadtzelle auf der Karte (px). */
export function cellRect(c, col, row) {
  const x = c.x0 + col * c.cell;
  const y = c.y0 + row * c.cell;
  return { x0: x, y0: y, x1: x + c.cell, y1: y + c.cell, x: x + c.cell / 2, y: y + c.cell / 2 };
}

/** Kacheln einer Zelle (Spalte, Zeile im Spielraster) durchlaufen. */
export function eachTile(game, c, col, row, fn) {
  const T = game.grid.tile;
  const r = cellRect(c, col, row);
  for (let y = r.y0 / T; y < r.y1 / T; y++) for (let x = r.x0 / T; x < r.x1 / T; x++) fn(x, y);
}

/** Gebäude entsteht: Fläche frei (kein anderes Gebäude, kein Hindernis)? */
export function cellFree(game, c, col, row) {
  let ok = true;
  eachTile(game, c, col, row, (x, y) => {
    const i = game.grid.idx(x, y);
    if (game.grid.terrain[i] || game.grid.prop?.[i] || (game.grid.struct[i] && game.grid.struct[i] !== c.gridId)) ok = false; // Props sperren (game/props.js)
  });
  return ok;
}

/** Stadtgebäude abgerissen: Zelle wieder begehbar. */
export function releaseCell(game, c, col, row) {
  eachTile(game, c, col, row, (x, y) => {
    const i = game.grid.idx(x, y);
    if (game.grid.struct[i] === c.gridId) {
      game.grid.struct[i] = 0;
      game.grid.gateTeam[i] = -1; // Werkstattreihe (isBayCell)
    }
  });
  game.grid.touch();
}

/**
 * Eigene Straße oder Stadtstraße der Karte (Zone, Brücke; seit v5.03) in Zelle i? Der einzige Begriff für „Straße“: Warenwege, Pendler,
 * Anschluss des Baugebiets, Wachstum. Bahn, Rollfeld und Gleis zählen nicht (seit Paket „Fliegerhorst-Anschluss“).
 */
export function roadAt(c, i) {
  return c.kind[i] === KIND_ID.road || !!c.mapRoads?.[i];
}

/** Fläche, auf der Flugzeuge rollen: Straße, Rollfeld oder Bahn (aircraft.js: Rollweg, Stellplatz-Zugang). Waren fahren nur über roadAt. */
export function taxiable(c, i) {
  const k = c.kind[i];
  return roadAt(c, i) || k === KIND_ID.taxi || k === KIND_ID.runway;
}

/** Rollflächen direkt an einem Gebäude mit Anker a (Stellplatz: Zugang für die Jets, ohne Straße). */
export function taxiAccess(c, a) {
  const cells = cellsOf(c, anchorOf(c, a));
  const out = [];
  for (const j of cells) {
    for (const n of nbrsOf(c, j)) if (!out.includes(n) && taxiable(c, n)) out.push(n);
  }
  return out;
}

/** Hat die Zelle eine Straße als direkten Nachbarn (4er-Nachbarschaft)? Stadtstraßen der Karte zählen mit. */
function roadNext(c, col, row) {
  return (
    (col > 0 && roadAt(c, idx(c, col - 1, row))) ||
    (col < c.cols - 1 && roadAt(c, idx(c, col + 1, row))) ||
    (row > 0 && roadAt(c, idx(c, col, row - 1))) ||
    (row < c.rows - 1 && roadAt(c, idx(c, col, row + 1)))
  );
}

/** Arten, die ihren Straßenanschluss auch über genau eine Zelle gleicher Art bekommen (seit v5.05 auch das Baumaterial-Werk). */
const CHAIN = new Set(['res', 'com', 'bm'].map((k) => KIND_ID[k]));

/** Straßenanschluss: Nachbar ist Straße. Wohnen, Gewerbe und BM-Werk reichen auch über genau eine Zelle gleicher Art
 *  (Wohnen-Wohnen-Straße ok, BM-Werk-BM-Werk-Straße ok, Wohnen-Gewerbe-Straße für Wohnen nicht); die Zelle dazwischen muss selbst
 *  direkt an der Straße liegen. */
export function hasRoad(c, col, row) {
  const i0 = idx(c, col, row);
  if (c.part?.[i0] || c.plot?.[i0]) {
    // Großbau oder zusammengelegtes Grundstück: irgendeine seiner Zellen an der Straße; Wohnen, Gewerbe und BM-Werk
    // auch über ein benachbartes Gebäude gleicher Art, das selbst direkt an der Straße liegt
    const all = cellsOf(c, i0);
    const direct = (cs) => cs.some((j) => roadNext(c, j % c.cols, Math.floor(j / c.cols)));
    if (direct(all)) return true;
    const k = c.kind[i0];
    if (!CHAIN.has(k)) return false;
    const a = anchorOf(c, i0);
    for (const j of all) {
      const q = j % c.cols;
      const r = (j - q) / c.cols;
      for (const [x, y] of [[q - 1, r], [q + 1, r], [q, r - 1], [q, r + 1]]) {
        if (x < 0 || y < 0 || x >= c.cols || y >= c.rows) continue;
        const n = idx(c, x, y);
        if (c.kind[n] === k && anchorOf(c, n) !== a && direct(cellsOf(c, n))) return true;
      }
    }
    return false;
  }
  if (roadNext(c, col, row)) return true;
  const k = c.kind[idx(c, col, row)];
  if (!CHAIN.has(k)) return false;
  return (
    (col > 0 && c.kind[idx(c, col - 1, row)] === k && roadNext(c, col - 1, row)) ||
    (col < c.cols - 1 && c.kind[idx(c, col + 1, row)] === k && roadNext(c, col + 1, row)) ||
    (row > 0 && c.kind[idx(c, col, row - 1)] === k && roadNext(c, col, row - 1)) ||
    (row < c.rows - 1 && c.kind[idx(c, col, row + 1)] === k && roadNext(c, col, row + 1))
  );
}

/** Straßenzellen (4er-Nachbarschaft) um die Zellen `cells`, ohne Doppelte, an `out` angehängt. */
export function roadsAround(c, cells, out) {
  for (const j of cells) {
    const q = j % c.cols;
    const r = (j - q) / c.cols;
    for (const [x, y] of [[q - 1, r], [q + 1, r], [q, r - 1], [q, r + 1]]) {
      if (x < 0 || y < 0 || x >= c.cols || y >= c.rows) continue;
      const n = idx(c, x, y);
      if (roadAt(c, n) && !out.includes(n)) out.push(n);
    }
  }
  return out;
}

/**
 * Anschluss eines Gebäudes für den Transport (seit v5.20, PRD §15): alle Straßenzellen, die an eine seiner Zellen grenzen (Gebäude
 * mit Anker a, Großbau inklusive). Hat es keine, gilt wie in hasRoad die Kette: Anschluss eines direkt benachbarten Gebäudes gleicher
 * Art (nur Wohnen, Gewerbe, BM-Werk). Liefert ein Array der Zellenindizes (leer = kein Anschluss).
 */
export function accessCells(c, a) {
  const anchor = anchorOf(c, a);
  const k = c.kind[anchor];
  const cells = cellsOf(c, anchor);
  const own = roadsAround(c, cells, []);
  if (own.length || !CHAIN.has(k)) return own;
  const out = [];
  for (const j of cells) {
    const q = j % c.cols;
    const r = (j - q) / c.cols;
    for (const [x, y] of [[q - 1, r], [q + 1, r], [q, r - 1], [q, r + 1]]) {
      if (x < 0 || y < 0 || x >= c.cols || y >= c.rows) continue;
      const n = idx(c, x, y);
      if (c.kind[n] !== k || anchorOf(c, n) === anchor) continue;
      roadsAround(c, cellsOf(c, anchorOf(c, n)), out);
    }
  }
  return out;
}

/** Darf `team` die Zelle i ausweisen? Nicht gesperrt, nicht vom Gegner belegt (überall auf der Karte). */
export function canZone(game, c, i) {
  if (c.own && !c.own[i]) return false; // Eroberung: nur im eigenen Viertel, nie in der Zone (create.js `ownCells`), auch ohne Baugebiet
  if (c.blocked[i]) return false; // seit v4.87 überall, nicht nur im Gebiet (das Gebiet nutzt nur noch die KI)
  if (game.rubble?.[i]) return false; // Schutt einer zerstörten Straße (Paket „Straßen“): erst räumen
  if (c.mapRoads?.[i]) return false; // Stadtstraße der Karte (Zone, Brücke): gehört niemandem, bleibt Straße
  for (const o of game.city) if (o !== c && o.kind[i]) return false;
  return true;
}

/** Meldungen, warum das Baugebiet eine Zelle sperrt (Schlüssel aus buildWhy). */
export const BUILD_BLOCK = {
  territory: 'Nur im eigenen Gebiet bauen (Gebiet wächst mit FOBs und Gebäuden)',
  unexplored: 'Unerkundetes Gelände: erst aufklären',
  enemy: 'Zu nah am Feind',
  zone: 'Nicht in der Konfliktzone',
  quarter: 'Nur im eigenen Viertel bauen',
  road: 'Nur an einer Straße bauen, die mit dem Lager der Hauptstadt verbunden ist',
  air: 'Stellplatz braucht eine Verbindung zur Startbahn (direkt oder über das Rollfeld)',
  heli: 'Heliport braucht eine Straße zum Lager oder ein Rollfeld, das mit einer Bahn verbunden ist',
};

/**
 * Zellen, deren Rechteck die Zone um das Rathaus schneidet (Gebäude + CITY.fobMargin + eine Zelle), als Liste von Indizes; mit
 * `roadsOnly` nur Straßen. Rathaus und Lager bilden einen Knoten (Paket „Rathaus und Lager“): Straßen am Rathaus zählen als Anschluss
 * zum Lager, sonst schlösse das Rathaus als Klotz das Netz ein.
 */
export function townHallCells(game, c, roadsOnly) {
  const m = game.mainFob(c.team);
  if (!m) return [];
  const T = game.grid.tile;
  const e = CITY.fobMargin + c.cell;
  const x0 = m.cx * T - e;
  const x1 = (m.cx + m.w) * T + e;
  const y0 = m.cy * T - e;
  const y1 = (m.cy + m.h) * T + e;
  const out = [];
  // nur der Zellbereich um das Rechteck (die genaue Prüfung folgt je Zelle)
  const q0 = Math.max(0, Math.floor((x0 - c.x0) / c.cell) - 1);
  const q1 = Math.min(c.cols - 1, Math.floor((x1 - c.x0) / c.cell) + 1);
  const r0 = Math.max(0, Math.floor((y0 - c.y0) / c.cell) - 1);
  const r1 = Math.min(c.rows - 1, Math.floor((y1 - c.y0) / c.cell) + 1);
  for (let row = r0; row <= r1; row++) {
    for (let col = q0; col <= q1; col++) {
      const i = row * c.cols + col;
      if (roadsOnly && !roadAt(c, i)) continue;
      const r = cellRect(c, col, row);
      if (r.x0 < x1 && r.x1 > x0 && r.y0 < y1 && r.y1 > y0) out.push(i);
    }
  }
  return out;
}

/**
 * Straßenzellen am Lager (seit v5.20, AP4; liegt seit dem Paket „Straßen“ hier, transport.js reicht sie weiter): seit dem Paket
 * „Rathaus und Lager“ die Straßen, die an das Lager (Art depot) grenzen, dazu die Straßen am Rathaus (townHallCells). Ohne Lager leer:
 * dann liefert kein Werk.
 */
export function mainAccess(game, c) {
  const a = depotCell(c);
  if (a < 0) return [];
  return [...new Set([...accessCells(c, a), ...townHallCells(game, c, true)])];
}

// Anschlusspflicht (Paket „Straßen“, Teil 1): je Stadt eine Maske „Zelle grenzt an eine Straße, die mit dem Lager der Hauptstadt
// verbunden ist“ (höchstens CITY.transport.maxDist Schritte wie der Lieferweg). Zwischenspeicher, nicht im Spielstand: neu, sobald
// sich die Stadt (c.ver; Straßen, Bagger) oder die Hauptstadt ändert. So kostet jede Zellprüfung nur einen Feldzugriff.
const LINK_CACHE = new WeakMap(); // Stadt → { ver, main, mask }

export function roadLinked(game, c) {
  const m = game.mainFob(c.team);
  const key = `${depotCell(c)}:${m ? `${m.id}:${m.cx}:${m.cy}` : ''}`; // Lager und Rathaus (Paket „Rathaus und Lager“)
  const hit = LINK_CACHE.get(c);
  if (hit && hit.ver === c.ver && hit.main === key) return hit.mask;
  const n = c.cols * c.rows;
  // Startzellen ohne Straßenprüfung (Zugang zum Lager), weiter nur über Straßen
  const r = gridBfs(c, mainAccess(game, c), (j) => roadAt(c, j), CITY.transport.maxDist, { scratch: true });
  const mask = new Uint8Array(n);
  for (let h = 0; h < r.count; h++) for (const j of nbrsOf(c, r.queue[h])) mask[j] = 1;
  LINK_CACHE.set(c, { ver: c.ver, main: key, mask });
  return mask;
}

/**
 * Gilt die Anschlusspflicht für die Zellenart `kind`? Nicht für flache Zellen (Straße, Gleis, Bahn, Rollfeld). Der Stellplatz hängt an
 * der Bahn (airLinkWhy), der Tower steht frei (Paket „Fliegerhorst-Anschluss“): beide ohne Straße.
 */
const NO_ROAD_LINK = new Set(['stand', 'atc', 'depot']); // Lager (Paket „Rathaus und Lager“): ohne Lager ist keine Straße „zum Lager“ verbunden
function needsLink(game, kind) {
  return !!game.buildRules && CITY.build.needRoad && !NO_ROAD_LINK.has(kind) && !(kind && isFlat(KIND_ID[kind]));
}

/**
 * Anschlusspflicht eines ganzen Gebäudes aus den Zellen `cells` (Großbau: alle Zellen des Quadrats): 'road', wenn keine Zelle an einer
 * Straße zum Lager liegt; Wohnen, Gewerbe und BM-Werk dürfen wie bei hasRoad auch über ein direkt benachbartes Gebäude gleicher Art
 * angeschlossen sein, das selbst an einer solchen Straße liegt. Sonst (oder ohne Baugebiet) null.
 */
export function roadLinkWhy(game, c, cells, kind) {
  if (!needsLink(game, kind)) return null;
  if (kind === 'heliport') return heliLinkWhy(game, c, cells);
  const mask = roadLinked(game, c);
  if (cells.some((j) => mask[j])) return null;
  const id = KIND_ID[kind];
  if (kind && CHAIN.has(id)) {
    const own = new Set(cells);
    for (const j of cells) {
      for (const q of nbrsOf(c, j)) {
        if (own.has(q) || c.kind[q] !== id) continue;
        if (cellsOf(c, anchorOf(c, q)).some((x) => mask[x])) return null;
      }
    }
  }
  return 'road';
}

/** Liegt neben den Zellen ein Rollfeld, das über Rollfeld und Bahn an einer gültigen Bahn hängt (airLinked)? */
function taxiLinked(c, cells) {
  const air = airLinked(c);
  return cells.some((j) => nbrsOf(c, j).some((n) => c.kind[n] === KIND_ID.taxi && air[n]));
}

/**
 * Heliport (Paket „Fliegerhorst-Anschluss“): an einer Straße zum Lager oder an einem Rollfeld, das über Rollfeld und Bahn an einer gültigen
 * Bahn hängt (taxiLinked). Ergibt 'heli' oder null. Ohne Baugebiet gilt die Regel nicht (needsLink).
 */
function heliLinkWhy(game, c, cells) {
  const mask = roadLinked(game, c);
  if (cells.some((j) => mask[j])) return null;
  return taxiLinked(c, cells) ? null : 'heli';
}

/**
 * Wächst das Gebäude mit Anker i (Großbau: seine Mitte)? Gebäude wachsen nur mit Anschluss (Paket „Fliegerhorst-Anschluss“): Straße daneben
 * (hasRoad); der Stellplatz an der Bahn (airLinkWhy), ohne Straße; der Tower steht frei; der Heliport an einer Straße oder am Rollfeld mit Bahn.
 */
export function growLinked(c, i) {
  const kind = KINDS[c.kind[i] - 1];
  if (kind === 'atc') return true;
  if (kind === 'stand') return airLinkWhy(c, cellsOf(c, i), kind) === null;
  if (kind === 'heliport') return hasRoad(c, i % c.cols, Math.floor(i / c.cols)) || taxiLinked(c, [i]);
  return hasRoad(c, i % c.cols, Math.floor(i / c.cols));
}

// Feindnähe je Team (Zwischenspeicher, nicht im Spielstand): Uint8Array über das Stadtraster, 1 = Zellmitte höchstens CITY.build.enemyR
// von einer sichtbaren gegnerischen Bodeneinheit oder einem gegnerischen Gebäude bzw. Stadtgebäude (ohne Straßen). Einmal je Takt
// ENEMY_EVERY s Spielzeit neu gestempelt (Einheiten bewegen sich in der Zeit kaum), sofort neu, wenn eine Stadt (ver) oder die Zahl
// der Gebäude sich ändert. So kostet jede Zellprüfung nur einen Feldzugriff (KI-Suchen, Baumodus je Bild).
const ENEMY_CACHE = new WeakMap(); // Game → [je Team { slot, nb, foeVer, near: Uint8Array } | null]

/**
 * Zellen, deren Mitte höchstens R von (x, y) entfernt liegt, im Feld `near` (Uint8Array über das Stadtraster) auf 1 setzen. Je Zeile
 * ein zusammenhängender Bereich (Paket CITYPERF; vorher prüfte jede Stempelung alle (2·⌈R/Zelle⌉+1)² Zellen einzeln: 4–5 ms je KI-Schritt).
 * Die Grenzzellen prüft derselbe Ausdruck wie früher, das Ergebnis ist zellengleich.
 */
export function stampDisc(near, c, x, y, R) {
  const cell = c.cell;
  const rc = Math.ceil(R / cell);
  const cr = Math.floor((y - c.y0) / cell);
  const cc = Math.floor((x - c.x0) / cell);
  const R2 = R * R;
  const lo = Math.max(0, cc - rc);
  const hi = Math.min(c.cols - 1, cc + rc);
  for (let r = Math.max(0, cr - rc); r <= Math.min(c.rows - 1, cr + rc); r++) {
    const dy = c.y0 + (r + 0.5) * cell - y;
    const rest = R2 - dy * dy;
    if (rest < 0) continue;
    const hw = Math.sqrt(rest);
    let q0 = Math.max(lo, Math.ceil((x - hw - c.x0) / cell - 0.5) - 1);
    let q1 = Math.min(hi, Math.floor((x + hw - c.x0) / cell - 0.5) + 1);
    const inside = (q) => {
      const dx = c.x0 + (q + 0.5) * cell - x;
      return dx * dx + dy * dy <= R2;
    };
    while (q0 <= q1 && !inside(q0)) q0++;
    while (q1 >= q0 && !inside(q1)) q1--;
    if (q0 <= q1) near.fill(1, r * c.cols + q0, r * c.cols + q1 + 1);
  }
}

/** Stimmen die Stände (ver) der gegnerischen Städte noch mit dem gemerkten Feld überein? (eigene und fehlende Städte zählen -1) */
function sameFoeVer(foeVer, cities, team) {
  if (foeVer.length !== cities.length) return false;
  for (let k = 0; k < cities.length; k++) {
    const o = cities[k];
    if (foeVer[k] !== (o && o.team !== team ? o.ver : -1)) return false;
  }
  return true;
}

function enemyNear(game, c) {
  const team = c.team;
  const cities = game.city ?? [];
  // Gültig für genau einen Simulationsschritt (game.time): sonst hinge das Ergebnis davon ab, wann zuletzt gerechnet wurde, und ein
  // geladener Spielstand liefe anders weiter (seit v5.93; vorher bis ENEMY_EVERY s alt)
  const slot = game.time;
  let hit = ENEMY_CACHE.get(game);
  // Je Team eigener Eintrag (seit v5.93): Für die Feindnähe zählen nur gegnerische Städte; eigene Bauaufträge (c.ver) machen die Karte
  // nicht ungültig (vorher baute die KI sie in einem Denkschritt nach jedem eigenen Auftrag neu).
  if (!hit) {
    hit = [null, null];
    ENEMY_CACHE.set(game, hit);
  }
  // Gültigkeit je Aufruf ohne Zeichenkette prüfen (jede Zellprüfung der KI fragt hier an; vorher baute ein join je Aufruf Zeichenketten, Paket CITYPERF)
  const h = hit[team];
  if (h && h.slot === slot && h.nb === game.buildings.length && sameFoeVer(h.foeVer, cities, team)) return h.near;
  const foeVer = cities.map((o) => (o && o.team !== team ? o.ver : -1));
  const near = new Uint8Array(c.cols * c.rows);
  const R = CITY.build.enemyR;
  const stamp = (x, y) => stampDisc(near, c, x, y, R);
  const seen = game.fog[team];
  for (const u of game.units) {
    if (u.alive && u.team !== team && !u.def.air && seen.isVisible(u.x, u.y)) stamp(u.x, u.y);
  }
  for (const b of game.buildings) {
    if (b.alive && b.team !== team) stamp(b.x, b.y);
  }
  for (const o of cities) {
    if (!o || o.team === team) continue;
    for (const j of o.list) {
      if (isFlat(o.kind[j])) continue; // Straßen des Gegners zählen nicht
      const col = j % o.cols;
      const x = o.x0 + (col + 0.5) * o.cell;
      const y = o.y0 + ((j - col) / o.cols + 0.5) * o.cell;
      stamp(x, y);
    }
  }
  hit[team] = { slot, nb: game.buildings.length, foeVer, near };
  return near;
}

/**
 * Gebiet für Zelle i einer Zellenart (seit v5.91): Einzelzellen müssen selbst im Gebiet liegen. Großbauten (n × n) dürfen über die Grenze
 * ragen: eine Zelle zählt, wenn höchstens ⌊n/2⌋ Zellen entfernt Gebiet liegt (Werk 2 × 2 bis 1 Zelle, Universität 3 × 3 bis 1 Zelle), so
 * dass am Gebietsrand Platz für Großbauten bleibt; die Mitte liegt dabei im oder am Gebiet. Andere Regeln gelten für jede Zelle.
 * Kaserne und Fabrikhalle (CITY.build.anyClaim) prüft buildWhy hier nicht: für sie genügt eine Zelle im Gebiet (claimWhy).
 */
export function inClaim(c, i, kind) {
  if (c.claim[i]) return true;
  const d = kind ? Math.floor(sizeOf(kind) / 2) : 0;
  if (!d) return false;
  const q = i % c.cols;
  const r = (i - q) / c.cols;
  for (let rr = Math.max(0, r - d); rr <= Math.min(c.rows - 1, r + d); rr++) {
    for (let qq = Math.max(0, q - d); qq <= Math.min(c.cols - 1, q + d); qq++) if (c.claim[rr * c.cols + qq]) return true;
  }
  return false;
}

/** Zählt das Gebiet für `kind` nur als ganze Fläche (CITY.build.anyClaim: Kaserne, Fabrikhalle)? */
function claimAny(kind) {
  return !!kind && CITY.build.anyClaim.includes(kind);
}

/**
 * Gebiet eines ganzen Großbaus aus den Zellen `cells` (Paket „Großbau am Gebietsrand“): für die Arten in CITY.build.anyClaim 'territory',
 * wenn keine Zelle im Gebiet liegt, sonst (andere Arten, ohne Baugebiet) null. buildWhy lässt für diese Arten das Gebiet je Zelle aus;
 * fitBig (mit Prüfung `ok`) und die Fehlermeldung von placeBig prüfen es hier.
 */
export function claimWhy(game, c, cells, kind) {
  if (!game.buildRules || !claimAny(kind)) return null;
  return cells.some((j) => c.claim[j]) ? null : 'territory';
}

/**
 * Baugebiet (seit v5.78, nur mit game.buildRules): Grund, warum Zelle i für eine Zellenart `kind` gesperrt ist, oder null.
 * Gründe (Schlüssel von BUILD_BLOCK): `territory` nicht im eigenen Gebiet (c.claim; Straßen `kind` 'road' dürfen außerhalb liegen;
 * Kaserne und Fabrikhalle prüft claimWhy als ganze Fläche),
 * `unexplored` nie aufgedeckt, `zone` in der Konfliktzone (CITY.build.noZone), `enemy` nahe (CITY.build.enemyR) einer sichtbaren
 * gegnerischen Bodeneinheit oder eines gegnerischen Gebäudes, `road` (Paket „Straßen“) nicht an einer Straße zum Lager der Hauptstadt
 * (Einzelzellen; Großbauten über fitBig/roadLinkWhy; nicht für flache Zellen). Ohne Regel immer null. Kein Zufall, nur lesen.
 */
export function buildWhy(game, c, i, kind) {
  if (!game.buildRules) return null;
  if (kind !== 'road' && kind !== 'runway' && kind !== 'taxi' && kind !== 'rail' && !claimAny(kind) && !inClaim(c, i, kind)) return 'territory'; // Kaserne, Fabrikhalle: Gebiet als ganze Fläche (claimWhy); Bahn und Rollfeld wie Straßen (seit v5.91), Gleis ebenso (Paket „Import“: es muss bis zum Kartenrand reichen)
  const col = i % c.cols;
  const x = c.x0 + (col + 0.5) * c.cell;
  const y = c.y0 + ((i - col) / c.cols + 0.5) * c.cell;
  if (!game.fog[c.team].isExplored(x, y)) return 'unexplored';
  const z = game.zone;
  if (c.own && !c.own[i]) return c.inZone[i] ? 'zone' : 'quarter'; // Eroberung: nur im eigenen Viertel (auch canZone)
  if (CITY.build.noZone && z && (x - z.x) ** 2 + (y - z.y) ** 2 <= z.r * z.r) return 'zone';
  if (enemyNear(game, c)[i]) return 'enemy';
  // Anschlusspflicht (Paket „Straßen“): Einzelzellen hier; Großbauten prüft fitBig als Ganzes (roadLinkWhy). Ohne `kind` (strenge
  // Prüfung, KI-Suche) zählt nur die Maske selbst.
  if (!kind || sizeOf(kind) === 1) return roadLinkWhy(game, c, [i], kind);
  return null;
}

/**
 * Darf das Team (Stadt c) Zelle i für `kind` ausweisen? canZone und, mit Baugebiet, buildWhy. `kind` 'road' für Straßen.
 * Ohne `kind` gilt die strengere Prüfung für Gebäude.
 */
export function buildAllowed(game, c, i, kind) {
  return canZone(game, c, i) && buildWhy(game, c, i, kind) === null;
}

/** Die 4er-Nachbarzellen von Zelle i (Kartenrand beachtet). */
export function nbrsOf(c, i) {
  const col = i % c.cols;
  const row = (i - col) / c.cols;
  const out = [];
  if (col > 0) out.push(i - 1);
  if (col < c.cols - 1) out.push(i + 1);
  if (row > 0) out.push(i - c.cols);
  if (row < c.rows - 1) out.push(i + c.cols);
  return out;
}

// ---- Startbahn und Rollfeld (Fliegerhorst) ----
// Bahnerkennung hier, damit Bau-Regel (airLinkWhy) und Rollweg der Jets (aircraft.js standRoute) dasselbe meinen. aircraft.js
// importiert dieses Blattmodul, nicht umgekehrt.

/**
 * Längster gerader Streifen runwayWidth breit in einer Gruppe Bahnzellen: waagrecht oder senkrecht, beide Reihen durchgehend Bahn.
 * { q0, q1, r0, r1, len, axis } oder null. Gleich lange: waagrecht vor senkrecht, oben/links zuerst.
 */
function bestStrip(c, inG, q0, q1, r0, r1) {
  const W = CITY.air.runwayWidth;
  let best = null;
  const take = (cand) => {
    if (!best || cand.len > best.len) best = cand;
  };
  for (let r = r0; r + W - 1 <= r1; r++) {
    let run = 0;
    for (let q = q0; q <= q1 + 1; q++) {
      let ok = q <= q1;
      for (let k = 0; ok && k < W; k++) ok = inG((r + k) * c.cols + q);
      if (ok) run++;
      else {
        if (run) take({ q0: q - run, q1: q - 1, r0: r, r1: r + W - 1, len: run, axis: 'x' });
        run = 0;
      }
    }
  }
  for (let q = q0; q + W - 1 <= q1; q++) {
    let run = 0;
    for (let r = r0; r <= r1 + 1; r++) {
      let ok = r <= r1;
      for (let k = 0; ok && k < W; k++) ok = inG(r * c.cols + q + k);
      if (ok) run++;
      else {
        if (run) take({ q0: q, q1: q + W - 1, r0: r - run, r1: r - 1, len: run, axis: 'y' });
        run = 0;
      }
    }
  }
  return best;
}

/**
 * Bahnen einer Stadt aus den Bahnzellen (zusammenhängende Gruppen; gültig, sobald eine Gruppe einen geraden Streifen runwayWidth ×
 * (≥ runwayMin) enthält). Je Gruppe { key, group, cells, apron, q0, q1, r0, r1, gq0, gq1, gr0, gr1, axis, valid, len, reason }:
 * cells = Bahnstreifen (gültig) bzw. alle Zellen, apron = Rollfeld der Gruppe. Ohne Weltkoordinaten (die setzt aircraft.js).
 */
export function runwayGroups(c) {
  const RW = KIND_ID.runway;
  const seen = new Uint8Array(c.cols * c.rows);
  const out = [];
  for (const i0 of c.list) {
    if (c.kind[i0] !== RW || seen[i0]) continue;
    const group = [i0];
    seen[i0] = 1;
    for (let k = 0; k < group.length; k++) {
      for (const j of nbrsOf(c, group[k])) {
        if (c.kind[j] !== RW || seen[j]) continue;
        seen[j] = 1;
        group.push(j);
      }
    }
    let q0 = Infinity, q1 = -1, r0 = Infinity, r1 = -1;
    for (const i of group) {
      const q = i % c.cols;
      const r = (i - q) / c.cols;
      q0 = Math.min(q0, q); q1 = Math.max(q1, q); r0 = Math.min(r0, r); r1 = Math.max(r1, r);
    }
    const inGroup = new Set(group);
    const strip = bestStrip(c, (j) => inGroup.has(j), q0, q1, r0, r1);
    const valid = !!strip && strip.len >= CITY.air.runwayMin;
    const box = valid ? strip : { q0, q1, r0, r1, len: Math.max(q1 - q0 + 1, r1 - r0 + 1), axis: q1 - q0 >= r1 - r0 ? 'x' : 'y' };
    const cells = [];
    if (valid) for (let r = box.r0; r <= box.r1; r++) for (let q = box.q0; q <= box.q1; q++) cells.push(r * c.cols + q);
    const reason = valid ? '' : strip ? `zu kurz (mindestens ${CITY.air.runwayMin} Zellen am Stück)` : `braucht einen geraden Streifen ${CITY.air.runwayWidth} Zellen breit`;
    out.push({ key: Math.min(...group), group, cells: valid ? cells : group, apron: valid ? group.filter((j) => !cells.includes(j)) : [], q0: box.q0, q1: box.q1, r0: box.r0, r1: box.r1, gq0: q0, gq1: q1, gr0: r0, gr1: r1, axis: box.axis, valid, len: box.len, reason });
  }
  return out;
}

// Bahn-Verbindung je Stadt (Zwischenspeicher, nicht im Spielstand): 1 = gültige Bahnzelle oder Rollfeld-/Bahnzelle, die über eine
// Kette aus Rollfeld-/Bahnzellen eine gültige Bahn erreicht. Neu, sobald sich die Stadt ändert (c.ver).
const AIR_LINK = new WeakMap(); // Stadt → { ver, mask }

export function airLinked(c) {
  const hit = AIR_LINK.get(c);
  if (hit && hit.ver === c.ver) return hit.mask;
  const RW = KIND_ID.runway;
  const TX = KIND_ID.taxi;
  const mask = new Uint8Array(c.cols * c.rows);
  const starts = [];
  for (const g of runwayGroups(c)) if (g.valid) starts.push(...g.cells); // zu kurze Bahn ist keine Bahn für die Jets
  const r = gridBfs(c, starts, (j) => c.kind[j] === RW || c.kind[j] === TX, Infinity, { scratch: true });
  for (let h = 0; h < r.count; h++) mask[r.queue[h]] = 1;
  AIR_LINK.set(c, { ver: c.ver, mask });
  return mask;
}

/**
 * Stellplatz-Regel: ein Stellplatz (Zellenart `stand`, Großbau mit Zellen `cells`) braucht eine Verbindung zur Startbahn: eine seiner
 * Zellen grenzt (4er-Nachbarschaft) an eine Bahn- oder Rollfeldzelle, von der eine Kette aus Rollfeld-/Bahnzellen zu einer gültigen
 * Bahn führt. Ergibt 'air' (BUILD_BLOCK) oder null. Gilt immer, auch ohne Baugebiet; andere Arten nie.
 */
export function airLinkWhy(c, cells, kind) {
  if (kind !== 'stand') return null;
  const mask = airLinked(c);
  return cells.some((j) => nbrsOf(c, j).some((n) => mask[n])) ? null : 'air';
}

// ---- Einfuhr (Paket „Import“): Kartenrand und Gleise ----

/** Liegt Zelle i in der äußersten Zeile oder Spalte des Stadtrasters (Kartenrand)? */
export function atEdge(c, i) {
  const q = i % c.cols;
  const r = (i - q) / c.cols;
  return q === 0 || r === 0 || q === c.cols - 1 || r === c.rows - 1;
}

// Gleis-Verbindung je Stadt (Zwischenspeicher, nicht im Spielstand): 1 = Gleiszelle, die über eine Kette eigener Gleise
// (4er-Nachbarschaft) ein Gleis am Kartenrand erreicht. Neu, sobald sich die Stadt ändert (c.ver).
const RAIL_LINK = new WeakMap(); // Stadt → { ver, mask }

function railLinked(c) {
  const hit = RAIL_LINK.get(c);
  if (hit && hit.ver === c.ver) return hit.mask;
  const RL = KIND_ID.rail;
  const mask = new Uint8Array(c.cols * c.rows);
  const starts = [];
  for (const i of c.list) if (c.kind[i] === RL && atEdge(c, i)) starts.push(i);
  const r = gridBfs(c, starts, (j) => c.kind[j] === RL, Infinity, { scratch: true });
  for (let h = 0; h < r.count; h++) mask[r.queue[h]] = 1;
  RAIL_LINK.set(c, { ver: c.ver, mask });
  return mask;
}

/** Ist das Gebäude mit Anker a (Güterbahnhof) über Gleise mit dem Kartenrand verbunden? Eine seiner Zellen grenzt an ein verbundenes Gleis. */
export function stationLinked(c, a) {
  const mask = railLinked(c);
  return cellsOf(c, a).some((j) => nbrsOf(c, j).some((n) => mask[n]));
}

// ---- Werkstatt der Fabrikhalle (Paket „Werkstatt“, CITY.care.workshop) ----

/** Zelle i liegt in der Werkstattreihe (südliche Zellenreihe) eines Großbaus mit Werkstatt? Dann ist sie für das eigene Team befahrbar. */
export function isBayCell(c, i) {
  const WS = CITY.care.workshop;
  const p = c.part?.[i];
  if (!p || KINDS[c.kind[i] - 1] !== WS.kind) return false;
  const a = p - 1;
  const [, hi] = bigSpan(sizeOf(WS.kind));
  return Math.floor(i / c.cols) === Math.floor(a / c.cols) + hi;
}

/** Haltepunkt des Reparaturplatzes k (0 … n − 1) an der Fabrikhalle e (Ziel-Entity, Mitte des Quadrats). */
export function baySpot(e, k) {
  const WS = CITY.care.workshop;
  return { x: e.x + WS.x0 + WS.w * (k + 0.5), y: e.y + WS.y };
}

/** Nummer des Reparaturplatzes der Fabrikhalle e, auf dem der Punkt (x, y) steht, sonst −1 (Fläche: Platzbreite × Werkstattreihe). */
export function bayAt(c, e, x, y) {
  const WS = CITY.care.workshop;
  const dx = x - e.x - WS.x0;
  const dy = y - e.y;
  const half = (sizeOf(WS.kind) * c.cell) / 2;
  if (dx < 0 || dx >= WS.n * WS.w || dy < half - c.cell || dy > half) return -1;
  return Math.floor(dx / WS.w);
}
