// Lagebild der KI (Paket „Schnitt“): liest den Spielzustand für genau einen Denkschritt, schreibt nichts.
// Der Korridor wird zurückgegeben; die Fassade AI.snapshot() setzt this.corridor wie bisher.
import { UNITS } from '../../data/units.js';
import { ALARM_TIME, ZONE_FOB_SLACK } from '../../data/ai.js';
import { cityTrainers } from '../../game/city/query.js';
import { DEF_RANGE, ZONE_FOB_R, dist, unitVec } from '../army/util.js';

export function sense(g, t, pickupWorks) {
  const own = g.buildings.filter((b) => b.alive && b.team === t);
  const fobs = own.filter((b) => b.type === 'fob');
  const builtFobs = fobs.filter((b) => b.built).sort((a, b) => a.id - b.id);
  const units = g.units.filter((u) => u.alive && u.team === t);
  const home = builtFobs.find((b) => b.main) ?? null; // Hauptstadt
  const ax = home ? home.x : fobs[0] ? fobs[0].x : g.map.spawns[t].x;
  const ay = home ? home.y : fobs[0] ? fobs[0].y : g.map.spawns[t].y;
  const zone = g.zone;
  const dir = unitVec(zone.x - ax, zone.y - ay);
  // Gegner nur, soweit das eigene Team sie sieht (Nebel)
  const enemies = g.units.filter((u) => u.alive && u.team !== t && g.sees(t, u));
  const corridor = home ? { x: home.x, y: home.y, dx: dir.x, dy: dir.y } : null;

  const combat = units.filter((u) => u.def.range > 0 && !u.crate && !u.def.hero && !u.def.jet && !u.def.indirect && !u.def.digger && u.type !== 'gunship'); // Kistenträger kämpfen nicht, der Kommandeur bleibt hinten, Jets führt jets(), Artillerie artillery(), Bagger excavators(), Kampfhubschrauber gunshipOps()
  // Ausbildende Gebäude (seit v4.96): Kaserne, Fabrikhalle und Heliport der Stadt; FOBs bilden nichts aus
  const producers = cityTrainers(g, t);
  const queuedCombat = producers.reduce((n, b) => n + b.queue.filter((e) => UNITS[e.unit ?? e].range > 0).length, 0);
  const zoneFob = fobs.find((f) => dist(f.x, f.y, zone.x, zone.y) <= ZONE_FOB_R + ZONE_FOB_SLACK) ?? null;
  const alarm =
    !!home &&
    (own.some((b) => dist(b.x, b.y, ax, ay) <= DEF_RANGE && b.lastHitTime > g.time - ALARM_TIME) ||
      enemies.some((e) => dist(e.x, e.y, ax, ay) <= DEF_RANGE));

  const s = {
    own,
    producers,
    fobs,
    builtFobs,
    home,
    ax,
    ay,
    dir,
    zone,
    zoneFob,
    enemies,
    units,
    combat,
    artillery: units.filter((u) => u.def.indirect).sort((a, b) => a.id - b.id),
    combatN: combat.length + queuedCombat,
    commander: units.find((u) => u.def.hero) ?? null,
    pickupWorks: pickupWorks(), // eigene fertige Werke mit Ausgangslager (seit v5.70)
    trucks: units.filter((u) => u.type === 'truck').sort((a, b) => a.id - b.id),
    helis: units.filter((u) => u.type === 'transporter').sort((a, b) => a.id - b.id),
    engineers: units.filter((u) => u.type === 'engineer').sort((a, b) => a.id - b.id),
    fobTrucks: units.filter((u) => u.def.deploys).sort((a, b) => a.id - b.id),
    alarm,
  };
  return { s, corridor };
}
