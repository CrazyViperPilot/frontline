// Effekte 3D (js/render3d/fx3d.js): jede Effektart und jede Rauchquelle ergibt endliche Teilchen mit Deckkraft 0–1 und gültiger Form;
// Explosionen bleiben sparsam (50 gleichzeitig unter 2 000 Teilchen); Gruppen liegen nach dem Sortieren von hinten nach vorn, innerhalb
// einer Gruppe in Malreihenfolge; Wachsen über die Anfangsgröße legt eine neue Geometrie an (three zeichnet sonst nur die alte Zahl);
// das Kopier-Rechteck umfasst alle Teilchen. Läuft in Node ohne DOM. Fotos und Verdeckung im Browser: node tools/smoke-fx3d.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Fx3D, effect3d, shell3d, missile3d, smoke3d, steam3d, aftermath3d, fireLitWeight, trailVehicles, vehicleDust3d, stage3Fire3d, SOFT, SMOKE, EMIT } from '../js/render3d/fx3d.js';
import { BALANCE } from '../js/data/balance.js';
import { makeWorldRoot, makeIsoCamera, makePerspCamera, syncIsoCamera, shakeOffset } from '../js/render3d/camera3d.js';

const CAM = { x: 1000, y: 1000, zoom: 1, rot: 0, viewW: 1280, viewH: 800 };

function setup(rot = 0, zoom = 1) {
  const cam = { ...CAM, rot, zoom };
  const cam3 = makeIsoCamera();
  syncIsoCamera(cam3, cam);
  const root = makeWorldRoot();
  root.updateMatrixWorld();
  const fx = new Fx3D();
  fx.begin(cam3, root, zoom, 2, [0.5, -0.6, 0.62]);
  return { fx, cam };
}

const ground = (x, y) => 20 + 0.01 * (x - 1000) + 0.02 * (y - 1000);

/** Alle Teilchen des letzten Bildes: endlich, Deckkraft (0, 1], Form 0–7, Halbbreiten ≥ 0. */
function valid(fx, name) {
  assert.ok(fx.count > 0, `${name}: keine Teilchen`);
  for (const a of fx.attrs) for (let i = 0; i < fx.count * a.itemSize; i++) assert.ok(Number.isFinite(a.array[i]), `${name}: Wert nicht endlich`);
  const [, , , W, C, K] = fx.attrs;
  for (let i = 0; i < fx.count; i++) {
    const alpha = C.array[i * 4 + 3];
    assert.ok(alpha > 0 && alpha <= 1, `${name}: Deckkraft ${alpha}`);
    const kind = K.array[i * 2];
    assert.ok(kind >= SOFT && kind <= SMOKE && Number.isInteger(kind), `${name}: Form ${kind}`);
    assert.ok(W.array[i * 4] >= 0 && W.array[i * 4 + 1] >= 0 && W.array[i * 4 + 2] >= 0, `${name}: Breite`);
  }
}

const EFFECTS = [
  { type: 'explosion', life: 0.9 },
  { type: 'explosion', life: 0.9, snd: 'hit' },
  { type: 'explosion', life: 0.9, snd: 'building' },
  { type: 'tracer', life: 0.25, x2: 1150, y2: 1080 },
  { type: 'tracer', life: 0.25, x2: 1150, y2: 1080, snd: 'flak' },
  { type: 'shell', life: 0.3, x2: 1200, y2: 1100, snd: 'cannon' },
  { type: 'shell', life: 0.3, x2: 1200, y2: 1100, snd: 'rocket' },
  { type: 'intercept', life: 0.5 },
  { type: 'muzzle', life: 0.12, x2: 1200, y2: 1100 },
  { type: 'muzzle', life: 0.12, x2: 1000, y2: 1000, snd: 'mortar' },
];

test('jede Effektart in jeder Phase, Drehung und bei zwei Zoomstufen ergibt gültige Teilchen', () => {
  for (const rot of [0, 1, 2, 3]) {
    for (const zoom of [0.35, 1.6]) {
      for (const e of EFFECTS) {
        for (const k of [0, 0.1, 0.3, 0.6, 0.95]) {
          const { fx } = setup(rot, zoom);
          effect3d(fx, { x: 1000, y: 1000, team: 0, t: k * e.life, ...e }, ground);
          fx.end();
          valid(fx, `${e.type}/${e.snd ?? '-'} k=${k} Drehung ${rot} Zoom ${zoom}`);
        }
      }
    }
  }
});

