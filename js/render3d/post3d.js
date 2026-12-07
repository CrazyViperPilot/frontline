// Nachbearbeitung des 3D-Bildes (Paket „Grafik Atmosphäre“): Alle Durchläufe zeichnen in ein Zwischenbild mit Tiefe; ein letzter
// Durchlauf bringt es auf die Leinwand und legt dabei Kontaktschatten (Tiefen-AO aus Nachbarpunkten), Luftdunst nach Entfernung
// und eine Farbabstimmung (Kontrastkurve, Sättigung, warme Lichter, kühle Schatten) darüber. Werte: BALANCE.post3d.
// Paket „Grafik: Licht und Himmel“: Wo kein Gelände ist (jenseits des Kartenrands), steht ein Himmelsverlauf (heller Horizont unten,
// kräftiger oben) statt Schwarz, und ferner Dunst läuft in die Horizontfarbe; Bloom (Detail „Hoch“): helle Stellen (Feuer, Mündungsblitze,
// Fenster nachts) leuchten über ein verkleinertes, weichgezeichnetes Lichterbild in die Umgebung.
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
uniform float uClearA;    // 1 = Zwischenbild mit Deckkraft 0 gelöscht (renderer3d.js)
uniform float uSky;       // 1 = Himmelsverlauf jenseits des Geländes
uniform vec3 uSkyTop, uSkyLow;
uniform sampler2D tBloom;
uniform float uBloom;     // Stärke des Bloom, 0 = aus
uniform vec3 uBloomTint;
varying vec2 vUv;

float linDepth(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  if (uPersp > 0.5) return uNear * uFar / (uFar - d * (uFar - uNear));
  return uNear + d * (uFar - uNear);
}

