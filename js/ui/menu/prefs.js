// Gemerkte Einstellungen der Menüs (localStorage, jede Stelle mit try/catch: ohne Speicher gilt die Wahl nur für diese Sitzung):
// Schlüssel der Startmenü-Schalter und die Lese-/Schreibfunktionen (Ein/Aus, Auswahl, Karte, Bildauflösung „Leistung“).
// Exporte: *_KEY, deviceClass, readLowRes, writeLowRes, readShadows, writeShadows, readDetail, writeDetail, readFrameCap, writeFrameCap, readDof, writeDof, readShake, writeShake, readMapSel, writeMapSel, readFlag, writeFlag, readChoice, writeChoice.
import { BALANCE } from '../../data/balance.js';

const MAPSEL_KEY = 'frontline-kartenwahl';
export const MOOD_KEY = 'frontline-licht'; // Startmenü: Lichtstimmung (nur Optik)
export const WEATHER_KEY = 'frontline-wetter'; // Startmenü: Wetter aus, Zufall oder feste Jahreszeit
export const RESEARCH_KEY = 'frontline-forschung'; // Startmenü: Forschung an/aus
export const RIVER_KEY = 'frontline-fluss'; // Startmenü: Flüsse auf Zufallskarten an/aus
export const CONQUEST_KEY = 'frontline-eroberung'; // Startmenü: Modus Eroberung an/aus
export const TICKETS_KEY = 'frontline-tickets'; // Startmenü: Start-Tickets der Eroberung
export const OPP_KEY = 'frontline-gegner'; // Startmenü: Zahl der Computergegner (1 bis 3, nur Eroberung)
export const OPP_DIFF_KEY = 'frontline-ki-'; // + Nummer des Gegners: seine Schwierigkeit
export const BUILD_KEY = 'frontline-baugebiet'; // Startmenü: Baugebiet der Stadt an/aus (seit v5.78)
export const LOWRES_KEY = 'frontline-lowres'; // Start- und Pausenmenü: Bildauflösung „Leistung“ (1× statt bis 2×, nur Darstellung)
/**
 * Geräteklasse für die Standardwerte der Grafik: 'weak' (höchstens BALANCE.graphics.weak Kerne oder GB Speicher, oder ?device=weak),
 * 'phone' (grober Zeiger), sonst 'desktop'. ?device=weak|phone|desktop hat Vorrang (zum Prüfen).
 */
export function deviceClass() {
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('device');
  if (q === 'weak' || q === 'phone' || q === 'desktop') return q;
  const nav = typeof navigator === 'undefined' ? {} : navigator;
  const W = BALANCE.graphics.weak;
  if ((nav.hardwareConcurrency && nav.hardwareConcurrency <= W.cores) || (nav.deviceMemory && nav.deviceMemory <= W.memoryGB)) return 'weak';
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return coarse ? 'phone' : 'desktop';
}
/**
 * Bildauflösung „Leistung“ an? URL ?lowres=1 bzw. ?lowres=0 hat Vorrang (zum Prüfen), sonst die gemerkte Wahl, sonst an auf schwachen
 * Geräten (deviceClass).
 */
export function readLowRes() {
  const q = new URLSearchParams(location.search);
  if (q.has('lowres')) return q.get('lowres') === '1';
  return readFlag(LOWRES_KEY, deviceClass() === 'weak');
}
/** Bildauflösung merken (Startmenü und Pausenmenü). */
export function writeLowRes(on) {
  writeFlag(LOWRES_KEY, on);
}
export const SHADOW_KEY = 'frontline-schatten3d'; // Pausenmenü: Schatten der Ansicht 3D ('off' | 'mid' | 'high', nur Darstellung)
/** Stufe aus URL-Parameter `param` (Vorrang, zum Prüfen), sonst gemerkt unter `key`, sonst cfg[deviceClass()]; gültig: cfg.levels. */
function readLevel(param, key, cfg) {
  const ok = (v) => v in cfg.levels;
  const q = new URLSearchParams(location.search).get(param);
  if (q && ok(q)) return q;
  try {
    const v = localStorage.getItem(key);
    if (v && ok(v)) return v;
  } catch {
    // ohne Speicher: Standard
  }
  return cfg[deviceClass()];
}
/**
 * Schattenstufe der Ansicht 3D: URL ?shadows=off|mid|high hat Vorrang (zum Prüfen), sonst die gemerkte Wahl, sonst je Geräteklasse
 * BALANCE.shadows3d.weak, .phone bzw. .desktop.
 */
