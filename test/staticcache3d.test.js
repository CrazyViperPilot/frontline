// Statische Instanzen-Cache 3D (render3d/renderer3d.js, trees3d.js, nature3d.js, town3d.js, props3d.js):
// Prüft Cache-Treffer (kein instanceMatrix.needsUpdate bei stehender Kamera und kleinem Schwenk im Puffer-Rand),
// dynamische Ausnahmen (Tiere, Kisten, wehende Fahnen, sinkende Wracks), alle Ungültigmachungs-Auslöser
// (Kameraschwenk über den Rand, Jahreszeit, Zoom-LOD, Baum geräumt, Gebäude gebaut/zerstört, Prop beschädigt,
// Nebel erkundet, Relief geändert) und allokationsfreie *Look3d-Aufrufe mit Zielobjekt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { felledOf } from '../js/game/city/clearing.js';
import { Camera } from '../js/render/camera.js';
import { Renderer3D, STATIC_CACHE_MARGIN } from '../js/render3d/renderer3d.js';
import { treeLook3d, bushLook3d, rockLook3d } from '../js/render/nature.js';
import { carLook3d, benchLook3d, baleLook3d } from '../js/render/props.js';

function makeCtx() {
  const noop = () => {};
  const base = {
    measureText: () => ({ width: 20 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    createPattern: () => ({}),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4), width: w || 1, height: h || 1 }),
    globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
  };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k] : noop) });
}

function makeCanvas(w = 1280, h = 800) {
  const ctx = makeCtx();
  return { width: w, height: h, clientWidth: w, clientHeight: h, style: {}, getContext: () => ctx };
}

function ensureDom() {
  if (typeof globalThis.document === 'undefined') {
    globalThis.document = { createElement: (tag) => (tag === 'canvas' ? makeCanvas(1280, 800) : {}) };
  }
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800 };
  }
}

function makeGl() {
  return {
    domElement: null,
    autoClear: true,
    shadowMap: { enabled: false, autoUpdate: false, needsUpdate: false, type: 0 },
    capabilities: { isWebGL2: true, getMaxAnisotropy: () => 4 },
    setPixelRatio() {},
    setSize() {},
    setClearColor() {},
    clearDepth() {},
    render() {},
    dispose() {},
    forceContextLoss() {},
  };
}

function snapshotStaticVersions(r) {
  const snap = new Map();
  const add = (attr) => { if (attr) snap.set(attr, attr.version); };
  for (const s of r.trees3d.sets.values()) { add(s.mesh.instanceMatrix); add(s.pal); }
  for (const s of r.nature3d.sets.values()) if (!s.dyn) { add(s.mesh.instanceMatrix); add(s.pal); }
  for (const s of r.towns3d.sets.values()) if (!s.dyn) { add(s.mesh.instanceMatrix); add(s.mesh.instanceColor); }
  for (const s of r.props3d.sets.values()) if (!s.dyn) { add(s.mesh.instanceMatrix); add(s.mesh.instanceColor); }
  return snap;
}

function staticUploadsSince(r, snap) {
  let n = 0;
  const check = (attr) => {
    if (!attr) return;
    const prev = snap.get(attr);
    if (prev === undefined || attr.version > prev) n++;
  };
  for (const s of r.trees3d.sets.values()) { check(s.mesh.instanceMatrix); check(s.pal); }
  for (const s of r.nature3d.sets.values()) if (!s.dyn) { check(s.mesh.instanceMatrix); check(s.pal); }
  for (const s of r.towns3d.sets.values()) if (!s.dyn) { check(s.mesh.instanceMatrix); check(s.mesh.instanceColor); }
  for (const s of r.props3d.sets.values()) if (!s.dyn) { check(s.mesh.instanceMatrix); check(s.mesh.instanceColor); }
  return n;
}

function renderObjectsFrame(r, now = 1000) {
  const f = r.frameOf({}, now);
  f.relief = r.camera.relief;
  const { items, air } = r.isoItems(f);
  f.items = items;
  f.air = air;
  r.objects3d(f);
}

