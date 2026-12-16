// Straßentransport (PRD §15 „Straßentransport“, seit v5.20, AP2): Wege über Straßenzellen von den Werken zum Lager der Hauptstadt,
// seit Paket „Import“ von jedem Werk zum nächsten Einfuhrpunkt (eigene Straße am Kartenrand, Güterbahnhof mit Gleis zum Rand), Pendlerwege zur nächsten bewohnten Wohnzelle und Stau je Straßenzelle. Dieses Modul rechnet nur Wege
// und Stau, es ändert nichts am Spiel. Kein DOM. Wege, Lasten und Puffer liegen in einer WeakMap je Stadt und werden nicht gespeichert
// (sie folgen allein aus dem Stand der Stadt); gespeichert wird nur der geglättete Stau-Faktor je Zelle (c.congestion), damit ein
// geladener Spielstand genau so weiterläuft wie das Spiel ohne Unterbrechung.
import { laneGrid } from './roads.js';
import { CITY } from '../data/city.js';
import { WORKS, WORKPLACE_KINDS, KINDS, KIND_ID } from '../data/citykinds.js'; // Arbeitsstätten mit Pendlerweg: alle Arten mit Arbeitsplätzen
import { GOODS } from '../data/goods.js';
import { isPart, accessCells, mainAccess, cellsOf, anchorOf, atEdge, stationLinked, depotCell } from './city/cells.js';
import { gridBfs } from './city/gridbfs.js';
export { mainAccess }; // liegt seit dem Paket „Straßen“ in cells.js (Anschlusspflicht des Baugebiets)

/** Produkte fahren zum Lager der Hauptstadt (`'main'`): Werke, deren Ware ein Lager hat (Register js/data/goods.js). */
const PRODUCT_KINDS = WORKS.filter((k) => GOODS[CITY.chain[k].to]?.store);
/** Kennung des Lagers der Hauptstadt im Breitensuche-Feld (Besitzer). Gebäude haben als Besitzer ihren Anker (≥ 0). */
const MAIN = -1;
/** Kennung „Straße am Kartenrand“ im Breitensuche-Feld der Einfuhr (Paket „Import“); Güterbahnhöfe haben ihren Anker (≥ 0). */
const EDGE = -2;
/** Weg ohne Straßenzellen (Lieferung direkt an ein angrenzendes Gebäude, seit Paket „Direkte Lieferung“; seit Paket „Import“ vom
 * Güterbahnhof an ein angrenzendes Werk): Länge 0, Wirkung 1, keine Last. */
const NO_PATH = new Int32Array(0);

/** Zustand je Stadt (WeakMap), nicht im Spielstand. */
const STATE = new WeakMap();

/** Abstand zu 1, ab dem ein Stau-Faktor ohne Last als frei gilt (Rechengenauigkeit, kein Spielwert). */
const FREE_EPS = 1e-4;

/** Gruppen der Breitensuche-Felder, die transportOf anlegt. */
const GROUPS = ['imp', 'res', 'main', 'hall']; // imp: Einfuhrpunkte (Paket „Import“); hall: angeschlossene Lagerhallen (Ausbildung)

/** Schnelle numerische Art-Tabellen je Zellenart-ID (keine String-Suche in build). */
const kindFlags = (keys) => {
  const m = new Uint8Array(KINDS.length + 1);
  for (const k of keys) m[KIND_ID[k]] = 1;
  return m;
};
const IS_PRODUCT = kindFlags(PRODUCT_KINDS);
const IS_WORKPLACE = kindFlags(WORKPLACE_KINDS);
const IS_SHOP = kindFlags(['com', 'market']);
const IS_AIR_DEPOT = kindFlags(['ktank', 'mdepot']);
/** Ausbildungsgebäude der Stadt (CITY.produces: Kaserne, Fabrikhalle, Heliport, Stellplatz), versorgt über ihren Weg zum Lager (Paket „Straßen“). */
const IS_TRAINER = kindFlags(Object.keys(CITY.produces));
/** Flugplatz-Bauten, die ohne Straße auskommen (Paket „Fliegerhorst-Anschluss“): Stellplatz (über die Bahn) und Heliport (über Rollfeld).
 *  Sie werden versorgt, wenn ein Kerosintank oder Munitionslager mit Straßenweg im Umkreis steht (fedNearby). */
