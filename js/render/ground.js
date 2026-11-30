// Shader und Rauschtextur des Geländes für die Ansicht 3D (render3d/ground3d.js, fog3d.js): Bodenbild als Textur, Licht aus der
// Hangneigung, Fels an steilen Hängen, Seen mit bewegtem Wasser, Schnee, Nebel des Krieges. Der eigene WebGL-Boden der früheren
// Iso-Ansicht ist entfernt (Paket „Alte Maler entfernen“).
import { BALANCE } from '../data/balance.js';
import { RELIEF } from '../game/relief.js';
import { DETAIL_N } from './groundtex.js';

const W = BALANCE.map.width;
export const SKIRT_BOTTOM = -190; // Unterkante des Erdschnitts am Kartenrand
export const LIGHT_ELEV = 0.62; // Lichthöhe (z-Anteil des Lichtvektors)
// Himmelsrichtung der Sonne in der Welt (Bogenmaß, atan2 des Lichtvektors): fest, dreht nicht mit der Kamera (Paket „Sonne fest“).
// Bei Drehung 0 kommt das Licht von rechts oben im Bild, um 0,35 nach rechts gedreht, damit Kämme nicht flach wirken.
export const LIGHT_AZ = -Math.PI / 2 + 0.35;
export const FOG_EXPLORED_ALPHA = 150; // Nebel über Erkundetem: abgedunkelt, nicht schwarz (0 … 255)

