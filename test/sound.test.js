// Ton (PRD §14): die Simulation hängt jedem Effekt einen Ton-Hinweis (`snd`) an; Sound übersetzt neue Effekte in Geräusche, ohne
// das Spiel zu ändern. Hier mit einem Attrappen-AudioContext (Node hat kein WebAudio): kein Absturz, Entfernung, Drosselung, Schalter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { BALANCE } from '../js/data/balance.js';
import { FIXED_MAPS } from '../js/data/maps/index.js';
import { jetAcoustics, surfaceAt } from '../js/audio/engine-scene.js';
import { Sound } from '../js/audio/sound.js';
import { MIX } from '../js/audio/mix.js';
import { GUNSHOTS, gunshotData } from '../js/audio/gunshots.js';
import { UNITS } from '../js/data/units.js';
import { node, fakeCtx } from './audiofake.js';

const DT = 1 / BALANCE.tickRate;

const cam = { viewW: 800, viewH: 600, zoom: 1, worldToScreen: (x, y) => ({ x, y }) };
function make() {
  const g = new Game({ seed: 3 });
  const s = new Sound({ ctx: fakeCtx() });
  s.on = true;
  s.attach(g, cam, 0);
  s.on = true;
  return { g, s };
}

test('Effekte tragen einen Ton-Hinweis, Gefallene lösen einen Todes-Effekt aus', () => {
  const g = new Game({ seed: 3 });
  g.addEffect('tracer', 1, 2, 0, 3, 4, 'rifle');
  assert.equal(g.effects.at(-1).snd, 'rifle');
  const u = g.units.find((x) => x.team === 1 && x.def.armor === 'inf');
  u.hp = 0;
  g.cleanup();
  assert.ok(g.effects.some((e) => e.type === 'death' && e.snd === 'inf'));
});

test('neue Effekte werden einmal abgespielt, Ort außerhalb des Bilds ist stumm', () => {
  const { g, s } = make();
  const played = [];
  s.play = (name, vol) => played.push([name, vol]);
  g.addEffect('tracer', 400, 300, 0, 450, 300, 'sniper');
  g.addEffect('explosion', 400, 300, 0, 400, 300, 'building');
  g.addEffect('tracer', 5000, 5000, 0, 5000, 5000, 'rifle'); // weit weg
  s.update(DT);
  s.update(DT);
  assert.deepEqual(played.map((p) => p[0]), ['sniper', 'boomL']);
  assert.ok(played.every((p) => p[1] > 0.9));
});

test('gegnerische Schüsse im Nebel bleiben stumm', () => {
  const { g, s } = make();
  const played = [];
  s.play = (name) => played.push(name);
  const f = g.buildings.find((b) => b.team === 1 && b.main);
  const spot = { x: f.x, y: f.y };
  g.fog[0].isVisible = () => false;
  g.addEffect('tracer', spot.x, spot.y, 1, spot.x, spot.y, 'rifle');
  cam.worldToScreen = () => ({ x: 400, y: 300 });
  s.update(DT);
  cam.worldToScreen = (x, y) => ({ x, y });
  assert.deepEqual(played, []);
});

test('gleiche Geräusche werden gedrosselt, Schalter schaltet alles ab', () => {
  const { s } = make();
  let made = 0;
  s.bus = () => {
    made++;
    return node();
  };
  s.play('rifle');
  s.play('rifle'); // gleiche Zeit: unter `gap`
  assert.equal(made, 1);
  s.on = false;
  s.play('click');
  assert.equal(made, 1);
});