export function readShadows() {
  return readLevel('shadows', SHADOW_KEY, BALANCE.shadows3d);
}
/** Schattenstufe merken (Pausenmenü). */
export function writeShadows(level) {
  writeChoice(SHADOW_KEY, level);
}
export const DETAIL_KEY = 'frontline-detail3d'; // Pausenmenü: Detail der Ansicht 3D ('low' | 'mid' | 'high', nur Darstellung)
/** Detailstufe der Ansicht 3D: ?detail=low|mid|high, sonst gemerkt, sonst je Geräteklasse (BALANCE.detail3d). */
export function readDetail() {
  return readLevel('detail', DETAIL_KEY, BALANCE.detail3d);
}
/** Detailstufe merken (Pausenmenü). */
export function writeDetail(level) {
  writeChoice(DETAIL_KEY, level);
}
export const DOF_KEY = 'frontline-tiefenschaerfe'; // Pausenmenü: Tiefenschärfe (Tilt-Shift) an/aus (nur Darstellung, wirkt nur auf Detail Hoch)
/** Tiefenschärfe (Tilt-Shift): ?dof=0|1 hat Vorrang (zum Prüfen), sonst gemerkt, sonst an. */
export function readDof() {
  const q = new URLSearchParams(location.search).get('dof');
  if (q === '0' || q === '1') return q === '1';
  return readFlag(DOF_KEY, true);
}
/** Tiefenschärfe merken (Pausenmenü). */
export function writeDof(on) {
  writeFlag(DOF_KEY, on);
}
export const SHAKE_KEY = 'frontline-wackeln'; // Pausenmenü: Bildschirmwackeln bei großen Einschlägen an/aus (nur Darstellung)
/** Bildschirmwackeln: ?shake=0|1 hat Vorrang (zum Prüfen), sonst gemerkt, sonst aus bei prefers-reduced-motion, sonst an. */
export function readShake() {
  const q = new URLSearchParams(location.search).get('shake');
  if (q === '0' || q === '1') return q === '1';
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return readFlag(SHAKE_KEY, !reduced);
}
/** Bildschirmwackeln merken (Pausenmenü). */
export function writeShake(on) {
  writeFlag(SHAKE_KEY, on);
}
export const FPS_KEY = 'frontline-bildrate'; // Pausenmenü: Bildrate ('30' | '60' | 'off', nur Darstellung)
/** Bildrate: ?fps=30|60|off, sonst gemerkt, sonst je Geräteklasse (BALANCE.frameCap). */
export function readFrameCap() {
  return readLevel('fps', FPS_KEY, BALANCE.frameCap);
}
/** Bildrate merken (Pausenmenü). */
export function writeFrameCap(level) {
  writeChoice(FPS_KEY, level);
}
export function readMapSel() {
  try {
    return localStorage.getItem(MAPSEL_KEY) || 'random';
  } catch {
    return 'random';
  }
}
/** Ein/Aus-Einstellung des Startmenüs (gemerkt). */
export function readFlag(key, dflt) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? dflt : v === '1';
  } catch {
    return dflt;
  }
}
export function writeFlag(key, on) {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    /* ohne Speicher: gilt nur für diese Sitzung */
  }
}
/** Gemerkte Auswahl des Startmenüs (eine von `allowed`, sonst dflt). */
export function readChoice(key, allowed, dflt) {
  try {
    const v = localStorage.getItem(key);
    return allowed.includes(v) ? v : dflt;
  } catch {
    return dflt;
  }
}
export function writeChoice(key, v) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* ohne Speicher: gilt nur für diese Sitzung */
  }
}
export function writeMapSel(v) {
  try {
    localStorage.setItem(MAPSEL_KEY, v);
  } catch {
    /* ohne Speicher: gilt nur für diese Sitzung */
  }
}
