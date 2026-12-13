// Kampf-KI: Besetzen, Räumen, Stürmen und Befestigen.
import { BALANCE } from '../../data/balance.js';
import { canGarrison } from '../../game/garrison.js';
import { flagAt } from '../../game/conquest.js';
import {
  GARRISON_SHARE, GARRISON_RANGE, GARRISON_EVERY, STORM_EVERY, STORM_RANGE, STORM_RATIO, STORM_WIRE, STORM_MIN,
  STORM_MAX, STORM_MARCH, HOUSE_WORK_EVERY, HOUSE_WORK_ORDER, HOUSE_WORK_RESERVE, UNGARRISON_HP,
  UNGARRISON_HIT_RECENT, UNGARRISON_SAFE_R, UNGARRISON_REAR_DIST,
} from '../../data/ai.js';
import { dist } from './util.js';
import { inZone as inZoneOf } from '../../game/zonegeo.js';

/** Gesicherte Hinterland-Flagge in der Eroberung: voll eigen, gegnerfrei und fern jeder fremden/umkämpften Flagge. */
function isConquestRearFlag(g, t, f) {
  if (!g.conquest || !f || f.owner !== t || f.contested || f.p < 1) return false;
  if (f.counts.reduce((n, c, i) => (i === t ? n : n + c), 0) > 0) return false;
  const rearR = g.conquest.size * UNGARRISON_REAR_DIST;
  return !g.conquest.flags.some((o) => o !== f && (o.owner !== t || o.contested || o.p < 1) && dist(o.x, o.y, f.x, f.y) <= rearR);
}

export const housefightMethods = {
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
};
