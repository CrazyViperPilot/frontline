// Stadtgebäude 1 × 1 (seit v5.14, PRD §15): Wohnen, Gewerbe, Markt, Rechenzentrum, Krankenhaus und Heliport, jedes mit eigenem Aussehen je
// Ausbaustufe, in 2D (von oben) und isometrisch. Die Förderanlagen (Holzfäller bis Ölquelle) gibt es seit Paket „Import“ nicht mehr.
//   Wohnen:  Einfamilienhaus mit Garten und Garage → Doppelhaus mit Balkonen → Wohnblock mit fünf Geschossen
//   Gewerbe: Laden mit Markise und Café-Tischen → Geschäftshaus mit zwei Läden → Bürohochhaus aus Glas
//   Markt:   Wochenmarkt mit Ständen und Brunnen → Markthalle → Markthalle mit Uhrturm
//   Rechenzentrum, Krankenhaus und Heliport wachsen mit der Stufe (mehr Technik, mehr Gebäude).
// Wohnen und Gewerbe gibt es in drei Farbvarianten (fest je Zelle). Wie Universität und Werke zeichnet die Iso-Ansicht für jede
// Drehung der Karte dasselbe Bild (Daniel dreht nie). Damit auch große Städte flüssig bleiben, wird jede Variante über
// spritecache.js einmal je Maßstab gemalt und danach nur noch kopiert.
// Örtliche Koordinaten: u = Welt-x, v = Welt-y ab der Zellmitte (Zelle ±32, Grundstücksrand ab ±27), h = Höhe. Iso sichtbar sind
// die Wand nach +v (links, Fläche 's'), die Wand nach +u (rechts, Fläche 'e') und das Dach; Licht von links oben.
// Nur Zeichnen: liest b = { x, y, ck, level, color, variant } (ck = Zellenart der Stadt).
import { ball, clampLv, coneRoof, WHITE } from './isokit.js';
import { spriteFrame } from './spritecache.js';
import { TOWN_TALL } from './cityspec.js';

// Höhe des höchsten Punkts je Art und Stufe: cityspec.js TOWN_TALL (gemeinsam mit der Ansicht 3D)
// Arten und Stufen, deren Bild die Teamfarbe zeigt (Fahnen, Bänder); nur diese bekommen je Team ein eigenes Bild
export const TEAM_SHOWN = new Set(['com3', 'market3', 'dc3']);

// ---------- Grundformen (isometrisch, örtliche Koordinaten) ----------

/** Schaufenster als Glasband mit Pfosten, Auslagen und Glastür bei doorAt. */

// ---------- Wohnen ----------

export const RES_WALL = ['#f1e7d3', '#e8cfa8', '#d8dfe1'];
export const RES_ROOF = ['#b4513a', '#56606a', '#8e5a3e'];
export const RES_ACC = ['#4f86b8', '#5f9a52', '#d08a3a'];

/** Hecke hinten und links am Grundstück. */

/** Stufe 1: Einfamilienhaus mit Satteldach, Fensterläden, Garage, Auto in der Einfahrt und Garten. */

/** Stufe 2: Doppelhaus mit Walmdach, zwei Eingängen, Balkonen und Dachfenstern. */

/** Stufe 3: Wohnblock mit fünf Geschossen, Balkonen je Wohnung, Eingang mit Vordach; Dach mit Solarzellen, Grün oder Technik. */

// ---------- Gewerbe ----------

export const COM_FACADE = ['#e4d8bf', '#b05f45', '#a3acb1'];
export const COM_AWN = [['#c8423a', '#f3eee4'], ['#3f8a4f', '#f3eee4'], ['#3a6fb3', '#f3eee4']];
export const COM_GLASS = ['#4b7aa3', '#3d8580', '#86694a'];

/** Café-Tisch mit Sonnenschirm. */

/** Werbeschild auf dem Dach: zwei Stützen und eine Tafel zur Straße (+v). */

/** Stufe 1: Laden mit Schaufenstern, gestreifter Markise, Schild, Café-Tischen und Parkplatz. */

/** Stufe 2: Geschäftshaus mit zwei Läden im Erdgeschoss, zwei Bürogeschossen, Gesimsen und Werbetafel auf dem Dach. */

/** Glasfassade: Spiegelung (oben heller), Geschossbänder, Pfosten, einzelne helle Fenster, helle Eckkante. */

/** Stufe 3: Bürohochhaus aus Glas auf einem Sockel mit Lobby, Krone mit Band in Teamfarbe, Antenne, Fahnen auf dem Vorplatz. */

// ---------- Weitere Grundformen ----------

// ---------- Markt ----------

export const STALL = [['#e6b422', '#f6f0df'], ['#c8423a', '#f6f0df'], ['#3f8a4f', '#f6f0df'], ['#3a6fb3', '#f6f0df'], ['#e07b2a', '#f6f0df']];
export const MARKET_ROOF = '#6e9d8e'; // Kupfer mit Patina
export const MARKET_WALL = ['#b8664c', '#d6c29a', '#c9a27e'];

