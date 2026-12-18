// Ton (PRD §14): alle Geräusche werden mit WebAudio selbst erzeugt (Rauschen und Schwingungen), es gibt keine Audiodateien
// und damit keine Lizenzfragen; offline sofort da. Schwere Rohrwaffen rechnet `gunshots.js` beim Aufbau einmal vor. Das Browser-Modul liest Effekte, Meldungen, Wetter und Einheiten.
// Ein Schalter (HUD, Taste F2, Startmenü) schaltet alles ein oder aus.

import { makeRng } from '../core/rng.js';
import { MIX, NodeBudget } from './mix.js';
import { cityPresence } from './engine-scene.js';
import { Music, BATTLE_TYPES } from './music.js';
import { Engines } from './engines.js';
import { gunshotBuffers } from './gunshots.js';
import { BALANCE } from '../data/balance.js';
import { jetAlt } from '../game/aircraft.js';

export const SOUND_KEY = 'frontline-ton';
/** Lautstärke-Regler in Prozent (0–100) im Speicher: 'sfx' Geräusche, 'music' Musik (seit v5.68). */
const LEVEL_KEYS = { sfx: 'frontline-ton-laut', music: 'frontline-musik-laut' };
const LEVEL_DEFAULT = MIX.defaults;
const NEAR_OWN = 240; // Weltpunkte: Kampf nahe eigenen Einheiten oder Gebäuden zählt für die Musik auch außerhalb des Bilds

/** Lautstärke-Regler 0–1 aus dem Speicher (Standard: Geräusche 80 %, Musik 50 %). */
export function loadLevel(kind) {
  try {
    const raw = localStorage.getItem(LEVEL_KEYS[kind]);
    if (raw === null) return LEVEL_DEFAULT[kind];
    const v = Number(raw);
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v / 100)) : LEVEL_DEFAULT[kind];
  } catch {
    return LEVEL_DEFAULT[kind];
  }
}
/** Regler 0–1 speichern (als Prozent). */
export function saveLevel(kind, v) {
  try {
    localStorage.setItem(LEVEL_KEYS[kind], String(Math.round(Math.min(1, Math.max(0, v)) * 100)));
  } catch {
    /* ohne Speicher: gilt nur für diese Sitzung */
  }
}

/** Ton an/aus aus dem Speicher (Standard an). */
function loadSoundOn() {
  try {
    const v = localStorage.getItem(SOUND_KEY);
    return v === null ? true : v === '1';
  } catch {
    return true;
  }
}
function saveSoundOn(on) {
  try {
    localStorage.setItem(SOUND_KEY, on ? '1' : '0');
  } catch {
    /* ohne Speicher: gilt nur für diese Sitzung */
  }
}

const AMBIENCE_EVERY = 0.25; // s zwischen zwei Wetterberechnungen
const ENGINES_EVERY = 0.08; // s zwischen zwei räumlichen Fahrzeugmischungen
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rnd = makeRng(0x534e44).range; // eigener Zufallsstrom, verändert keine Spielstände
const MOODS = {
  morning: { bird: 1, cricket: 0, wind: 0.7, city: 0.65 },
  day: { bird: 0.72, cricket: 0, wind: 1, city: 1 },
  evening: { bird: 0.32, cricket: 0.5, wind: 0.75, city: 0.7 },
  night: { bird: 0, cricket: 1, wind: 0.55, city: 0.38 },
};

/** Kennlinie des Ausgangs: bis 0,8 unverändert, darüber weich gegen 1 statt hartem Übersteuern. */
function softClipCurve(n = 1025) {
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const m = Math.abs(x);
    curve[i] = Math.sign(x) * (m <= 0.8 ? m : 0.8 + 0.2 * Math.tanh((m - 0.8) / 0.2));
  }
  return curve;
}

/** Kurzer MG-Schlag mit einem metallischen Ausklang. */
function mountedMg(a, t, d, snapHz, bodyHz) {
  const r = a.rv();
  a.noise(t, 0.058, { type: 'bandpass', f0: snapHz * r, f1: snapHz * 0.43, q: 0.72, gain: 0.72, atk: 0.0015, dest: d });
  a.tone(t, 0.075, { f0: bodyHz * r, f1: bodyHz * 0.42, gain: 0.48, atk: 0.002, dest: d });
  a.noise(t + 0.017, 0.041, { type: 'bandpass', f0: snapHz * 1.48 * r, f1: snapHz * 0.79, q: 1.6, gain: 0.23, dest: d });
}

/**
 * Geräusche: Name → { gap (kleinster Abstand gleicher Geräusche in s), play(sound, t, dest) }.
 * dest ist der Ausgang mit Lautstärke und Stereo-Position; t die Startzeit im AudioContext.
 */
