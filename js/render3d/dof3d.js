// Tilt-Shift für die Bildkette (Paket „Tilt-Shift“; docs/architektur/render3d.md, Abschnitt „HDR-Bildkette“): Unschärfe zum oberen und
// unteren Bildrand hin (Miniatur-Look einer Luftaufnahme), die Bildmitte bleibt scharf. Post3D.end setzt das Bild zuerst in ein
// 8-Bit-Zwischenbild zusammen (nach Tonkurve und Farbabstimmung), Dof3D.draw macht es unscharf, danach glättet Aa3D die Kanten.
// Der Unschärfekreis kommt aus der Tiefe (Tiefenbild wie Dunst und Kontaktschatten): Abstand zur Tiefe der Bildmitte, umgerechnet in
// Bildhöhen auf dem Boden (mal tan der Neigung, durch die sichtbare Bildhöhe), dazu ein Band um die Mitte ohne Unschärfe. Gefaltet wird in
// halber Auflösung (Spirale aus goldenen Winkeln, fest, daher ohne Flimmern), gemischt nach Unschärfekreis. Die Stärke fällt mit dem Zoom.
// Werte: BALANCE.post3d.dof. Ohne Tiefenbild tut Post3D nichts (dann wird Dof3D gar nicht gerufen).
import * as THREE from '../vendor/three/three.module.min.js';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** Höchstzahl der Proben je Pixel in der Faltung (cfg.taps wird darauf begrenzt). */
export const MAX_TAPS = 32;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Stärke 0 … 1 nach Zoom (BALANCE.post3d.dof): bis zoomFar voll, ab zoomNear nur noch cfg.min (nah gezoomt fast aus), dazwischen weich.
 * Gleiche Rechnung wie im Shader (Uniform uStrength).
 */
export function dofStrength(zoom, cfg) {
  return 1 + (cfg.min - 1) * smooth(cfg.zoomFar, cfg.zoomNear, zoom);
}

/**
 * Unschärfekreis 0 … 1 (1 = cfg.radius) aus dem Tiefenabstand s zur Bildmitte in Bildhöhen auf dem Boden (vorzeichenbehaftet:
 * hinter der Mitte positiv): bis cfg.band nichts, dann weich bis cfg.band + cfg.reach. Gleiche Rechnung wie coc() im Shader.
 */
export function dofCoc(s, cfg) {
  return smooth(cfg.band, cfg.band + cfg.reach, Math.abs(s));
}

/**
 * Tiefenabstand in Bildhöhen: (z − zMitte) · tan(Neigung) / sichtbare Bildhöhe. Ein Bodenpunkt, der um dy hinter der Mitte liegt, hat die
 * Tiefe dy · cos(Neigung) und liegt dy · sin(Neigung) über ihr im Bild; so ist s ungefähr die Lage im Bild (0 Mitte, ±0,5 Rand),
 * unabhängig von Neigung und Zoom.
 */
export function dofDistance(dz, tilt, span) {
  return (dz * Math.tan(tilt)) / Math.max(1e-6, span);
}

