// Fliegerhorst der Stadt-KI (seit v5.35, Paket „Fliegerhorst-Anschluss“): Bahn, Stellplätze, Tower, Kerosintank, Munitionslager
// (aiAirport), Heliport-Versorgungslager (aiHeliDepots) und die Gebietsprüfung der ersten Stellplätze (standsAllowed).
// Exporte: aiAirport, aiHeliDepots. Kein DOM, deterministisch.
import { CITY } from '../../data/city.js';
import { KINDS, KIND_ID, WORKS } from '../../data/citykinds.js';
import { isPart, cellAt, cellFree, buildAllowed, buildWhy, canZone, nbrsOf, roadsAround, roadAt } from '../../game/city/cells.js';
import { connectCells, connectPath, mainRoadReach, mainZone } from '../../game/city/roadnet.js';
import { gridBfs } from '../../game/city/gridbfs.js';
import { block, ready } from '../cooldown.js';
import { inDanger, touchesRoad } from './common.js';
import { keepsOutlets, keepsPassage } from './roads.js';

/** Weltmitte eines Gebäudes der Kantenlänge `size` mit Ankerzelle `i`. */
function cellCenter(c, i, size = 1) {
  const q = i % c.cols;
  const r = (i - q) / c.cols;
  return { x: c.x0 + (q + size * 0.5) * c.cell, y: c.y0 + (r + size * 0.5) * c.cell };
}

/**
 * Dürfen an dieser Stelle Stellplätze stehen (Gebiet, Erkundung, Feind, Konfliktzone, Regel wie für den Stellplatz selbst, also mit dem
 * erlaubten Überstand eines Großbaus)? Rechteck (q, r, w × h) = die Zellen der ersten beiden Stellplätze neben der Bahn.
 */
function standsAllowed(game, c, q, r, w, h) {
  for (let y = r; y < r + h; y++) {
    for (let x = q; x < q + w; x++) {
      const j = y * c.cols + x;
      if (!canZone(game, c, j) || buildWhy(game, c, j, 'stand') !== null) return false;
    }
  }
  return true;
}

/**
 * Fliegerhorst der KI (seit v5.35, ersetzt den Flughafen): ab CITY.ai.airportFrom Arbeitsstätten eine Bahn 2 × 10 nahe der Hauptstadt
 * (bis airportReach Zellen; waagrecht oder senkrecht, mit freiem Rand), daneben zwei Stellplätze und ein Tower (frei stehend). Kerosintank
 * und Munitionslager kommen daneben mit Straße zum Lager (Paket „Fliegerhorst-Anschluss“: die Bahn braucht keine Straße, Tank und Lager
 * schon). Danach je Takt ein weiterer Stellplatz an der Bahn, bis sie `want` hat.
 */