test('alle Geräusche laufen durch (Attrappe), Meldungen wählen den passenden Ton', () => {
  const { s } = make();
  for (const n of ['rifle', 'smg', 'mg', 'tankMg', 'ifvMg', 'sniper', 'cannon', 'tankCannon', 'ifvCannon', 'grenade', 'rpg', 'rocket', 'flak', 'sam', 'base', 'mortar', 'howitzerShot', 'howitzerIncoming', 'howitzerImpact', 'mlrsShot', 'mlrsIncoming', 'mlrsImpact', 'boomS', 'boomM', 'boomL', 'dieInf', 'dieAir', 'intercept', 'click', 'order', 'ready', 'built', 'alarm', 'coin', 'note', 'win', 'lose', 'thunder']) {
    s.lastAt = {};
    s.active = [];
    assert.doesNotThrow(() => s.play(n, 1, 0), n);
  }
  const played = [];
  s.play = (n) => played.push(n);
  for (const text of ['Schütze bereit', 'FOB fertig', 'Basis wird angegriffen', '+25 Geld: Abschuss', 'Mörser zerstört', 'Kein Weg']) s.message({ text });
  assert.deepEqual(played, ['ready', 'built', 'alarm', 'coin', 'note']);
});

test('Panzerhaubitze und Raketenwerfer spielen eigene Abschuss-, Anflug- und Einschlagsklänge', () => {
  const { g, s } = make();
  const played = [];
  s.play = (name) => played.push(name);
  g.addEffect('muzzle', 400, 300, 0, 600, 300, 'mortar', 'howitzerShot');
  g.addEffect('muzzle', 400, 300, 0, 600, 300, 'mortar', 'mlrsShot');
  g.projectiles.push(
    { alive: true, team: 0, tx: 400, ty: 300, t: 1.7, duration: 2.0, impactSound: 'howitzerImpact' },
    { alive: true, team: 0, tx: 400, ty: 300, t: 1.8, duration: 2.0, impactSound: 'mlrsImpact' },
  );
  g.addEffect('explosion', 400, 300, 0, 400, 300, null, 'howitzerImpact');
  g.addEffect('explosion', 400, 300, 0, 400, 300, null, 'mlrsImpact');
  s.update(DT);
  s.update(DT);
  assert.deepEqual(played, ['howitzerShot', 'mlrsShot', 'howitzerImpact', 'mlrsImpact', 'howitzerIncoming', 'mlrsIncoming']);
});

test('Kategorie-Polyphonie begrenzt parallele Explosionen und Dauerfeuer, Zeitablauf gibt Plätze frei', () => {
  const { s } = make();
  let made = 0;
  s.bus = () => {
    made++;
    return node();
  };
  for (const n of ['rifle', 'smg', 'mg', 'tankMg', 'ifvMg', 'flak', 'base']) s.play(n, 1, 0);
  assert.equal(made, 6, 'maximal 6 gleichzeitige Dauerfeuer-Stimmen');
  s.ctx.currentTime += 0.2;
  s.play('base', 1, 0);
  assert.equal(made, 7, 'abgelaufene Stimmen geben Plätze frei');
  made = 0;
  for (let i = 0; i < 6; i++) {
    s.lastAt = {};
    s.play('boomS', 1, 0);
  }
  assert.equal(made, 5, 'kleine Explosionen bei 5 gedeckelt');
  s.lastAt = {};
  s.play('howitzerImpact', 1, 0);
  assert.equal(made, 6, 'schwere Einschläge bekommen einen Vorrangplatz');
});

test('Zoom- und Entfernungs-Tiefpass dämpft ferne Effekte, onended trennt One-Shot-Knoten', () => {
  const { s } = make();
  const freqs = [];
  s.worldFilter = { frequency: { setTargetAtTime: (f) => freqs.push(f) } };
  s.camera = { ...cam, zoom: 1.2 };
  s.update(DT);
  s.camera = { ...cam, zoom: 0.35 };
  s.update(DT);
  assert.ok(freqs[0] > 15000 && freqs[1] < 3500, `Zoom-Tiefpass erwartet: ${freqs}`);
  const filtersBefore = s.ctx.created.createBiquadFilter ?? 0;
  const ended = [];
  const origBuf = s.ctx.createBufferSource;
  const origOsc = s.ctx.createOscillator;
  let disconnected = 0;
  const wrap = (fn) => () => {
    const n = {
      buffer: null, type: 'sine', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {}, start() {}, stop() {},
      disconnect() { disconnected++; },
      set onended(cb) { ended.push(cb); },
    };
    fn();
    return n;
  };
  s.ctx.createBufferSource = wrap(origBuf);
  s.ctx.createOscillator = wrap(origOsc);
  s.at('rifle', 950, 300, 0);
  assert.ok((s.ctx.created.createBiquadFilter ?? 0) > filtersBefore + 2, 'Entfernungs-Tiefpass am Bus');
  for (const cb of ended) cb();
  assert.equal(disconnected, ended.length, 'alle One-Shot-Quellen bei onended getrennt');
});