void main() {
  vec4 c4 = texture2D(tColor, vUv);
  vec3 c = c4.rgb;
  float raw = texture2D(tDepth, vUv).x;
  float z = linDepth(vUv);
  // ohne Tiefe und nie bemalt (Deckkraft des Zwischenbilds 0, uClearA): jenseits des Geländes; Wasser hat keine Tiefe, aber Deckkraft
  bool sky = raw >= 0.99999 && (uClearA > 0.5 ? c4.a < 0.02 : true);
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
    vec3 hc = uSky > 0.5 ? mix(uHazeColor, uSkyLow, 0.5) : uHazeColor; // ferner Dunst läuft in den Horizont
    c = mix(c, hc, uHaze * smoothstep(uHazeStart, uHazeEnd, t));
  }
  // Himmel: oben kräftiger, zum Horizont (unten im Bild, wo er an den Kartenrand stößt) heller; leichtes Rauschen gegen Stufen
  if (sky && uSky > 0.5) {
    float h = smoothstep(0.0, 1.0, vUv.y);
    c = mix(uSkyLow, uSkyTop, h * h);
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  }
  // Bloom: weichgezeichnete Lichter dazu (sanft addiert, damit Weiß nicht ausfrisst)
  if (uBloom > 0.0) {
    vec3 b = texture2D(tBloom, vUv).rgb * uBloom * uBloomTint;
    c = 1.0 - (1.0 - c) * (1.0 - b);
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

// Bloom 1: helle Stellen aus dem Zwischenbild verkleinert herausziehen (4 Proben, weiche Schwelle über der Helligkeit)
const FRAG_BRIGHT = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform vec2 uTexel;     // 1 / Größe des Zwischenbilds
uniform float uThresh, uKnee;
varying vec2 vUv;
vec3 pick(vec2 o) {
  vec3 c = texture2D(tColor, vUv + o * uTexel).rgb;
  float l = max(c.r, max(c.g, c.b));
  return c * smoothstep(uThresh, uThresh + uKnee, l);
}
void main() {
  vec3 c = pick(vec2(-1.0, -1.0)) + pick(vec2(1.0, -1.0)) + pick(vec2(-1.0, 1.0)) + pick(vec2(1.0, 1.0));
  gl_FragColor = vec4(c * 0.25, 1.0);
}
`;

// Bloom 2: getrennte Weichzeichnung (9 Proben, Gauß), erst waagrecht, dann senkrecht
const FRAG_BLUR = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform vec2 uDir;       // Schritt in UV (Texel · Richtung · Weite)
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv).rgb * 0.2270;
  c += (texture2D(tColor, vUv + uDir * 1.3846).rgb + texture2D(tColor, vUv - uDir * 1.3846).rgb) * 0.3162;
  c += (texture2D(tColor, vUv + uDir * 3.2308).rgb + texture2D(tColor, vUv - uDir * 3.2308).rgb) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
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
        uClearA: { value: 0 }, uSky: { value: 0 }, uSkyTop: { value: new THREE.Color() }, uSkyLow: { value: new THREE.Color() },
        tBloom: { value: null }, uBloom: { value: 0 }, uBloomTint: { value: new THREE.Color(1, 1, 1) },
      },
    });
    this.sky = false; // Himmelsverlauf (Renderer nach Detailstufe)
    this.bloom = 0; // Bloom-Anteil (Renderer nach Detailstufe), 0 = aus
    this.bloomA = this.bloomB = null;
    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG_BRIGHT, depthTest: false, depthWrite: false,
      uniforms: { tColor: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 0.8 }, uKnee: { value: 0.2 } },
    });
    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG_BLUR, depthTest: false, depthWrite: false,
      uniforms: { tColor: { value: null }, uDir: { value: new THREE.Vector2() } },
    });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = this.scene.children[0];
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
    const S = P.sky[mood] ?? P.sky.day;
    u.uClearA.value = this.sky ? 1 : 0;
    u.uSky.value = this.sky && depth ? 1 : 0; // Himmel nur mit Tiefenbild (sonst ist „kein Gelände“ unbekannt)
    u.uSkyTop.value.setRGB(S.top[0] / 255, S.top[1] / 255, S.top[2] / 255);
    u.uSkyLow.value.setRGB(S.low[0] / 255, S.low[1] / 255, S.low[2] / 255);
    const ac = gl.autoClear;
    gl.autoClear = false;
    const B = P.bloom;
    const bm = B.mood[mood] ?? B.mood.day;
    u.uBloom.value = this.bloom > 0 ? this.bloom * bm.k : 0;
    if (u.uBloom.value > 0) {
      this.drawBloom(gl, B, bm);
      u.tBloom.value = this.bloomA.texture;
      u.uBloomTint.value.setRGB(B.tint[0], B.tint[1], B.tint[2]);
    }
    gl.setRenderTarget(null);
    this.quad.material = this.mat;
    gl.render(this.scene, this.cam);
    gl.autoClear = ac;
  }

  /** Bloom: Lichter auf 1/div herausziehen, waagrecht und senkrecht weichzeichnen (Ergebnis in bloomA). */
  drawBloom(gl, B, bm) {
    const w = Math.max(1, Math.round(this.rt.width / B.div));
    const h = Math.max(1, Math.round(this.rt.height / B.div));
    const opt = { depthBuffer: false, stencilBuffer: false, type: THREE.HalfFloatType };
    if (!this.bloomA) {
      this.bloomA = new THREE.WebGLRenderTarget(w, h, opt);
      this.bloomB = new THREE.WebGLRenderTarget(w, h, opt);
    } else if (this.bloomA.width !== w || this.bloomA.height !== h) {
      this.bloomA.setSize(w, h);
      this.bloomB.setSize(w, h);
    }
    const bu = this.brightMat.uniforms;
    bu.tColor.value = this.rt.texture;
    bu.uTexel.value.set(1 / this.rt.width, 1 / this.rt.height);
    bu.uThresh.value = bm.thresh;
    bu.uKnee.value = B.knee;
    this.quad.material = this.brightMat;
    gl.setRenderTarget(this.bloomA);
    gl.render(this.scene, this.cam);
    const lu = this.blurMat.uniforms;
    this.quad.material = this.blurMat;
    for (let i = 0; i < B.passes; i++) {
      const r = B.spread * (i + 1);
      lu.tColor.value = this.bloomA.texture;
      lu.uDir.value.set(r / w, 0);
      gl.setRenderTarget(this.bloomB);
      gl.render(this.scene, this.cam);
      lu.tColor.value = this.bloomB.texture;
      lu.uDir.value.set(0, r / h);
      gl.setRenderTarget(this.bloomA);
      gl.render(this.scene, this.cam);
    }
  }

  dispose() {
    this.rt?.dispose();
    this.bloomA?.dispose();
    this.bloomB?.dispose();
    this.mat.dispose();
    this.brightMat.dispose();
    this.blurMat.dispose();
  }
}
