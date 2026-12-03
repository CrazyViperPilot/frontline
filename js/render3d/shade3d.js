// Licht der Objekte (Paket „Objektlicht“): ein gemeinsamer GLSL-Baustein für Einheiten, Wracks, Props, Natur, Bäume und Gebäude des
// Baukastens. Vorher galt überall k = 0,56 + 0,44 · max(0, n · L): Alles, was von der Sonne wegzeigt, war gleich hell, die Körper wirkten
// flach. Jetzt:
// - Himmelslicht von oben (Halbkugel): Oberseiten heller als Seiten, Unterseiten dunkler; so trennen sich Dach, Wand und Wanne auch im Schatten.
// - Sonne: warmer Ton auf der Sonnenseite, kühler Ton im Eigenschatten (wie draußen: Schatten bekommt das blaue Himmelslicht).
// - Kantenlicht: Flächen, die fast quer zum Blick stehen, werden etwas heller; der Umriss kleiner Einheiten hebt sich vom Boden ab.
// Mittlere Helligkeit wie vorher (Oberseite in der Sonne ≈ 1, Seite im Eigenschatten ≈ 0,5), damit Stimmung, Nacht und Nebel stimmen.
// Achsen: n, L und Blick in Spielachsen (x, y, z oben), wie vN der Shader.
import { HEIGHT_SCALE } from './camera3d.js';

/** Werte des Lichts (nur Bild, keine Spielwerte). */
export const SHADE = {
  ambLow: 0.3, // Himmelslicht auf Unterseiten
  ambHigh: 0.68, // Himmelslicht auf Oberseiten (Seiten: Mittelwert)
  sun: 0.5, // Sonne bei senkrechtem Einfall
  cool: [0.92, 0.96, 1.05], // Farbton im Eigenschatten (kühl)
  warm: [1.06, 1.0, 0.92], // Farbton in voller Sonne (warm)
  rim: 0.35, // Kantenlicht am Umriss (Anteil heller)
  rimPow: 2, // je größer, desto schmaler der Saum
};

const f = (v) => v.toFixed(4);
const v3 = (a) => `vec3(${a.map(f).join(', ')})`;

/**
 * GLSL: shadeK(n, L) = Lichtfaktor (vec3, Farbton eingerechnet) ohne Kantenlicht; shadeRim(n) = Faktor ≥ 1 fürs Kantenlicht;
 * eyeDir() = Blickrichtung zur Kamera in Spielachsen. Im Fragment-Shader einbinden (braucht viewMatrix).
 */
export const SHADE_GLSL = `
vec3 eyeDir() {
  return normalize(vec3(viewMatrix[0][2], viewMatrix[2][2], viewMatrix[1][2] / ${HEIGHT_SCALE.toFixed(5)}));
}
vec3 shadeK(vec3 n, vec3 L) {
  float d = max(0.0, dot(n, L));
  float amb = mix(${f(SHADE.ambLow)}, ${f(SHADE.ambHigh)}, 0.5 + 0.5 * n.z);
  float sun = ${f(SHADE.sun)} * d;
  return (amb + sun) * mix(${v3(SHADE.cool)}, ${v3(SHADE.warm)}, sun / (amb + sun));
}
float shadeRim(vec3 n) {
  float e = 1.0 - clamp(abs(dot(n, eyeDir())), 0.0, 1.0);
  return 1.0 + ${f(SHADE.rim)} * pow(e, ${f(SHADE.rimPow)});
}
vec3 shade(vec3 c, vec3 n, vec3 L) {
  return c * shadeK(n, L) * shadeRim(n);
}`;