// Gemeinsamer Teil beider Durchläufe: Tiefe in Welteinheiten und Unschärfekreis des Pixels
const COMMON = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform sampler2D tDepth;
uniform vec2 uTexel;       // 1 / Größe des Bildes in Gerätepixeln
uniform float uNear, uFar, uPersp;
uniform float uSpan;       // sichtbare Bildhöhe am Fokus (Welt-px)
uniform float uTan;        // tan(Neigung)
uniform float uBand, uReach;
uniform float uRadius;     // größter Unschärfekreis in Gerätepixeln (schon mit Zoom-Stärke multipliziert)
varying vec2 vUv;
float linDepth(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  if (uPersp > 0.5) return uNear * uFar / (uFar - d * (uFar - uNear));
  return uNear + d * (uFar - uNear);
}
// Unschärfekreis 0 … 1 (wie dofCoc in dof3d.js); Himmel zählt als unendlich weit
float coc(vec2 uv, float zc) {
  float raw = texture2D(tDepth, uv).x;
  float s = raw >= 0.99999 ? 1.0 : (linDepth(uv) - zc) * uTan / uSpan;
  return smoothstep(uBand, uBand + uReach, abs(s));
}
`;

// Durchlauf 1 (halbe Auflösung): Scheibe aus uTaps Proben mit Halbmesser coc · uRadius um den Pixel, gleich gewichtet
const FRAG_BLUR = /* glsl */ `
${COMMON}
uniform float uTaps;
void main() {
  float zc = linDepth(vec2(0.5));
  float r = coc(vUv, zc) * uRadius;
  vec3 c0 = texture2D(tSrc, vUv).rgb;
  if (r < 0.25) { gl_FragColor = vec4(c0, 1.0); return; }
  vec3 sum = c0;
  float n = 1.0;
  for (int i = 0; i < ${MAX_TAPS}; i++) {
    if (float(i) >= uTaps) break;
    float t = (float(i) + 0.5) / uTaps;
    float a = float(i) * 2.39996323; // goldener Winkel: gleichmäßige Scheibe, fest (ohne Drehung je Pixel, flimmert nicht)
    vec2 o = vec2(cos(a), sin(a)) * sqrt(t) * r * uTexel;
    sum += texture2D(tSrc, vUv + o).rgb;
    n += 1.0;
  }
  gl_FragColor = vec4(sum / n, 1.0);
}
`;

// Durchlauf 2 (volle Auflösung): scharfes Bild und Faltung mischen; ab uBlend Gerätepixeln Halbmesser ganz die Faltung
const FRAG_MIX = /* glsl */ `
${COMMON}
uniform sampler2D tBlur;
uniform float uBlend;
void main() {
  float zc = linDepth(vec2(0.5));
  float r = coc(vUv, zc) * uRadius;
  vec3 c = texture2D(tSrc, vUv).rgb;
  if (r > 0.0) c = mix(c, texture2D(tBlur, vUv).rgb, smoothstep(0.0, uBlend, r));
  gl_FragColor = vec4(c, 1.0);
}
`;

/** Tilt-Shift des fertigen 8-Bit-Bildes: Faltung in halber Auflösung, nach Unschärfekreis gemischt. */
export class Dof3D {
  constructor() {
    this.rt = null; // Faltung in halber Auflösung (8 Bit)
    const uniforms = () => ({
      tSrc: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2(1, 1) },
      uNear: { value: 1 }, uFar: { value: 2 }, uPersp: { value: 0 }, uSpan: { value: 1 }, uTan: { value: 1 },
      uBand: { value: 0.2 }, uReach: { value: 0.3 }, uRadius: { value: 0 },
    });
    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG_BLUR,
      depthTest: false,
      depthWrite: false,
      uniforms: { ...uniforms(), uTaps: { value: 16 } },
    });
    this.mixMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG_MIX,
      depthTest: false,
      depthWrite: false,
      uniforms: { ...uniforms(), tBlur: { value: null }, uBlend: { value: 1.5 } },
    });
    this.blurScene = new THREE.Scene();
    this.blurScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blurMat));
    this.mixScene = new THREE.Scene();
    this.mixScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mixMat));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /**
   * gl: THREE.WebGLRenderer; src: fertiges 8-Bit-Bild (lineare Filterung); depth: Tiefenbild (Umrisslinien, outline3d.js); w, h: Größe in
   * Gerätepixeln; view: { near, far, persp (bool), span (sichtbare Bildhöhe, Welt-px), tilt (rad), strength (0 … 1, dofStrength), dpr };
   * cfg: BALANCE.post3d.dof ({ band, reach, radius, taps, scale }); dst: Ziel (WebGLRenderTarget oder null = Leinwand).
   * Zeichnet das Bild mit Tilt-Shift nach dst, ohne src zu ändern. Setzt das Ziel selbst (Faltung in this.rt, dann dst).
   */
  draw(gl, src, depth, w, h, view, cfg, dst) {
    const hw = Math.max(1, Math.round(w * cfg.scale));
    const hh = Math.max(1, Math.round(h * cfg.scale));
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(hw, hh, { depthBuffer: false, stencilBuffer: false });
    else if (this.rt.width !== hw || this.rt.height !== hh) this.rt.setSize(hw, hh);
    const radius = cfg.radius * view.dpr * view.strength;
    for (const m of [this.blurMat, this.mixMat]) {
      const u = m.uniforms;
      u.tSrc.value = src;
      u.tDepth.value = depth;
      u.uTexel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
      u.uNear.value = view.near;
      u.uFar.value = view.far;
      u.uPersp.value = view.persp ? 1 : 0;
      u.uSpan.value = view.span;
      u.uTan.value = Math.tan(view.tilt);
      u.uBand.value = cfg.band;
      u.uReach.value = cfg.reach;
      u.uRadius.value = radius;
    }
    this.blurMat.uniforms.uTaps.value = Math.min(MAX_TAPS, Math.max(1, cfg.taps | 0));
    this.mixMat.uniforms.tBlur.value = this.rt.texture;
    this.mixMat.uniforms.uBlend.value = Math.max(0.5, cfg.blend * view.dpr);
    const ac = gl.autoClear;
    gl.autoClear = false;
    gl.setRenderTarget(this.rt);
    gl.render(this.blurScene, this.cam);
    gl.setRenderTarget(dst);
    gl.render(this.mixScene, this.cam);
    gl.autoClear = ac;
  }

  dispose() {
    this.rt?.dispose();
    this.blurMat.dispose();
    this.mixMat.dispose();
    this.blurScene.children[0].geometry.dispose();
    this.mixScene.children[0].geometry.dispose();
  }
}
