// Nachbearbeitung des 3D-Bildes (Paket „Grafik Atmosphäre“): Alle Durchläufe zeichnen in ein Zwischenbild mit Tiefe; ein letzter
// Durchlauf bringt es auf die Leinwand und legt dabei Kontaktschatten (Tiefen-AO aus Nachbarpunkten), Luftdunst nach Entfernung
// und eine Farbabstimmung (Kontrastkurve, Sättigung, warme Lichter, kühle Schatten) darüber. Werte: BALANCE.post3d.
import * as THREE from '../vendor/three/three.module.min.js';
import { BALANCE } from '../data/balance.js';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uTexel;      // 1 / Bildgröße in Gerätepixeln
uniform float uNear, uFar, uPersp;
uniform float uSpan;      // sichtbare Bildhöhe am Fokus (Welt-px)
uniform float uAo, uAoRadius, uAoRange;
uniform vec3 uHazeColor;
uniform float uHaze, uHazeStart, uHazeEnd;
uniform float uContrast, uSat, uWarm;
varying vec2 vUv;

float linDepth(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  if (uPersp > 0.5) return uNear * uFar / (uFar - d * (uFar - uNear));
  return uNear + d * (uFar - uNear);
}

void main() {
  vec3 c = texture2D(tColor, vUv).rgb;
  float raw = texture2D(tDepth, vUv).x;
  float z = linDepth(vUv);
  bool sky = raw >= 0.99999;
  // Kontaktschatten: Nachbarn, die deutlich näher liegen, verdecken diesen Punkt (Ecken, Fuß von Häusern, Bäumen, Fahrzeugen)
  if (uAo > 0.0 && !sky) {
    float occ = 0.0;
    float r = uAoRadius;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.785398 + 0.39;
      for (int j = 1; j <= 2; j++) {
        vec2 o = vec2(cos(a), sin(a)) * r * float(j) * 0.5 * uTexel;
        float dz = z - linDepth(vUv + o);
        occ += smoothstep(0.5, 4.0, dz) * (1.0 - smoothstep(uAoRange * 0.5, uAoRange, dz));
      }
    }
    c *= 1.0 - uAo * occ / 16.0;
  }
  // Luftdunst: hinter der Bildmitte zunehmend, vor ihr nichts
  if (uHaze > 0.0) {
    float zc = linDepth(vec2(0.5)); // Tiefe der Bildmitte als Bezug
    float t = sky ? 1.0 : (z - zc) / uSpan;
    c = mix(c, uHazeColor, uHaze * smoothstep(uHazeStart, uHazeEnd, t));
  }
  // Farbabstimmung: Sättigung, sanfte S-Kurve, Lichter wärmer und Schatten kühler
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  float ls = mix(l, l * l * (3.0 - 2.0 * l), uContrast); // Kurve nur auf die Helligkeit: Farbton bleibt
  c *= ls / max(l, 1e-4);
  c += uWarm * vec3(1.0, 0.35, -0.6) * (l - 0.45);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

/** Zwischenbild mit Tiefe und letzter Durchlauf auf die Leinwand. */
export class Post3D {
  constructor() {
    this.rt = null;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() },
        uNear: { value: 1 }, uFar: { value: 2 }, uPersp: { value: 0 }, uSpan: { value: 1 },
        uAo: { value: 0 }, uAoRadius: { value: 6 }, uAoRange: { value: 40 },
        uHazeColor: { value: new THREE.Color() }, uHaze: { value: 0 }, uHazeStart: { value: 0 }, uHazeEnd: { value: 1 },
        uContrast: { value: 0 }, uSat: { value: 1 }, uWarm: { value: 0 },
      },
    });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._size = new THREE.Vector2();
  }

  /** Vor dem Bild: Zwischenbild in Leinwandgröße als Ziel setzen. */
  begin(gl) {
    gl.getDrawingBufferSize(this._size);
    const w = Math.max(1, this._size.x | 0);
    const h = Math.max(1, this._size.y | 0);
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: false });
    } else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    gl.setRenderTarget(this.rt);
  }

  /**
   * Nach dem Bild: Zwischenbild bearbeitet auf die Leinwand. cam3 three-Kamera, camera Spielkamera, mood Lichtstimmung, ao an/aus.
   * depth: Tiefe von Gelände und Objekten (Tiefenbild der Umrisslinien, outline3d.js); ohne sie nur die Farbabstimmung.
   */
  end(gl, cam3, camera, mood, ao, depth) {
    const P = BALANCE.post3d;
    const u = this.mat.uniforms;
    u.tColor.value = this.rt.texture;
    u.tDepth.value = depth;
    u.uTexel.value.set(1 / this.rt.width, 1 / this.rt.height);
    u.uNear.value = cam3.near;
    u.uFar.value = cam3.far;
    u.uPersp.value = cam3.isPerspectiveCamera ? 1 : 0;
    u.uSpan.value = camera.viewH / Math.max(1e-6, camera.zoom);
    const dpr = this.rt.height / Math.max(1, camera.viewH);
    u.uAo.value = ao && depth ? P.ao.k : 0;
    u.uAoRadius.value = P.ao.radius * dpr;
    u.uAoRange.value = P.ao.range;
    const m = P.mood[mood] ?? P.mood.day;
    u.uHazeColor.value.setRGB(m.haze[0] / 255, m.haze[1] / 255, m.haze[2] / 255);
    u.uHaze.value = depth ? m.hazeK : 0;
    u.uHazeStart.value = P.haze.start;
    u.uHazeEnd.value = P.haze.end;
    u.uContrast.value = P.grade.contrast;
    u.uSat.value = m.sat;
    u.uWarm.value = m.warm;
    gl.setRenderTarget(null);
    const ac = gl.autoClear;
    gl.autoClear = false;
    gl.render(this.scene, this.cam);
    gl.autoClear = ac;
  }

  dispose() {
        this.rt?.dispose();
    this.mat.dispose();
  }
}
