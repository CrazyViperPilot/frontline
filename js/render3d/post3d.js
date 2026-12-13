// Nachbearbeitung des 3D-Bildes (Paket „Grafik Atmosphäre“): Alle Durchläufe zeichnen in ein Zwischenbild mit Tiefe; ein letzter
// Durchlauf bringt es auf die Leinwand und legt dabei Kontaktschatten (Tiefen-AO aus Nachbarpunkten), Luftdunst nach Entfernung
// und eine Farbabstimmung (Kontrastkurve, Sättigung, warme Lichter, kühle Schatten) darüber. Werte: BALANCE.post3d.
// HDR-Bildkette (Paket „Grafik HDR – Grundlage“, docs/architektur/render3d.md): Zwischenbild mit HalfFloat, wenn das Gerät es kann;
// Zusammensetzen: Kontaktschatten → Dunst → + Bloom (bloom3d.js) → Tonkurve (toneMap) → Farbabstimmung → Ausgabe, bei Stufe aa über
// ein 8-Bit-Zwischenbild und Aa3D.draw (aa3d.js) auf die Leinwand. Tilt-Shift (Paket „Tilt-Shift“): bei Stufe dof und mit Tiefenbild
// Dof3D.draw (dof3d.js) zwischen Farbabstimmung und Kantenglättung. Höhennebel (Paket „Bodennebel und Lichtschächte“, fog3dpost.js): bei
// Stufe fog und mit Tiefenbild zusammen mit dem Dunst gemischt, vor Bloom und Tonkurve; bei Stufe shafts und Schattenkarte dunkelt Shafts3D
// (Lichtschächte, halbe Auflösung, vorher gezeichnet) den Nebel im Schatten von Bäumen und Häusern ab.
import * as THREE from '../vendor/three/three.module.min.js';
import { BALANCE } from '../data/balance.js';
import { Bloom3D } from './bloom3d.js';
import { Aa3D } from './aa3d.js';
import { Dof3D, dofStrength } from './dof3d.js';
import { TILT0 } from '../render/camera.js';
import { FOG_GLSL, SHAFT_UP_GLSL, Shafts3D, fogUniforms, setFogUniforms } from './fog3dpost.js';

/**
 * Tonkurve der HDR-Bildkette (BALANCE.post3d.hdr) auf eine Farbe [r, g, b] (0 … beliebig): Bis zum hellsten Kanal m = knee unverändert,
 * darüber f(m) = knee + s · (1 − e^(−(m − knee) / s)) mit s = 1 − knee (am knee stetig differenzierbar, monoton, Grenzwert 1); alle Kanäle
 * mit f(m) / m skaliert (Farbton bleibt), dann um whiten · t² Richtung Grau der Helligkeit f(m) (t = Anteil der Schulter, 0 … 1).
 * Gleiche Rechnung wie toneMapGlsl im Shader.
 */
export function toneMap(rgb, cfg) {
  const c = rgb.map((v) => Math.max(0, v));
  const m = Math.max(c[0], c[1], c[2]);
  if (m <= cfg.knee) return c;
  const s = 1 - cfg.knee;
  const t = 1 - Math.exp(-(m - cfg.knee) / s);
  const f = cfg.knee + s * t;
  const w = cfg.whiten * t * t;
  return c.map((v) => (v * f) / m + (f - (v * f) / m) * w);
}

const glf = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