test('Mörsergranate im Bogen, Rauch, Feuer, Staub und Nebelwand ergeben gültige Teilchen; Minen keine', () => {
  for (const f of [0, 0.02, 0.5, 1]) {
    const { fx } = setup();
    shell3d(fx, { sx: 900, sy: 900, tx: 1300, ty: 1150, t: f * 2, duration: 2 }, ground);
    fx.end();
    valid(fx, `Granate ${f}`);
  }
  const sources = [
    { x: 1000, y: 1000, lift: 30, s: 14, k: 0.7, fire: true, seed: 13 },
    { x: 1000, y: 1000, lift: 8, s: 6, k: 0.3, fire: false, seed: -7, unit: true },
    { x: 1000, y: 1000, lift: 4, s: 24, k: 1, fire: false, seed: 11, dust: true },
    { x: 1000, y: 1000, lift: 8, s: 40, k: 0.6, fire: false, seed: 31, screen: true },
  ];
  for (const q of sources) {
    for (const t of [0, 1.3, 77.7]) {
      const { fx } = setup();
      smoke3d(fx, q, t, ground);
      fx.end();
      valid(fx, `Rauchquelle ${JSON.stringify(q)} t=${t}`);
    }
  }
  const { fx } = setup();
  smoke3d(fx, { x: 1000, y: 1000, lift: 0, s: 3, k: 0.5, fire: false, seed: 1, mine: true }, ground);
  fx.end();
  assert.equal(fx.count, 0, 'Minen bleiben gemalt');
});

test('50 Explosionen gleichzeitig bleiben sparsam, ein Mesh', () => {
  const { fx } = setup(0, 0.8);
  for (let i = 0; i < 50; i++) effect3d(fx, { type: 'explosion', x: 900 + (i % 10) * 25, y: 900 + Math.floor(i / 10) * 30, team: 0, t: (i % 10) * 0.08, life: 0.9, snd: i % 3 ? undefined : 'building' }, ground);
  fx.end();
  assert.ok(fx.count < 2000, `${fx.count} Teilchen`);
  assert.ok(fx.mesh.visible);
});

test('Gruppen von hinten nach vorn, Malreihenfolge innerhalb einer Gruppe bleibt', () => {
  for (const rot of [0, 1, 2, 3]) {
    const { fx } = setup(rot);
    // drei Explosionen hintereinander in Blickrichtung; die mittlere zuerst angelegt
    const pts = [[1000, 1000], [1000 + 80, 1000 + 80], [1000 - 80, 1000 - 80]];
    for (const [x, y] of pts) effect3d(fx, { type: 'explosion', x, y, team: 0, t: 0.1, life: 0.9 }, () => 0);
    const zs = fx.groups.map((g) => g.z);
    const sizes = fx.groups.map((g, i) => (i + 1 < fx.groups.length ? fx.groups[i + 1].start : fx.n) - g.start);
    fx.end();
    const order = zs.map((z, i) => i).sort((a, b) => zs[a] - zs[b]);
    const A = fx.attrs[0].array;
    let j = 0;
    for (const gi of order) {
      const [x, y] = pts[gi];
      for (let p = 0; p < sizes[gi]; p++, j++) {
        assert.equal(A[j * 4], x, `Drehung ${rot}: Teilchen ${j} gehört zur Gruppe ${gi}`);
        assert.equal(A[j * 4 + 1], y);
      }
    }
    assert.equal(j, fx.count);
  }
});

test('Wachsen über die Anfangsgröße legt eine neue Geometrie an, alle Teilchen zählen', () => {
  const { fx } = setup();
  const geo0 = fx.geometry;
  const cap0 = fx.cap;
  let i = 0;
  while (fx.n <= cap0) effect3d(fx, { type: 'explosion', x: 900 + (i % 30) * 10, y: 900 + Math.floor(i++ / 30) * 10, team: 0, t: 0.2, life: 0.9 }, ground);
  fx.end();
  assert.ok(fx.cap > cap0);
  assert.notEqual(fx.geometry, geo0, 'neue Geometrie');
  assert.equal(fx.mesh.geometry, fx.geometry);
  assert.equal(fx.count, fx.n);
  ['aA', 'aB', 'aOff', 'aW', 'aCol', 'aKind'].forEach((name, i) => assert.equal(fx.geometry.getAttribute(name), fx.attrs[i], name));
});

