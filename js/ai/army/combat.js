// Klassische Armee und gemeinsame Schnittstelle für AI.prototype. Reihenfolge der Methoden beibehalten.
import { UNITS } from '../../data/units.js';
import {
  RESERVE_FROM, WAVE_NEUTRAL, THREAT_RANGE, THREAT_DANGER, GATHER_DIST, ZONE_GATHER_DIST, RALLY_MOVE, RESERVE,
  THREAT_PER_UNIT, WAVE_ODDS, WAVE_PATIENCE, WAVE_MIN, DEFEND_NEAR, LONE_CONTACT, GATHER_HIGH_R, WAVE_SEEN_SHARE,
  CLUMP_DIST, CLUMP_GROUPS, CLUMP_RING, CLUMP_HIGH_R, CLUMP_MIN, HOT_HIGH_SHARE, HOT_HOLD_SHARE, HOT_HOLD_MIN,
  HOT_HOLD_EVERY, HOT_INSIDE_SHARE, HOT_SCATTER_FOES, HOT_SCATTER_DIST,
  STRAT_FOB_SHARE,
} from '../../data/ai.js';
import { DEF_RANGE, TWO_PI, dist, unitVec } from './util.js';
import { airMethods } from './air.js';
import { retreatMethods } from './retreat.js';
import { artilleryMethods } from './artillery.js';
import { scoutsMethods } from './scouts.js';
import { minesMethods } from './mines.js';
import { wavesMethods, centroid } from './waves.js';
import { housefightMethods } from './housefight.js';
import { microMethods } from './micro.js';

export { airReach, needA10 } from './air.js';

export const combatMethods = {
  ...airMethods,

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

  ...retreatMethods,

  ...artilleryMethods,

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

  ...scoutsMethods,

  ...minesMethods,

  ...wavesMethods,

  ...housefightMethods,

  ...microMethods,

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
    return need / this.prio('attack'); // Strategieebene (Paket AISTR): Angriff senkt, Verteidigen hebt die Schwelle
  },

  /** Klassische Armee: Reserve, Angriffswellen und Verteilung in der Zone. */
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
      // Wellenziel gegnerische FOB (Paket AISTR, STRAT_FOB_DIFFS, strategy.js fobWave): Die Zone ist dann mit Überzahl gehalten; von allen
      // freien Einheiten (auch in der Zone) geht ein Teil (STRAT_FOB_SHARE, die nächsten zur FOB), der Rest hält die Zone. Bis dieser Teil
      // reicht, wartet die Zonenwelle (die Zone ist ohnehin gehalten).
      const fw = this.fobWave(s);
      // Sonst zählt nur, wer noch nicht in der Zone steht (sonst gehen Nachrücker einzeln los, weil die Zonenbesatzung mitzählt).
      const pool = fw ? idle : idle.filter((u) => !inZone(u));
      const strength = pool.reduce((sum, u) => sum + (UNITS[u.type].cost.money || 0), 0);
      const fob = !!fw && strength * STRAT_FOB_SHARE >= fw.need;
      if (fob) {
        tx = fw.fob.x;
        ty = fw.fob.y;
      }
      const need = fw ? fw.need : this.waveNeed(inside);
      const ready = fw ? fob : strength >= need || (z.owner === -1 && strength >= WAVE_NEUTRAL * need);
      if (ready) {
        let go = pool.slice();
        // Reserve: die Einheiten nahe der Hauptstadt bleiben zur Verteidigung zurück (die große Startarmee rückt trotzdem aus)
        if (s.home && go.length >= RESERVE_FROM) {
          go.sort((a, b) => dist(a.x, a.y, s.ax, s.ay) - dist(b.x, b.y, s.ax, s.ay));
          go = go.slice(Math.ceil(go.length * RESERVE * this.prio('reserve')));
        }
        if (fob) {
          go.sort((a, b) => dist(a.x, a.y, tx, ty) - dist(b.x, b.y, tx, ty) || a.id - b.id);
          go = go.slice(0, Math.ceil(go.length * STRAT_FOB_SHARE));
        }
        if (go.length) {
          const fobFoes = fob ? s.enemies.filter((e) => dist(e.x, e.y, tx, ty) <= z.r) : null;
          this.launchWave(s, go, tx, ty, fob ? { defended: true, enemies: fobFoes } : { defended: (z.owner >= 0 && z.owner !== t) || foeHot || inside.length > 0, enemies: inHotFoes.length ? inHotFoes : inside });
          if (fob) this.strat.fobWaveAt = g.time; // FOB-Welle: eigene Sperrzeit, die Geduld der Zonenwellen (lastWave) bleibt
          else this.lastWave = g.time;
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