// Rauschen kommt aus einer kachelbaren Textur (noiseTexture), das ist auf Handys viel billiger als sin()-Hashes:
// r, g = Neigung der Felsstruktur h (0,5 = eben), b = h (Grate hell, Rinnen dunkel), a = weiches Rauschen für Farbe und Wasser.
// Auch der 3D-Boden (render3d/ground3d.js) nutzt diesen Shader, mit eigenem Vertex-Shader (vPos, vH, vG wie hier).
export const FS_GROUND = `
precision highp float;
uniform sampler2D uTex;
uniform sampler2D uNoise;
uniform sampler2D uDetail;
uniform vec3 uLight;
uniform float uTime;
uniform float uWater;
uniform float uSkirt;
uniform float uSnow; // Winter (1): Schnee auf flachem Fels, Ufer und am Rand der Seen Eis
varying vec2 vPos;
varying float vH;
varying vec2 vG;
float nz(vec2 p, float s) { return texture2D(uNoise, p / (256.0 * s)).a; }
void main() {
  if (uSkirt > 0.5) {
    // Erdschnitt: Schichten aus Humus, Lehm und Stein, nach außen gerichtete Normale in vG
    float band = sin(vH * 0.09 + nz(vPos, 6.0) * 3.0);
    vec3 soil = mix(vec3(0.27, 0.21, 0.15), vec3(0.38, 0.30, 0.21), 0.5 + 0.5 * band);
    float l = 0.55 + 0.45 * max(dot(normalize(vec3(vG, 0.25)), uLight), 0.0);
    vec4 t = texture2D(uNoise, vec2(vPos.x + vPos.y, vH * 3.0) / 300.0);
    gl_FragColor = vec4(soil * l * (0.85 + 0.3 * t.b), 1.0);
    return;
  }
  vec3 base = texture2D(uTex, vPos / ${W.toFixed(1)}).rgb;
  float slope = length(vG);
  float hh = clamp((vH - 70.0) / 220.0, 0.0, 1.0);
  float n1 = nz(vPos, 5.75);
  float n2 = nz(vPos + 91.0, 1.1);
  // Gras: oben trockener und heller
  base *= mix(vec3(1.0), vec3(1.10, 1.05, 0.84), hh * (1.0 - uSnow));
  // Wiese (Paket „Bodentextur“): großflächig saftige, trockene und kahle Flecken, aus der Nähe Halme, Büschel, Steinchen und
  // Blüten aus der Detailtextur (groundtex.js) in zwei Maßstäben, gedreht gegeneinander, damit keine Kacheln auffallen.
  // veg = wie sehr das Bodenbild Wiese ist (grün, nicht grau, nicht verschneit); Plätze, Wege und Schnee bleiben fast unberührt.
  float veg = clamp((base.g - base.b) * 7.0, 0.0, 1.0) * clamp((base.g - base.r) * 6.0 + 0.8, 0.0, 1.0) * (1.0 - uSnow * 0.85);
  float m1 = nz(vPos + 1500.0, 70.0);
  float m2 = nz(vPos + 733.0, 24.0);
  float m3 = nz(vPos + 90.0, 9.0);
  float lushK = smoothstep(0.44, 0.28, m1);
  float dryK = smoothstep(0.54, 0.70, m1 + (m2 - 0.5) * 0.5);
  float bare = smoothstep(0.67, 0.75, m2 + (m3 - 0.5) * 0.7) * smoothstep(0.45, 0.6, m1);
  vec2 dp = vPos / ${DETAIL_N.toFixed(1)};
  vec4 d1 = texture2D(uDetail, dp);
  vec4 d2 = texture2D(uDetail, mat2(0.8, 0.6, -0.6, 0.8) * vPos / 1210.0 + 0.37);
  float tl = texture2D(uDetail, dp + uLight.xy * ${(2.5 / DETAIL_N).toFixed(5)}).g; // Büschelhöhe ein Stück zum Licht hin
  float blades = (d1.r - 0.5) * 0.6 + (d2.r - 0.5) * 0.3;
  float tuftLit = (d1.g - tl) * 1.5 + (d1.g - 0.3) * 0.15; // Hang des Büschels zum Licht hell, abgewandt dunkel
  vec3 gr = base;
  gr *= mix(vec3(1.0), vec3(0.86, 1.04, 0.80), lushK);
  gr *= mix(vec3(1.0), vec3(1.17, 1.08, 0.80), dryK);
  gr = mix(gr, vec3(0.42, 0.37, 0.28) * (0.88 + 0.28 * m3), bare * 0.75);
  gr *= 1.0 + (blades + tuftLit) * (1.0 - 0.6 * bare);
  float pb = max(d1.b, d2.b * 0.85);
  gr = mix(gr, vec3(0.66, 0.62, 0.55) * (0.45 + 0.65 * pb), smoothstep(0.12, 0.3, pb) * (0.2 + 0.8 * bare));
  float fh = nz(vPos + 4099.0, 30.0);
  vec3 bloom = mix(mix(vec3(0.93, 0.92, 0.84), vec3(0.96, 0.80, 0.26), step(0.47, fh)), vec3(0.72, 0.56, 0.86), step(0.57, fh));
  float fl = d1.a * (1.0 - bare) * (1.0 - 0.7 * dryK) * smoothstep(0.45, 0.62, nz(vPos + 2711.0, 16.0));
  gr = mix(gr, bloom, fl * 0.9);
  base = mix(base * (1.0 + (d1.r - 0.5) * 0.15 + tuftLit * 0.4 * uSnow), gr, veg);
  vec3 n = normalize(vec3(-vG * 1.9, 1.0));
  float lit = clamp(1.0 + 1.05 * (dot(n, uLight) - uLight.z), 0.6, 1.35);
  float rk = max(smoothstep(${RELIEF.rock.toFixed(2)}, ${(RELIEF.steep + 0.03).toFixed(2)}, slope + (n1 - 0.5) * 0.1), smoothstep(${(RELIEF.peak - 40).toFixed(1)}, ${RELIEF.peak.toFixed(1)}, vH));
  vec3 col = base;
  float shade = lit;
  if (rk > 0.002) {
    // Fels (Paket „Felsen und Berge“, statt des Pflasters aus Voronoi-Zellen): Rippen und Rinnen hangabwärts als Relief im Licht,
    // Rauschen schnell entlang der Höhenlinie und langsam hangab, seitlich projiziert (x- und y-Hänge weich gemischt, damit nichts
    // um Gipfel kreist), leicht mäandernd. Dazu Schichtbänke nur schwach (eigener Ton je Bank, Simse etwas flacher, dort Gras) und
    // kleine Blöcke der Rauschtextur als Körnung.
    float ax = smoothstep(0.25, 0.75, abs(vG.x) / (abs(vG.x) + abs(vG.y) + 1e-4)); // 1 = Hang fällt in x
    float mw = (nz(vPos + 1234.0, 2.2) - 0.5) * 16.0; // Rinnen mäandern
    vec2 qy = vec2(vPos.y + mw, vH * 0.22);
    vec2 qx = vec2(vPos.x + mw, vH * 0.22) + 517.0;
    float gy = nz(qy, 1.7);
    float gx = nz(qx, 1.7);
    float cy = nz(qy, 4.8);
    float cx = nz(qx, 4.8);
    // Neigung der Rinnen (für das Licht): feine und grobe Lage zusammen, je in ihrer Projektionsachse
    float dgy = (nz(qy + vec2(2.5, 0.0), 1.7) - gy) * 0.16 + (nz(qy + vec2(6.0, 0.0), 4.8) - cy) * 0.6 / 6.0;
    float dgx = (nz(qx + vec2(2.5, 0.0), 1.7) - gx) * 0.16 + (nz(qx + vec2(6.0, 0.0), 4.8) - cx) * 0.6 / 6.0;
    float rib = mix(gx, gy, ax) * 0.4 + 0.75 * mix(cx, cy, ax) - 0.08; // feine und grobe Rinnen
    vec2 ribG = vec2(dgx * (1.0 - ax), dgy * ax) * 12.0;
    // Schichtbänke: Höhe in Bänken, Grenzen gewellt; Sims (etwas flacher) und Stufe (etwas steiler) wechseln
    float bt = vH / 21.0 + (nz(vPos + 300.0, 9.0) - 0.5) * 0.8;
    float bf = fract(bt);
    float face = smoothstep(0.55, 0.7, bf) * (1.0 - smoothstep(0.9, 1.0, bf));
    float strat = smoothstep(0.22, 0.45, slope); // nur an steilen Hängen (Gipfelplateaus ohne Ringe)
    float kSl = mix(1.0, mix(0.92, 1.2, face), strat * 0.6);
    float layer = texture2D(uNoise, vec2(floor(bt) * 0.137, 0.71)).a;
    vec4 v1 = texture2D(uNoise, vPos / 340.0 + 0.25 + vec2(mw * 0.0015, 0.0)); // kleine Blöcke als Körnung, schwach
    vec2 tilt = (v1.rg - 0.5) * 0.55 * smoothstep(0.12, 0.35, slope);
    vec3 nr = normalize(vec3(-(vG * kSl + ribG * strat) * 1.9 - tilt, 1.0));
    float rl = clamp(1.0 + 1.35 * (dot(nr, uLight) - uLight.z), 0.4, 1.45);
    float tone = clamp(0.32 + hh * 0.3 + (n1 - 0.5) * 0.5 + (layer - 0.5) * 0.45 * strat, 0.0, 1.0);
    vec3 rock = mix(vec3(0.35, 0.335, 0.31), vec3(0.6, 0.575, 0.52), tone);
    rock = mix(rock, rock * vec3(1.08, 0.98, 0.86), smoothstep(0.55, 0.8, layer) * strat * 0.7); // ockerfarbene Bänke
    rock *= (0.7 + 0.48 * smoothstep(0.12, 0.88, rib)) * (0.88 + 0.2 * v1.b); // Rinnen dunkel, Rippen hell
        rock *= 0.92 + 0.12 * n2;
    // Sims: Gras und Moos in Bändern, wo die Bank flach ist (nicht im Schnee)
    float sims = (1.0 - face) * strat * smoothstep(0.66, 0.8, nz(vPos + 812.0, 2.4) + (1.0 - hh) * 0.1) * (1.0 - uSnow);
    rock = mix(rock, base * 0.8, sims * 0.5);
    // Winter: Schnee auf Simsen, Rippen und flacheren Stellen, in Rinnen und an steilen Wänden bleibt der Fels frei
    float drift = uSnow * (1.0 - smoothstep(${RELIEF.rock.toFixed(2)}, ${(RELIEF.steep + 0.24).toFixed(2)}, slope * kSl - (rib - 0.5) * 0.4 - (nz(vPos + 55.0, 0.9) - 0.5) * 0.25));
    rock = mix(rock * vec3(0.92, 0.95, 1.0), vec3(0.80, 0.83, 0.87) * (0.9 + 0.2 * n2), drift * 0.85);
    col = mix(col, rock, rk);
    shade = mix(lit, rl, rk);
  }
  // Geröll am Fuß der Felsen
  float scree = smoothstep(${(RELIEF.rock - 0.1).toFixed(2)}, ${RELIEF.rock.toFixed(2)}, slope) * (1.0 - rk);
  col = mix(col, vec3(0.42, 0.40, 0.33) * (0.85 + 0.3 * n2), scree * 0.45 * (1.0 - 0.6 * uSnow));
  // Ufer: Sand und nasser Kies (im Winter verschneit)
  float shore = 1.0 - smoothstep(uWater + 1.0, uWater + 10.0, vH);
  col = mix(col, mix(vec3(0.60, 0.55, 0.41), vec3(0.80, 0.83, 0.86), uSnow * 0.8), shore * 0.85);
  col *= shade * (0.95 + 0.1 * nz(vPos + 37.0, 0.5));
  if (vH < uWater) {
    float dpt = uWater - vH;
    vec3 w = mix(vec3(0.30, 0.50, 0.50), vec3(0.10, 0.22, 0.31), smoothstep(0.0, 50.0, dpt));
    vec2 q = vPos + 9.0 * vec2(sin(vPos.y / 37.0 + uTime * 0.7), sin(vPos.x / 41.0 + uTime * 0.6));
    float rip = nz(q + vec2(uTime * 24.0, uTime * 11.0), 2.6) + nz(q - vec2(uTime * 20.0, -uTime * 8.0) + 53.0, 1.6);
    w += vec3(0.06, 0.08, 0.08) * smoothstep(1.1, 1.55, rip);
    w += vec3(0.05, 0.06, 0.06) * (1.0 - smoothstep(0.0, 14.0, dpt)); // heller Saum im flachen Wasser
    w = mix(w, vec3(0.78, 0.84, 0.82), (1.0 - smoothstep(0.0, 2.2, dpt)) * 0.55);
    // Winter: kälteres Wasser, am Ufer ein Eisrand
    w = mix(w, w * vec3(0.82, 0.95, 1.08), uSnow);
    w = mix(w, vec3(0.80, 0.87, 0.92), uSnow * (1.0 - smoothstep(2.0, 9.0 + 6.0 * n2, dpt)) * 0.85);
    col = w;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

// Kriegsnebel (seit v5.49 gemalt): Unerforschtes unter einer dunklen Wolkendecke aus zwei langsam ziehenden Lagen Rauschen, Erkundetes
// kühl abgedunkelt, am Rand des Unerforschten ein heller Wolkensaum (Farben wie updateFogLayer in render/layers/fog.js). uFog: r = in Sicht,
// a = erkundet, je Zelle weichgezeichnet; smoothstep macht daraus glatte, schmale Ränder ohne die Treppen der Zellen. uDrift: Versatz
// der Lagen (xy, zw), auf der CPU genommen (fract), damit die Koordinaten klein und genau bleiben.
export const FS_FOG = `
precision mediump float;
uniform sampler2D uFog;
uniform sampler2D uNoise;
uniform vec4 uDrift;
varying vec2 vPos;
varying float vH;
varying vec2 vG;
void main() {
  vec4 f = texture2D(uFog, vPos / ${W.toFixed(1)});
  float vis = smoothstep(0.3, 0.7, f.r);
  float unk = 1.0 - smoothstep(0.3, 0.7, f.a);
  float a = (1.0 - vis) * (${(FOG_EXPLORED_ALPHA / 255).toFixed(4)} + ${(1 - FOG_EXPLORED_ALPHA / 255).toFixed(4)} * unk);
  float n1 = texture2D(uNoise, vPos / 4200.0 + uDrift.xy).a;
  float n2 = texture2D(uNoise, vPos / 1900.0 + uDrift.zw).a;
  float n = n1 * 0.62 + n2 * 0.38;
  vec3 deep = mix(vec3(0.020, 0.027, 0.035), vec3(0.094, 0.106, 0.129), min(1.0, n * n * 1.3));
  vec3 col = mix(vec3(0.031, 0.047, 0.078), deep, unk);
  col += vec3(0.060, 0.067, 0.071) * (4.0 * unk * (1.0 - unk)) * (0.35 + 0.65 * n);
  gl_FragColor = vec4(col * a, a);
}`;

export const NOISE_N = 256;
const NOISE_CELLS = 16; // Felsblöcke je Achse und Kachel

/**
 * Kachelbare Rauschtextur (NOISE_N², RGBA), fester Startwert. Felsblöcke als Voronoi-Zellen: r, g = Neigung des Blocks
 * (eigene Kippung je Block plus leichte Wölbung, Wert = 0,5 + 0,6 × Neigung), b = Helligkeit (je Block verschieden, in
 * den Fugen dunkel). a = weiches Wertrauschen für Farbe und Wasser.
 */
export function noiseTexture() {
  const N = NOISE_N;
  const G = NOISE_CELLS;
  const cs = N / G;
  let seed = 0x2f6b1d;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const cells = [];
  for (let j = 0; j < G; j++) {
    for (let i = 0; i < G; i++) {
      const ang = rand() * Math.PI * 2;
      const mag = 0.12 + rand() * 0.38;
      cells.push({ x: (i + 0.15 + rand() * 0.7) * cs, y: (j + 0.15 + rand() * 0.7) * cs, tx: Math.cos(ang) * mag, ty: Math.sin(ang) * mag, lum: rand() });
    }
  }
  const L = 32;
  const lat = Float32Array.from({ length: L * L }, rand);
  const soft = (x, y) => {
    const u = (x / N) * L;
    const v = (y / N) * L;
    const i = Math.floor(u);
    const j = Math.floor(v);
    let fu = u - i;
    let fv = v - j;
    fu = fu * fu * (3 - 2 * fu);
    fv = fv * fv * (3 - 2 * fv);
    const at = (a, b) => lat[(b % L) * L + (a % L)];
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fu;
    const bot = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fu;
    return top + (bot - top) * fv;
  };
  const out = new Uint8Array(N * N * 4);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const near = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const ci = Math.floor(px / cs);
      const cj = Math.floor(py / cs);
      near.length = 0;
      for (let dj = -2; dj <= 2; dj++) {
        for (let di = -2; di <= 2; di++) {
          const ii = ci + di;
          const jj = cj + dj;
          const c = cells[((jj + G) % G) * G + ((ii + G) % G)];
          // Kachelung: Zellen jenseits des Randes an die richtige Stelle verschieben
          const cx = c.x + (ii < 0 ? -N : ii >= G ? N : 0);
          const cy = c.y + (jj < 0 ? -N : jj >= G ? N : 0);
          near.push({ c, x: cx, y: cy, d: (px - cx) ** 2 + (py - cy) ** 2 });
        }
      }
      let best = near[0];
      for (const q of near) if (q.d < best.d) best = q;
      // Abstand zur nächsten Zellgrenze (Mittelsenkrechte zum nächsten Nachbarn)
      let edge = Infinity;
      for (const q of near) {
        if (q === best) continue;
        const ex = q.x - best.x;
        const ey = q.y - best.y;
        const el = Math.hypot(ex, ey);
        const e = ((px - (best.x + q.x) / 2) * -ex + (py - (best.y + q.y) / 2) * -ey) / el;
        if (e < edge) edge = e;
      }
      const c = best.c;
      const tx = c.tx + ((px - best.x) / cs) * 0.35;
      const ty = c.ty + ((py - best.y) / cs) * 0.35;
      const crack = Math.min(1, Math.max(0, (edge - 0.3) / 1.1));
      const k = (y * N + x) * 4;
      out[k] = byte(0.5 + 0.6 * tx);
      out[k + 1] = byte(0.5 + 0.6 * ty);
      out[k + 2] = byte((0.5 + 0.5 * crack) * (0.62 + 0.38 * c.lum));
      out[k + 3] = byte(soft(x, y));
    }
  }
  return out;
}