test('Kopier-Rechteck umfasst alle Effekte im Bild', () => {
  const { fx, cam } = setup(0, 1);
  const pts = [[700, 800], [1300, 1250], [1000, 1000]];
  for (const [x, y] of pts) effect3d(fx, { type: 'explosion', x, y, team: 0, t: 0.2, life: 0.9 }, () => 0);
  fx.end();
  const r = fx.rect(cam.viewW, cam.viewH, 1);
  assert.ok(r && r.w > 0 && r.h > 0);
  for (const [x, y] of pts) {
    const [vx, vy] = fx.view(x, y, 0);
    const sx = vx + cam.viewW / 2;
    const sy = cam.viewH / 2 - vy;
    assert.ok(sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h, `(${x}, ${y}) außerhalb`);
  }
  const { fx: empty } = setup();
  empty.end();
  assert.equal(empty.rect(1280, 800, 1), null);
});

test('Nachwirkungen eines Einschlags (Staub, Erdklumpen, Nachrauch): erscheinen, verblassen, enden; Stufe ohne Nachwirkungen zeichnet keine', () => {
  const { cam } = setup();
  const cam3 = makeIsoCamera();
  syncIsoCamera(cam3, cam);
  const root = makeWorldRoot();
  root.updateMatrixWorld();
  const e = { type: 'explosion', x: 1000, y: 1000, t: 0.1, life: 0.5, snd: 'cannon', team: 1 };
  const frame = (fx, time, withEffect) => {
    fx.begin(cam3, root, 1, 2, [0.5, -0.6, 0.62], time);
    aftermath3d(fx);
    if (withEffect) effect3d(fx, e, ground);
    fx.end();
    return fx.count;
  };
  const fx = new Fx3D();
  frame(fx, 10, true);
  const n1 = frame(fx, 11, false);
  assert.ok(n1 > 0, 'nach 1 s noch Nachwirkungen');
  valid(fx, 'Nachwirkungen');
  assert.ok(frame(fx, 12.5, false) < n1, 'Erdklumpen und Staub enden vor dem Rauch');
  assert.equal(frame(fx, 30, false), 0, 'nach 20 s nichts mehr');
  assert.equal(fx.mem.size, 0);
  const off = new Fx3D();
  off.after = 0;
  frame(off, 10, true);
  assert.equal(frame(off, 11, false), 0, 'after = 0: keine Nachwirkungen');
  assert.equal(off.mem.size, 0);
  // gleiche Partie, gleicher Zeitpunkt: gleiches Bild (kein Zufall)
  const a = new Fx3D();
  const b = new Fx3D();
  frame(a, 10, true);
  frame(b, 10, true);
  frame(a, 11.3, false);
  frame(b, 11.3, false);
  assert.deepEqual(Array.from(a.attrs[0].array.subarray(0, a.count * 4)), Array.from(b.attrs[0].array.subarray(0, b.count * 4)));
});

// ---------- Leuchtende Quellen (HDR, BALANCE.post3d.emit) ----------

const E = BALANCE.post3d.emit;
/** Faktor, mit dem der Shader die Farbe eines Teilchens malnimmt (1 + (Faktor − 1) · Gewicht), bei hdr ein oder aus. */
function boost(fx, i, hdr) {
  const [cls, w] = [fx.attrs[6].array[i * 2], fx.attrs[6].array[i * 2 + 1]];
  const f = !hdr || cls === EMIT.none ? 1 : [1, E.fire, E.flash, E.tracer][cls];
  return 1 + (f - 1) * w;
}
const kindOf = (fx, i) => fx.attrs[5].array[i * 2];
const emitOf = (fx, i) => fx.attrs[6].array[i * 2];

test('Leuchtende Quellen: ohne hdr alle Faktoren der Uniform 1, mit hdr die Werte aus BALANCE.post3d.emit', () => {
  const { fx } = setup();
  assert.deepEqual(fx.material.uniforms.uEmit.value.toArray(), [1, 1, 1, 1], 'Standard: hdr aus, pixelgleich zu früher');
  fx.hdr = true;
  fx.begin(makeIsoCamera(), makeWorldRoot(), 1, 2, null);
  assert.deepEqual(fx.material.uniforms.uEmit.value.toArray(), [1, E.fire, E.flash, E.tracer]);
  fx.hdr = false;
  fx.begin(makeIsoCamera(), makeWorldRoot(), 1, 2, null);
  assert.deepEqual(fx.material.uniforms.uEmit.value.toArray(), [1, 1, 1, 1], 'hdr wieder aus: Faktor 1 (Stufe Niedrig, kein Fließkomma-Bild)');
});