const SFX = {
  rifle: {
    gap: 0.04,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.038, { type: 'highpass', f0: 2300 * r, f1: 1250, q: 0.65, gain: 0.63, atk: 0.001, dest: d });
      a.noise(t, 0.093, { type: 'bandpass', f0: 1370 * r, f1: 510, q: 0.8, gain: 0.69, atk: 0.0018, dest: d });
      a.tone(t, 0.065, { f0: 190 * r, f1: 82, gain: 0.35, atk: 0.0016, dest: d });
    },
  },
  smg: {
    gap: 0.04,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.06, { type: 'bandpass', f0: 3200 * r, f1: 1600, q: 0.8, gain: 0.6, dest: d });
      a.tone(t, 0.05, { f0: 230 * r, f1: 90, gain: 0.4, dest: d });
    },
  },
  mg: {
    gap: 0.05,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.08, { type: 'bandpass', f0: 1900 * r, f1: 700, q: 0.6, gain: 0.8, dest: d });
      a.tone(t, 0.09, { f0: 140 * r, f1: 55, gain: 0.7, dest: d });
    },
  },
  tankMg: {
    gap: 0.05,
    play(a, t, d) { mountedMg(a, t, d, 1600, 144); },
  },
  ifvMg: {
    gap: 0.05,
    play(a, t, d) { mountedMg(a, t, d, 2350, 178); },
  },
  sniper: {
    gap: 0.2,
    play(a, t, d) {
      a.noise(t, 0.22, { type: 'highpass', f0: 900, f1: 400, q: 0.5, gain: 0.8, dest: d });
      a.tone(t, 0.35, { f0: 100, f1: 38, gain: 0.9, dest: d });
      a.noise(t + 0.22, 0.4, { type: 'lowpass', f0: 1400, f1: 300, q: 0.5, gain: 0.25, dest: d }); // Echo
    },
  },
  cannon: {
    gap: 0.08,
    play(a, t, d) {
      a.noise(t, 0.4, { type: 'lowpass', f0: 2200, f1: 160, q: 0.6, gain: 1, dest: d });
      a.tone(t, 0.45, { f0: 105, f1: 32, gain: 1, dest: d });
      a.noise(t, 0.05, { type: 'highpass', f0: 2000, q: 0.5, gain: 0.5, dest: d });
    },
  },
  // Hauptkanone des Kampfpanzers und 30-mm-Maschinenkanone des Schützenpanzers: vorberechnete Varianten (gunshots.js);
  // `punch` drückt die übrigen Geräusche kurz weg, damit der Schuss nahe der Kamera durchschlägt.
  tankCannon: {
    gap: 0.1, dur: 0.9, punch: MIX.punch.tankCannon,
    play(a, t, d) { a.sample(t, 'tankCannon', d, 0.95, 1.05); },
  },
  ifvCannon: {
    gap: 0.1, dur: 0.45, punch: MIX.punch.ifvCannon,
    play(a, t, d) { a.sample(t, 'ifvCannon', d, 0.96, 1.04); },
  },
  grenade: {
    gap: 0.085,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.075, { type: 'bandpass', f0: 1670 * r, f1: 680, q: 0.75, gain: 0.69, atk: 0.0015, dest: d });
      a.tone(t, 0.153, { f0: 142 * r, f1: 58, gain: 0.59, atk: 0.003, dest: d });
      a.noise(t + 0.021, 0.165, { type: 'lowpass', f0: 790 * r, f1: 240, q: 0.65, gain: 0.44, atk: 0.006, dest: d });
    },
  },
  rpg: {
    gap: 0.12,
    play(a, t, d) {
      a.noise(t, 0.5, { type: 'bandpass', f0: 500, f1: 2600, q: 0.9, gain: 0.7, atk: 0.12, dest: d });
      a.tone(t, 0.14, { f0: 120, f1: 50, gain: 0.7, dest: d });
    },
  },
  rocket: {
    gap: 0.12,
    play(a, t, d) {
      a.noise(t, 0.7, { type: 'bandpass', f0: 400, f1: 3200, q: 0.8, gain: 0.8, atk: 0.15, dest: d });
      a.tone(t, 0.2, { f0: 110, f1: 45, gain: 0.7, dest: d });
    },
  },
  flare: {
    gap: 0.1,
    play(a, t, d) {
      a.noise(t, 0.35, { type: 'highpass', f0: 3000, f1: 1800, q: 0.7, gain: 0.6, dest: d }); // Zischen des Täuschkörpers
      a.tone(t, 0.05, { f0: 520, f1: 260, gain: 0.3, dest: d }); // Ausstoß
    },
  },
  flak: {
    gap: 0.08,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.12, { type: 'bandpass', f0: 1500 * r, f1: 600, q: 1.2, gain: 0.8, dest: d });
      a.tone(t, 0.1, { type: 'square', f0: 260 * r, f1: 90, gain: 0.25, dest: d });
    },
  },
  sam: {
    gap: 0.3,
    play(a, t, d) {
      a.noise(t, 1.1, { type: 'bandpass', f0: 300, f1: 2800, q: 0.7, gain: 0.8, atk: 0.3, dest: d });
      a.tone(t, 0.3, { f0: 90, f1: 40, gain: 0.7, dest: d });
    },
  },
  base: {
    gap: 0.05,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.08, { type: 'bandpass', f0: 2200 * r, f1: 1000, q: 0.7, gain: 0.7, dest: d });
      a.tone(t, 0.06, { f0: 170 * r, f1: 70, gain: 0.5, dest: d });
    },
  },
  mortar: {
    gap: 0.15,
    play(a, t, d) {
      a.tone(t, 0.3, { f0: 85, f1: 30, gain: 1, dest: d });
      a.noise(t, 0.3, { type: 'lowpass', f0: 700, f1: 120, q: 0.7, gain: 0.8, dest: d });
      a.tone(t + 0.08, 0.25, { f0: 700, f1: 260, gain: 0.18, dest: d }); // Heulen der Granate
    },
  },
  // Panzerhaubitze (155 mm): wuchtiger Mündungsriss, tiefer Druckschlag, Rohrklang und langes Tal-Echo
  howitzerShot: {
    gap: 0.14, dur: 0.9,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.075, { type: 'highpass', f0: 1380 * r, f1: 520, q: 0.6, gain: 0.72, atk: 0.001, dest: d });
      a.noise(t, 0.68, { type: 'lowpass', f0: 1520 * r, f1: 105, q: 0.66, gain: 0.94, atk: 0.0025, dest: d });
      a.tone(t, 0.56, { f0: 82 * r, f1: 24, gain: 0.84, atk: 0.004, dest: d });
      a.tone(t + 0.015, 0.19, { type: 'triangle', f0: 156 * r, f1: 48, gain: 0.22, atk: 0.003, dest: d }); // Verschluss-/Rohrstoß
      a.noise(t + 0.045, 0.22, { type: 'bandpass', f0: 860 * r, f1: 360, q: 2.1, gain: 0.16, atk: 0.008, dest: d });
      a.noise(t + 0.14, 1.05, { type: 'bandpass', f0: 440 * r, f1: 98, q: 0.54, gain: 0.42, atk: 0.038, dest: d }); // Artillerie-Nachhall
    },
  },
  // Endanflug einer 155-mm-Artilleriegranate: anschwellendes Luftstrom-Pfeifen bis zum Aufschlag
  howitzerIncoming: {
    gap: 0.26, dur: 0.37,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.37, { type: 'bandpass', f0: 1550 * r, f1: 520, q: 1.7, gain: 0.48, atk: 0.29, dest: d });
      a.tone(t, 0.36, { f0: 980 * r, f1: 390, gain: 0.18, atk: 0.28, dest: d });
    },
  },
  // Raketenwerferfahrzeug (MLRS 227 mm): Zündstoß im Werferrohr, reißendes Feststoff-Fauchen und tiefes Schubgrollen
  mlrsShot: {
    gap: 0.14, dur: 0.7,
    play(a, t, d) {
      const r = a.rv();
      a.tone(t, 0.12, { type: 'triangle', f0: 148 * r, f1: 48, gain: 0.58, atk: 0.002, dest: d }); // Zündstoß
      a.noise(t, 0.055, { type: 'bandpass', f0: 1850 * r, f1: 780, q: 1.8, gain: 0.54, atk: 0.0015, dest: d }); // Werferrohr-Klack
      a.noise(t + 0.015, 0.68, { type: 'bandpass', f0: 360 * r, f1: 2600 * r, q: 0.72, gain: 0.88, atk: 0.075, dest: d }); // Raketenfauchen
      a.noise(t + 0.02, 0.54, { type: 'highpass', f0: 2600 * r, f1: 1250, q: 0.6, gain: 0.44, atk: 0.045, dest: d }); // heißes Treibstoffprasseln
      a.noise(t + 0.01, 0.74, { type: 'lowpass', f0: 540 * r, f1: 135, q: 0.56, gain: 0.7, atk: 0.055, dest: d }); // Schubgrollen
    },
  },
  // Endanflug einer 227-mm-Rakete: kurzes, scharfes Heranzischen vor dem Einschlag
  mlrsIncoming: {
    gap: 0.18, dur: 0.27,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.27, { type: 'bandpass', f0: 2200 * r, f1: 620, q: 1.35, gain: 0.46, atk: 0.21, dest: d });
      a.tone(t, 0.25, { f0: 1240 * r, f1: 460, gain: 0.14, atk: 0.19, dest: d });
    },
  },
  // Explosionen: klein (Treffer einer Panzerabwehrwaffe), mittel (Fahrzeug), groß (Einschlag, Gebäude), Artillerie & MLRS
  boomS: {
    gap: 0.06, dur: 0.35,
    play(a, t, d) {
      a.noise(t, 0.3, { type: 'lowpass', f0: 2500, f1: 200, q: 0.6, gain: 0.9, dest: d });
      a.tone(t, 0.3, { f0: 95, f1: 35, gain: 0.8, dest: d });
    },
  },
  boomM: {
    gap: 0.08, dur: 0.65,
    play(a, t, d) {
      a.noise(t, 0.6, { type: 'lowpass', f0: 2200, f1: 150, q: 0.6, gain: 1, dest: d });
      a.tone(t, 0.6, { f0: 80, f1: 26, gain: 1, dest: d });
      a.noise(t, 0.08, { type: 'highpass', f0: 2500, q: 0.5, gain: 0.5, dest: d });
    },
  },
  boomL: {
    gap: 0.1,
    play(a, t, d) {
      a.noise(t, 1.0, { type: 'lowpass', f0: 1800, f1: 100, q: 0.6, gain: 1, dest: d });
      a.tone(t, 1.0, { f0: 65, f1: 22, gain: 1, dest: d });
      a.noise(t + 0.15, 0.7, { type: 'lowpass', f0: 600, f1: 90, q: 0.5, gain: 0.5, dest: d }); // Nachrollen
      a.noise(t, 0.1, { type: 'highpass', f0: 2500, q: 0.5, gain: 0.6, dest: d });
    },
  },
  // 155-mm-Artillerieeinschlag: harter Aufschlagriss, schwere Druckwelle, seismischer Tiefbass, Splitterauswurf und langes Grollen
  howitzerImpact: {
    gap: 0.12, dur: 1.2,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.095, { type: 'highpass', f0: 2200 * r, f1: 680, q: 0.58, gain: 0.82, atk: 0.001, dest: d }); // Aufschlagknall
      a.noise(t, 1.15, { type: 'lowpass', f0: 1950 * r, f1: 88, q: 0.62, gain: 1, atk: 0.002, dest: d }); // Sprengdruckwelle
      a.tone(t, 1.05, { f0: 74 * r, f1: 21, gain: 0.96, atk: 0.0025, dest: d }); // tiefer Bodenschlag
      a.noise(t + 0.055, 0.58, { type: 'bandpass', f0: 2700 * r, f1: 720, q: 0.95, gain: 0.36, atk: 0.025, dest: d }); // Splitter & Erdauswurf
      a.noise(t + 0.18, 1.25, { type: 'lowpass', f0: 540 * r, f1: 75, q: 0.52, gain: 0.54, atk: 0.06, dest: d }); // langes Nachrollen
    },
  },
  // 227-mm-MLRS-Einschlag: scharfer Überschall-Knall, bissige Sprengkopf-Detonation, Splitter-/Brandprasseln (straff für 12er-Salven)
  mlrsImpact: {
    gap: 0.11,
    play(a, t, d) {
      const r = a.rv();
      a.noise(t, 0.068, { type: 'highpass', f0: 2600 * r, f1: 920, q: 0.62, gain: 0.84, atk: 0.001, dest: d }); // scharfer Einschlagriss
      a.noise(t, 0.68, { type: 'lowpass', f0: 2450 * r, f1: 130, q: 0.65, gain: 0.94, atk: 0.002, dest: d }); // Sprengkopf-Druckwelle
      a.tone(t, 0.52, { f0: 94 * r, f1: 28, gain: 0.88, atk: 0.002, dest: d }); // straffer Tiefbass-Stoß
      a.noise(t + 0.035, 0.46, { type: 'bandpass', f0: 3400 * r, f1: 1050, q: 1.15, gain: 0.4, atk: 0.016, dest: d }); // Splitter- und Brandprasseln
      a.noise(t + 0.12, 0.72, { type: 'lowpass', f0: 580 * r, f1: 95, q: 0.55, gain: 0.44, atk: 0.03, dest: d }); // Nachrollen
    },
  },
  // Gefallene: Soldat, Fahrzeug (mit Explosion), Hubschrauber (mit Absturzpfeifen)
  dieInf: {
    gap: 0.07,
    play(a, t, d) {
      a.noise(t, 0.14, { type: 'lowpass', f0: 500, f1: 150, q: 0.6, gain: 0.6, dest: d });
      a.tone(t, 0.14, { f0: 150, f1: 60, gain: 0.5, dest: d });
    },
  },
  dieAir: {
    gap: 0.2,
    play(a, t, d) {
      a.tone(t, 0.9, { type: 'sawtooth', f0: 900, f1: 120, gain: 0.12, dest: d });
      SFX.boomM.play(a, t + 0.7, d);
    },
  },
  intercept: {
    gap: 0.1,
    play(a, t, d) {
      a.tone(t, 0.18, { f0: 2400, f1: 1300, gain: 0.5, dest: d });
      a.noise(t, 0.1, { type: 'highpass', f0: 4000, q: 0.5, gain: 0.3, dest: d });
    },
  },
  bird: {
    gap: 2,
    play(a, t, d) {
      const f = rnd(1450, 2050);
      a.tone(t, 0.115, { f0: f, f1: f * 1.55, atk: 0.025, dest: d });
      a.tone(t + 0.145, 0.18, { f0: f * 1.38, f1: f * 0.89, gain: 0.7, atk: 0.035, dest: d });
    },
  },
  cricket: {
    gap: 1,
    play(a, t, d) {
      const f = rnd(3850, 4300);
      for (let i = 0; i < 4; i++) a.tone(t + i * 0.055, 0.043, { f0: f, f1: f * 1.04, atk: 0.012, dest: d });
    },
  },
  // Meldungen und Oberfläche (ohne Ort)
  radio: {
    gap: MIX.radioGap,
    play(a, t, d) {
      a.noise(t, 0.026, { type: 'highpass', f0: 1750, gain: 0.55, atk: 0.001, dest: d });
      a.noise(t, 0.29, { type: 'bandpass', f0: 2150, f1: 1350, gain: 0.65, atk: 0.03, dest: d });
      a.tone(t + 0.06, 0.13, { f0: 1060, gain: 0.33, atk: 0.012, dest: d });
    },
  },
  click: {
    gap: 0.05,
    play(a, t, d) {
      a.tone(t, 0.04, { type: 'square', f0: 900, f1: 600, gain: 0.3, dest: d });
    },
  },
  order: {
    gap: 0.12,
    play(a, t, d) {
      a.tone(t, 0.07, { type: 'triangle', f0: 520, f1: 780, gain: 0.5, dest: d });
    },
  },
  ready: {
    gap: 0.3,
    play(a, t, d) {
      a.tone(t, 0.14, { type: 'triangle', f0: 660, gain: 0.6, dest: d });
      a.tone(t + 0.12, 0.22, { type: 'triangle', f0: 880, gain: 0.6, dest: d });
    },
  },
  built: {
    gap: 0.3,
    play(a, t, d) {
      a.tone(t, 0.1, { f0: 120, f1: 70, gain: 0.8, dest: d });
      a.noise(t, 0.08, { type: 'bandpass', f0: 1800, q: 1.5, gain: 0.4, dest: d });
      a.tone(t + 0.12, 0.3, { type: 'triangle', f0: 523, gain: 0.5, dest: d });
      a.tone(t + 0.2, 0.3, { type: 'triangle', f0: 784, gain: 0.5, dest: d });
    },
  },
  alarm: {
    gap: 3,
    play(a, t, d) {
      for (let i = 0; i < 3; i++) {
        a.tone(t + i * 0.28, 0.14, { type: 'triangle', f0: 620, gain: 0.5, dest: d });
        a.tone(t + i * 0.28 + 0.14, 0.14, { type: 'triangle', f0: 830, gain: 0.5, dest: d });
      }
    },
  },
  coin: {
    gap: 0.4,
    play(a, t, d) {
      a.tone(t, 0.07, { f0: 1320, gain: 0.5, dest: d });
      a.tone(t + 0.06, 0.2, { f0: 1760, gain: 0.5, dest: d });
    },
  },
  note: {
    gap: 0.5,
    play(a, t, d) {
      a.tone(t, 0.1, { f0: 740, gain: 0.5, dest: d });
    },
  },
  win: {
    gap: 0,
    play(a, t, d) {
      [523, 659, 784, 1047].forEach((f, i) => a.tone(t + i * 0.16, 0.5, { type: 'triangle', f0: f, gain: 0.6, atk: 0.02, dest: d }));
    },
  },
  lose: {
    gap: 0,
    play(a, t, d) {
      [392, 349, 311, 233].forEach((f, i) => a.tone(t + i * 0.28, 0.6, { type: 'sawtooth', f0: f, gain: 0.18, atk: 0.03, dest: d }));
    },
  },
  thunder: {
    gap: 5,
    play(a, t, d) {
      a.noise(t, 2.2, { type: 'lowpass', f0: 500, f1: 70, q: 0.5, gain: 1, atk: 0.25, dest: d });
      a.noise(t + 0.9, 1.6, { type: 'lowpass', f0: 300, f1: 60, q: 0.5, gain: 0.7, atk: 0.2, dest: d });
    },
  },
};

