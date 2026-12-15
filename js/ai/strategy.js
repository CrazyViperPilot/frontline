// Strategieebene der KI (Paket AISTR, docs/superpowers/specs/frontline6-aistr.md): wählt alle STRAT_EVERY s ein Ziel (ausbauen,
// Wirtschaft, Forschung, Luft, Angriff, verteidigen) und setzt daraus Prioritäten (Faktoren, Standard 1), die die Fachmodule an ihren
// Schwellen lesen (this.prio). Nutzt nur, was die KI ohnehin weiß: eigene Lage, gesehene Gegner (snapshot, seenFobs, seadTargets) und
// öffentliche Daten (Zone, Flaggen, Spielzeit). Zufall nur über this.rng. Stufen außerhalb STRAT_DIFFS (Leicht, Schwer) bleiben ohne Strategie.
// Methoden für AI.prototype; Zustand this.strat (im Spielstand und in ai.stateValue()).

import { UNITS } from '../data/units.js';
import {
  STRAT_DIFFS, STRAT_EVERY, STRAT_HOLD, STRAT_MARGIN, STRAT_JITTER, STRAT_START, STRAT_PRIO_MIN, STRAT_PRIO_MAX, STRAT_EARLY,
  STRAT_RICH, STRAT_TECH_EVERY, STRAT_CITY_PER_S, STRAT_AIR_ARMOR, STRAT_AIR_AA, STRAT_STRONG, STRAT_FOB_RANGE, STRAT_EXPAND,
  STRAT_ECONOMY, STRAT_TECH, STRAT_AIR, STRAT_ATTACK, STRAT_DEFEND,
  STYLE_KEYS, STYLE_AGGRESSOR, STYLE_DEFENDER, STYLE_ECONOMIST, STYLE_TECHNOLOGIST, STYLE_AIRFORCE, STYLE_OPPORTUNIST,
  STRAT_FOB_GUARD_R, STRAT_FOB_ODDS, STRAT_FOB_NEED, STRAT_FOB_DIFFS, STRAT_FOB_ZONE_ODDS, STRAT_FOB_EVERY, THREAT_PER_UNIT, UNLOCK_ORDER,
} from '../data/ai.js';
import { standsOf } from '../game/aircraft.js';
import { dist } from './army/util.js';

/** Reihenfolge der Ziele: bei Gleichstand gewinnt das frühere (feste Reihenfolge, deterministisch). */
export const STRAT_GOAL_KEYS = ['defend', 'attack', 'expand', 'economy', 'tech', 'air'];
/** Bereiche der Prioritäten in fester Reihenfolge (ai.stateValue). */
const STRAT_PRIO_KEYS = ['attack', 'reserve', 'fob', 'defense', 'research', 'air', 'city', 'train', 'fleet'];

/** Profil default (AISTR): je Ziel Gewichte (w) und Faktoren (p). Gilt für Spielstände ohne Persönlichkeit. */
const DEFAULT_PROFILE = { expand: STRAT_EXPAND, economy: STRAT_ECONOMY, tech: STRAT_TECH, air: STRAT_AIR, attack: STRAT_ATTACK, defend: STRAT_DEFEND };

/**
 * Persönlichkeit (Paket STYLE) als volles Profil: je Ziel die Gewichte und Faktoren von default, ersetzt durch die der Persönlichkeit;
 * die Faktoren `all` gelten in jedem Ziel zusätzlich (multipliziert). Für alle Persönlichkeiten gleich, keine Logik je Persönlichkeit.
 */
export function styleProfile(style) {
  const all = style.all ?? {};
  const out = {};
  for (const k of STRAT_GOAL_KEYS) {
    const w = { ...DEFAULT_PROFILE[k].w, ...style[k]?.w };
    const p = { ...DEFAULT_PROFILE[k].p, ...style[k]?.p };
    for (const [m, f] of Object.entries(all)) p[m] = (p[m] ?? 1) * f;
    out[k] = { w, p };
  }
  if (style.first) out.first = style.first;
  return out;
}

const STYLES = {
  aggressor: STYLE_AGGRESSOR, defender: STYLE_DEFENDER, economist: STYLE_ECONOMIST, technologist: STYLE_TECHNOLOGIST, airforce: STYLE_AIRFORCE, opportunist: STYLE_OPPORTUNIST,
};
/** Profile: default (AISTR) und je Persönlichkeit aus STYLE_KEYS (js/data/ai.js). */
const STRAT_PROFILES = { default: DEFAULT_PROFILE, ...Object.fromEntries(STYLE_KEYS.map((k) => [k, styleProfile(STYLES[k])])) };

/**
 * Persönlichkeit einer neuen KI (Paket STYLE): mit Strategie ein Zug aus game.rng (je Seed gleich, auch beim Abspielen, deshalb auch dann,
 * wenn `given` sie vorgibt: Replay-Start, Messläufe); ohne Strategie `default` ohne Zug (Leicht bleibt bitgleich).
 */