test('Leuchtende Quellen: Shader hebt nur die Farbe, nie die Deckkraft (vormultipliert)', () => {
  const fs = new Fx3D().material.fragmentShader;
  assert.match(fs, /c \*= 1\.0 \+ \(em - 1\.0\) \* vEmit\.y;/);
  assert.match(fs, /gl_FragColor = vec4\(c \* a, a\);/);
  assert.doesNotMatch(fs, /a \*= .*em/);
});

test('Leuchtende Quellen: Rauch, Staub, Erdklumpen, Brocken, Nebelwände und Dampf leuchten nie (Faktor 1, auch mit hdr)', () => {
  const quiet = (fx, name) => {
    assert.ok(fx.count > 0, name);
    for (let i = 0; i < fx.count; i++) {
      assert.equal(emitOf(fx, i), EMIT.none, `${name}: Teilchen ${i} leuchtet`);
      assert.equal(boost(fx, i, true), 1, `${name}: Faktor über 1`);
    }
  };
  for (const q of [
    { x: 1000, y: 1000, lift: 4, s: 24, k: 1, fire: false, seed: 11, dust: true },
    { x: 1000, y: 1000, lift: 8, s: 40, k: 0.6, fire: false, seed: 31, screen: true },
    { x: 1000, y: 1000, lift: 8, s: 14, k: 0.7, fire: false, seed: 5 },
  ]) {
    for (const soft of [true, false]) {
      const { fx } = setup();
      fx.soft = soft;
      smoke3d(fx, q, 3.3, ground);
      fx.end();
      quiet(fx, `Rauchquelle ${JSON.stringify(q)} soft=${soft}`);
    }
  }
  const { fx: st } = setup();
  steam3d(st, { x: 1000, y: 1000, h: 0, s: 10, seed: 3 }, 2);
  st.end();
  quiet(st, 'Dampf');
  // Nachwirkungen (Nachrauch, Staubring, Erdklumpen) eines Einschlags
  const { cam } = setup();
  const cam3 = makeIsoCamera();
  syncIsoCamera(cam3, cam);
  const root = makeWorldRoot();
  root.updateMatrixWorld();
  const fx = new Fx3D();
  fx.begin(cam3, root, 1, 2, [0.5, -0.6, 0.62], 10);
  effect3d(fx, { type: 'explosion', x: 1000, y: 1000, t: 0.1, life: 0.5, snd: 'cannon', team: 1 }, ground);
  fx.begin(cam3, root, 1, 2, [0.5, -0.6, 0.62], 10.8);
  aftermath3d(fx);
  fx.end();
  quiet(fx, 'Nachwirkungen');
});

test('Leuchtende Quellen: Rauch, Wolken, Brocken und Schwaden in jeder Explosion und jedem Feuer bleiben bei Faktor 1, Glühendes hebt', () => {
  for (const k of [0, 0.05, 0.2, 0.4, 0.7, 0.95]) {
    const { fx } = setup();
    effect3d(fx, { type: 'explosion', x: 1000, y: 1000, team: 0, t: k * 0.9, life: 0.9, snd: 'building' }, ground);
    fx.end();
    let lit = 0;
    for (let i = 0; i < fx.count; i++) {
      const kind = kindOf(fx, i);
      if (kind === SMOKE || kind === 1 || kind === 4) assert.equal(emitOf(fx, i), EMIT.none, `Explosion k=${k}: Rauch oder Brocken (Form ${kind}) leuchtet`);
      const b = boost(fx, i, true);
      assert.ok(b >= 1 && b <= Math.max(E.fire, E.flash), `Faktor ${b}`);
      if (b > 1) lit++;
    }
    if (k <= 0.7) assert.ok(lit > 0, `Explosion k=${k}: Feuerball, Blitz oder Funken leuchten`);
    else assert.equal(lit, 0, `Explosion k=${k}: abgekühlt, nichts leuchtet mehr`);
  }
  // Feuer: Flammenzungen und Glut leuchten, die Rauchsäule im selben Bild nicht
  const { fx } = setup();
  smoke3d(fx, { x: 1000, y: 1000, lift: 30, s: 14, k: 0.7, fire: true, seed: 13 }, 1.3, ground);
  fx.end();
  const kinds = new Set();
  for (let i = 0; i < fx.count; i++) {
    const kind = kindOf(fx, i);
    if (boost(fx, i, true) > 1) kinds.add(kind);
    else if (kind === 3) assert.fail('Flammenzunge ohne Leuchten');
    if (kind === SMOKE || kind === 1) assert.equal(emitOf(fx, i), EMIT.none, 'Rauchsäule über dem Feuer leuchtet');
  }
  assert.ok(kinds.has(3) && kinds.has(6), 'Flammenzunge (3) und Glut (6) leuchten');
});