const IS_AIRFIELD_TRAINER = kindFlags(['stand', 'heliport']);
const NEED_ACCESS = new Uint8Array(KINDS.length + 1);
for (let id = 1; id <= KINDS.length; id++) {
  if (IS_PRODUCT[id] || IS_WORKPLACE[id] || IS_SHOP[id] || IS_AIR_DEPOT[id] || IS_TRAINER[id]) NEED_ACCESS[id] = 1;
}
const STATION_ID = KIND_ID.station;
const RES_ID = KIND_ID.res;
const DEPOT_ID = KIND_ID.depot;

/**
 * Breitensuche von mehreren Startzellen (Quellen) aus über Straßenzellen (cap > 0), höchstens CITY.transport.maxDist Schritte.
 * `sources`: Array von { cells: Zellenindizes (Straßen am Ziel), owner: Kennung des Ziels }. Liefert { dist, prev, owner } je Zelle:
 * dist −1 = nicht erreichbar, prev −1 bei Quellen, owner = Ziel der nächsten Quelle. `out` (optional) wird wiederverwendet.
 */
function nearestField(c, sources, cap, out = null) {
  const n = c.cols * c.rows;
  const f = out ?? {
    dist: new Int32Array(n).fill(-1),
    prev: new Int32Array(n).fill(-1),
    owner: new Int32Array(n).fill(-1),
    queue: new Int32Array(n),
    count: 0,
    end: -1,
  };
  const { dist, prev, owner, queue } = f;
  const prevCount = f.count ?? 0;
  // Startzellen: alle Straßenzellen der Quellen in deren Reihenfolge (doppelte zählt gridBfs einmal, die erste Quelle gewinnt)
  let starts = null;
  for (let s = 0; s < sources.length; s++) {
    const cells = sources[s].cells;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k];
      if (cap[i] > 0) {
        if (!starts) starts = [];
        starts.push(i);
      }
    }
  }
  if (!starts) {
    // Keine erreichbaren Quellen: nur zuvor besuchte Zellen zurücksetzen statt das ganze Raster zu füllen
    for (let k = 0; k < prevCount; k++) {
      const i = queue[k];
      dist[i] = -1;
      prev[i] = -1;
      owner[i] = -1;
    }
    f.count = 0;
    f.end = -1;
    return f;
  }
  // Vorherige Besitzer nur auf den zuletzt besuchten Zellen löschen (alle übrigen stehen bereits auf -1)
  for (let k = 0; k < prevCount; k++) owner[queue[k]] = -1;
  const r = gridBfs(c, starts, (j) => cap[j] > 0, CITY.transport.maxDist, { out: f });
  // Besitzer: Startzellen bekommen die Kennung der ersten Quelle, die sie enthält (rückwärts überschreiben, damit die erste gewinnt;
  // kein Sentinel-Wert, denn Kennungen können negativ sein: MAIN = −1, EDGE = −2). Danach erbt jede Zelle den Besitzer ihres Vorgängers.
  for (let s = sources.length - 1; s >= 0; s--) {
    const src = sources[s];
    const cells = src.cells;
    const o = src.owner;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k];
      if (cap[i] > 0) owner[i] = o;
    }
  }
  for (let k = 0; k < r.count; k++) {
    const i = r.queue[k];
    const p = r.prev[i];
    if (p >= 0) owner[i] = owner[p];
  }
  return f;
}

/**
 * Kürzester erreichbarer Anschluss aus `starts` (bei Gleichstand gewinnt der erste Anschluss). Liefert den Zellindex oder -1.
 */
