// Perspektive (Paket „Perspektive“, js/render/camera.js fov, js/render3d/camera3d.js makePerspCamera): echte Zentralprojektion der
// Ansicht 3D. Prüft: three-Kamera und camera.project stimmen überein (8 Drehwinkel × 3 Neigungen, mit Höhe), Bild ↔ Welt auf jeder
// Höhe, Sichtstrahl gegen das Gelände, Zoom um den Mauspunkt, Maßstab nah/fern, örtliche Bodenebene, fov = 0 bleibt parallel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Camera, TILT0 } from '../js/render/camera.js';
import { makeWorldRoot, makePerspCamera, syncIsoCamera, projectWorld } from '../js/render3d/camera3d.js';
import { setIsoGround } from '../js/render/iso.js';
import { BALANCE } from '../js/data/balance.js';

const DEG = Math.PI / 180;
const FOV = BALANCE.camera3d.fov * DEG;
const TILTS = [30 * DEG, 45 * DEG, 60 * DEG];
const YAWS = [0, 45, 90, 135, 180, 225, 270, 315].map((d) => d * DEG + 0.13);
const PTS = [[3000, 3000], [3100, 2950], [2800, 3333.5], [3517, 3044], [2701.25, 2600]];

function cam({ zoom = 1, relief = null, fov = FOV } = {}) {
  const c = new Camera(6000, 6000);
  c.resize(1280, 800);
  c.zoom = zoom;
  c.x = 3000;
  c.y = 3000;
  c.relief = relief;
  c.fov = fov;
  return c;
}

function setView(c, a, t) {
  c.rot = 0;
  c.turn = 0;
  c.turnBy(a);
  c.setTilt(t);
  c.x = 3000;
  c.y = 3000;
}

function hill() {
  const at = (x, y) => 90 * Math.exp(-((x - 3150) ** 2 + (y - 3050) ** 2) / 260 ** 2) - 15 * Math.exp(-((x - 2700) ** 2 + (y - 3300) ** 2) / 120 ** 2);
  return { displayAt: at, hi: 90, lo: -15 };
}

const where = (a, t) => `Drehung ${(a / DEG).toFixed(0)}°, Neigung ${(t / DEG).toFixed(0)}°`;

test('Bildwinkel der Ansicht 3D liegt in einem sinnvollen Bereich (Grad)', () => {
  assert.ok(BALANCE.camera3d.fov > 0 && BALANCE.camera3d.fov <= 45);
});

test('three-Kamera bildet camera.project nach (8 Drehwinkel × 3 Neigungen, mit Höhe)', () => {
  const root = makeWorldRoot();
  const cam3 = makePerspCamera();
  for (const z of [0.5, 1.4]) {
    for (const a of YAWS) {
      for (const t of TILTS) {
        const c = cam({ zoom: z });
        setView(c, a, t);
        syncIsoCamera(cam3, c);
        for (const [x, y] of PTS) {
          for (const h of [0, 40, 120]) {
            const p = projectWorld(root, cam3, c, x, y, h);
            const q = c.project(x, y, h);
            assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 0.01, `${where(a, t)}, h ${h}: ${p.x},${p.y} statt ${q.x},${q.y}`);
          }
        }
      }
    }
  }
});

test('Bild ↔ Welt auf jeder Höhe: screenToWorldAt kehrt project um, die Bildmitte bleibt beim Zoom', () => {
  for (const a of YAWS) {
    for (const t of TILTS) {
      const c = cam({ zoom: 0.8 });
      setView(c, a, t);
      for (const [x, y] of PTS) {
        for (const h of [0, 25, 90]) {
          const s = c.project(x, y, h);
          const w = c.screenToWorldAt(s.x, s.y, h);
          assert.ok(Math.hypot(w.x - x, w.y - y) < 1e-6, where(a, t));
        }
      }
      const m = c.project(c.x, c.y, 0);
      assert.ok(Math.abs(m.x - 640) < 1e-9 && Math.abs(m.y - 400) < 1e-9, 'Kartenpunkt der Kamera in der Bildmitte');
    }
  }
});

test('Perspektive: nahe Dinge größer, ferne kleiner; auf Höhe der Bildmitte gilt der Zoom', () => {
  for (const t of TILTS) {
    const c = cam({ zoom: 1.2 });
    setView(c, 0.4, t);
    const top = c.screenToWorldFlat(640, 0);
    const bottom = c.screenToWorldFlat(640, 800);
    assert.ok(c.scaleAt(bottom.x, bottom.y) > c.zoom * 1.05, 'unten (nah) größer');
    assert.ok(c.scaleAt(top.x, top.y) < c.zoom * 0.95, 'oben (fern) kleiner');
    assert.ok(Math.abs(c.scaleAt(c.x, c.y) - c.zoom) < 1e-12);
    // Bodenstück von 10 Welt-px an der Bildmitte: so lang wie mit paralleler Kamera
    const p = c.worldToScreenFlat(c.x, c.y);
    const q = c.worldToScreenFlat(c.x + 10 * Math.cos(0.4), c.y - 10 * Math.sin(0.4));
    const o = cam({ zoom: 1.2, fov: 0 });
    setView(o, 0.4, t);
    const po = o.worldToScreenFlat(o.x, o.y);
    const qo = o.worldToScreenFlat(o.x + 10 * Math.cos(0.4), o.y - 10 * Math.sin(0.4));
    assert.ok(Math.abs(Math.hypot(q.x - p.x, q.y - p.y) - Math.hypot(qo.x - po.x, qo.y - po.y)) < 0.2);
  }
});

