// Weihnachtsmodus: Winter mit Flag christmas (nie bei Zufall), geschmückte Fichten in 3D (Stadt/Parks alle, Wald ~25 %),
// Schneemänner, Geschenkpakete, großer Park-Weihnachtsbaum mit Lichtern sowie gemeinfreies WebAudio-Weihnachtsmedley.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { WEATHER_SETTINGS, SEASONS, seasonLabel, createWeather, fixWeather, setWeather } from '../js/game/weather.js';
import { pickMood } from '../js/render/mood.js';
import { treeGeometry, TREE_SHAPES, Trees3D } from '../js/render3d/trees3d.js';
import { treeLook3d } from '../js/render/nature.js';
import { christmasDeco, snowmanLook3d, giftLook3d, xmasTreeLook3d } from '../js/render/christmas.js';
import { solidsToGeometry } from '../js/render3d/solids3d.js';
import { Lights3D } from '../js/render3d/lights3d.js';
import { Sound } from '../js/audio/sound.js';
import { fakeCtx } from './audiofake.js';
import { flat, trisOf } from './geohelp.js';

const FRAME = 1 / 30;
const cam = { viewW: 800, viewH: 600, zoom: 1, worldToScreen: (x, y) => ({ x, y }) };

test('Weihnachtsmodus im Wetter: winter + christmas-Flag, nie bei Zufall, alte Stände sicher', () => {
  assert.ok(WEATHER_SETTINGS.includes('christmas'), 'christmas ist wählbare Einstellung');
  assert.ok(!SEASONS.includes('christmas'), 'christmas ist keine Zufalls-Jahreszeit');

  const g = new Game({ seed: 11, weather: 'christmas' });
  assert.equal(g.weather.on, true);
  assert.equal(g.weather.season, 'winter');
  assert.equal(g.weather.christmas, true);
  assert.equal(seasonLabel(g.weather), 'Weihnachten');
  const startMsg = g.events.find((e) => e.type === 'message');
  assert.ok(startMsg?.text.startsWith('Weihnachten'), `Startmeldung: ${startMsg?.text}`);

  // Regelgleichheit mit normalem Winter am selben Seed
  const gw = new Game({ seed: 11, weather: 'winter' });
  assert.equal(g.weather.kind, gw.weather.kind);
  assert.equal(g.weather.sight, gw.weather.sight);
  assert.equal(g.weather.vehicle, gw.weather.vehicle);
  assert.equal(g.map.trees.length, gw.map.trees.length);

  // Zufall wählt nie Weihnachten
  for (let seed = 1; seed <= 200; seed++) {
    const w = createWeather({ seed, message() {} }, 'random');
    assert.equal(w.christmas, false, `Seed ${seed}: Zufall darf kein Weihnachten wählen`);
  }

  // Alter Spielstand ohne Feld christmas
  delete gw.weather.christmas;
  fixWeather(gw);
  assert.equal(gw.weather.christmas, false);

  // Debug-Helfer setWeather('snow', 'christmas')
  setWeather(gw, 'snow', 'christmas');
  assert.equal(gw.weather.season, 'winter');
  assert.equal(gw.weather.christmas, true);
});

test('Lichtstimmung im Weihnachtsmodus: gültige Stimmung, mehr Abend/Nacht bei Zufall', () => {
  let dark = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const m = pickMood('random', seed, 'christmas');
    assert.ok(['morning', 'day', 'evening', 'night'].includes(m), `Stimmung ${m}`);
    if (m === 'evening' || m === 'night') dark++;
  }
  assert.ok(dark >= 30, `Weihnachten bevorzugt Abend/Nacht (${dark}/60)`);
});

test('Geschmückte 3D-Fichten: gültige, sparsame Geometrie; Stadt/Parks 100 %, Wald ~25 %', () => {
  for (let shape = 0; shape < TREE_SHAPES; shape++) {
    for (const lod of [false, true]) {
      const g0 = treeGeometry('spruce', shape, true, lod);
      const g = flat(g0);
      const pos = g.getAttribute('position');
      const nor = g.getAttribute('normal');
      const tone = g.getAttribute('aTone');
      assert.ok(pos.count > 0 && pos.count % 3 === 0);
      for (const a of [pos, nor, g.getAttribute('color'), tone]) {
        for (const v of a.array) assert.ok(Number.isFinite(v), 'kein NaN');
      }
      for (let i = 0; i < nor.count; i++) {
        const l = Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i));
        assert.ok(Math.abs(l - 1) < 1e-3, `Normale Länge ${l}`);
      }
      let hasOrnament = false;
      for (const v of tone.array) {
        if (v === -3) hasOrnament = true;
        assert.ok(v === -3 || v === -1 || (v >= 0 && v <= 1), `aTone ${v}`);
      }
      assert.ok(hasOrnament, 'geschmückte Fichte enthält Schmuck-Ecken (aTone = -3)');
      const bb = g.boundingBox;
      assert.ok(bb.max.z >= 55 && bb.max.z <= 80, `Höhe ${bb.max.z.toFixed(1)}`);
      const tris = trisOf(g);
      assert.ok(tris <= (lod ? 200 : 500), `Dreiecke ${tris}`);
    }
  }

  // Verteilung in Trees3D: festive=true immer geschmückt, festive=false etwa 25 %
  const t3 = new Trees3D();
  t3.begin([0.4, 0.5, 0.7], 'winter', 1.0, false, true);
  for (let i = 0; i < 40; i++) {
    const L = treeLook3d({ x: 100 + i * 31, y: 200 + i * 19, r: 16, sp: 'spruce' }, 'winter');
    t3.add(L, 100 + i * 31, 200 + i * 19, 0, true);
  }
  const plainTown = (t3.sets.get('spruce|0|0|0')?.n ?? 0) + (t3.sets.get('spruce|1|0|0')?.n ?? 0);
  const decoTown = (t3.sets.get('spruce|0|1|0')?.n ?? 0) + (t3.sets.get('spruce|1|1|0')?.n ?? 0);
  assert.equal(plainTown, 0, 'alle Stadt-/Parkfichten sind geschmückt');
  assert.equal(decoTown, 40);

  t3.begin([0.4, 0.5, 0.7], 'winter', 1.0, false, true);
  for (let i = 0; i < 400; i++) {
    const L = treeLook3d({ x: 300 + i * 29, y: 400 + i * 43, r: 16, sp: 'spruce' }, 'winter');
    t3.add(L, 300 + i * 29, 400 + i * 43, 0, false);
  }
  const decoForest = (t3.sets.get('spruce|0|1|0')?.n ?? 0) + (t3.sets.get('spruce|1|1|0')?.n ?? 0);
  assert.ok(decoForest >= 70 && decoForest <= 130, `etwa 25 % der Waldfichten geschmückt (${decoForest}/400)`);
  t3.dispose();
});