export function aiAirport(game, c, main, reserve, want = 2, difficulty = 'normal', mem = null) {
  const A = CITY.ai;
  if (mem) mem.airportSave = false;
  if (!main) return false;
  const RW = CITY.air.runwayWidth; // Breite der Bahn (Zellen)
  const B = CITY.size.stand; // Kantenlänge der Bauten neben der Bahn (Stellplatz, Tower, Kerosintank, Munitionslager)
  // Anker der Bauten B × B, die an eine Bahnzelle (q, r) grenzen: oben, unten, links, rechts, dazu versetzt oben und unten
  const beside = (q, r) => [[q, r - B], [q, r + 1], [q - B, r], [q + 1, r], [q - 1, r - B], [q - 1, r + 1]];
  const square = (x, y) => Array.from({ length: B * B }, (_, k) => [x + (k % B), y + Math.floor(k / B)]);
  const money = game.teams[c.team].res.money;
  let work = 0;
  const stands = [];
  for (const i of c.list) {
    if (isPart(c, i)) continue;
    const k = KINDS[c.kind[i] - 1];
    if (k === 'stand') stands.push(i); // auch noch nicht fertige (sonst baut sie doppelt)
    if (c.level[i] && (k === 'com' || k === 'market' || WORKS.includes(k))) work++;
  }
  const hasRunway = c.list.some((i) => c.kind[i] === KIND_ID.runway);
  // Fläche prüfen wie für die Bahn (ohne Anschlusspflicht je Zelle; Stellplätze, Tower und Lager prüft der Baubefehl als Ganzes)
  const free = (j) => !c.kind[j] && !c.mapRoads?.[j] && buildAllowed(game, c, j, 'runway') && cellFree(game, c, j % c.cols, Math.floor(j / c.cols)) && !inDanger(c, j % c.cols, Math.floor(j / c.cols), game.time);
  const put = (kind, q, r) => game.issue(c.team, { type: 'city', kind, c0: q, r0: r, c1: q, r1: r }).ok;
  // Kerosintank oder Munitionslager 2 × 2 neben einer Bahnzelle: zuerst die Straße zum Lager (connectCells), dann der Bau, der den
  // Anschluss verlangt. true, wenn gebaut.
  const putDepot = (kind) => {
    const cols = c.cols;
    const rows = c.rows;
    const seen = new Set(); // Anker je Aufruf nur einmal prüfen (Reihenfolge der ersten Fundstelle bleibt)
    let net = null; // gemeinsame netDist-Vorbereitung: Abstand des Straßennetzes zu jeder baubaren Zelle, einmal je Aufruf
    const netPrep = () => {
      if (net) return net;
      const reach = mainRoadReach(game, c);
      const zone = mainZone(game, c);
      const n = cols * rows;
      const roadOk = (j) => !c.kind[j] && buildAllowed(game, c, j, 'road') && cellFree(game, c, j % cols, Math.floor(j / cols));
      const starts = [];
      for (let i = 0; i < n; i++) {
        if (zone[i] && roadOk(i)) {
          starts.push(i);
          continue;
        }
        if (!reach[i]) continue;
        for (const j of nbrsOf(c, i)) if (roadOk(j)) starts.push(j);
      }
      const dist = gridBfs(c, starts, roadOk, CITY.transport.connectMax, { base: 1 }).dist;
      const main = game.mainFob(c.team);
      const maxBm = !main ? 0 : CITY.costBm.road > 0 ? Math.floor(main.store.bm / CITY.costBm.road) : CITY.transport.connectMax;
      const maxMoney = CITY.cost.road > 0 ? Math.floor(game.teams[c.team].res.money / CITY.cost.road) : CITY.transport.connectMax;
      net = { reach, dist, maxRoad: Math.min(CITY.transport.connectMax, maxBm, maxMoney) };
      return net;
    };
    for (const i of c.list) {
      if (c.kind[i] !== KIND_ID.runway) continue;
      const q = i % cols;
      const r = (i - q) / cols;
      for (const [x, y] of beside(q, r)) {
        const key = `${x},${y}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const cells = square(x, y);
        if (cells.some(([u, v]) => u < 0 || v < 0 || u >= cols || v >= rows || !free(v * cols + u) || !buildAllowed(game, c, v * cols + u, kind))) continue;
        const cellIds = cells.map(([u, v]) => v * cols + u);
        const have = roadsAround(c, cellIds, []);
        const p = netPrep();
        if (!have.length) {
          // Der Weg beginnt an freien Nachbarn der Ankerzellen. netDist ist höchstens so lang wie der echte Weg (Ankerzellen
          // sind dort noch mit enthalten); ist selbst das zu weit, scheitert connectCells ohne Zustandsänderung.
          let minD = Infinity;
          for (const a of cellIds) {
            const aq = a % cols;
            const ar = (a - aq) / cols;
            if (aq > 0 && !(aq - 1 >= x && aq - 1 < x + B && ar >= y && ar < y + B)) {
              const nb = a - 1;
              if (p.dist[nb] >= 0 && p.dist[nb] < minD) minD = p.dist[nb];
            }
            if (aq < cols - 1 && !(aq + 1 >= x && aq + 1 < x + B && ar >= y && ar < y + B)) {
              const nb = a + 1;
              if (p.dist[nb] >= 0 && p.dist[nb] < minD) minD = p.dist[nb];
            }
            if (ar > 0 && !(aq >= x && aq < x + B && ar - 1 >= y && ar - 1 < y + B)) {
              const nb = a - cols;
              if (p.dist[nb] >= 0 && p.dist[nb] < minD) minD = p.dist[nb];
            }
            if (ar < rows - 1 && !(aq >= x && aq < x + B && ar + 1 >= y && ar + 1 < y + B)) {
              const nb = a + cols;
              if (p.dist[nb] >= 0 && p.dist[nb] < minD) minD = p.dist[nb];
            }
          }
          if (minD > p.maxRoad) continue;
        }
        const built = connectCells(game, c, cellIds, true, null, have);
        if (built < 0) continue;
        if (put(kind, x, y)) return true;
        if (built > 0) {
          // Straßen gebaut, Lager aber abgelehnt: Zustand hat sich geändert, Anker und Netz neu bewerten
          net = null;
          seen.clear();
        }
      }
    }
    return false;
  };
  const runwayCells = hasRunway ? c.list.filter((i) => c.kind[i] === KIND_ID.runway).length : 0;
  // Notausgang: steht eine Bahn, an der nie ein Stellplatz entstehen kann (außerhalb des Gebiets, Straße nicht anschließbar), baut die KI
  // einen zweiten Fliegerhorst an anderer Stelle (höchstens CITY.ai.airportMax Bahnen), statt ewig zu warten
  const retry = () => !stands.length && runwayCells < A.airportMax * RW * A.runwayLen;
  if (hasRunway) {
    if (mem) mem.airportSaveSince = null;
    // Stellplätze ausbauen (seit v5.39 nur per Befehl): den ersten fertigen unter Stufe 3, wenn genug übrig bleibt (nicht während jetSave)
    const up = !mem?.jetSave && stands.length >= Math.ceil(want / CITY.air.standJets) ? stands.find((i) => c.level[i] && c.level[i] < CITY.maxLevel) : null; // erst genug Stellplätze
    const cost = up != null ? CITY.air.upgrade[c.level[up] + 1] : null;
    if (cost && money >= cost.money + Math.max(reserve, CITY.air.upgradeAiReserve) && main.store.bm >= cost.bm + A.upgradeBuffer.bm && c.metal >= (cost.steel ?? 0) + A.upgradeBuffer.steel) {
      const e = c.ents.get(up);
      if (e && game.issue(c.team, { type: 'cityUpgrade', buildingId: e.id }).ok) return true;
    }
    // Kerosintank und Munitionslager fehlen am Fliegerhorst (nie gebaut, zerstört oder zu weit weg): neben die Bahn, mit Straße zum Lager
    const supR = CITY.air.supplyRadius * c.cell;
    const refs = stands.length ? stands : c.list.filter((i) => c.kind[i] === KIND_ID.runway).slice(0, 1);
    for (const kind of ['ktank', 'mdepot']) {
      const depots = c.list.filter((i) => !isPart(c, i) && c.kind[i] === KIND_ID[kind]).map((i) => cellCenter(c, i, CITY.size[kind]));
      const covered = refs.every((s) => {
        const ps = cellCenter(c, s, stands.length ? B : 1);
        return depots.some((d) => Math.hypot(d.x - ps.x, d.y - ps.y) <= supR);
      });
      if (covered) continue;
      if (money >= CITY.cost[kind] + reserve && main.store.bm >= (CITY.costBm[kind] ?? 0) + A.standBuffer && putDepot(kind)) return true;
    }
    // weitere Stellplätze an der Bahn (beide Längsseiten); so viele, dass jeder Jet einen Platz hat (CITY.air.standJets je Stellplatz)
    // + ein ganzer Stellplatz für die U-2 zur Aufklärung, wenn sie fliegen darf (seit v5.83: sie belegt beide Plätze)
    // + 1 Zusatz-Stellplatz auf Schwer im Spätspiel für eine C-130 (Paket „KI-Truppentransport“)
    const c130From = CITY.ai.c130From?.[difficulty];
    const wantStands =
      Math.ceil(want / CITY.air.standJets) +
      (CITY.ai.reconFrom[difficulty] != null ? CITY.ai.reconMax : 0) +
      (c130From != null && game.time >= c130From ? CITY.ai.c130Max : 0);
    if (mem?.jetSave || stands.length >= wantStands || money < CITY.cost.stand + reserve || main.store.bm < CITY.costBm.stand + A.standBuffer) return false;
    const rw = c.list.filter((i) => c.kind[i] === KIND_ID.runway);
    for (const i of rw) {
      const q = i % c.cols;
      const r = (i - q) / c.cols;
      for (const [x, y] of beside(q, r)) {
        const cells = square(x, y);
        if (cells.some(([u, v]) => u < 0 || v < 0 || u >= c.cols || v >= c.rows || !free(v * c.cols + u))) continue;
        if (put('stand', x, y)) return true; // 2 × 2: Anker links oben der Mitte
      }
    }
    if (!retry()) return false;
  }
  if (work < A.airportFrom || stands.length || main.store.bm < A.airportBm) {
    if (mem) mem.airportSaveSince = null;
    return false;
  }
  const wait = mem?.wait ?? {};
  if (money < A.airportMoney + reserve) {
    // Sparen (Paket „KI-Fliegerhorst“, begrenzt seit Paket „KI-Sparlogik“): Armee und nicht-kritischer Stadtausbau pausieren höchstens
    // airportSaveMax s je Versuch; danach Pause (airportWait), damit Geldmangel die Armee nicht dauerhaft lähmt
    if (mem && A.airportSave[difficulty] && ready(wait, 'airport', game.time)) {
      if (mem.airportSaveSince === null) mem.airportSaveSince = game.time;
      if (game.time - mem.airportSaveSince >= A.airportSaveMax) {
        mem.airportSaveSince = null;
        block(wait, 'airport', A.airportWait, game.time);
      } else {
        mem.airportSave = true;
      }
    } else if (mem) {
      mem.airportSaveSince = null;
    }
    return false;
  }
  if (mem) mem.airportSaveSince = null;
  const [fc, fr] = cellAt(c, main.x, main.y);
  const fits = (q, r, w, h) => {
    for (let y = r - 1; y <= r + h; y++) for (let x = q - 1; x <= q + w; x++) if (x < 0 || y < 0 || x >= c.cols || y >= c.rows || !free(y * c.cols + x)) return false;
    return true;
  };
  const candidates = (R) => {
    const out = [];
    for (let r = Math.max(1, fr - R); r <= Math.min(c.rows - 2, fr + R); r++) {
      for (let q = Math.max(1, fc - R); q <= Math.min(c.cols - 2, fc + R); q++) out.push({ q, r, d: Math.hypot(q - fc, r - fr) });
    }
    out.sort((p, o) => p.d - o.d || p.r - o.r || p.q - o.q);
    return out;
  };
  const tryPlace = (cand, L) => {
    const row = A.airportRow.length * B;
    if (L < row) return false;
    for (const { q, r } of cand) {
      for (const vertical of [false, true]) {
        // Bahn L × RW (bzw. RW × L) mit einer Reihe B × B-Bauten daneben: Fläche L × (RW + B)
        if (!fits(q, r, vertical ? RW + B : L, vertical ? L : RW + B)) continue;
        // Die Reihe liegt unter bzw. rechts der Bahn oder (flip) darüber bzw. links davon: je nach Ecke der Hauptstadt liegt nur eine
        // Seite im eigenen Gebiet (vorher nur unten/rechts: die KI oben rechts fand nie einen Platz)
        for (const flip of [false, true]) {
          const rq = vertical && flip ? q + B : q; // Anker der Bahn
          const rr = !vertical && flip ? r + B : r;
          // Die Reihe (Stellplatz, Stellplatz, Tower) darf entlang der Bahn verschoben liegen (Paket „KI-Fliegerhorst“): so trifft sie öfter
          // das eigene Gebiet, wenn die Bahn halb hinausragt; die nächste Lage zum Anfang der Bahn zuerst
          let sq = -1;
          let sr = -1;
          for (let o = 0; o <= L - row && sq < 0; o++) {
            const aq = vertical ? (flip ? q : q + RW) : q + o; // Anker der Reihe
            const ar = vertical ? r + o : flip ? r : r + RW;
            // Die ersten beiden Stellplätze müssen im eigenen Gebiet erlaubt sein (die Bahn selbst darf hinaus; sonst entstand eine Bahn
            // außerhalb, an der nie ein Stellplatz gebaut werden konnte)
            if (standsAllowed(game, c, aq, ar, vertical ? B : 2 * B, vertical ? 2 * B : B)) [sq, sr] = [aq, ar];
          }
          if (sq < 0) continue;
          // Bahn bauen; scheitert der Befehl hier, die nächste Stelle versuchen (vorher Abbruch: die KI blieb an derselben Stelle hängen)
          const rwCmd = vertical ? { type: 'city', kind: 'runway', c0: rq, r0: rr, c1: rq + RW - 1, r1: rr + L - 1 } : { type: 'city', kind: 'runway', c0: rq, r0: rr, c1: rq + L - 1, r1: rr + RW - 1 };
          if (!game.issue(c.team, rwCmd).ok) continue;
          // Stellplätze und Tower neben der Bahn (sie brauchen keine Straße), dann Kerosintank und Munitionslager mit Straße zum Lager
          A.airportRow.forEach((kind, k) => (vertical ? put(kind, sq, sr + k * B) : put(kind, sq + k * B, sr)));
          putDepot('ktank');
          putDepot('mdepot');
          return true;
        }
      }
    }
    return false;
  };
  const cand = candidates(A.airportReach);
  if (tryPlace(cand, A.runwayLen)) return true;
  // Ausweichbahn (Paket „KI-Luftschläge und Kerosin“): bei engem Gelände hinter der Hauptstadt reicht die Mindestlänge (runwayMin)
  // und bei Bedarf der erweiterte Suchradius (airportReachMax)
  const minL = CITY.air.runwayMin;
  if (minL < A.runwayLen && tryPlace(cand, minL)) return true;
  const wide = (A.airportReachMax ?? A.airportReach) > A.airportReach ? candidates(A.airportReachMax) : cand;
  if (wide !== cand && tryPlace(wide, minL)) return true;
  wait.airport = game.time + A.airportWait; // kein Platz: eine Weile nicht sparen
  // Kein Platz: oft liegt das freie Land hinter der Hauptstadt noch unerkundet. Der Späher deckt die nächste bebaubare solche Zelle auf (combat.js scout)
  const dark = wide.find(({ q, r }) => buildWhy(game, c, r * c.cols + q, 'runway') === 'unexplored' && cellFree(game, c, q, r))
    ?? wide.find(({ q, r }) => buildWhy(game, c, r * c.cols + q, 'runway') === 'unexplored');
  if (mem && dark) mem.exploreAt = { x: c.x0 + (dark.q + 0.5) * c.cell, y: c.y0 + (dark.r + 0.5) * c.cell };
  return false;
}

/**
 * Kerosintank und Munitionslager für Heliports (Paket „KI-Heliports und Kampfhubschrauber“): stehen Heliports ohne ktank oder mdepot
 * im Umkreis CITY.air.supplyRadius, baut die Stadt-KI den fehlenden 2 × 2-Bau mit Straßenanschluss zum Lager so, dass möglichst viele
 * unversorgte Heliports zugleich abgedeckt werden. true, wenn gebaut.
 */
export function aiHeliDepots(game, c, main, reserve, mem = null) {
  if (!main) return false;
  const A = CITY.ai;
  const pads = c.list.filter((i) => !isPart(c, i) && c.kind[i] === KIND_ID.heliport);
  if (!pads.length) return false;
  const money = game.teams[c.team].res.money;
  const R = CITY.air.supplyRadius * c.cell;
  const wait = mem?.wait ?? {};
  const keep = mem?.parkKeep ?? {};
  const reach = mainRoadReach(game, c);
  let netDist = null; // einmalige Breitensuche vom Straßennetz aus (vermeidet bis zu 24 einzelne connectPath-Suchen je Takt)
  const getNetDist = () => {
    if (netDist) return netDist;
    const zone = mainZone(game, c);
    const n = c.cols * c.rows;
    const roadOk = (j) => !c.kind[j] && buildAllowed(game, c, j, 'road') && cellFree(game, c, j % c.cols, Math.floor(j / c.cols));
    const starts = [];
    for (let i = 0; i < n; i++) {
      if (zone[i] && roadOk(i)) {
        starts.push(i);
        continue;
      }
      if (!reach[i]) continue;
      for (const j of nbrsOf(c, i)) if (roadOk(j)) starts.push(j);
    }
    netDist = gridBfs(c, starts, roadOk, CITY.transport.connectMax, { base: 1 }).dist;
    return netDist;
  };
  const islandDist = new Map(); // Straßenzelle einer unverbundenen Insel → kürzester Abstand zum Hauptnetz (einmal je Insel)
  const islandMinD = (h) => {
    if (islandDist.has(h)) return islandDist.get(h);
    const dist = getNetDist();
    const r = gridBfs(c, [h], (j) => roadAt(c, j), CITY.transport.maxDist, { scratch: true });
    let best = Infinity;
    for (let k = 0; k < r.count; k++) {
      for (const nb of nbrsOf(c, r.queue[k])) {
        if (dist[nb] > 0 && dist[nb] < best) best = dist[nb];
      }
    }
    for (let k = 0; k < r.count; k++) islandDist.set(r.queue[k], best);
    return best;
  };

  for (const kind of ['ktank', 'mdepot']) {
    const waitKey = `heli_${kind}`;
    if (mem && !ready(wait, waitKey, game.time)) continue;
    const B = CITY.size[kind];
    const depots = c.list.filter((i) => !isPart(c, i) && c.kind[i] === KIND_ID[kind]).map((i) => cellCenter(c, i, B));
    const uncovered = pads
      .map((i) => cellCenter(c, i, 1))
      .filter((p) => !depots.some((d) => Math.hypot(d.x - p.x, d.y - p.y) <= R));
    if (!uncovered.length) continue;
    if (money < CITY.cost[kind] + reserve || main.store.bm < (CITY.costBm[kind] ?? 0) + A.heliDepotBm) continue;

    const maxBm = CITY.costBm.road > 0 ? Math.floor((main.store.bm - (CITY.costBm[kind] ?? 0) - A.heliDepotBm) / CITY.costBm.road) : CITY.transport.connectMax;
    const maxMoney = CITY.cost.road > 0 ? Math.floor((money - CITY.cost[kind] - reserve) / CITY.cost.road) : CITY.transport.connectMax;
    const maxRoad = Math.min(CITY.transport.connectMax, maxBm, maxMoney);

    const anchor = uncovered[0];
    const [aq, ar] = cellAt(c, anchor.x, anchor.y);
    const rad = Math.floor(CITY.air.supplyRadius);
    const free = (j) =>
      !c.kind[j] &&
      !c.mapRoads?.[j] &&
      !keep[j] &&
      buildAllowed(game, c, j, kind) &&
      cellFree(game, c, j % c.cols, Math.floor(j / c.cols)) &&
      !inDanger(c, j % c.cols, Math.floor(j / c.cols), game.time);

    const cands = [];
    for (let r = Math.max(0, ar - rad); r <= Math.min(c.rows - B, ar + rad); r++) {
      for (let q = Math.max(0, aq - rad); q <= Math.min(c.cols - B, aq + rad); q++) {
        const i = r * c.cols + q;
        const p = cellCenter(c, i, B);
        let cov = 0;
        for (const u of uncovered) if (Math.hypot(p.x - u.x, p.y - u.y) <= R) cov++;
        if (!cov) continue;
        const cells = [];
        let ok = true;
        for (let dy = 0; dy < B && ok; dy++) {
          for (let dx = 0; dx < B && ok; dx++) {
            const j = (r + dy) * c.cols + (q + dx);
            if (!free(j)) ok = false;
            cells.push(j);
          }
        }
        if (!ok) continue;
        const onNet = cells.some((j) => touchesRoad(c, j, reach)) ? 0 : 1;
        const d = Math.hypot(p.x - anchor.x, p.y - anchor.y);
        cands.push({ q, r, cells, cov, onNet, d });
      }
    }
    // Meiste abgedeckte Heliports zuerst, dann direkt am Straßennetz, dann nächster Platz
    cands.sort((a, b) => b.cov - a.cov || a.onNet - b.onNet || a.d - b.d || a.r - b.r || a.q - b.q);
    let tries = 0;
    for (const cand of cands) {
      if (++tries > A.heliDepotTries) break;
      if (!keepsOutlets(game, c, cand.cells) || !keepsPassage(game, c, cand.cells)) continue;
      if (cand.onNet) {
        const have = roadsAround(c, cand.cells, []);
        const dist = getNetDist();
        let minD = Infinity;
        for (const ci of cand.cells) {
          for (const j of nbrsOf(c, ci)) {
            if (!cand.cells.includes(j) && dist[j] > 0 && dist[j] < minD) minD = dist[j];
          }
        }
        for (const h of have) {
          const d = islandMinD(h);
          if (d < minD) minD = d;
        }
        if (minD > maxRoad) continue;
        const path = connectPath(game, c, cand.cells, true, null, have, maxRoad);
        if (path === null) continue;
        if (connectCells(game, c, cand.cells, true, null, have, maxRoad) < 0) continue;
      }
      if (game.issue(c.team, { type: 'city', kind, c0: cand.q, r0: cand.r, c1: cand.q, r1: cand.r }).ok) return true;
    }
    if (mem) block(wait, waitKey, A.heliDepotRetry, game.time);
  }
  return false;
}
