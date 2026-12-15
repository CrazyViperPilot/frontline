// KI-Gegner, Produktion und Forschung: Ausbildung in Kaserne, Fabrikhalle und Heliport der Stadt, Gegenmischung, Forschung, Kommandeur.
// Methoden der Klasse AI (js/ai/ai.js), eingehängt über Object.assign. Befehle nur über game.issue. Kein DOM.

import { heliTrainCheck } from '../../game/helipad.js';
import { trainRate } from '../../game/transport.js';
import { isRunning, startBlock } from '../../game/trainqueue.js';
import { BALANCE } from '../../data/balance.js';
import { CITY } from '../../data/city.js';
import { UNITS } from '../../data/units.js';
import { hasCommander } from '../../game/commander.js';
import { researchBlock, unitOpen, unitSoon, trainType, RESEARCH_KEYS } from '../../game/research.js';
import { RESEARCH } from '../../data/research.js';
import { COUNTER_FLOOR, QUEUE_RICH, QUEUE_LONG, QUEUE_SHORT, MIX, COUNTER_MIN, COUNTER_WEIGHT, AIR_PER, AIR_MAX, AIR_SPLIT, AIR_MEMORY, SNIPER_FROM, SNIPER_ARMY, SNIPER_SHARE, SHARE_CAP, MEDIC_EVERY, MEDIC_MAX, MANPADS_SPLIT, MANPADS_MAX, FLAMER_MAX, RECON_ARMY, RECOVERY_VEH, JAM_TARGETS, JAM_PUSH_AHEAD, ESCORT_TYPES, ESCORT_EVERY, ESCORT_DIST, GATHER_DIST, FIELD_MUL, ART_SHARE, ART_FROM, ARTY_ARMY, ARTY_MONEY, MORTAR_MAX, MLRS_MAX, CMD_RESERVE, CMD_FROM, UPGRADES, UPGRADE_RESERVE, HELI_MIN_MONEY, ENG_BASE, ENG_MORE, ENG_MORE_FOBS, TRUCK_QUEUE_MAX, TRAIN_PER_THINK, SAVE_DEFICIT, SAVE_STEEL_DEFICIT, COUNTER_ARMOR_W, TANK_MIN_SHARE, UPGRADE_QUEUE, UPGRADE_LEAN_MUL, CLUSTER_R } from '../../data/ai.js';
import { dist, unitVec, mainCluster } from './util.js';

