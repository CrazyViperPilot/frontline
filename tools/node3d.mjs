// Node-Umgebung für Renderer3D ohne Browser (Paket „Leistungsmessung 3D“): Attrappen für 2D-Leinwand, DOM und WebGLRenderer,
// ein Bild des Durchlaufs „Objekte“ und Zählung der GPU-Hochladungen über attr.version.
// Genutzt von test/staticcache3d.test.js, test/bench3d.test.js und tools/bench3d.mjs. three rechnet die Szene wie im Browser,
// nur gl.render zeichnet nichts: gezählt wird, was an die GPU ginge (Draw-Calls, Dreiecke, Hochladungen), nicht wie schnell sie es kann.
import { Renderer3D } from '../js/render3d/renderer3d.js';

/** 2D-Kontext-Attrappe: jede unbekannte Methode ist ein No-op. */
export function makeCtx() {
  const noop = () => {};
  const base = {
    measureText: () => ({ width: 20 }),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    createPattern: () => ({}),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4), width: w || 1, height: h || 1 }),
    globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
  };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k] : noop) });
}

/** Leinwand-Attrappe w × h mit makeCtx. */
export function makeCanvas(w = 1280, h = 800) {
  const ctx = makeCtx();
  return { width: w, height: h, clientWidth: w, clientHeight: h, style: {}, getContext: () => ctx };
}

/** document und window, falls nicht vorhanden (Node). */
export function ensureDom() {
  if (typeof globalThis.document === 'undefined') {
    globalThis.document = { createElement: (tag) => (tag === 'canvas' ? makeCanvas(1280, 800) : {}) };
  }
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800 };
  }
}

/** WebGLRenderer-Attrappe (mit shadowMap): render zeichnet nichts. */
export function makeGl() {
  return {
    domElement: null,
    autoClear: true,
    shadowMap: { enabled: false, autoUpdate: false, needsUpdate: false, type: 0 },
    capabilities: { isWebGL2: true, getMaxAnisotropy: () => 4 },
    setPixelRatio() {},
    setSize() {},
    setClearColor() {},
    clearDepth() {},
    clear() {},
    render() {},
    getPixelRatio: () => 1,
    getDrawingBufferSize: (v) => v.set(1280, 800), // Umrisslinien (outline3d.js): Größe der Tiefentextur
    getRenderTarget: () => null,
    setRenderTarget() {},
    dispose() {},
    forceContextLoss() {},
    initTexture() {},
    copyTextureToTexture() {},
  };
}

/** Renderer3D für Spiel g und Kamera cam in Node (Deko gebaut, Relief gesetzt). opts wie Renderer3D (z. B. shadows). */
export function makeRenderer3D(g, cam, opts = {}, w = 1280, h = 800) {
  ensureDom();
  const r = new Renderer3D(makeCanvas(w, h), g, cam, 0, makeGl(), { shadows: 'off', ...opts });
  r.deco = r.buildDeco();
  r.syncRelief();
  return r;
}

/**
 * Merker, die Renderer3D.render vor den Durchläufen setzt (Schatten über Mesh oder gemalt, Brücken als Mesh, Kamera neu), wie in render():
 * ohne sie zeigt objects3d keine Brücken und Furtstangen und setzt die three-Kamera nur im ersten Bild.
 */
export function frameFlags3D(r) {
  const sun = r.sun.on && !r.cubes;
  r.treeShadow3d = r.natureShadow3d = r.propShadow3d = sun;
  r.animalShadow2d = r.crateShadow2d = !r.sun.on && !r.cubes;
  r.bridge3dGround = !r.cubes ? (r.sun.on ? 'foam' : 'foam+shadow') : null;
  r.frame3d = false;
}

/** Ein Bild des Durchlaufs „Objekte“ (frameOf, isoItems, objects3d) zur Zeit now (ms). */
export function renderObjectsFrame(r, now = 1000) {
  const f = r.frameOf({}, now);
  f.relief = r.camera.relief;
  const { items, air } = r.isoItems(f);
  f.items = items;
  f.air = air;
  r.objects3d(f);
}

/** Puffer der statischen Schichten (Bäume, Natur, Gebäude, Props ohne dynamische Sätze). */
function staticAttrs(r, fn) {
  for (const s of r.trees3d.sets.values()) { fn(s.mesh.instanceMatrix); fn(s.pal); if (s.vari) fn(s.vari); }
  for (const s of r.nature3d.sets.values()) if (!s.dyn) { fn(s.mesh.instanceMatrix); fn(s.pal); if (s.vari) fn(s.vari); }
  for (const s of r.towns3d.sets.values()) if (!s.dyn) { fn(s.mesh.instanceMatrix); fn(s.mesh.instanceColor); fn(s.dmg); }
  for (const s of r.props3d.sets.values()) if (!s.dyn) { fn(s.mesh.instanceMatrix); fn(s.mesh.instanceColor); }
}

/** Versionen der statischen Puffer merken (für staticUploadsSince). */
export function snapshotStaticVersions(r) {
  const snap = new Map();
  staticAttrs(r, (attr) => { if (attr) snap.set(attr, attr.version); });
  return snap;
}

/** Zahl der statischen Puffer, die seit snap neu hochgeladen würden (Version gestiegen oder neu). */
export function staticUploadsSince(r, snap) {
  let n = 0;
  staticAttrs(r, (attr) => {
    if (!attr) return;
    const prev = snap.get(attr);
    if (prev === undefined || attr.version > prev) n++;
  });
  return n;
}

/** Alle Puffer eines Teilbaums (Geometrie-Attribute, Index, instanceMatrix, instanceColor), je Puffer einmal. */
export function attrsOf(root) {
  const out = new Set();
  root.traverse((o) => {
    const g = o.geometry;
    if (g) {
      for (const a of Object.values(g.attributes)) out.add(a);
      if (g.index) out.add(g.index);
    }
    if (o.instanceMatrix) out.add(o.instanceMatrix);
    if (o.instanceColor) out.add(o.instanceColor);
  });
  return out;
}

/** Versionen aller Puffer unter root merken (für uploadsSince). */
export function snapshotVersions(root) {
  const snap = new Map();
  for (const a of attrsOf(root)) snap.set(a, a.version);
  return snap;
}

/** Hochladungen unter root seit snap: Puffer mit gestiegener Version oder neu angelegt. by: Name des nächsten benannten Elternteils → Zahl. */
export function uploadsSince(root, snap, by = null) {
  let n = 0;
  const seen = new Set();
  const visit = (o, tag) => {
    const name = o.name || tag;
    const check = (a) => {
      if (!a || seen.has(a)) return;
      seen.add(a);
      const prev = snap.get(a);
      if (prev === undefined || a.version > prev) {
        n++;
        if (by) by[name] = (by[name] ?? 0) + 1;
      }
    };
    const g = o.geometry;
    if (g) {
      for (const a of Object.values(g.attributes)) check(a);
      check(g.index);
    }
    check(o.instanceMatrix);
    check(o.instanceColor);
    for (const c of o.children) visit(c, name);
  };
  visit(root, '?');
  return n;
}
