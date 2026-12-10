// Kantenglättung für die HDR-Bildkette (Paket „Grafik HDR – Kantenglättung“; Vorgabe docs/architektur/render3d.md, Abschnitt „HDR-Bildkette“).
// Letzter Schritt: Post3D.end setzt das Bild in ein 8-Bit-Zwischenbild zusammen (fertige Farben 0 … 1, nach Tonkurve und Farbabstimmung),
// Aa3D.draw glättet es mit FXAA 3.11 (Qualitätsvariante, Suchschritte wie Stufe 39) und schreibt es ins aktuelle Ziel (die Leinwand).
// Die Helligkeit kommt im Shader aus RGB (kein Alphakanal mit Helligkeit nötig). Werte: BALANCE.post3d.aa.
import * as THREE from '../vendor/three/three.module.min.js';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** Schrittweiten der Kantensuche (wie FXAA-Qualitätsstufe 39): bis zu 12 Proben je Richtung, nach außen größer. */
export const SEARCH_STEPS = [1, 1, 1, 1, 1, 1.5, 2, 2, 2, 2, 4, 8];

// Schrittweite als Ausdruck (Felder mit Schleifenindex sind in GLSL ES 1.0 nicht überall erlaubt)
function stepGlsl() {
  return SEARCH_STEPS.map((s, i) => `i == ${i} ? ${s.toFixed(1)} :`).join(' ') + ' 8.0';
}

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;     // 1 / Größe in Gerätepixeln
uniform float uEdge;     // Kontrastschwelle relativ zur hellsten Probe
uniform float uEdgeMin;  // Kontrastschwelle absolut (dunkle Bereiche)
uniform float uSub;      // Stärke der Glättung innerhalb eines Pixels (0 … 1)
varying vec2 vUv;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 tap(vec2 uv) { return texture2D(tSrc, uv).rgb; }
float lumaAt(vec2 uv) { return luma(tap(uv)); }
float stepOf(int i) { return ${stepGlsl()}; }