test('Weihnachts-Assets (Schneemann, Geschenke, Park-Weihnachtsbaum) und Lichter sind gültig und deterministisch', async () => {
  const g = new Game({ seed: 7, weather: 'christmas' });
  const d1 = christmasDeco(g.map);
  const d2 = christmasDeco(g.map);
  assert.equal(d1, d2, 'je Karte zwischengespeichert');
  assert.ok(d1.trees.length >= g.map.town.parks.length, 'jeder Park hat einen großen Weihnachtsbaum');
  assert.ok(d1.snowmen.length > 0, 'Schneemänner platziert');
  assert.ok(d1.gifts.length > 0, 'Geschenkpakete platziert');
  assert.ok(d1.lights.length > 0, 'Weihnachtslichter erzeugt');

  // Alle 3D-Modelle wandeln sich sauber in Geometrie
  const models = [
    xmasTreeLook3d(d1.trees[0]),
    snowmanLook3d({ v: 0, a: 0, k: 1 }),
    snowmanLook3d({ v: 1, a: 1, k: 1 }),
    snowmanLook3d({ v: 2, a: 2, k: 1 }),
    giftLook3d({ v: 0, a: 0, k: 1 }),
    giftLook3d({ v: 1, a: 0, k: 1 }),
    giftLook3d({ v: 2, a: 0, k: 1 }),
    giftLook3d({ v: 3, a: 0, k: 1 }),
  ];
  for (const m of models) {
    const geo = solidsToGeometry(m.S);
    const pos = geo.getAttribute('position');
    const nor = geo.getAttribute('normal');
    assert.ok(pos.count > 0, `${m.key}: leere Geometrie`);
    for (const v of pos.array) assert.ok(Number.isFinite(v), `${m.key}: NaN in Position`);
    for (const v of nor.array) assert.ok(Number.isFinite(v), `${m.key}: NaN in Normale`);
    geo.dispose();
  }

  // Lights3D verarbeitet headOnly-Weihnachtslichter sauber
  const THREE = await import('../js/vendor/three/three.module.min.js');
  const fakeFog = {
    uniforms: { uFog: { value: null } },
    material: { vertexShader: 'void main(){}', fragmentShader: 'void main(){}' },
    mesh: { geometry: new THREE.BufferGeometry() },
  };
  const lights = new Lights3D(fakeFog);
  const count = lights.update(d1.lights.slice(0, 10), 0.8, () => 12, false);
  assert.equal(count, Math.min(10, d1.lights.length));
  lights.dispose();
});

test('Weihnachtsmusik: wechselt automatisch auf Medley, reagiert auf Gefecht und Pause', () => {
  const g = new Game({ seed: 5, weather: 'christmas' });
  const ctx = fakeCtx();
  const s = new Sound({ ctx });
  s.attach(g, cam, 0);
  s.on = true;
  s.setLevel('music', 0.5);

  let chimes = 0;
  let sleighs = 0;
  let pads = 0;
  const origChime = s.music.chime.bind(s.music);
  const origSleigh = s.music.sleigh.bind(s.music);
  const origPad = s.music.xmasPad.bind(s.music);
  s.music.chime = (...a) => {
    chimes++;
    return origChime(...a);
  };
  s.music.sleigh = (...a) => {
    sleighs++;
    return origSleigh(...a);
  };
  s.music.xmasPad = (...a) => {
    pads++;
    return origPad(...a);
  };

  for (let i = 0; i < 6; i++) g.addEffect('tracer', 400, 300, 0, 450, 300, 'rifle');
  for (let t = 0; t < 2; t += FRAME) {
    g.update(FRAME);
    ctx.currentTime += FRAME;
    s.update(FRAME, false);
  }
  assert.equal(s.music.christmas, true, 'Weihnachtsmodus in Music erkannt');
  assert.ok(s.music.intensity > 0.5, `Gefechtslage aktiv (${s.music.intensity})`);

  for (let t = 0; t < 18; t += FRAME) {
    g.update(FRAME);
    ctx.currentTime += FRAME;
    s.update(FRAME, false);
  }
  assert.ok(chimes > 20, `Glockenspiel-Noten geplant (${chimes})`);
  assert.ok(pads >= 7, `Weihnachtsflächen geplant (${pads})`);
  assert.ok(sleighs > 20, `Schellenkranz im Gefecht geplant (${sleighs})`);

  // Spielende blendet aus
  g.winner = 0;
  for (let t = 0; t < 2; t += FRAME) {
    ctx.currentTime += FRAME;
    s.update(FRAME, false);
  }
  assert.ok(s.music.last.bus < 0.01, 'nach Spielende ausgeblendet');
});
