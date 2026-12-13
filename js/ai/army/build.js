// KI-Gegner, Bauen: Stellungen, Befehle für Gebäude, Verteidigung, Brücken, Baufahrzeuge, Hubschrauber, Funkmast.
// Methoden der Klasse AI (js/ai/ai.js), eingehängt über Object.assign. Befehle nur über game.issue. Kein DOM.

import { BALANCE } from '../../data/balance.js';
import { UNITS } from '../../data/units.js';
import { BUILDINGS } from '../../data/buildings.js';
import { block } from '../cooldown.js';
import { CITY } from '../../data/city.js';
import { ZONE_REACH, WALL_RETRY, RELAY_STEP, FLANK_R, FOBV_MAX, DEPLOY_REACH, FOBV_RETRY, BAD_TIME, WALL_OFFSET, WALL_HALF, ENG_NEAR, BRIDGE_EVERY, ROAD_REPAIR_EVERY, ROAD_REPAIR_SAFE, BRIDGE_RESERVE, FORT_EVERY, FORT_BM_MIN, FORT_CREW_RANGE, FORT_CREW_EVERY, FORT_CREW_GIVEUP, FORT_ROOFS, FORT_CLEAR, ZONE_CAND_STEP, ZONE_CAND_MARGIN, ZONE_CAND_RING_N, ZONE_HELD_MIN, RELAY_STOP, FRONT_SITE_R, FRONT_SITE_ANGLES, FLANK_ANGLES, SITE_ANGLES_DEG, SITE_RING_STEP, FREE_SEARCH_CELLS, BAD_SITE_R, CORRIDOR_FROM, CORRIDOR_TO, CORRIDOR_HALF, HIGH_CENTER_BONUS, HIGH_SAMPLES, DEF_FULL_FOBS, DEF_BUSY_MAX, DEF_PER_FOB, DEF_ZONE_MORTARS, DEF_RING_MIN, DEF_RING_MAX, WALL_EVERY, WALL_BUILDERS_R, WALL_BUILDERS, ENG_EVERY, ENG_GAP, ENG_TAKEN_PEN, CQ_FOB_ENEMY_R, UNGARRISON_HP, DRILL_MAX, DRILL_BM_MIN, DRILL_FUEL_MIN, DRILL_ACTIVATE_FUEL, DRILL_GUARD_R, DRILL_MIN_GUARDS, DRILL_CONTEST_RATIO, PHALANX_MAX, PHALANX_THREAT_UNITS, PHALANX_THREAT_BLDGS, PHALANX_HIT_WINDOW, PHALANX_MONEY_RESERVE, PHALANX_BM_RESERVE, PHALANX_MUN_RESERVE, BRIDGELAYER_EVERY, BRIDGELAYER_MAX, BRIDGELAYER_RESERVE, BRIDGELAYER_AXIS_R, BRIDGELAYER_ZONE_PAD, BRIDGELAYER_CONTEST_R, BRIDGELAYER_FAR_DIST, BRIDGELAYER_SEARCH_R, BRIDGELAYER_FLANK_MIN, BRIDGELAYER_FLANK_PEN, BRIDGELAYER_SAFE_R, EXCAV_EVERY, EXCAV_MAX, EXCAV_RESERVE, EXCAV_SAFE_R } from '../../data/ai.js';
import { flagAt } from '../../game/conquest.js';
import { RELIEF } from '../../game/relief.js';
import { DEF_RANGE, ZONE_FOB_R, TWO_PI, dist, unitVec } from './util.js';

const DEG = Math.PI / 180;
const SITE_ANGLES = SITE_ANGLES_DEG.map((d) => d * DEG);
const CARDINALS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const TILE = BALANCE.map.tile;

