// KI-Phalanx und Feldstellungen (Paket „KI-Phalanx und Feldstellungen“):
// 1. Bedingter Phalanx-CIWS-Bau in buildDefense() (Normal & Schwer, max. 1, nur bei indirektem Feuer / Gunship / Granaten- oder Lufttreffern + Reserven).
// 2. Baufahrzeug-Feldstellungen (hesco / jersey) vor befestigten vorderen FOBs bzw. umkämpften Engpässen/Flaggen ohne Blockade von Basisausgang/Versorgungsstraßen.
// 3. Kurze Sandsacklinien (sandbag) durch untätige Schützen an statischen Fronten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BUILDINGS } from '../js/data/buildings.js';
import { PROPS } from '../js/data/props.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { BALANCE } from '../js/data/balance.js';
import { cellAt, idx } from '../js/game/city/cells.js';
import { createShell } from '../js/game/entities.js';
import { impact } from '../js/game/combat.js';
import { teamProps } from '../js/game/fieldwork.js';
import {
  PHALANX_MAX,
  PHALANX_HIT_WINDOW,
  PHALANX_MONEY_RESERVE,
  PHALANX_BM_RESERVE,
  PHALANX_MUN_RESERVE,
  PHALANX_WANT_MUN,
  ENG_FIELD_BM_MIN,
  ENG_FIELD_LEN,
  ENG_FIELD_MAX,
  ENG_FIELD_HOME_CLEAR,
  ENG_FIELD_SUPPLY_CLEAR,
  SANDBAG_LINE_LEN,
  FOB_WANT,
} from '../js/data/ai.js';
import { run } from './util.js';

const TILE = BALANCE.map.tile;

/** Spielszene mit geleerter Startarmee, Protokoll aller game.issue-Befehle und optionaler Zonen-FOB. */
function scene({ difficulty = 'normal', conquest = false, river = false, zoneFob = false } = {}) {
  const g = new Game({ seed: 7, conquest, river });
  for (const u of g.units) u.alive = false;
  g.cleanup();
  g.teams[1].res.money = 1e6;
  const ai = new AI(g, 1, difficulty);
  ai.budget = 200;
  const log = [];
  const orig = g.issue.bind(g);
  g.issue = (team, cmd) => {
    const res = orig(team, cmd);
    log.push({ team, cmd, res });
    return res;
  };
  g.time = 300;
  const home = g.buildings.find((b) => b.alive && b.built && b.team === 1 && b.main);
  home.store.bm = 1000;
  home.store.mun = 1000;
  let zf = null;
  if (zoneFob) {
    const z = g.zone;
    const p = ai.findSite('fob', z.x, z.y, 0, 300);
    assert.ok(p, 'Bauplatz für Zonen-FOB gefunden');
    zf = g.spawnBuilding('fob', 1, g.grid.toCell(p.x) - 1, g.grid.toCell(p.y) - 1, { built: true });
    zf.store.bm = 1000;
    zf.store.mun = 1000;
    zf.store.fuel = 500;
  }
  const eng = g.spawnUnit('engineer', 1, (zf ?? home).x + 64, (zf ?? home).y);
  return { g, ai, home, zf, eng, log };
}