test('Statische Instanzen-Cache 3D: Cache-Treffer und alle Ungültigmachungs-Auslöser', () => {
  ensureDom();
  const g = new Game({ seed: 7, weather: 'summer', river: true });
  const cam = new Camera(1280, 800);
  cam.zoom = 1;
  cam.x = 5500;
  cam.y = 5500;
  const r = new Renderer3D(makeCanvas(1280, 800), g, cam, 0, makeGl(), { shadows: 'off' });
  r.deco = r.buildDeco();
  r.syncRelief();

  // Erstes Bild: baut alle vier statischen Schichten einmal auf
  renderObjectsFrame(r, 1000);
  assert.deepEqual(r._sc.rebuilds, { trees: 1, nature: 1, town: 1, props: 1 });
  assert.ok(r.trees3d.count > 0, 'Bäume im Ausschnitt erwartet');

  // 1. Stehende Kamera: 0 Neuaufbauten, 0 statische GPU-Hochladungen
  const snap0 = snapshotStaticVersions(r);
  for (let i = 0; i < 5; i++) renderObjectsFrame(r, 1016 + i * 16);
  assert.equal(staticUploadsSince(r, snap0), 0, 'stehende Kamera darf keine statischen Puffer neu hochladen');
  assert.deepEqual(r._sc.rebuilds, { trees: 1, nature: 1, town: 1, props: 1 });

  // 2. Kleiner Schwenk innerhalb STATIC_CACHE_MARGIN: weiter Cache-Treffer (0 Hochladungen)
  cam.x += 80;
  cam.y += 40;
  renderObjectsFrame(r, 1200);
  assert.equal(staticUploadsSince(r, snap0), 0, 'Schwenk im Puffer-Rand darf nicht neu hochladen');
  assert.deepEqual(r._sc.rebuilds, { trees: 1, nature: 1, town: 1, props: 1 });

  // 3. Kameraschwenk über STATIC_CACHE_MARGIN hinaus: alle vier statischen Schichten neu
  cam.x += STATIC_CACHE_MARGIN + 200;
  renderObjectsFrame(r, 1300);
  assert.ok(staticUploadsSince(r, snap0) > 0, 'Schwenk über den Rand muss neu hochladen');
  assert.deepEqual(r._sc.rebuilds, { trees: 2, nature: 2, town: 2, props: 2 });

  // 4. Jahreszeit-Wechsel: Bäume, Natur, Props neu (Gebäude nutzen Uniform uSnow → kein Neuaufbau)
  const snapSeason = snapshotStaticVersions(r);
  r.season = 'winter';
  renderObjectsFrame(r, 1400);
  assert.ok(staticUploadsSince(r, snapSeason) > 0);
  assert.deepEqual(r._sc.rebuilds, { trees: 3, nature: 3, town: 2, props: 3 });

  // 5. Baum geräumt (felled): Bäume, Natur, Props neu (Gebäude unverändert)
  const c0 = g.city[0];
  const col = Math.floor(cam.x / c0.cell);
  const row = Math.floor(cam.y / c0.cell);
  felledOf(g)[row * c0.cols + col] = 1;
  renderObjectsFrame(r, 1500);
  assert.deepEqual(r._sc.rebuilds, { trees: 4, nature: 4, town: 2, props: 4 });

  // 6. Gebäude zerstört (Haus der Kartenstadt wird Ruine): nur Gebäude neu
  const house = g.houses.find((h) => Math.abs(h.x - cam.x) < 1500 && Math.abs(h.y - cam.y) < 1500) ?? g.houses[0];
  house.ruined = true;
  renderObjectsFrame(r, 1600);
  assert.deepEqual(r._sc.rebuilds, { trees: 4, nature: 4, town: 3, props: 4 });

  // 7. Militärgebäude errichtet: nur Gebäude neu
  g.buildings.push({ id: 99999, type: 'fob', team: 0, alive: true, built: true, hp: 500, maxHp: 500, x: cam.x, y: cam.y, cx: Math.floor(cam.x / 32), cy: Math.floor(cam.y / 32), w: 2, h: 2 });
  renderObjectsFrame(r, 1700);
  assert.deepEqual(r._sc.rebuilds, { trees: 4, nature: 4, town: 4, props: 4 });

  // 8. Prop beschädigt (propVersion++): nur Props und Natur neu
  g.propVersion = (g.propVersion ?? 0) + 1;
  renderObjectsFrame(r, 1800);
  assert.deepEqual(r._sc.rebuilds, { trees: 4, nature: 5, town: 4, props: 5 });

  // 9. Nebel: fog.version ohne neue erkundete Zellen im Ausschnitt → 0 Neuaufbau; neue erkundete Zelle → Gebäude neu
  const fog = g.fog[0];
  fog.version++;
  renderObjectsFrame(r, 1900);
  assert.deepEqual(r._sc.rebuilds, { trees: 4, nature: 5, town: 4, props: 5 }, 'fog.version ohne neue Erkundung darf nicht neu bauen');
  const fc = Math.floor(cam.x / fog.cell);
  const fr = Math.floor(cam.y / fog.cell);
  const fIdx = fr * fog.cols + fc;
  fog.explored[fIdx] = fog.explored[fIdx] ? 0 : 1;
  renderObjectsFrame(r, 2000);
  assert.equal(r._sc.rebuilds.town, 5, 'erkundeter Nebel muss Gebäude neu aufbauen');

  // 10. Relief geändert (Editor-Pinsel): alle vier statischen Schichten neu
  const treesBeforeRelief = r._sc.rebuilds.trees;
  cam.relief.version++;
  renderObjectsFrame(r, 2100);
  assert.equal(r._sc.rebuilds.trees, treesBeforeRelief + 1);
  assert.equal(r._sc.rebuilds.nature, 6);
  assert.equal(r._sc.rebuilds.town, 6);
  assert.equal(r._sc.rebuilds.props, 6);

  // 11. Zoom-LOD-Schwelle: Bäume und Gebäude auf grobe Form wechseln
  cam.zoom = 0.4;
  renderObjectsFrame(r, 2200);
  assert.equal(r.trees3d.lod, true);
  assert.equal(r.towns3d.coarse, true);

  r.dispose();
});

