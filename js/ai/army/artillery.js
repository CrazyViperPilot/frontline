// Kampf-KI: Artillerie, Straßen und Hindernisse.
import { CITY } from '../../data/city.js';
import { UNITS } from '../../data/units.js';
import { rangeMul } from '../../game/research.js';
import { PROPS } from '../../data/props.js';
import { stateOf, PROP_STATE } from '../../game/props.js';
import { roadWeapon } from '../../game/roadwar.js';
import { propWeapon } from '../../game/propfire.js';
import { pickEnemyRoad } from '../city/raid.js';
import {
  SEAD_PRIO, GATHER_DIST, ART_BEHIND, ART_EVERY, ART_RANGE_SHARE, ART_MIN_MARGIN, ART_DANGER_PAD, ART_DANGER_MIN,
  ART_RETREAT_STEP, ART_FLEE_EVERY, ART_ZONE_PAD, ART_ENGAGE_R, ART_FOB_MIN, ARTY_FIRE_TYPES, ARTY_FIRE_EVERY,
  ARTY_GROUP, ARTY_VEH_GROUP, ARTY_GROUP_R, ARTY_HV_TYPES, ARTY_DEF_BLDGS, ART_NEAR, ART_SPACING, FIELD_MUL,
  ART_COLS, ROAD_SHELL_EVERY, ROAD_SHELL_ARTY_TYPES, PROP_FIRE_EVERY, PROP_FIRE_KINDS, PROP_FIRE_UNITS,
  PROP_FIRE_INF_R, PROP_FIRE_VEH_R, PROP_FIRE_RANGE, PROP_FIRE_MAX,
} from '../../data/ai.js';
import { DEF_RANGE, dist, unitVec } from './util.js';

export const artilleryMethods = {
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
};
