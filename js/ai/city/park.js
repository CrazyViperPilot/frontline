// Industriepark der Stadt-KI (Paket „Industriepark“): Grundriss PARK (vier Drehungen), Platzsuche am Güterbahnhof (parkSite) und
// Werksplätze am Bahnhof (parkSlots, parkSpot). Die Entscheidung, wann gebaut wird, liegt in station.js.
// Exporte: parkSite, parkSlots, parkSpot. Kein DOM, deterministisch.
import { CITY } from '../../data/city.js';
import { KINDS, KIND_ID, WORKS } from '../../data/citykinds.js';
import { isPart, cellFree, roadAt, buildAllowed, buildWhy, canZone, nbrsOf, atEdge, stationLinked, bigFits, bigCells } from '../../game/city/cells.js';
import { gridBfs } from '../../game/city/gridbfs.js';
import { ready } from '../cooldown.js';
import { inDanger, touchesRoad } from './common.js';

// Grundriss des Industrieparks: CITY.parkPlan (js/data/city.js, Zeichen dort erklärt), gedreht in vier Richtungen.
const PARK = CITY.parkPlan;
const STATION_HALF = (CITY.size.station - 1) / 2; // Zellen von der Mitte des Güterbahnhofs bis zu seinem Rand

/** Zellen des Grundrisses je Drehung (0–3): { w, h, road: [[x, y]], work: [[x, y]], station: [x, y] (Mitte), rail: [x, y] }. */
const PARK_TURNS = (() => {
  const W = PARK[0].length;
  const H = PARK.length;
  const turn = [(x, y) => [x, y], (x, y) => [H - 1 - y, x], (x, y) => [W - 1 - x, H - 1 - y], (x, y) => [y, W - 1 - x]];
  return turn.map((f, t) => {
    const out = { w: t % 2 ? H : W, h: t % 2 ? W : H, road: [], work: [], station: null, rail: null };
    const st = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const ch = PARK[y][x];
        if (ch === 'r') out.road.push(f(x, y));
        else if (ch === 'W') out.work.push(f(x, y));
        else if (ch === 'g') out.rail = f(x, y);
        else if (ch === 'S') st.push([x, y]);
      }
    }
    // Mitte des Bahnhofs: Mittelwert seiner Zellen im Grundriss
    out.station = f(st.reduce((a, p) => a + p[0], 0) / st.length, st.reduce((a, p) => a + p[1], 0) / st.length);
    return out;
  });
})();

/**
 * Platz für den Industriepark (Paket „Industriepark“): Grundriss PARK in einer der vier Drehungen auf freien, ausweisbaren Zellen
 * (Straßen und Gleis nach der Straßenregel, Bahnhof und Werke nach der Gebäuderegel; fehlender Straßenanschluss zählt nicht, die Zufahrt
 * kommt mit), dazu eine bezahlte Zufahrt vom Straßennetz des Lagers (`reach`) zu einer Parkstraße (höchstens parkLink Zellen) und ein
 * Gleis von der Gleiszelle bis zum Kartenrand (höchstens railMax Zellen), beides nicht über den Park. Bewertet wird Gleislänge +
 * parkLinkCost × Zufahrt + stationNear × Abstand zum nächsten Werk; feste Reihenfolge bei Gleichstand. Liefert { center, roads, link,
 * rail, works } (Zellindizes; link vom Netz zum Park, rail vom Park zum Rand, works = Zellen der Werksplätze) oder null.
 */