test('Leuchtende Quellen: Leuchtspur, Raketenflamme, Mündungsfeuer, Abfangblitz und Täuschkörper leuchten, ohne hdr bleibt alles bei 1', () => {
  const cases = [
    ['tracer', { type: 'tracer', life: 0.25, x2: 1150, y2: 1080 }, E.tracer],
    ['flak', { type: 'tracer', life: 0.25, x2: 1150, y2: 1080, snd: 'flak' }, E.tracer],
    ['rocket', { type: 'shell', life: 0.3, x2: 1200, y2: 1100, snd: 'rocket' }, E.tracer],
    ['muzzle', { type: 'muzzle', life: 0.12, x2: 1200, y2: 1100 }, E.flash],
    ['intercept', { type: 'intercept', life: 0.5 }, E.flash],
    ['flare', { type: 'flare', life: 3 }, E.tracer],
  ];
  for (const [name, e, factor] of cases) {
    const { fx } = setup();
    effect3d(fx, { x: 1000, y: 1000, team: 0, t: 0.05 * e.life, ...e }, ground);
    fx.end();
    let top = 1;
    for (let i = 0; i < fx.count; i++) {
      assert.equal(boost(fx, i, false), 1, `${name}: ohne hdr Faktor 1`);
      top = Math.max(top, boost(fx, i, true));
    }
    assert.equal(top, factor, `${name}: der hellste Teil trägt den vollen Faktor`);
  }
  const { fx } = setup();
  missile3d(fx, { x: 1000, y: 1000, vx: 1, vy: 0, run: 80 }, ground, 20);
  fx.end();
  let top = 1;
  for (let i = 0; i < fx.count; i++) top = Math.max(top, boost(fx, i, true));
  assert.equal(top, E.tracer, 'Wärmesuchrakete: Flamme und Kopf leuchten');
  let ribbons = 0;
  for (let i = 0; i < fx.count; i++) if (emitOf(fx, i) === EMIT.none) ribbons++;
  assert.ok(ribbons > 0, 'Rauchspur der Rakete leuchtet nicht');
});

test('Leuchtende Quellen: Gruppen erben keine Leuchtart der vorigen Gruppe, Gewichte bleiben in 0 … 1', () => {
  const { fx } = setup();
  fx.group(1000, 1000, 0);
  fx.glow(EMIT.flash);
  fx.blob('#ffffff', 0, 0, 5, 1);
  fx.group(1010, 1000, 0);
  fx.blob('#444444', 0, 0, 5, 1);
  fx.glow(EMIT.fire, 7); // Gewicht begrenzen? nein: der Aufrufer liefert 0 … 1; EMIT.none setzt es auf 0
  fx.glow(EMIT.none, 1);
  fx.blob('#444444', 0, 0, 5, 1);
  fx.end();
  const w = fx.attrs[6].array;
  const seen = [];
  for (let i = 0; i < fx.count; i++) seen.push([w[i * 2], w[i * 2 + 1]]);
  assert.deepEqual(seen.sort(), [[0, 0], [0, 0], [2, 1]]);
});

test('Leuchtende Quellen: Lichtstimmung nimmt Leuchtendem bei HDR nicht die Farbe (Kehrwert der Multiplikation), ohne HDR 1', async () => {
  const { MOODS } = await import('../js/render/mood.js');
  const { fx } = setup();
  const cam3 = makeIsoCamera();
  const root = makeWorldRoot();
  const begin = () => fx.begin(cam3, root, 1, 2, [0.5, -0.6, 0.62]);
  fx.moodMult = MOODS.night.mult;
  begin();
  assert.deepEqual(fx.material.uniforms.uMoodInv.value.toArray(), [1, 1, 1], 'ohne HDR pixelgleich zu früher');
  fx.hdr = true;
  begin();
  const v = fx.material.uniforms.uMoodInv.value.toArray();
  MOODS.night.mult.forEach((c, i) => assert.ok(Math.abs(v[i] * c - 255) < 1e-9, 'Kehrwert je Kanal'));
  fx.moodMult = null;
  begin();
  assert.deepEqual(fx.material.uniforms.uMoodInv.value.toArray(), [1, 1, 1], 'ohne Stimmung 1');
});

