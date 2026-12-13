// Kampf-KI: Späher, Patrouillen und Drohnen.
import { KIND_ID } from '../../data/citykinds.js';
import { supplier } from '../../game/aircraft.js';
import { BALANCE } from '../../data/balance.js';
import { UNITS } from '../../data/units.js';
import { weatherSight } from '../../game/weather.js';
import {
  DRONE_ARMY, DRONE_FROM, DRONE_MONEY, FPV_ARMY, FPV_MAX, FPV_MONEY, FPV_EVERY, FPV_TARGET_PRIO, FPV_RANGE_SHARE,
  PATROL_FLANK_FWD, PATROL_FLANK_LAT, PATROL_PEEK_FWD, PATROL_PEEK_LAT, PATROL_FOB_STANDOFF, PATROL_ARRIVE,
  PATROL_HOLD, PATROL_MARGIN, SCOUT_EVERY, SCOUT_MOVE, SCOUT_MIN_ARMY, SCOUT_FROM, SCOUT_FUEL, SCOUT_REFILL,
  WX_SCOUT_SIGHT, WX_SCOUT_ARMY, WX_SCOUT_FROM, SCOUT_EDGE, SCOUT_HOME_EVERY, DRONE_HOME_EVERY, SCOUT_HP,
  SCOUT_HP_BACK, SCOUT_MARGIN, SCOUT_STEP, SCOUT_FLEE_EVERY,
} from '../../data/ai.js';
import { dist, unitVec } from './util.js';
import { airReach } from './air.js';

const SCOUT_MONEY = UNITS.littlebird.cost.money; // Geld, ab dem ein Späher ausgebildet wird

export const scoutsMethods = {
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
      if (b) this.trainNow(b, 'littlebird');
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
      if (b) this.trainNow(b, 'drone');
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
      if (b) this.trainNow(b, 'fpv');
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
};