/** Marktstand: Tisch mit Waren, Pfosten und gestreiftes Zeltdach (First entlang u). */

/** Brunnen: Becken mit Wasser, Säule mit Schale und Strahl. */

/** Uhr an einer Wand. */

/** Uhrturm mit Gesims, Uhren an beiden sichtbaren Seiten, Zeltdach, goldener Kugel und Fahne in Teamfarbe. */

/** Stufe 1: Wochenmarkt mit vier Ständen um einen Brunnen. */

/** Markthalle mit Tonnendach, Rundbogenfenstern, großem Tor und Fächerfenster im Giebel. */

/** Stufe 2: Markthalle, davor Stände unter Markisen. */

/** Stufe 3: Markthalle mit Uhrturm und Fahne. */

// ---------- Rechenzentrum ----------

export const DC_WALL = '#5a636b';
export const DC_RIM = '#4b535a';
export const DC_LED = '#5ae4ec';

/** Leuchtband (ohne Schattierung, wirkt selbstleuchtend). */

/** Notstrom-Aggregat: Container mit Lüftungsschlitzen und Auspuff. */

/** Rückkühler: Kasten mit zwei Lüftern oben. */

/** Halle des Rechenzentrums: Metallverkleidung mit Rippen, Leuchtband, Flachdach mit Brüstung. */

/** Stufe 1: Datenhalle mit Lüftern, Notstrom und Zaun. */

/** Stufe 2: größere Halle, Antenne auf dem Dach, Rückkühler daneben. */

/** Stufe 3: Halle mit gläsernem Leitstand auf dem Dach, Gittermast, Kühler und Dieseltanks. */

// ---------- Krankenhaus ----------

export const HOSP = '#f1f0ec';
export const RED = '#d8313b';

/** Fensterband (Klinik): durchgehendes Glas mit Pfosten, einzelne Felder hell. */

/** Schild auf dem Dach: weiße Tafel mit rotem Kreuz zur Straße (+v). */

/** Rotes Kreuz flach auf dem Dach (weißes Feld). */

/** Hubschrauber-Landeplatz (Boden oder Dach): dunkle Scheibe, weißer Ring, „H“, Randlichter. */

/** Klinikbau: weiß, Fensterbänder je Geschoss, Flachdach mit Brüstung. */

/** Eingangshalle aus Glas mit Vordach auf Stützen. */

/** Stufe 1: Klinik mit zwei Geschossen, Vordach, Schild und Krankenwagen. */

/** Stufe 2: drei Geschosse, gläserne Eingangshalle, zwei Krankenwagen. */

/** Stufe 3: vier Geschosse mit Hubschrauber-Landeplatz auf dem Dach. */

// ---------- Heliport ----------

export const APRON = '#b7b5ac';

/** Kontrollturm: schmaler Schaft, Glaskanzel, Dach mit Antenne. */

/** Windsack an einem Mast (orange und weiß gestreift). */

/** Treibstofftank (stehend, mit Ring). */

/** Hangar mit Tonnendach (First entlang v) und großem Tor nach vorn. */

/** Stufe 1: Landeplatz, Kontrollturm und Windsack. */

/** Stufe 2: dazu Tanklager und ein höherer Turm. */

/** Stufe 3: Hangar, Kontrollturm, Tanklager, Landeplatz nach vorn verschoben. */

// ---------- Ablauf ----------

/** Ersatz für Arten ohne eigenes Bild (noch nicht gezeichnet): schlichter Quader mit Flachdach. */

// ---------- Schnittstelle ----------

let dpr = 1;

/** Zu Beginn jedes Bilds (Renderer): Gerätepixel je CSS-Pixel merken und das Zeitbudget des Zwischenspeichers zurücksetzen. */
export function beginTownFrame(ratio) {
  dpr = ratio || 1;
  spriteFrame(dpr);
}

const tallOf = (ck, lv) => TOWN_TALL[ck]?.[lv] ?? 40;

/** Höhe (Weltpixel) über dem höchsten Teil, für das Schild darüber (auch zusammengelegte Grundstücke pw × ph). */
export function townLift(ck, level, pw = 1, ph = 1) {
  const lv = clampLv(level);
  const area = pw * ph;
  if (area > 1) {
    if (ck === 'com') {
      if (area >= 32) return [0, 44, 54, 64][lv];
      if (area >= 16) return [0, 38, 48, 58][lv];
      if (area >= 4) return [0, 30, 64, 140][lv];
      return [0, 30, 54, 116][lv];
    }
    if (ck === 'res') return [0, 38, 50, 86][lv];
  }
  return tallOf(ck, lv) + 6;
}

/** Isometrisch: Gebäude b als Bild aus dem Zwischenspeicher (für jede Drehung dasselbe), Ankerpunkt = Zellmitte am Boden. */

void ball;
void coneRoof;
void WHITE;