/** Abstand eines Punktes (px, py) zur Strecke (ax, ay) → (bx, by). */
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export const buildMethods = {
  /** canPlace mit Budget; liefert das Ergebnis, wenn zulässig, sonst null. */
  place(type, x, y) {
    if (this.budget <= 0) return null;
    this.budget--;
    const p = this.game.canPlace(this.team, type, x, y);
    return p.ok ? p : null;
  },

  inCorridor(x, y) {
    const c = this.corridor;
    if (!c) return false;
    const rx = x - c.x;
    const ry = y - c.y;
    const along = rx * c.dx + ry * c.dy;
    const lat = Math.abs(-rx * c.dy + ry * c.dx);
    return along > CORRIDOR_FROM && along < CORRIDOR_TO && lat < CORRIDOR_HALF;
  },

  isBad(x, y) {
    const now = this.game.time;
    return this.badSites.some((b) => b.until > now && dist(b.x, b.y, x, y) < BAD_SITE_R);
  },

  /**
   * Freie Stelle für `type` in Ringen um (cx, cy), Winkel bevorzugt um `angle` (Standard 0).
   * corridor: Gasse vor der Hauptstadt meiden. Liefert {x, y} (Mitte des Fußabdrucks) oder null.
   */
  findSite(type, cx, cy, rMin, rMax, { angle = 0, corridor = false } = {}) {
    for (let r = rMin; r <= rMax; r += SITE_RING_STEP) {
      for (const o of SITE_ANGLES) {
        if (this.budget <= 0) return null;
        const a = angle + o;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (corridor && this.inCorridor(x, y)) continue;
        if (this.isBad(x, y)) continue;
        const p = this.place(type, x, y);
        if (p) return { x: p.x, y: p.y };
      }
    }
    return null;
  },

  /** Nächste begehbare Stelle für das Team (Ringsuche, max. 8 Zellen). */
  freeNear(x, y) {
    const g = this.game.grid;
    const c0 = g.toCell(x);
    const r0 = g.toCell(y);
    for (let rad = 0; rad <= FREE_SEARCH_CELLS; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== rad) continue;
          if (g.passable(c0 + dc, r0 + dr, this.team)) return { x: g.center(c0 + dc), y: g.center(r0 + dr) };
        }
      }
    }
    return { x, y };
  },

  /** Höchster begehbarer Punkt auf einem Kreis (Radius r) um (x, y) oder die Mitte selbst: Höhenvorteil im Gefecht. */
  highGround(x, y, r) {
    const g = this.game;
    if (!g.relief) return { x, y };
    let best = { x, y };
    let bestH = -Infinity;
    for (let k = 0; k <= HIGH_SAMPLES; k++) {
      const a = (k / HIGH_SAMPLES) * TWO_PI;
      const d = k === HIGH_SAMPLES ? 0 : r;
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d;
      if (!g.grid.passable(g.grid.toCell(px), g.grid.toCell(py), this.team)) continue;
      const h = g.relief.heightAt(px, py) + (k === HIGH_SAMPLES ? HIGH_CENTER_BONUS : 0); // bei Gleichstand die Mitte
      if (h > bestH) {
        bestH = h;
        best = { x: px, y: py };
      }
    }
    return best;
  },

  // ---- Neue FOBs (FOB-Fahrzeuge, seit v5.09) ------------------------------------------

  /**
   * Ist Platz für eine weitere FOB, bildet die KI ein FOB-Fahrzeug aus (höchstens FOBV_MAX gleichzeitig) und spart darauf
   * (außer bei Alarm an der Hauptstadt). Danach fährt es zum Ziel und baut dort auf.
   */
  expand(s) {
    const g = this.game;
    this.saveForFob = false;
    if (!s.builtFobs.length) return;
    const queued = this.queued(s, 'fobTruck');
    const open = s.fobTrucks.length + queued;
    if (s.fobs.length + open < this.fobCap() && open < FOBV_MAX) {
      if (g.teams[this.team].res.money >= UNITS.fobTruck.cost.money) {
        const b = this.pickProducer(s, 'fobTruck', BALANCE.queueMax - 1, false);
        if (b) this.trainNow(b, 'fobTruck');
      } else if (!s.alarm && this.prio('fob') >= 1) this.saveForFob = true; // Strategie (AISTR): kein Sparen, wenn FOBs zurückstehen
    }
    for (const id of [...this.fobGoal.keys()]) if (!s.fobTrucks.some((u) => u.id === id)) this.fobGoal.delete(id);
    for (const u of s.fobTrucks) this.driveFobTruck(s, u);
  },

  /** Ein FOB-Fahrzeug: Ziel wählen (Zonen-FOB zuerst, dann Relais und Flanken), hinfahren, dort aufbauen. */
  driveFobTruck(s, u) {
    const g = this.game;
    let goal = this.fobGoal.get(u.id);
    const block = () => {
      this.badSites.push({ x: goal.x, y: goal.y, until: g.time + BAD_TIME });
      this.fobGoal.delete(u.id);
      goal = null;
    };
    if (goal && dist(u.x, u.y, goal.x, goal.y) <= DEPLOY_REACH) {
      if (g.issue(this.team, { type: 'deploy', ids: [u.id], x: goal.x, y: goal.y }).ok) {
        this.fobGoal.delete(u.id);
        return;
      }
      block();
    } else if (goal && u.order.type === 'idle') {
      // angehalten (kein Weg, abgedrängt): neu losschicken, nach FOBV_RETRY Versuchen ist das Ziel gesperrt
      if (++goal.tries > FOBV_RETRY) block();
      else g.issue(this.team, { type: 'move', ids: [u.id], x: goal.x, y: goal.y });
    }
    if (goal) return;
    // Zonen-FOB zuerst – nicht kurz nach einem Verlust und nicht mitten in einer gegnerischen Übermacht
    // In der Eroberung prüft zoneSite die lokale Gegnerdichte am Bauplatz statt der Gesamtbesatzung im ganzen 4×4-Quadrat.
    const zoneHeld = !g.conquest && Math.max(...s.zone.counts.filter((_, i) => i !== this.team)) >= ZONE_HELD_MIN; // Besatzung der Zone ist öffentlich (wie bei der Zonenwertung)
    const zoneWanted = !s.zoneFob && g.time >= this.zoneBan && !zoneHeld;
    let site = zoneWanted ? this.zoneSite(s) : null;
    if (!site && s.zoneFob) site = this.frontSite(s);
    if (!site) return; // wartet, bis ein Ziel frei wird
    this.fobGoal.set(u.id, { x: site.x, y: site.y, tries: 0 });
    g.issue(this.team, { type: 'move', ids: [u.id], x: site.x, y: site.y });
  },

  /** Eroberung: ist die Umgebung eines Zonen-FOB-Bauplatzes lokal von Gegnern gehalten (≥ ZONE_HELD_MIN im Flaggengebiet oder im Umkreis CQ_FOB_ENEMY_R)? */
  conquestSiteHeld(s, x, y) {
    const g = this.game;
    if (!g.conquest) return false;
    const f = flagAt(g, x, y);
    if (f && Math.max(...f.counts.filter((_, i) => i !== this.team)) >= ZONE_HELD_MIN) return true;
    let near = 0;
    for (const e of s.enemies) if (dist(e.x, e.y, x, y) <= CQ_FOB_ENEMY_R) near++;
    return near >= ZONE_HELD_MIN;
  },

  /**
   * Zonen-FOB: Mittelpunkt innerhalb 0,6 · r der Zonenmitte, möglichst nah an der eigenen Basis (kurzer Nachschubweg),
   * ohne Gegner in der Nähe.
   */
  zoneSite(s) {
    const z = s.zone;
    const cands = [];
    for (let r = 0; r <= ZONE_FOB_R - ZONE_CAND_MARGIN; r += ZONE_CAND_STEP) {
      const n = r === 0 ? 1 : ZONE_CAND_RING_N;
      const a0 = Math.atan2(s.ay - z.y, s.ax - z.x);
      for (let k = 0; k < n; k++) {
        const a = a0 + (k * TWO_PI) / n;
        const x = z.x + Math.cos(a) * r;
        const y = z.y + Math.sin(a) * r;
        cands.push({ x, y, d: dist(x, y, s.ax, s.ay) });
      }
    }
    cands.sort((a, b) => a.d - b.d);
    for (const c of cands) {
      if (this.budget <= 0) break;
      if (this.isBad(c.x, c.y) || this.danger(s, c.x, c.y) || this.conquestSiteHeld(s, c.x, c.y)) continue;
      const p = this.place('fob', c.x, c.y);
      if (p && dist(p.x, p.y, z.x, z.y) <= ZONE_FOB_R) return { x: p.x, y: p.y, zone: true };
    }
    return null;
  },

  /**
   * Weitere FOBs: Relais auf dem Weg von der Hauptstadt zur Zonen-FOB (Abstand RELAY_STEP), danach Flanken-FOBs im Kreis um
   * die Zonen-FOB. Die Bauradien dürfen sich nicht überlappen (canPlace prüft das).
   */
  frontSite(s) {
    const from = s.home;
    const to = s.zoneFob ?? { x: s.zone.x, y: s.zone.y };
    const total = dist(from.x, from.y, to.x, to.y);
    const v = unitVec(to.x - from.x, to.y - from.y);
    const anchors = [];
    for (let d = RELAY_STEP; d < total - RELAY_STOP; d += RELAY_STEP) anchors.push({ x: from.x + v.x * d, y: from.y + v.y * d });
    if (s.zoneFob) {
      const a0 = Math.atan2(s.ay - to.y, s.ax - to.x);
      for (const o of FLANK_ANGLES) {
        const a = a0 + o * DEG;
        anchors.push({ x: to.x + Math.cos(a) * FLANK_R, y: to.y + Math.sin(a) * FLANK_R });
      }
    }
    for (const an of anchors) {
      if (dist(an.x, an.y, s.zone.x, s.zone.y) > s.zone.r + ZONE_REACH) continue;
      for (const r of FRONT_SITE_R) {
        for (const o of FRONT_SITE_ANGLES) {
          if (this.budget <= 0) return null;
          const x = an.x + Math.cos(o * DEG) * r;
          const y = an.y + Math.sin(o * DEG) * r;
          if (this.isBad(x, y) || this.danger(s, x, y)) continue;
          const p = this.place('fob', x, y);
          if (p) return { x: p.x, y: p.y, zone: false };
        }
      }
    }
    return null;
  },

  // ---- Verteidigungsgebäude und Mauer ---------------------------------------------

  /**
   * Verteidigung, sobald eine vordere FOB steht (dort sind Mauern, Mörser und Flak sinnvoll).
   * Ausnahme: Angriff auf die Basis – dann genau eine Flugabwehr oder ein Mörser.
   */
  defenseMode(s) {
    if (s.builtFobs.length >= DEF_FULL_FOBS) return 'full';
    if (s.alarm) return 'alarm';
    return null;
  },

  /** Hat eine FOB (oder ein eigenes Gebäude in ihrem Bauradius) kürzlich Granaten-/Lufttreffer erhalten oder ist eine feindliche Granate im Anflug? */
  fobShellHit(s, f) {
    const g = this.game;
    const t = this.team;
    if (s.own.some((b) => dist(b.x, b.y, f.x, f.y) <= DEF_RANGE && b.lastShellHit > g.time - PHALANX_HIT_WINDOW)) return true;
    return (g.projectiles ?? []).some((p) => p.alive && p.team !== t && dist(p.tx, p.ty, f.x, f.y) <= DEF_RANGE);
  },

  /**
   * Phalanx CIWS (Paket „KI-Phalanx und Feldstellungen“, Normal und Schwer): höchstens PHALANX_MAX je Team an der Zonen-FOB
   * (oder an der Hauptstadt bei Granaten-/Lufttreffern), nur wenn (a) gegnerisches Steilfeuer (pzh, mlrs, mortarteam, mortar) oder
   * Kampfhubschrauber (gunship) gesichtet wurden bzw. die FOB kürzlich Granaten-/Lufttreffer abbekam, UND (b) Geld- sowie FOB-Reserven
   * (BM, Munition) den Bau samt Betrieb sicher tragen. Liefert true, wenn ein Bauauftrag erteilt wurde.
   */
  buildPhalanx(s, towardFoe) {
    const g = this.game;
    const t = this.team;
    if (s.own.filter((b) => b.type === 'phalanx').length >= PHALANX_MAX) return false;
    const enemyThreats =
      s.enemies.filter((e) => PHALANX_THREAT_UNITS.includes(e.type)).length +
      g.buildings.filter((b) => b.alive && b.team !== t && g.sees(t, b) && (PHALANX_THREAT_BLDGS.includes(b.type) || b.roof === 'mortar')).length;
    const threatSpotted = this.rememberSeen('phalanxThreat', enemyThreats) > 0;
    if (!s.engineers.length) return false;
    const cost = BUILDINGS.phalanx.cost;
    if (g.teams[t].res.money < (cost.money || 0) + PHALANX_MONEY_RESERVE) return false;

    const zoneHit = !!s.zoneFob?.built && this.fobShellHit(s, s.zoneFob);
    const homeHit = !!s.home && this.fobShellHit(s, s.home);
    const candidates = [];
    if (zoneHit) candidates.push(s.zoneFob);
    if (homeHit) candidates.push(s.home);
    if (s.zoneFob?.built && threatSpotted && !zoneHit) candidates.push(s.zoneFob);

    for (const f of candidates) {
      const hasStock = g.fobsInRadius(t, f.x, f.y).some(
        (o) => o.store.bm >= (cost.bm || 0) + PHALANX_BM_RESERVE && o.store.mun >= (cost.mun || 0) + PHALANX_MUN_RESERVE,
      );
      if (!hasStock) continue;
      const p = this.findSite('phalanx', f.x, f.y, this.cfg.fort.fobs ? FORT_CLEAR : DEF_RING_MIN, DEF_RING_MAX, {
        angle: towardFoe(f),
        corridor: f === s.home,
      });
      if (p) {
        g.issue(t, { type: 'build', building: 'phalanx', x: p.x, y: p.y });
        return true;
      }
    }
    return false;
  },

  /** Je FOB (nahe der Zone zuerst) ein Mörser und eine Flugabwehr, dazu bedingt eine Phalanx (normal und schwer). */
  buildDefense(s) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty === 'easy' || !s.builtFobs.length) return;
    if (s.own.filter((b) => !b.built && b.type !== 'fob').length >= DEF_BUSY_MAX) return; // Baufahrzeug ausgelastet
    const z = s.zone;
    const toZone = Math.atan2(s.dir.y, s.dir.x);
    const foe = g.foeSpawn(t);
    // Zonen-FOB: Verteidigung zur Gegnerseite hin; sie ist der Brennpunkt und bekommt einen zweiten Mörser.
    const towardFoe = (f) => (f === s.zoneFob ? Math.atan2(foe.y - f.y, foe.x - f.x) : toZone);

    if (this.buildPhalanx(s, towardFoe)) return;

    const mode = this.defenseMode(s);
    if (!mode) return;
    if (mode === 'alarm' && s.own.some((b) => b.type === 'mortar' || b.type === 'aa')) return;
    const fobs = [...s.builtFobs].sort((a, b) => dist(a.x, a.y, z.x, z.y) - dist(b.x, b.y, z.x, z.y));

    for (const f of fobs) {
      for (const type of ['aa', 'mortar']) {
        const want = type === 'mortar' && f === s.zoneFob ? DEF_ZONE_MORTARS : DEF_PER_FOB;
        const have = s.own.filter((b) => b.type === type && dist(b.x, b.y, f.x, f.y) < DEF_RANGE).length >= want;
        if (have) continue;
        if (g.fobsInRadius(t, f.x, f.y).every((o) => o.store.bm < BUILDINGS[type].cost.bm || o.store.mun < BUILDINGS[type].cost.mun)) continue;
        const p = this.findSite(type, f.x, f.y, this.cfg.fort.fobs ? FORT_CLEAR : DEF_RING_MIN, DEF_RING_MAX, {
          angle: towardFoe(f),
          corridor: f === s.home,
        });
        if (p) {
          g.issue(t, { type: 'build', building: type, x: p.x, y: p.y });
          return; // höchstens ein Verteidigungsgebäude je Denkschritt
        }
      }
    }
  },

  /**
   * Mauerlinie quer zur Richtung Zone mit einem Tor in der Mitte (vor der Hauptstadt, Achsen in Zellen).
   * Gebaut von bis zu 3 nahen untätigen Schützen (Infanterie baut Mauern und Tore).
   */
  buildWall(s) {
    const g = this.game;
    const t = this.team;
    const h = s.home;
    if (this.difficulty === 'easy' || !h || this.defenseMode(s) !== 'full') return;
    if (!this.once('wall', WALL_EVERY)) return;

    const grid = g.grid;
    const mc = h.cx + Math.floor(h.w / 2);
    const mr = h.cy + Math.floor(h.h / 2);
    const vertical = Math.abs(s.dir.x) >= Math.abs(s.dir.y);
    let gc;
    let gr;
    let x1;
    let y1;
    let x2;
    let y2;
    if (vertical) {
      gc = mc + (s.dir.x >= 0 ? WALL_OFFSET : -WALL_OFFSET);
      gr = mr;
      x1 = grid.center(gc);
      x2 = x1;
      y1 = grid.center(mr - WALL_HALF);
      y2 = grid.center(mr + WALL_HALF);
    } else {
      gr = mr + (s.dir.y >= 0 ? WALL_OFFSET : -WALL_OFFSET);
      gc = mc;
      y1 = grid.center(gr);
      y2 = y1;
      x1 = grid.center(mc - WALL_HALF);
      x2 = grid.center(mc + WALL_HALF);
    }
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const ids = s.units
      .filter((u) => u.type === 'rifleman' && u.order.type === 'idle' && !this.dryKind(u) && u.cargo.bm >= BUILDINGS.wall.cost.bm && dist(u.x, u.y, mx, my) <= WALL_BUILDERS_R)
      .sort((a, b) => dist(a.x, a.y, mx, my) - dist(b.x, b.y, mx, my) || a.id - b.id)
      .slice(0, WALL_BUILDERS)
      .map((u) => u.id);
    // Tor zuerst; danach die Linie – das Torfeld ist dann belegt und wird übersprungen (idempotent)
    // Tor = 2 Felder entlang der Mauer (senkrechte Mauer: untereinander, sonst nebeneinander)
    g.issue(t, { type: 'buildWall', building: 'gate', ids, x1: grid.center(gc), y1: grid.center(gr), x2: grid.center(gc + (vertical ? 0 : 1)), y2: grid.center(gr + (vertical ? 1 : 0)) });
    const r = g.issue(t, { type: 'buildWall', building: 'wall', ids, x1, y1, x2, y2 });
    if (!r.ok) block(this.memo, 'wall', WALL_RETRY + WALL_EVERY, g.time); // Linie steht bereits (oder nichts baubar): lange nicht erneut versuchen (once('wall') sperrt danach WALL_EVERY)
  },

  // ---- Festung ---------------------------------------------------------------------

  /**
   * Festung (BALANCE.difficulty.<stufe>.fort): ab `from` baut die KI die Hauptstadt, danach die vorderste FOB zur Festung aus
   * (Befehl `fortify`: Mauerring, Tore, Türme), besetzt die Türme mit freien Schützen, setzt Dachaufbauten (Mörser, SAM, Flak)
   * und kauft einen Transporthubschrauber, der die ausgebauten FOBs mit versorgt (manageTrucks).
   */
  fortify(s) {
    const g = this.game;
    const t = this.team;
    const cfg = this.cfg.fort;
    if (!cfg.fobs || g.time < cfg.from / this.prio('defense') || !s.home || !this.once('fort', FORT_EVERY)) return;
    const front = s.builtFobs.filter((f) => f !== s.home).sort((a, b) => dist(a.x, a.y, s.zone.x, s.zone.y) - dist(b.x, b.y, s.zone.x, s.zone.y))[0];
    const targets = [s.home, s.zoneFob?.built ? s.zoneFob : front].filter(Boolean).slice(0, cfg.fobs);
    const foe = g.foeSpawn(t);
    const airSeen = s.enemies.some((e) => e.def.air);
    for (const f of targets) {
      const towers = s.own.filter((b) => b.type === 'tower' && dist(b.x, b.y, f.x, f.y) <= DEF_RANGE);
      if (!s.alarm && f.store.bm >= FORT_BM_MIN) {
        g.issue(t, { type: 'fortify', buildingId: f.id, towers: cfg.towers, tx: foe.x, ty: foe.y });
      }
      for (const tw of towers) {
        if (!tw.built) continue;
        if (!tw.roof && !tw.roofJob && tw.occupants.length) {
          const have = towers.map((o) => o.roof ?? o.roofJob?.kind);
          const order = airSeen ? ['sam', ...FORT_ROOFS] : FORT_ROOFS;
          const kind = order.find((k) => !have.includes(k)) ?? FORT_ROOFS[0];
          g.issue(t, { type: 'roof', buildingId: tw.id, kind });
        }
      }
    }
    this.buyHeli(s);
  },

  /** Freie Plätze eines Turms: Plätze minus Besatzer minus Schützen, die schon auf dem Weg hinein sind. */
  towerSeats(s, tw) {
    return tw.def.cap - tw.occupants.length - s.units.filter((u) => u.order.type === 'garrison' && u.order.targetId === tw.id && !this.crewStuck(u)).length;
  },

  /** Schütze kommt nicht in den Turm: seit FORT_CREW_GIVEUP s zur Besatzung geschickt und noch draußen (z. B. hinter Mauern eingeschlossen). */
  crewStuck(u) {
    const at = this.crewSent?.get(u.id);
    return at !== undefined && !u.house && this.game.time - at > FORT_CREW_GIVEUP;
  },

  /**
   * Schützen für die Türme (Paket „Turmbesatzung“): je fertigem Turm mit freien Plätzen die nächsten untätigen oder zum Sammelpunkt
   * laufenden Schützen (Befehl move) im Umkreis FORT_CREW_RANGE, so viele wie Plätze frei sind. Liefert Turm → Liste der Schützen; army() und conquestArmy() nehmen diese
   * Schützen nicht in die Welle (sonst zog jeder neue Schütze an die Front, bevor der Festungstakt ihn in den Turm setzte).
   */
  crewPlan(s) {
    const plan = new Map();
    const used = new Set();
    for (const tw of s.own) {
      if (tw.type !== 'tower' || !tw.built || tw.hp / tw.maxHp < UNGARRISON_HP) continue;
      const free = this.towerSeats(s, tw);
      if (free <= 0) continue;
      const ids = s.units
        .filter((u) => u.type === 'rifleman' && !used.has(u.id) && !u.house && !u.crate && !this.hpRetreat.has(u.id) && !this.inTransport(u) && (u.order.type === 'idle' || u.order.type === 'move') && !this.dryKind(u) && !this.crewStuck(u) && dist(u.x, u.y, tw.x, tw.y) <= FORT_CREW_RANGE)
        .sort((a, b) => dist(a.x, a.y, tw.x, tw.y) - dist(b.x, b.y, tw.x, tw.y) || a.id - b.id)
        .slice(0, free);
      for (const u of ids) used.add(u.id);
      plan.set(tw, ids);
    }
    return plan;
  },

  /** Ids der Schützen, die für Türme zurückbleiben (nicht in die Welle). */
  crewHold(s) {
    if (!this.cfg.fort.fobs) return new Set();
    return new Set([...this.crewPlan(s).values()].flat().map((u) => u.id));
  },

  /**
   * Turmbesatzung, jeden Denkschritt (aus think()): freie Schützen aus der Nähe gehen in die eigenen Türme (höchstens bis alle Plätze
   * belegt sind), auch neue Schützen auf dem Weg von der Kaserne zum Sammelpunkt. Fehlen in der Nähe Schützen, bildet die KI alle
   * FORT_CREW_EVERY s so viele aus, wie Plätze fehlen (abzüglich der schon in Ausbildung): die Startarmee steht dann meist längst in der
   * Zone, und die Zielmischung verlangt keine neuen Schützen.
   */
  crewTowers(s) {
    if (!this.cfg.fort.fobs) return;
    const towers = s.own.filter((b) => b.type === 'tower' && b.built);
    if (!towers.length) return;
    const plan = this.crewPlan(s);
    let missing = 0;
    for (const tw of towers) {
      const ids = plan.get(tw);
      if (!ids) continue;
      if (ids.length) {
        this.crewSent ??= new Map(); // Schütze → Spielzeit des ersten Turmbefehls (nur im Speicher der KI, nicht im Spielstand)
        for (const u of ids) if (!this.crewSent.has(u.id)) this.crewSent.set(u.id, this.game.time);
        this.game.issue(this.team, { type: 'garrison', ids: ids.map((u) => u.id), houseId: tw.id });
      }
      missing += this.towerSeats(s, tw) - ids.length;
    }
    // nur alle FORT_CREW_EVERY s: neue Schützen laufen erst zum Sammelpunkt und zählen unterwegs noch nicht als Besatzung
    if (missing <= 0 || !this.once('fortCrew', FORT_CREW_EVERY)) return;
    for (let n = missing - this.queued(s, 'rifleman'); n > 0; n--) {
      const b = this.pickProducer(s, 'rifleman', BALANCE.queueMax, false);
      if (!b || !this.trainOrWant(b, 'rifleman').ok) break;
    }
  },

  /** Ein Transporthubschrauber, sobald ein Turm steht: er fliegt Vorräte zwischen den FOBs, wenn der Landweg weit oder gesperrt ist. */
  buyHeli(s) {
    const g = this.game;
    if (s.helis.length || this.queued(s, 'transporter') || !s.own.some((b) => b.type === 'tower' && b.built)) return;
    const cost = UNITS.transporter.cost.money;
    if (g.teams[this.team].res.money < cost) return; // gespart wird in produce (bis Preis + HELI_MIN_MONEY), seit v5.26
    const b = this.pickProducer(s, 'transporter', BALANCE.queueMax, false);
    if (b) this.trainOrWant(b, 'transporter'); // scheitert es am Stahl, merkt sich die KI den Bedarf (Markt kauft Stahl, seit v5.164)
  },

  // ---- Baufahrzeuge ----------------------------------------------------------------

  /**
   * Untätige Baufahrzeuge fahren zu Baustellen, die sie bauen können und die weiter als ENG_NEAR entfernt sind
   * (näher übernimmt die automatische Zuweisung der Engine).
   */
  manageEngineers(s) {
    const g = this.game;
    if (!s.engineers.length) return;
    const sites = s.own.filter((b) => !b.built);
    if (!sites.length) return;
    for (const u of s.engineers) {
      if (u.order.type !== 'idle') continue;
      let best = null;
      let bestKey = Infinity;
      for (const b of sites) {
        const taken = s.engineers.some(
          (e) => e !== u && ((e.order.type === 'build' && e.order.targetId === b.id) || (e.order.type === 'move' && this.engTarget.get(e.id) === b.id)),
        );
        const key = dist(u.x, u.y, b.x, b.y) + (taken ? ENG_TAKEN_PEN : 0);
        if (key < bestKey) {
          bestKey = key;
          best = b;
        }
      }
      if (!best) continue;
      const half = (Math.max(best.w, best.h) * TILE) / 2;
      if (dist(u.x, u.y, best.x, best.y) - half <= ENG_NEAR) continue;
      if (!this.once(`eng${u.id}:${best.id}`, ENG_EVERY)) continue;
      const near = this.freeNear(best.x, best.y + half + ENG_GAP);
      g.issue(this.team, { type: 'move', ids: [u.id], x: near.x, y: near.y });
      this.engTarget.set(u.id, best.id);
    }
  },

  /**
   * Zerstörte Brücken auf der eigenen Seite (näher an der eigenen Hauptstadt als am gegnerischen Start): ein untätiges
   * Baufahrzeug baut sie wieder auf, wenn das Geld reicht. Brücken auf der Seite des Gegners bleiben, wie sie sind.
   */
  rebuildBridges(s) {
    const g = this.game;
    if (!g.bridges?.length || !s.engineers.length || !this.once('bridges', BRIDGE_EVERY)) return;
    const foe = g.foeSpawn(this.team);
    const cost = BALANCE.river.rebuildCost;
    for (const b of g.bridges) {
      if (!b.broken || dist(b.x, b.y, s.ax, s.ay) >= dist(b.x, b.y, foe.x, foe.y)) continue;
      if (s.engineers.some((u) => u.order.type === 'repairBridge' && u.order.targetId === b.id)) continue;
      if (!b.rebuild && g.teams[this.team].res.money < cost + BRIDGE_RESERVE) return;
      let best = null;
      for (const u of s.engineers) {
        if (u.order.type !== 'idle') continue;
        if (!best || dist(u.x, u.y, b.x, b.y) < dist(best.x, best.y, b.x, b.y)) best = u;
      }
      if (!best) return;
      g.issue(this.team, { type: 'repairBridge', ids: [best.id], bridgeId: b.id });
    }
  },

  /**
   * Schutt eigener Straßen räumen (Paket „Straßen“, Teil 3): alle ROAD_REPAIR_EVERY s schickt die KI das nächste freie Baufahrzeug zum
   * Schutt einer eigenen Straße, der am nächsten an der Hauptstadt liegt (kostenlos), wenn dort keine sichtbaren gegnerischen
   * Kampfeinheiten näher als ROAD_REPAIR_SAFE stehen. Gegnerische Straßen greift sie nicht an.
   */
  repairRoads(s) {
    const g = this.game;
    if (!g.rubble || !s.engineers.length || !this.once('roads', ROAD_REPAIR_EVERY)) return;
    if (s.engineers.some((u) => u.order.type === 'clearRubble')) return; // einer räumt schon
    const cols = g.city[0].cols;
    const S = CITY.cell;
    let best = null;
    for (const k in g.rubble) {
      if (g.rubble[k].owner !== this.team) continue;
      const i = +k;
      const x = ((i % cols) + 0.5) * S;
      const y = (Math.floor(i / cols) + 0.5) * S;
      if (s.enemies.some((e) => e.def.range > 0 && dist(e.x, e.y, x, y) < ROAD_REPAIR_SAFE)) continue;
      const d = dist(x, y, s.ax, s.ay);
      if (!best || d < best.d || (d === best.d && i < best.i)) best = { i, x, y, d };
    }
    if (!best) return;
    let eng = null;
    for (const u of s.engineers) {
      if (u.order.type !== 'idle') continue;
      if (!eng || dist(u.x, u.y, best.x, best.y) < dist(eng.x, eng.y, best.x, best.y)) eng = u;
    }
    if (!eng) return;
    const q = best.i % cols;
    const r = Math.floor(best.i / cols);
    g.issue(this.team, { type: 'clearRubble', ids: [eng.id], c0: q, r0: r, c1: q, r1: r });
  },

  // ---- Bohrer / Hot Zone (Paket „KI-Hot-Zone“, Klassisch, Normal & Schwer) ----------

  /**
   * Baut 1 Bohrer (DRILL_MAX) im Bauradius der eigenen Zonen-FOB, sobald diese fertig ist und genug Baumaterial
   * (DRILL_BM_MIN) sowie Treibstoff (DRILL_FUEL_MIN) im Lager hat. Nur klassisch (mit Hot Zone), Normal und Schwer, nicht bei Alarm.
   */
  buildDrill(s) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty === 'easy' || g.conquest || !g.hot || s.alarm) return;
    const zf = s.zoneFob;
    if (!zf || !zf.built) return;
    if (s.own.filter((b) => b.type === 'drill').length >= DRILL_MAX) return;
    if (s.own.filter((b) => !b.built && b.type !== 'fob').length >= DEF_BUSY_MAX) return;
    if (zf.store.bm < DRILL_BM_MIN || zf.store.fuel < DRILL_FUEL_MIN) return;
    const towardHome = Math.atan2(s.ay - zf.y, s.ax - zf.x);
    const p = this.findSite('drill', zf.x, zf.y, this.cfg.fort.fobs ? FORT_CLEAR : DEF_RING_MIN, DEF_RING_MAX, { angle: towardHome });
    if (p) g.issue(t, { type: 'build', building: 'drill', x: p.x, y: p.y });
  },

  /**
   * Aktiviert bereite eigene Bohrer (`state === 'ready'`), wenn die versorgende FOB genug Treibstoff über einem sicheren Puffer
   * hat (DRILL_ACTIVATE_FUEL) und die KI die Zone hält oder den Bereich der Zonen-FOB aktiv behauptet/umkämpft.
   */
  manageDrills(s) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty === 'easy' || g.conquest || !g.hot) return;
    const ready = s.own.filter((b) => b.type === 'drill' && b.built && b.drill?.state === 'ready');
    if (!ready.length) return;
    for (const d of ready) {
      const sup = g.supplierOf(d);
      if (!sup || sup.store.fuel < DRILL_ACTIVATE_FUEL) continue;
      const ownNear = s.combat.filter((u) => !u.def.air && dist(u.x, u.y, sup.x, sup.y) <= DRILL_GUARD_R).length;
      const foeNear = s.enemies.filter((e) => !e.def.air && e.def.range > 0 && dist(e.x, e.y, sup.x, sup.y) <= DRILL_GUARD_R).length;
      const holdsOrContests = s.zone.owner === t || (ownNear >= DRILL_MIN_GUARDS && ownNear >= foeNear * DRILL_CONTEST_RATIO);
      if (!holdsOrContests) continue;
      g.issue(t, { type: 'drill', ids: [d.id] });
    }
  },

  /**
   * Brückenleger (Paket „KI-Pioniertechnik und Straßenkrieg“, Flusskarten, Normal & Schwer): ist eine Schlüsselbrücke auf der
   * Angriffsachse zerstört und nicht sicher per Baufahrzeug reparierbar (umkämpft, fern/gegnerseitig oder kein Baufahrzeug),
   * bildet die KI bis zu BRIDGELAYER_MAX Brückenleger aus und legt eine Behelfsbrücke (`layBridge`) an einer freien Flusszelle
   * am Ufer als Flankenquerung Richtung Zone/Gegner.
   */
  bridgeLayers(s) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty === 'easy' || !g.bridges?.length || !g.relief || !this.once('bridgelayer', BRIDGELAYER_EVERY)) return;
    const foe = g.foeSpawn(t);
    const z = s.zone;
    const armedFoes = s.enemies.filter((e) => !e.def.air && e.def.range > 0);
    const broken = g.bridges
      .filter((b) => {
        if (!b.broken) return false;
        const onAxis =
          segDist(b.x, b.y, s.ax, s.ay, z.x, z.y) <= BRIDGELAYER_AXIS_R ||
          segDist(b.x, b.y, s.ax, s.ay, foe.x, foe.y) <= BRIDGELAYER_AXIS_R ||
          dist(b.x, b.y, z.x, z.y) <= z.r + BRIDGELAYER_ZONE_PAD;
        if (!onAxis) return false;
        const contested = armedFoes.some((e) => dist(e.x, e.y, b.x, b.y) <= BRIDGELAYER_CONTEST_R);
        if (!contested && s.engineers.some((u) => u.order.type === 'repairBridge' && u.order.targetId === b.id)) return false;
        const dOwn = dist(b.x, b.y, s.ax, s.ay);
        const farOrEnemy = dOwn >= dist(b.x, b.y, foe.x, foe.y) || dOwn >= BRIDGELAYER_FAR_DIST;
        return contested || farOrEnemy || (!s.engineers.length && !b.rebuild);
      })
      .sort((a, b) => dist(a.x, a.y, s.ax, s.ay) - dist(b.x, b.y, s.ax, s.ay) || a.id - b.id);
    if (!broken.length) return;
    const br = broken[0];

    const layers = s.units.filter((u) => u.type === 'bridgelayer' && !u.house).sort((a, b) => a.id - b.id);
    if (
      layers.length + this.queued(s, 'bridgelayer') < BRIDGELAYER_MAX &&
      !this.saveForJet &&
      !this.saveForGunship &&
      !this.cityMem.airportSave &&
      g.teams[t].res.money >= UNITS.bridgelayer.cost.money + BRIDGELAYER_RESERVE
    ) {
      const prod = this.pickProducer(s, 'bridgelayer', BALANCE.queueMax - 1, false);
      if (prod) this.trainOrWant(prod, 'bridgelayer');
    }

    const G = g.grid;
    const isWater = (c, r) => g.relief.heightAt(G.center(c), G.center(r)) < RELIEF.water;
    const rad = Math.ceil(BRIDGELAYER_SEARCH_R / TILE);
    const bc = G.toCell(br.x);
    const brRow = G.toCell(br.y);
    for (const u of layers) {
      if (u.order.type !== 'idle') continue;
      if (u.laid != null && G.terrain[u.laid] === 0) {
        const lx = G.center(u.laid % G.cols);
        const ly = G.center(Math.floor(u.laid / G.cols));
        if (dist(lx, ly, br.x, br.y) <= BRIDGELAYER_SEARCH_R) continue; // Behelfsbrücke liegt bereits an dieser Querung
      }
      let best = null;
      for (let r = Math.max(1, brRow - rad); r <= Math.min(G.rows - 2, brRow + rad); r++) {
        for (let c = Math.max(1, bc - rad); c <= Math.min(G.cols - 2, bc + rad); c++) {
          const i = G.idx(c, r);
          if (G.terrain[i] === 0 || !isWater(c, r)) continue;
          const bank = CARDINALS.find(([dc, dr]) => {
            const q = c + dc;
            const p = r + dr;
            return q >= 0 && p >= 0 && q < G.cols && p < G.rows && G.terrain[G.idx(q, p)] === 0 && !isWater(q, p);
          });
          if (!bank) continue;
          const px = G.center(c);
          const py = G.center(r);
          if (g.conquest && g.mode.locked(g, t, px, py)) continue;
          if (armedFoes.some((e) => dist(e.x, e.y, px, py) <= BRIDGELAYER_SAFE_R)) continue;
          const dBr = dist(px, py, br.x, br.y);
          const score = dist(px, py, z.x, z.y) + dist(px, py, s.ax, s.ay) * 0.5 + (dBr < BRIDGELAYER_FLANK_MIN ? BRIDGELAYER_FLANK_PEN : 0);
          if (!best || score < best.score || (score === best.score && i < best.i)) best = { c, r, i, score };
        }
      }
      if (best) g.issue(t, { type: 'layBridge', ids: [u.id], c: best.c, r: best.r });
    }
  },

  /**
   * Bagger (Paket „KI-Pioniertechnik und Straßenkrieg“, Normal & Schwer, situativ): nur wenn die Stadt-KI um die Hauptstadt
   * wiederholt zu wenige freie Bauzellen fand und räumbare Hindernisse (Bäume/leere Häuser) in `cityMem.digCells` vorgemerkt hat,
   * bildet die KI 1 Bagger aus und erteilt `dig` auf die nächsten sicheren blockierenden Zellen.
   */
  excavators(s) {
    const g = this.game;
    const t = this.team;
    const city = g.city?.[t];
    if (this.difficulty === 'easy' || !s.home || !city || !this.once('excavator', EXCAV_EVERY)) return;
    const cells = (this.cityMem.digCells ?? []).filter((i) => city.blocked[i] && !city.kind[i]);
    this.cityMem.digCells = cells;
    if (!cells.length) return;

    const diggers = s.units.filter((u) => u.type === 'excavator' && !u.house).sort((a, b) => a.id - b.id);
    if (
      diggers.length + this.queued(s, 'excavator') < EXCAV_MAX &&
      !this.saveForJet &&
      !this.saveForGunship &&
      !this.cityMem.airportSave &&
      g.teams[t].res.money >= UNITS.excavator.cost.money + EXCAV_RESERVE
    ) {
      const prod = this.pickProducer(s, 'excavator', BALANCE.queueMax - 1, false);
      if (prod) this.trainOrWant(prod, 'excavator');
    }

    const armedFoes = s.enemies.filter((e) => !e.def.air && e.def.range > 0);
    const S = city.cell;
    for (const u of diggers) {
      if (u.order.type !== 'idle') continue;
      const target = cells.find((i) => {
        const px = ((i % city.cols) + 0.5) * S;
        const py = (Math.floor(i / city.cols) + 0.5) * S;
        return !armedFoes.some((e) => dist(e.x, e.y, px, py) <= EXCAV_SAFE_R);
      });
      if (target == null) continue;
      const c = target % city.cols;
      const r = Math.floor(target / city.cols);
      g.issue(t, { type: 'dig', ids: [u.id], c0: c, r0: r, c1: c, r1: r });
    }
  },
};
