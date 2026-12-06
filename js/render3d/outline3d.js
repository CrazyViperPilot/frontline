// Umrisslinien (Paket „Objektlicht“): dunkle Linien an Tiefensprüngen, wie in stilisierten Strategiespielen. Einheiten, Gebäude, Bäume
// und Props heben sich so auch klein und im Schatten vom Boden ab; Turm und Wanne, Dach und Wand trennen sich.
// Ablauf je Bild (renderer3d.js, nach dem Durchlauf „Objekte“, vor Nebel und Wetter):
// 1. Gelände (groundScene) und Objekte (objScene, Ebene 0) nur als Tiefe in eine eigene Textur zeichnen (ein billiges Ersatzmaterial;
//    alle Vertex-Shader der Objekte rechnen die Lage wie three, daher stimmt die Tiefe). Durchsichtiges (Rotoren, Glas, Wasser) und
//    die Billboards bleiben weg.
// 2. Vollbild-Viereck: zweite Ableitung der linearen Tiefe je Achse (l + r − 2c). Ebenen und Hänge ergeben ≈ 0, ein Tiefensprung einen
//    großen Wert auf der vorderen Seite: Die Linie liegt also am Rand des Objekts, nicht auf dem Boden dahinter. Flache Bodenplatten der
//    Gebäude liegen fast auf dem Gelände und bekommen keinen Rahmen.
// Kosten: Gelände und Objekte ein zweites Mal (nur Tiefe) und ein Vollbild-Schritt; abschaltbar je Detailstufe (BALANCE.detail3d.outline).
import * as THREE from '../vendor/three/three.module.min.js';

/** Aussehen der Linien (nur Bild). */
export const OUTLINE = {
  color: [0.06, 0.07, 0.06], // fast schwarz, leicht grünlich wie die Schatten im Gras
  alpha: 0.7, // Deckkraft einer vollen Linie
  lo: 1.2, // Tiefensprung (Welt-Pixel), ab dem eine Linie beginnt
  hi: 5, // … und ab dem sie voll ist
  widthPerDpr: 0.75, // Linienbreite in Gerätepixeln je Pixeldichte (mindestens 1)
};

const VS = `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FS = `
uniform sampler2D uDepth;
uniform vec2 uStep;
uniform float uNear;
uniform float uFar;
uniform float uPersp;
uniform vec3 uColor;
uniform float uAlpha;
uniform vec2 uRange;
varying vec2 vUv;
float lin(vec2 uv) {
  float d = texture2D(uDepth, uv).r;
  if (uPersp > 0.5) return uNear * uFar / (uFar - d * (uFar - uNear));
  return uNear + d * (uFar - uNear);
}
void main() {
  float c = lin(vUv);
  float l = lin(vUv - vec2(uStep.x, 0.0));
  float r = lin(vUv + vec2(uStep.x, 0.0));
  float u = lin(vUv + vec2(0.0, uStep.y));
  float d = lin(vUv - vec2(0.0, uStep.y));
  float jump = max(l + r - 2.0 * c, u + d - 2.0 * c); // > 0: c liegt vor dem, was die Nachbarn erwarten lassen (Rand eines Körpers)
  float e = smoothstep(uRange.x, uRange.y, jump);
  if (e < 0.02) discard;
  gl_FragColor = vec4(uColor, e * uAlpha);
}`;

export class Outline3D {
  constructor() {
    this.rt = null;
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uDepth: { value: null },
        uStep: { value: new THREE.Vector2() },
        uNear: { value: 1 },
        uFar: { value: 1000 },
        uPersp: { value: 0 },
        uColor: { value: new THREE.Vector3(...OUTLINE.color) },
        uAlpha: { value: OUTLINE.alpha },
        uRange: { value: new THREE.Vector2(OUTLINE.lo, OUTLINE.hi) },
      },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    quad.frustumCulled = false;
    this.scene.add(quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.size = new THREE.Vector2();
    this.hidden = [];
  }

  /** Tiefe in eine Textur in Größe des Bildpuffers (neu bei Größenwechsel). */
  target(gl) {
    gl.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x);
    const h = Math.max(1, this.size.y);
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.rt?.dispose();
      const depthTexture = new THREE.DepthTexture(w, h);
      depthTexture.type = THREE.UnsignedIntType;
      this.rt = new THREE.WebGLRenderTarget(w, h, { depthTexture, depthBuffer: true, generateMipmaps: false });
    }
    return this.rt;
  }

  /** Durchsichtiges und Billboards für den Tiefen-Durchlauf ausblenden (danach show). */
  hide(scene, skip) {
    scene.traverse((o) => {
      if (!o.visible || !o.isMesh) return;
      const m = o.material;
      if (o === skip || (m && (m.transparent || m.depthWrite === false))) {
        o.visible = false;
        this.hidden.push(o);
      }
    });
  }

  show() {
    for (const o of this.hidden) o.visible = true;
    this.hidden.length = 0;
  }

  /** Linien über das fertige Bild der Objekte legen (gl.autoClear ist aus). skip: Mesh, das nicht in die Tiefe soll (Billboards). */
  draw(gl, groundScene, objScene, cam3, skip, lines = true) {
    const rt = this.target(gl);
    const prevTarget = gl.getRenderTarget();
    const prevGround = groundScene.overrideMaterial;
    const prevObj = objScene.overrideMaterial;
    try {
      gl.setRenderTarget(rt);
      gl.clear(true, true, false);
      groundScene.overrideMaterial = this.depthMat;
      objScene.overrideMaterial = this.depthMat;
      this.hide(groundScene, null);
      this.hide(objScene, skip);
      cam3.layers.set(0);
      gl.render(groundScene, cam3);
      gl.render(objScene, cam3);
    } finally {
      this.show();
      groundScene.overrideMaterial = prevGround;
      objScene.overrideMaterial = prevObj;
      gl.setRenderTarget(prevTarget);
    }
    if (!lines) return; // nur das Tiefenbild (Dunst, Kontaktschatten in post3d.js), ohne Linien
    const u = this.mat.uniforms;
    const px = Math.max(1, Math.round(gl.getPixelRatio() * OUTLINE.widthPerDpr));
    u.uDepth.value = rt.depthTexture;
    u.uStep.value.set(px / rt.width, px / rt.height);
    u.uNear.value = cam3.near;
    u.uFar.value = cam3.far;
    u.uPersp.value = cam3.isPerspectiveCamera ? 1 : 0;
    gl.render(this.scene, this.cam);
  }

  dispose() {
    this.rt?.dispose();
    this.rt = null;
    this.depthMat.dispose();
    this.mat.dispose();
  }
}