// ---------- Kamerawackeln (camera3d.js shakeOffset, syncIsoCamera) ----------

test('Kamerawackeln: aus = 0, Abklingen mit der Zeit, schwächer mit Entfernung, kleine Treffer und Bagger wackeln nicht', () => {
  const cfg = BALANCE.fx3d.shake;
  const cam = { ...CAM };
  const boom = (extra = {}) => ({ type: 'explosion', x: cam.x, y: cam.y, t: 0, life: 0.5, team: 0, ...extra });
  const mag = (v) => Math.hypot(v[0], v[1]);
  assert.deepEqual(shakeOffset([boom()], cam, false), [0, 0], 'aus = 0');
  assert.deepEqual(shakeOffset([], cam, true), [0, 0], 'ohne Effekte = 0');
  assert.deepEqual(shakeOffset([boom({ snd: 'hit' })], cam, true), [0, 0], 'kleiner Treffer (hit) wackelt nicht');
  assert.deepEqual(shakeOffset([boom({ snd: 'dig' })], cam, true), [0, 0], 'Bagger (dig) wackelt nicht');
  assert.deepEqual(shakeOffset([{ type: 'muzzle', x: cam.x, y: cam.y, t: 0, life: 0.1 }], cam, true), [0, 0], 'nur Explosionen');
  // Abklingen über die Lebensdauer (gleiche Schwingungsphase über volle Perioden vergleichen)
  const T = 1 / cfg.freq;
  const m0 = mag(shakeOffset([boom({ t: 0 })], cam, true));
  const m1 = mag(shakeOffset([boom({ t: T * 3 })], cam, true));
  const m2 = mag(shakeOffset([boom({ t: T * 6 })], cam, true));
  assert.ok(m0 > m1 && m1 > m2 && m2 > 0, `Abklingen: ${m0} > ${m1} > ${m2} > 0`);
  assert.deepEqual(shakeOffset([boom({ t: cfg.life })], cam, true), [0, 0], 'nach life = 0');
  // Entfernung von der Bildmitte
  const near = mag(shakeOffset([boom({ x: cam.x, y: cam.y })], cam, true));
  const mid = mag(shakeOffset([boom({ x: cam.x + cfg.reach * 0.5, y: cam.y })], cam, true));
  const far = mag(shakeOffset([boom({ x: cam.x + cfg.reach, y: cam.y })], cam, true));
  assert.ok(near > mid && mid > 0 && far === 0, `Entfernung: ${near} > ${mid} > ${far}`);
  // Gebäudeexplosion (SIZE 1,7) stärker als Artillerie/Bombe (1); viele Einschläge begrenzt auf max
  const bld = mag(shakeOffset([boom({ snd: 'building' })], cam, true));
  assert.ok(bld > near, `building ${bld} > standard ${near}`);
  const many = Array.from({ length: 20 }, () => boom({ snd: 'building' }));
  assert.ok(mag(shakeOffset(many, cam, true)) <= cfg.max + 1e-9, 'Gesamtausschlag begrenzt auf max');
  // Deterministisch und Kriegsnebel-Filter
  assert.deepEqual(shakeOffset([boom({ t: 0.12 })], cam, true), shakeOffset([boom({ t: 0.12 })], cam, true));
  assert.deepEqual(shakeOffset([boom()], cam, true, cfg, () => false), [0, 0], 'unsichtbar im Kriegsnebel = 0');
});

test('Kamerawackeln: syncIsoCamera versetzt nur die three-Kamera, Camera bleibt unberührt', () => {
  for (const [cam, cam3] of [
    [{ ...CAM }, makeIsoCamera()],
    [{ ...CAM, fov: 0.35, dist: () => 2200 }, makePerspCamera()],
  ]) {
    syncIsoCamera(cam3, cam);
    const p0 = cam3.position.clone();
    syncIsoCamera(cam3, cam, [8, -5]);
    assert.equal(cam.x, CAM.x, 'Camera.x bleibt unberührt');
    assert.equal(cam.y, CAM.y, 'Camera.y bleibt unberührt');
    assert.ok(cam3.position.distanceTo(p0) > 8, 'three-Kamera wurde versetzt');
    syncIsoCamera(cam3, cam, [0, 0]);
    assert.ok(cam3.position.distanceTo(p0) < 1e-9, 'ohne Wackeln wieder exakt am Ausgangspunkt');
  }
});

