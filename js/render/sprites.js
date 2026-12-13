// Prozedurale Zeichnung von oben (docs/archiv/verlauf.md §5 render/sprites.js). Alle Funktionen zeichnen in Weltkoordinaten;
// der Renderer setzt die Kamera-Transformation. `zoom` dient nur dazu, Linien und Schrift bildschirmstabil zu halten.
import { drawGauge, drawStarMark } from './marks.js';
import { rgbOf } from './color.js';
import { BALANCE } from '../data/balance.js';
const OUTLINE = 'rgba(0,0,0,0.65)';

/** Farbe abdunkeln (f = 0 unverändert, 1 schwarz). */
export function shade(hex, f) {
  const [r, g, b] = rgbOf(hex).map((c) => Math.round(c * (1 - f)));
  return `rgb(${r},${g},${b})`;
}

/** Farbe aufhellen (f = 0 unverändert, 1 weiß). */
export function tint(hex, f) {
  const [r, g, b] = rgbOf(hex).map((c) => Math.round(c + (255 - c) * f));
  return `rgb(${r},${g},${b})`;
}

/** Hex-Farbe mit Alpha als rgba-String. */
export function hexA(hex, a) {
  const [r, g, b] = rgbOf(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Farbe für Lebensbalken: grün, gelb, rot. */
export function hpColor(frac) {
  return frac > 0.6 ? '#6fd16a' : frac > 0.3 ? '#e7c24a' : '#e5484d';
}

/** Text in Weltkoordinaten, Schriftgröße in Bildschirm-Pixeln (px), verkleinert bei Bedarf auf maxW. */
export function fitText(ctx, text, x, y, px, zoom, maxW = Infinity) {
  const z = zoom || 1;
  let size = px / z;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width;
  if (w > maxW) {
    size *= maxW / w;
    ctx.font = `700 ${size}px system-ui, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

/** Lebensbalken (Welt-Maße). frac 0..1; px = Weltlänge eines Bildschirmpixels, ticks = Viertel zeigen (gemalt seit v5.52, marks.js). */
export function drawBar(ctx, x, y, w, h, frac, color, px = h / 3, ticks = false) {
  drawGauge(ctx, x, y, w, h, frac, color, px, ticks);
}

/**
 * Einheit von oben. u: Entity; color: Teamfarbe; aim: Zielwinkel (Turm/Waffe), sonst Fahrtrichtung.
 */

/** Umriss einer F-16 von oben (Nase bei +x): Rumpf, Deltaflügel, Höhenleitwerk. */

/** Kampfflugzeug von oben: Schatten (in der Luft weit versetzt, abgestellt dicht darunter), Umriss in Teamfarbe, Kanzel, Düse. */

/** Hubschrauber von oben: Schatten, Rumpf, Heckausleger, drehende Rotoren. */

/**
 * Gebäude: fertig (Team-Plate mit Kürzel), im Bau (gestrichelt, Gerüst, Fortschrittsbalken),
 * Mauer (grauer Block), Tor (grauer Block mit Teamstreifen). Dunkelt sich mit Schaden ab,
 * Fertigungsbalken unter dem Gebäude. pic = das Gebäude ist schon als Bild gemalt (milbuild.js, seit v5.21):
 * dann nur die Anzeigen darüber (Baufortschritt, Besatzung des Turms, Bohrer, Fertigung).
 */
/**
 * Einheit als Symbol (Detailstufe beim Herauszoomen, render/layers/core.js LOD_ZOOM): Form-Code des Teams in Teamfarbe mit dunklem Rand
 * (art-direction §4: Blau ▲ Dreieck, Rot ◆ Raute, Grün ■ Quadrat, Gelb ● Kreis; so bleiben die Teams auch rein grau unterscheidbar).
 * Ein dunkler Strich von der Mitte nach vorn zeigt die Fahrtrichtung, Luftfahrzeuge tragen zusätzlich einen Flügelstrich.
 * (x, y, a) in Zeichenkoordinaten (Welt oder Bildschirm), k = Bildschirmpixel je Zeicheneinheit; die Größe ist fest SYMBOL_PX
 * Bildschirmpixel, damit das Zeichen auch weit draußen lesbar bleibt. Ohne team (neutral, Tiere): Keil wie früher.
 */
const SYMBOL_PX = 5;
const SYMBOL_RIM = BALANCE.teamMark.rim; // dunkler Kontrastrand (art-direction §4)
/** Pfad des Form-Codes (Mitte 0, 0, Länge s nach vorn +x): 0 Dreieck, 1 Raute, 2 Quadrat, 3 Kreis, sonst Keil. */
function symbolPath(ctx, team, s) {
  ctx.beginPath();
  if (team === 0) {
    ctx.moveTo(s * 1.1, 0);
    ctx.lineTo(-s * 0.8, s * 0.9);
    ctx.lineTo(-s * 0.8, -s * 0.9);
  } else if (team === 1) {
    ctx.moveTo(s * 1.1, 0);
    ctx.lineTo(0, s * 0.9);
    ctx.lineTo(-s * 1.1, 0);
    ctx.lineTo(0, -s * 0.9);
  } else if (team === 2) {
    ctx.rect(-s * 0.85, -s * 0.85, s * 1.7, s * 1.7);
  } else if (team === 3) {
    ctx.arc(0, 0, s * 0.95, 0, Math.PI * 2);
  } else {
    ctx.moveTo(s, 0);
    ctx.lineTo(-s * 0.9, s * 0.85);
    ctx.lineTo(-s * 0.35, 0);
    ctx.lineTo(-s * 0.9, -s * 0.85);
  }
  ctx.closePath();
}
export function drawUnitSymbol(ctx, x, y, a, color, k, air = false, team = -1) {
  const s = SYMBOL_PX / k;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  symbolPath(ctx, team, air ? s * 1.15 : s);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(232,236,228,0.5)'; // schmaler heller Saum außen: der dunkle Rand bleibt auf dunklem Boden und nachts lesbar
  ctx.lineWidth = 3.4 / k;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = SYMBOL_RIM;
  ctx.lineWidth = 1.4 / k;
  ctx.lineJoin = 'round';
  ctx.stroke();
  if (team >= 0 && team <= 3) {
    ctx.beginPath(); // Fahrtrichtung
    ctx.moveTo(0, 0);
    ctx.lineTo(s * 1.05, 0);
    if (air) {
      ctx.moveTo(-s * 0.1, -s * 1.55); // Flügel
      ctx.lineTo(-s * 0.1, s * 1.55);
    }
    ctx.lineWidth = 1.2 / k;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

const CRATE_COLOR = '#66713c'; // Versorgungskiste: olivgrünes Holz
export const CRATE_MARK = '#e8b830'; // Markierung (Gurtschloss, Minimap)

/**
 * Versorgungskiste von oben: olivgrüne Kiste (Kantenlänge s) mit zwei Gurten und gelbem Schloss; glow = liegt am Boden
 * (pulsierender Schimmer, damit man sie findet).
 */
export function drawCrate(ctx, x, y, s = 16, zoom = 1, glow = 0) {
  const z = zoom || 1;
  const h = s / 2;
  ctx.save();
  if (glow > 0) {
    ctx.fillStyle = hexA(CRATE_MARK, 0.18 * glow);
    ctx.beginPath();
    ctx.arc(x, y, s * 1.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x - h + 2, y - h + 2.5, s, s);
  ctx.fillStyle = CRATE_COLOR;
  ctx.fillRect(x - h, y - h, s, s);
  ctx.fillStyle = tint(CRATE_COLOR, 0.18);
  ctx.fillRect(x - h + 2, y - h + 2, s - 4, s - 4);
  ctx.strokeStyle = shade(CRATE_COLOR, 0.45);
  ctx.lineWidth = Math.max(1, s * 0.12);
  ctx.beginPath();
  ctx.moveTo(x - h * 0.4, y - h);
  ctx.lineTo(x - h * 0.4, y + h);
  ctx.moveTo(x + h * 0.4, y - h);
  ctx.lineTo(x + h * 0.4, y + h);
  ctx.stroke();
  ctx.fillStyle = CRATE_MARK;
  ctx.fillRect(x - s * 0.12, y - s * 0.12, s * 0.24, s * 0.24);
  ctx.lineWidth = 1.2 / z;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(x - h, y - h, s, s);
  ctx.restore();
}

/** Goldener Stern (Kommandeur) mit Mittelpunkt (x, y), Radius r (Welt-Maße); gemalt seit v5.52 (marks.js). */
export function drawStar(ctx, x, y, r, zoom = 1) {
  drawStarMark(ctx, x, y, r, zoom);
}

// Granaten, Effekte, Rauch, Feuer, Krater und Trümmer: fx.js (seit v5.34)

// ---- Tiere -------------------------------------------------------------------------------

/**
 * Tier in der Seitenansicht (isometrisch, Bildschirmkoordinaten): Fußpunkt (x, y), k = Maßstab (Zoom), right = Blick nach rechts.
 * Beine schwingen mit dem zurückgelegten Weg; Rehe mit Hals, Kopf und Ohren, Wildschweine tief und breit mit Rüssel.
 */
