// KI-Gegner, Kampf: Armee, Angriffswellen, Rückzug, Artillerie, Späher, Flankenangriff, Häuserkampf, Kommandeur.
// Methoden der Klasse AI (js/ai/ai.js), eingehängt über Object.assign. Befehle nur über game.issue. Kein DOM.

import { CITY } from '../../data/city.js';
import { KIND_ID, KINDS } from '../../data/citykinds.js';
import { standsOf, freeSpace, isHighAlt, supplier } from '../../game/aircraft.js';
import { heliTrainCheck } from '../../game/helipad.js';
import { alertable, alertOn } from '../../game/scramble.js';
import { supplyOf } from '../../game/transport.js';
import { marketBuyPrice } from '../../game/city/query.js';
import { BALANCE } from '../../data/balance.js';
import { RESEARCH } from '../../data/research.js';
import { UNITS } from '../../data/units.js';
import { canGarrison } from '../../game/garrison.js';
import { rangeMul, hasUnlock } from '../../game/research.js';
import { weatherSight } from '../../game/weather.js';
import { mineVisible } from '../../game/mines.js';
import { flagAt } from '../../game/conquest.js';
import { PROPS } from '../../data/props.js';
import { stateOf, PROP_STATE } from '../../game/props.js';
import { roadWeapon } from '../../game/roadwar.js';
import { propWeapon } from '../../game/propfire.js';
import { pickEnemyRoad } from '../city/raid.js';
import { freeBays, atWorkshop } from '../../game/workshop.js';
import { DRONE_ARMY, DRONE_FROM, DRONE_MONEY, FPV_ARMY, FPV_MAX, FPV_MONEY, FPV_EVERY, FPV_TARGET_PRIO, FPV_RANGE_SHARE, PATROL_FLANK_FWD, PATROL_FLANK_LAT, PATROL_PEEK_FWD, PATROL_PEEK_LAT, PATROL_FOB_STANDOFF, PATROL_ARRIVE, PATROL_HOLD, PATROL_MARGIN, SEAD_UNIT_TYPES, SEAD_BLDG_TYPES, SEAD_ROOFS, SEAD_MEMORY, SEAD_STALE_R, SEAD_ZONE_PAD, SEAD_PRIO, JAM_TARGETS, RESERVE_FROM, WAVE_NEUTRAL, SCOUT_EVERY, SCOUT_MOVE, JET_GROUP, JET_EVERY, JET_QUEUE, JET_SAVE_MIN_ARMY, JET_SAVE_MAX, JET_SAVE_PAUSE, JET_SAVE_COOLDOWN, THREAT_RANGE, THREAT_DANGER, GATHER_DIST, ZONE_GATHER_DIST, RALLY_MOVE, RESERVE, DRY, THREAT_PER_UNIT, WAVE_ODDS, WAVE_PATIENCE, WAVE_MIN, SCOUT_MIN_ARMY, SCOUT_FROM, SCOUT_FUEL, SCOUT_REFILL, WX_SCOUT_SIGHT, WX_SCOUT_ARMY, WX_SCOUT_FROM, RAID_MIN, RAID_MIN_NORMAL, RAID_SHARE, RAID_SHARE_NORMAL, RAID_SIZE_MIN, RAID_KEEP_MIN, RAID_EVERY, RAID_EVERY_NORMAL, RAID_GUARD_R, RAID_MAX_GUARDS, FLANK_TYPES, FLANK_WAVE_MIN, FLANK_MOBILE_MIN, FLANK_MAIN_MIN, FLANK_SHARE, FLANK_MIN_DIST, FLANK_OFFSET, FLANK_OFFSET_SHARE, FLANK_FORWARD, FLANK_REAR_PUSH, FLANK_ARTY_R, FLANK_DEF_R, FLANK_DEF_BLDGS, FLANK_MARGIN, FORM_COLUMN_DIST, FORM_LINE_FOES, FORM_LINE_SPREAD, FALLBACK_ODDS, FALLBACK_MIN_FOES, FALLBACK_DIST, FALLBACK_HOLD, ART_BEHIND, ART_EVERY, ART_RANGE_SHARE, ART_MIN_MARGIN, ART_DANGER_PAD, ART_DANGER_MIN, ART_RETREAT_STEP, ART_FLEE_EVERY, ART_ZONE_PAD, ART_ENGAGE_R, ART_FOB_MIN, GARRISON_SHARE, GARRISON_RANGE, GARRISON_EVERY, STORM_EVERY, STORM_RANGE, STORM_RATIO, STORM_WIRE, STORM_MIN, STORM_MAX, STORM_MARCH, HOUSE_WORK_EVERY, HOUSE_WORK_ORDER, HOUSE_WORK_RESERVE, CMD_BEHIND, CMD_DANGER, CMD_MOVE, ARTY_FIRE_TYPES, ARTY_FIRE_EVERY, ARTY_GROUP, ARTY_VEH_GROUP, ARTY_GROUP_R, ARTY_HV_TYPES, ARTY_DEF_BLDGS, SAPPER_ARMY, SAPPER_MAX, SAPPER_MONEY, MINE_EVERY, MINE_FROM, MINE_TO, MINE_SPREAD, MINE_ROAD, MINE_BLDG, MINE_TRIES, MINE_SWEEP_EVERY, MINE_SWEEP_SAFE, DEFEND_NEAR, LONE_CONTACT, GATHER_HIGH_R, RETREAT_MIN, RETREAT_AMPLE, RETREAT_EMPTY_PEN, RETREAT_SPREAD, RETREAT_OFFSET, SCOUT_EDGE, SCOUT_HOME_EVERY, DRONE_HOME_EVERY, ART_NEAR, ART_SPACING, RAID_FAR, FALLBACK_GROUP_EXTRA, CMD_FRONT, CMD_FIELD_MIN, WAVE_SEEN_SHARE, CLUMP_DIST, CLUMP_GROUPS, CLUMP_RING, CLUMP_HIGH_R, CLUMP_MIN, JET_STEEL_LOTS, FIELD_MUL, CMD_ARRIVED, ART_COLS, GUNSHIPS, GUN_FROM, GUN_RESERVE, GUN_SAVE_FROM, GUN_SAVE_MAX, GUN_SAVE_PAUSE, GUN_SAVE_COOLDOWN, SCOUT_HP, SCOUT_HP_BACK, SCOUT_MARGIN, SCOUT_STEP, SCOUT_FLEE_EVERY, STRIKE_EVERY, STRIKE_MIN, STRIKE_CLUSTER_R, STRIKE_CONTACT_R, STRIKE_CONTACT_MUL, STRIKE_AA_MARGIN, STRIKE_AA_DMG, STRIKE_AIR_MIN, RECON_FOBS, GUN_EVERY, GUN_HP, GUN_HP_BACK, GUN_FUEL, GUN_AMMO, GUN_MIN, GUN_REACH, GUN_AA_MARGIN, GUN_CHASE, GUN_HOME_R, CLUSTER_R, SNIPER_BEHIND, SNIPER_HIGH_R, SNIPER_NEAR, SNIPER_DANGER, SNIPER_RETREAT_STEP, SNIPER_EVERY, SNIPER_FLEE_EVERY, RETREAT_HP_VEH, RETREAT_HP, RETREAT_INF_HP, RETREAT_HP_BACK, RETREAT_REPAIR_NEAR, UNGARRISON_HP, UNGARRISON_HIT_RECENT, UNGARRISON_SAFE_R, UNGARRISON_REAR_DIST, FOCUS_TYPES, FOCUS_EVERY, FOCUS_RANGE, FOCUS_MAX, FOCUS_HOUSE_RANGE, FOCUS_HOUSE_MAX, FOCUS_STRUCT_DMG, SMOKE_VEH_TYPES, SMOKE_HIT_WINDOW, SMOKE_HP, SMOKE_CLOSE_R, SMOKE_HEAVY_FOES, ENG_MINE_FOB_R, ENG_MINE_ROAD_R, ENG_MINE_HOME_CLEAR, ENG_MINE_SPACE, ENG_MINE_EVERY, HOT_HIGH_SHARE, HOT_HOLD_SHARE, HOT_HOLD_MIN, HOT_HOLD_EVERY, HOT_INSIDE_SHARE, HOT_SCATTER_FOES, HOT_SCATTER_DIST, ROAD_SHELL_EVERY, ROAD_SHELL_ARTY_TYPES, PROP_FIRE_EVERY, PROP_FIRE_KINDS, PROP_FIRE_UNITS, PROP_FIRE_INF_R, PROP_FIRE_VEH_R, PROP_FIRE_RANGE, PROP_FIRE_MAX } from '../../data/ai.js';
import { block, ready as cooldownReady } from '../cooldown.js';
import { DEF_RANGE, ZONE_FOB_R, TWO_PI, dist, unitVec, mainCluster } from './util.js';
import { inZone as inZoneOf } from '../../game/zonegeo.js';
import { nearestOf, enemiesOf } from '../../game/teams.js';

/** Eigene Stadt-Pflegegebäude (Fabrikhallen für Fahrzeuge, Krankenhäuser für Infanterie). */
function cityCareBuildings(g, t) {
  const factories = [];
  const hospitals = [];
  const c = g.city?.[t];
  if (!c) return { factories, hospitals };
  for (const [i, e] of c.ents) {
    if (!e.alive) continue;
    const k = KINDS[c.kind[i] - 1];
    if (k === 'factory') factories.push(e);
    else if (k === 'hospital') hospitals.push(e);
  }
  return { factories, hospitals };
}

/** Gesicherte Hinterland-Flagge in der Eroberung: voll eigen, gegnerfrei und fern jeder fremden/umkämpften Flagge. */
function isConquestRearFlag(g, t, f) {
  if (!g.conquest || !f || f.owner !== t || f.contested || f.p < 1) return false;
  if (f.counts.reduce((n, c, i) => (i === t ? n : n + c), 0) > 0) return false;
  const rearR = g.conquest.size * UNGARRISON_REAR_DIST;
  return !g.conquest.flags.some((o) => o !== f && (o.owner !== t || o.contested || o.p < 1) && dist(o.x, o.y, f.x, f.y) <= rearR);
}

/** Größter Gebäudeschaden (damage.struct) der Waffen einer Einheit. */
function antiStructDmg(u) {
  let max = 0;
  for (const w of u.def.weapons ?? []) {
    const d = w.damage?.struct ?? 0;
    if (d > max) max = d;
  }
  return max;
}

/** Nächster Punkt auf einer Straße oder einem Feldweg der Karte (Projektion), höchstens maxDist px entfernt; sonst null. */
function nearestRoad(game, x, y, maxDist = MINE_ROAD) {
  let best = null;
  let bd = maxDist;
  for (const r of game.map.town?.roads ?? []) {
    const ex = r.x2 - r.x1;
    const ey = r.y2 - r.y1;
    const l2 = ex * ex + ey * ey || 1;
    const k = Math.max(0, Math.min(1, ((x - r.x1) * ex + (y - r.y1) * ey) / l2));
    const px = r.x1 + k * ex;
    const py = r.y1 + k * ey;
    const d = Math.hypot(x - px, y - py);
    if (d <= bd) {
      bd = d;
      best = { x: px, y: py };
    }
  }
  return best;
}

/** Bestellt wird nur an Stellplätzen mit Versorgungsweg zum Lager (Paket „Straßen“: ohne Weg stünde die Ausbildung still). */
const supplied = (g, p) => supplyOf(g, g.city[p.team], p.cityCell).rate > 0;

/**
 * Fehlt Stahl für ein Flugzeug, kauft die KI ihn direkt vor der Bestellung am Markt zu (je Los CITY.market.lot), solange danach Preis
 * und CITY.ai.jetReserve Geld bleiben (ihre Munitionswerke verbrauchen den Stahl sonst, bevor er für Flugzeuge reicht). true, wenn er reicht.
 */
function steelFor(g, t, type) {
  const c = g.city?.[t];
  if (!c) return true;
  const need = CITY.metalCost[type] ?? 0;
  if (c.metal >= need) return true;
  const lots = Math.ceil((need - c.metal) / CITY.market.lot);
  if (lots > JET_STEEL_LOTS) return false;
  let total = 0;
  let p = marketBuyPrice(g, t, 'metal');
  for (let k = 0; k < lots; k++) {
    total += p;
    p *= 1 + CITY.market.surge;
  }
  if (g.teams[t].res.money < UNITS[type].cost.money + CITY.ai.jetReserve + total) return false;
  for (let k = 0; k < lots && c.metal < need; k++) {
    if (!g.issue(t, { type: 'trade', good: 'metal', dir: 'buy' }).ok) return false;
  }
  return c.metal >= need;
}

/** A-10 fällig (K3): gesehene schwere Fahrzeuge ab CITY.ai.a10Heavy, und ihr Anteil an den Kampfflugzeugen (total) liegt unter CITY.ai.a10Share. */
export function needA10(heavy, a10Have, total) {
  return heavy >= CITY.ai.a10Heavy && a10Have < CITY.ai.a10Share * total;
}

const SCOUT_MONEY = UNITS.littlebird.cost.money; // Geld, ab dem ein Späher ausgebildet wird

/**
 * Größte Reichweite (px) der Waffen von def, die Luftziele treffen (0 = keine); Waffen mit targets ohne 'air' zählen nicht.
 * cls: Schadensklasse des Ziels ('air' Hubschrauber, 'jet' Flugzeuge, fehlt sie: air); min: nur Waffen ab so viel Schaden je Treffer;
 * min = 'aa': nur reine Flugabwehrwaffen (targets nur 'air' bzw. Schaden nur gegen Luftziele: Flak, SAM, Gepard, Fliegerfaust).
 */
export function airReach(def, cls = 'air', min = Number.MIN_VALUE) {
  const only = min === 'aa';
  const pure = (w) => (w.targets ? w.targets.every((k) => k === 'air') : Object.keys(w.damage ?? {}).every((k) => k === 'air' || k === 'jet'));
  if (only) min = Number.MIN_VALUE;
  const dmg = (d) => (cls === 'jet' ? d?.jet ?? d?.air ?? 0 : d?.air ?? 0);
  let r = 0;
  for (const w of def?.weapons ?? []) {
    const hitsAir = (w.targets ? w.targets.includes('air') : true) && dmg(w.damage) >= min && (!only || pure(w));
    if (hitsAir && (w.range ?? 0) > r) r = w.range;
  }
  if (!def?.weapons && dmg(def?.damage) >= min) r = Math.max(r, def.range ?? 0);
  return r;
}

const centroid = (list) => ({
  x: list.reduce((a, u) => a + u.x, 0) / list.length,
  y: list.reduce((a, u) => a + u.y, 0) / list.length,
});

/** Sortiert Einheiten für Flanken und Überfälle: schnelle mobile Typen (FLANK_TYPES) zuerst, dann Tempo absteigend. */
function mobileSort(list) {
  return list.slice().sort((a, b) => {
    const am = FLANK_TYPES.includes(a.type) ? 0 : 1;
    const bm = FLANK_TYPES.includes(b.type) ? 0 : 1;
    return am - bm || b.def.speed - a.def.speed || a.id - b.id;
  });
}

/** Zählt bekannte gegnerische statische Verteidigungsbauten (FLANK_DEF_BLDGS) im Umkreis r um (x, y). */
function knownDefenses(ai, x, y, r) {
  const g = ai.game;
  const t = ai.team;
  let n = 0;
  for (const b of g.buildings) {
    if (!b.alive || !b.built || b.team === t || !FLANK_DEF_BLDGS.includes(b.type)) continue;
    if (dist(b.x, b.y, x, y) > r) continue;
    if (g.sees(t, b) || ai.seenFobs.has(b.id)) n++;
  }
  return n;
}

/**
 * Passierbarer seitlicher Flanken-Wegpunkt quer zur Angriffsachse (sx, sy) → (tx, ty) (Paket „KI-Manöver und Flanken“).
 * Wechselt deterministisch links/rechts über ai.rng / ai.flankSign, prüft Kartenrand/Passierbarkeit/Sperrviertel
 * und meidet bekannte gegnerische Verteidigungscluster. Liefert { x, y, v } oder null.
 */
function flankWaypoint(ai, sx, sy, tx, ty) {
  const d = dist(sx, sy, tx, ty);
  if (d < FLANK_MIN_DIST) return null;
  const g = ai.game;
  const W = BALANCE.map.width;
  const H = BALANCE.map.height;
  if (!ai.flankSign) ai.flankSign = ai.rng.next() < 0.5 ? 1 : -1;
  const first = ai.flankSign;
  const v = unitVec(tx - sx, ty - sy);
  const lat = Math.min(FLANK_OFFSET, d * FLANK_OFFSET_SHARE);
  let best = null;
  for (const sign of [first, -first]) {
    const wx = sx + v.x * (d * FLANK_FORWARD) - v.y * sign * lat;
    const wy = sy + v.y * (d * FLANK_FORWARD) + v.x * sign * lat;
    if (wx < FLANK_MARGIN || wx > W - FLANK_MARGIN || wy < FLANK_MARGIN || wy > H - FLANK_MARGIN) continue;
    if (g.conquest && g.mode.locked(g, ai.team, wx, wy)) continue;
    const p = ai.freeNear(wx, wy);
    if (p.x < FLANK_MARGIN || p.x > W - FLANK_MARGIN || p.y < FLANK_MARGIN || p.y > H - FLANK_MARGIN) continue;
    if (!g.grid.passable(g.grid.toCell(p.x), g.grid.toCell(p.y), ai.team)) continue;
    if (g.conquest && g.mode.locked(g, ai.team, p.x, p.y)) continue;
    const defs = knownDefenses(ai, p.x, p.y, FLANK_DEF_R);
    if (!best || defs < best.defs) best = { sign, p, defs };
  }
  if (!best) return null;
  ai.flankSign = -best.sign;
  return { x: best.p.x, y: best.p.y, v };
}

/** Zweiter Flanken-Wegpunkt: sichtbare gegnerische Artillerie nahe (tx, ty), sonst Einbruch in Flanke/Rücken hinter dem Ziel. */
function flankStrikePoint(ai, s, wp, tx, ty) {
  const g = ai.game;
  const W = BALANCE.map.width;
  const H = BALANCE.map.height;
  let arty = null;
  let bd = Infinity;
  for (const e of s.enemies) {
    if (e.def.air || e.house) continue;
    if (!e.def.indirect && !ARTY_HV_TYPES.includes(e.type)) continue;
    if (dist(e.x, e.y, tx, ty) > FLANK_ARTY_R) continue;
    if (g.conquest && g.mode.locked(g, ai.team, e.x, e.y)) continue;
    const d = dist(e.x, e.y, wp.x, wp.y);
    if (d < bd) {
      bd = d;
      arty = e;
    }
  }
  if (arty) return { x: arty.x, y: arty.y };
  const rx = Math.min(Math.max(tx + wp.v.x * FLANK_REAR_PUSH, FLANK_MARGIN), W - FLANK_MARGIN);
  const ry = Math.min(Math.max(ty + wp.v.y * FLANK_REAR_PUSH, FLANK_MARGIN), H - FLANK_MARGIN);
  if (g.conquest && g.mode.locked(g, ai.team, rx, ry)) return { x: tx, y: ty };
  return ai.freeNear(rx, ry);
}