test('Phalanx CIWS: ohne Bedrohung oder auf Leicht oder bei knappen Reserven kein Bau', () => {
  const { g, ai, zf, log } = scene({ difficulty: 'normal', zoneFob: true });
  // Ohne gegnerisches Steilfeuer / Gunship / Treffer: kein Phalanx-Bau
  ai.budget = 200;
  ai.buildDefense(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx').length, 0, 'ohne Bedrohung keine Phalanx');

  // Gegnerische PzH sichtbar, aber Geld knapp (< cost + PHALANX_MONEY_RESERVE)
  const pzh = g.spawnUnit('pzh', 0, zf.x + 120, zf.y);
  g.updateFog();
  const cost = BUILDINGS.phalanx.cost;
  g.teams[1].res.money = cost.money + PHALANX_MONEY_RESERVE - 1;
  log.length = 0;
  ai.budget = 200;
  ai.buildDefense(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx').length, 0, 'zu wenig Geldreserve blockiert Phalanx');

  // Genug Geld, aber FOB-Munition unter cost.mun + PHALANX_MUN_RESERVE
  g.teams[1].res.money = cost.money + PHALANX_MONEY_RESERVE + 200;
  zf.store.mun = cost.mun + PHALANX_MUN_RESERVE - 1;
  log.length = 0;
  ai.budget = 200;
  ai.buildDefense(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx').length, 0, 'zu wenig Munitionsreserve blockiert Phalanx');

  // Genug Munition, aber FOB-BM unter cost.bm + PHALANX_BM_RESERVE
  zf.store.mun = cost.mun + PHALANX_MUN_RESERVE + 50;
  zf.store.bm = cost.bm + PHALANX_BM_RESERVE - 1;
  log.length = 0;
  ai.budget = 200;
  ai.buildDefense(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx').length, 0, 'zu wenig BM-Reserve blockiert Phalanx');

  // Auf Leicht nie Phalanx
  const easy = scene({ difficulty: 'easy', zoneFob: true });
  easy.g.spawnUnit('gunship', 0, easy.zf.x + 100, easy.zf.y);
  easy.g.updateFog();
  easy.ai.budget = 200;
  easy.ai.buildDefense(easy.ai.snapshot());
  assert.equal(easy.log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx').length, 0, 'Leicht baut keine Phalanx');
  assert.ok(pzh.alive);
});

test('Phalanx CIWS: baut höchstens 1 Phalanx an der Zonen-FOB bei gesichtetem Steilfeuer/Gunship und erhöht Munitions-Soll', () => {
  const { g, ai, zf, log } = scene({ difficulty: 'hard', zoneFob: true });
  g.spawnUnit('mlrs', 0, zf.x + 120, zf.y);
  g.updateFog();

  ai.budget = 200;
  ai.buildDefense(ai.snapshot());
  const built = log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx' && e.res.ok);
  assert.equal(built.length, PHALANX_MAX, 'genau eine Phalanx in Auftrag');
  assert.ok(Math.hypot(built[0].cmd.x - zf.x, built[0].cmd.y - zf.y) <= BALANCE.fob.buildRadius, 'Phalanx im Bauradius der Zonen-FOB');

  // Zweiter Aufruf darf keine zweite Phalanx bauen
  log.length = 0;
  ai.budget = 200;
  ai.buildDefense(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx').length, 0, 'höchstens PHALANX_MAX je Team');

  // Soll-Munitionsbestand der FOB steigt um PHALANX_WANT_MUN
  const s = ai.snapshot();
  const want = ai.wantOf(s, zf);
  assert.equal(want.mun, FOB_WANT.zone.mun + PHALANX_WANT_MUN, 'FOB mit Phalanx fordert zusätzliche Munition an');
});

test('Phalanx CIWS: Hauptstadt baut Phalanx nur bei Granaten-/Lufttreffer, nicht bei bloßer Bodensichtung', () => {
  const { g, ai, home, log } = scene({ difficulty: 'normal', zoneFob: false });
  // Gegnerische PzH gesichtet, aber keine Zonen-FOB und Hauptstadt nicht getroffen -> keine Phalanx an Hauptstadt
  g.spawnUnit('pzh', 0, home.x + 160, home.y);
  g.updateFog();
  // Nur normaler Bodentreffer (lastHitTime, kein lastShellHit) löst keine Phalanx aus
  home.lastHitTime = g.time - 2;
  ai.budget = 200;
  ai.buildDefense(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx').length, 0, 'Bodentreffer ohne Steilfeuer/Lufttreffer löst keine Phalanx an Hauptstadt aus');

  // Echter Granateneinschlag auf Hauptstadt setzt lastShellHit und löst Phalanx an der Hauptstadt aus
  const shell = createShell(g.newId(), 0, home.x + 400, home.y, home.x, home.y, BUILDINGS.mortar.weapon);
  impact(g, shell);
  assert.equal(home.lastShellHit, g.time, 'Granateneinschlag markiert lastShellHit am Gebäude');

  log.length = 0;
  ai.budget = 200;
  ai.buildDefense(ai.snapshot());
  const ph = log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx' && e.res.ok);
  assert.equal(ph.length, 1, 'Granatentreffer auf Hauptstadt löst Phalanx dort aus');
  assert.ok(Math.hypot(ph[0].cmd.x - home.x, ph[0].cmd.y - home.y) <= BALANCE.fob.buildRadius, 'Phalanx an der Hauptstadt');

  // Veralteter Treffer außerhalb PHALANX_HIT_WINDOW löst nichts aus
  const s2 = scene({ difficulty: 'normal', zoneFob: false });
  s2.home.lastShellHit = s2.g.time - PHALANX_HIT_WINDOW - 1;
  s2.ai.budget = 200;
  s2.ai.buildDefense(s2.ai.snapshot());
  assert.equal(s2.log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'phalanx').length, 0, 'alter Granatentreffer löst keine Phalanx aus');
});

test('Baufahrzeug-Feldstellungen: baut Hesco-Barriere vor befestigter vorderer FOB bei BM-Überschuss und ohne offene Aufträge', () => {
  const { g, ai, home, zf, eng, log } = scene({ difficulty: 'normal', zoneFob: true });
  // Ohne BM-Überschuss: nichts bauen
  zf.store.bm = ENG_FIELD_BM_MIN - 1;
  ai.engineerFieldworks(ai.snapshot());
  assert.equal(log.length, 0, 'unter ENG_FIELD_BM_MIN keine Baufahrzeug-Barriere');

  // Offene Baustelle blockiert Feldstellungen
  zf.store.bm = ENG_FIELD_BM_MIN + 200;
  const site = g.spawnBuilding('mortar', 1, zf.cx + 4, zf.cy, { built: false });
  ai.engineerFieldworks(ai.snapshot());
  assert.equal(log.length, 0, 'offene Baustelle hat Vorrang vor Feldstellungen');
  site.built = true;

  // Auf Leicht nie Baufahrzeug-Feldstellungen
  const easy = scene({ difficulty: 'easy', zoneFob: true });
  easy.zf.store.bm = ENG_FIELD_BM_MIN + 200;
  easy.ai.engineerFieldworks(easy.ai.snapshot());
  assert.equal(easy.log.length, 0, 'Leicht baut keine Baufahrzeug-Barrieren');

  // Jetzt frei + befestigte Zonen-FOB + BM-Überschuss -> baut Hesco- oder Jersey-Barriere
  g.map.town.roads = []; // keine Engpass-Straße, damit sicher Hesco an der befestigten FOB gewählt wird
  ai.engineerFieldworks(ai.snapshot());
  const fw = log.filter((e) => e.cmd.type === 'fieldwork' && e.res.ok);
  assert.equal(fw.length, 1, 'Baufahrzeug erhält Feldstellungs-Auftrag');
  assert.equal(fw[0].cmd.kind, 'hesco', 'befestigte vordere FOB bekommt Hesco-Barriere');
  assert.equal(fw[0].res.count, ENG_FIELD_LEN, 'Barriere hat ENG_FIELD_LEN Kacheln');
  assert.equal(eng.order.type, 'fieldwork');

  // Nie im HQ-Korridor oder nahe der Hauptstadt oder auf der direkten Nachschublinie
  assert.equal(ai.inCorridor(fw[0].cmd.x, fw[0].cmd.y), false, 'nicht im HQ-Korridor');
  assert.ok(Math.hypot(fw[0].cmd.x - home.x, fw[0].cmd.y - home.y) >= ENG_FIELD_HOME_CLEAR, 'Abstand zur Hauptstadt gewahrt');

  // Durchlaufen lassen: Baufahrzeug stellt alle Kacheln fertig und zahlt aus der FOB
  const bmBefore = zf.store.bm;
  run(g, ENG_FIELD_LEN * PROPS.field.kinds.hesco.time + 20);
  const hescos = teamProps(g, 1, 'hesco');
  assert.equal(hescos.length, ENG_FIELD_LEN, 'alle Hesco-Kacheln fertiggestellt');
  assert.equal(zf.store.bm, bmBefore - ENG_FIELD_LEN * PROPS.field.kinds.hesco.bm, 'BM aus der vorderen FOB bezahlt');
});

test('Baufahrzeug-Feldstellungen: Jersey-Sperre an umkämpfter Eroberungsflagge und Respekt vor Stadtstraßen/Brücken/Schutt', () => {
  const { g, ai, home, zf, log } = scene({ difficulty: 'hard', conquest: true, zoneFob: true });
  zf.store.bm = ENG_FIELD_BM_MIN + 300;
  // Eine eigene/umkämpfte Flagge auf der Gegnerseite der Zonen-FOB (nicht auf der eigenen Nachschublinie)
  const foe = g.foeSpawn(1);
  const dx = foe.x - zf.x;
  const dy = foe.y - zf.y;
  const len = Math.hypot(dx, dy) || 1;
  const fl = g.conquest.flags.slice().sort((a, b) => Math.hypot(a.x - zf.x, a.y - zf.y) - Math.hypot(b.x - zf.x, b.y - zf.y))[0];
  fl.x = zf.x + (dx / len) * 140;
  fl.y = zf.y + (dy / len) * 140;
  fl.contested = true;

  // Schutt eigener Straße blockiert Feldstellungen
  g.rubble = { 0: { owner: 1 } };
  ai.engineerFieldworks(ai.snapshot());
  assert.equal(log.length, 0, 'eigener Straßenschutt hat Vorrang vor Feldstellungen');
  g.rubble = {};

  // Kaputte Brücke auf eigener Seite blockiert Feldstellungen
  g.bridges = [{ id: 1, broken: true, x: home.x + 100, y: home.y }];
  ai.engineerFieldworks(ai.snapshot());
  assert.equal(log.length, 0, 'kaputte eigene Brücke hat Vorrang vor Feldstellungen');
  g.bridges = [];

  ai.engineerFieldworks(ai.snapshot());
  const fw = log.filter((e) => e.cmd.type === 'fieldwork' && e.res.ok);
  assert.equal(fw.length, 1, 'Jersey-Sperre an umkämpfter Flagge beauftragt');
  assert.equal(fw[0].cmd.kind, 'jersey', 'umkämpfte Flagge bekommt Jersey-Sperre');

  // Sperrprüfung: eigene Stadtstraße und Nachschublinie werden verworfen
  const c = g.city[1];
  const [rq, rr] = cellAt(c, zf.x + 200, zf.y);
  c.kind[idx(c, rq, rr)] = KIND_ID.road;
  const rx = c.x0 + (rq + 0.5) * c.cell;
  const ry = c.y0 + (rr + 0.5) * c.cell;
  const s = ai.snapshot();
  assert.equal(ai.blocksSupply(s, rx, ry), true, 'eigene Stadtstraße wird als gesperrt erkannt');
  const midX = (home.x + zf.x) / 2;
  const midY = (home.y + zf.y) / 2;
  assert.equal(ai.blocksSupply(s, midX, midY), true, 'direkte Nachschublinie HQ–FOB wird als gesperrt erkannt');
  assert.ok(ENG_FIELD_SUPPLY_CLEAR > 0 && ENG_FIELD_MAX >= ENG_FIELD_LEN);
});

test('Schützen-Sandsacklinie: untätige Schützen an statischer Front legen kurze Sandsacklinien (sandbag) an', () => {
  const { g, ai, log } = scene({ difficulty: 'normal', zoneFob: false });
  const z = g.zone;
  // Mindestens SANDBAG_LINE_INF untätige Schützen in der Zone; bereits eine Sandsack-Stellung daneben -> baut sandbag-Linie
  const r1 = g.spawnUnit('rifleman', 1, z.x, z.y);
  const r2 = g.spawnUnit('rifleman', 1, z.x + 28, z.y);
  r1.cargo.bm = 50;
  r2.cargo.bm = 50;
  // Bestehende Sandsack-Stellung direkt daneben, damit digIn zur Sandsacklinie übergeht
  g.map.props.push({ kind: 'sandbag_nest', x: z.x - 40, y: z.y, rot: 0, team: 1, built: true });
  g.propSt = new Uint8Array(g.map.props.length);

  ai.digIn(ai.snapshot());
  const fw = log.filter((e) => e.cmd.type === 'fieldwork' && e.cmd.kind === 'sandbag' && e.res.ok);
  assert.equal(fw.length, 1, 'Schütze erhält Auftrag für kurze Sandsacklinie');
  assert.equal(fw[0].res.count, SANDBAG_LINE_LEN, 'Sandsacklinie hat SANDBAG_LINE_LEN Kacheln');
});
