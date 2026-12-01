// Wegplanung der Bodeneinheiten (seit v5.61, Review-Paket P8): kein Simulationsschritt soll durch die Wegsuche ruckeln.
// - Wegbudget: je Schritt höchstens BALANCE.path.budget untersuchte Zellen; danach warten weitere Einheiten (Platzhalter im Weg
//   mit wait: 'queue') und kommen in der Reihenfolge ihres Anstellens in den nächsten Schritten dran.
// - Lange Suche: braucht ein Weg mehr als BALANCE.path.slice Zellen, rechnet ihn eine lange Suche (eine zur Zeit, game.pathLong)
//   je Schritt um slice Zellen weiter; die Einheit wartet (wait: 'long'). Ändert sich die Passierbarkeit, beginnt sie neu.
// - Geteilte Wege: Einheiten, die nahe beieinander starten und nahe beieinander ankommen, übernehmen einen eben gefundenen Weg
//   (Einstieg und Ausstieg per freier Sichtlinie), statt selbst zu suchen.
// Alles hängt nur vom Spielzustand ab (gleicher Seed = gleiche Partie; Laden und Weiterspielen bleibt gleich). Kein DOM.
import { BALANCE } from '../data/balance.js';
import { moverOf } from './grid.js';

/** Schlüssel für gemeinsame Wege: ohne Props das Team (alle Klassen gehen dieselben Wege), sonst Team und Bewegungsklasse. */
const shareKey = (game, u) => (game.grid.prop ? moverOf(u) : u.team);
import { findUnitPath, adoptLong, startLong, stepLong, longPath, longValid, lineOfSight, pathStats } from './pathfinding.js';

const near = (ax, ay, bx, by, r) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by) <= r * r;

/** Plant den Weg einer Bodeneinheit zu (x, y): sofort, wenn das Wegbudget reicht (mit prio auch mit eigenem Mikro-Budget vor der Warteschlange), sonst anstellen. */
export function planUnitPath(game, u, x, y, prio = false) {
  u.pathIndex = 0;
  const P = BALANCE.path;
  const work = game.pathWork || 0;
  const over = prio ? work >= P.budget + Math.min(P.prioBudget, P.budget) : game.pathBacklog || work >= P.budget;
  if (over) {
    game.pathSeq = (game.pathSeq || 0) + 1;
    u.path = [prio ? { x, y, wait: 'queue', seq: game.pathSeq, prio: true } : { x, y, wait: 'queue', seq: game.pathSeq }];
  } else searchPath(game, u, x, y);
}

/** Art des Wartens auf einen Weg ('queue': Wegbudget aufgebraucht, 'long': lange Suche), sonst false. */
export function pathPending(u) {
  return u.path.length === 1 && u.path[0].wait ? u.path[0].wait : false;
}

/** Sucht jetzt: geteilter Weg, sonst Suche bis BALANCE.path.slice Zellen, sonst lange Suche. */
function searchPath(game, u, x, y) {
  u.pathIndex = 0;
  const shared = sharePath(game, u, x, y);
  if (shared) {
    u.path = shared;
    u.pathVer = game.grid.version || 0;
    return;
  }
  // Ein ähnlicher Weg wird schon lang gesucht: mitwarten und ihn danach teilen
  if (similarLong(game, u, x, y)) {
    u.path = [{ x, y, wait: 'long' }];
    return;
  }
  const n0 = pathStats.nodes;
  const path = findUnitPath(game.grid, u.x, u.y, x, y, moverOf(u), BALANCE.path);
  game.pathWork = (game.pathWork || 0) + pathStats.nodes - n0;
  if (path) {
    u.path = path;
    u.pathVer = game.grid.version || 0;
    remember(game, u, x, y, path);
    return;
  }
  u.path = [{ x, y, wait: 'long' }];
  if (game.pathLong) return; // eine andere lange Suche läuft: anstellen
  const st = adoptLong(); // die abgebrochene Suche läuft als lange Suche weiter
  if (!st) return;
  game.pathLong = { id: u.id, sx: u.x, sy: u.y, x, y, done: st.expanded, ver: game.grid.version || 0 };
  live = { desc: game.pathLong, st };
}

/** Entfernt abgelaufene oder nach Geländeänderung ungültige Einträge aus dem Wegspeicher. */
function pruneShare(game) {
  const list = game.pathShare;
  if (!list?.length) return;
  const ver = game.grid.version || 0;
  const ttl = BALANCE.path.shareTtl;
  let k = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.ver === ver && game.time - e.t <= ttl) list[k++] = e;
  }
  list.length = k;
}

/**
 * Plant zurückgestellte Wege: erst ein Stück der langen Suche (je Schritt BALANCE.path.slice Zellen, außerhalb des Budgets), dann
 * die wartenden Einheiten (priorisierte Befehle zuerst, dann in der Reihenfolge ihres Anstellens), solange das Wegbudget reicht.
 * Aufruf zu Beginn von updateMovement; game.update setzt game.pathWork am Ende jedes Schritts zurück.
 */
export function planPending(game) {
  const P = BALANCE.path;
  pruneShare(game);
  advanceLong(game, P.slice);
  const wait = game.units
    .filter((u) => u.alive && pathPending(u) === 'queue')
    .sort((a, b) => (b.path[0].prio ? 1 : 0) - (a.path[0].prio ? 1 : 0) || a.path[0].seq - b.path[0].seq);
  let k = 0;
  for (; k < wait.length && (game.pathWork || 0) < P.budget; k++) searchPath(game, wait[k], wait[k].path[0].x, wait[k].path[0].y);
  game.pathBacklog = k < wait.length; // neue Anfragen ohne Priorität stellen sich hinten an
  // Reicht das Budget noch, rechnen lange Suchen damit weiter
  while (!game.pathBacklog && (game.pathWork || 0) < P.budget) {
    const n0 = pathStats.nodes;
    if (!advanceLong(game, P.budget - game.pathWork)) break;
    game.pathWork += pathStats.nodes - n0;
  }
}