function setScene(g, s) {
  g.units = [];
  s.camera = { ...cam, worldToScreen: (x, y) => ({ x, y }) };
}

const heard = (s, kind) => s.engines.banks[kind].voices.flatMap(({ unit }) => unit ? [unit] : []);

test('Fahrzeuge haben getrennte Stimmen, Helis bleiben beim Schweben hörbar', () => {
  const { g, s } = make();
  setScene(g, s);
  const truck = g.spawnUnit('truck', 0, 280, 300);
  const sam = g.spawnUnit('sam', 0, 520, 300); // Ketten wie am sichtbaren Modell
  const tank = g.spawnUnit('tank2', 0, 620, 300);
  const heli = g.spawnUnit('gunship', 0, 400, 300);
  const jet = g.spawnUnit('f16', 0, 400, 300);
  const prop = g.spawnUnit('c130', 0, 330, 300);
  const drone = g.spawnUnit('drone', 0, 370, 300);
  sam.speedNow = tank.speedNow = jet.speedNow = prop.speedNow = 50;
  s.update(0.1);
  assert.deepEqual(heard(s, 'diesel'), [truck]);
  assert.deepEqual(heard(s, 'tracks'), [sam, tank]);
  assert.deepEqual(heard(s, 'heli'), [heli]);
  assert.deepEqual(heard(s, 'jet'), [jet]);
  assert.deepEqual(heard(s, 'prop'), [prop]);
  assert.deepEqual(heard(s, 'drone'), [drone]);
  assert.ok(s.where(truck.x, truck.y, 0).pan < 0 && s.where(tank.x, tank.y, 0).pan > 0);
  assert.ok(s.where(400, 300, 0).clarity > s.where(1000, 300, 0).clarity);
});

test('Geparkte, gelandete oder verdeckte Einheiten erhalten keine Fahrzeugstimme', () => {
  const { g, s } = make();
  setScene(g, s);
  const jet = g.spawnUnit('f16', 0, 400, 300);
  jet.parked = true;
  const heli = g.spawnUnit('gunship', 0, 400, 300);
  heli.heli = { phase: 'landed', alt: 0 };
  g.spawnUnit('tank', 1, 400, 300).speedNow = 50;
  g.spawnUnit('truck', 0, 2000, 300).speedNow = 50;
  g.isVisible = () => false;
  s.update(0.1);
  assert.ok(Object.keys(s.engines.banks).every((kind) => heard(s, kind).length === 0));
  jet.parked = false;
  jet.jet = { phase: 'roll' };
  heli.heli.phase = 'takeoff';
  s.update(0.1);
  assert.deepEqual(heard(s, 'jet'), [jet]);
  assert.deepEqual(heard(s, 'heli'), [heli]);
});