test('Sichtstrahl gegen das Gelände mit Perspektive: der Klick trifft den Punkt unter dem Bildpunkt', () => {
  for (const a of YAWS) {
    for (const t of TILTS) {
      const c = cam({ relief: hill() });
      setView(c, a, t);
      for (let i = 0; i < 60; i++) {
        const sx = 60 + ((i * 97) % 1160);
        const sy = 40 + ((i * 61) % 720);
        const w = c.screenToWorld(sx, sy);
        const s = c.worldToScreen(w.x, w.y);
        assert.ok(Math.hypot(s.x - sx, s.y - sy) < 0.5, `${where(a, t)}: ${s.x},${s.y} statt ${sx},${sy}`);
      }
    }
  }
});

test('Zoom um den Mauspunkt: der Weltpunkt unter der Maus bleibt (mit Gelände)', () => {
  const c = cam({ relief: hill(), zoom: 0.7 });
  setView(c, 0.9, 40 * DEG);
  for (const [sx, sy, f] of [[300, 200, 1.4], [1100, 650, 0.8], [640, 400, 1.6]]) {
    const before = c.screenToWorld(sx, sy);
    c.zoomAt(f, sx, sy);
    const s = c.worldToScreen(before.x, before.y);
    assert.ok(Math.hypot(s.x - sx, s.y - sy) < 0.5, `${sx},${sy}: ${s.x},${s.y}`);
  }
});

test('Balken über dem Boden (projectUp) und örtliche Bodenebene (groundMatrixAt, setIsoGround am Punkt)', () => {
  const c = cam({ relief: hill(), zoom: 1.1 });
  setView(c, 2.2, 50 * DEG);
  const [x, y] = [3150, 3050];
  const g = c.relief.displayAt(x, y);
  const up = c.projectUp(x, y, 30);
  const ex = c.project(x, y, g + 30);
  assert.ok(Math.hypot(up.x - ex.x, up.y - ex.y) < 1e-9);
  // örtliche Ebene: 8 Welt-px neben dem Punkt höchstens 0,1 px daneben
  const [ma, mb, mc, md] = c.groundMatrixAt(x, y, g);
  const p = c.project(x, y, g);
  const q = c.project(x + 8, y - 5, g);
  assert.ok(Math.hypot(p.x + ma * 8 + mc * -5 - q.x, p.y + mb * 8 + md * -5 - q.y) < 0.1);
  // setIsoGround am Punkt (wie groundAt): der Weltpunkt landet genau auf seinem Bildpunkt
  let tr = null;
  const ctx = { setTransform: (...m) => (tr = m) };
  c.pin(g);
  setIsoGround(ctx, c, 2, x, y);
  c.unpin();
  const [a, b, cc, d, e, f] = tr;
  assert.ok(Math.abs((a * x + cc * y + e) / 2 - p.x) < 1e-6 && Math.abs((b * x + d * y + f) / 2 - p.y) < 1e-6);
});

test('fov = 0: parallel wie früher (Bild ↔ Welt, Höhe h · zoom · cos Neigung)', () => {
  const c = cam({ fov: 0, zoom: 0.9 });
  assert.equal(c.persp(), false);
  assert.equal(c.tilt, TILT0);
  const p = c.project(3100, 2950, 20);
  const q = c.worldToScreenFlat(3100, 2950);
  assert.ok(Math.abs(p.x - q.x) < 1e-12 && Math.abs(q.y - p.y - c.heightPx(20)) < 1e-12);
  const w = c.screenToWorldAt(p.x, p.y, 20);
  assert.ok(Math.hypot(w.x - 3100, w.y - 2950) < 1e-9);
  assert.deepEqual(c.groundMatrixAt(3100, 2950, 20), c.isoMatrix());
});

test('Verschieben mit Perspektive: der Boden unter der Maus folgt ihr genau', () => {
  const c = cam({ zoom: 0.9 });
  setView(c, 0.6, 35 * DEG);
  for (const [sx, sy, dx, dy] of [[200, 120, 30, -12], [1100, 700, -25, 18], [640, 400, 10, 10]]) {
    const w = c.screenToWorldFlat(sx - dx, sy - dy); // Boden unter der Maus vor dem Zug; (sx, sy) ist die Maus danach
    c.pan(dx, dy, sx, sy);
    const s = c.worldToScreenFlat(w.x, w.y);
    assert.ok(Math.hypot(s.x - sx, s.y - sy) < 1e-6, `${sx},${sy}`);
  }
});
