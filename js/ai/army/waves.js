// Kampf-KI: Formation, Flanke und Überfälle.
import { BALANCE } from '../../data/balance.js';
import {
  RAID_MIN, RAID_MIN_NORMAL, RAID_SHARE, RAID_SHARE_NORMAL, RAID_SIZE_MIN, RAID_KEEP_MIN, RAID_EVERY,
  RAID_EVERY_NORMAL, RAID_GUARD_R, RAID_MAX_GUARDS, FLANK_TYPES, FLANK_WAVE_MIN, FLANK_MOBILE_MIN, FLANK_MAIN_MIN,
  FLANK_SHARE, FLANK_MIN_DIST, FLANK_OFFSET, FLANK_OFFSET_SHARE, FLANK_FORWARD, FLANK_REAR_PUSH, FLANK_ARTY_R,
  FLANK_DEF_R, FLANK_DEF_BLDGS, FLANK_MARGIN, FORM_COLUMN_DIST, FORM_LINE_FOES, FORM_LINE_SPREAD, ARTY_HV_TYPES,
  RAID_FAR,
} from '../../data/ai.js';
import { DEF_RANGE, ZONE_FOB_R, dist, unitVec } from './util.js';
import { enemiesOf } from '../../game/teams.js';

export const centroid = (list) => ({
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

export const wavesMethods = {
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
};