/** Explosion je Hinweis des Effekts (game.effects[].snd): Treffer einer Panzerabwehrwaffe klein, alles andere (Einschlag, Gebäude) groß. */
const EXPLOSION = { hit: 'boomS' };
/** Endanflug-Klang je Einschlags-Klangvariante (game.projectiles[].impactSound) und Vorlaufzeit in s bis zum Aufschlag. */
const INCOMING = {
  howitzerImpact: { sfx: 'howitzerIncoming', lead: 0.36 },
  mlrsImpact: { sfx: 'mlrsIncoming', lead: 0.26 },
};
/** Todesgeräusch je Rüstungsklasse; Soldaten leise, Fahrzeuge mit Explosion, Hubschrauber mit Absturz. */
const DEATH = { inf: 'dieInf', light: 'boomM', heavy: 'boomL', air: 'dieAir' };
/** Polyphonie-Kategorien für Gefechtsgeräusche: begrenzt gleichzeitige Stimmen je Klasse, damit der Mix in großen Schlachten klar bleibt. */
const CATEGORY = {
  boomS: 'explosion', boomM: 'explosion', boomL: 'explosion', howitzerImpact: 'explosion', mlrsImpact: 'explosion', dieAir: 'explosion',
  rifle: 'rapid', smg: 'rapid', mg: 'rapid', tankMg: 'rapid', ifvMg: 'rapid', flak: 'rapid', base: 'rapid',
  cannon: 'heavy', tankCannon: 'heavy', ifvCannon: 'heavy', grenade: 'heavy', rpg: 'heavy', rocket: 'heavy', sam: 'heavy', mortar: 'heavy', howitzerShot: 'heavy', mlrsShot: 'heavy', sniper: 'heavy',
};
const CAT_LIMIT = { explosion: 5, rapid: 6, heavy: 6 };
const CAT_HOLD = { explosion: 0.9, rapid: 0.14, heavy: 0.55 };