function bestStart(field, starts) {
  const dist = field.dist;
  let best = -1;
  let bd = Infinity;
  for (let k = 0; k < starts.length; k++) {
    const s = starts[k];
    const d = dist[s];
    if (d >= 0 && d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** Materialisiert den Weg ab Startzelle `start` als Int32Array (erste = Start, letzte = Ziel-Anschluss). */
function materializePath(field, start) {
  const d = field.dist[start];
  const path = new Int32Array(d + 1);
  const prev = field.prev;
  let i = start;
  for (let k = 0; k <= d; k++) {
    path[k] = i;
    i = prev[i];
  }
  return path;
}

/** Kürzester Weg ab `starts` als Int32Array oder null, ohne Zwischenobjekt. */
function pathOnly(field, starts) {
  const best = bestStart(field, starts);
  return best < 0 ? null : materializePath(field, best);
}

/** Wirkung eines Weges: kleinster Stau-Faktor auf ihm (leerer Weg: 1, kein Weg (null): 0, es kommt nichts an). */
export function pathEff(tr, path) {
  if (!path) return 0;
  let m = 1;
  for (let k = 0; k < path.length; k++) {
    const f = tr.factor[path[k]];
    if (f < m) m = f;
  }
  return m;
}

/** Last `amount` (Einheiten je s) auf alle Zellen des Weges legen. Kein Weg (null): nichts. Merkt die Zellen in der Liste `active`. */
export function addLoad(tr, path, amount) {
  if (!path) return;
  const { load, on, active } = tr;
  for (let k = 0; k < path.length; k++) {
    const i = path[k];
    if (!on[i]) {
      on[i] = 1;
      active[tr.nActive++] = i;
    }
    load[i] += amount;
  }
}

/**
 * Last auf 0 setzen (zu Beginn jedes Schritts). Nur die Zellen der Liste `active` (mit Last oder Stau) tragen etwas, so läuft der
 * Schritt nicht über alle Straßen der Karte.
 */
export function beginLoads(tr) {
  const { load, active } = tr;
  for (let k = 0; k < tr.nActive; k++) load[active[k]] = 0;
}

/** Kleinster Stau-Faktor der Zellen, die in diesem Schritt Last tragen (1 ohne Last). */
export function minFactor(tr) {
  const { load, factor, active } = tr;
  let m = 1;
  for (let k = 0; k < tr.nActive; k++) {
    const i = active[k];
    if (load[i] > 0 && factor[i] < m) m = factor[i];
  }
  return m;
}

/**
 * Stau-Faktor aus Last und Kapazität glätten (Ende des Schritts): Ziel = min(1, cap / Last), f += (Ziel − f) × min(1, dt / smooth).
 * Die Wirkung gilt also erst im nächsten Schritt (eine Runde Verzögerung).
 */
export function settleLoads(tr, dt) {
  const smooth = CITY.transport.smooth;
  const k = smooth > 0 ? Math.min(1, dt / smooth) : 1;
  const { load, factor, active, on } = tr;
  let w = 0;
  for (let m = 0; m < tr.nActive; m++) {
    const i = active[m];
    const L = load[i];
    const cap = tr.cap[i];
    const target = L > cap ? cap / L : 1;
    let f = factor[i] + (target - factor[i]) * k;
    // ohne Last und fast frei: ganz frei und aus der Liste (sonst bliebe der Wert in Float32 knapp unter 1 hängen)
    if (L === 0 && f > 1 - FREE_EPS) f = 1;
    factor[i] = f;
    if (L === 0 && f === 1) on[i] = 0;
    else active[w++] = i;
  }
  tr.nActive = w;
}

/**
 * Straßenzellen am Lager der Hauptstadt: alle Straßen, deren Zellrechteck das Rechteck der Hauptstadt, erweitert um
 * CITY.fobMargin + CITY.cell px, schneidet. Leer ohne Hauptstadt.
 */

/** Neuen Zustand anlegen: Typed Arrays je Zelle, einmal (Feld-Puffer und Last/Stau werden wiederverwendet). */
function newTransport(c) {
  const n = c.cols * c.rows;
  // Stau-Faktor je Zelle: liegt in der Stadt (gespeichert, createTeamCity/migrateCity); fehlt er (Teststädte), eigener Puffer
  const factor = c.congestion?.length === n ? c.congestion : new Float32Array(n).fill(1);
  const fields = {};
  for (const g of GROUPS) {
    fields[g] = {
      dist: new Int32Array(n).fill(-1),
      prev: new Int32Array(n).fill(-1),
      owner: new Int32Array(n).fill(-1),
      queue: new Int32Array(n),
      count: 0,
      end: -1,
    };
  }
  return {
    routes: new Map(),
    imports: new Map(), // Paket „Import“: Werk ↔ nächster Einfuhrpunkt
    stations: [], // angeschlossene Güterbahnhöfe (Anker)
    commute: new Map(),
    shop: new Map(),
    depot: new Map(), // seit v5.35: Kerosintank und Munitionslager ↔ Lager
    store: new Map(), // Lagerhalle ↔ Lager (Paket „Lagerhalle“)
    supply: new Map(), // Paket „Straßen“: Ausbildungsgebäude ↔ Lager (oder Lagerhalle)
    supplyHall: new Set(), // Ausbildungsgebäude, deren Weg zu einer Lagerhalle führt (Paket „Ausbildung an der Lagerhalle“)
    load: new Float32Array(n),
    factor,
    cap: new Float32Array(n),
    lanes: new Uint8Array(n),
    list: new Int32Array(0), // Straßenzellen mit Kapazität
    listBuf: new Int32Array(n), // Arbeitsliste für Straßenindizes beim Neuaufbau
    active: new Int32Array(n), // Straßenzellen mit Last oder Stau (die ersten nActive), nur sie rechnet der Schritt
    nActive: 0,
    on: new Uint8Array(n), // 1 = Zelle steht in active
    ready: false, // nach erstem Vollaufbau: Nicht-Straßen sind sauber, danach genügt Bereinigung entfernter Straßen
    fields,
  };
}

/**
 * Kleinster angrenzender Anker aus `ownerSet` neben Gebäude `a` (Paket „Direkte Lieferung“ / „Import“: Güterbahnhof neben Werk),
 * oder -1. Kleinster Anker gewinnt (fest, unabhängig von der Reihenfolge der Suche).
 */
function adjacentOwner(c, a, ownerSet) {
  const cols = c.cols;
  const rows = c.rows;
  const kind = c.kind;
  const mine = cellsOf(c, a);
  let best = -1;
  for (let k = 0; k < mine.length; k++) {
    const j = mine[k];
    const q = j % cols;
    const r = (j - q) / cols;
    let n;
    if (q > 0 && kind[(n = j - 1)]) {
      const o = anchorOf(c, n);
      if (o !== a && ownerSet.has(o) && (best < 0 || o < best)) best = o;
    }
    if (q < cols - 1 && kind[(n = j + 1)]) {
      const o = anchorOf(c, n);
      if (o !== a && ownerSet.has(o) && (best < 0 || o < best)) best = o;
    }
    if (r > 0 && kind[(n = j - cols)]) {
      const o = anchorOf(c, n);
      if (o !== a && ownerSet.has(o) && (best < 0 || o < best)) best = o;
    }
    if (r < rows - 1 && kind[(n = j + cols)]) {
      const o = anchorOf(c, n);
      if (o !== a && ownerSet.has(o) && (best < 0 || o < best)) best = o;
    }
  }
  return best;
}

/**
 * Hat ein Kerosintank oder Munitionslager mit Straßenweg zum Lager (depot: Weg je Anker) einen Platz im Umkreis CITY.air.supplyRadius
 * um den Bau a? Dann ist ein Stellplatz oder Heliport versorgt, auch ohne eigene Straße (wie die Jets dort tanken und laden).
 */
function fedNearby(c, a, depot) {
  const e = c.ents?.get(a);
  if (!e) return false;
  const R = CITY.air.supplyRadius * c.cell;
  for (const [i, path] of depot) {
    const s = c.ents.get(i);
    if (path && s?.alive && Math.hypot(s.x - e.x, s.y - e.y) <= R) return true;
  }
  return false;
}

/** Berechnet Wege, Pendler und Stau-Puffer neu (Aufruf aus transportOf). */
function build(game, c, tr, main) {
  const n = c.cols * c.rows;
  const capRoad = CITY.transport.cap;
  const capMap = CITY.transport.mapCap;
  const lanes = tr.lanes;
  const kind = c.kind;
  const mapRoads = c.mapRoads;
  const cap = tr.cap;
  const factor = tr.factor;
  const load = tr.load;
  const on = tr.on;
  const active = tr.active;
  const listBuf = tr.listBuf;
  const ROAD = KIND_ID.road;
  let count = 0;
  // Straßenmaske und geordnete Straßenliste in einem Durchlauf; ab dem zweiten Aufbau nur entfernte Straßen bereinigen
  if (!tr.ready) {
    if (mapRoads) {
      for (let i = 0; i < n; i++) {
        if (kind[i] === ROAD || mapRoads[i]) {
          lanes[i] = 1;
          listBuf[count++] = i;
        } else {
          lanes[i] = 0;
          if (cap[i] || on[i] || factor[i] !== 1 || load[i]) {
            cap[i] = 0;
            factor[i] = 1; // keine Straße (mehr): frei
            load[i] = 0;
            on[i] = 0;
          }
        }
      }
    } else {
      for (let i = 0; i < n; i++) {
        if (kind[i] === ROAD) {
          lanes[i] = 1;
          listBuf[count++] = i;
        } else {
          lanes[i] = 0;
          if (cap[i] || on[i] || factor[i] !== 1 || load[i]) {
            cap[i] = 0;
            factor[i] = 1; // keine Straße (mehr): frei
            load[i] = 0;
            on[i] = 0;
          }
        }
      }
    }
    tr.ready = true;
  } else {
    if (mapRoads) {
      for (let i = 0; i < n; i++) {
        if (kind[i] === ROAD || mapRoads[i]) {
          lanes[i] = 1;
          listBuf[count++] = i;
        } else lanes[i] = 0;
      }
    } else {
      for (let i = 0; i < n; i++) {
        if (kind[i] === ROAD) {
          lanes[i] = 1;
          listBuf[count++] = i;
        } else lanes[i] = 0;
      }
    }
    const prevList = tr.list;
    for (let k = 0; k < prevList.length; k++) {
      const i = prevList[k];
      if (!lanes[i]) {
        cap[i] = 0;
        factor[i] = 1; // keine Straße (mehr): frei
        load[i] = 0;
        on[i] = 0;
      }
    }
    for (let k = 0; k < tr.nActive; k++) {
      const i = active[k];
      if (!lanes[i]) {
        cap[i] = 0;
        factor[i] = 1;
        load[i] = 0;
        on[i] = 0;
      }
    }
  }
  // Mehrspurig (seit v5.38): parallele Straßen bilden ein Band, Kapazität × Spuren je Richtung (CITY.transport.maxLanes)
  laneGrid(c.cols, c.rows, lanes, CITY.transport.maxLanes, { lanesOnly: true, out: lanes });
  let nActive = 0;
  for (let k = 0; k < count; k++) {
    const i = listBuf[k];
    cap[i] = (kind[i] === ROAD ? capRoad : capMap) * (lanes[i] || 1);
    // Liste der Zellen mit Last oder Stau neu (auch nach dem Laden eines Spielstands: Stau-Faktor < 1)
    if (on[i] || factor[i] < 1) {
      on[i] = 1;
      active[nActive++] = i;
    }
  }
  tr.nActive = nActive;
  tr.list = listBuf.slice(0, count);

  // Quellen: fertige Gebäude (Anker), Wohnen nur bewohnt (Stufe ≥ 1, nicht geflohen)
  const res = [];
  const anchors = []; // fertige Gebäude (Anker)
  const stations = []; // Güterbahnhöfe mit Gleis zum Kartenrand (Paket „Import“)
  const imp = []; // Einfuhrpunkte: eigene Straßen am Kartenrand und Straßen an angeschlossenen Güterbahnhöfen
  let preAccess = null; // nur für Anker, deren Anschlüsse schon vor der Hauptschleife bestimmt wurden (Bahnhöfe, Außenlager)
  for (const i of c.list) {
    const id = kind[i];
    if (id === ROAD && atEdge(c, i)) imp.push({ cells: [i], owner: EDGE });
    if (isPart(c, i) || !c.level[i]) continue;
    if (id === STATION_ID && stationLinked(c, i)) {
      const cells = accessCells(c, i);
      stations.push(i);
      imp.push({ cells, owner: i });
      if (!preAccess) preAccess = new Map();
      preAccess.set(i, cells);
    }
    anchors.push(i);
    if (id === RES_ID && c.flee[i] === 0) res.push({ cells: accessCells(c, i), owner: i });
  }
  const resField = tr.fields.res;
  const impField = tr.fields.imp;
  const mainField = tr.fields.main;
  const hallField = tr.fields.hall;
  nearestField(c, res, cap, resField);
  nearestField(c, imp, cap, impField);
  nearestField(c, [{ cells: mainAccess(game, c), owner: MAIN }], cap, mainField);
  // Lagerhallen mit Straßenweg zum Lager (Paket „Ausbildung an der Lagerhalle“): Quelle für die Versorgung der Ausbildung
  const halls = [];
  const hallSources = [];
  let hallStart = null; // Startzelle je Außenlager aus der Erreichbarkeitsprüfung (erspart doppelte Suche)
  for (const a of anchors) {
    if (kind[a] === DEPOT_ID && a !== main) {
      const cells = accessCells(c, a);
      if (!preAccess) preAccess = new Map();
      preAccess.set(a, cells);
      const best = bestStart(mainField, cells);
      if (!hallStart) hallStart = new Map();
      hallStart.set(a, best);
      if (best >= 0) {
        halls.push(a);
        hallSources.push({ cells, owner: a });
      }
    }
  }
  nearestField(c, hallSources, cap, hallField);

  const stationSet = stations.length ? new Set(stations) : null;
  const hasHalls = halls.length > 0;
  const routes = new Map();
  const imports = new Map();
  const commute = new Map();
  const shop = new Map();
  const depot = new Map();
  const store = new Map();
  const supply = new Map();
  const supplyHall = new Set();
  for (const a of anchors) {
    const id = kind[a];
    const isOuter = id === DEPOT_ID && a !== main;
    if (!NEED_ACCESS[id] && !isOuter) continue;
    const starts = preAccess?.get(a) ?? accessCells(c, a);
    if (IS_PRODUCT[id]) {
      const ms = bestStart(mainField, starts);
      routes.set(a, ms < 0
        ? { to: null, path: null, dist: 0 }
        : { to: mainField.owner[ms] === MAIN ? 'main' : mainField.owner[ms], path: materializePath(mainField, ms), dist: mainField.dist[ms] + 1 });
      // Einfuhr (Paket „Import“): ein Güterbahnhof direkt daneben liefert ohne Straße (Weg der Länge 0), sonst der nächste
      // Einfuhrpunkt über die Straße; ohne Weg null (das Werk bekommt nichts)
      const adj = stationSet ? adjacentOwner(c, a, stationSet) : -1;
      if (adj >= 0) imports.set(a, { from: adj, path: NO_PATH, dist: 0 });
      else {
        const is = bestStart(impField, starts);
        imports.set(a, is < 0
          ? null
          : { from: impField.owner[is] === EDGE ? 'edge' : impField.owner[is], path: materializePath(impField, is), dist: impField.dist[is] + 1 });
      }
    }
    if (IS_WORKPLACE[id]) commute.set(a, pathOnly(resField, starts));
    if (IS_SHOP[id]) shop.set(a, pathOnly(mainField, starts));
    if (isOuter) {
      const hs = hallStart.get(a);
      store.set(a, hs >= 0 ? materializePath(mainField, hs) : null); // Außenlager: Zulauf vom Hauptlager (Pakete „Lagerhalle“, „Ein Lagertyp“)
    }
    if (IS_AIR_DEPOT[id]) depot.set(a, pathOnly(mainField, starts)); // Fliegerhorst (seit v5.35); nur über Straßen (Paket „Fliegerhorst-Anschluss“)
    if (IS_TRAINER[id]) {
      // Ausbildung (Paket „Straßen“): Weg zum Lager; seit Paket „Ausbildung an der Lagerhalle“ der kürzere zum Lager oder zu einer
      // angeschlossenen Lagerhalle (sie bringt das Material näher an die Front). Nur der gewählte Weg wird materialisiert.
      const ms = bestStart(mainField, starts);
      const hs = hasHalls ? bestStart(hallField, starts) : -1;
      const useHall = hs >= 0 && (ms < 0 || hallField.dist[hs] < mainField.dist[ms]);
      supply.set(a, useHall ? materializePath(hallField, hs) : ms >= 0 ? materializePath(mainField, ms) : null);
      if (useHall) supplyHall.add(a);
    }
  }
  // Stellplatz und Heliport ohne Straßenweg: versorgt über einen Kerosintank oder Munitionslager mit Straßenweg im Umkreis (Weg 0, keine Last)
  for (const a of anchors) if (IS_AIRFIELD_TRAINER[kind[a]] && supply.get(a) == null && fedNearby(c, a, depot)) supply.set(a, NO_PATH);
  tr.routes = routes;
  tr.imports = imports;
  tr.stations = stations;
  tr.commute = commute;
  tr.shop = shop;
  tr.depot = depot;
  tr.store = store;
  tr.supply = supply;
  tr.supplyHall = supplyHall;
}

/**
 * Transportzustand der Stadt eines Teams (lazy, je Stadt eine WeakMap). Neu berechnet nur, wenn sich die Transportversion c.trVer
 * (Straßen, fertige Anker, Grundstücke/Megawerke, Ruinen, Flucht und Rückkehr, Hauptlager), ein nicht als transportneutral
 * gebuchter c.ver-Sprung (konservativ), die Hauptstadt oder c.mapRoads ändern. c.trVer/c.trNoop liegen nicht im Spielstand; ein
 * geladener Spielstand beginnt ohne Eintrag und rechnet beim ersten Zugriff neu. Die Wege hängen nur vom Stand der Stadt ab:
 * ein geladener Spielstand ergibt dieselben Wege, und Aufrufe der Anzeige ändern nichts am Spiel.
 * Liefert { routes, imports, stations, commute, shop, load, factor, cap, list, active, nActive }:
 *   routes:  Map<Anker, { to: 'main' | null, path: Int32Array | null, dist }>  Lieferweg je Werk zum Lager der Hauptstadt
 *   imports: Map<Anker, { from: 'edge' | Anker des Güterbahnhofs, path, dist } | null>  Einfuhrweg je Werk zum nächsten Einfuhrpunkt
 *            (Paket „Import“; null = kein Einfuhrpunkt erreichbar)
 *   stations: Anker der Güterbahnhöfe mit Gleis zum Kartenrand
 *   commute: Map<Anker, Int32Array | null>  Pendlerweg je Arbeitsstätte (null = kein Wohnen erreichbar)
 *   shop:    Map<Anker, Int32Array | null>  Weg Gewerbe/Markt → Lager
 *   depot:   Map<Anker, Int32Array | null>  Weg Kerosintank/Munitionslager → Lager (seit v5.35)
 *   store:   Map<Anker, Int32Array | null>  Weg Lagerhalle → Lager (Paket „Lagerhalle“)
 *   supply:  Map<Anker, Int32Array | null>  Weg Ausbildungsgebäude → Lager oder Lagerhalle (supplyHall; Stellplatz über Rollfeld und Bahn)
 *   load, factor, cap: Float32Array je Stadtzelle (factor = c.congestion); list: Int32Array der Straßenzellen;
 *   active (die ersten nActive): Straßenzellen mit Last oder Stau
 * `dist` = Anzahl der Straßenzellen auf dem Weg (0, wenn es kein Ziel gibt).
 */
export function transportOf(game, c) {
  const main = depotCell(c); // Ziel der Waren: das Lager (Paket „Rathaus und Lager“)
  let st = STATE.get(c);
  if (!st) {
    st = { tr: newTransport(c), built: false, ver: 0, cver: 0, main: null, mapRoads: undefined };
    STATE.set(c, st);
  }
  const tv = c.trVer ?? 0;
  const cv = c.ver - (c.trNoop ?? 0); // unklassifizierte direkte c.ver-Sprünge bleiben konservativ ungültig
  const fresh = st.built && st.ver === tv && st.cver === cv && st.main === main && st.mapRoads === c.mapRoads;
  if (!fresh) {
    build(game, c, st.tr, main);
    st.built = true;
    st.ver = tv;
    st.cver = cv;
    st.main = main;
    st.mapRoads = c.mapRoads;
  }
  return st.tr;
}

/**
 * Anzeige eines Gebäudes (nur lesen): { to: 'Lager' | null, dist, eff, commuteEff, noHome, importFrom, importDist, importEff, linked }.
 * eff = Wirkung des Lieferwegs (0 ohne Weg), commuteEff = Wirkung des Pendlerwegs (0 ohne Wohnen; 1, wenn das Gebäude kein Arbeitsplatz ist),
 * noHome = Arbeitsstätte ohne erreichbare Wohnung. Einfuhr (Paket „Import“, nur Werke): importFrom 'Kartenrand' | 'Güterbahnhof' |
 * null (kein Einfuhrpunkt erreichbar; undefined bei Gebäuden ohne Einfuhr), importDist Straßenzellen, importEff Stau-Faktor des Wegs.
 * linked: Güterbahnhof mit Gleis zum Kartenrand (true/false; undefined bei anderen Gebäuden).
 */
export function transportInfo(game, c, anker) {
  const tr = transportOf(game, c);
  const r = tr.routes.get(anker);
  let to = null;
  let dist = 0;
  let eff = 0;
  if (r && r.to !== null) {
    to = 'Lager';
    dist = r.dist;
    eff = pathEff(tr, r.path);
  }
  let commuteEff = 1;
  let noHome = false;
  if (tr.commute.has(anker)) {
    const p = tr.commute.get(anker);
    noHome = p === null;
    commuteEff = pathEff(tr, p);
  }
  const out = { to, dist, eff, commuteEff, noHome };
  if (tr.imports.has(anker)) {
    const im = tr.imports.get(anker);
    out.importFrom = im ? (im.from === 'edge' ? 'Kartenrand' : 'Güterbahnhof') : null;
    out.importDist = im ? im.dist : 0;
    out.importEff = im ? pathEff(tr, im.path) : 0;
  }
  if (KINDS[c.kind[anker] - 1] === 'station') out.linked = tr.stations.includes(anker);
  return out;
}


/**
 * Versorgung eines Ausbildungsgebäudes der Stadt (Paket „Straßen“, Teil 2; nur lesen): { path, dist, v, eff, rate, hall }. dist = Straßenzellen
 * des Wegs zum Lager bzw. zur Lagerhalle (hall), v = Versorgungsgrad nach der Weglänge (CITY.supply), eff = Stau-Faktor des Wegs, rate = v × eff = Tempo der
 * Ausbildung. Ohne Weg (oder ohne fertiges Gebäude) rate 0.
 */
export function supplyOf(game, c, a) {
  const tr = transportOf(game, c);
  const path = tr.supply.get(a) ?? null;
  if (!path) return { path: null, dist: 0, v: 0, eff: 0, rate: 0, hall: false };
  const S = CITY.supply;
  const dist = path.length;
  const v = Math.max(S.min, 1 - S.perCell * Math.max(0, dist - S.free));
  const eff = pathEff(tr, path);
  return { path, dist, v, eff, rate: v * eff, hall: tr.supplyHall.has(a) };
}

/** Tempo der Ausbildung im Gebäude e (Ziel-Entity der Stadt; andere Gebäude: 1). */
export function trainRate(game, e) {
  if (e.type !== 'city') return 1;
  const c = game.city?.[e.team];
  return c ? supplyOf(game, c, e.cityCell).rate : 1;
}
