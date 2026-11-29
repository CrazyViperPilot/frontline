// Wetter im Bild (v4.51, seit v5.47 neu gemalt, Daniels Wunsch „schaue welche Assets noch nicht verbessert wurden und verbessere diese
// genau wie die anderen“): Regen in drei Tiefen (ferne Schnüre dünn und blass, nahe lang und hell), schräg im wechselnden Wind, mit
// Spritzern am Boden (Ring und zwei Tröpfchen); Schnee als runde, weiche Flocken in drei Tiefen, die in Böen
// treiben und taumeln; Nebel als Dunst mit flachen, ziehenden Schwaden und dichterem Rand. Zeichnet in Bildschirmkoordinaten über die
// Welt (unter Lebensbalken und Hinweisen); die Stärke folgt dem Übergang des Wetters (weather.mix). Kein Zustand außer festen
// Zufallswerten je Tropfen und zwei kleinen Bildern (Flocke, Nebel). Nur Bild, die Wirkung des Wetters steht in js/game/weather.js.

 // Tropfen bzw. Flocken höchstens
 // Nebelbild in 1/4 der Bildschirmgröße
 // weiche Flocke, einmal gemalt (false = kein Canvas, dann Quadrate)

// Regen: [ab Tiefe, bis Tiefe, Deckkraft, Strichbreite] – fern dünn und blass, nah breit und hell
// Schnee: [ab Tiefe, bis Tiefe, Deckkraft, Größe von, bis (px), Fallen von, bis (px/s)]

/** Weg des Windes bis zur Zeit t (px, Integral von 14 + 22 · Böe): Flocken treiben stetig, auch wenn die Böe wechselt. */
export const windDrift = (t) => 14 * t - 22 * ((0.6 / 0.21) * Math.cos(t * 0.21) + (0.4 / 0.53) * Math.cos(t * 0.53 + 1.3));

// ---------- Regen ----------

// ---------- Schnee ----------

// ---------- Nebel ----------