test('Die lautesten Fahrzeuge belegen begrenzte Stimmen, Pause und Stummschalten geben sie frei', () => {
  const { g, s } = make();
  setScene(g, s);
  const far = g.spawnUnit('truck', 0, 1100, 300);
  const near = g.spawnUnit('truck', 0, 350, 300);
  const middle = g.spawnUnit('truck', 0, 740, 300);
  far.speedNow = near.speedNow = middle.speedNow = 60;
  s.update(0.1);
  assert.deepEqual(heard(s, 'diesel'), [near, middle]);
  near.alive = false;
  s.update(0.1);
  assert.deepEqual(heard(s, 'diesel'), [middle], 'alte Stimme blendet erst aus');
  s.update(0.1);
  assert.deepEqual(heard(s, 'diesel'), [far, middle]);
  assert.equal(s.engines.banks.diesel.voices.length, 2);
  s.update(DT, true);
  assert.deepEqual(heard(s, 'diesel'), []);
  s.update(DT);
  assert.deepEqual(heard(s, 'diesel'), [middle, far]);
  s.setOn(false);
  assert.deepEqual(heard(s, 'diesel'), []);
});

test('Wettergeräusche und Motoren blenden bei Pause und Spielende aus', () => {
  const { g, s } = make();
  setScene(g, s);
  let lv = null;
  s.setLevels = (...a) => (lv = a);
  s.play = () => {};
  g.weather = { on: true, kind: 'rain', prev: 'rain', mix: 1, season: 'summer' };
  const tank = g.spawnUnit('tank', 0, 400, 300);
  tank.speedNow = 30;
  s.update(DT);
  assert.ok(lv[0] > 0);
  assert.deepEqual(heard(s, 'tracks'), [tank]);
  s.update(DT, true);
  assert.deepEqual(lv, [0, 0]);
  s.update(DT);
  assert.deepEqual(heard(s, 'tracks'), [tank]);
  g.winner = 0;
  s.end(true);
  s.update(DT);
  assert.deepEqual(heard(s, 'tracks'), []);
  assert.deepEqual(lv, [0, 0]);
});

test('Fahrwerk unterscheidet harte Beläge, Schotter, trockenen Boden und Schlamm', () => {
  const { g, s } = make();
  setScene(g, s);
  g.map.town = {
    roads: [
      { x1: 200, y1: 200, x2: 680, y2: 200, w: 38 },
      { x1: 200, y1: 300, x2: 680, y2: 300, w: 32, dirt: true },
    ],
    plazas: [{ x: 440, y: 380, w: 78, h: 60, angle: Math.PI / 4 }],
    walks: [{ x1: 500, y1: 410, x2: 650, y2: 410, w: 20 }],
  };
  const cells = 20 * 20;
  g.roads = { cell: 64, cols: 20, rows: 20, kind: new Uint8Array(cells), dug: new Uint8Array(cells) };
  const tank = g.spawnUnit('tank', 0, 400, 200);
  tank.speedNow = tank.def.speed / 2;
  s.update(0.1);
  const [voice] = s.engines.banks.tracks.voices;
  assert.equal(voice.contact.kind, 'asphalt');
  g.roads.dug[3 * 20 + 6] = 1;
  assert.equal(surfaceAt(g, 400, 200), 'earth');
  tank.y = 300;
  s.update(0.1);
  assert.equal(voice.contact.kind, 'gravel');
  tank.x = 440;
  tank.y = 380;
  s.update(0.1);
  assert.equal(voice.contact.kind, 'paving');
  assert.equal(surfaceAt(g, 550, 410), 'paving');
  tank.y = 460;
  s.update(0.1);
  assert.equal(voice.contact.kind, 'earth');
  g.weather = { on: true, kind: 'rain', prev: 'clear', mix: 0.2 };
  assert.equal(surfaceAt(g, tank.x, tank.y), 'earth');
  g.weather.mix = 0.7;
  s.update(0.1);
  assert.equal(voice.contact.kind, 'mud');
  assert.equal(surfaceAt(g, 550, 410), 'paving');
  tank.speedNow = 0;
  s.update(0.1);
  assert.equal(voice.contact, null);
  assert.deepEqual(heard(s, 'tracks'), [tank], 'Motor bleibt im Leerlauf hörbar');
});