test('Statische Instanzen-Cache 3D: dynamische Objekte (Tiere, Kisten, Fahnen, sinkende Wracks) laufen weiter je Bild', () => {
  ensureDom();
  const g = new Game({ seed: 7, weather: 'summer' });
  const cam = new Camera(1280, 800);
  cam.zoom = 1;
  cam.x = 5500;
  cam.y = 5500;
  const r = new Renderer3D(makeCanvas(1280, 800), g, cam, 0, makeGl(), { shadows: 'off' });
  r.revealAll = true;
  r.deco = r.buildDeco();
  r.syncRelief();

  // Tier, Kiste, besetztes Haus (Fahne) und sinkendes Gebäude-Wrack in den Ausschnitt setzen
  g.animals = [{ id: 1, kind: 'deer', x: cam.x + 20, y: cam.y + 20, angle: 0.4, speed: 30, step: 0, state: 'walk' }];
  g.crates = [{ id: 2, x: cam.x - 30, y: cam.y + 10, alive: true, ground: true }];
  g.wrecks.push({ id: 3, kind: 'building', x: cam.x + 40, y: cam.y - 30, w: 60, h: 60, small: false, born: g.time });
  const house = g.houses.find((h) => Math.abs(h.x - cam.x) < 400 && Math.abs(h.y - cam.y) < 400);
  if (house) {
    house.team = 0;
    house.occupants = [{ id: 77 }];
  }

  renderObjectsFrame(r, 1000);
  const snapStatic = snapshotStaticVersions(r);
  assert.equal(r.nature3d.counts.animal, 1);

  // Nächstes Bild: Tier bewegt sich, Zeit schreitet voran → dynamische Sätze laden neu, statische bleiben bei 0
  g.animals[0].x += 5;
  renderObjectsFrame(r, 1200);
  assert.equal(staticUploadsSince(r, snapStatic), 0, 'statische Sätze dürfen trotz dynamischer Bewegung nicht neu hochladen');
  assert.equal(r.nature3d.counts.animal, 1, 'Tier bleibt sichtbar und wird je Bild aktualisiert');

  r.dispose();
});

test('Look3d-Funktionen: Zielobjekt (out) liefert dieselben Werte ohne Neuallokation', () => {
  const outT = {};
  const t = { x: 123, y: 456, r: 15, sp: 'broad' };
  assert.strictEqual(treeLook3d(t, 'autumn', outT), outT);
  assert.deepEqual(outT, treeLook3d(t, 'autumn'));

  const outB = {};
  const b = { x: 222, y: 333, r: 9, under: true };
  assert.strictEqual(bushLook3d(b, 'winter', outB), outB);
  assert.deepEqual(outB, bushLook3d(b, 'winter'));

  const outR = {};
  const rk = { x: 444, y: 555, r: 14 };
  assert.strictEqual(rockLook3d(rk, 'summer', outR), outR);
  assert.deepEqual(outR, rockLook3d(rk, 'summer'));

  const outP = {};
  const c = { x: 100, y: 200, angle: 0.5, charred: false };
  assert.strictEqual(carLook3d(c, 'summer', outP), outP);
  assert.deepEqual(outP, carLook3d(c, 'summer'));

  const bn = { x: 110, y: 210, angle: 1.2 };
  const outBn = {};
  assert.strictEqual(benchLook3d(bn, 'winter', outBn), outBn);
  assert.equal(outBn.key, benchLook3d(bn, 'winter').key);
  assert.equal(outBn.yaw, benchLook3d(bn, 'winter').yaw);

  const bl = { x: 150, y: 250, kind: 'hay', a: 0.7 };
  const outBl = {};
  assert.strictEqual(baleLook3d(bl, 'summer', outBl), outBl);
  assert.strictEqual(outBl.S, baleLook3d(bl, 'summer').S, 'Ballen-Körperliste muss zwischengespeichert sein');
});
