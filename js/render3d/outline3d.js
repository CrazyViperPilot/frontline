// Umrisslinien (Paket „Objektlicht“): dezente Kontaktsäume an Tiefensprüngen statt schwarzer Comic-Konturen. Einheiten, Gebäude, Bäume
// und Props heben sich so auch klein und im Schatten vom Boden ab; Turm und Wanne, Dach und Wand trennen sich.
// Ablauf je Bild (renderer3d.js, nach dem Durchlauf „Objekte“, vor Nebel und Wetter):
// 1. Gelände (groundScene) und Objekte (objScene, Ebene 0) nur als Tiefe in eine eigene Textur zeichnen (ein billiges Ersatzmaterial;
//    alle Vertex-Shader der Objekte rechnen die Lage wie three, daher stimmt die Tiefe). Durchsichtiges (Rotoren, Glas, Wasser) und
//    die Billboards bleiben weg.
// 2. Dasselbe Tiefenbild liefert Kontaktschatten in flachen Vertiefungen, schmale Silhouetten und die Entfernung für den Luftdunst.
//    Der Dunst übernimmt die Himmelsfarbe des Wassers und wird zusammen mit den Kontaktsäumen vor Wetter und Kriegsnebel gezeichnet.
// Kosten: Gelände und Objekte ein zweites Mal (nur Tiefe) und ein Vollbild-Schritt; abschaltbar je Detailstufe (BALANCE.detail3d.outline).
import * as THREE from '../vendor/three/three.module.min.js';

/** Aussehen der Linien (nur Bild). */
export const OUTLINE = {
  color: [0.19, 0.20, 0.18], // weicher, neutraler Schattenton
  alpha: 0.28, // Deckkraft einer vollen Linie
  lo: 2.0, // Tiefensprung (Welt-Pixel), ab dem eine Linie beginnt
  hi: 9, // … und ab dem sie voll ist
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
uniform float uFocus;
uniform vec3 uSky;
uniform vec2 uRange;
varying vec2 vUv;
float lin(vec2 uv) {
  float d = texture2D(uDepth, uv).r;
  if (uPersp > 0.5) return uNear * uFar / (uFar - d * (uFar - uNear));
  return uNear + d * (uFar - uNear);
}
void main() {
  float c = lin(vUv);
  if (c >= uFar * 0.999) discard; // außerhalb der Karte
  float l = lin(vUv - vec2(uStep.x, 0.0));
  float r = lin(vUv + vec2(uStep.x, 0.0));
  float u = lin(vUv + vec2(0.0, uStep.y));
  float d = lin(vUv - vec2(0.0, uStep.y));
  vec2 bend = vec2(l + r, u + d) - 2.0 * c;
  float edge = smoothstep(uRange.x, uRange.y, max(bend.x, bend.y));
  // Konkave Übergänge abdunkeln. Große Tiefensprünge sind Silhouetten und werfen hier keinen Kontaktschatten.
  float valley = max(-bend.x, -bend.y);
  float contact = smoothstep(1.5, 6.0, valley) * (1.0 - smoothstep(10.0, 28.0, valley));
  float shade = uAlpha * (0.55 * edge + 0.45 * contact);
  float haze = 0.15 * smoothstep(-180.0, 1500.0, c - uFocus);
  float alpha = shade * (1.0 - haze) + haze;
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(uColor * shade * (1.0 - haze) + uSky * haze, alpha);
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
        uFocus: { value: 0 },
        uSky: { value: new THREE.Vector3() },
        uRange: { value: new THREE.Vector2(OUTLINE.lo, OUTLINE.hi) },
      },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      premultipliedAlpha: true,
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
  draw(gl, groundScene, objScene, cam3, skip, sky) {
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
    const u = this.mat.uniforms;
    const px = Math.max(1, Math.round(gl.getPixelRatio() * OUTLINE.widthPerDpr));
    u.uDepth.value = rt.depthTexture;
    u.uStep.value.set(px / rt.width, px / rt.height);
    u.uNear.value = cam3.near;
    u.uFar.value = cam3.far;
    // Entfernung zum Schnittpunkt der Blickachse mit der Kartenebene (auch bei Parallelprojektion).
    u.uFocus.value = cam3.position.y / cam3.matrixWorld.elements[9];
    u.uSky.value.copy(sky);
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