test('Doppler folgt der Flugrichtung, Fassadenreflexionen der tatsächlichen Bebauung', () => {
  const map = FIXED_MAPS.find(({ name }) => name === 'Office City').map;
  const g = new Game({ seed: 3, map });
  const { x } = map.zone;
  const y = map.zone.y - 512; // Häuserblocks nördlich des Zentralplatzes
  const u = g.spawnUnit('f16', 0, x - 300, y);
  u.jet = { phase: 'air', alt: 1 };
  u.angle = 0;
  u.speedNow = u.def.speed;
  const approaching = jetAcoustics(g, { x, y }, u);
  u.x = x + 300;
  const leaving = jetAcoustics(g, { x, y }, u);
  assert.ok(approaching.pitch > 1.15 && leaving.pitch < 0.87);
  assert.ok(approaching.echo > 0.1 && leaving.echo > 0.1);
  u.jet.alt = 0.2;
  assert.ok(jetAcoustics(g, { x, y }, u).echo > leaving.echo);
  u.x = 550;
  u.y = 550;
  assert.equal(jetAcoustics(g, { x, y }, u).echo, 0);
  u.x = x;
  u.y = y;
  u.jet.phase = 'taxiOut';
  assert.deepEqual(jetAcoustics(g, { x, y }, u), { pitch: 1, echo: 0 });
});

test('Abstand innerhalb des Bilds und Zoom senken Pegel und Grenzfrequenz, Meldungen bleiben klar', () => {
  const { s } = make();
  const cutoffs = [];
  s.ctx.createBiquadFilter = () => ({ Q: {}, frequency: { set value(hz) { cutoffs.push(hz); } }, connect() {} });
  const point = (x, zoom) => {
    s.camera = { ...cam, zoom };
    const w = s.where(x, 300, 0);
    s.bus(w.vol, w.pan, w.clarity, true);
    return w.vol;
  };
  const near = point(550, 1);
  const edge = point(790, 1);
  const overview = point(790, 0.35);
  assert.ok(near > edge && edge > overview);
  assert.ok(cutoffs[0] > cutoffs[1] && cutoffs[1] > cutoffs[2]);
  s.bus(1, 0, 0.1, false);
  assert.equal(cutoffs.length, 3);
});

test('Funk bündelt Lagewechsel in Audiozeit, lässt den Basisalarm durch und verstummt mit F2', () => {
  const { s, g } = make();
  const say = (text) => s.message({ text });
  say('Blau nimmt Flagge A ein');
  assert.equal(s.lastAt.radio, 0);
  g.time += 60;
  s.ctx.currentTime = MIX.radioGap - 0.01;
  say('Flagge A verloren');
  say('Konfliktzone umkämpft');
  assert.equal(s.lastAt.radio, 0);
  assert.equal(s.lastAt.note, undefined);
  say('Basis wird angegriffen');
  assert.equal(s.lastAt.alarm, s.ctx.currentTime);
  s.ctx.currentTime = MIX.radioGap;
  say('Rot hält die Hot Zone');
  assert.equal(s.lastAt.radio, MIX.radioGap);
  let suspended = false;
  s.ctx.suspend = async () => { suspended = true; };
  s.setOn(false);
  assert.ok(suspended);
  s.ctx.currentTime += 20;
  const before = { ...s.ctx.created };
  say('Flagge B verloren');
  s.order();
  s.update(1);
  assert.deepEqual(s.ctx.created, before);
  assert.equal(s.music.last.bus, 0);
});

test('Umgebung folgt Stimmung, Wetter und Kameranähe zur Stadt ohne Spielzufall', () => {
  const { s, g } = make();
  const seed = g.rng.getState();
  const { x, y } = g.city[0].ents.values().next().value;
  const camera = { ...cam, x, y };
  const heard = [];
  let levels;
  s.play = (name) => heard.push(name);
  s.setLevels = (...a) => { levels = a; };
  g.weather = { on: true, kind: 'clear', mix: 1 };
  for (const mood of ['morning', 'day', 'evening', 'night']) {
    s.attach(g, camera, 0, mood);
    s.wildlifeAt = 0;
    s.ambience();
    assert.ok(levels[1] > 0 && levels[3] > 0);
  }
  assert.deepEqual(heard.slice(0, 2), ['bird', 'bird']);
  assert.ok(['bird', 'cricket'].includes(heard[2]));
  assert.equal(heard[3], 'cricket');
  camera.x = -1000;
  g.weather = { on: true, kind: 'snow', prev: 'rain', mix: 0.25 };
  s.ambience();
  assert.deepEqual([levels[0], levels[2], levels[3]], [0.75 * MIX.ambience.rain, 0.25 * MIX.ambience.snow, 0]);
  assert.equal(g.rng.getState(), seed);
});