// ---------- Feuerschein im Rauch (fx3d.js, BALANCE.fx3d.fireLit) ----------

test('Feuerschein im Rauch: Gewicht nur über Feuer und fallend mit der Höhe; Stärke nachts deutlich höher als am Tag', () => {
  const FL = BALANCE.fx3d.fireLit;
  assert.equal(fireLitWeight(0.1, false), 0, 'ohne Feuer immer 0');
  assert.equal(fireLitWeight(0, true), 1, 'am Fuß volles Gewicht');
  assert.ok(fireLitWeight(0.1, true) > fireLitWeight(0.4, true) && fireLitWeight(0.4, true) > 0, 'fällt mit der Höhe');
  assert.equal(fireLitWeight(FL.reach, true), 0, 'ab reach 0');
  assert.ok(FL.night > FL.day && FL.day > 0, 'nachts deutlich stärker als am Tag');
  const { fx } = setup();
  const cam3 = makeIsoCamera();
  const root = makeWorldRoot();
  fx.night = 0;
  fx.begin(cam3, root, 1, 2, [0.5, -0.6, 0.62]);
  const dayV = fx.material.uniforms.uFireLit.value.toArray();
  fx.night = 1;
  fx.begin(cam3, root, 1, 2, [0.5, -0.6, 0.62]);
  const nightV = fx.material.uniforms.uFireLit.value.toArray();
  assert.ok(nightV[0] > dayV[0] * 2, 'uFireLit bei Nacht deutlich stärker als am Tag');
  assert.ok(nightV[0] > nightV[1] && nightV[1] > nightV[2], 'orange Farbe (R > G > B)');
  // Weicher Rauch über Feuer trägt Gewicht in aA.w (vA0), ohne Feuer oder auf Stufe Niedrig (soft = false) immer 0
  const fireLitOf = (f, i) => f.attrs[0].array[i * 4 + 3];
  const { fx: fFire } = setup();
  smoke3d(fFire, { x: 1000, y: 1000, lift: 10, s: 12, k: 0.8, fire: true, seed: 7 }, 1.0, ground);
  fFire.end();
  let litSmoke = 0;
  for (let i = 0; i < fFire.count; i++) if (kindOf(fFire, i) === SMOKE && fireLitOf(fFire, i) > 0) litSmoke++;
  assert.ok(litSmoke > 0, 'weicher Rauch über Feuer trägt Feuerschein-Gewicht');
  const { fx: fPlain } = setup();
  smoke3d(fPlain, { x: 1000, y: 1000, lift: 10, s: 12, k: 0.8, fire: false, seed: 7 }, 1.0, ground);
  fPlain.end();
  for (let i = 0; i < fPlain.count; i++) if (kindOf(fPlain, i) === SMOKE) assert.equal(fireLitOf(fPlain, i), 0, 'Rauch ohne Feuer ohne Feuerschein');
  const { fx: fLow } = setup();
  fLow.soft = false;
  smoke3d(fLow, { x: 1000, y: 1000, lift: 10, s: 12, k: 0.8, fire: true, seed: 7 }, 1.0, ground);
  fLow.end();
  for (let i = 0; i < fLow.count; i++) if (kindOf(fLow, i) === 1) assert.equal(fireLitOf(fLow, i), 0, 'Stufe Niedrig (LIT) unverändert');
  assert.match(fx.material.fragmentShader, /uFireLit \* \(vA0 \* below\) \* uEmit\.y/, 'bei HDR über BALANCE.post3d.emit.fire');
});


// ---- Paket FX „Gefechtsatmosphäre“ ----

const fahrzeug = (over = {}) => ({ id: 7, alive: true, x: 1000, y: 1000, prevX: 996, prevY: 1000, speedNow: 60, def: { air: false, armor: 'heavy', radius: 14 }, ...over });