export const produceMethods = {
  /** Eingereihte Einheiten eines Typs in den Warteschlangen. */
  queued(s, unitType) {
    let n = 0;
    for (const b of s.producers) for (const e of b.queue) if ((e.unit ?? e) === unitType) n++;
    return n;
  },

  fobCap() {
    // Strategieziel „ausbauen“ (Paket AISTR, Faktor fob > 1): eine FOB mehr, höchstens fob.max
    return this.prio('fob') > 1 ? Math.min(BALANCE.fob.max, this.cfg.fobCap + 1) : this.cfg.fobCap;
  },

  // ---- Geld und Platzsuche ----------------------------------------------------------

  /** Darf die KI die Einheit ausbilden (Forschung schaltet sie frei, RESEARCH.unitReq)? Gesperrtes wird nie bestellt oder angespart. */
  unitOk(type) {
    return unitOpen(this.game, this.team, type);
  },

  /** Kampfeinheit ausbilden: Geld da (Einheiten kosten nur Geld). */
  canTrain(type) {
    return this.game.teams[this.team].res.money >= (UNITS[type].cost.money || 0);
  },

  // ---- Produktion ------------------------------------------------------------------

  /**
   * Ausbildung mit Stahlbedarf (Paket „Knappes Geld“): scheitert sie, weil der Stahl im Stadtlager fehlt, merkt sich die KI den Bedarf
   * (cityMem.steelWant); aiMarket kauft dann am Markt, solange der Preis passt (CITY.ai.steelWait, metalMaxPrice).
   */
  trainOrWant(b, type) {
    const g = this.game;
    const r = this.trainNow(b, type);
    const need = CITY.metalCost[type] ?? 0;
    if (!r.ok && need && (g.city?.[this.team]?.metal ?? 0) < need) this.cityMem.steelWant = { amount: need, cost: UNITS[type].cost.money, time: g.time };
    return r;
  },

  /**
   * Ausbildung nur, wenn der Auftrag jetzt starten könnte (Paket „Ausbildung: Warteschlange“): Seit bezahlt wird erst beim Start, nimmt
   * cmdTrain auch unbezahlbare Aufträge an; mit now: true lehnt er sie wie früher ab (Geld, Stahl, Einwohner, Limit).
   */
  trainNow(b, type) {
    return this.game.issue(this.team, { type: 'train', buildingId: b.id, unit: type, now: true });
  },

  /**
   * Hängende Aufträge zurücknehmen: Wartet der vorderste wartende Auftrag an einem freien Platz auf etwas, das fehlt (Geld, Stahl …),
   * nimmt die KI alle wartenden Aufträge des Gebäudes zurück (kostenlos, noch nicht bezahlt), damit nichts dahinter hängen bleibt.
   */
  dropStuck(s) {
    for (const b of s.producers) {
      if (!b.queue?.length) continue;
      let run = 0;
      while (run < b.queue.length && isRunning(b.queue[run])) run++;
      if (run >= b.queue.length || run >= (b.trainSlots ?? BALANCE.trainSlots)) continue;
      if (!startBlock(this.game, b, b.queue[run].unit).length) continue;
      while (b.queue.length && !isRunning(b.queue[b.queue.length - 1])) this.game.issue(this.team, { type: 'cancelTrain', buildingId: b.id });
    }
  },

  /** Ausbildende Einrichtung für `type` (Kaserne, Fabrikhalle, Heliport, Stellplatz): kürzeste Warteschlange. */
  pickProducer(s, type, qmax, towardZone) {
    if (!this.unitOk(type)) return null; // noch nicht erforscht
    let best = null;
    let bestKey = Infinity;
    for (const b of s.producers) {
      if (!b.built || !b.produces.includes(type) || b.queue.length >= qmax) continue;
      if (b.queue.length >= (b.trainSlots ?? BALANCE.trainSlots)) continue; // kein freier Platz: die KI reiht nur ein, was sofort startet (now: true)
      if (trainRate(this.game, b) <= 0) continue; // ohne Straßenanschluss zum Lager steht die Ausbildung still (rate 0)
      if (UNITS[type]?.air && !UNITS[type].jet && heliTrainCheck(this.game, b)) continue; // Heliport belegt (ein Hubschrauber je Heliport, seit v5.51)
      const key = b.queue.length * 100000 + (towardZone ? dist(b.x, b.y, s.zone.x, s.zone.y) : b.id);
      if (key < bestKey) {
        bestKey = key;
        best = b;
      }
    }
    return best;
  },

  /**
   * Baufahrzeuge (Ersatz zuerst – sie bauen Verteidigung), LKW, dann Kampfeinheiten nach Zielmischung (FOB-Fahrzeuge: expand).
   * Einheiten kosten Geld (Fahrzeuge auch Stahl); ausgebildet wird in Kaserne, Fabrikhalle und Heliport der Stadt.
   */
  produce(s) {
    const g = this.game;
    const t = this.team;
    const res = g.teams[t].res;
    // Festung (seit v5.164): Hubschrauber vor Bauzeug und LKW, sobald Turm, Geld und Stahl da sind (sonst verbraucht die Armee den Stahl)
    if (!s.helis.length && !this.queued(s, 'transporter') && s.own.some((b) => b.type === 'tower' && b.built)
      && res.money >= UNITS.transporter.cost.money && (g.city?.[t]?.metal ?? 0) >= (CITY.metalCost.transporter ?? 0)) this.buyHeli(s);
    this.dropStuck(s); // wartende Aufträge, die nicht starten können, zurücknehmen (bezahlt wird erst beim Start)
    const qmax = res.money > QUEUE_RICH / this.prio('train') ? QUEUE_LONG : QUEUE_SHORT; // Strategie (AISTR): Wirtschaft bildet weniger aus
    this.escort(s); // Sanitäter und Störsender rücken zur Armee nach (K1)

    // Baufahrzeuge: 1 (2 ab 3 FOBs)
    const engWant = s.fobs.length >= ENG_MORE_FOBS ? ENG_MORE : ENG_BASE;
    const engHave = s.engineers.length + this.queued(s, 'engineer');
    if (engHave < engWant) {
      if (res.money >= UNITS.engineer.cost.money) {
        const b = this.pickProducer(s, 'engineer', BALANCE.queueMax - 1, false);
        if (b) this.trainNow(b, 'engineer');
      } else if (!s.engineers.length) {
        return; // ohne Baufahrzeug droht die Eliminierung: Geld dafür sparen
      }
    }

    // LKW nach Rollen
    const quota = this.truckQuota(s);
    const truckHave = s.trucks.length + this.queued(s, 'truck');
    if (truckHave < quota.total && res.money >= UNITS.truck.cost.money) {
      const b = this.pickProducer(s, 'truck', TRUCK_QUEUE_MAX, false);
      if (b) this.trainNow(b, 'truck');
    }


    if (this.saveForScout || this.saveForResearch || this.saveForFob || this.saveForJet || this.saveForGunship || this.cityMem.airportSave) return; // Geld für Späher, Stufe, FOB-Fahrzeug, Jet, Kampfhubschrauber bzw. Bahn sparen
    // Festung (seit v5.26): steht ein Turm und fehlt der Transporthubschrauber, zuerst auf ihn sparen (buyHeli in fortify kauft ihn)
    if (!s.helis.length && !this.queued(s, 'transporter') && this.unitOk('transporter') && s.own.some((b) => b.type === 'tower' && b.built)) {
      if (res.money < UNITS.transporter.cost.money + HELI_MIN_MONEY) return;
      // Auch der Stahl für den Hubschrauber geht vor (seit v5.164): fehlt er im Stadtlager, spart die KI ihn und meldet den Bedarf am Markt
      const need = CITY.metalCost.transporter ?? 0;
      if ((g.city?.[t]?.metal ?? 0) < need) {
        this.cityMem.steelWant = { amount: need, cost: UNITS.transporter.cost.money, time: g.time, max: CITY.ai.metalMaxPriceHeli };
        return;
      }
    }

    const mix = this.counterMix(s);

    // Kampfeinheiten: welche Typen sind gerade ausbildbar? Noch nicht erforschte (RESEARCH.unitReq) zählen in der Mischung mit
    // (`mixed`), werden aber nicht bestellt: die freien Sorten wachsen nur bis zu ihrem eigenen Anteil, statt den Anteil der
    // gesperrten mit billiger Infanterie zu füllen (die Einwohner und Geld der Stadt bindet); das Geld bleibt für Stadt und Forschung.
    // Ausbaustufen (Kampfpanzer A2): die Mischung nennt die Grundart, ausgebildet wird die freie Ausbaustufe (trainType); gezählt beide.
    const real = (u) => trainType(g, t, u);
    const avail = new Set();
    const mixed = new Set();
    for (const b of s.producers) {
      if (!b.built || b.queue.length >= qmax) continue;
      for (const u of b.produces) {
        if (!mix[u]) continue;
        mixed.add(u);
        if (this.unitOk(real(u))) avail.add(u);
      }
    }
    if (!avail.size) return;
    const locked = mixed.size > avail.size;
    let sumW = 0;
    for (const u of mixed) sumW += mix[u];
    const counts = {};
    for (const u of mixed) {
      const r = real(u);
      counts[u] = s.units.filter((x) => x.type === u || x.type === r).length + this.queued(s, u) + (r !== u ? this.queued(s, r) : 0);
    }
    let total = 0;
    for (const u of mixed) total += counts[u];

    // Global nach Defizit: der wichtigste Typ bekommt die knappen Mittel. Fehlt er nur an Geld, wird gespart;
    // fehlt Stahl für einen wichtigen Typ (Defizit > SAVE_STEEL_DEFICIT, Paket „KI-Panzer und Stahl“), wird der Stahl zurückgehalten
    // und der Bedarf für den Markt gemerkt – Infanterie (0 Stahl) darf weiter ausbilden, günstigere Fahrzeuge aber nicht.
    // Scheitert ein Auftrag aus anderem Grund (z. B. fehlende Einwohner), kommt der nächste Typ dran.
    const city = g.city?.[t];
    const failed = new Set();
    for (let k = 0, tries = 0; k < TRAIN_PER_THINK && tries < avail.size; tries++) {
      const entries = [];
      for (const u of avail) if (!failed.has(u)) entries.push({ u, deficit: (mix[u] / sumW) * (total + 1) - counts[u] });
      if (locked) for (let i = entries.length - 1; i >= 0; i--) if (entries[i].deficit <= 0) entries.splice(i, 1); // über dem eigenen Anteil: sparen
      entries.sort((a, c) => c.deficit - a.deficit);
      let pick = null;
      let saveSteel = false;
      for (const e of entries) {
        const ru = real(e.u);
        const b = this.pickProducer(s, ru, qmax, true);
        if (!b) continue;
        const needSteel = city ? (CITY.metalCost[ru] ?? 0) : 0;
        if (saveSteel && needSteel > 0) continue; // Stahl für wichtigere Einheit mit hohem Defizit zurückhalten
        if (!this.canTrain(ru)) {
          if (e.deficit > SAVE_DEFICIT) break; // sparen
          continue;
        }
        if (needSteel > 0 && city.metal < needSteel) {
          if (!saveSteel) this.cityMem.steelWant = { amount: needSteel, cost: UNITS[ru].cost.money, time: g.time };
          if (e.deficit > SAVE_STEEL_DEFICIT) saveSteel = true;
          continue;
        }
        pick = { b, u: e.u, ru };
        break;
      }
      if (!pick) break;
      const r = this.trainOrWant(pick.b, pick.ru);
      if (!r.ok) {
        failed.add(pick.u);
        continue;
      }
      counts[pick.u]++;
      total++;
      k++;
    }
  },

  /**
   * Zielmischung der Kampfeinheiten, gegen die gesehene Gegnerarmee angepasst (ab COUNTER_MIN sichtbaren Kampfeinheiten):
   * viel Gepanzertes → mehr PAK und Panzer, viel Infanterie → mehr Schützen und Schützenpanzer. Sonst die Grundmischung MIX.
   */
  counterMix(s) {
    const base = this.counterBase(s);
    if (this.difficulty === 'easy') return base;
    const shares = {}; // Zielanteil je Sorte an den Kampfeinheiten; der Rest bleibt der Grundmischung
    const add = (u, v) => {
      if (v > 0) shares[u] = (shares[u] ?? 0) + v; // Luftarten ohne gesehene Ziele tragen nichts bei
    };
    // Luftabwehr (seit v5.71): Hubschrauber und Flugzeuge getrennt gemerkt (AIR_MEMORY s), Gepard, Flak und SAM nach AIR_SPLIT
    const heli = this.rememberSeen('heli', s.enemies.filter((e) => e.def.air && !e.def.jet).length);
    const jet = this.rememberSeen('jet', s.enemies.filter((e) => e.def.jet).length);
    const total = Math.min(AIR_MAX, (heli + jet) * AIR_PER);
    if (total > 0) {
      const ph = heli / (heli + jet);
      for (const [u, v] of Object.entries(AIR_SPLIT.heli)) add(u, total * ph * v);
      for (const [u, v] of Object.entries(AIR_SPLIT.jet)) add(u, total * (1 - ph) * v);
    }
    // Scharfschützen (seit v5.71, Normal und Schwer): gegen viele sichtbare gegnerische Soldaten, wenn die KI selbst eine Armee hat
    const foeInf = s.enemies.filter((e) => e.def.armor === 'inf' && !e.def.air).length;
    if (foeInf >= SNIPER_FROM && (s.combat?.length ?? 0) >= SNIPER_ARMY) add('sniper', SNIPER_SHARE);
    // Panzerhaubitze (seit v5.26): ab ART_FROM Kampfeinheiten
    if ((s.combat?.length ?? 0) >= ART_FROM) add('pzh', ART_SHARE);
    this.supportShares(s, add, total);
    this.artyShares(s, add); // Mörsertrupp und Raketenwerfer (K2)
    let extra = Object.values(shares).reduce((a, v) => a + v, 0);
    if (extra <= 0 && base === MIX) return base;
    if (extra > SHARE_CAP) {
      // Sonderziele zusammen höchstens SHARE_CAP (sonst bliebe für die Grundmischung nichts übrig)
      const f = SHARE_CAP / extra;
      for (const u of Object.keys(shares)) shares[u] *= f;
      extra = SHARE_CAP;
    }
    // Die Grundmischung schrumpft auf den Rest, damit jede Sorte genau ihren Zielanteil hat
    const rest = 1 - extra;
    const sum = Object.values(base).reduce((a, v) => a + v, 0);
    const k = rest / sum;
    const out = {};
    for (const [u, v] of Object.entries(base)) out[u] = v * k;
    // Paket „KI-Panzer und Stahl“: Mindestanteil Kampfpanzer an der Gesamtmischung schützen (aus dem Rest der Grundmischung)
    const minTank = Math.min(TANK_MIN_SHARE, rest);
    if ((out.tank ?? 0) < minTank && rest - (out.tank ?? 0) > 0) {
      const scale = (rest - minTank) / (rest - (out.tank ?? 0));
      for (const u of Object.keys(base)) if (u !== 'tank') out[u] *= scale;
      out.tank = minTank;
    }
    for (const [u, v] of Object.entries(shares)) out[u] = v;
    return out;
  },

  /**
   * Unterstützer (Paket K1): Zielanteile je Sorte an den Kampfeinheiten, über `add` in counterMix eingetragen.
   * Anzahlen (1 Stück, höchstens N) werden als Anteil an den Kampfeinheiten gerechnet (je Stück 1/Armee).
   */
  supportShares(s, add, airTotal) {
    const army = Math.max(1, s.combat?.length ?? 0);
    const own = s.units ?? [];
    const per = (n) => n / army;
    // Sanitäter: 1 je MEDIC_EVERY eigener Infanterie, höchstens MEDIC_MAX
    const inf = own.filter((u) => u.def.armor === 'inf' && !u.def.air).length;
    add('medic', per(Math.min(MEDIC_MAX, Math.floor(inf / MEDIC_EVERY))));
    // MANPADS: Anteil wie die Flak (MANPADS_SPLIT des Luftabwehr-Gesamtanteils), höchstens MANPADS_MAX
    if (airTotal > 0) add('manpads', Math.min(airTotal * MANPADS_SPLIT, per(MANPADS_MAX)));
    // Flammenwerfer: gegen Gegner, die Häuser besetzen (Häuserkampf; gemerkt wie die Luftziele)
    if (this.rememberSeen('house', s.enemies.filter((e) => e.house).length) > 0) add('flamer', per(FLAMER_MAX));
    // Aufklärungsfahrzeug: 1 ab RECON_ARMY Kampfeinheiten (fährt als Kampfeinheit mit der Armee)
    if ((s.combat?.length ?? 0) >= RECON_ARMY) add('scout', per(1));
    // Bergepanzer: 1 ab RECOVERY_VEH eigenen Bodenfahrzeugen (repariert selbst)
    const veh = own.filter((u) => u.def.armor !== 'inf' && !u.def.air).length;
    if (veh >= RECOVERY_VEH) add('recovery', per(1));
    // Störsender: 1, wenn Gegner Flugabwehr gesehen hat (gemerkt, inkl. SAM-Turm) und die KI selbst Luftfahrzeuge besitzt
    const aaTowers = (this.game.buildings ?? []).filter((b) => b.alive && b.built && b.team !== this.team && b.type === 'tower' && b.roof === 'sam' && this.game.sees(this.team, b)).length;
    const aa = this.rememberSeen('aa', s.enemies.filter((e) => JAM_TARGETS.includes(e.type)).length + aaTowers);
    if (aa > 0 && own.some((u) => u.def.air)) add('jammer', per(1));
  },

  /**
   * Artillerie (Paket K2, angepasst in „KI-Artillerie an der Front“): ab ARTY_ARMY Kampfeinheiten je ein Mörsertrupp (höchstens
   * MORTAR_MAX, Preis + ARTY_MONEY) und ein Raketenwerfer (höchstens MLRS_MAX, ab Geld über ARTY_MONEY, damit produce() auf ihn spart).
   * Alle indirekten Einheiten stehen hinter der Front (artillery() in artillery.js) und schießen gezielt (artilleryFire).
   */
  artyShares(s, add) {
    if ((s.combat?.length ?? 0) < ARTY_ARMY) return;
    const army = s.combat.length;
    const money = this.game.teams[this.team].res.money;
    if (money >= UNITS.mortarteam.cost.money + ARTY_MONEY) add('mortarteam', MORTAR_MAX / army);
    if (money > ARTY_MONEY) add('mlrs', MLRS_MAX / army);
  },

  /**
   * Sanitäter, Störsender und Bergepanzer (Paket K1 / „KI-Aufklärung und SEAD“ / „KI-Einheiten-Mikro“) folgen der größten
   * Kampfgruppe (mainCluster): bei erkannter gegnerischer Lenk-Flugabwehr rückt der Störsender gezielt mit dem vorderen Frontstoß
   * (um JAM_PUSH_AHEAD Richtung Lenk-Flugabwehr/Zone verschoben); Bergepanzer folgen bevorzugt gepanzerten Fahrzeugen und werden
   * nicht von laufenden Reparaturen im Umkreis pickupRange abgezogen.
   */
  escort(s) {
    if (!s.combat?.length || !this.once('escort', ESCORT_EVERY)) return;
    const center = (list) => {
      if (!list.length) return null;
      if (this.game.conquest) return mainCluster(list, CLUSTER_R);
      let x = 0;
      let y = 0;
      for (const u of list) {
        x += u.x;
        y += u.y;
      }
      return { x: x / list.length, y: y / list.length };
    };
    const ground = s.combat.filter((u) => !u.def?.air && !u.house);
    const mainPos = center(ground.length ? ground : s.combat);
    if (!mainPos) return;
    const armor = [...s.combat, ...(s.artillery ?? [])].filter((u) => !u.def?.air && u.def?.armor !== 'inf' && !u.house);
    const armorPos = center(armor) ?? mainPos;
    const guidedSead = [...(this.seadTargets?.values() ?? [])].filter((r) => r.guided);
    const seenGuided = (s.enemies ?? []).filter((e) => JAM_TARGETS.includes(e.type));
    const hasGuided = guidedSead.length > 0 || seenGuided.length > 0 || ((this.airMemo?.aa?.n ?? 0) > 0 && this.airMemo.aa.t != null && this.game.time - this.airMemo.aa.t <= AIR_MEMORY);
    let jamPos = null;
    if (hasGuided) {
      const field = s.ax != null ? ground.filter((u) => dist(u.x, u.y, s.ax, s.ay) > GATHER_DIST * FIELD_MUL) : ground;
      const pool = field.length ? field : ground.length ? ground : s.combat;
      let jx = mainPos.x;
      let jy = mainPos.y;
      if (this.game.conquest) {
        const cl = mainCluster(pool, CLUSTER_R);
        if (cl) {
          jx = cl.x;
          jy = cl.y;
        }
      } else {
        const sorted = s.ax != null ? pool.slice().sort((a, b) => dist(b.x, b.y, s.ax, s.ay) - dist(a.x, a.y, s.ax, s.ay)) : pool;
        const front = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.5)));
        jx = front.reduce((a, u) => a + u.x, 0) / front.length;
        jy = front.reduce((a, u) => a + u.y, 0) / front.length;
      }
      const aaPool = guidedSead.length ? guidedSead : seenGuided;
      const aim = aaPool.length
        ? aaPool.slice().sort((a, b) => dist(a.x, a.y, jx, jy) - dist(b.x, b.y, jx, jy))[0]
        : s.zone;
      if (aim && dist(jx, jy, aim.x, aim.y) > JAM_PUSH_AHEAD) {
        const v = unitVec(aim.x - jx, aim.y - jy);
        jx += v.x * JAM_PUSH_AHEAD;
        jy += v.y * JAM_PUSH_AHEAD;
      }
      jamPos = { x: jx, y: jy };
    }
    const damagedVeh = (s.units ?? []).filter((v) => v.alive && !v.house && !v.def?.air && v.def?.armor !== 'inf' && v.hp < v.maxHp);
    const pickR = UNITS.recovery.pickupRange;
    for (const u of s.units ?? []) {
      if (!ESCORT_TYPES.includes(u.type) || u.order.type !== 'idle') continue;
      if (u.type === 'recovery' && damagedVeh.some((v) => v !== u && dist(u.x, u.y, v.x, v.y) <= pickR)) continue;
      const goal = u.type === 'jammer' && jamPos ? jamPos : u.type === 'recovery' ? armorPos : mainPos;
      if (dist(u.x, u.y, goal.x, goal.y) <= ESCORT_DIST) continue;
      this.game.issue(this.team, { type: 'move', ids: [u.id], x: goal.x, y: goal.y });
    }
  },

  /**
   * Gemerkte Zahl gesehener Ziele einer Art (`heli`, `jet`, `aa`, `house` …): die größte Zahl gleichzeitig gesehener Ziele,
   * AIR_MEMORY s nach dem letzten Sehen vergessen (dann 0). Seit K1 für alle Arten (auch Flugabwehr und besetzte Häuser).
   */
  rememberSeen(kind, n) {
    const now = this.game.time;
    const memo = this.airMemo;
    const m = (memo[kind] ??= { n: 0, t: -1e9 });
    if (n > 0) {
      m.n = Math.max(m.n, n);
      m.t = now;
    } else if (now - m.t > AIR_MEMORY) m.n = 0;
    return m.n;
  },

  /** Grundmischung der Bodentruppen, gegen die gesehene Gegnerarmee angepasst (nach Geldwert gewichtet, siehe counterMix). */
  counterBase(s) {
    const foes = s.enemies.filter((e) => e.def.range > 0 && !e.def.air);
    if (!this.cfg.counter || foes.length < COUNTER_MIN) return MIX;
    // Paket „KI-Panzer und Stahl“: nach Geldwert gewichten, damit kostenlose Nachschub-Schützen den Panzeranteil nicht zerdrücken
    let armCost = 0;
    let totalCost = 0;
    for (const e of foes) {
      const c = e.def.cost?.money || 0;
      totalCost += c;
      if (e.def.armor !== 'inf') armCost += c;
    }
    const armored = totalCost > 0 ? armCost / totalCost : 0;
    // Gepanzerte Gegner: PAK und Panzer rauf (doppelt gewichtet), Schützen und Schützenpanzer runter; bei Infanterie umgekehrt.
    const shift = COUNTER_WEIGHT * (2 * armored - 1);
    const f = (u, k) => Math.max(COUNTER_FLOOR, MIX[u] * (1 + k * shift));
    return { rifleman: f('rifleman', -1), at: f('at', COUNTER_ARMOR_W), ifv: f('ifv', -1), tank: f('tank', COUNTER_ARMOR_W) };
  },

  /**
   * Forschung in der Hauptstadt (seit v5.04, Forschungsbaum): ab cfg.research[0] s, zuerst entlang des Asts zur ersten Einheit aus
   * UNLOCK_ORDER, die noch gesperrt ist (RESEARCH.unitReq; Vorgänger zuerst). Geht dort gerade nichts (Stufe noch zu), die nächste
   * Einheit, sonst Stufe für Stufe die Äste in der Reihenfolge UPGRADES (zuerst die niedrigste offene Stufe). Nur aus Überschuss
   * (UPGRADE_RESERVE; auf Leicht ohne cfg.upgrades die doppelte Reserve) und höchstens eine wartende Forschung hinter der laufenden.
   */
  research(s) {
    const g = this.game;
    const t = this.team;
    this.saveForResearch = false;
    if (!g.research || !s.home || !s.home.built || g.time < this.cfg.research[0] / this.prio('research')) return; // Strategie (AISTR): Forschung früher
    if (this.cityMem.airportSave || this.saveForJet || this.saveForGunship) return; // Sparen auf Bahn, Jet bzw. Kampfhubschrauber geht vor
    const tech = g.teams[t].tech;
    if (tech.cur && tech.queue.length >= UPGRADE_QUEUE) return;
    const items = RESEARCH.items;
    const open = RESEARCH_KEYS.filter((k) => !researchBlock(g, t, k)).sort(
      (a, b) => items[a].tier - items[b].tier || UPGRADES.indexOf(items[a].lane) - UPGRADES.indexOf(items[b].lane),
    );
    let key = open[0];
    for (const u of this.unlockOrder()) { // Persönlichkeit (STYLE) kann Einheiten vorziehen
      if (unitSoon(g, t, u)) continue;
      const goal = items[RESEARCH.unitReq[u]];
      const step = open.find((k) => items[k].lane === goal.lane && items[k].tier <= goal.tier); // nächster Schritt im Ast zur Einheit
      if (step) {
        key = step;
        break;
      }
    }
    const reserve = (UPGRADE_RESERVE * (this.cfg.upgrades ? 1 : UPGRADE_LEAN_MUL)) / this.prio('research');
    if (key && g.teams[t].res.money >= items[key].money + reserve) g.issue(t, { type: 'research', buildingId: s.home.id, key });
  },

  /** Gefallenen Kommandeur ersetzen (Kaserne), sobald genug Geld für ihn und eine Reserve da ist. */
  replaceCommander(s) {
    const g = this.game;
    if (!s.home || !s.home.built || g.time < CMD_FROM || hasCommander(g, this.team)) return;
    if (g.teams[this.team].res.money < UNITS.commander.cost.money + CMD_RESERVE) return;
    const b = this.pickProducer(s, 'commander', BALANCE.queueMax, false); // Kaserne
    if (b) this.trainNow(b, 'commander');
  },
};