export class Sound {
  /** `ctx`: nur für Tests (fertiger AudioContext, z. B. OfflineAudioContext). */
  constructor({ ctx = null } = {}) {
    this.on = loadSoundOn();
    this.levels = { sfx: loadLevel('sfx'), music: loadLevel('music') };
    this.ctx = ctx;
    this.budget = new NodeBudget();
    this.master = null;
    this.worldFilter = null;
    this.music = null;
    this.noiseBuf = null;
    this.shots = null;
    this.duck = null;
    this.punchFilter = null;
    this.amb = null;
    this.engines = null;
    this.game = null;
    this.camera = null;
    this.team = 0;
    this.seen = new WeakSet();
    this.busNodes = new WeakMap();
    this.lastAt = {};
    this.active = [];
    this.held = false;
    this.ambIn = 0;
    this.enginesIn = 0;
    this.thunderIn = 30;
    this.supported = !!ctx || typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
    if (ctx) this.build();
  }

  // ---- Lebenslauf --------------------------------------------------------------------

  /** Muss aus einer Nutzergeste kommen (Tippen, Taste): erzeugt den AudioContext und weckt ihn auf. */
  unlock() {
    if (!this.supported) return;
    if (this.ctx?.state === 'closed') this.ctx = null; // vom System geschlossen (Android): neu anlegen
    if (!this.ctx && this.on) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.build();
      } catch {
        this.supported = false;
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.on && this.ctx.state !== 'running') this.ctx.resume?.().catch?.(() => {});
  }

  /** Spiel anbinden (Kamera für Stereo-Position und Entfernung). */
  attach(game, camera, team, mood = null) {
    this.mood = MOODS[mood] ?? MOODS.day;
    this.wildlifeAt = (this.ctx?.currentTime ?? 0) + rnd(2, 5);
    this.stopAmbience(true);
    this.held = false;
    this.game = game;
    this.camera = camera;
    this.team = team;
    this.seen = new WeakSet();
    this.lastAt = {};
    this.active = [];
    this.thunderIn = rnd(15, 45);
    this.levels = { sfx: loadLevel('sfx'), music: loadLevel('music') };
    this.applyLevels();
    this.music?.reset();
    this.setOn(loadSoundOn());
  }

  detach() {
    this.game = null;
    this.camera = null;
    this.stopAmbience(true);
    this.music?.silence();
  }

  setOn(on, save = false) {
    this.on = !!on;
    if (save) saveSoundOn(this.on);
    if (this.on) this.unlock();
    else {
      this.stopAmbience(true);
      this.music?.silence();
      this.ctx?.suspend?.().catch?.(() => {});
    }
  }

  /** Lautstärke-Regler 0–1: 'sfx' Geräusche, 'music' Musik. Wirkt sofort und wird gespeichert. */
  setLevel(kind, v) {
    this.levels[kind] = Math.min(1, Math.max(0, Number(v) || 0));
    saveLevel(kind, this.levels[kind]);
    this.applyLevels();
  }

  getLevel(kind) {
    return this.levels[kind];
  }

  /** Regler auf die Ausgänge legen (Geräusche: Hauptpegel = MIX.master × Regler; Musik: Regler des Musikmoduls). */
  applyLevels() {
    if (this.master) this.master.gain.setTargetAtTime(MIX.master * this.levels.sfx, this.ctx.currentTime, 0.05);
    this.music?.setLevel(this.levels.music);
  }

  toggle() {
    this.setOn(!this.on, true);
    return this.on;
  }

  // ---- Bausteine ---------------------------------------------------------------------

  build() {
    const ctx = this.ctx;
    this.budget.take(6 + Number(!!ctx.createWaveShaper)); // Hauptpegel, Kompressor, Kennlinie, Weltfilter, Schussfilter, Wegdrücken, Motorpegel
    this.master = ctx.createGain();
    this.master.gain.value = MIX.master * this.levels.sfx;
    // Kompressor hält den Gesamtpegel, die Kennlinie dahinter rundet Spitzen weich ab statt hart zu übersteuern.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = MIX.comp.threshold;
    comp.ratio.value = MIX.comp.ratio;
    comp.attack.value = MIX.comp.attack;
    comp.release.value = MIX.comp.release;
    this.master.connect(comp);
    if (ctx.createWaveShaper) {
      const limit = ctx.createWaveShaper();
      limit.curve = softClipCurve();
      comp.connect(limit);
      limit.connect(ctx.destination);
    } else comp.connect(ctx.destination);
    // Weltgeräusche laufen über das Wegdrücken; schwere Schüsse haben einen eigenen, gleich gedämpften Weg daran vorbei.
    this.duck = ctx.createGain();
    this.duck.connect(this.master);
    const lowpass = (dest) => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 18000;
      f.Q.value = 0;
      f.connect(dest);
      return f;
    };
    this.worldFilter = lowpass(this.duck);
    this.punchFilter = lowpass(this.master);
    this.shots = gunshotBuffers(ctx);
    const len = Math.floor(ctx.sampleRate * 3);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = rnd(-1, 1);
    this.noiseBuf = buf;
    this.music = new Music(ctx, buf, this.levels.music, this.budget);
    this.buildAmbience();
    const engineMix = ctx.createGain();
    engineMix.gain.value = MIX.engines.master; // Reserve für Meldungen und Effekte, wenn mehrere Motoren gleichzeitig laufen
    engineMix.connect(this.duck);
    this.engines = new Engines(ctx, engineMix, this.budget);
  }

  /** Wettergeräusche für Regen und Wind, deren Pegel weich überblenden. */
  buildAmbience() {
    const ctx = this.ctx;
    this.budget.take(4 + 5 + 3 + 5); // Regen, Wind, Schnee, Stadt (jeweils mit Pegel)
    const loop = (type, freq, q = 0.7) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      src.connect(f);
      src.start(0, rnd(0, 2));
      return f;
    };
    const lfo = (freq, depth, target) => {
      const o = ctx.createOscillator();
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = depth;
      o.connect(g);
      g.connect(target);
      o.start();
    };
    const level = () => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.master);
      return g;
    };
    // Regen: Rauschen ohne Tiefen und ohne feinstes Zischen
    const rain = level();
    const rainLow = ctx.createBiquadFilter();
    rainLow.type = 'lowpass';
    rainLow.frequency.value = 7000;
    loop('highpass', 700).connect(rainLow);
    rainLow.connect(rain);
    // Wind: tiefes Rauschen, dessen Filter langsam wandert
    const wind = level();
    const wf = loop('lowpass', 420);
    wf.connect(wind);
    lfo(0.13, 160, wf.frequency);
    // Schnee raschelt weich über dem Wind, Stadtverkehr schwillt langsam an und ab.
    const snow = level();
    loop('bandpass', 1150, 0.8).connect(snow);
    const city = level();
    const traffic = loop('bandpass', 185, 1.3);
    traffic.connect(city);
    lfo(0.083, 62, traffic.frequency);
    this.amb = { rain, wind, snow, city };
  }

  /** Pegel der Wettergeräusche weich überblenden. */
  setLevels(rain, wind, snow = 0, city = 0) {
    if (!this.amb) return;
    const t = this.ctx.currentTime;
    this.amb.rain.gain.setTargetAtTime(rain, t, 0.4);
    this.amb.wind.gain.setTargetAtTime(wind, t, 0.4);
    this.amb.snow.gain.setTargetAtTime(snow, t, 0.4);
    this.amb.city.gain.setTargetAtTime(city, t, 0.7);
  }

  /** Dauergeräusche ausblenden und beim nächsten laufenden Bild neu berechnen. */
  stopAmbience(immediate = false) {
    this.setLevels(0, 0);
    this.engines?.silence(immediate);
    this.ambIn = 0;
    this.enginesIn = 0;
  }

  rv() {
    return rnd(0.92, 1.08); // kleine Tonhöhenschwankung, damit Salven nicht nach Maschine klingen
  }

  /** Ausgang mit Lautstärke, Stereo-Position und optionaler Entfernungsdämpfung; `punch`: am Wegdrücken vorbei. */
  bus(vol, pan, clarity = 1, world = false, punch = false) {
    const ctx = this.ctx;
    const reserve = world ? MIX.reserve : 0;
    const filter = world && clarity < 0.96;
    // Nur anlegen, wenn auch die erste Klangschicht (höchstens drei Knoten) Platz hat.
    if (!this.budget.take(1 + Number(filter) + Number(!!ctx.createStereoPanner), reserve + 3)) return null;
    const g = ctx.createGain();
    g.gain.value = vol;
    const nodes = [g];
    let tail = g;
    if (filter) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400 * (18000 / 1400) ** clamp(clarity, 0, 1);
      lp.Q.value = 0;
      tail.connect(lp);
      tail = lp;
      nodes.push(lp);
    }
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      tail.connect(p);
      tail = p;
      nodes.push(p);
    }
    const out = punch ? this.punchFilter : this.worldFilter;
    tail.connect(world && out ? out : this.master);
    this.busNodes.set(g, { refs: 0, nodes, reserve });
    return g;
  }

  /** Beendete One-Shot-Knoten (und ihren Ausgangs-Bus nach der letzten Schicht) sauber trennen. */
  trackEnd(src, nodes, dest) {
    const bus = this.busNodes.get(dest);
    if (bus) bus.refs++;
    src.onended = () => {
      this.budget.free(nodes);
      if (bus && --bus.refs <= 0) {
        this.busNodes.delete(dest);
        this.budget.free(bus.nodes);
      }
    };
  }

  noise(t, dur, { type = 'lowpass', f0 = 1000, f1 = 0, q = 0.7, gain = 1, atk = 0.004, dest }) {
    if (!this.budget.take(3, this.busNodes.get(dest)?.reserve)) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    this.trackEnd(src, [src, f, g], dest);
    src.start(t, rnd(0, Math.max(0, 3 - dur - 0.1)));
    src.stop(t + dur + 0.05);
  }

  tone(t, dur, { type = 'sine', f0 = 440, f1 = 0, gain = 1, atk = 0.004, dest }) {
    if (!this.budget.take(2, this.busNodes.get(dest)?.reserve)) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest);
    this.trackEnd(o, [o, g], dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Vorberechneten Schuss abspielen: zufällige Variante, Tonhöhe zwischen `lo` und `hi`. */
  sample(t, name, dest, lo = 1, hi = 1) {
    const list = this.shots?.[name];
    if (!list?.length || !this.budget.take(1, this.busNodes.get(dest)?.reserve)) return;
    const src = this.ctx.createBufferSource();
    src.buffer = list[Math.floor(rnd(0, list.length)) % list.length];
    src.playbackRate.value = rnd(lo, hi);
    src.connect(dest);
    this.trackEnd(src, [src], dest);
    src.start(t);
  }

  /** Übrige Weltgeräusche und Motoren für einen Augenblick leiser ziehen (`depth` 0–1 nach Nähe des Schusses). */
  punch(t, depth, { hold, release }) {
    const g = this.duck?.gain;
    if (!g || depth < 0.05) return;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - depth, t, 0.006);
    g.setTargetAtTime(1, t + hold, release);
  }

  /**
   * Spielt ein Geräusch. `vol` = Entfernungsfaktor 0–1, `pan` −1…1, `delay` s, `clarity` 0–1 (Höhenklarheit nach Abstand).
   * Gleiche Geräusche dichter als `gap`, volle Kategorien (Explosionen, Dauerfeuer, schwere Waffen) und mehr als MIX.maxVoices
   * gleichzeitige Geräusche werden verworfen (Gefechtslärm bleibt klar, schwere Explosionen haben Vorrang).
   */
  play(name, vol = 1, pan = 0, delay = 0, clarity = 1, world = false) {
    const def = SFX[name];
    if (!def || !this.on || !this.ctx || vol < 0.02) return;
    const now = this.ctx.currentTime;
    const t0 = now + delay;
    if (t0 - (this.lastAt[name] ?? -1e9) < def.gap) return;
    this.active = this.active.filter((v) => v.until > now);
    const level = MIX.effects[name];
    const loud = level >= 0.8;
    if (this.active.length >= (loud ? MIX.maxVoices + 10 : MIX.maxVoices)) return;
    const cat = CATEGORY[name];
    if (cat) {
      const cap = CAT_LIMIT[cat] + (cat === 'explosion' && level >= 0.95 ? 1 : 0);
      if (this.active.filter((v) => v.cat === cat).length >= cap) return;
    }
    const dest = this.bus(vol * level, pan, clarity, world, !!def.punch);
    if (!dest) return;
    if (def.punch && world) this.punch(t0, def.punch.depth * clamp(vol, 0, 1) ** 1.5, def.punch);
    this.lastAt[name] = t0;
    this.active.push({ cat, until: t0 + (def.dur ?? CAT_HOLD[cat] ?? 0.4) });
    def.play(this, t0, dest);
  }

  // ---- Spiel ---------------------------------------------------------------------------

  /** Pegel, Stereo-Position und Klarheit eines Weltpunkts. Außer Reichweite oder im Gegnernebel gibt es keinen Klangort. */
  where(x, y, team, up = 0) {
    const cam = this.camera;
    if (!cam) return { vol: 1, pan: 0, clarity: 1 };
    if (team !== this.team && team !== -1 && !this.game.isVisible(this.team, x, y)) return null;
    const p = (up && cam.projectUp?.(x, y, up)) || cam.worldToScreen(x, y);
    const hw = (cam.viewW || 800) / 2;
    const hh = (cam.viewH || 600) / 2;
    const dx = (p.x - hw) / hw;
    const dy = (p.y - hh) / hh;
    const off = Math.max(Math.abs(dx) - 1, Math.abs(dy) - 1, 0); // Abstand vom Bildrand in halben Bildbreiten
    if (!Number.isFinite(off) || off > 1.2) return null;
    const near = clamp(0.55 + 0.45 * (cam.zoom || 1), 0.55, 1.1);
    const distance = Math.hypot(dx, dy);
    const focus = 1 / (1 + 0.85 * distance ** 2);
    const clarity = (0.3 + 0.7 * focus) * Math.min(1, near) * (1 - 0.65 * off / 1.2);
    return { distance, vol: (1 - off / 1.2) * near * (0.35 + 0.65 * focus), pan: clamp(dx, -1, 1) * 0.8, clarity };
  }

  /** Ort-Geräusch am Weltpunkt (x, y). */
  at(name, x, y, team = -1, delay = 0, boost = 1) {
    if (!this.on || !this.ctx) return;
    const w = this.where(x, y, team);
    if (w) this.play(name, w.vol * boost, w.pan, delay, w.clarity, true);
  }

  /** Neue Effekte des Spiels (Schüsse, Einschläge, Gefallene) in Geräusche übersetzen. */
  effect(e) {
    switch (e.type) {
      case 'launch': // Abschuss einer Wärmesuchrakete (heatseeker.js)
        this.at('rocket', e.x, e.y, e.team);
        break;
      case 'flare': // Täuschkörper eines Flugzeugs
        this.at('flare', e.x, e.y, e.team);
        break;
      case 'tracer':
      case 'shell': {
        const name = SFX[e.shotSound] ? e.shotSound : e.snd;
        this.at(SFX[name] ? name : 'rifle', e.x, e.y, e.team);
        break;
      }
      case 'muzzle': {
        const name = SFX[e.shotSound] ? e.shotSound : e.snd;
        this.at(SFX[name] ? name : 'mortar', e.x, e.y, e.team);
        break;
      }
      case 'explosion': {
        const name = SFX[e.shotSound] ? e.shotSound : (EXPLOSION[e.snd] ?? 'boomL');
        this.at(name, e.x, e.y, e.team, e.snd === 'hit' ? 0.1 : 0); // Treffer nach kurzer Flugzeit
        break;
      }
      case 'intercept':
        this.at('intercept', e.x, e.y, e.team);
        break;
      case 'death':
        this.at(DEATH[e.snd] ?? 'dieInf', e.x, e.y, e.team);
        break;
      default:
        break;
    }
  }

  /** Meldung für den Spieler (Text aus game.message). */
  message(ev) {
    if (!this.on || !this.ctx) return;
    const text = ev.text ?? '';
    if (text === 'Konfliktzone umkämpft' || text.endsWith(' hält die Hot Zone') ||
        / nimmt Flagge .+ ein$|^Flagge .+ verloren$/.test(text)) this.play('radio');
    else if (/ bereit$/.test(text)) this.play('ready');
    else if (/ fertig$/.test(text)) this.play('built');
    else if (text.startsWith('Alarmstart')) this.play('alarm'); // Alarmrotte (Paket „Alarmrotte“)
    else if (text === 'Basis wird angegriffen') {
      this.play('alarm');
      if (this.game) this.music.alert(this.game.time);
    }
    else if (text.startsWith('+')) this.play('coin');
    else if (!/zerstört|abgefangen|gefallen/.test(text)) this.play('note');
  }

  /** Bestätigung eines gegebenen Befehls (Marsch, Angriff …). */
  order() {
    this.play('order');
  }

  click() {
    this.play('click');
  }

  /** Spielende: Fanfare oder Trauermarsch. */
  end(won) {
    this.stopAmbience();
    this.play(won ? 'win' : 'lose');
  }

  /** Neue Effekte je Bild abholen und die Wetter- und Fahrzeuggeräusche in ihren eigenen Takten nachführen. */
  update(dt, paused = false) {
    const game = this.game;
    if (!game || !this.on || !this.ctx) return;
    if (paused !== this.held) {
      this.held = paused;
      if (paused) this.stopAmbience();
    }
    this.music.update(dt, game, paused); // Musik läuft auch in der Pause, nur leiser
    if (paused) return;
    if (this.worldFilter && this.camera) {
      const z = clamp(((this.camera.zoom || 1) - 0.25) / 0.85, 0, 1);
      this.worldFilter.frequency.setTargetAtTime(2000 * 9 ** z, this.ctx.currentTime, 0.08);
      this.punchFilter.frequency.setTargetAtTime(2000 * 9 ** z, this.ctx.currentTime, 0.08);
    }
    for (const e of game.effects) {
      if (this.seen.has(e)) continue;
      this.seen.add(e);
      this.effect(e);
      if (BATTLE_TYPES.has(e.type) && this.nearBattle(e)) this.music.hit(game.time);
    }
    for (const p of game.projectiles ?? []) {
      if (!p.alive || this.seen.has(p)) continue;
      const inc = INCOMING[p.impactSound];
      if (!inc) continue;
      const left = p.duration - p.t;
      if (left > inc.lead || left <= 0) continue;
      this.seen.add(p);
      this.at(inc.sfx, p.tx, p.ty, p.team);
    }
    if (game.winner !== null) return;
    this.enginesIn -= dt;
    if (this.enginesIn <= 0) {
      this.enginesIn = Math.max(0, this.enginesIn + ENGINES_EVERY);
      const locate = (u) => this.where(u.x, u.y, u.team, u.def.jet ? jetAlt(u) * BALANCE.jets.lift : 0);
      this.engines.update(game.units, locate, { game, camera: this.camera });
    }
    this.ambIn -= dt;
    if (this.ambIn > 0) return;
    this.ambIn = AMBIENCE_EVERY;
    this.ambience();
  }

  /** Kampfeffekt im Bild der Kamera oder nahe eigener Einheiten/Gebäude (nur für die Musik-Lage). */
  nearBattle(e) {
    const cam = this.camera;
    if (!cam) return true;
    const p = cam.worldToScreen(e.x, e.y);
    const hw = (cam.viewW || 800) / 2;
    const hh = (cam.viewH || 600) / 2;
    if (Math.abs(p.x - hw) <= hw && Math.abs(p.y - hh) <= hh) return true;
    const r2 = NEAR_OWN * NEAR_OWN;
    const game = this.game;
    for (const u of game.units) {
      if (u.team !== this.team || !u.alive) continue;
      const dx = u.x - e.x;
      const dy = u.y - e.y;
      if (dx * dx + dy * dy <= r2) return true;
    }
    for (const b of game.buildings) {
      if (b.team !== this.team) continue;
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      if (dx * dx + dy * dy <= r2) return true;
    }
    return false;
  }

  ambience() {
    const game = this.game;
    const w = game.weather;
    let rain = 0;
    let snow = 0;
    if (w?.on) {
      const m = w.mix ?? 1;
      const lv = (k) => (w.kind === k ? m : 0) + (w.prev === k ? 1 - m : 0);
      rain = lv('rain');
      snow = lv('snow');
      if (rain > 0.8) {
        this.thunderIn -= AMBIENCE_EVERY;
        if (this.thunderIn <= 0) {
          this.thunderIn = rnd(25, 75);
          this.play('thunder', rnd(0.5, 1), rnd(-0.6, 0.6));
        }
      }
    }
    const { mood, camera, team } = this;
    const city = cityPresence(game, camera, team);
    const levels = MIX.ambience;
    const wind = mood.wind + rain * 0.55 + snow * 1.3 + (w?.on && w.season === 'winter' ? 0.35 : 0);
    this.setLevels(rain * levels.rain, wind * levels.wind, snow * levels.snow, city * mood.city * levels.city);

    // Kurze Rufe mit Pausen in echter Zeit. Wetter und Stadt drängen sie in den Hintergrund.
    const now = this.ctx.currentTime;
    if (now < this.wildlifeAt) return;
    const bird = mood.bird > 0 && (!mood.cricket || rnd(0, 1) < 0.4);
    this.wildlifeAt = now + (bird ? rnd(5, 13) : rnd(1.7, 4.5));
    const name = bird ? 'bird' : 'cricket';
    const level = mood[name] * (1 - 0.8 * rain) * (1 - snow) * (1 - 0.65 * city);
    if (level > 0.02) this.play(name, level, rnd(-0.75, 0.75));
  }
}