test('FX: Rauchsäule mit weichem Rauch ist dichter und höher als mit gemaltem, Niedrig (softFx aus) bleibt wie vorher', () => {
  const q = { x: 1000, y: 1000, s: 20, k: 1, lift: 0, seed: 5, fire: true };
  const zaehle = (soft) => {
    const { fx } = setup();
    fx.soft = soft;
    fx.smoke = 1;
    smoke3d(fx, q, 3, ground);
    fx.end();
    return fx.count;
  };
  const alt = zaehle(false);
  const neu = zaehle(true);
  assert.ok(neu > alt, `weich ${neu} nicht mehr als gemalt ${alt}`);
  // Niedrig (Detail ohne softFx) darf nicht teurer werden: Schwadenzahl wie in der Formel vor dem Paket (4 + 5k) bei smoke 1
  const { fx } = setup();
  fx.soft = false;
  smoke3d(fx, { ...q, fire: false }, 3, ground);
  fx.end();
  assert.equal(fx.count, 8, 'Niedrig: wie vor dem Paket (am alten Stand gemessen: 8 Teilchen)');
});

test('FX: Staubfahnen – nur schnelle Bodenfahrzeuge, Obergrenze, nächste an der Bildmitte zuerst', () => {
  const units = [
    fahrzeug({ id: 1 }),
    fahrzeug({ id: 2, speedNow: 5 }), // zu langsam
    fahrzeug({ id: 3, alive: false }),
    fahrzeug({ id: 4, def: { air: true, armor: 'light', radius: 10 } }),
    fahrzeug({ id: 5, def: { air: false, armor: 'inf', radius: 5 } }), // Infanterie
    fahrzeug({ id: 6, x: 3000 }),
  ];
  const ids = (l) => l.map((u) => u.id).sort();
  assert.deepEqual(ids(trailVehicles(units)), [1, 6]);
  assert.deepEqual(ids(trailVehicles(units, () => true, (x) => x < 2000)), [1]);
  assert.deepEqual(ids(trailVehicles(units, () => false)), []);
  const viele = Array.from({ length: 80 }, (_, i) => fahrzeug({ id: i + 1, x: 1000 + i * 10 }));
  const max = BALANCE.fx3d.trail.max;
  const nah = trailVehicles(viele, () => true, () => true, 1000, 1000);
  assert.equal(nah.length, max);
  assert.ok(nah.every((u) => u.x < 1000 + max * 10), 'bei Überzahl die nächsten an der Mitte');
});

test('FX: Staubfahne liegt hinter dem Fahrzeug, ist gültig und ohne Zufall von außen gleich', () => {
  const lauf = (soft = true) => {
    const { fx } = setup();
    fx.soft = soft;
    const n = vehicleDust3d(fx, fahrzeug(), ground);
    fx.end();
    return { n, fx, vals: Array.from(fx.attrs[0].array.slice(0, fx.count * 4)) };
  };
  const a = lauf();
  const b = lauf();
  assert.ok(a.n >= 1 && a.n <= BALANCE.fx3d.trail.puffs);
  assert.equal(a.fx.count, a.n);
  assert.deepEqual(a.vals, b.vals, 'gleicher Zustand = gleiche Teilchen');
  for (let i = 0; i < a.n; i++) assert.ok(a.vals[i * 4] < 1000, 'Fahrzeug fährt nach +x, Staub liegt bei kleinerem x');
  assert.equal(lauf(false).n, 0, 'Niedrig (softFx aus) erzeugt keine Staubfahne');
  const { fx } = setup();
  assert.equal(vehicleDust3d(fx, fahrzeug({ speedNow: 1 }), ground), 0, 'stehendes Fahrzeug staubt nicht');
});

test('FX: Flammenzunge im Shader hat gefederten Rand und löst sich zur Spitze auf (Quelltext)', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../js/render3d/fx3d.js', import.meta.url), 'utf8');
  assert.match(src, /hw \* 0\.3 - uPx, hw \+ uPx/, 'weicher Kern statt harter Dreieckskante');
  assert.match(src, /smoothstep\(0\.6, 1\.0, u\)/, 'Spitze löst sich auf');
});

test('FX: Rußkragen und Stufe-3-Rauch bleiben im Teilchenbudget; Niedrig ohne Rußkragen', () => {
  const b = { kind: 'house', x: 1000, y: 1000, w: 64, d: 64, tall: 40, seed: 11 };
  const lauf = (soft, left) => {
    const { fx } = setup();
    fx.soft = soft;
    const budget = { left };
    const n = stage3Fire3d(fx, b, 4, ground, budget);
    fx.end();
    return { n, left: budget.left, count: fx.count };
  };
  const wenig = lauf(true, 12);
  assert.ok(wenig.left >= 0 && wenig.count <= 12, 'Budget eingehalten');
  const weich = lauf(true, 640);
  const hart = lauf(false, 640);
  assert.ok(weich.count > hart.count, 'weich: Rußkragen und mehr Schwaden');
});
