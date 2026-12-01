// Wetter im Bild: übrig ist nur der Wind, mit dem Schneeflocken in der Ansicht 3D treiben (js/render3d/weather3d.js). Die gemalten
// Durchläufe für Regen und Schnee gibt es nicht mehr (Regel 12), Nebel als Wetter seit Paket „Ohne Wetternebel“ auch nicht.
// Nur Bild, die Wirkung des Wetters steht in js/game/weather.js.

/** Weg des Windes bis zur Zeit t (px, Integral von 14 + 22 · Böe): Flocken treiben stetig, auch wenn die Böe wechselt. */
export const windDrift = (t) => 14 * t - 22 * ((0.6 / 0.21) * Math.cos(t * 0.21) + (0.4 / 0.53) * Math.cos(t * 0.53 + 1.3));