export function pickStyle(game, strategy, given = null) {
  if (!strategy) return 'default';
  const drawn = STYLE_KEYS[Math.floor(game.rng.next() * STYLE_KEYS.length)];
  return STRAT_PROFILES[given] ? given : drawn;
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const value = (u) => UNITS[u.type].cost.money || 0;

/** Anfangszustand der Strategie; `next` = Spielzeit der ersten Bewertung (je Team versetzt). */
export function stratMemory(goal = STRAT_START, next = 0) {
  return { goal, target: null, since: 0, next, prio: null, alarm: false, fobWaveAt: null };
}

export const strategyMethods = {
  /** Nutzt diese KI die Strategieebene? (nur STRAT_DIFFS; sonst Verhalten wie vor AISTR) */
  usesStrategy() {
    return STRAT_DIFFS.includes(this.difficulty);
  },

  /** Faktor der Priorität `key` (1 ohne Strategie oder ohne Eintrag). */
  prio(key) {
    return this.strat?.prio?.[key] ?? 1;
  },

  /** Profil (Gewichte und Faktoren) dieser KI: ihre Persönlichkeit (STYLE) oder `default`. */
  stratProfile() {
    return STRAT_PROFILES[this.profile] ?? STRAT_PROFILES.default;
  },

  /** Reihenfolge, in der die Forschung Einheiten freischaltet: zuerst die der Persönlichkeit (`first`), dann UNLOCK_ORDER. */
  unlockOrder() {
    const first = this.stratProfile().first;
    return first ? [...new Set([...first, ...UNLOCK_ORDER])] : UNLOCK_ORDER;
  },

  /** Merkmale der Lage, je 0 … 1 (Gewichte in STRAT_PROFILES). Nur eigene Sicht und öffentliche Daten. */
  stratFeatures(s) {
    const g = this.game;
    const t = this.team;
    const z = s.zone;
    const own = s.combat.reduce((a, u) => a + value(u), 0);
    const seen = s.enemies.filter((e) => e.def.range > 0).reduce((a, e) => a + value(e), 0);
    // Gegnerstärke: gesehene Gegner, mindestens die öffentliche Zonenbesatzung (Anzahl × Mittelwert wie waveNeed)
    const held = z.owner >= 0 && z.owner !== t ? z.counts[z.owner] * THREAT_PER_UNIT : 0;
    const ratio = own / (this.cfg.attackStrength + Math.max(seen, held));
    const strong = clamp01((ratio - 0.5) / (STRAT_STRONG - 0.5));
    let lostZone = 0;
    if (g.conquest) {
      const flags = g.conquest.flags;
      lostZone = flags.length ? flags.filter((f) => f.owner >= 0 && f.owner !== t).length / flags.length : 0;
    } else lostZone = z.owner >= 0 && z.owner !== t ? 1 : 0;
    const cap = this.fobCap();
    const tech = g.teams[t].tech;
    const techOn = !!g.research && g.time >= this.cfg.research[0];
    const city = g.city?.[t];
    const armor = s.enemies.filter((e) => e.def.armor !== 'inf' && !e.def.air).reduce((a, e) => a + value(e), 0);
    const airBase = standsOf(g, t).length > 0 || s.own.some((b) => b.type === 'heliport' && b.built);
    return {
      alarm: s.alarm ? 1 : 0,
      lostZone,
      strong,
      weak: 1 - strong,
      fobGap: cap > 0 ? clamp01((cap - s.fobs.length) / cap) : 0,
      early: clamp01(1 - g.time / STRAT_EARLY),
      rich: clamp01(g.teams[t].res.money / STRAT_RICH),
      techGap: techOn && tech ? 1 - clamp01((tech.done.length + (tech.cur ? 1 : 0)) / (g.time / STRAT_TECH_EVERY)) : 0,
      cityGap: city ? 1 - clamp01(city.list.length / Math.max(1, g.time * STRAT_CITY_PER_S)) : 0,
      airUse: airBase ? clamp01(armor / STRAT_AIR_ARMOR) * (1 - clamp01(this.seadTargets.size / STRAT_AIR_AA)) : 0,
    };
  },

  /** Punkte je Ziel aus Merkmalen und Gewichten, plus kleiner Zufall (this.rng) gegen feste Gleichstände. */
  stratScores(f) {
    const prof = this.stratProfile();
    const out = {};
    for (const k of STRAT_GOAL_KEYS) {
      const gw = prof[k]?.w ?? {};
      let v = gw.base ?? 0;
      for (const [m, x] of Object.entries(gw)) if (m !== 'base') v += x * (f[m] ?? 0);
      out[k] = v + this.rng.next() * STRAT_JITTER;
    }
    return out;
  },

  /** Faktoren des Ziels (begrenzt, je Schwierigkeit über cfg.stratClamp enger), als Tabelle in der Reihenfolge STRAT_PRIO_KEYS. */
  stratPrio(goal) {
    const set = this.stratProfile()[goal]?.p ?? {};
    const out = {};
    const lim = this.cfg.stratClamp ?? {}; // je Schwierigkeit engere Grenzen (BALANCE.difficulty, Schwer)
    for (const k of STRAT_PRIO_KEYS) {
      const [lo, hi] = lim[k] ?? [STRAT_PRIO_MIN, STRAT_PRIO_MAX];
      out[k] = Math.max(lo, STRAT_PRIO_MIN, Math.min(hi, STRAT_PRIO_MAX, set[k] ?? 1));
    }
    return out;
  },

  /**
   * Angriffsziel (Klassisch, Daniel 2026-12-13): die Zone, oder eine gesehene gegnerische FOB nahe der Zone, wenn die KI die Zone mit
   * klarer Überzahl hält (zoneSafe). Die Stadt ist nie Wellenziel. Eroberung: null (Flaggenwahl bleibt bei flagTarget).
   */
  stratTarget(s) {
    const g = this.game;
    if (g.conquest) return null;
    const z = s.zone;
    if (!STRAT_FOB_DIFFS.includes(this.difficulty)) return { kind: 'zone', id: null };
    if (this.zoneSafe(z)) {
      const fob = [...this.seenFobs.values()]
        .filter((b) => b.alive && b.built && !b.main && b.team !== this.team && dist(b.x, b.y, z.x, z.y) <= STRAT_FOB_RANGE)
        .sort((a, b) => dist(a.x, a.y, z.x, z.y) - dist(b.x, b.y, z.x, z.y) || a.id - b.id)[0];
      if (fob) return { kind: 'fob', id: fob.id };
    }
    return { kind: 'zone', id: null };
  },

  /** Hält die KI die Zone mit klarer Überzahl (öffentliche Zählung, STRAT_FOB_ZONE_ODDS)? Dann darf eine Welle auf eine FOB gehen. */
  zoneSafe(z) {
    if (z.owner !== this.team) return false;
    const foes = Math.max(0, ...z.counts.filter((_, i) => i !== this.team));
    return z.counts[this.team] >= STRAT_FOB_ZONE_ODDS * foes && z.counts[this.team] > 0;
  },

  /** Lebt das Ziel noch (FOB steht und gehört dem Gegner)? */
  stratTargetValid() {
    const tg = this.strat.target;
    if (tg?.kind !== 'fob') return true;
    const b = this.seenFobs.get(tg.id);
    return !!b && b.alive && b.team !== this.team;
  },

  /** Gegnerische FOB, auf die die nächste Welle gehen soll, mit geforderter Stärke; sonst null (Welle auf die Zone). */
  fobWave(s) {
    const tg = this.strat?.target;
    if (tg?.kind !== 'fob' || this.strat.goal !== 'attack' || !this.stratTargetValid()) return null;
    if (!this.zoneSafe(s.zone) || this.game.time - (this.strat.fobWaveAt ?? -Infinity) < STRAT_FOB_EVERY) return null;
    const b = this.seenFobs.get(tg.id);
    const guard = s.enemies.filter((e) => e.def.range > 0 && dist(e.x, e.y, b.x, b.y) <= STRAT_FOB_GUARD_R).reduce((a, e) => a + value(e), 0);
    return { fob: b, need: Math.max(STRAT_FOB_NEED * this.cfg.attackStrength, STRAT_FOB_ODDS * guard) / this.prio('attack') };
  },

  /**
   * Strategie bewerten (am Anfang von think, nach dem Lagebild): im Takt STRAT_EVERY oder sofort bei Alarm bzw. verlorenem Ziel.
   * Hysterese: ein Ziel gilt mindestens STRAT_HOLD s (Verteidigen ausgenommen) und wird nur bei STRAT_MARGIN mehr Punkten abgelöst.
   */
  strategize(s) {
    if (!this.usesStrategy()) return;
    const g = this.game;
    const st = this.strat;
    const event = (s.alarm && !st.alarm) || !this.stratTargetValid(); // Alarm beginnt, Angriffsziel verloren
    st.alarm = !!s.alarm;
    if (g.time < st.next && !event) return;
    st.next = g.time + STRAT_EVERY;
    const scores = this.stratScores(this.stratFeatures(s));
    let best = STRAT_GOAL_KEYS[0];
    for (const k of STRAT_GOAL_KEYS) if (scores[k] > scores[best]) best = k;
    const held = g.time - st.since < STRAT_HOLD && best !== 'defend';
    const better = scores[best] > scores[st.goal] * (1 + STRAT_MARGIN);
    if (best !== st.goal && !held && better) {
      st.goal = best;
      st.since = g.time;
    }
    st.prio = this.stratPrio(st.goal);
    st.target = st.goal === 'attack' ? this.stratTarget(s) : null;
  },

  /** Strategie-Zustand für die Prüfsumme (Replay-Vertrag §5, R1–R4); null ohne Strategie (Leicht, Schwer: Prüfsumme wie vor AISTR). */
  stateValue() {
    if (!this.usesStrategy()) return null;
    const st = this.strat;
    return [st.goal, st.target?.kind ?? null, st.target?.id ?? null, st.since, st.next, st.alarm, st.fobWaveAt, st.prio ? STRAT_PRIO_KEYS.map((k) => st.prio[k]) : null, this.profile];
  },
};
