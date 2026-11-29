// 3D-Vorschau für die Prüfwerkzeuge (tools/unitpreview.mjs, tools/propspreview.mjs; Rezepte docs/rezept-einheiten.md,
// docs/rezepte/neuer-prop.md). Läuft nur im Browser der Werkzeuge (Playwright), nicht im Spiel, steht darum nicht in sw.js.
// Rendert Körperlisten (render/units/shapes.js) mit derselben Geometrie wie das Spiel (render3d/solids3d.js) und derselben
// Wurzelgruppe (render3d/camera3d.js: Welt x, y, Höhe h; Höhen wie im Spiel um 1/cos 30° gestreckt) mit three.js orthografisch.
// Licht: Himmel und eine Sonne von links oben, wie im Spiel ohne Schattenkarte; Materialfotos, Schatten und Bewegtes (Rotoren,
// Flamme) fehlen, sie setzt erst der Renderer im Spiel.

import * as THREE from '/js/vendor/three/three.module.min.js';
import { buildModelMesh } from '/js/render3d/solids3d.js';
import { makeWorldRoot } from '/js/render3d/camera3d.js';

let gl = null;
const renderer = () => {
  if (gl) return gl;
  gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(1);
  gl.setClearColor(0x000000, 0);
  return gl;
};

/**
 * Bild einer Szene als 2D-Leinwand. parts: [{ S, x = 0, y = 0, yaw = 0, k = 1 }] (Körperliste, Lage in Welt-px, Drehung um die
 * Hochachse, Maßstab).
 * opts: s (Bildpunkte je Welt-px), view (Blickrichtung um die Hochachse, 0 = wie Iso-Drehung 0), tilt (Neigung in Grad, 30 wie Iso,
 * bis 60), pad (Rand in Bildpunkten). Rückgabe: { canvas, w, h }.
 */
export function render3d(parts, opts = {}) {
  const s = opts.s ?? 4;
  const view = opts.view ?? 0;
  const tilt = ((opts.tilt ?? 30) * Math.PI) / 180;
  const pad = opts.pad ?? 4;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xf2f0e6, 0x5a6248, 1.6));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
  scene.add(sun);
  const root = makeWorldRoot();
  scene.add(root);
  const meshes = [];
  for (const p of parts) {
    if (!p.S?.length) continue;
    const m = buildModelMesh(p.S);
    m.position.set(p.x ?? 0, p.y ?? 0, 0);
    m.rotation.z = p.yaw ?? 0;
    if (p.k) m.scale.setScalar(p.k);
    root.add(m);
    meshes.push(m);
  }
  // Kamera: Blick wie Iso-Drehung 0 (Bild-unten = Welt +x +y), um view gedreht, Neigung tilt
  const d = 4000;
  const a = Math.PI / 4 + view; // Richtung zur Kamera am Boden (Welt): (cos a, sin a)
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2 * d);
  cam.position.set(Math.cos(a) * Math.cos(tilt) * d, Math.sin(tilt) * d, Math.sin(a) * Math.cos(tilt) * d); // three: y oben, z = Welt-y
  cam.up.set(0, 1, 0);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  // Sonne von links oben im Bild (wie das Bodenlicht im Spiel), fest zur Kamera
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
  const back = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 2);
  sun.position.copy(right.multiplyScalar(-0.7)).add(new THREE.Vector3(0, 1.2, 0)).add(back.multiplyScalar(0.4)).multiplyScalar(1000);
  scene.updateMatrixWorld(true);
  // Bildrahmen aus den Ecken der Umrisse
  const box = new THREE.Box3();
  for (const m of meshes) box.expandByObject(m);
  if (box.isEmpty()) box.set(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const v = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse);
    x0 = Math.min(x0, v.x);
    x1 = Math.max(x1, v.x);
    y0 = Math.min(y0, v.y);
    y1 = Math.max(y1, v.y);
  }
  const w = Math.max(8, Math.ceil((x1 - x0) * s) + 2 * pad);
  const h = Math.max(8, Math.ceil((y1 - y0) * s) + 2 * pad);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  cam.left = cx - w / (2 * s);
  cam.right = cx + w / (2 * s);
  cam.top = cy + h / (2 * s);
  cam.bottom = cy - h / (2 * s);
  cam.updateProjectionMatrix();
  const r = renderer();
  r.setSize(w, h, false);
  r.render(scene, cam);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.getContext('2d').drawImage(r.domElement, 0, 0);
  for (const m of meshes) m.traverse((o) => (o.geometry?.dispose(), o.material?.dispose()));
  return { canvas: out, w, h };
}