test('Motoren teilen eine Obergrenze über alle Bauarten und verstummen jenseits der Reichweite', () => {
  const { g, s } = make();
  setScene(g, s);
  const far = g.spawnUnit('tank', 0, 1190, 300);
  far.speedNow = 50;
  assert.ok(s.where(far.x, far.y, 0), 'für Gefechtslärm noch in Reichweite');
  s.update(0.1);
  assert.deepEqual(heard(s, 'tracks'), []);
  for (const kind of ['truck', 'tank', 'f16', 'gunship', 'c130', 'drone']) {
    for (let i = 0; i < 2; i++) g.spawnUnit(kind, 0, 400 + i * 50, 300).speedNow = 50;
  }
  s.update(0.1);
  assert.equal(Object.keys(s.engines.banks).flatMap((kind) => heard(s, kind)).length, MIX.engines.maxActive);
});

test('Knotenlimit gilt für alle Module bis ended, auch für vorgeplante Musik und geteilte Busse', () => {
  const { s, g } = make();
  const total = () => Object.values(s.ctx.created).reduce((sum, n) => sum + n, 0);
  const ended = [];
  for (const method of ['createOscillator', 'createBufferSource']) {
    const create = s.ctx[method];
    s.ctx[method] = () => {
      const n = create();
      return { frequency: n, detune: n, playbackRate: n, connect() {}, disconnect() {}, start() {}, stop() {},
        set onended(cb) { ended.push(cb); } };
    };
  }
  setScene(g, s);
  for (const type of ['tank', 'f16', 'truck']) g.spawnUnit(type, 0, 400, 300).speedNow = 40;
  s.update(DT);
  assert.equal(s.budget.live, total());
  s.engines.silence(true);
  for (let i = 0; i < 80; i++) {
    s.ctx.currentTime += 1;
    s.at('boomL', 710, 300, 0);
  }
  assert.ok(total() <= MIX.maxNodes - MIX.reserve);
  s.message({ text: 'Konfliktzone umkämpft' });
  assert.equal(s.lastAt.radio, s.ctx.currentTime);
  for (let i = 0; i < 50; i++) {
    s.music.christmas = i % 2 === 0;
    s.music.planStep(0, s.ctx.currentTime);
  }
  assert.equal(total(), s.budget.live);
  assert.ok(total() >= MIX.maxNodes - 1 && total() <= MIX.maxNodes);
  for (const cb of ended.reverse()) cb();
  const fixed = 28 + 7 + 12 + 6 + 2; // + Wegdrücken und Schussfilter (schwere Schüsse); die Attrappe hat keine Kennlinie
  assert.equal(s.budget.live, fixed, 'nur feste Knoten und drei Motorschleifen bleiben');
  const before = total();
  s.at('rifle', 400, 300, 0);
  assert.ok(total() > before);
  assert.equal(s.budget.live, fixed + total() - before);
});

/** Anteil der Energie zwischen lo und hi Hz (zwei Einpol-Filter je Kante; grob, reicht für Vergleiche). */
function bandShare(x, sr, lo, hi) {
  const a = (f) => 1 - Math.exp(-2 * Math.PI * f / sr);
  let h1 = 0, h2 = 0, l1 = 0, l2 = 0, band = 0, all = 0;
  for (const v of x) {
    l1 += a(hi) * (v - l1); l2 += a(hi) * (l1 - l2);
    h1 += a(lo) * (l2 - h1); h2 += a(lo) * (h1 - h2);
    band += (l2 - h2) ** 2;
    all += v * v;
  }
  return band / all;
}