/** Schickt eine Flanken-/Überfallgruppe per 2-Wegpunkt-Pfad los: Kolonne zum Seitenpunkt, dann queue:true attackMove in Linie. */
function issueFlankOrder(ai, ids, wp, goal) {
  const form1 = ids.length >= 2 ? { formation: 'column' } : {};
  const form2 = ids.length >= 2 ? { formation: 'line' } : {};
  ai.game.issue(ai.team, { type: 'attackMove', ids, x: wp.x, y: wp.y, ...form1 });
  ai.game.issue(ai.team, { type: 'attackMove', ids, x: goal.x, y: goal.y, queue: true, ...form2 });
}

/**
 * Ungedecktes Überfallziel (Paket „KI-Manöver und Flanken“):
 * 1. gemerkte gegnerische FOB (klassisch abseits der Zone, Eroberung ungesperrt),
 * 2. ungedeckte gegnerische Außen-FOB (!main),
 * 3. ungedeckter gegnerischer Stadtrand (erkundet oder außerhalb DEF_RANGE der feindlichen Hauptstadt),
 * 4. in der Eroberung eine schwach gedeckte feindliche Flagge.
 */
function raidExposed(s, x, y) {
  return s.enemies.filter((e) => !e.def.air && e.def.range > 0 && dist(e.x, e.y, x, y) <= RAID_GUARD_R).length < RAID_MAX_GUARDS;
}

/** Taugt die gegnerische FOB als Überfallziel (lebt, nicht gesperrt, klassisch abseits der Zone, schwach gedeckt)? */
function raidableFob(ai, s, b) {
  const g = ai.game;
  const z = s.zone;
  return b.alive && (!g.conquest || !g.mode.locked(g, ai.team, b.x, b.y)) && (g.conquest ? true : dist(b.x, b.y, z.x, z.y) > ZONE_FOB_R + RAID_FAR) && raidExposed(s, b.x, b.y);
}

function pickRaidTarget(ai, s, go) {
  const g = ai.game;
  const t = ai.team;
  const c = centroid(go);
  const exposed = (x, y) => raidExposed(s, x, y);
  const validFob = (b) => raidableFob(ai, s, b);
  const byDist = (a, b) => dist(a.x, a.y, c.x, c.y) - dist(b.x, b.y, c.x, c.y) || a.id - b.id;

  const seen = [...ai.seenFobs.values()].filter(validFob).sort(byDist);
  if (seen.length) return seen[0];

  const outerFobs = g.buildings.filter((b) => b.team !== t && b.type === 'fob' && b.built && !b.main && validFob(b)).sort(byDist);
  if (outerFobs.length) return outerFobs[0];

  let bestCity = null;
  let bd = Infinity;
  for (const o of enemiesOf(g, t)) {
    const city = g.city?.[o.id];
    if (!city) continue;
    if (g.conquest && !g.conquest.open[o.id]) continue;
    const hq = g.mainFob(o.id);
    for (const e of city.ents.values()) {
      if (!e.alive) continue;
      if (g.conquest && g.mode.locked(g, t, e.x, e.y)) continue;
      if (!g.isExplored(t, e.x, e.y) && (!hq || dist(e.x, e.y, hq.x, hq.y) <= DEF_RANGE)) continue;
      if (!exposed(e.x, e.y)) continue;
      const d = dist(e.x, e.y, c.x, c.y);
      if (d < bd) {
        bd = d;
        bestCity = e;
      }
    }
  }
  if (bestCity) return bestCity;

  if (g.conquest) {
    const flags = g.conquest.flags
      .filter((f) => f.owner >= 0 && f.owner !== t && !g.mode.locked(g, t, f.x, f.y))
      .filter((f) => f.counts.reduce((n, k, i) => (i === t ? n : n + k), 0) < RAID_MAX_GUARDS && exposed(f.x, f.y))
      .sort(byDist);
    if (flags.length) return { flagId: flags[0].id, x: flags[0].x, y: flags[0].y };
  }
  return null;
}