// Laufende lange Suche: { desc: game.pathLong, st } (Arbeitsstand, nicht im Spielstand; nach dem Laden oder wenn ein anderes Spiel
// den Arbeitsspeicher benutzt hat, wird bis desc.done nachgerechnet, bei gleicher Passierbarkeit mit genau demselben Ergebnis)
let live = null;

/** Rechnet die lange Suche um höchstens n Zellen weiter (beginnt die nächste, wenn keine läuft); false, wenn keine wartet. */
function advanceLong(game, n) {
  const P = BALANCE.path;
  const ver = game.grid.version || 0;
  let L = game.pathLong;
  let u = L ? game.getEntity(L.id) : null;
  if (L && (!u?.alive || pathPending(u) !== 'long' || u.path[0].x !== L.x || u.path[0].y !== L.y)) L = game.pathLong = null; // neuer Befehl
  if (!L) {
    u = game.units.find((v) => v.alive && pathPending(v) === 'long');
    if (!u) return false;
    L = game.pathLong = { id: u.id, sx: u.x, sy: u.y, x: u.path[0].x, y: u.path[0].y, done: 0, ver };
  } else if (ver !== L.ver) {
    L = game.pathLong = { id: u.id, sx: u.x, sy: u.y, x: L.x, y: L.y, done: 0, ver }; // Gelände geändert: neu
  }
  if (!live || live.desc !== L || !longValid(live.st)) {
    live = { desc: L, st: startLong(game.grid, L.sx, L.sy, L.x, L.y, moverOf(u), P) };
    if (L.done > 0) stepLong(live.st, L.done); // bis zum gespeicherten Stand nachrechnen
  }
  const over = stepLong(live.st, n);
  L.done = live.st.expanded ?? 0;
  if (!over) return true;
  const path = longPath(live.st);
  game.pathLong = null;
  live = null;
  u.path = path;
  u.pathIndex = 0;
  u.pathVer = ver;
  remember(game, u, L.x, L.y, path, L.sx, L.sy);
  // Wer auf einen ähnlichen Weg wartet, übernimmt ihn
  for (const v of game.units) {
    if (v === u || !v.alive || pathPending(v) !== 'long' || shareKey(game, v) !== shareKey(game, u)) continue;
    const p = sharePath(game, v, v.path[0].x, v.path[0].y);
    if (p) {
      v.path = p;
      v.pathIndex = 0;
      v.pathVer = ver;
    }
  }
  return true;
}

/** Merkt einen gefundenen Weg für BALANCE.path.shareTtl s (game.pathShare, höchstens BALANCE.path.shareKeep Wege). */
function remember(game, u, x, y, path, sx = u.x, sy = u.y) {
  if (path.length < 2) return; // kurze Wege lohnen das Teilen nicht
  const list = (game.pathShare ??= []);
  list.push({ team: shareKey(game, u), sx, sy, x, y, path, t: game.time, ver: game.grid.version || 0 }); // team: Schlüssel (shareKey)
  if (list.length > BALANCE.path.shareKeep) list.shift();
}

/** Wartet schon eine Einheit des Teams mit nahem Start und nahem Ziel auf eine lange Suche? */
function similarLong(game, u, x, y) {
  const P = BALANCE.path;
  for (const v of game.units) {
    if (v === u || !v.alive || shareKey(game, v) !== shareKey(game, u) || pathPending(v) !== 'long') continue;
    const L = game.pathLong?.id === v.id ? game.pathLong : null;
    if (near(L ? L.sx : v.x, L ? L.sy : v.y, u.x, u.y, P.shareStart) && near(v.path[0].x, v.path[0].y, x, y, P.shareGoal)) return true;
  }
  return false;
}

/** Ein gemerkter Weg mit nahem Start und nahem Ziel, angepasst an Start und Ziel dieser Einheit; null, wenn keiner passt. */
function sharePath(game, u, x, y) {
  const P = BALANCE.path;
  const ver = game.grid.version || 0;
  for (const e of game.pathShare ?? []) {
    if (e.ver !== ver || game.time - e.t > P.shareTtl) continue;
    if (e.team !== shareKey(game, u) || !near(e.sx, e.sy, u.x, u.y, P.shareStart) || !near(e.x, e.y, x, y, P.shareGoal)) continue;
    const p = joinPath(game.grid, u, x, y, e.path);
    if (p) return p;
  }
  return null;
}

/**
 * Einstieg: der erste Wegpunkt (unter den ersten path.joinLook) mit freier Sicht von der Einheit, dann so weit voran, wie die Sicht reicht.
 * Ausstieg: der letzte Wegpunkt ab dort mit freier Sicht zum eigenen Ziel. Wegpunkte werden kopiert (kein geteiltes Objekt).
 */
function joinPath(grid, u, x, y, path) {
  const vis = (a, b) => lineOfSight(grid, a.x, a.y, b.x, b.y, moverOf(u));
  let j = -1;
  for (let k = 0; k < path.length && k < BALANCE.path.joinLook && j < 0; k++) if (vis(u, path[k])) j = k;
  if (j < 0) return null;
  while (j + 1 < path.length && vis(u, path[j + 1])) j++;
  const goal = { x, y };
  for (let m = path.length - 1; m >= j; m--) {
    if (!vis(path[m], goal)) continue;
    const out = path.slice(j, m + 1).map((p) => ({ x: p.x, y: p.y }));
    out.push(goal);
    return out;
  }
  return null;
}
