// Iso-Kamera für three.js (Plan „3D mit three.js“, Paket „3D-Gerüst“): bildet die Iso-Projektion von Camera (render/camera.js)
// Pixel für Pixel nach. Camera bleibt die einzige Wahrheit; die three-Kamera wird jedes Bild daraus gesetzt.
//
// Achsen: Kinder der Wurzelgruppe (makeWorldRoot) liegen in Weltkoordinaten (x, y, h) = (Welt x, Welt y, Höhe in Welt-px nach oben).
// Die Wurzelgruppe bildet sie auf three ab: X = x, Y = h · HEIGHT_SCALE (oben, render/camera.js, seit Paket „Echte Höhen“ 1), Z = y.
// Diese Abbildung spiegelt (Determinante < 0);
// three dreht dafür den Umlaufsinn der Dreiecke selbst um (frontFaceCW), Rückseiten bleiben richtig weggelassen.
// Die Kamera ist orthografisch (camera.fov = 0) oder perspektivisch (Paket „Perspektive“, makePerspCamera, gleiche Formeln wie camera.project),
// schaut 30° … 60° nach unten und blickt entlang −depthDir (depthDir zeigt zum Betrachter, wie camera.depthDir).
// Eine Höhe h hebt im Bild h · zoom · cos(Neigung) · HEIGHT_SCALE Pixel, genau wie camera.heightPx und camera.lift (relief.displayAt).
import * as THREE from '../vendor/three/three.module.min.js';
import { ROT, HEIGHT_SCALE } from '../render/camera.js';
import { SIZE } from '../render/fx.js';
import { BALANCE } from '../data/balance.js';

const TILT = Math.PI / 6; // Neigung der Iso-Ansicht: Blick 30° unter die Waagrechte (Boden in der Tiefe halb so hoch)
/** Höhenfaktor der Wurzelgruppe (render/camera.js; 1 = echte Maße). Die Shader nutzen ihn für die Normalen (uS). */
export { HEIGHT_SCALE };
const DIST = 20000; // Abstand der Kamera vom Kartenpunkt der Bildmitte (Welt-px); Tiefenbereich ±DIST um diesen Punkt
// Perspektive: Nah- und Fernebene als Vielfaches des Abstands (Kamera steht mindestens dist · sin 30° hoch, nichts ragt so weit auf;
// der flachste Strahl am oberen Bildrand trifft den Boden spätestens bei etwa 2 · dist)
const NEAR_K = 0.08;
const FAR_K = 8;
const TAU = Math.PI * 2;

/**
 * Kamerawackeln (CSS-Pixel [rechts, oben]) aus laufenden großen Einschlägen (game.effects) und Gebäudeeinstürzen (extra,
 * type === 'collapse') nahe der Bildmitte (cam.x, cam.y). Rein deterministisch aus Zeit t und Ort (x, y), ohne game.rng und ohne
 * Math.random. Aus oder ohne passende Ereignisse: [0, 0]. visible (optional): (x, y, team) → bool, filtert im Kriegsnebel.
 */
export function shakeOffset(effects, cam, on = true, cfg = BALANCE.fx3d.shake, visible = null, extra = null) {
  if (!on || (!effects?.length && !extra?.length) || !cam || !cfg || !(cfg.amp > 0) || !(cfg.life > 0) || !(cfg.reach > 0)) return [0, 0];
  let ox = 0;
  let oy = 0;
  const w = cfg.freq * TAU;
  const add = (list) => {
    if (!list?.length) return;
    for (const e of list) {
      let S;
      let life;
      if (e.type === 'collapse') {
        S = e.size ?? 1;
        life = e.life > 0 ? e.life : cfg.life;
      } else if (e.type === 'explosion' && e.snd !== 'dig') {
        S = SIZE[e.snd] ?? 1;
        if (S < cfg.minSize) continue;
        life = cfg.life;
      } else {
        continue;
      }
      const t = e.t;
      if (!(t >= 0) || t >= life) continue;
      if (visible && !visible(e.x, e.y, e.team)) continue;
      const dist = Math.hypot(e.x - cam.x, e.y - cam.y);
      if (dist >= cfg.reach) continue;
      const decay = (1 - t / life) ** 2;
      const distK = (1 - dist / cfg.reach) ** 2;
      const mag = cfg.amp * S * decay * distK;
      const seed = (Math.imul(Math.round(e.x) | 0, 73856093) ^ Math.imul(Math.round(e.y) | 0, 19349663)) >>> 0;
      const p1 = (seed % 1009) * (TAU / 1009);
      const p2 = ((seed >>> 10) % 1013) * (TAU / 1013);
      ox += mag * (Math.cos(t * w + p1) * 0.75 + Math.cos(t * w * 1.67 + p2) * 0.25);
      oy += mag * (Math.sin(t * w * 1.07 + p1) * 0.75 + Math.sin(t * w * 1.83 + p2) * 0.25);
    }
  };
  add(effects);
  add(extra);
  const len = Math.hypot(ox, oy);
  if (len > cfg.max) {
    const k = cfg.max / len;
    ox *= k;
    oy *= k;
  }
  return [ox, oy];
}