export function parkSite(game, c, reach) {
  const A = CITY.ai;
  const n = c.cols * c.rows;
  const cols = c.cols;
  // Alle Prüfungen sind reine Lesezugriffe und ändern sich während der Suche nicht: je Zelle einmal rechnen (Zwischenspeicher je Aufruf,
  // Uint8Array 0 = offen, 1 = ja, 2 = nein). Vorher prüfte die Suche dieselben Zellen für jede Lage des Grundrisses erneut
  // (30 000 bis 70 000 Prüfungen je Aufruf, bis 40 ms; Paket CITYPERF).
  const memo = (f) => {
    const m = new Uint8Array(n);
    return (j) => {
      const v = m[j];
      if (v) return v === 1;
      const r = f(j);
      m[j] = r ? 1 : 2;
      return r;
    };
  };
  const danger = (j) => inDanger(c, j % cols, Math.floor(j / cols), game.time);
  // billigste Prüfungen zuerst (Belegung, Feld je Zelle), Kachelsuche (cellFree) und Gefahr zuletzt; das Ergebnis ist von der Reihenfolge unabhängig
  const open = memo((j) => !c.kind[j] && !c.mapRoads?.[j] && cellFree(game, c, j % cols, Math.floor(j / cols)) && !danger(j));
  const roadOk = memo((j) => canZone(game, c, j) && buildWhy(game, c, j, 'road') === null && open(j));
  const railOk = memo((j) => canZone(game, c, j) && buildWhy(game, c, j, 'rail') === null && open(j));
  const houseMemo = {};
  const houseOk = (j, kind) => (houseMemo[kind] ??= memo((x) => {
    if (!canZone(game, c, x) || !open(x)) return false;
    const why = buildWhy(game, c, x, kind);
    return why === null || why === 'road';
  }))(j);
  // BFS-Felder: Zufahrt vom Netz des Lagers (über freie Straßenzellen) und Gleis vom Kartenrand (über freie Gleiszellen)
  const linkStart = [];
  const atNet = new Uint8Array(n); // 1 = neben einer Straße des Netzes zum Lager
  for (let x = 0; x < n; x++) {
    if (!reach[x] || !roadAt(c, x)) continue;
    for (const j of nbrsOf(c, x)) atNet[j] = 1;
  }
  for (let j = 0; j < n; j++) if (atNet[j] && roadOk(j)) linkStart.push(j);
  if (!linkStart.length) return null;
  const link = gridBfs(c, linkStart, roadOk, A.parkLink); // dist 0 = Zelle direkt am Netz (wird selbst Straße)
  const edge = [];
  for (let j = 0; j < n; j++) if (atEdge(c, j) && railOk(j)) edge.push(j);
  const rail = gridBfs(c, edge, railOk, A.railMax);
  const works = [];
  for (const i of c.list) if (!isPart(c, i) && c.level[i] && WORKS.includes(KINDS[c.kind[i] - 1])) works.push(i);
  // Suchfenster: Zellen höchstens parkLink + Parkgröße um die Zufahrt
  let q0 = cols;
  let q1 = -1;
  let r0 = c.rows;
  let r1 = -1;
  for (let j = 0; j < n; j++) {
    if (link.dist[j] < 0) continue;
    const q = j % cols;
    const r = (j - q) / cols;
    if (q < q0) q0 = q;
    if (q > q1) q1 = q;
    if (r < r0) r0 = r;
    if (r > r1) r1 = r;
  }
  let best = null;
  for (let t = 0; t < PARK_TURNS.length; t++) {
    const P = PARK_TURNS[t];
    const sx = P.station[0];
    const sy = P.station[1];
    const railOff = P.rail[1] * cols + P.rail[0];
    const oxMin = Math.max(0, q0 - P.w);
    const oxMax = Math.min(cols - P.w, q1);
    const oyMin = Math.max(0, r0 - P.h);
    const oyMax = Math.min(c.rows - P.h, r1);
    for (let oy = oyMin; oy <= oyMax; oy++) {
      const rowBase = oy * cols;
      for (let ox = oxMin; ox <= oxMax; ox++) {
        const base = rowBase + ox;
        const g = base + railOff;
        if (rail.dist[g] < 0) continue;
        // Zufahrt: die Parkstraße mit der kürzesten Zufahrt (direkte Indexrechnung statt Closure/Array je Prüfung)
        let lk = Infinity;
        let lj = -1;
        let ok = true;
        for (const p of P.road) {
          const j = base + p[1] * cols + p[0];
          if (!roadOk(j)) {
            ok = false;
            break;
          }
          if (link.dist[j] >= 0 && link.dist[j] < lk) {
            lk = link.dist[j];
            lj = j;
          }
        }
        if (!ok || lj < 0) continue;
        for (let y = sy - STATION_HALF; y <= sy + STATION_HALF && ok; y++) for (let x = sx - STATION_HALF; x <= sx + STATION_HALF && ok; x++) ok = houseOk(base + y * cols + x, 'station');
        for (const p of P.work) if (ok) ok = houseOk(base + p[1] * cols + p[0], 'bm');
        if (!ok) continue;
        let wd = 0;
        if (works.length) {
          wd = Infinity;
          const cx = ox + sx;
          const cy = oy + sy;
          for (const w of works) wd = Math.min(wd, Math.max(Math.abs((w % cols) - cx), Math.abs(Math.floor(w / cols) - cy)));
        }
        const score = rail.dist[g] + A.parkLinkCost * lk + A.stationNear * wd;
        if (best && score >= best.score) continue;
        best = { score, t, ox, oy, lj, g };
      }
    }
  }
  if (!best) return null;
  const P = PARK_TURNS[best.t];
  const base = best.oy * cols + best.ox;
  const foot = new Set();
  const roads = P.road.map((p) => base + p[1] * cols + p[0]);
  const workCells = P.work.map((p) => base + p[1] * cols + p[0]);
  const sx = P.station[0];
  const sy = P.station[1];
  for (let y = sy - 1; y <= sy + 1; y++) for (let x = sx - 1; x <= sx + 1; x++) foot.add(base + y * cols + x);
  for (const j of roads) foot.add(j);
  for (const j of workCells) foot.add(j);
  // Zufahrt: vom Netz (dist 0) bis zur Parkstraße, ohne die Parkstraße selbst; Gleis: von der Gleiszelle bis zum Rand
  const linkPath = [];
  for (let i = link.prev[best.lj]; i >= 0 && !roads.includes(i); i = link.dist[i] > 0 ? link.prev[i] : -1) linkPath.push(i);
  linkPath.reverse();
  const railPath = [];
  for (let i = best.g; i >= 0; i = rail.dist[i] > 0 ? rail.prev[i] : -1) railPath.push(i);
  if (linkPath.some((j) => foot.has(j)) || railPath.some((j) => foot.has(j) || linkPath.includes(j))) return null;
  // Parkstraßen ab der Zufahrt der Reihe nach (bei Anschlusspflicht wächst die Straße so am Netz entlang)
  const order = [best.lj];
  const seen = new Set(order);
  for (let h = 0; h < order.length; h++) for (const j of nbrsOf(c, order[h])) if (roads.includes(j) && !seen.has(j)) seen.add(j), order.push(j);
  return { center: base + sy * cols + sx, roads: order, link: linkPath, rail: railPath, works: workCells };
}