/** GLSL-Funktion vec3 toneMap(vec3) mit den Werten aus cfg als Konstanten (gleiche Rechnung wie toneMap). */
export function toneMapGlsl(cfg) {
  return /* glsl */ `
vec3 toneMap(vec3 c) {
  c = max(c, 0.0);
  float m = max(c.r, max(c.g, c.b));
  if (m <= ${glf(cfg.knee)}) return c;
  float s = ${glf(1 - cfg.knee)};
  float t = 1.0 - exp(-(m - ${glf(cfg.knee)}) / s);
  float f = ${glf(cfg.knee)} + s * t;
  c *= f / m;
  return mix(c, vec3(f), ${glf(cfg.whiten)} * t * t);
}
`;
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const frag = (hdr) => /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tBloom;
uniform float uBloom;     // Gewicht des Bloom (0: tBloom wird nicht gelesen)
uniform float uHdr;       // 1: Tonkurve (HDR-Bildkette), 0: wie früher abschneiden
uniform vec2 uTexel;      // 1 / Bildgröße in Gerätepixeln
uniform float uNear, uFar, uPersp;
uniform float uSpan;      // sichtbare Bildhöhe am Fokus (Welt-px)
uniform float uAo, uAoRadius, uAoRange;
uniform vec3 uHazeColor;
uniform float uHaze, uHazeStart, uHazeEnd;
uniform float uContrast, uSat, uWarm;
uniform float uFog, uFogMax;  // Höhennebel: Dichte der Lichtstimmung (0: aus) und größte Deckkraft
uniform vec3 uFogColor;
uniform float uShaft;     // Lichtschächte: Abdunklung des Nebels im Schatten (0: tShaft wird nicht gelesen)
varying vec2 vUv;
${toneMapGlsl(hdr)}
${FOG_GLSL}
float linDepth(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  if (uPersp > 0.5) return uNear * uFar / (uFar - d * (uFar - uNear));
  return uNear + d * (uFar - uNear);
}
${SHAFT_UP_GLSL}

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
  float aH = 0.0;
  if (uHaze > 0.0) {
    float zc = linDepth(vec2(0.5)); // Tiefe der Bildmitte als Bezug
    float t = sky ? 1.0 : (z - zc) / uSpan;
    aH = uHaze * smoothstep(uHazeStart, uHazeEnd, t);
  }
  // Höhennebel: Integral des Höhenprofils entlang des Blickstrahls von der Bildebene bis zum Punkt bzw. Wasserspiegel (fog3dpost.js)
  float aF = 0.0;
  if (uFog > 0.0) {
    vec3 p0 = worldAt(vUv, 0.0);
    vec3 p1;
    if (fogEnd(vUv, raw, p0, p1)) aF = uFogMax * (1.0 - exp(-uFog * fogDepth(fogHeight(p0), fogHeight(p1), distance(p0, p1))));
  }
  vec3 fogColor = uFogColor;
  if (uShaft > 0.0 && aF > 0.0) fogColor *= 1.0 - uShaft * (1.0 - shaftVis(z));
  // eine Mischung für beide: Deckkraft 1 − (1 − Dunst)(1 − Nebel), Farbe nach Anteilen (ohne Nebel genau wie früher)
  if (aF > 0.0) {
    float a = 1.0 - (1.0 - aH) * (1.0 - aF);
    c = mix(c, (aH * uHazeColor + aF * fogColor) / (aH + aF), a);
  } else if (aH > 0.0) c = mix(c, uHazeColor, aH);
  // HDR: Bloom dazu, dann Tonkurve auf 0 … 1 (ohne HDR liegt das Bild schon in 0 … 1)
  if (uBloom > 0.0) c += texture2D(tBloom, vUv).rgb * uBloom;
  if (uHdr > 0.5) c = toneMap(c);
  // Farbabstimmung: Sättigung, sanfte S-Kurve, Lichter wärmer und Schatten kühler
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  float ls = mix(l, l * l * (3.0 - 2.0 * l), uContrast); // Kurve nur auf die Helligkeit: Farbton bleibt
  c *= ls / max(l, 1e-4);
  c += uWarm * vec3(1.0, 0.35, -0.6) * (l - 0.45);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

/** Kann das Gerät in ein HalfFloat-Zwischenbild zeichnen (WebGL2 mit EXT_color_buffer_float)? */
export function floatTargetOk(gl) {
  return !!gl.capabilities?.isWebGL2 && !!gl.extensions?.has?.('EXT_color_buffer_float');
}

/** Zwischenbild mit Tiefe und letzter Durchlauf auf die Leinwand. */
export class Post3D {
  constructor() {
    this.rt = null; // Zwischenbild aller Durchläufe (HalfFloat oder 8 Bit)
    this.ldr = null; // 8-Bit-Zwischenbild für Tilt-Shift und Kantenglättung (nur bei Stufe aa oder dof)
    this.ldr2 = null; // zweites 8-Bit-Zwischenbild: Ausgabe von Tilt-Shift, Eingang der Kantenglättung (nur bei beiden)
    this.float = false; // Zwischenbild ist HalfFloat (Werte über 1 bleiben erhalten)
    this.floatOk = null; // Gerät kann es (einmal geprüft)
    this.bloom = new Bloom3D();
    this.aa = new Aa3D();
    this.dof = new Dof3D();
    this.shafts = new Shafts3D();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: frag(BALANCE.post3d.hdr),
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() },
        tBloom: { value: null }, uBloom: { value: 0 }, uHdr: { value: 0 },
        uNear: { value: 1 }, uFar: { value: 2 }, uPersp: { value: 0 }, uSpan: { value: 1 },
        uAo: { value: 0 }, uAoRadius: { value: 6 }, uAoRange: { value: 40 },
        uHazeColor: { value: new THREE.Color() }, uHaze: { value: 0 }, uHazeStart: { value: 0 }, uHazeEnd: { value: 1 },
        uContrast: { value: 0 }, uSat: { value: 1 }, uWarm: { value: 0 },
        uFog: { value: 0 }, uFogMax: { value: 0 }, uFogColor: { value: new THREE.Color() }, ...fogUniforms(),
        tShaft: { value: null }, uShaft: { value: 0 }, uShaftSize: { value: new THREE.Vector2(1, 1) }, uShaftSigma: { value: 1 },
      },
    });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    // Klemme: Vollbild-Viereck mit Blendgleichung MIN gegen Weiß schneidet das Zwischenbild bei 1 ab (wie ein 8-Bit-Bild)
    this.clampMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.MinEquation,
      blendEquationAlpha: THREE.MinEquation,
    });
    this.clampScene = new THREE.Scene();
    this.clampScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.clampMat));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._size = new THREE.Vector2();
  }

  /**
   * Vor dem Bild: Zwischenbild in Leinwandgröße als Ziel setzen. hdr: Stufe will HDR; HalfFloat nur dann und wenn das Gerät es kann,
   * sonst 8 Bit wie früher. Ergebnis: Zwischenbild ist HalfFloat (this.float).
   */
  begin(gl, hdr = false) {
    gl.getDrawingBufferSize(this._size);
    const w = Math.max(1, this._size.x | 0);
    const h = Math.max(1, this._size.y | 0);
    if (hdr && this.floatOk === null) this.floatOk = floatTargetOk(gl);
    const float = hdr && this.floatOk;
    if (this.rt && this.float !== float) {
      this.rt.dispose();
      this.rt = null;
    }
    this.float = float;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(w, h, {
        depthBuffer: true,
        stencilBuffer: false,
        type: float ? THREE.HalfFloatType : THREE.UnsignedByteType,
      });
    } else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    gl.setRenderTarget(this.rt);
    return float;
  }

  /**
   * HDR-Zwischenbild bei 1 abschneiden (nur bei this.float nötig): nach „Objekte“, vor „Effekte“ (renderer3d.js fx3dPass), damit Gelände
   * und Objekte wie im 8-Bit-Bild aussehen (sonst hellte die Lichtstimmung Werte über 1 nachts auf). Werte über 1 danach nur von
   * leuchtenden Effekten (fx3d.js) und Lichtern (lights3d.js).
   */
  clamp(gl) {
    if (!this.float) return;
    const ac = gl.autoClear;
    gl.autoClear = false;
    gl.render(this.clampScene, this.cam);
    gl.autoClear = ac;
  }

  /**
   * Nach dem Bild: Zwischenbild bearbeitet auf die Leinwand. cam3 three-Kamera, camera Spielkamera, mood Lichtstimmung, ao an/aus.
   * depth: Tiefe von Gelände und Objekten (Tiefenbild der Umrisslinien, outline3d.js); ohne sie nur die Farbabstimmung.
   * fx: { hdr, bloom, aa, dof } der Detailstufe (hdr = renderer.hdr: Tonkurve; bloom nur mit hdr; aa: über 8-Bit-Zwischenbild und Aa3D;
   * dof: Tilt-Shift über 8-Bit-Zwischenbild und Dof3D, nur mit Tiefenbild und wenn der Zoom noch Stärke übrig lässt; fog: Höhennebel, nur mit
   * Tiefenbild; shafts: Lichtschächte, nur mit fog, Nebel in dieser Lichtstimmung und sun = Sun3D mit Schattenkarte).
   * Zielfolge: [Bloom] → [Lichtschächte] → Zusammensetzen (Leinwand oder ldr) → [Tilt-Shift] → [Kantenglättung].
   */
  end(gl, cam3, camera, mood, ao, depth, fx = {}) {
    const P = BALANCE.post3d;
    const u = this.mat.uniforms;
    const w = this.rt.width;
    const h = this.rt.height;
    const hdr = !!fx.hdr && this.float;
    const bloom = hdr && fx.bloom ? this.bloom.render(gl, this.rt.texture, w, h, P.bloom) : null;
    u.tBloom.value = bloom;
    u.uBloom.value = bloom ? P.bloom.k : 0;
    u.uHdr.value = hdr ? 1 : 0;
    u.tColor.value = this.rt.texture;
    u.tDepth.value = depth;
    u.uTexel.value.set(1 / w, 1 / h);
    u.uNear.value = cam3.near;
    u.uFar.value = cam3.far;
    u.uPersp.value = cam3.isPerspectiveCamera ? 1 : 0;
    u.uSpan.value = camera.viewH / Math.max(1e-6, camera.zoom);
    const dpr = h / Math.max(1, camera.viewH);
    u.uAo.value = ao && depth ? P.ao.k : 0;
    u.uAoRadius.value = P.ao.radius * dpr;
    u.uAoRange.value = P.ao.range;
    const m = P.mood[mood] ?? P.mood.day;
    u.uHazeColor.value.setRGB(m.haze[0] / 255, m.haze[1] / 255, m.haze[2] / 255);
    u.uHaze.value = depth ? m.hazeK : 0;
    u.uHazeStart.value = P.haze.start;
    u.uHazeEnd.value = P.haze.end;
    u.uContrast.value = m.contrast ?? P.grade.contrast;
    u.uSat.value = m.sat;
    u.uWarm.value = m.warm;
    const F = P.fog;
    const fm = F.mood[mood] ?? F.mood.day;
    u.uFog.value = fx.fog && depth ? fm.k : 0;
    u.uFogMax.value = fm.max;
    u.uFogColor.value.setRGB(fm.color[0] / 255, fm.color[1] / 255, fm.color[2] / 255);
    if (u.uFog.value > 0) setFogUniforms(u, F, cam3);
    const S = F.shafts;
    const shaft = fx.shafts && u.uFog.value > 0 && S.k > 0 && fx.sun?.on ? this.shafts.render(gl, depth, w, h, cam3, fx.sun.light, F, S, BALANCE.shadows3d.bias) : null;
    u.tShaft.value = shaft;
    u.uShaft.value = shaft ? S.k : 0;
    if (shaft) u.uShaftSize.value.set(this.shafts.rt.width, this.shafts.rt.height);
    u.uShaftSigma.value = S.sigma;
    const strength = fx.dof && depth ? dofStrength(camera.zoom, P.dof) : 0;
    const dof = strength > 0.01 && P.dof.radius > 0;
    const mid = !!fx.aa || dof; // fertiges Bild zuerst in ein 8-Bit-Zwischenbild
    this.sizeTarget('ldr', mid, w, h);
    this.sizeTarget('ldr2', dof && !!fx.aa, w, h);
    gl.setRenderTarget(mid ? this.ldr : null);
    const ac = gl.autoClear;
    gl.autoClear = false;
    gl.render(this.scene, this.cam);
    gl.autoClear = ac;
    if (dof) {
      const view = {
        near: cam3.near, far: cam3.far, persp: !!cam3.isPerspectiveCamera, span: camera.viewH / Math.max(1e-6, camera.zoom),
        tilt: camera.tiltNow?.() ?? TILT0, strength, dpr,
      };
      this.dof.draw(gl, this.ldr.texture, depth, w, h, view, P.dof, fx.aa ? this.ldr2 : null); // ohne aa direkt auf die Leinwand
    }
    if (fx.aa) {
      gl.setRenderTarget(null);
      this.aa.draw(gl, (dof ? this.ldr2 : this.ldr).texture, w, h, P.aa);
    }
  }

  /** 8-Bit-Zwischenbild this[name] in Größe w × h anlegen bzw. anpassen; nicht gebraucht: bleibt, wie es ist (wird bei Bedarf wieder genutzt). */
  sizeTarget(name, needed, w, h) {
    if (!needed) return;
    if (!this[name]) this[name] = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false });
    else if (this[name].width !== w || this[name].height !== h) this[name].setSize(w, h);
  }

  dispose() {
    this.rt?.dispose();
    this.ldr?.dispose();
    this.ldr2?.dispose();
    this.bloom.dispose();
    this.aa.dispose();
    this.dof.dispose();
    this.shafts.dispose();
    this.mat.dispose();
    this.clampMat.dispose();
  }
}
