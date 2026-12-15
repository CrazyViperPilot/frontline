// Kampf-KI: Hubschrauber, Jets, Luftziele und U-2.
import { CITY } from '../../data/city.js';
import { standsOf, freeSpace, isHighAlt } from '../../game/aircraft.js';
import { heliTrainCheck } from '../../game/helipad.js';
import { alertable, alertOn } from '../../game/scramble.js';
import { supplyOf } from '../../game/transport.js';
import { marketBuyPrice } from '../../game/city/query.js';
import { BALANCE } from '../../data/balance.js';
import { UNITS } from '../../data/units.js';
import {
  SEAD_UNIT_TYPES, SEAD_BLDG_TYPES, SEAD_ROOFS, SEAD_MEMORY, SEAD_STALE_R, SEAD_ZONE_PAD, JAM_TARGETS, JET_GROUP,
  JET_EVERY, JET_QUEUE, JET_SAVE_MIN_ARMY, JET_SAVE_MAX, JET_SAVE_PAUSE, JET_SAVE_COOLDOWN, JET_STEEL_LOTS,
  GUNSHIPS, GUN_FROM, GUN_RESERVE, GUN_SAVE_FROM, GUN_SAVE_MAX, GUN_SAVE_PAUSE, GUN_SAVE_COOLDOWN, STRIKE_EVERY,
  STRIKE_MIN, STRIKE_CLUSTER_R, STRIKE_CONTACT_R, STRIKE_CONTACT_MUL, STRIKE_AA_MARGIN, STRIKE_AA_DMG,
  STRIKE_AIR_MIN, RECON_FOBS, GUN_EVERY, GUN_HP, GUN_HP_BACK, GUN_FUEL, GUN_AMMO, GUN_MIN, GUN_REACH, GUN_AA_MARGIN,
  GUN_CHASE, GUN_HOME_R,
} from '../../data/ai.js';
import { block, ready as cooldownReady } from '../cooldown.js';
import { dist } from './util.js';
import { nearestOf } from '../../game/teams.js';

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

export const airMethods = {
  /**
   * Kampfhubschrauber (Paket „KI-Einheiten“, begrenzt sparend seit Paket „KI-Heliports und Kampfhubschrauber“): hält GUNSHIPS[Schwierigkeit]
   * ab GUN_FROM Kampfeinheiten (Heliport der Stadt). Bei freiem Heliport ohne Alarm spart sie höchstens GUN_SAVE_MAX s (danach
   * GUN_SAVE_PAUSE s Pause; nach Bestellung GUN_SAVE_COOLDOWN s), damit die Armee nie verhungert. Einsatz: gunshipOps.
   */
  gunships(s) {
    const g = this.game;
    this.saveForGunship = false;
    this.cityMem.gunSave = false;
    const want = Math.round((GUNSHIPS[this.difficulty] ?? 0) * this.prio('fleet')); // Persönlichkeit Luftwaffe (STYLE): mehr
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
    if (g.time >= GUN_SAVE_FROM / this.prio('air') && !needFirstJet && !s.alarm && cooldownReady(this.memo, 'gunSavePause', g.time)) {
      if (this.gunSaveSince === null) this.gunSaveSince = g.time;
      if (g.time - this.gunSaveSince >= GUN_SAVE_MAX * this.prio('air')) {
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
    const want = Math.round((GUNSHIPS[this.difficulty] ?? 0) * this.prio('fleet')); // Persönlichkeit Luftwaffe (STYLE): mehr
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
    const want = Math.round((CITY.ai.jets[this.difficulty] ?? CITY.ai.jets.normal) * this.prio('fleet')); // Persönlichkeit Luftwaffe (STYLE): mehr Jets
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
        ordered = this.trainNow(b, type).ok;
        if (ordered) block(this.memo, 'jetSavePause', JET_SAVE_COOLDOWN, g.time);
      }
      if (!ordered && type && b && total < (CITY.ai.jetSave[this.difficulty] ?? 0)) {
        // Sparen (Paket „Luftwaffe der KI“, begrenzt seit Paket „KI-Sparlogik“): nur mit genug Bodentruppen und ohne Alarm,
        // höchstens JET_SAVE_MAX s je Versuch (danach JET_SAVE_PAUSE s Pause), damit Bodentruppen nicht dauerhaft einfrieren
        if ((s.combat?.length ?? 0) >= JET_SAVE_MIN_ARMY && !s.alarm && cooldownReady(this.memo, 'jetSavePause', g.time)) {
          if (this.jetSaveSince === null) this.jetSaveSince = g.time;
          if (g.time - this.jetSaveSince >= JET_SAVE_MAX * this.prio('air')) {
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
      if (b && steelFor(g, t, 'u2')) this.trainNow(b, 'u2');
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
};
