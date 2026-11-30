// Regierungsgebäude der Hauptstadt (PRD §9 „Isometrische Ansicht“; bis zum Regierungsviertel ein modernes Rathaus, seit v5.02):
// Die Haupt-FOB jedes Teams ist ein klassizistischer Kuppelbau, damit sie sich klar von allen anderen Gebäuden abhebt, auch weit
// herausgezoomt: Terrasse mit Freitreppen an allen vier Seiten, heller Hauptbau mit Rundbogenfenstern und Bannern in Teamfarbe,
// Säulenportikus mit Dreiecksgiebel an jeder Seite, Gesims und Balustrade, Fahnen an den Ecken, hoher Tambour mit Säulenkranz, weiße
// Kuppel mit goldenen Rippen und Laterne, darüber der Mast mit der großen Fahne. Ringsum liegt das Regierungsviertel (govquarter.js).
// Der Bau ist vierfach symmetrisch: Iso zeichnet für jede Drehung der Karte dasselbe Bild. Bilder je Maßstab über spritecache.js,
// unter Zoom 0,42 ohne Fenster, Säulen und Rippen.
// Nur Zeichnen (liest b.x, b.y, b.hp, b.maxHp und die Teamfarbe), keine Spielregeln; Fußabdruck bleibt die FOB (3 × 3 Kacheln = ±48).

const MARBLE = '#f1ece1'; // Hauptbau
const TRIM = '#fbf8f1'; // Säulen, Gesims, Treppen
const TERRACE = '#e3dccd';
const LEAD = '#c3c8cc'; // Giebeldächer der Portiken (Blei)
const ROOF = '#aeb5bb'; // Dach des Hauptbaus hinter der Balustrade
const WINDOW = '#3c5a78';
const GOLD = '#e2b444';
const DOME = ['#ffffff', '#e6e9ec', '#a3adb6']; // Kuppel: Licht, Mitte, Schatten

/** Maße in Weltpixeln ab der Mitte; Höhen in Bildschirm-Pixeln bei Zoom 1 wie die anderen Gebäude. */
export const M = {
  pod: 38, podH: 4.4, // Terrasse
  body: 30, bodyH: 28, // Hauptbau
  corn: 31.4, cornH: 30.2, // Gesims
  atticH: 33.6, // Balustrade
  port: 38.5, portW: 15, colH: 26.5, // Portikus: bis 38,5 vor die Mitte (auf der Terrasse), halbe Breite 15, Säulen bis 26,5
  drum: 15.5, drumH: 52, ring: 17.2, ringH: 54.4, drum2: 14, drum2H: 58, // Tambour mit Säulenkranz, Ring, Attika
  dome: 14, tallDome: 1.32, // Kuppel ab drum2H: Umriss tallDome-mal so hoch wie der einer Halbkugel
  lantern: 3.4, mastH: 122, // Laterne und Fahnenmast (Spitze)
};
// Die Kuppel ist ein gestrecktes Rotationsellipsoid: Halbachse c senkrecht, damit ihr Umriss im Bild (Halbachse 1,118 · r bei einer
// Halbkugel) tallDome-mal so hoch wird: √(r²/4 + c²) = 1,118 · r · tallDome. Gerechnet mit Höhen 1 : 1 im Bild (vor Paket „Echte Höhen“);
// seitdem hebt eine Höhe nur cos 30° ≈ 0,87 davon, die Kuppel bleibt aber als gewollt hohe Form wie sie ist.
const DOME_C = M.dome * Math.sqrt(1.25 * M.tallDome ** 2 - 0.25);
/** Scheitel der Kuppel (≈ 77 Weltpixel), darauf die Laterne. */
export const DOME_TOP = M.drum2H + DOME_C;
const LANTERN_H = DOME_TOP + 8.6; // Oberkante der Laterne mit Ring

/** Säulenportikus mit Freitreppe und Dreiecksgiebel an der Seite (axis 'u'/'v', Richtung s = ±1). */

/** Giebelfeld: Rand und Wappenschild in Teamfarbe. */

/** Wand des Hauptbaus (sichtbare Seite): Rundbogenfenster in zwei Geschossen neben dem Portikus, Banner in Teamfarbe, Tür. */

/** Tambour mit Säulenkranz: zurückgesetzte Wand, helle Säulen auf der vorderen Hälfte. */

/** Kuppel: weiß, etwas höher als eine Halbkugel, mit goldenen Rippen. */

/** Laterne auf der Kuppel mit goldener Haube und Mast mit großer Fahne in Teamfarbe. */

/** Wehende Fahne ab (x, y) nach rechts. */

/** Balustrade auf dem Gesims (sichtbare Seiten): Sockel, Docken als Striche, Handlauf. */

/** Iso-Bild in Bildkoordinaten (Mitte im Ursprung). dmg = 0 … 1 (dunkler). */

/**
 * Isometrisch: das Regierungsgebäude als Bild aus dem Zwischenspeicher, gleich für jede Drehung (vierfach symmetrisch).
 * b = Haupt-FOB (Mitte b.x, b.y), color = Teamfarbe. Schnee auf den Dächern folgt setRoofSnow (Renderer).
 */

// ---------- 2D von oben ----------

/** Farben für die 3D-Ansicht (render3d/gov3d.js); Maße: M und DOME_TOP. */
export const HALL_PAL = { MARBLE, TRIM, TERRACE, LEAD, ROOF, WINDOW, GOLD, DOME, LANTERN_H, DOME_C };