/** Wurzelgruppe: Kinder in Weltkoordinaten (x, y, h), siehe Kopf der Datei. */
export function makeWorldRoot() {
  const g = new THREE.Group();
  g.name = 'welt';
  g.matrixAutoUpdate = false;
  g.matrix.set(1, 0, 0, 0, 0, 0, HEIGHT_SCALE, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  g.matrixWorldNeedsUpdate = true;
  return g;
}

/** Orthografische three-Kamera; syncIsoCamera setzt sie jedes Bild. */
export function makeIsoCamera() {
  return new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2 * DIST);
}

/** Perspektivische three-Kamera (Paket „Perspektive“, camera.fov > 0); syncIsoCamera setzt sie jedes Bild. */
export function makePerspCamera() {
  return new THREE.PerspectiveCamera(20, 1, 1, 2 * DIST);
}

const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _b = new THREE.Vector3();
const _m = new THREE.Matrix4();

/**
 * three-Kamera aus Camera setzen: Mitte (x, y) auf Höhe 0, Zoom, Drehung (ROT bzw. camera.axes, stufenlos) und Neigung (camera.tiltNow) und Bildgröße in CSS-Pixeln
 * (viewW, viewH). Die Pixeldichte setzt der WebGLRenderer (setPixelRatio), insetTop/insetBottom wirken nur auf centerOn.
 * Optionaler Versatz shake = [dx, dy] (CSS-Pixel, Kamerawackeln): versetzt nur die three-Kamera in der Bildebene, Camera bleibt unberührt.
 */
export function syncIsoCamera(cam3, cam, shake = null) {
  const [ra, rb, rc, rd] = cam.axes?.() ?? ROT[cam.rot]; // freie Kamera: stufenlose Drehung (Paket „Freie Kamera“)
  const k = Math.SQRT1_2;
  // Bodenrichtungen in Weltkoordinaten (Einheitsvektoren): rechts im Bild und zum Betrachter (Bild nach unten, depthDir)
  const rx = (ra - rc) * k;
  const ry = (rb - rd) * k;
  const tx = (ra + rc) * k;
  const ty = (rb + rd) * k;
  const tilt = cam.tiltNow?.() ?? TILT; // freie Kamera: Neigung 30° … 60°; Höhen mit HEIGHT_SCALE (camera.heightK)
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  _r.set(rx, 0, ry); // three: X = x, Z = y
  _b.set(c * tx, s, c * ty); // zum Betrachter: Bodenrichtung zum Betrachter und nach oben
  _u.crossVectors(_b, _r); // rechts × oben = zum Betrachter (rechtshändig)
  _m.makeBasis(_r, _u, _b);
  cam3.quaternion.setFromRotationMatrix(_m);
  const sx = shake?.[0] ? shake[0] / (cam.zoom || 1) : 0;
  const sy = shake?.[1] ? shake[1] / (cam.zoom || 1) : 0;
  if (cam3.isPerspectiveCamera) {
    // Perspektive (camera.js project): Abstand camera.dist() vor dem Kartenpunkt der Bildmitte, senkrechter Bildwinkel camera.fov
    const d = cam.dist();
    cam3.position.set(cam.x + _b.x * d, _b.y * d, cam.y + _b.z * d);
    if (sx || sy) cam3.position.addScaledVector(_r, sx).addScaledVector(_u, sy);
    cam3.fov = (cam.fov * 180) / Math.PI;
    cam3.aspect = cam.viewW / cam.viewH;
    cam3.near = d * NEAR_K;
    cam3.far = d * FAR_K;
    cam3.updateProjectionMatrix();
    cam3.updateMatrixWorld(true);
    return;
  }
  cam3.position.set(cam.x + _b.x * DIST, _b.y * DIST, cam.y + _b.z * DIST);
  if (sx || sy) cam3.position.addScaledVector(_r, sx).addScaledVector(_u, sy);
  const hw = cam.viewW / (2 * cam.zoom);
  const hh = cam.viewH / (2 * cam.zoom);
  cam3.left = -hw;
  cam3.right = hw;
  cam3.top = hh;
  cam3.bottom = -hh;
  cam3.near = 1;
  cam3.far = 2 * DIST;
  cam3.updateProjectionMatrix();
  cam3.updateMatrixWorld(true);
}

const _p = new THREE.Vector3();

/** Bildpunkt (CSS-Pixel) eines Weltpunkts (x, y, h) über die three-Kamera; Prüfung gegen camera.worldToScreen. */
export function projectWorld(root, cam3, cam, x, y, h) {
  root.updateMatrixWorld();
  _p.set(x, y, h).applyMatrix4(root.matrixWorld).project(cam3);
  return { x: ((_p.x + 1) / 2) * cam.viewW, y: ((1 - _p.y) / 2) * cam.viewH };
}

const _q = new THREE.Vector3();

/** Clip-Tiefe (−1 nah … 1 fern) eines Weltpunkts (x, y, h): Tiefe der Billboards (billboards.js) im selben Puffer wie 3D-Körper. */
export function clipDepth(root, cam3, x, y, h) {
  return _q.set(x, y, h).applyMatrix4(root.matrixWorld).project(cam3).z;
}