void main() {
  vec2 posM = vUv;
  vec3 rgbM = tap(posM);
  float lumaM = luma(rgbM);
  float lumaS = lumaAt(posM + vec2(0.0, -1.0) * uTexel);
  float lumaE = lumaAt(posM + vec2(1.0, 0.0) * uTexel);
  float lumaN = lumaAt(posM + vec2(0.0, 1.0) * uTexel);
  float lumaW = lumaAt(posM + vec2(-1.0, 0.0) * uTexel);

  float rangeMax = max(max(lumaN, lumaW), max(lumaE, max(lumaS, lumaM)));
  float rangeMin = min(min(lumaN, lumaW), min(lumaE, min(lumaS, lumaM)));
  float range = rangeMax - rangeMin;
  if (range < max(uEdgeMin, rangeMax * uEdge)) { gl_FragColor = vec4(rgbM, 1.0); return; }

  float lumaNW = lumaAt(posM + vec2(-1.0, 1.0) * uTexel);
  float lumaSE = lumaAt(posM + vec2(1.0, -1.0) * uTexel);
  float lumaNE = lumaAt(posM + vec2(1.0, 1.0) * uTexel);
  float lumaSW = lumaAt(posM + vec2(-1.0, -1.0) * uTexel);

  float lumaNS = lumaN + lumaS;
  float lumaWE = lumaW + lumaE;
  float subpixRcpRange = 1.0 / range;
  float subpixNSWE = lumaNS + lumaWE;
  float edgeHorz1 = -2.0 * lumaM + lumaNS;
  float edgeVert1 = -2.0 * lumaM + lumaWE;
  float lumaNESE = lumaNE + lumaSE;
  float lumaNWNE = lumaNW + lumaNE;
  float edgeHorz2 = -2.0 * lumaE + lumaNESE;
  float edgeVert2 = -2.0 * lumaN + lumaNWNE;
  float lumaNWSW = lumaNW + lumaSW;
  float lumaSWSE = lumaSW + lumaSE;
  float edgeHorz4 = abs(edgeHorz1) * 2.0 + abs(edgeHorz2);
  float edgeVert4 = abs(edgeVert1) * 2.0 + abs(edgeVert2);
  float edgeHorz3 = -2.0 * lumaW + lumaNWSW;
  float edgeVert3 = -2.0 * lumaS + lumaSWSE;
  float edgeHorz = abs(edgeHorz3) + edgeHorz4;
  float edgeVert = abs(edgeVert3) + edgeVert4;
  float subpixNWSWNESE = lumaNWSW + lumaNESE;
  bool horzSpan = edgeHorz >= edgeVert;
  float subpixA = subpixNSWE * 2.0 + subpixNWSWNESE;

  // Nachbarn quer zur Kante wählen (bei senkrechter Kante West/Ost)
  float lengthSign = horzSpan ? uTexel.y : uTexel.x;
  if (!horzSpan) { lumaN = lumaW; lumaS = lumaE; }
  float subpixB = subpixA * (1.0 / 12.0) - lumaM;
  float gradientN = lumaN - lumaM;
  float gradientS = lumaS - lumaM;
  float lumaNN = lumaN + lumaM;
  float lumaSS = lumaS + lumaM;
  bool pairN = abs(gradientN) >= abs(gradientS);
  float gradient = max(abs(gradientN), abs(gradientS));
  if (pairN) lengthSign = -lengthSign;
  float subpixC = clamp(abs(subpixB) * subpixRcpRange, 0.0, 1.0);

  // Kantenlinie: eine halbe Pixelbreite zur steileren Seite, Suche entlang der Kante in beide Richtungen
  vec2 posB = posM;
  vec2 offNP = horzSpan ? vec2(uTexel.x, 0.0) : vec2(0.0, uTexel.y);
  if (horzSpan) posB.y += lengthSign * 0.5; else posB.x += lengthSign * 0.5;
  vec2 posN = posB - offNP;
  vec2 posP = posB + offNP;
  float subpixD = -2.0 * subpixC + 3.0;
  float lumaEndN = lumaAt(posN);
  float subpixE = subpixC * subpixC;
  float lumaEndP = lumaAt(posP);
  if (!pairN) lumaNN = lumaSS;
  float gradientScaled = gradient * 0.25;
  float lumaMM = lumaM - lumaNN * 0.5;
  float subpixF = subpixD * subpixE;
  bool lumaMLTZero = lumaMM < 0.0;
  lumaEndN -= lumaNN * 0.5;
  lumaEndP -= lumaNN * 0.5;
  bool doneN = abs(lumaEndN) >= gradientScaled;
  bool doneP = abs(lumaEndP) >= gradientScaled;
  for (int i = 1; i < ${SEARCH_STEPS.length}; i++) {
    if (doneN && doneP) break;
    float s = stepOf(i);
    if (!doneN) posN -= offNP * s;
    if (!doneP) posP += offNP * s;
    if (!doneN) { lumaEndN = lumaAt(posN) - lumaNN * 0.5; doneN = abs(lumaEndN) >= gradientScaled; }
    if (!doneP) { lumaEndP = lumaAt(posP) - lumaNN * 0.5; doneP = abs(lumaEndP) >= gradientScaled; }
  }

  float dstN = horzSpan ? posM.x - posN.x : posM.y - posN.y;
  float dstP = horzSpan ? posP.x - posM.x : posP.y - posM.y;
  bool goodSpanN = (lumaEndN < 0.0) != lumaMLTZero;
  bool goodSpanP = (lumaEndP < 0.0) != lumaMLTZero;
  float spanLengthRcp = 1.0 / (dstP + dstN);
  bool directionN = dstN < dstP;
  float dst = min(dstN, dstP);
  bool goodSpan = directionN ? goodSpanN : goodSpanP;
  float subpixG = subpixF * subpixF;
  float pixelOffset = dst * -spanLengthRcp + 0.5;
  float subpixH = subpixG * uSub;
  float pixelOffsetGood = goodSpan ? pixelOffset : 0.0;
  float pixelOffsetSubpix = max(pixelOffsetGood, subpixH);
  if (horzSpan) posM.y += pixelOffsetSubpix * lengthSign; else posM.x += pixelOffsetSubpix * lengthSign;
  gl_FragColor = vec4(tap(posM), 1.0);
}
`;

/** Kantenglättung des fertigen 8-Bit-Bildes (FXAA 3.11). */
export class Aa3D {
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tSrc: { value: null },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uEdge: { value: 0.125 },
        uEdgeMin: { value: 0.0312 },
        uSub: { value: 0.75 },
      },
    });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /**
   * gl: THREE.WebGLRenderer; srcTexture: fertiges Bild (8 Bit, sRGB wie die Leinwand, lineare Filterung); w, h: Größe in Gerätepixeln;
   * cfg: BALANCE.post3d.aa ({ edge, edgeMin, sub }).
   * Zeichnet srcTexture geglättet ins aktuelle Ziel (setRenderTarget wählt Post3D.end, sonst die Leinwand), ohne es zu ändern.
   */
  draw(gl, srcTexture, w, h, cfg) {
    const u = this.mat.uniforms;
    u.tSrc.value = srcTexture;
    u.uTexel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
    u.uEdge.value = cfg.edge;
    u.uEdgeMin.value = cfg.edgeMin;
    u.uSub.value = cfg.sub;
    const ac = gl.autoClear;
    gl.autoClear = false;
    gl.render(this.scene, this.cam);
    gl.autoClear = ac;
  }

  dispose() {
    this.mat.dispose();
    this.scene.children[0].geometry.dispose();
  }
}