/**
 * Werksplätze am Güterbahnhof (Paket „Industriepark“): Anker (links oben) der freien 2 × 2-Quadrate, die an das 3 × 3-Quadrat um
 * `center` grenzen (4er-Nachbarschaft, dann Direktlieferung ohne Straße) und mit einer Zelle an einer Straße zum Lager liegen (das
 * Produkt fährt über die Straße; `reach` = mainRoadReach). `free(j)`: Zelle frei; ausweisbar für `kind` prüft buildAllowed. Plätze,
 * an denen ein Bau zuletzt abgelehnt wurde (mem.parkWait), zählen CITY.ai.stationRetry s nicht. Feste Reihenfolge (nach Anker).
 */
export function parkSlots(game, c, center, reach, kind, free, mem = null) {
  const sc = center % c.cols;
  const sr = (center - sc) / c.cols;
  const anchors = [];
  for (let q = sc - 2; q <= sc + 1; q++) anchors.push([q, sr - 3], [q, sr + 2]); // oben, unten
  for (let r = sr - 2; r <= sr + 1; r++) anchors.push([sc - 3, r], [sc + 2, r]); // links, rechts
  const out = [];
  for (const [q, r] of anchors) {
    if (q < 0 || r < 0 || q + 1 >= c.cols || r + 1 >= c.rows) continue;
    const a = r * c.cols + q;
    if (mem && !ready(mem.parkWait, a, game.time)) continue;
    if (!bigFits(game, c, a, 2, free, (j) => buildAllowed(game, c, j, kind))) continue;
    if (!bigCells(c, a, 2).some((j) => touchesRoad(c, j, reach))) continue;
    out.push(a);
  }
  return out.sort((p, o) => p - o);
}

/**
 * Freier Werksplatz an einem Güterbahnhof der Stadt, dessen Gleis bis zum Kartenrand reicht (auch im Bau), für ein Werk der Art `kind`
 * (Paket „Industriepark“): Anker des 2 × 2-Quadrats oder −1. Bahnhöfe der Reihe nach (nach Anker).
 */
export function parkSpot(game, c, reach, kind, free, mem) {
  for (const st of c.list) {
    if (c.kind[st] !== KIND_ID.station || isPart(c, st) || !stationLinked(c, st)) continue;
    const slots = parkSlots(game, c, st, reach, kind, free, mem);
    if (slots.length) return slots[0];
  }
  return -1;
}