test('Schwere Rohrwaffen: vorberechnete Varianten mit hörbarem Druckschlag statt reinem Tiefbass', () => {
  const sr = 16000;
  const data = gunshotData(sr);
  assert.equal(gunshotData(sr), data, 'je Abtastrate nur einmal gerechnet');
  for (const [name, def] of Object.entries(GUNSHOTS)) {
    const list = data[name];
    assert.equal(list.length, def.variants, name);
    assert.deepEqual(def.render(sr, def.seed), list[0], `${name}: gleicher Seed, gleiche Wellenform`);
    assert.notDeepEqual(list[0], list[1], `${name}: Varianten unterscheiden sich`);
    for (const x of list) {
      assert.ok(x.every((v) => Number.isFinite(v) && Math.abs(v) <= 1), `${name}: kein Übersteuern`);
      const head = x.slice(0, Math.round(sr * 0.3));
      // Laptop- und Handylautsprecher geben unter ~120 Hz kaum etwas wieder: der Schlag muss auch darüber Energie haben.
      assert.ok(bandShare(head, sr, 120, 800) > 0.25, `${name}: Druckschlag zwischen 120 und 800 Hz`);
      assert.ok(bandShare(head, sr, 2000, sr / 2) > 0.02, `${name}: Mündungsknall in den Höhen`);
    }
  }
  const len = (n) => Math.min(...data[n].map((x) => x.length));
  assert.ok(len('tankCannon') > len('ifvCannon'), 'Kanone rollt länger nach als die Maschinenkanone');
  // Feuerstoß: zwei oder drei deutlich getrennte Knalle im ersten Viertel der Maschinenkanone
  for (const x of data.ifvCannon) {
    const win = Math.round(sr * 0.01);
    const peaks = [];
    for (let i = 0; i + win < sr * 0.3; i += win) peaks.push(Math.max(...x.slice(i, i + win).map(Math.abs)));
    const onsets = peaks.filter((p, i) => i > 0 && p > 0.45 && p > peaks[i - 1] * 1.6).length + 1;
    assert.ok(onsets >= 2 && onsets <= 3, `Feuerstoß mit ${onsets} Schuss`);
  }
});

test('Schützenpanzer feuert hörbar die Maschinenkanone, Kampfpanzer die Hauptkanone; nahe Schüsse drücken den Rest kurz weg', () => {
  assert.equal(UNITS.ifv.weapons.find((w) => w.id === 'grenade').shotSound, 'ifvCannon');
  assert.equal(UNITS.tank.weapons.find((w) => w.id === 'cannon').shotSound, 'tankCannon');
  const { g, s } = make();
  const played = [];
  const play = s.play.bind(s);
  s.play = (name, ...rest) => { played.push(name); return play(name, ...rest); };
  const ducks = [];
  s.duck = { gain: { cancelScheduledValues() {}, setTargetAtTime: (v) => ducks.push(v) } };
  g.addEffect('tracer', 400, 300, 0, 600, 300, 'grenade', 'ifvCannon');
  s.update(DT);
  s.ctx.currentTime += 1;
  g.addEffect('shell', 400, 300, 0, 600, 300, 'cannon', 'tankCannon');
  s.update(DT);
  assert.deepEqual(played.filter((n) => n.endsWith('Cannon')), ['ifvCannon', 'tankCannon']);
  assert.equal(ducks.length, 4, 'je Schuss runter und zurück');
  assert.ok(ducks[2] < ducks[0], 'Kampfpanzer drückt tiefer als die Maschinenkanone');
  assert.ok(ducks[2] < 1 && ducks[3] === 1);
  s.ctx.currentTime += 1;
  s.at('rifle', 400, 300, 0);
  assert.equal(ducks.length, 4, 'leichte Waffen drücken nichts weg');
});