export const combatMethods = {
  /**
   * Kampfhubschrauber (Paket „KI-Einheiten“, begrenzt sparend seit Paket „KI-Heliports und Kampfhubschrauber“): hält GUNSHIPS[Schwierigkeit]
   * ab GUN_FROM Kampfeinheiten (Heliport der Stadt). Bei freiem Heliport ohne Alarm spart sie höchstens GUN_SAVE_MAX s (danach
   * GUN_SAVE_PAUSE s Pause; nach Bestellung GUN_SAVE_COOLDOWN s), damit die Armee nie verhungert. Einsatz: gunshipOps.
   */
  gunships(s) {
    const g = this.game;
    this.saveForGunship = false;
    this.cityMem.gunSave = false;
    const want = GUNSHIPS[this.difficulty] ?? 0;
    if (!want || (s.combat?.length ?? 0) < GUN_FROM) {
      this.gunSaveSince = null;
      return;
    }
    const have = s.units.filter((u) => u.type === 'gunship').length + this.queued(s, 'gunship');
    if (have >= want) {
      this.gunSaveSince = null;
      return;
    }
    // Der Festungs-Hubschrauber geht vor (wie bei der Drohne): steht ein Turm und fehlt er, wartet der Kampfhubschrauber
    if (s.own.some((b) => b.type === 'tower' && b.built) && !s.helis.length && !this.queued(s, 'transporter')) {
      this.gunSaveSince = null;
      return;
    }
    const b = this.pickProducer(s, 'gunship', BALANCE.queueMax, false);
    if (!b || this.saveForJet || this.cityMem.airportSave) {
      this.gunSaveSince = null;
      return;
    }
    if (g.teams[this.team].res.money >= UNITS.gunship.cost.money + GUN_RESERVE) {
      const r = this.trainOrWant(b, 'gunship');
      if (r.ok) {
        this.gunSaveSince = null;
        block(this.memo, 'gunSavePause', GUN_SAVE_COOLDOWN, g.time);
        return;
      }
    }
    const needFirstJet = standsOf(g, this.team).length > 0 && !s.units.some((u) => u.def.jet && !u.def.highAlt);
    if (g.time >= GUN_SAVE_FROM && !needFirstJet && !s.alarm && cooldownReady(this.memo, 'gunSavePause', g.time)) {
      if (this.gunSaveSince === null) this.gunSaveSince = g.time;
      if (g.time - this.gunSaveSince >= GUN_SAVE_MAX) {
        this.gunSaveSince = null;
        block(this.memo, 'gunSavePause', GUN_SAVE_PAUSE, g.time);
      } else {
        this.saveForGunship = true;
        this.cityMem.gunSave = true;
      }
    } else {
      this.gunSaveSince = null;
    }
  },

  /** Wie viele Kampfhubschrauber fehlen noch (0, solange Armee unter GUN_FROM oder Schwierigkeit keine will)? */
  gunshipsMissing(s) {
    const want = GUNSHIPS[this.difficulty] ?? 0;
    if (!want || (s.combat?.length ?? 0) < GUN_FROM) return 0;
    const have = s.units.filter((u) => u.type === 'gunship').length + this.queued(s, 'gunship');
    return Math.max(0, want - have);
  },

  /** Müssen freie Heliports für fehlende Kampfhubschrauber freigehalten werden (für Drohne / FPV)? */
  reserveForGunship(s) {
    const need = this.gunshipsMissing(s);
    if (!need) return false;
    const pads = s.producers.filter((b) => b.built && b.produces.includes('gunship'));
    if (!pads.length) return false;
    return pads.filter((b) => !heliTrainCheck(this.game, b)).length <= need;
  },

  /**
   * Einsatz der Kampfhubschrauber (Paket „Hubschrauber im Gefecht“, Reichweite seit „Kampfhubschrauber an der Front“): Luftnahunterstützung
   * vom Heliport aus statt mit den Wellen (dort hing er ohne Ziel in der Luft); die Kämpfe in der Zone liegen 8500 bis 12000 px vom Heliport. Alle GUN_EVERY s: gelandet, betankt (ab GUN_FUEL) und munitioniert (ab GUN_AMMO) startet er gegen die beste gesehene
   * Gruppe mit Kontakt zu eigenen Truppen (bestGroup, ab GUN_MIN, bis GUN_REACH × Reichweite vom Heliport, nicht unter reiner
   * Flugabwehr wie Flak, SAM, Gepard, Fliegerfaust plus GUN_AA_MARGIN; Gewehre, MG und RPG nimmt er in Kauf). In der Luft ohne Ziel: nächste Gruppe bis GUN_CHASE px, sonst Landung. Unter GUN_HP
   * Trefferpunkten landet er (Reparatur am Heliport, Start erst ab GUN_HP_BACK).
   */
  gunshipOps(s) {
    const g = this.game;
    if (!this.once('gunship-ops', GUN_EVERY)) return;
    const aa = { cls: 'air', min: 'aa', margin: GUN_AA_MARGIN };
    for (const u of s.units) {
      if (u.type !== 'gunship' || !u.heli) continue;
      const pad = g.getEntity(u.heli.home);
      if (!pad?.alive) continue;
      const land = () => g.issue(this.team, { type: 'land', ids: [u.id], airportId: pad.id });
      const air = u.heli.phase === 'air';
      const hp = u.hp / u.maxHp;
      if (hp < GUN_HP || (u.heli.phase === 'landed' && hp < GUN_HP_BACK)) {
        if (air && u.order.type !== 'land') land();
        continue;
      }
      if (u.heli.phase === 'landed') {
        if (u.fuel < u.def.fuelMax * GUN_FUEL || (u.def.ammoMax > 0 && u.ammo < u.def.ammoMax * GUN_AMMO) || u.order.type !== 'idle') continue;
        const tg = this.bestGroup(s, { ...aa, low: GUN_MIN, fx: pad.x, fy: pad.y, reach: ((u.def.speed * u.def.fuelMax) / u.def.fuelPerSec) * GUN_REACH, contact: true });
        if (tg) g.issue(this.team, { type: 'attack', ids: [u.id], targetId: tg.id });
        continue;
      }
      if (!air || u.order.type === 'land' || (u.order.type === 'attack' && u.order.targetId != null && g.getEntity(u.order.targetId)?.alive)) continue;
      // in der Luft ohne lebendes Ziel (oder noch aus einer Welle): nächste Gruppe in der Nähe, sonst heim
      const tg = this.bestGroup(s, { ...aa, low: GUN_MIN, fx: u.x, fy: u.y, reach: GUN_CHASE });
      if (tg) g.issue(this.team, { type: 'attack', ids: [u.id], targetId: tg.id });
      else land();
    }
  },

  /**
   * Kampfflugzeuge (seit v5.03): hält CITY.ai.jets[Schwierigkeit] Kampfflugzeuge an ihren Flughäfen (Geld über jetReserve). Seit v5.83
   * ist davon CITY.ai.f22Share eine F-22 (nur Luftziele). Startbereite F-16 fliegen paarweise los: zuerst gegen gesehene Hubschrauber
   * und Flugzeuge, sonst gegen gepanzerte Fahrzeuge in der Konfliktzone oder nahe der eigenen Basis, sonst auf Patrouille über die Zone.
   * F-22 haben nur Luft-Luft-Raketen: sie fliegen nur gegen Luftziele (auch die U-2) oder patrouillieren. Die U-2 steuert recon().
   */
  jets(s) {
    const g = this.game;
    const t = this.team;
    const ports = standsOf(g, t);
    this.saveForJet = false;
    if (!ports.length) {
      this.jetSaveSince = null;
      this.cityMem.jetSave = false;
      return;
    }
    const jets = s.units.filter((u) => u.def.jet);
    // Alarmrotte (Paket „Alarmrotte“): Bereitschaft der Jets mit Luft-Luft-Waffe nach BALANCE.difficulty[…].scramble (Standard an)
    const alert = BALANCE.difficulty[this.difficulty]?.scramble !== false;
    const flip = jets.filter((u) => alertable(u) && alertOn(u) !== alert);
    if (flip.length) g.issue(t, { type: 'scramble', ids: flip.map((u) => u.id), on: alert });
    const fighters = jets.filter((u) => !u.def.highAlt && !(u.def.seats > 0)); // U-2 (recon) und C-130 (paratroops) nicht mitzählen
    const queuedFighters = ports.flatMap((p) => p.queue.map((e) => e.unit ?? e)).filter((ty) => !UNITS[ty].highAlt && !(UNITS[ty].seats > 0));
    const want = CITY.ai.jets[this.difficulty] ?? CITY.ai.jets.normal;
    const total = fighters.length + queuedFighters.length;
    const f22Have = fighters.filter((u) => u.type === 'f22').length + queuedFighters.filter((ty) => ty === 'f22').length;
    const money = g.teams[t].res.money;
    // A-10 (K3): statt eines Teils der F-16, wenn der Gegner viele schwere Fahrzeuge hat (gemerkt wie die Luftziele)
    const heavy = this.rememberSeen('heavy', s.enemies.filter((e) => e.def.armor === 'heavy' && !e.def.air).length);
    const a10Have = fighters.filter((u) => u.type === 'a10').length + queuedFighters.filter((ty) => ty === 'a10').length;
    let wantSave = false;
    if (total < want) {
      // F-22, solange ihr Anteil unter CITY.ai.f22Share liegt und Geld für sie und die Reserve da ist; sonst F-16
      // Ist eine F-22 fällig, spart die KI auf sie, sobald sie schon einen Jet hat (sonst käme sie nie zur teureren F-22)
      // Seit Paket „Jets und Späher“ nur, wenn sie gegnerische Luftfahrzeuge gesehen hat (gemerkt AIR_MEMORY s): sonst ist eine F-22
      // ohne Ziel, und die teure Bestellung blockierte jeden weiteren Jet
      const airSeen = this.rememberSeen('heli', s.enemies.filter((e) => e.def.air && !e.def.jet).length) + this.rememberSeen('jet', s.enemies.filter((e) => e.def.jet).length);
      const due = airSeen > 0 && f22Have < CITY.ai.f22Share * total;
      const a10Due = needA10(heavy, a10Have, total);
      let type = due && total > 0 ? 'f22' : a10Due ? 'a10' : 'f16';
      // Su-27 (Paket „KI-Einheiten“): F-16 und Su-27 im Wechsel; Teams mit ungerader Nummer (Rot, Gelb) beginnen mit der Su-27, die
      // anderen mit der F-16 (die KI kauft oft nur einen Jet: so fliegen beide Mehrzweckjets)
      const multi = fighters.concat(queuedFighters.map((ty) => ({ type: ty }))).filter((u) => u.type === 'f16' || u.type === 'su27').length;
      if (type === 'f16' && (multi + t) % 2 === 1) type = 'su27';
      // Forschung (RESEARCH.unitReq): ist der gewünschte Jet gesperrt, ein freier Mehrzweckjet; ist keiner frei, weder bestellen noch sparen
      if (!this.unitOk(type)) type = ['f16', 'su27'].find((ty) => this.unitOk(ty)) ?? null;
      // Für die U-2 bleibt ein ganz freier Stellplatz frei, solange sie noch fehlt und fliegen darf (recon)
      const from = CITY.ai.reconFrom[this.difficulty];
      const keep = from != null && !jets.some((u) => u.def.highAlt) ? CITY.ai.reconMax : 0;
      const empty = ports.filter((p) => p.queue.length === 0 && freeSpace(g, p) >= (UNITS.u2.standSlots ?? 2) && supplied(g, p));
      const reserved = new Set(empty.slice(-keep || empty.length).map((p) => p.id).slice(0, keep));
      const price = (type ? UNITS[type].cost.money : 0) + (type === 'a10' ? CITY.ai.a10Reserve : CITY.ai.jetReserve);
      const b = ports.filter((p) => !reserved.has(p.id) && p.queue.length < JET_QUEUE && freeSpace(g, p) > 0 && supplied(g, p)).sort((p, q) => p.queue.length - q.queue.length || p.id - q.id)[0];
      let ordered = false;
      if (type && money >= price && b && steelFor(g, t, type)) {
        ordered = g.issue(t, { type: 'train', buildingId: b.id, unit: type }).ok;
        if (ordered) block(this.memo, 'jetSavePause', JET_SAVE_COOLDOWN, g.time);
      }
      if (!ordered && type && b && total < (CITY.ai.jetSave[this.difficulty] ?? 0)) {
        // Sparen (Paket „Luftwaffe der KI“, begrenzt seit Paket „KI-Sparlogik“): nur mit genug Bodentruppen und ohne Alarm,
        // höchstens JET_SAVE_MAX s je Versuch (danach JET_SAVE_PAUSE s Pause), damit Bodentruppen nicht dauerhaft einfrieren
        if ((s.combat?.length ?? 0) >= JET_SAVE_MIN_ARMY && !s.alarm && cooldownReady(this.memo, 'jetSavePause', g.time)) {
          if (this.jetSaveSince === null) this.jetSaveSince = g.time;
          if (g.time - this.jetSaveSince >= JET_SAVE_MAX) {
            this.jetSaveSince = null;
            block(this.memo, 'jetSavePause', JET_SAVE_PAUSE, g.time);
          } else {
            this.saveForJet = true;
            wantSave = true;
          }
        }
      }
    }
    if (!wantSave) this.jetSaveSince = null;
    this.cityMem.jetSave = this.saveForJet;
    const ready = fighters.filter((u) => u.parked && u.jet?.ready && u.order.type === 'idle' && !u.jet.qra).sort((a, b) => a.id - b.id);
    if (!ready.length || !this.once('jets', JET_EVERY)) return;
    const air = s.enemies.filter((e) => e.def.air && !e.parked);
    const near = (list) => list.slice().sort((a, b) => dist(a.x, a.y, s.ax, s.ay) - dist(b.x, b.y, s.ax, s.ay) || a.id - b.id);
    // Luft-Boden-Fähigkeit (F-16, Su-27, A-10) und Luft-Luft-Fähigkeit (airReach > 0; A-10 hat 0 Luftschaden und greift nie Luftziele an)
    const groundArms = (u) => u.def.weapons.some((w) => (w.targets ?? []).some((k) => k !== 'air'));
    const canHit = (u, e) => airReach(u.def) > 0 && (!isHighAlt(e) || u.def.weapons.some((w) => w.antiHighAlt));
    const airSup = ready.filter((u) => !groundArms(u) && airReach(u.def) > 0); // reine Luftüberlegenheit (F-22)
    const multi = ready.filter((u) => groundArms(u) && airReach(u.def) > 0); // Mehrzweckjets (F-16, Su-27)
    const cas = ready.filter((u) => groundArms(u) && airReach(u.def) === 0); // reine Erdkampfflugzeuge (A-10)
    // Bereits von eigenen fliegenden oder Alarmrotte-Jets bekämpfte Luftziele nicht doppelt anfliegen
    const engagedAir = new Set();
    for (const u of fighters) {
      if (u.jet?.qra?.target != null) engagedAir.add(u.jet.qra.target);
      if (!u.parked && u.order.type === 'attack' && u.order.targetId != null) engagedAir.add(u.order.targetId);
    }
    // 1. Luftüberlegenheitsjets (F-22): fangen gesehene Luftziele ab (inkl. hochfliegender U-2 und Ziele außerhalb des Alarmradius);
    //    ohne Luftziele bleiben sie startbereit auf dem Stellplatz für die Alarmrotte (kein Leer-Kreisen / Kerosinverbrennen mehr)
    for (let k = 0; k < airSup.length; k += JET_GROUP) {
      const ids = airSup.slice(k, k + JET_GROUP).map((u) => u.id);
      const first = airSup[k];
      const pool = near(air.filter((e) => canHit(first, e)));
      const free = pool.filter((e) => !engagedAir.has(e.id));
      const tg = free[0] ?? pool[(k / JET_GROUP) % Math.max(1, pool.length)];
      if (tg) {
        g.issue(t, { type: 'attack', ids, targetId: tg.id });
        engagedAir.add(tg.id);
      }
    }
    // 2. Luftschlag (Paket „KI-Luftschläge und Kerosin“): gegen Bodengruppen als Flächenschlag ohne targetId (sonst bricht der gesamte
    //    Schlag ab, sobald eine einzelne Zentrumseinheit stirbt); nur Gebäudeziele (FOB) erhalten targetId. Günstige Aufklärer/Drohnen
    //    (< STRIKE_AIR_MIN) lenken Mehrzweckjets nicht von einem verfügbaren Luftschlag ab.
    const strike = multi.length + cas.length ? this.strikeTarget(s) : null;
    const seriousAir = near(air.filter((e) => !engagedAir.has(e.id) && (e.def.jet || (UNITS[e.type]?.cost.money ?? 0) >= STRIKE_AIR_MIN)));
    const multiLeft = [];
    for (let k = 0; k < multi.length; k += JET_GROUP) {
      const batch = multi.slice(k, k + JET_GROUP);
      const first = batch[0];
      const pool = strike ? seriousAir.filter((e) => canHit(first, e)) : near(air.filter((e) => !engagedAir.has(e.id) && canHit(first, e)));
      const tg = pool[0];
      if (tg) {
        g.issue(t, { type: 'attack', ids: batch.map((u) => u.id), targetId: tg.id });
        engagedAir.add(tg.id);
      } else {
        multiLeft.push(...batch);
      }
    }
    if (strike && (multiLeft.length || cas.length) && this.once('strike', STRIKE_EVERY)) {
      const cmd = strike.kind === 'building'
        ? { type: 'airstrike', x: strike.x, y: strike.y, targetId: strike.id }
        : { type: 'airstrike', x: strike.x, y: strike.y };
      g.issue(t, cmd);
    }
  },

  /**
   * Ziel für einen Luftschlag (Paket „Aufklären und Luftschlag“): jede gesehene gegnerische Bodeneinheit (nicht im Haus) mit dem Geldwert
   * aller gesehenen Gegner im Umkreis STRIKE_CLUSTER_R; mal STRIKE_CONTACT_MUL, wenn eigene Einheiten bis STRIKE_CONTACT_R stehen
   * (Feindkontakt). Ziele in Reichweite gesehener Flugabwehr gegen Jets (plus STRIKE_AA_MARGIN) entfallen. Das beste Ziel ab
   * STRIKE_MIN, sonst eine gemerkte gegnerische FOB (nicht die Hauptstadt), sonst null. Sicht kommt von allen eigenen Einheiten,
   * besonders U-2, Drohne und Späher.
   */
  strikeTarget(s) {
    const aa = { cls: 'jet', min: STRIKE_AA_DMG, margin: STRIKE_AA_MARGIN };
    const best = this.bestGroup(s, { ...aa, low: STRIKE_MIN });
    if (best) return best;
    // Ohne lohnende Gruppe: die gemerkte gegnerische FOB (nicht die Hauptstadt) nächst der Zone, wenn keine gesehene Flugabwehr sie deckt
    this.rememberFobs();
    const covered = this.aaCover(s, aa);
    return [...this.seenFobs.values()].filter((b) => b.alive && !b.main && !covered(b.x, b.y)).sort((a, b) => dist(a.x, a.y, s.zone.x, s.zone.y) - dist(b.x, b.y, s.zone.x, s.zone.y) || a.id - b.id)[0] ?? null;
  },

  /** Liegt (x, y) bis r px an einem Gebäude der eigenen Stadt (Werke, Wohnen, Heliport …)? */
  nearCity(x, y, r = GUN_HOME_R) {
    const c = this.game.city?.[this.team];
    if (!c) return false;
    for (const e of c.ents.values()) if (e.alive && dist(e.x, e.y, x, y) <= r) return true;
    return false;
  },

  /** Prüfung (x, y) → in Reichweite gesehener Flugabwehr (Schadensklasse cls, ab min Schaden, plus margin)? */
  aaCover(s, { cls, min, margin }) {
    const aa = s.enemies.filter((e) => airReach(e.def, cls, min) > 0);
    return (x, y) => aa.some((a) => dist(a.x, a.y, x, y) <= airReach(a.def, cls, min) + margin);
  },

  /**
   * SEAD-Lagebild (Paket „KI-Aufklärung und SEAD“): erfasst gesichtete gegnerische Flugabwehr (SEAD_UNIT_TYPES: sam, gepard, flak, manpads;
   * SEAD_BLDG_TYPES: aa; sowie Gefechtstürme mit SEAD_ROOFS: sam/flak) samt letzter bekannter Position, Lenkwaffen-Flag (guided) und ob sie
   * Luftoperationen blockiert (deckt gegnerische Bodenziele/FOBs oder liegt nahe Zone/umkämpfter Flagge). Veraltete oder zerstörte Einträge entfallen.
   */
  updateSead(s) {
    const g = this.game;
    const t = this.team;
    const now = g.time;
    if (!(this.seadTargets instanceof Map)) this.seadTargets = new Map();
    const seenIds = new Set();
    for (const e of s.enemies ?? []) if (SEAD_UNIT_TYPES.includes(e.type)) seenIds.add(e.id);
    for (const b of g.buildings ?? []) {
      if (b.alive && b.built && b.team !== t && g.sees(t, b) && (SEAD_BLDG_TYPES.includes(b.type) || (b.type === 'tower' && SEAD_ROOFS.includes(b.roof)))) {
        seenIds.add(b.id);
      }
    }
    for (const [id, rec] of this.seadTargets) {
      if (seenIds.has(id)) continue;
      const raw = g.entities?.get(id);
      if ((raw && !raw.alive) || now - rec.t > SEAD_MEMORY) {
        this.seadTargets.delete(id);
        continue;
      }
      if (g.isVisible(t, rec.x, rec.y) && (!raw || dist(raw.x, raw.y, rec.x, rec.y) > SEAD_STALE_R)) {
        this.seadTargets.delete(id);
      }
    }
    const groundFoes = (s.enemies ?? []).filter((e) => !e.def?.air && !e.house);
    const fobs = [...this.seenFobs.values()].filter((b) => b.alive && !b.main);
    const z = s.zone;
    const isBlocking = (x, y, r) => {
      const reach = r + STRIKE_AA_MARGIN;
      if (groundFoes.some((e) => !SEAD_UNIT_TYPES.includes(e.type) && dist(e.x, e.y, x, y) <= reach)) return true;
      if (fobs.some((b) => dist(b.x, b.y, x, y) <= reach)) return true;
      if (g.conquest) return g.conquest.flags.some((f) => (f.contested || f.owner !== t) && dist(f.x, f.y, x, y) <= g.conquest.size);
      return !!z && dist(x, y, z.x, z.y) <= z.r + SEAD_ZONE_PAD;
    };
    for (const e of s.enemies ?? []) {
      if (!SEAD_UNIT_TYPES.includes(e.type)) continue;
      const r = Math.max(airReach(e.def, 'jet'), airReach(e.def, 'air'));
      const prev = this.seadTargets.get(e.id);
      this.seadTargets.set(e.id, {
        id: e.id,
        kind: 'unit',
        type: e.type,
        roof: null,
        x: e.x,
        y: e.y,
        guided: JAM_TARGETS.includes(e.type),
        blocking: (prev?.blocking && now - prev.t <= SEAD_MEMORY) || isBlocking(e.x, e.y, r),
        t: now,
      });
    }
    for (const b of g.buildings ?? []) {
      if (!b.alive || !b.built || b.team === t || !g.sees(t, b)) continue;
      const isAA = SEAD_BLDG_TYPES.includes(b.type) || (b.type === 'tower' && SEAD_ROOFS.includes(b.roof));
      if (!isAA) continue;
      const r = Math.max(b.def?.weapon?.range ?? 0, b.def?.aa?.range ?? 0);
      const prev = this.seadTargets.get(b.id);
      this.seadTargets.set(b.id, {
        id: b.id,
        kind: 'building',
        type: b.type,
        roof: b.roof ?? null,
        x: b.x,
        y: b.y,
        guided: b.type === 'tower' && b.roof === 'sam',
        blocking: (prev?.blocking && now - prev.t <= SEAD_MEMORY) || isBlocking(b.x, b.y, r),
        t: now,
      });
    }
  },

  /**
   * Beste gesehene gegnerische Bodengruppe für einen Angriff aus der Luft (Luftschlag, Kampfhubschrauber): jede gesehene Bodeneinheit
   * (nicht im Haus) mit dem Geldwert aller Gegner bis STRIKE_CLUSTER_R um sie, mal STRIKE_CONTACT_MUL bei eigenen Bodeneinheiten bis
   * STRIKE_CONTACT_R; nicht unter Flugabwehr (aaCover), ab Wert low, optional nur bis reach px von (fx, fy) und nur mit Kontakt (contact:
   * eigene Bodeneinheiten bis STRIKE_CONTACT_R oder eigene Gebäude bis GUN_HOME_R, die Verteidigung der eigenen Stadt und FOBs).
   */
  bestGroup(s, { cls, min, margin, low, fx = null, fy = null, reach = Infinity, contact = false }) {
    const foes = s.enemies.filter((e) => e.kind === 'unit' && !e.def.air && !e.house);
    if (!foes.length) return null;
    const aa = s.enemies.filter((e) => airReach(e.def, cls, min) > 0);
    const covered = (x, y) => {
      let hit = false;
      for (const a of aa) {
        if (dist(a.x, a.y, x, y) <= airReach(a.def, cls, min) + margin) {
          hit = true;
          const rec = this.seadTargets?.get(a.id);
          if (rec) rec.blocking = true;
        }
      }
      return hit;
    };
    const own = s.units.filter((u) => !u.def.air);
    const value = (e) => UNITS[e.type]?.cost.money ?? 0;
    let best = null;
    let bestV = low;
    for (const e of foes) {
      if (fx !== null && dist(fx, fy, e.x, e.y) > reach) continue;
      if (covered(e.x, e.y)) continue;
      const near = own.some((u) => dist(u.x, u.y, e.x, e.y) <= STRIKE_CONTACT_R);
      if (contact && !near && !s.own.some((b) => dist(b.x, b.y, e.x, e.y) <= GUN_HOME_R) && !this.nearCity(e.x, e.y)) continue;
      let v = 0;
      for (const f of foes) if (dist(f.x, f.y, e.x, e.y) <= STRIKE_CLUSTER_R) v += value(f);
      if (near) v *= STRIKE_CONTACT_MUL;
      if (v > bestV || (v === bestV && best && e.id < best.id)) {
        bestV = v;
        best = e;
      }
    }
    return best;
  },

  /**
   * Aufklärung (seit v5.83): eine U-2 (CITY.ai.reconMax) ab CITY.ai.reconFrom[Schwierigkeit] s, nur auf einem ganz freien Stellplatz
   * (sie belegt beide Plätze) und mit jetReserve Geld danach. Startbereit fliegt sie im Wechsel über die Konfliktzone und die gegnerische
   * Hauptstadt (seit „Aufklären und Luftschlag“ auch gesehene FOBs) und kreist dort; höchstens alle CITY.ai.reconEvery s ein Flug.
   */
  recon(s) {
    const g = this.game;
    const t = this.team;
    const A = CITY.ai;
    const from = A.reconFrom[this.difficulty];
    if (from == null || g.time < from) return;
    const ports = standsOf(g, t);
    const queued = ports.reduce((n, p) => n + p.queue.filter((e) => (e.unit ?? e) === 'u2').length, 0);
    const have = s.units.filter((u) => u.def.highAlt).length + queued;
    // Erst ein Kampfjet (Paket „Jets und Späher“): sonst kaufte sie mit dem Geld, auf das jets() spart, die etwas billigere U-2
    const fighters = s.units.filter((u) => u.def.jet && !u.def.highAlt && !(u.def.seats > 0)).length;
    if (!this.saveForJet && !this.cityMem.airportSave && have < A.reconMax && fighters > 0 && this.unitOk('u2') && g.teams[t].res.money >= UNITS.u2.cost.money + A.jetReserve) {
      const b = ports.filter((p) => p.queue.length < JET_QUEUE && freeSpace(g, p) >= UNITS.u2.standSlots && supplied(g, p)).sort((p, q) => p.queue.length - q.queue.length || p.id - q.id)[0];
      if (b && steelFor(g, t, 'u2')) g.issue(t, { type: 'train', buildingId: b.id, unit: 'u2' });
    }
    const ready = s.units.filter((u) => u.def.highAlt && u.parked && u.jet?.ready && u.order.type === 'idle');
    if (!ready.length || !this.once('recon', A.reconEvery)) return;
    // Reihum (Paket „Aufklären und Luftschlag“): Konfliktzone, nächste gegnerische Hauptstadt, gesehene gegnerische FOBs (nächste zur
    // Zone zuerst, höchstens RECON_FOBS); was die U-2 dort sieht, kann strikeTarget angreifen
    const foe = nearestOf(g.buildings.filter((b) => b.alive && b.built && b.type === 'fob' && b.main && b.team !== t), s.ax, s.ay); // die nächste gegnerische Hauptstadt
    const fobs = [...this.seenFobs.values()].filter((b) => b.alive && !b.main).sort((a, b) => dist(a.x, a.y, s.zone.x, s.zone.y) - dist(b.x, b.y, s.zone.x, s.zone.y) || a.id - b.id).slice(0, RECON_FOBS);
    const dests = [s.zone, ...(foe ? [foe] : []), ...fobs];
    this.reconIdx = ((this.reconIdx ?? -1) + 1) % dests.length;
    const dest = dests[this.reconIdx];
    g.issue(t, { type: 'move', ids: [ready[0].id], x: dest.x, y: dest.y });
  },

  /** Sammelpunkt: an der Zonen-FOB (Richtung Basis), sonst Richtung Zone vor der Hauptstadt. */
  gatherPoint(s) {
    if (s.zoneFob && s.zoneFob.built) {
      const v = unitVec(s.ax - s.zoneFob.x, s.ay - s.zoneFob.y);
      const p = this.highGround(s.zoneFob.x + v.x * ZONE_GATHER_DIST, s.zoneFob.y + v.y * ZONE_GATHER_DIST, GATHER_HIGH_R);
      return this.freeNear(p.x, p.y);
    }
    return this.freeNear(s.ax + s.dir.x * GATHER_DIST, s.ay + s.dir.y * GATHER_DIST);
  },

  /** Gegner (sichtbar) in der Nähe eines Punktes: Malus für FOB-Ziele. */
  danger(s, x, y) {
    return s.enemies.some((e) => dist(e.x, e.y, x, y) <= THREAT_DANGER) ? 2 : 0;
  },

  // ---- Verteidigung und Rückzug ---------------------------------------------------

  /** Gegner im Bauradius einer eigenen FOB: Kampfeinheiten in der Nähe greifen dort an. */
  defend(s) {
    if (!s.enemies.length) return;
    for (const f of s.builtFobs) {
      const near = s.enemies.filter((e) => dist(e.x, e.y, f.x, f.y) <= DEF_RANGE);
      if (!near.length) continue;
      const cx = near.reduce((a, e) => a + e.x, 0) / near.length;
      const cy = near.reduce((a, e) => a + e.y, 0) / near.length;
      const ids = s.combat
        .filter((u) => !u.house && !u.def.prone && (s.alarm || !this.hpRetreat.has(u.id)) && !this.inTransport(u) && u.order.type !== 'layMine' && dist(u.x, u.y, cx, cy) <= THREAT_RANGE) // Besatzer halten ihr Haus, Pioniere legen zu Ende, Scharfschützen bleiben in Stellung
        .filter((u) => !(u.order.type === 'attackMove' && dist(u.order.x, u.order.y, cx, cy) < DEFEND_NEAR))
        .filter((u) => u.order.type !== 'attack')
        .map((u) => u.id);
      if (ids.length) this.game.issue(this.team, { type: 'attackMove', ids, x: cx, y: cy, ...(ids.length >= 2 ? { formation: 'line' } : {}) });
    }
  },

  /** Einheit mit fast leerem Munitions- oder Treibstoffvorrat (Anteil < DRY)? Liefert 'mun', 'fuel' oder null. */
  dryKind(u) {
    if (u.def.ammoMax > 0 && u.ammo < DRY * u.def.ammoMax) return 'mun';
    if (u.def.fuelMax > 0 && u.fuel < DRY * u.def.fuelMax) return 'fuel';
    return null;
  },

  /**
   * Einheiten mit fast leerem Vorrat ziehen sich zur nächsten FOB (mit Vorrat) oder zum Versorger zurück;
   * schwer beschädigte teure Fahrzeuge (RETREAT_HP_VEH < RETREAT_HP) weichen zu Bergepanzer, Fabrikhalle oder FOB aus,
   * verwundete Infanterie (< RETREAT_INF_HP) zu Sanitäter oder Krankenhaus, bis RETREAT_HP_BACK erreicht ist.
   * Nicht bei Angriff auf die Basis.
   */
  retreat(s) {
    const g = this.game;
    const t = this.team;
    // Reparierte/geheilte oder gefallene Einheiten aus dem HP-Rückzug austragen
    const byId = new Map(s.units.map((u) => [u.id, u]));
    for (const id of [...this.hpRetreat]) {
      const u = byId.get(id);
      if (!u || !u.alive || u.hp / u.maxHp >= RETREAT_HP_BACK) this.hpRetreat.delete(id);
    }
    if (s.alarm) return;

    // 1. Vorrats-Rückzug (Munition / Treibstoff)
    if (s.builtFobs.length) {
      const groups = new Map(); // Zielschlüssel -> { x, y, ids }
      const supplyTrucks = s.trucks.filter((tr) => this.roles.get(tr.id) === 'vers');
      for (const u of s.combat) {
        if (this.inTransport(u)) continue;
        const k = this.dryKind(u);
        if (!k || u.order.type === 'move' || u.order.type === 'attack') continue;
        // wird dort, wo die Einheit steht, bereits nachgefüllt?
        if (s.builtFobs.some((f) => f.store[k] > RETREAT_MIN && dist(f.x, f.y, u.x, u.y) <= DEF_RANGE)) continue;
        const lorry = s.trucks.find((tr) => tr.cargo[k] > RETREAT_MIN && dist(tr.x, tr.y, u.x, u.y) <= BALANCE.logistics.truckSupplyRange);
        if (lorry) continue;
        let best = null;
        let bd = Infinity;
        for (const f of s.builtFobs) {
          const d = dist(f.x, f.y, u.x, u.y) + (f.store[k] >= RETREAT_AMPLE ? 0 : RETREAT_EMPTY_PEN);
          if (d < bd) {
            bd = d;
            best = { key: `f${f.id}`, x: f.x, y: f.y, fob: f };
          }
        }
        for (const tr of supplyTrucks) {
          if (tr.cargo[k] < RETREAT_AMPLE) continue;
          const d = dist(tr.x, tr.y, u.x, u.y);
          if (d < bd) {
            bd = d;
            best = { key: `t${tr.id}`, x: tr.x, y: tr.y, fob: null };
          }
        }
        if (!best) continue;
        if (!groups.has(best.key)) groups.set(best.key, { ...best, ids: [] });
        groups.get(best.key).ids.push(u.id);
      }
      for (const gr of groups.values()) {
        const p = gr.fob ? this.freeNear(gr.x + (this.rng.next() - 0.5) * RETREAT_SPREAD, gr.y + RETREAT_OFFSET) : { x: gr.x, y: gr.y };
        g.issue(t, { type: 'move', ids: gr.ids, x: p.x, y: p.y, ...(gr.ids.length >= 2 ? { formation: 'column' } : {}) });
      }
    }

    // 2. HP-Rückzug: teure Fahrzeuge (Bergepanzer / Fabrikhalle / FOB) und verwundete Infanterie (Sanitäter / Krankenhaus)
    const recoveries = s.units.filter((u) => u.type === 'recovery' && !u.house);
    const medics = s.units.filter((u) => u.type === 'medic' && !u.house);
    const { factories, hospitals } = cityCareBuildings(g, t);
    const vehTargets = recoveries.length || factories.length ? [...recoveries, ...factories] : s.builtFobs;
    const infTargets = [...medics, ...hospitals];
    const pickTarget = (u, list) => {
      let best = null;
      let bd = Infinity;
      for (const trg of list) {
        const d = dist(u.x, u.y, trg.x, trg.y);
        if (d < bd) {
          bd = d;
          best = trg;
        }
      }
      return best;
    };
    const sendRepair = (u, dest) => {
      if (u.fireTarget) g.issue(t, { type: 'mortarTarget', ids: [u.id] });
      // Fabrikhalle mit Werkstatt (Paket „Werkstatt“): auf einen freien Reparaturplatz fahren, dort geht es schneller
      if (dest.type === 'city' && !u.def.air && u.def.armor !== 'inf') {
        if (atWorkshop(g, dest, u)) {
          if (u.order.type === 'attack' || u.order.type === 'attackMove') g.issue(t, { type: 'stop', ids: [u.id] });
          return;
        }
        if (freeBays(g, dest) > 0 && g.issue(t, { type: 'workshop', ids: [u.id], buildingId: dest.id }).ok) return;
      }
      const near = dist(u.x, u.y, dest.x, dest.y) <= RETREAT_REPAIR_NEAR;
      if (near) {
        if (u.order.type === 'attack' || u.order.type === 'attackMove') g.issue(t, { type: 'stop', ids: [u.id] });
        return;
      }
      if (u.order.type === 'move' && dist(u.order.x, u.order.y, dest.x, dest.y) <= RETREAT_REPAIR_NEAR) return;
      const p = this.freeNear(dest.x, dest.y);
      g.issue(t, { type: 'move', ids: [u.id], x: p.x, y: p.y });
    };

    if (vehTargets.length) {
      for (const u of [...s.combat, ...s.artillery]) {
        if (u.house || this.inTransport(u) || !RETREAT_HP_VEH.includes(u.type)) continue;
        if (u.hp / u.maxHp < RETREAT_HP) this.hpRetreat.add(u.id);
        if (!this.hpRetreat.has(u.id)) continue;
        const dest = pickTarget(u, vehTargets);
        if (dest) sendRepair(u, dest);
      }
    }
    if (infTargets.length) {
      for (const u of s.combat) {
        if (u.house || this.inTransport(u) || u.def.armor !== 'inf' || u.def.hero) continue;
        if (u.hp / u.maxHp < RETREAT_INF_HP) this.hpRetreat.add(u.id);
        if (!this.hpRetreat.has(u.id)) continue;
        const dest = pickTarget(u, infTargets);
        if (dest) sendRepair(u, dest);
      }
    }
  },

  /**
   * Gruppen-Rückzug: Steht eine Gruppe im Feuer und ist die sichtbare Gegnerschaft dort mindestens FALLBACK_ODDS-mal so viel
   * wert, zieht die ganze Gruppe geschlossen Richtung Basis ab, statt einzeln zu fallen. Danach sperrt FALLBACK_HOLD die
   * Angriffsbefehle (army), damit sie sich sammelt und Nachschub dazustößt. Nicht bei Angriff auf die Basis.
   */
  fallBack(s) {
    const g = this.game;
    if (!this.cfg.fallback || s.alarm || !s.home || g.time < this.fallbackUntil || s.enemies.length < FALLBACK_MIN_FOES) return;
    const value = (u) => UNITS[u.type].cost.money || 0;
    const foes = s.enemies.filter((e) => e.def.range > 0);
    for (const u of s.combat) {
      if (u.order.type === 'move' || u.def.air) continue;
      const near = foes.filter((e) => dist(e.x, e.y, u.x, u.y) <= THREAT_RANGE);
      if (near.length < FALLBACK_MIN_FOES) continue;
      const cx = near.reduce((a, e) => a + e.x, 0) / near.length;
      const cy = near.reduce((a, e) => a + e.y, 0) / near.length;
      const mine = s.combat.filter((m) => !m.def.air && dist(m.x, m.y, cx, cy) <= THREAT_RANGE + FALLBACK_GROUP_EXTRA);
      const foeValue = near.reduce((a, e) => a + value(e), 0);
      const myValue = mine.reduce((a, m) => a + value(m), 0);
      if (foeValue < FALLBACK_ODDS * myValue) continue;
      const v = unitVec(s.ax - cx, s.ay - cy);
      const p = this.freeNear(cx + v.x * FALLBACK_DIST, cy + v.y * FALLBACK_DIST);
      g.issue(this.team, { type: 'move', ids: mine.map((m) => m.id), x: p.x, y: p.y, ...(mine.length >= 2 ? { formation: 'column' } : {}) });
      this.fallbackUntil = g.time + FALLBACK_HOLD;
      if (this.raid) this.raid = null;
      this.popSmoke(mine);
      return;
    }
  },

  /**
   * Zündet Nebelwerfer (Forschung log5) für bereite Bodenfahrzeuge (SMOKE_VEH_TYPES) und fliegende Hubschrauber aus `units`,
   * schwerstbeschädigte zuerst; meidet überlappende eigene Nebelwolken innerhalb RESEARCH.smoke.r.
   */
  popSmoke(units) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty === 'easy' || !hasUnlock(g, t, 'smoke')) return 0;
    const r = RESEARCH.smoke.r;
    const popped = [];
    const covered = (x, y) =>
      (g.smokes ?? []).some((sm) => sm.team === t && sm.until > g.time && dist(sm.x, sm.y, x, y) <= r) ||
      popped.some((p) => dist(p.x, p.y, x, y) <= r);
    const list = units
      .filter((u) => u.alive && !(u.abilityCd > 0) && (SMOKE_VEH_TYPES.includes(u.type) || (u.def.air && !u.def.jet && u.heli?.phase !== 'landed')))
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id);
    let count = 0;
    for (const u of list) {
      if (covered(u.x, u.y)) continue;
      if (g.issue(t, { type: 'smoke', ids: [u.id] }).ok) {
        popped.push({ x: u.x, y: u.y });
        count++;
      }
    }
    return count;
  },

  /**
   * Forschungs-Fähigkeiten (Paket „KI-Fähigkeiten“, Normal und Schwer):
   * 1. Nebelwerfer (log5): Bodenfahrzeuge (SMOKE_VEH_TYPES) und fliegende Hubschrauber werfen Nebel bei aktivem Beschuss
   *    (u.lastHitTime > g.time - SMOKE_HIT_WINDOW) unter SMOKE_HP, im Rückzug (fallbackUntil) unter Beschuss oder im Nahkontakt
   *    mit schwerem gegnerischem Feuer (mindestens SMOKE_HEAVY_FOES bewaffnete Gegner innerhalb SMOKE_CLOSE_R).
   * 2. Minenleger (log7): untätige Baufahrzeuge nahe einer vorderen FOB (ENG_MINE_FOB_R) oder einer Straßenzufahrt Richtung
   *    Zone/Gegner (ENG_MINE_ROAD_R, abseits Hauptstadt/Korridor) legen Forschungs-Minen bis RESEARCH.mine.max.
   */
  useAbilities(s) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty === 'easy') return;
    if (hasUnlock(g, t, 'smoke')) {
      const armedFoes = s.enemies.filter((e) => e.def.range > 0);
      const retreating = g.time < this.fallbackUntil;
      const needSmoke = s.units.filter((u) => {
        if (u.abilityCd > 0) return false;
        const okType = SMOKE_VEH_TYPES.includes(u.type) || (u.def.air && !u.def.jet && u.heli?.phase !== 'landed');
        if (!okType) return false;
        const takingFire = u.lastHitTime > g.time - SMOKE_HIT_WINDOW;
        if (takingFire && (u.hp < u.maxHp * SMOKE_HP || retreating)) return true;
        const closeFoes = armedFoes.filter((e) => dist(e.x, e.y, u.x, u.y) <= SMOKE_CLOSE_R).length;
        return closeFoes >= SMOKE_HEAVY_FOES;
      });
      if (needSmoke.length) this.popSmoke(needSmoke);
    }
    if (hasUnlock(g, t, 'mines')) {
      const maxMines = RESEARCH.mine.max;
      let active = (g.mines ?? []).filter((m) => m.team === t).length;
      if (active >= maxMines) return;
      const frontFobs = s.builtFobs.filter((f) => !f.main);
      const dropped = [];
      const tooClose = (x, y) =>
        (g.mines ?? []).some((m) => m.team === t && dist(m.x, m.y, x, y) < ENG_MINE_SPACE) ||
        dropped.some((p) => dist(p.x, p.y, x, y) < ENG_MINE_SPACE);
      for (const u of s.engineers) {
        if (active >= maxMines) break;
        if (u.order.type !== 'idle' || u.abilityCd > 0) continue;
        if (this.inCorridor(u.x, u.y)) continue;
        if (s.home && dist(u.x, u.y, s.home.x, s.home.y) < ENG_MINE_HOME_CLEAR) continue;
        if (tooClose(u.x, u.y)) continue;
        const nearFrontFob = frontFobs.some((f) => dist(u.x, u.y, f.x, f.y) <= ENG_MINE_FOB_R);
        const forward = (u.x - s.ax) * s.dir.x + (u.y - s.ay) * s.dir.y > 0;
        const nearRoad = forward && !!nearestRoad(g, u.x, u.y, ENG_MINE_ROAD_R);
        if (!nearFrontFob && !nearRoad) continue;
        if (!this.once(`engMine${u.id}`, ENG_MINE_EVERY)) continue;
        if (g.issue(t, { type: 'mine', ids: [u.id] }).ok) {
          dropped.push({ x: u.x, y: u.y });
          active++;
        }
      }
    }
  },

  /**
   * Frontanker für die Artillerie (Paket „KI-Artillerie an der Front“): bei Basis-Alarm die Angreifer an der Hauptstadt;
   * sonst (mit eigenen Feldtruppen) in der Eroberung die umkämpfte Flagge (oder sichtbare Gegner dort / nächstes Flaggenziel),
   * klassisch sichtbare gegnerische Bodentruppen oder besetzte Häuser in/nahe der Zone, sonst Gegner bei den Feldtruppen,
   * sonst die Zone bzw. die vorderste Hälfte der Feldtruppen. Ohne Feldtruppen: null (Artillerie bleibt bei der Basisarmee).
   */
  artilleryAnchor(s) {
    const g = this.game;
    const t = this.team;
    const avg = (list) => ({
      x: list.reduce((a, e) => a + e.x, 0) / list.length,
      y: list.reduce((a, e) => a + e.y, 0) / list.length,
    });
    const groundFoes = s.enemies.filter((e) => !e.def.air && !e.house);
    if (s.alarm) {
      const nearHome = groundFoes.filter((e) => dist(e.x, e.y, s.ax, s.ay) <= DEF_RANGE);
      if (nearHome.length) return avg(nearHome);
    }
    const field = s.combat.filter((u) => !u.def.air && !u.house && dist(u.x, u.y, s.ax, s.ay) > GATHER_DIST * FIELD_MUL);
    if (!field.length) {
      // Zwischen zwei Wellen nicht bis zur Hauptstadt zurückfahren, wenn bereits eine vorgeschobene FOB steht
      const fwd = s.builtFobs.filter((f) => f !== s.home).sort((a, b) => dist(a.x, a.y, s.zone.x, s.zone.y) - dist(b.x, b.y, s.zone.x, s.zone.y))[0];
      return fwd ? { x: fwd.x, y: fwd.y } : null;
    }

    if (g.conquest) {
      let bestFlag = null;
      let bestAct = -1;
      for (const f of g.conquest.flags) {
        const foes = f.counts.reduce((n, c, i) => (i === t ? n : n + c), 0);
        const own = f.counts[t] ?? 0;
        if (!f.contested && !(own > 0 && foes > 0)) continue;
        const act = own + foes;
        if (act > bestAct || (act === bestAct && bestFlag && dist(f.x, f.y, s.ax, s.ay) < dist(bestFlag.x, bestFlag.y, s.ax, s.ay))) {
          bestAct = act;
          bestFlag = f;
        }
      }
      if (bestFlag) {
        const atFlag = groundFoes.filter((e) => dist(e.x, e.y, bestFlag.x, bestFlag.y) <= g.conquest.size);
        return atFlag.length ? avg(atFlag) : { x: bestFlag.x, y: bestFlag.y };
      }
      const engaged = groundFoes.filter((e) => field.some((u) => dist(u.x, u.y, e.x, e.y) <= ART_ENGAGE_R));
      if (engaged.length) return avg(engaged);
      const goal = this.flagTarget(s.ax, s.ay);
      if (goal) return { x: goal.x, y: goal.y };
    } else {
      const z = s.zone;
      const inFront = groundFoes.filter((e) => dist(e.x, e.y, z.x, z.y) <= z.r + ART_ZONE_PAD);
      if (inFront.length) return avg(inFront);
      const foeHouses = (g.houses ?? []).filter(
        (h) => h.alive && h.team >= 0 && h.team !== t && h.occupants.length > 0 && g.sees(t, h) && dist(h.x, h.y, z.x, z.y) <= z.r + ART_ZONE_PAD,
      );
      if (foeHouses.length) return avg(foeHouses);
      const engaged = groundFoes.filter((e) => field.some((u) => dist(u.x, u.y, e.x, e.y) <= ART_ENGAGE_R));
      if (engaged.length) return avg(engaged);
      if (field.some((u) => dist(u.x, u.y, z.x, z.y) <= z.r + ART_ZONE_PAD)) return { x: z.x, y: z.y };
    }

    const sorted = field.slice().sort((a, b) => dist(b.x, b.y, s.ax, s.ay) - dist(a.x, a.y, s.ax, s.ay));
    return avg(sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.5))));
  },

  /** Rückzugsrichtung vom Frontanker aus: zur nächsten eigenen fertigen FOB auf der eigenen Seite, sonst zur Hauptstadt. */
  artilleryBackDir(s, anchor) {
    const toHomeX = s.ax - anchor.x;
    const toHomeY = s.ay - anchor.y;
    let best = null;
    let bestD = Infinity;
    for (const f of s.builtFobs) {
      const d = dist(f.x, f.y, anchor.x, anchor.y);
      if (d < ART_FOB_MIN) continue;
      if ((f.x - anchor.x) * toHomeX + (f.y - anchor.y) * toHomeY <= 0) continue;
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    if (best) return unitVec(best.x - anchor.x, best.y - anchor.y);
    if (Math.hypot(toHomeX, toHomeY) >= ART_FOB_MIN) return unitVec(toHomeX, toHomeY);
    return { x: -s.dir.x, y: -s.dir.y };
  },

  /** Gefahrenabstand (px) einer Artillerie-Einheit gegen nahe gegnerische Bodeneinheiten (streng über minRange). */
  artilleryDanger(u) {
    return Math.max((u.def.minRange ?? 0) + ART_DANGER_PAD, ART_DANGER_MIN);
  },

  /**
   * Artillerie (Mörsertrupp, Panzerhaubitze, Raketenwerfer; neu in „KI-Artillerie an der Front“): bezieht je eigener
   * Waffenreichweite (ART_RANGE_SHARE × Reichweite, streng über minRange + ART_MIN_MARGIN) Stellung hinter dem Frontanker
   * Richtung nächste eigene FOB. Kommen gegnerische Bodeneinheiten unter den Gefahrenabstand, zieht sie sofort zurück.
   */
  artillery(s) {
    if (!s.artillery.length) return;
    const g = this.game;
    const groundFoes = s.enemies.filter((e) => !e.def.air && !e.house);
    const anchor = this.artilleryAnchor(s);
    const back = anchor ? this.artilleryBackDir(s, anchor) : null;
    let fallback = null;
    if (!anchor) {
      const pts = s.combat.filter((u) => !u.house);
      if (pts.length) {
        const cx = pts.reduce((a, u) => a + u.x, 0) / pts.length;
        const cy = pts.reduce((a, u) => a + u.y, 0) / pts.length;
        const f = this.nearestBuilt(s, cx, cy);
        const v = f ? unitVec(f.x - cx, f.y - cy) : { x: -s.dir.x, y: -s.dir.y };
        fallback = { x: cx + v.x * ART_BEHIND, y: cy + v.y * ART_BEHIND };
      } else {
        fallback = { x: s.ax + s.dir.x * ART_BEHIND, y: s.ay + s.dir.y * ART_BEHIND };
      }
    }
    s.artillery.forEach((u, k) => {
      if (!s.alarm && this.hpRetreat.has(u.id)) return;
      const dangerR = this.artilleryDanger(u);
      const close = groundFoes.filter((e) => dist(e.x, e.y, u.x, u.y) <= dangerR);
      if (close.length) {
        if (!this.once(`artFlee${u.id}`, ART_FLEE_EVERY)) return;
        const tx = close.reduce((a, e) => a + e.x, 0) / close.length;
        const ty = close.reduce((a, e) => a + e.y, 0) / close.length;
        const away = unitVec(u.x - tx, u.y - ty);
        const home = unitVec(s.ax - u.x, s.ay - u.y);
        const dir = unitVec(away.x + home.x * 0.5, away.y + home.y * 0.5);
        const q = this.freeNear(u.x + dir.x * ART_RETREAT_STEP, u.y + dir.y * ART_RETREAT_STEP);
        g.issue(this.team, { type: 'move', ids: [u.id], x: q.x, y: q.y });
        return;
      }
      if (u.order.type === 'attack' || u.order.type === 'shellRoad' || u.order.type === 'attackProp' || u.fireTarget) return;
      let p;
      let near = ART_NEAR;
      if (anchor) {
        const maxR = u.def.range * rangeMul(g, u);
        const minR = u.def.minRange ?? 0;
        const standoff = Math.min(maxR - ART_MIN_MARGIN, Math.max(minR + ART_MIN_MARGIN, maxR * ART_RANGE_SHARE));
        p = { x: anchor.x + back.x * standoff, y: anchor.y + back.y * standoff };
        near = Math.min(ART_NEAR, (maxR - standoff) * 0.5);
      } else {
        p = fallback;
      }
      const q = this.freeNear(
        p.x + (k % ART_COLS) * ART_SPACING - ((ART_COLS - 1) / 2) * ART_SPACING,
        p.y + Math.floor(k / ART_COLS) * ART_SPACING,
      );
      if (dist(u.x, u.y, q.x, q.y) <= near || !this.once(`art${u.id}`, ART_EVERY)) return;
      g.issue(this.team, { type: 'move', ids: [u.id], x: q.x, y: q.y });
    });
  },

  /**
   * Zielwahl für alle indirekten Artillerie-Einheiten (Mörsertrupp, Panzerhaubitze, Raketenwerfer; Paket „KI-Artillerie an der Front“,
   * erweitert um SEAD-Vorrang in „KI-Aufklärung und SEAD“): alle ARTY_FIRE_EVERY s wählt jede Einheit ein Ziel in Reichweite:
   * 1. gesichtete/gemerkte gegnerische Flugabwehr (SEAD: blockierend zuerst, dann SEAD_PRIO, dann Entfernung),
   * 2. gegnerische Bodengruppen (wertgewichtet: ≥ ARTY_VEH_GROUP Fahrzeuge oder ≥ ARTY_GROUP Einheiten im Umkreis ARTY_GROUP_R),
   * 3. vom Gegner besetzte gesehene Häuser (game.houses, meiste Besatzer zuerst),
   * 4. gesehene gegnerische Artillerie / Flugabwehr (ARTY_HV_TYPES) sowie Verteidigungsgebäude und FOBs (ARTY_DEF_BLDGS), sonst übrige Gebäude.
   * Kein Ziel oder nahe Bodenbedrohung: fireTarget löschen, damit die Einheit wieder verlegt bzw. ausweicht.
   */
  artilleryFire(s) {
    const guns = s.artillery.filter((u) => ARTY_FIRE_TYPES.includes(u.type) && (s.alarm || !this.hpRetreat.has(u.id)));
    if (!guns.length || !this.once('artFire', ARTY_FIRE_EVERY)) return;
    this.updateSead(s);
    const t = this.team;
    const g = this.game;
    const foes = s.enemies.filter((e) => !e.def.air && !e.house);
    const value = (e) => UNITS[e.type]?.cost.money ?? 0;
    const seadList = [...(this.seadTargets?.values() ?? [])];

    const groups = [];
    for (const e of foes) {
      let n = 0;
      let veh = 0;
      let val = 0;
      for (const f of foes) {
        if (dist(e.x, e.y, f.x, f.y) <= ARTY_GROUP_R) {
          n++;
          if (f.def.armor !== 'inf') veh++;
          val += value(f);
        }
      }
      if (veh >= ARTY_VEH_GROUP || n >= ARTY_GROUP) groups.push({ x: e.x, y: e.y, val, n });
    }

    const houses = (g.houses ?? []).filter((h) => h.alive && h.team >= 0 && h.team !== t && h.occupants.length > 0 && g.sees(t, h));
    const hvUnits = foes.filter((e) => e.def.indirect || ARTY_HV_TYPES.includes(e.type));
    const blds = g.buildings.filter((b) => b.alive && b.built && b.team !== t && g.sees(t, b));
    const defBlds = blds.filter((b) => ARTY_DEF_BLDGS.includes(b.type));
    const otherBlds = blds.filter((b) => !ARTY_DEF_BLDGS.includes(b.type));

    for (const u of guns) {
      const dangerR = this.artilleryDanger(u);
      if (foes.some((e) => dist(e.x, e.y, u.x, u.y) <= dangerR)) {
        if (u.fireTarget) g.issue(t, { type: 'mortarTarget', ids: [u.id] });
        continue;
      }
      const maxR = u.def.range * rangeMul(g, u);
      const minR = u.def.minRange ?? 0;
      const inReach = (x, y) => {
        const d = dist(u.x, u.y, x, y);
        return d <= maxR && d >= minR;
      };

      let best = null;
      if (seadList.length) {
        let bestBlock = -1;
        let bestPrio = Infinity;
        let bestD = Infinity;
        for (const a of seadList) {
          if (!inReach(a.x, a.y)) continue;
          const blk = a.blocking ? 1 : 0;
          const prio = SEAD_PRIO[a.type] ?? Infinity;
          const d = dist(u.x, u.y, a.x, a.y);
          if (blk > bestBlock || (blk === bestBlock && (prio < bestPrio || (prio === bestPrio && d < bestD)))) {
            best = a;
            bestBlock = blk;
            bestPrio = prio;
            bestD = d;
          }
        }
      }
      if (!best) {
        for (const p of groups) {
          if (!inReach(p.x, p.y)) continue;
          if (!best || p.val > best.val || (p.val === best.val && p.n > best.n)) best = p;
        }
      }
      if (!best) {
        let bestOcc = 0;
        let bestD = Infinity;
        for (const h of houses) {
          if (!inReach(h.x, h.y)) continue;
          const occ = h.occupants.length;
          const d = dist(u.x, u.y, h.x, h.y);
          if (occ > bestOcc || (occ === bestOcc && d < bestD)) {
            best = h;
            bestOcc = occ;
            bestD = d;
          }
        }
      }
      if (!best) {
        let bestD = Infinity;
        for (const e of [...hvUnits, ...defBlds]) {
          const d = dist(u.x, u.y, e.x, e.y);
          if (d < bestD && inReach(e.x, e.y)) {
            best = e;
            bestD = d;
          }
        }
      }
      if (!best) {
        let bestD = Infinity;
        for (const b of otherBlds) {
          const d = dist(u.x, u.y, b.x, b.y);
          if (d < bestD && inReach(b.x, b.y)) {
            best = b;
            bestD = d;
          }
        }
      }

      if (best) {
        if (u.order.type === 'shellRoad' || u.order.type === 'attackProp') g.issue(t, { type: 'stop', ids: [u.id] });
        if (!u.fireTarget || dist(u.fireTarget.x, u.fireTarget.y, best.x, best.y) >= 1) {
          g.issue(t, { type: 'mortarTarget', ids: [u.id], x: best.x, y: best.y });
        }
      } else if (u.fireTarget) {
        g.issue(t, { type: 'mortarTarget', ids: [u.id] });
      }
    }
  },

  /**
   * Straßenkrieg per Artillerie (Paket „KI-Pioniertechnik und Straßenkrieg“, nur Schwer): wenn erkundete hochwertige gegnerische
   * Stadtstraßen (Verbindung von Werken/Ausbildern zur Hauptstadt) in Reichweite einer freien Panzerhaubitze oder eines
   * Raketenwerfers ohne dringende Kampfziele liegen, erteilt die KI `shellRoad`.
   */
  shellEnemyRoads(s) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty !== 'hard' || !this.once('shellRoad', ROAD_SHELL_EVERY)) return;
    const foes = s.enemies.filter((e) => !e.def.air && !e.house);
    const guns = s.artillery.filter(
      (u) =>
        ROAD_SHELL_ARTY_TYPES.includes(u.type) &&
        u.order.type === 'idle' &&
        !u.fireTarget &&
        !this.dryKind(u) &&
        (s.alarm || !this.hpRetreat.has(u.id)) &&
        !foes.some((e) => dist(e.x, e.y, u.x, u.y) <= this.artilleryDanger(u)),
    );
    if (!guns.length) return;
    for (const u of guns) {
      const w = roadWeapon(u);
      if (!w || w.rounds <= 0) continue;
      const road = pickEnemyRoad(g, t, { x: u.x, y: u.y, minR: w.spec.minRange ?? 0, maxR: w.spec.range * CITY.roadWar.rangeMul });
      if (road) g.issue(t, { type: 'shellRoad', ids: [u.id], c0: road.c, r0: road.r, c1: road.c, r1: road.r });
    }
  },

  /**
   * Gegnerische Feldstellungen räumen (Paket „KI-Pioniertechnik und Straßenkrieg“, Normal & Schwer): gesichtete feindliche
   * Feldstellungen (`sandbag_nest`, `hesco`, `jersey`), die feindliche Infanterie decken oder eigene Fahrzeugwege blockieren,
   * werden von nahen Panzern oder freier Artillerie in Reichweite per `attackProp` zerstört.
   */
  clearEnemyProps(s) {
    const g = this.game;
    const t = this.team;
    const props = g.map.props;
    if (this.difficulty === 'easy' || !props?.length || !this.once('attackProp', PROP_FIRE_EVERY)) return;
    const foeInf = s.enemies.filter((e) => !e.def.air && !e.house && e.def.armor === 'inf');
    const foes = s.enemies.filter((e) => !e.def.air && !e.house);
    const ownVeh = s.combat.filter((u) => !u.def.air && !u.house && u.def.armor !== 'inf');
    const targets = [];
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (!p.built || p.team == null || p.team < 0 || p.team === t) continue;
      if (!PROP_FIRE_KINDS.includes(p.kind)) continue;
      if (stateOf(g.propSt[i]) !== PROP_STATE.ok) continue;
      if (!g.isVisible(t, p.x, p.y)) continue;
      if (g.conquest && g.mode.locked(g, t, p.x, p.y)) continue;
      const K = PROPS.kinds[p.kind];
      if (!K || K.target === false) continue;
      const shieldsInf = foeInf.some((e) => dist(e.x, e.y, p.x, p.y) <= PROP_FIRE_INF_R);
      const blocksVeh = ownVeh.some((v) => dist(v.x, v.y, p.x, p.y) <= PROP_FIRE_VEH_R);
      if (!shieldsInf && !blocksVeh) continue;
      targets.push({ i, p, armor: K.armor, prio: shieldsInf ? 0 : 1 });
    }
    if (!targets.length) return;
    targets.sort((a, b) => a.prio - b.prio || dist(a.p.x, a.p.y, s.zone.x, s.zone.y) - dist(b.p.x, b.p.y, s.zone.x, s.zone.y) || a.i - b.i);

    const raiding = this.raid ? this.raid.ids : null;
    const tanks = s.combat.filter(
      (u) =>
        PROP_FIRE_UNITS.includes(u.type) &&
        !u.house &&
        !this.dryKind(u) &&
        (s.alarm || !this.hpRetreat.has(u.id)) &&
        !(raiding && raiding.has(u.id)) &&
        (u.order.type === 'idle' || u.order.type === 'attackMove'),
    );
    const arty = s.artillery.filter(
      (u) =>
        PROP_FIRE_UNITS.includes(u.type) &&
        u.order.type === 'idle' &&
        !u.fireTarget &&
        !this.dryKind(u) &&
        (s.alarm || !this.hpRetreat.has(u.id)) &&
        !foes.some((e) => dist(e.x, e.y, u.x, u.y) <= this.artilleryDanger(u)),
    );
    const pool = [...tanks, ...arty];
    if (!pool.length) return;
    const assigned = new Set();

    for (const tg of targets) {
      const already = s.units.filter((u) => u.order.type === 'attackProp' && u.order.prop === tg.i).length;
      const need = PROP_FIRE_MAX - already;
      if (need <= 0) continue;
      const near = pool
        .filter((u) => {
          if (assigned.has(u.id)) return false;
          const w = propWeapon(u, tg.armor);
          if (!w) return false;
          const d = dist(u.x, u.y, tg.p.x, tg.p.y);
          const maxR = w.spec.range * rangeMul(g, u);
          if (u.def.indirect) return d <= maxR && d >= (w.spec.minRange ?? 0);
          return d <= Math.max(PROP_FIRE_RANGE, maxR);
        })
        .sort((a, b) => dist(a.x, a.y, tg.p.x, tg.p.y) - dist(b.x, b.y, tg.p.x, tg.p.y) || a.id - b.id)
        .slice(0, need);
      if (!near.length) continue;
      const ids = near.map((u) => u.id);
      if (g.issue(t, { type: 'attackProp', ids, x: tg.p.x, y: tg.p.y }).ok) {
        for (const id of ids) assigned.add(id);
      }
    }
  },

  // ---- Armee -----------------------------------------------------------------------

  /** Sammelpunkte setzen (Produktionsgebäude), neu nur wenn sich der Sammelpunkt deutlich verschoben hat. */
  rally(s) {
    if (!s.home) return;
    const gp = this.gatherPoint(s);
    for (const b of s.producers) {
      if (!b.built || !b.produces.length) continue;
      const prev = this.rallyAt.get(b.id);
      if (prev && dist(prev.x, prev.y, gp.x, gp.y) < RALLY_MOVE) continue;
      this.rallyAt.set(b.id, gp);
      this.game.issue(this.team, { type: 'rally', buildingId: b.id, x: gp.x, y: gp.y });
    }
  },

  /**
   * Angriff, sobald die Summe der idle Kampfeinheiten (Geldwert) die Schwelle erreicht
   * (bei unbesetzter Zone schon ab 60 %). Nicht zu Hause stehende Einheiten folgen dem Befehl.
   * Einheiten mit fast leerem Vorrat bleiben zum Nachfüllen zurück.
   * In der Zone stehende Einheiten verteilen sich auf einem Kreis (r 400) statt im Zentrum zu klumpen.
   * Ein Fünftel der ausrückenden Gruppe (ab 5 Einheiten) bleibt als Reserve an der Hauptstadt.
   */
  /**
   * Sicherheit eines unbewaffneten Aufklärers (Späher, Drohne; Paket „Jets und Späher“): unter SCOUT_HP Trefferpunkten landet er am
   * eigenen Heliport (dort wird er repariert) und startet erst ab SCOUT_HP_BACK wieder; steht er in Reichweite einer gesehenen Waffe
   * gegen Luftziele (plus SCOUT_MARGIN), weicht er Richtung Hauptstadt aus. true, wenn damit ein Befehl gegeben ist (oder er wartet).
   */
  airSafety(s, u, key) {
    const g = this.game;
    const hp = u.hp / u.maxHp;
    const pad = u.heli ? g.getEntity(u.heli.home) : null;
    if (pad?.alive && (hp < SCOUT_HP || (this[`${key}Hurt`] && hp < SCOUT_HP_BACK))) {
      this[`${key}Hurt`] = true;
      if (u.heli.phase === 'air' && u.order.type !== 'land' && this.once(`${key}-pad`, SCOUT_HOME_EVERY)) g.issue(this.team, { type: 'land', ids: [u.id], airportId: pad.id });
      return true;
    }
    this[`${key}Hurt`] = false;
    if (!this.threatAt(s, u.x, u.y)) return false;
    const p = this.safeSpot(s, u.x, u.y);
    if (this.once(`${key}-flee`, SCOUT_FLEE_EVERY)) g.issue(this.team, { type: 'move', ids: [u.id], x: p.x, y: p.y });
    return true;
  },

  /** Steht (x, y) in Reichweite einer gesehenen gegnerischen Waffe gegen Luftziele (plus SCOUT_MARGIN)? */
  threatAt(s, x, y) {
    return s.enemies.some((e) => {
      const r = airReach(e.def);
      return r > 0 && dist(e.x, e.y, x, y) <= r + SCOUT_MARGIN;
    });
  },

  /** Punkt auf dem Weg von (x, y) zur eigenen Hauptstadt, je SCOUT_STEP px zurück, bis keine gesehene Flugabwehr ihn erreicht. */
  safeSpot(s, x, y) {
    const v = unitVec(s.ax - x, s.ay - y);
    const far = dist(x, y, s.ax, s.ay);
    for (let d = 0; d < far; d += SCOUT_STEP) {
      const px = x + v.x * d;
      const py = y + v.y * d;
      if (!this.threatAt(s, px, py)) return { x: px, y: py };
    }
    return { x: s.ax, y: s.ay };
  },

  /**
   * Heimflug zum Auftanken für Späher und Aufklärungsdrohne (Paket „KI-Heliports und Kampfhubschrauber“): hat der eigene Heliport
   * einen Kerosintank mit Bestand im Versorgungsradius (supplier), landet das Luftfahrzeug sauber dort; sonst Flug zur Hauptstadt.
   */
  returnHeliFuel(s, u, key, every) {
    const g = this.game;
    const pad = u.heli ? g.getEntity(u.heli.home) : null;
    if (pad?.alive && supplier(g, pad, KIND_ID.ktank)) {
      if (u.heli.phase === 'air' && u.order.type !== 'land' && this.once(key, every)) {
        g.issue(this.team, { type: 'land', ids: [u.id], airportId: pad.id });
      }
      return;
    }
    if (this.once(key, every)) g.issue(this.team, { type: 'move', ids: [u.id], x: s.ax, y: s.ay });
  },

  /**
   * Aktive Patrouillenroute für Späher (`scout`) und Aufklärungsdrohne (`drone`) (Paket „KI-Aufklärung und SEAD“):
   * - Eroberung: umkämpfte, gegnerische und neutrale Flaggen (ungesperrt), nach geraden/ungeraden Indizes auf Späher und Drohne aufgeteilt.
   * - Klassisch: Zonenmitte-Gegnerseite, linke Flanke, rechte Flanke sowie Blick in den gegnerischen Anmarsch-/FOB-Korridor;
   *   Späher und Drohne fliegen gegengleiche Reihenfolgen und seitlich versetzte Korridorpunkte, damit sie nicht überlappen.
   */
  patrolRoute(s, key) {
    const g = this.game;
    const t = this.team;
    const W = BALANCE.map.width;
    const H = BALANCE.map.height;
    const clamp = (x, y) => ({
      x: Math.min(Math.max(x, PATROL_MARGIN), W - PATROL_MARGIN),
      y: Math.min(Math.max(y, PATROL_MARGIN), H - PATROL_MARGIN),
    });
    if (g.conquest) {
      const unlocked = g.conquest.flags.filter((f) => !g.mode.locked(g, t, f.x, f.y));
      const active = unlocked.filter((f) => f.contested || f.owner !== t);
      const rank = (f) => (f.contested ? 0 : f.owner >= 0 ? 1 : 2);
      const pool = (active.length ? active : unlocked).slice().sort(
        (a, b) => rank(a) - rank(b) || dist(a.x, a.y, s.ax, s.ay) - dist(b.x, b.y, s.ax, s.ay) || a.id - b.id,
      );
      const parity = key === 'drone' ? 1 : 0;
      const mine = pool.length >= 2 ? pool.filter((_, i) => i % 2 === parity) : pool;
      return mine.map((f) => clamp(f.x, f.y));
    }
    const z = s.zone;
    const foe = g.foeSpawn(t);
    const v = unitVec(foe.x - z.x, foe.y - z.y);
    const px = -v.y;
    const py = v.x;
    const centerFar = clamp(z.x + v.x * z.r * SCOUT_EDGE, z.y + v.y * z.r * SCOUT_EDGE);
    const leftFlank = clamp(
      z.x + v.x * z.r * PATROL_FLANK_FWD + px * z.r * PATROL_FLANK_LAT,
      z.y + v.y * z.r * PATROL_FLANK_FWD + py * z.r * PATROL_FLANK_LAT,
    );
    const rightFlank = clamp(
      z.x + v.x * z.r * PATROL_FLANK_FWD - px * z.r * PATROL_FLANK_LAT,
      z.y + v.y * z.r * PATROL_FLANK_FWD - py * z.r * PATROL_FLANK_LAT,
    );
    const outerFobs = [...this.seenFobs.values()]
      .filter((b) => b.alive && !b.main)
      .sort((a, b) => dist(a.x, a.y, z.x, z.y) - dist(b.x, b.y, z.x, z.y) || a.id - b.id);
    const peekSign = key === 'drone' ? -1 : 1;
    const fobPeek = outerFobs[key === 'drone' && outerFobs.length > 1 ? 1 : 0];
    let peek;
    if (fobPeek) {
      const fv = unitVec(s.ax - fobPeek.x, s.ay - fobPeek.y);
      peek = clamp(fobPeek.x + fv.x * PATROL_FOB_STANDOFF, fobPeek.y + fv.y * PATROL_FOB_STANDOFF);
    } else {
      peek = clamp(
        z.x + v.x * z.r * PATROL_PEEK_FWD + px * peekSign * z.r * PATROL_PEEK_LAT,
        z.y + v.y * z.r * PATROL_PEEK_FWD + py * peekSign * z.r * PATROL_PEEK_LAT,
      );
    }
    if (key === 'drone') return [rightFlank, peek, leftFlank, centerFar];
    return [centerFar, leftFlank, peek, rightFlank];
  },

  /** Fliegt die Patrouillenroute für `u` (`key` = `'scout'` | `'drone'`) unter Wahrung von `safeSpot()` ab und schaltet bei Ankunft/Timeout weiter. */
  patrolFly(s, u, key) {
    const g = this.game;
    const wps = this.patrolRoute(s, key);
    if (!wps.length) return;
    const idxKey = `${key}PatrolIdx`;
    const sinceKey = `${key}PatrolSince`;
    let idx = (this[idxKey] ?? 0) % wps.length;
    let p = this.safeSpot(s, wps[idx].x, wps[idx].y);
    const arrived = dist(u.x, u.y, p.x, p.y) <= PATROL_ARRIVE;
    const timedOut = this[sinceKey] > 0 && g.time - this[sinceKey] >= PATROL_HOLD;
    if (wps.length > 1 && (arrived || timedOut)) {
      idx = (idx + 1) % wps.length;
      this[idxKey] = idx;
      this[sinceKey] = g.time;
      p = this.safeSpot(s, wps[idx].x, wps[idx].y);
    } else if (!this[sinceKey]) {
      this[sinceKey] = g.time;
    }
    if (dist(u.x, u.y, p.x, p.y) > SCOUT_MOVE && this.once(`${key}-go`, SCOUT_EVERY)) {
      g.issue(this.team, { type: 'move', ids: [u.id], x: p.x, y: p.y });
    }
  },

  /**
   * Späher (Little Bird, unbewaffnet): fliegt eine aktive Patrouillenroute (patrolRoute / patrolFly; klassisch Zonenmitte, Flanken,
   * gegnerischer Anmarsch-/FOB-Korridor; Eroberung eigene Flaggenhälfte), weicht Flugabwehr aus (airSafety / safeSpot) und tankt heim.
   */
  scout(s) {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.scout) return;
    const bird = s.units.find((u) => u.type === 'littlebird');
    if (!bird) {
      this.saveForScout = false;
      // schlechte Sicht (Regen, Schnee): der Späher ist mehr wert und kommt früher
      const bad = this.cfg.weather && weatherSight(g) < WX_SCOUT_SIGHT;
      const minArmy = bad ? WX_SCOUT_ARMY : SCOUT_MIN_ARMY;
      if (!s.home || s.combat.length < minArmy || g.time < (bad ? WX_SCOUT_FROM : SCOUT_FROM) || this.queued(s, 'littlebird')) return;
      if (!s.producers.some((b) => b.produces.includes('littlebird'))) return; // Stadt ohne Heliport: kein Späher, nicht dafür sparen
      if (!this.unitOk('littlebird')) return; // noch nicht erforscht: nicht dafür sparen
      if (this.saveForJet || this.cityMem.airportSave) return; // Sparen auf den nächsten Jet oder die Bahn geht vor (Paket „Jets und Späher“ / „KI-Sparlogik“)
      if (g.teams[t].res.money < SCOUT_MONEY) {
        this.saveForScout = true; // produce spart, bis der Späher bezahlbar ist
        return;
      }
      const b = this.pickProducer(s, 'littlebird', BALANCE.queueMax - 1, false);
      if (b) g.issue(t, { type: 'train', buildingId: b.id, unit: 'littlebird' });
      return;
    }
    const fuel = bird.fuel / bird.def.fuelMax;
    if (fuel < SCOUT_FUEL || (this.scoutHome && fuel < SCOUT_REFILL)) {
      this.scoutHome = true;
      this.returnHeliFuel(s, bird, 'scout-home', SCOUT_HOME_EVERY);
      return;
    }
    this.scoutHome = false;
    if (this.airSafety(s, bird, 'scout')) return; // angeschlagen landen, aus Reichweite der Flugabwehr ausweichen (Paket „Jets und Späher“)
    // Umland erkunden (Paket „KI-Fliegerhorst“): findet die Stadt-KI keinen Platz für die Bahn, weil das Land nahe der Hauptstadt unerkundet
    // ist, deckt der Späher es zuerst auf (cityMem.exploreAt aus aiAirport); danach wieder auf Patrouille
    const ex = this.cityMem.exploreAt;
    if (ex && g.fog[t].isExplored(ex.x, ex.y)) this.cityMem.exploreAt = null;
    else if (ex) {
      if (dist(bird.x, bird.y, ex.x, ex.y) > SCOUT_MOVE && this.once('scout-go', SCOUT_EVERY)) g.issue(t, { type: 'move', ids: [bird.id], x: ex.x, y: ex.y });
      return;
    }
    this.patrolFly(s, bird, 'scout');
  },

  /**
   * Aufklärungsdrohne (Paket K3, aktiv patrouillierend seit „KI-Aufklärung und SEAD“, nicht auf Leicht): eine am Heliport, ab DRONE_ARMY
   * Kampfeinheiten und DRONE_FROM s, mit DRONE_MONEY Geld danach. Sie fliegt eine eigene, vom Späher getrennte Patrouillenroute und tankt heim.
   */
  drone(s) {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.scout) return;
    const dr = s.units.find((u) => u.type === 'drone');
    if (!dr) {
      if (!s.home || s.combat.length < DRONE_ARMY || g.time < DRONE_FROM || this.queued(s, 'drone')) return;
      // Der Festungs-Hubschrauber belegt denselben Ausbildungsplatz am Heliport: steht ein Turm und fehlt er, kommt er zuerst (seit v5.164)
      const heliWanted = g.buildings.some((b) => b.alive && b.team === t && b.type === 'tower' && b.built) && !g.units.some((u) => u.alive && u.team === t && u.type === 'transporter');
      if (heliWanted || this.saveForJet || this.saveForGunship || this.cityMem.airportSave) return; // Sparen auf Jet, Kampfhubschrauber oder Bahn geht vor
      if (g.teams[t].res.money < UNITS.drone.cost.money + DRONE_MONEY) return;
      const b = this.pickProducer(s, 'drone', BALANCE.queueMax - 1, false);
      if (b) g.issue(t, { type: 'train', buildingId: b.id, unit: 'drone' });
      return;
    }
    const fuel = dr.fuel / dr.def.fuelMax;
    if (fuel < SCOUT_FUEL || (this.droneHome && fuel < SCOUT_REFILL)) {
      this.droneHome = true;
      this.returnHeliFuel(s, dr, 'drone-home', DRONE_HOME_EVERY);
      return;
    }
    this.droneHome = false;
    if (this.airSafety(s, dr, 'drone')) return;
    this.patrolFly(s, dr, 'drone');
  },

  /**
   * Kamikazedrohnen (Paket K3, erweitert in „KI-Aufklärung und SEAD“, nicht auf Leicht): höchstens FPV_MAX am Heliport, ab FPV_ARMY
   * Kampfeinheiten, mit FPV_MONEY Geld danach (achtet auf saveForJet und freie Heliports für Kampfhubschrauber). Zielauswahl innerhalb der
   * Einsatzreichweite (FPV_RANGE_SHARE × Einweg-Reichweite) nach Rangfolge FPV_TARGET_PRIO: blockierende SAM/Gepard (SEAD) zuerst,
   * danach pzh/mlrs, sam/gepard, tank, commander, ifv (ungeschützt, nicht im Haus, nicht im gesperrten Eroberungsviertel).
   */
  kamikaze(s) {
    const g = this.game;
    const t = this.team;
    const z = s.zone;
    if (!this.cfg.scout) return;
    this.updateSead(s);
    const fullRange = ((UNITS.fpv.speed * UNITS.fpv.fuelMax) / UNITS.fpv.fuelPerSec) * FPV_RANGE_SHARE;
    const prioOf = (e) => {
      const base = FPV_TARGET_PRIO[e.type];
      if (base == null) return Infinity;
      if ((e.type === 'sam' || e.type === 'gepard') && this.seadTargets?.get(e.id)?.blocking) return 0;
      return base;
    };
    const targets = s.enemies
      .filter((e) => !e.def?.air && !e.house && FPV_TARGET_PRIO[e.type] != null)
      .filter((e) => !g.conquest || !g.mode.locked(g, t, e.x, e.y))
      .filter((e) => s.ax == null || dist(e.x, e.y, s.ax, s.ay) <= fullRange)
      .sort((a, b) => prioOf(a) - prioOf(b) || dist(a.x, a.y, z.x, z.y) - dist(b.x, b.y, z.x, z.y) || a.id - b.id);
    if (!targets.length) return; // ohne lohnendes Ziel in Einsatzreichweite kauft die KI keine Kamikazedrohne
    const drones = s.units.filter((u) => u.type === 'fpv');
    if (!this.saveForJet && !this.saveForGunship && !this.cityMem.airportSave && !this.reserveForGunship(s) && drones.length + this.queued(s, 'fpv') < FPV_MAX && s.combat.length >= FPV_ARMY && g.teams[t].res.money >= UNITS.fpv.cost.money + FPV_MONEY) {
      const b = this.pickProducer(s, 'fpv', BALANCE.queueMax - 1, false);
      if (b) g.issue(t, { type: 'train', buildingId: b.id, unit: 'fpv' });
    }
    const ready = drones.filter((u) => u.order.type === 'idle').sort((a, b) => a.id - b.id);
    if (!ready.length || !this.once('fpv', FPV_EVERY)) return;
    const engaged = new Set(drones.filter((u) => u.order.type === 'attack' && u.order.targetId != null).map((u) => u.order.targetId));
    for (const u of ready) {
      const reach = u.fuel != null && u.def?.speed && u.def?.fuelPerSec ? ((u.def.speed * u.fuel) / u.def.fuelPerSec) * FPV_RANGE_SHARE : fullRange;
      const ux = u.x ?? s.ax;
      const uy = u.y ?? s.ay;
      const tg = targets.find((e) => !engaged.has(e.id) && (ux == null || dist(e.x, e.y, ux, uy) <= reach));
      if (!tg) continue;
      g.issue(t, { type: 'attack', ids: [u.id], targetId: tg.id });
      engaged.add(tg.id);
    }
  },

  /**
   * Pioniere (Paket K4, nicht auf Leicht): ab SAPPER_ARMY Kampfeinheiten bildet die KI in der Kaserne höchstens SAPPER_MAX Pioniere aus,
   * nur mit SAPPER_MONEY Geld danach. Die Hauptstadt bildet keine aus (nur Kaserne, pickProducer).
   */
  sappers(s) {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.mines || this.saveForJet || this.saveForGunship || this.cityMem.airportSave || s.combat.length < SAPPER_ARMY) return;
    const have = s.units.filter((u) => u.type === 'sapper').length;
    if (have + this.queued(s, 'sapper') >= SAPPER_MAX || g.teams[t].res.money < UNITS.sapper.cost.money + SAPPER_MONEY) return;
    const b = this.pickProducer(s, 'sapper', BALANCE.queueMax - 1, false);
    if (b) g.issue(t, { type: 'train', buildingId: b.id, unit: 'sapper' });
  },

  /** Anzahl aktiver Pionier-Minen eines Pioniers. */
  sapperMines(u) {
    let n = 0;
    for (const m of this.game.sapperMines ?? []) if (m.owner === u.id) n++;
    return n;
  },

  /**
   * IDs der Pioniere, die nicht in Frontalwellen, Häuserbesetzung, Haussturm oder Kistensuche gehen (Paket „KI-Pioniere reparieren“):
   * Pioniere mit freien Minenplätzen (< maxMines), Pioniere beim Räumen einer Mine und mindestens ein Reserve-Pionier (niedrigste ID)
   * für Pionieraufgaben (Minenräumen, Nachlegen).
   */
  sapperHold(s) {
    if (!this.cfg.mines) return new Set();
    const g = this.game;
    const t = this.team;
    const clearR = BALANCE.sapper.clearRange;
    const hostile = (g.sapperMines ?? []).filter((m) => m.team !== t);
    const sappers = s.units.filter((u) => u.type === 'sapper' && !u.house).sort((a, b) => a.id - b.id);
    const hold = new Set();
    for (const u of sappers) {
      const clearing = hostile.some((m) => dist(u.x, u.y, m.x, m.y) <= clearR);
      if (this.sapperMines(u) < BALANCE.sapper.maxMines || clearing || hold.size === 0) hold.add(u.id);
    }
    return hold;
  },

  /**
   * Minenräumen (Paket „KI-Pioniere reparieren“): sind gegnerische Pionier-Minen sichtbar (mineVisible) und stehen keine sichtbaren
   * gegnerischen Kampfeinheiten im Umkreis MINE_SWEEP_SAFE, schickt die KI einen untätigen Pionier (!u.house) bis in clearRange px,
   * damit er sie räumt. Pioniere, die bereits in clearRange einer Mine stehen, bleiben dort stehen.
   */
  minesweep(s) {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.mines || !g.sapperMines?.length) return;
    const clearR = BALANCE.sapper.clearRange;
    const hostile = g.sapperMines.filter((m) => m.team !== t && mineVisible(g, t, m));
    if (!hostile.length) return;
    const foes = s.enemies.filter((e) => !e.def.air && e.def.range > 0);
    const safe = hostile.filter((m) => !foes.some((e) => dist(e.x, e.y, m.x, m.y) <= MINE_SWEEP_SAFE));
    if (!safe.length) return;
    const allSappers = s.units.filter((u) => u.type === 'sapper' && !u.house).sort((a, b) => a.id - b.id);
    if (!allSappers.length) return;
    const claimed = new Set();
    for (const u of allSappers) {
      for (const m of safe) {
        if (dist(u.x, u.y, m.x, m.y) <= clearR || (u.order.type === 'move' && dist(u.order.x, u.order.y, m.x, m.y) <= clearR)) {
          claimed.add(m);
        }
      }
    }
    for (const u of allSappers) {
      if (u.order.type !== 'idle') continue;
      if (hostile.some((m) => dist(u.x, u.y, m.x, m.y) <= clearR)) continue; // räumt bereits
      let best = null;
      let bd = Infinity;
      for (const m of safe) {
        if (claimed.has(m)) continue;
        const d = dist(u.x, u.y, m.x, m.y);
        if (d < bd) {
          bd = d;
          best = m;
        }
      }
      if (!best || !this.once(`sweep${u.id}`, MINE_SWEEP_EVERY)) continue;
      claimed.add(best);
      const p = this.freeNear(best.x, best.y);
      g.issue(t, { type: 'move', ids: [u.id], x: p.x, y: p.y });
    }
  },

  /**
   * Minen legen (Paket K4, repariert in „KI-Pioniere reparieren“): jeder bereite, nicht einquartierte Pionier (!u.house, Befehl idle,
   * nicht beim Räumen, weniger als BALANCE.sapper.maxMines Minen) bekommt alle MINE_EVERY s einen Befehl layMine auf eine zahlbare Stelle
   * im Bauradius der vordersten versorgten FOB Richtung Zone/Gegner.
   */
  minelay(s) {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.mines || !s.zone) return;
    const cost = BALANCE.sapper.mineCost;
    const fobs = s.builtFobs
      .filter((f) => g.payerFor(t, f.x, f.y, cost))
      .sort((a, b) => dist(a.x, a.y, s.zone.x, s.zone.y) - dist(b.x, b.y, s.zone.x, s.zone.y) || a.id - b.id);
    const front = fobs[0] ?? (s.home && g.payerFor(t, s.home.x, s.home.y, cost) ? s.home : null);
    if (!front) return;
    const clearR = BALANCE.sapper.clearRange;
    const hostile = (g.sapperMines ?? []).filter((m) => m.team !== t);
    const sappers = s.units
      .filter((u) => u.type === 'sapper' && !u.house && u.order.type === 'idle' && !hostile.some((m) => dist(u.x, u.y, m.x, m.y) <= clearR))
      .sort((a, b) => a.id - b.id);
    for (const u of sappers) {
      if (this.sapperMines(u) >= BALANCE.sapper.maxMines || !this.once(`mine${u.id}`, MINE_EVERY)) continue;
      const p = this.minePoint(s, front);
      if (p) g.issue(t, { type: 'layMine', ids: [u.id], x: p.x, y: p.y });
    }
  },

  /**
   * Zufallspunkt (g.rng, MINE_TRIES Versuche) im Bauradius der vordersten FOB (DEF_RANGE × MINE_FROM..MINE_TO) Richtung Zone bzw.
   * gegnerischer Start (falls die FOB selbst in der Zone steht). Straßen und Feldwege (MINE_ROAD) haben Vorrang; nur begehbare Stellen
   * abseits eigener Gebäude (MINE_BLDG) und eigener Minen, die von einem FOB-Lager bezahlt werden können (payerFor). null, wenn nichts passt.
   */
  minePoint(s, front) {
    const g = this.game;
    const z = s.zone;
    const rng = g.rng;
    const cost = BALANCE.sapper.mineCost;
    const minSpace = BALANCE.sapper.mineTrigger * 2;
    const goal = dist(front.x, front.y, z.x, z.y) > DEF_RANGE * MINE_FROM ? z : g.foeSpawn(this.team);
    const v = unitVec(goal.x - front.x, goal.y - front.y);
    const px = -v.y;
    const py = v.x;
    let fallback = null;
    for (let k = 0; k < MINE_TRIES; k++) {
      const r = (MINE_FROM + (MINE_TO - MINE_FROM) * rng.next()) * DEF_RANGE;
      const off = (rng.next() * 2 - 1) * MINE_SPREAD;
      const x = front.x + v.x * r + px * off;
      const y = front.y + v.y * r + py * off;
      const road = nearestRoad(g, x, y);
      const q = road ? this.freeNear(road.x, road.y) : this.freeNear(x, y);
      if (s.own.some((b) => dist(b.x, b.y, q.x, q.y) <= MINE_BLDG)) continue;
      if ((g.sapperMines ?? []).some((m) => m.team === this.team && dist(m.x, m.y, q.x, q.y) <= minSpace)) continue;
      if (!g.payerFor(this.team, q.x, q.y, cost)) continue;
      if (road) return q;
      fallback ??= q;
    }
    return fallback;
  },

  /** Merkt sich gesehene gegnerische FOBs (Standort bleibt bekannt, bis man ihn einsieht und dort nichts mehr steht). */
  rememberFobs() {
    const g = this.game;
    for (const [id, b] of this.seenFobs) if (!b.alive) this.seenFobs.delete(id); // zerstört (auch ungesehen)
    for (const b of g.buildings) {
      if (b.team === this.team || b.type !== 'fob') continue;
      const seen = g.isVisible(this.team, b.x, b.y);
      if (seen && b.alive) this.seenFobs.set(b.id, b);
    }
  },

  /** Laufender Überfall: gefallene Räuber austragen; ist das Ziel zerstört/eingenommen oder niemand mehr übrig, endet er (Überlebende rücken ein). */
  updateRaid(s) {
    const r = this.raid;
    if (!r) return;
    for (const id of [...r.ids]) if (!s.combat.some((u) => u.id === id)) r.ids.delete(id);
    if (!r.ids.size) {
      this.raid = null;
      return;
    }
    if (r.flagId != null) {
      const f = this.game.conquest?.flags[r.flagId];
      if (!f || f.owner === this.team) this.raid = null;
      return;
    }
    const target = this.game.getEntity(r.targetId) ?? this.game.buildings.find((b) => b.id === r.targetId);
    if (!target || !target.alive) {
      this.raid = null;
      return;
    }
    // Gemerkte FOBs gehen vor (Rang 1 in pickRaidTarget): Läuft der Überfall auf ein nachrangiges Ziel (Stadtrand, Außen-FOB) und
    // taugt inzwischen eine gemerkte FOB, endet er, damit der nächste Überfall sie angreift (sonst hängt er an einem zähen Stadtbau).
    if (!this.seenFobs.has(r.targetId) && [...this.seenFobs.values()].some((b) => raidableFob(this, s, b))) this.raid = null;
  },

  /** Kontextabhängige Formation (column / wedge / line). */
  pickFormation(s, units, tx, ty, { context = 'wave', defended = false, enemies = [] } = {}) {
    if (context === 'transit') return 'column';
    if (context === 'perimeter') return 'line';
    const c = centroid(units);
    if (!defended && !enemies.length && dist(c.x, c.y, tx, ty) >= FORM_COLUMN_DIST) return 'column';
    if (enemies.length >= FORM_LINE_FOES && knownDefenses(this, tx, ty, FLANK_DEF_R) === 0) {
      const ec = centroid(enemies);
      const spread = enemies.reduce((a, e) => a + dist(e.x, e.y, ec.x, ec.y), 0) / enemies.length;
      const hasArty = s.enemies.some((e) => e.def.indirect && dist(e.x, e.y, tx, ty) <= FLANK_ARTY_R);
      if (spread >= FORM_LINE_SPREAD || hasArty) return 'line';
    }
    return 'wedge';
  },

  /** Welle mit kontextabhängiger Formation, mechanisierter Infanterie und koordiniertem Zangenmanöver (Normal & Schwer). */
  launchWave(s, units, tx, ty, opts = {}) {
    const g = this.game;
    const t = this.team;
    const rest = this.mechanizeWave(s, units, tx, ty);
    if (!rest.length) return false;
    const form = this.pickFormation(s, rest, tx, ty, { context: 'wave', ...opts });
    if (this.cfg.scout && opts.canFlank !== false && rest.length >= FLANK_WAVE_MIN) {
      const mobile = rest.filter((u) => FLANK_TYPES.includes(u.type)).sort((a, b) => b.def.speed - a.def.speed || a.id - b.id);
      const maxFlank = Math.min(mobile.length, rest.length - FLANK_MAIN_MIN);
      const n = Math.min(maxFlank, Math.max(FLANK_MOBILE_MIN, Math.round(rest.length * FLANK_SHARE)));
      if (mobile.length >= FLANK_MOBILE_MIN && n >= FLANK_MOBILE_MIN) {
        const flankers = mobile.slice(0, n);
        const c = centroid(flankers);
        const wp = flankWaypoint(this, c.x, c.y, tx, ty);
        if (wp) {
          const flankIds = flankers.map((u) => u.id);
          const flankSet = new Set(flankIds);
          const mainIds = rest.filter((u) => !flankSet.has(u.id)).map((u) => u.id);
          g.issue(t, { type: 'attackMove', ids: mainIds, x: tx, y: ty, ...(mainIds.length >= 2 ? { formation: form } : {}) });
          issueFlankOrder(this, flankIds, wp, flankStrikePoint(this, s, wp, tx, ty));
          return true;
        }
      }
    }
    const ids = rest.map((u) => u.id);
    g.issue(t, { type: 'attackMove', ids, x: tx, y: ty, ...(ids.length >= 2 ? { formation: form } : {}) });
    return false;
  },

  /** Flanken-Überfall gegen ungedeckte gegnerische FOBs oder Stadtränder (Klassisch & Eroberung, schnelle Fahrzeuge zuerst). */
  startRaid(s, go) {
    if ((!this.cfg.raid && !this.cfg.scout) || this.raid) return go;
    const hard = !!this.cfg.raid;
    const minU = hard ? RAID_MIN : RAID_MIN_NORMAL;
    if (go.length < minU) return go;
    const target = pickRaidTarget(this, s, go);
    if (!target || !this.once('raid', hard ? RAID_EVERY : RAID_EVERY_NORMAL)) return go;
    const share = hard ? RAID_SHARE : RAID_SHARE_NORMAL;
    const n = Math.min(go.length - RAID_KEEP_MIN, Math.max(RAID_SIZE_MIN, Math.floor(go.length * share)));
    if (n < RAID_SIZE_MIN) return go;
    const raiders = mobileSort(go).slice(0, n);
    const allIds = raiders.map((u) => u.id);
    const foot = this.mechanizeWave(s, raiders, target.x, target.y);
    if (foot.length) {
      const ids = foot.map((u) => u.id);
      const c = centroid(foot);
      const wp = flankWaypoint(this, c.x, c.y, target.x, target.y);
      if (wp) issueFlankOrder(this, ids, wp, target);
      else this.game.issue(this.team, { type: 'attackMove', ids, x: target.x, y: target.y, ...(ids.length >= 2 ? { formation: 'column' } : {}) });
    }
    this.raid = target.flagId != null ? { ids: new Set(allIds), flagId: target.flagId } : { ids: new Set(allIds), targetId: target.id };
    return go.filter((u) => !this.raid.ids.has(u.id));
  },

  /**
   * Intelligentes Räumen (Paket „KI-Einheiten-Mikro“):
   * 1. Beschossene eigene Häuser und Gefechtstürme unter UNGARRISON_HP Trefferpunkten sofort räumen (rettet Besatzung vor Einsturzschaden).
   * 2. In der Eroberung Häuser an sicheren Hinterland-Flaggen fern jeder Bedrohung (UNGARRISON_SAFE_R) räumen, damit die Infanterie wieder einrückt.
   */
  ungarrisonSmart(s) {
    const g = this.game;
    const t = this.team;
    const groundFoes = s.enemies.filter((e) => !e.def.air);
    const occupied = [
      ...(g.houses ?? []).filter((h) => h.alive && h.team === t && h.occupants.length > 0),
      ...s.own.filter((b) => b.type === 'tower' && b.built && b.occupants?.length > 0),
    ];
    for (const b of occupied) {
      if (b.hp / b.maxHp >= UNGARRISON_HP) continue;
      const underFire =
        g.time - b.lastHitTime <= UNGARRISON_HIT_RECENT ||
        s.enemies.some((e) => e.targetId === b.id || (!e.def.air && e.def.range > 0 && dist(e.x, e.y, b.x, b.y) <= e.def.range));
      if (underFire) g.issue(t, { type: 'ungarrison', ids: b.occupants.map((u) => u.id) });
    }
    if (g.conquest && g.houses?.length) {
      for (const h of g.houses) {
        if (!h.alive || h.team !== t || !h.occupants.length) continue;
        const f = flagAt(g, h.x, h.y);
        if (!isConquestRearFlag(g, t, f)) continue;
        if (groundFoes.some((e) => dist(e.x, e.y, h.x, h.y) <= UNGARRISON_SAFE_R)) continue;
        g.issue(t, { type: 'ungarrison', ids: h.occupants.map((u) => u.id) });
      }
    }
  },

  /**
   * Häuserkampf: Ein Teil der freien Infanterie in der Zone (GARRISON_SHARE) besetzt Stadthäuser in der Nähe. Dort ist sie geschützt,
   * steht höher und schießt ab der Hauswand; nur schwere Waffen vertreiben sie. Je Haus höchstens so viele, wie Plätze frei sind.
   */
  garrisonZone(s) {
    const g = this.game;
    if (!g.houses || !g.houses.length || !this.once('garrison', GARRISON_EVERY)) return;
    const z = s.zone;
    const t = this.team;
    const inZone = (e) => inZoneOf(z, e.x, e.y);
    const inf = s.units.filter((u) => u.def.armor === 'inf' && u.def.range > 0 && !u.def.hero && !u.def.prone && inZone(u));
    const pending = new Map(); // Haus-ID → Soldaten auf dem Weg hinein
    let housed = 0;
    for (const u of inf) {
      if (u.house) housed++;
      else if (u.order.type === 'garrison') {
        housed++;
        pending.set(u.order.targetId, (pending.get(u.order.targetId) || 0) + 1);
      }
    }
    let want = Math.floor(inf.length * GARRISON_SHARE) - housed;
    if (want <= 0) return;
    const groundFoes = s.enemies.filter((e) => !e.def.air);
    const houses = g.houses.filter(
      (h) =>
        h.alive &&
        h.hp / h.maxHp >= UNGARRISON_HP &&
        (h.team < 0 || h.team === t) &&
        inZone(h) &&
        !(g.conquest && isConquestRearFlag(g, t, flagAt(g, h.x, h.y)) && !groundFoes.some((e) => dist(e.x, e.y, h.x, h.y) <= UNGARRISON_SAFE_R)),
    );
    const raiding = this.raid ? this.raid.ids : null;
    const sap = this.sapperHold(s);
    for (const u of inf) {
      if (want <= 0) break;
      if (u.house || u.order.type !== 'idle' || this.dryKind(u) || this.hpRetreat.has(u.id) || this.inTransport(u) || (raiding && raiding.has(u.id)) || sap.has(u.id)) continue;
      let best = null;
      let bd = GARRISON_RANGE;
      for (const h of houses) {
        const d = dist(h.x, h.y, u.x, u.y);
        if (d >= bd || h.occupants.length + (pending.get(h.id) || 0) >= h.def.cap) continue;
        best = h;
        bd = d;
      }
      if (!best || !g.issue(t, { type: 'garrison', ids: [u.id], houseId: best.id }).ok) continue;
      pending.set(best.id, (pending.get(best.id) || 0) + 1);
      want--;
    }
  },

  /**
   * Häuser stürmen (Häuserkampf II, seit v5.67): ein vom Gegner besetztes, von der KI gesehenes Haus in der Konfliktzone bekommt einen
   * Sturm, wenn genug freie Infanterie (mit STORM_MARCH auch im Angriffsmarsch mit Ziel in der Zone, so steht sie meist dort) in
   * STORM_RANGE daneben steht: mindestens STORM_RATIO je Besatzer (× STORM_WIRE mit Stacheldraht)
   * und mindestens STORM_MIN. Es gehen höchstens STORM_MAX, die nächsten zuerst. Je Takt höchstens ein Haus. Nur Schwierigkeiten mit houseStorm.
   */
  stormHouses(s) {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.houseStorm || !g.houses?.length || !this.once('storm', STORM_EVERY)) return;
    const z = s.zone;
    const foes = g.houses
      .filter((h) => h.alive && h.team >= 0 && h.team !== t && h.occupants.length > 0 && inZoneOf(z, h.x, h.y) && g.sees(t, h))
      .sort((a, b) => dist(a.x, a.y, z.x, z.y) - dist(b.x, b.y, z.x, z.y) || a.id - b.id);
    if (!foes.length) return;
    const raiding = this.raid ? this.raid.ids : null;
    const sap = this.sapperHold(s);
    const ready = (o) => o.type === 'idle' || (STORM_MARCH && o.type === 'attackMove' && inZoneOf(z, o.x, o.y));
    const free = s.units.filter((u) => canGarrison(u) && u.def.range > 0 && !u.def.hero && !u.def.prone && !u.house && !this.hpRetreat.has(u.id) && !this.inTransport(u) && !sap.has(u.id) && ready(u.order) && !(raiding && raiding.has(u.id)));
    for (const h of foes) {
      const near = free.filter((u) => dist(u.x, u.y, h.x, h.y) <= STORM_RANGE).sort((a, b) => dist(a.x, a.y, h.x, h.y) - dist(b.x, b.y, h.x, h.y) || a.id - b.id);
      const need = STORM_RATIO * h.occupants.length * (h.works.wire ? STORM_WIRE : 1);
      if (near.length < STORM_MIN || near.length < need) continue;
      if (g.issue(t, { type: 'storm', ids: near.slice(0, STORM_MAX).map((u) => u.id), houseId: h.id }).ok) return;
    }
  },

  /**
   * Eigene Besatzungshäuser ausbauen (Häuserkampf II, seit v5.67): je besetztem eigenem Haus ohne laufende Arbeit die nächste fehlende
   * Arbeit aus HOUSE_WORK_ORDER, wenn das Geld nach dem Preis noch HOUSE_WORK_RESERVE lässt. Je Takt höchstens ein Auftrag.
   * Nur Schwierigkeiten mit houseWorks.
   */
  fortifyHouses() {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.houseWorks || this.saveForJet || this.saveForGunship || this.cityMem.airportSave || !g.houses?.length || !this.once('houseWork', HOUSE_WORK_EVERY)) return;
    const money = g.teams[t].res.money;
    for (const h of g.houses) {
      if (!h.alive || h.team !== t || !h.occupants.length || h.building) continue;
      const work = HOUSE_WORK_ORDER.find((w) => !h.works[w]);
      if (!work || money < BALANCE.garrison.works[work].cost.money + HOUSE_WORK_RESERVE) continue;
      if (g.issue(t, { type: 'fortifyHouse', houseId: h.id, work }).ok) return;
    }
  },

  /**
   * Scharfschützen-Mikro (Paket „KI-Einheiten-Mikro“): Scharfschützen bleiben hinter der Frontlinie (SNIPER_BEHIND, bevorzugt auf
   * Kuppen im Umkreis SNIPER_HIGH_R), legen sich bei guter Schussweite oder untätig in Stellung hin (Befehl sniper, prone: true)
   * und weichen bei zu nahen gegnerischen Bodeneinheiten (< SNIPER_DANGER) Richtung eigener Basis aus.
   */
  sniperMicro(s) {
    const g = this.game;
    const t = this.team;
    const snipers = s.units.filter((u) => u.def.prone && !u.house);
    if (!snipers.length) return;
    const groundFoes = s.enemies.filter((e) => !e.def.air && !e.house);
    const anchor = this.artilleryAnchor(s);
    let overwatch;
    if (anchor) {
      const back = this.artilleryBackDir(s, anchor);
      const hg = this.highGround(anchor.x + back.x * SNIPER_BEHIND, anchor.y + back.y * SNIPER_BEHIND, SNIPER_HIGH_R);
      overwatch = this.freeNear(hg.x, hg.y);
    } else {
      overwatch = this.gatherPoint(s);
    }
    for (const u of snipers) {
      if (this.dryKind(u) || (!s.alarm && this.hpRetreat.has(u.id))) continue;
      const close = groundFoes.filter((e) => dist(e.x, e.y, u.x, u.y) < SNIPER_DANGER);
      if (close.length) {
        if (this.once(`sniperFlee${u.id}`, SNIPER_FLEE_EVERY)) {
          const tx = close.reduce((a, e) => a + e.x, 0) / close.length;
          const ty = close.reduce((a, e) => a + e.y, 0) / close.length;
          const away = unitVec(u.x - tx, u.y - ty);
          const home = unitVec(s.ax - u.x, s.ay - u.y);
          const dir = unitVec(away.x + home.x * 0.5, away.y + home.y * 0.5);
          const q = this.freeNear(u.x + dir.x * SNIPER_RETREAT_STEP, u.y + dir.y * SNIPER_RETREAT_STEP);
          g.issue(t, { type: 'move', ids: [u.id], x: q.x, y: q.y });
        }
        continue;
      }
      const maxR = u.def.range * rangeMul(g, u);
      if (groundFoes.some((e) => dist(e.x, e.y, u.x, u.y) <= maxR)) {
        if (!u.prone) g.issue(t, { type: 'sniper', ids: [u.id], prone: true });
        continue;
      }
      if (dist(u.x, u.y, overwatch.x, overwatch.y) <= SNIPER_NEAR) {
        if (!u.prone && u.order.type === 'idle') g.issue(t, { type: 'sniper', ids: [u.id], prone: true });
      } else if (u.order.type === 'idle' || (u.order.type === 'move' && dist(u.order.x, u.order.y, overwatch.x, overwatch.y) > SNIPER_NEAR)) {
        if (this.once(`sniperMove${u.id}`, SNIPER_EVERY)) {
          g.issue(t, { type: 'move', ids: [u.id], x: overwatch.x, y: overwatch.y });
        }
      }
    }
  },

  /**
   * Fokusfeuer (Paket „KI-Einheiten-Mikro“, Normal & Schwer):
   * 1. Sichtbare gegnerische Hochwertziele (FOCUS_TYPES: Kommandeur, FOB-Fahrzeug, Artillerie) erhalten gezielte attack-Befehle
   *    von einer kleinen Teilgruppe (höchstens FOCUS_MAX) naher untätiger oder vorrückender Einheiten.
   * 2. Sichtbare vom Gegner besetzte Häuser werden bevorzugt von Flammenwerfern und schweren Anti-Gebäude-Einheiten
   *    (damage.struct >= FOCUS_STRUCT_DMG, höchstens FOCUS_HOUSE_MAX) gezielt bekämpft.
   */
  focusFire(s) {
    if (!this.cfg.scout || !this.once('focus', FOCUS_EVERY)) return;
    const g = this.game;
    const t = this.team;
    const raiding = this.raid ? this.raid.ids : null;
    const sap = this.sapperHold(s);
    const pool = s.combat.filter(
      (u) =>
        !u.house &&
        !u.def.air &&
        !u.def.prone &&
        !this.dryKind(u) &&
        (s.alarm || !this.hpRetreat.has(u.id)) &&
        !this.inTransport(u) &&
        !sap.has(u.id) &&
        !(raiding && raiding.has(u.id)) &&
        (u.order.type === 'idle' || u.order.type === 'attackMove'),
    );
    if (!pool.length) return;
    const assigned = new Set();

    // 1. Hochwertziele: Kommandeur, FOB-Fahrzeug, Panzerhaubitze, Raketenwerfer
    const hvts = s.enemies
      .filter((e) => !e.def.air && !e.house && FOCUS_TYPES.includes(e.type))
      .sort((a, b) => FOCUS_TYPES.indexOf(a.type) - FOCUS_TYPES.indexOf(b.type) || a.id - b.id);
    for (const e of hvts) {
      const already = s.combat.filter((u) => u.order.type === 'attack' && u.order.targetId === e.id).length;
      const need = FOCUS_MAX - already;
      if (need <= 0) continue;
      const near = pool
        .filter(
          (u) =>
            !assigned.has(u.id) &&
            u.def.weapons?.some((w) => (w.damage?.[e.def.armor] ?? 0) > 0) &&
            dist(u.x, u.y, e.x, e.y) <= Math.max(FOCUS_RANGE, u.def.range * rangeMul(g, u)),
        )
        .sort((a, b) => dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y) || a.id - b.id)
        .slice(0, need);
      if (!near.length) continue;
      const ids = near.map((u) => u.id);
      if (g.issue(t, { type: 'attack', ids, targetId: e.id }).ok) {
        for (const id of ids) assigned.add(id);
      }
    }

    // 2. Vom Gegner besetzte Häuser: Flammenwerfer zuerst, dann schwere Anti-Gebäude-Einheiten (z. B. Panzer)
    const foeHouses = (g.houses ?? [])
      .filter((h) => h.alive && h.team >= 0 && h.team !== t && h.occupants.length > 0 && g.sees(t, h))
      .sort((a, b) => b.occupants.length - a.occupants.length || a.id - b.id);
    for (const h of foeHouses) {
      const already = s.combat.filter((u) => u.order.type === 'attack' && u.order.targetId === h.id).length;
      const need = FOCUS_HOUSE_MAX - already;
      if (need <= 0) continue;
      const near = pool
        .filter((u) => {
          if (assigned.has(u.id)) return false;
          if (u.type !== 'flamer' && antiStructDmg(u) < FOCUS_STRUCT_DMG) return false;
          return dist(u.x, u.y, h.x, h.y) <= Math.max(FOCUS_HOUSE_RANGE, u.def.range * rangeMul(g, u));
        })
        .sort((a, b) => {
          const af = a.type === 'flamer' ? 0 : 1;
          const bf = b.type === 'flamer' ? 0 : 1;
          return af - bf || antiStructDmg(b) - antiStructDmg(a) || dist(a.x, a.y, h.x, h.y) - dist(b.x, b.y, h.x, h.y) || a.id - b.id;
        })
        .slice(0, need);
      if (!near.length) continue;
      const ids = near.map((u) => u.id);
      if (g.issue(t, { type: 'attack', ids, targetId: h.id }).ok) {
        for (const id of ids) assigned.add(id);
      }
    }
  },

  /**
   * Kommandeur hinter der Armee: CMD_BEHIND px hinter dem Schwerpunkt der größten Kampfgruppe draußen (mainCluster, Richtung
   * Hauptstadt), damit seine Aura wirkt, er selbst aber nicht in der ersten Reihe steht. Sichtbare Gegner nahe: zurück zur
   * Hauptstadt. Ohne Armee draußen wartet er am Sammelpunkt.
   */
  guardCommander(s) {
    const c = s.commander;
    if (!c || c.house || !s.home) return;
    const g = this.game;
    let goal;
    if (s.enemies.some((e) => !e.def.air && e.def.range > 0 && dist(e.x, e.y, c.x, c.y) < CMD_DANGER)) {
      goal = this.freeNear(s.ax + s.dir.x * CMD_FRONT, s.ay + s.dir.y * CMD_FRONT);
    } else {
      const field = s.combat.filter((u) => !u.def.air && !u.house && dist(u.x, u.y, s.ax, s.ay) > GATHER_DIST * FIELD_MUL);
      if (field.length >= CMD_FIELD_MIN) {
        const cl = g.conquest ? mainCluster(field, CLUSTER_R, c) : null;
        const cx = cl ? cl.x : field.reduce((a, u) => a + u.x, 0) / field.length;
        const cy = cl ? cl.y : field.reduce((a, u) => a + u.y, 0) / field.length;
        const v = unitVec(s.ax - cx, s.ay - cy);
        goal = this.freeNear(cx + v.x * CMD_BEHIND, cy + v.y * CMD_BEHIND);
      } else {
        goal = this.gatherPoint(s);
      }
    }
    if (dist(c.x, c.y, goal.x, goal.y) < CMD_MOVE * CMD_ARRIVED) return;
    if (c.order.type === 'move' && dist(c.order.x, c.order.y, goal.x, goal.y) < CMD_MOVE) return;
    g.issue(this.team, { type: 'move', ids: [c.id], x: goal.x, y: goal.y });
  },

  /** Geforderte Stärke (Geldwert) der nächsten Welle; inside = sichtbare Gegner in der Zone. */
  waveNeed(inside) {
    const g = this.game;
    const t = this.team;
    const z = g.zone;
    let need = this.cfg.attackStrength;
    if (z.owner >= 0 && z.owner !== t && z.counts[z.owner] > 0) {
      // Gegner hält die Zone: Gegenangriff schon ab 1,2× seiner Besatzung (Zonengeld ist sein Vorteil).
      // Besitz und Anzahl in der Zone sind öffentlich; die Stärke wird mit dem mittleren Einheitenwert geschätzt.
      // Welle bündeln: nie schwächer losziehen als 1,2× die Besatzung (kleine Gruppen würden nur verheizt).
      // Schätzung: sind fast alle Besatzer sichtbar (Späher), zählt ihr echter Wert, sonst Anzahl × Mittelwert.
      const seen = inside.filter((e) => e.team === z.owner);
      const seenValue = seen.reduce((sum, e) => sum + (UNITS[e.type].cost.money || 0), 0);
      const threat = seen.length >= WAVE_SEEN_SHARE * z.counts[z.owner] ? seenValue : z.counts[z.owner] * THREAT_PER_UNIT;
      need = Math.max(need, WAVE_ODDS * threat);
    }
    // Geduld: je länger keine Welle losging, desto weniger Stärke braucht die nächste (nie unter 60 %).
    need *= Math.max(WAVE_MIN, 1 - (g.time - this.lastWave) / WAVE_PATIENCE);
    return need;
  },

  army(s) {
    const g = this.game;
    const t = this.team;
    const z = s.zone;
    const hot = !g.conquest && g.hot ? g.hot : null;
    this.rememberFobs();
    this.updateRaid(s);
    if (g.time < this.fallbackUntil) return; // Rückzug läuft: erst sammeln
    const raiding = this.raid ? this.raid.ids : null;
    const crew = this.crewHold(s); // Schützen für leere Türme bleiben zurück (Paket „Turmbesatzung“)
    const sap = this.sapperHold(s); // Pioniere im Minen-/Räumdienst bleiben aus Frontalwellen heraus
    const idle = s.combat.filter((u) => u.order.type === 'idle' && !this.dryKind(u) && !u.def.prone && (s.alarm || !this.hpRetreat.has(u.id)) && !this.inTransport(u) && !(raiding && raiding.has(u.id)) && !crew.has(u.id) && !sap.has(u.id));
    if (!idle.length) return;
    const inZone = (u) => dist(u.x, u.y, z.x, z.y) <= z.r;
    const inHot = (e) => !!hot && dist(e.x, e.y, hot.x, hot.y) <= hot.r;
    const hotSpot = hot
      ? (() => {
          const hg = this.highGround(hot.x, hot.y, hot.r * HOT_HIGH_SHARE);
          return this.freeNear(hg.x, hg.y);
        })()
      : null;
    const foeHot = !!hot && hot.owner >= 0 && hot.owner !== t;
    const ammoOk = true; // die Hauptstadt hat unendlich Munition

    // Gegner in der Zone (sichtbar): hält der Gegner die Hot Zone (oder kämpft darin), hat die Hot Zone Vorrang;
    // sonst Schwerpunkt der Gegner in der Zone, ohne sichtbare Gegner die Kuppe in der Hot Zone (Klassisch) bzw. das Zonenzentrum.
    const inside = s.enemies.filter((e) => dist(e.x, e.y, z.x, z.y) <= z.r);
    const inHotFoes = hot ? inside.filter(inHot) : [];
    let tx = hotSpot ? hotSpot.x : z.x;
    let ty = hotSpot ? hotSpot.y : z.y;
    if (foeHot) {
      if (inHotFoes.length) {
        tx = inHotFoes.reduce((a, e) => a + e.x, 0) / inHotFoes.length;
        ty = inHotFoes.reduce((a, e) => a + e.y, 0) / inHotFoes.length;
      }
      // sonst bleibt (tx, ty) auf hotSpot: Gegenstoß direkt in die vom Gegner gehaltene Hot Zone (auch im Nebel)
    } else if (inHotFoes.length) {
      tx = inHotFoes.reduce((a, e) => a + e.x, 0) / inHotFoes.length;
      ty = inHotFoes.reduce((a, e) => a + e.y, 0) / inHotFoes.length;
    } else if (inside.length) {
      tx = inside.reduce((a, e) => a + e.x, 0) / inside.length;
      ty = inside.reduce((a, e) => a + e.y, 0) / inside.length;
    }

    if (ammoOk) {
      // Nur wer noch nicht in der Zone steht, zählt zur Welle (sonst gehen Nachrücker einzeln los, weil die Zonenbesatzung mitzählt).
      const strength = idle.filter((u) => !inZone(u)).reduce((sum, u) => sum + (UNITS[u.type].cost.money || 0), 0);
      const need = this.waveNeed(inside);
      const ready = strength >= need || (z.owner === -1 && strength >= WAVE_NEUTRAL * need);
      if (ready) {
        let go = idle.filter((u) => !inZone(u));
        // Reserve: die Einheiten nahe der Hauptstadt bleiben zur Verteidigung zurück (die große Startarmee rückt trotzdem aus)
        if (s.home && go.length >= RESERVE_FROM) {
          go.sort((a, b) => dist(a.x, a.y, s.ax, s.ay) - dist(b.x, b.y, s.ax, s.ay));
          go = go.slice(Math.ceil(go.length * RESERVE));
        }
        if (go.length) {
          this.launchWave(s, go, tx, ty, { defended: (z.owner >= 0 && z.owner !== t) || foeHot || inside.length > 0, enemies: inHotFoes.length ? inHotFoes : inside });
          this.lastWave = g.time;
        }
      }
    }

    // Zählt eigene Kampfeinheiten, die bereits sicher in der Hot Zone stehen oder dorthin unterwegs sind
    const hotAssigned = () =>
      s.combat.filter(
        (u) =>
          !u.house &&
          (dist(u.x, u.y, hot.x, hot.y) <= hot.r * HOT_INSIDE_SHARE ||
            ((u.order.type === 'attackMove' || u.order.type === 'move') && dist(u.order.x, u.order.y, hot.x, hot.y) <= hot.r)),
      ).length;

    if (inside.length) {
      if (!ammoOk) return;
      // Gegner in der Zone, eigene Einheit ohne Feindkontakt: auf die Gegner zu, sonst stehen beide Seiten
      // außer Sichtweite und das Gefecht kommt nie zustande.
      let lone = idle.filter((u) => inZone(u) && !u.house && !inside.some((e) => dist(e.x, e.y, u.x, u.y) < LONE_CONTACT));
      // Sind Gegner in der Zone verstreut (außerhalb der Hot Zone) und die Hot Zone unbesetzt, hält ein Teil die Kuppe in der Hot Zone
      if (hot && !foeHot && !inHotFoes.length && lone.length >= HOT_HOLD_MIN) {
        const ec = centroid(inside);
        const spread = inside.reduce((a, e) => a + dist(e.x, e.y, ec.x, ec.y), 0) / inside.length;
        const scattered = inside.length <= HOT_SCATTER_FOES || spread >= HOT_SCATTER_DIST;
        if (scattered) {
          const want = Math.max(HOT_HOLD_MIN, Math.round(lone.length * HOT_HOLD_SHARE));
          const need = want - hotAssigned();
          if (need > 0 && this.once('hotHold', HOT_HOLD_EVERY)) {
            const pick = lone
              .filter((u) => dist(u.x, u.y, hot.x, hot.y) > hot.r * HOT_INSIDE_SHARE)
              .sort((a, b) => dist(a.x, a.y, hotSpot.x, hotSpot.y) - dist(b.x, b.y, hotSpot.x, hotSpot.y) || a.id - b.id)
              .slice(0, need);
            if (pick.length) {
              const hotIds = pick.map((u) => u.id);
              const hotSet = new Set(hotIds);
              g.issue(t, { type: 'attackMove', ids: hotIds, x: hotSpot.x, y: hotSpot.y, ...(hotIds.length >= 2 ? { formation: 'line' } : {}) });
              lone = lone.filter((u) => !hotSet.has(u.id));
            }
          }
        }
      }
      const loneIds = lone.map((u) => u.id);
      if (loneIds.length) g.issue(t, { type: 'attackMove', ids: loneIds, x: tx, y: ty, ...(loneIds.length >= 2 ? { formation: 'line' } : {}) });
      return;
    }

    // Gegner hält die Hot Zone (im Nebel ohne sichtbare Gegner in der Zone): freie Zonenverteidiger rücken sofort in die Hot Zone vor
    const garrison = idle.filter((u) => inZone(u) && !u.house);
    if (foeHot) {
      const push = garrison.filter((u) => !inHot(u)).map((u) => u.id);
      if (push.length) g.issue(t, { type: 'attackMove', ids: push, x: hotSpot.x, y: hotSpot.y, ...(push.length >= 2 ? { formation: 'line' } : {}) });
      return;
    }

    // Zone ist gegnerfrei: ein Teil der Besatzung überfällt eine gemerkte gegnerische FOB abseits der Zone (wer in einem Haus sitzt, bleibt).
    const left = this.startRaid(s, garrison);
    if (left.length < garrison.length) return;

    // Zone ist gegnerfrei (Klassisch): ein Teil der freien Zonenverteidiger hält die Kuppe in der Hot Zone (doppeltes Geld & Punkte)
    const sentToHot = new Set();
    if (hot && left.length) {
      const zoneTotal = s.combat.filter((u) => inZone(u) && !u.house).length;
      const want = Math.min(left.length + hotAssigned(), Math.max(HOT_HOLD_MIN, Math.round(zoneTotal * HOT_HOLD_SHARE)));
      const need = want - hotAssigned();
      if (need > 0 && this.once('hotHold', HOT_HOLD_EVERY)) {
        const pick = left
          .filter((u) => dist(u.x, u.y, hot.x, hot.y) > hot.r * HOT_INSIDE_SHARE)
          .sort((a, b) => dist(a.x, a.y, hotSpot.x, hotSpot.y) - dist(b.x, b.y, hotSpot.x, hotSpot.y) || a.id - b.id)
          .slice(0, need);
        if (pick.length) {
          const ids = pick.map((u) => u.id);
          g.issue(t, { type: 'attackMove', ids, x: hotSpot.x, y: hotSpot.y, ...(ids.length >= 2 ? { formation: 'line' } : {}) });
          for (const id of ids) sentToHot.add(id);
        }
      }
    }

    const clumped = idle.filter((u) => !u.house && !sentToHot.has(u.id) && !inHot(u) && dist(u.x, u.y, z.x, z.y) < CLUMP_DIST);
    if (clumped.length >= CLUMP_MIN) {
      const groups = CLUMP_GROUPS;
      const base = this.rng.next() * TWO_PI;
      for (let i = 0; i < groups; i++) {
        const ids = clumped.filter((_, k) => k % groups === i).map((u) => u.id);
        if (!ids.length) continue;
        const a = base + (i * TWO_PI) / groups;
        const p = this.highGround(z.x + Math.cos(a) * CLUMP_RING, z.y + Math.sin(a) * CLUMP_RING, CLUMP_HIGH_R); // Kuppen bevorzugt
        g.issue(t, { type: 'attackMove', ids, x: p.x, y: p.y, ...(ids.length >= 2 ? { formation: 'line' } : {}) });
      }
    }
  },
};
