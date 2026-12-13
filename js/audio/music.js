// Musik (PRD §14, Paket P4 v5.68): wie die Geräusche mit WebAudio selbst erzeugt, keine Audiodateien. Ein Stück in d-Moll mit der
// Akkordfolge Dm – B♭ – F – C (je ein Takt, endlos). Zwei Schichten laufen immer, nur ihre Pegel ändern sich: ruhig (weiche Flächen
// und Glocke) und Gefecht (Marschtrommel, Pauke, Bass). Die Lage `intensity` 0…1 folgt den Kampfeffekten der Partie.
// Reines Browser-Modul wie sound.js: liest das Spiel und ändert es nicht.
// Der Vorausplaner erzeugt die Noten nur hier, nie in der Bildschleife selbst.

import { makeRng } from '../core/rng.js';
import { MIX, NodeBudget } from './mix.js';

const levels = MIX.music;

// ---- Werte der Musik (Geschmackssache, kein Einfluss auf die Partie) --------------------------------------------------------------

const BPM = 96; // Tempo: Viertelnoten je Minute
const STEP = 60 / BPM / 2; // s je Achtel: das Raster, auf dem geplant wird
const BAR_STEPS = 8; // ein Takt 4/4 = acht Achtel
const LOOKAHEAD = 0.25; // s: so weit im Voraus werden Noten geplant
const END_TC = 0.8; // s: Zeitkonstante beim Spielende; nach 3 s ist die Musik fast stumm
const BATTLE_EFFECTS = 6; // so viele Kampfeffekte …
const BATTLE_WINDOW = 6; // … in so vielen Sekunden Spielzeit (oder ein Alarm „Basis wird angegriffen“) bedeuten Gefecht
const RISE = 3; // s, bis die Lage von ruhig auf Gefecht steht
const FALL = 10; // s, bis sie wieder ruhig ist
const PAD_ATTACK = 1.0; // s, langsames Einblenden je Akkord
const BELL_DECAY = 1.2; // s
const DRUM_PATTERN = 'x.xxx.x.'; // Trommel je Achtel im Takt: x . x x | x . x . (ein Zeichen je Achtel)
const BELL_ORDER = [0, 1, 2, 1]; // welcher Glockenton je Halbtakt (zyklisch über vier Halbtakte)

/** Akkorde: Bass-Grundton, zwei Flächentöne (Grundton und Quinte), drei Glockentöne (Hz). */
const CHORDS = [
  { root: 73.42, pad: [146.83, 220.0], bell: [293.66, 349.23, 440.0] }, // Dm: D2 · D3 A3 · D4 F4 A4
  { root: 58.27, pad: [116.54, 174.61], bell: [293.66, 349.23, 466.16] }, // B♭: B♭1 · B♭2 F3 · D4 F4 B♭4
  { root: 87.31, pad: [174.61, 261.63], bell: [349.23, 440.0, 523.25] }, // F: F2 · F3 C4 · F4 A4 C5
  { root: 65.41, pad: [130.81, 196.0], bell: [261.63, 329.63, 392.0] }, // C: C2 · C3 G3 · C4 E4 G4
];

// ---- Weihnachtsmodus: gemeinfreies Medley in C-Dur (100 % GEMA-frei, selbst synthetisiert) -----------------------------------------
// Melodien aus dem 19. Jh.: Jingle Bells (Pierpont, 1857), O Tannenbaum (1824), We Wish You a Merry Christmas (trad.),
// Leise rieselt der Schnee (Ebel, 1895). Ruhig: warme Dreiklang-Flächen + Glockenspiel/Celesta; Gefecht: Schellenkranz, Pauke, Bass.

const XCHORD = {
  C: { root: 65.41, pad: [130.81, 196.0, 261.63] },
  F: { root: 87.31, pad: [174.61, 220.0, 261.63] },
  G: { root: 98.0, pad: [146.83, 196.0, 246.94] },
  Am: { root: 55.0, pad: [164.81, 220.0, 261.63] },
  Dm: { root: 73.42, pad: [146.83, 220.0, 293.66] },
};
const XN = { G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0 };
const xm = (ch, ...notes) => ({ chord: XCHORD[ch], notes: notes.map((n) => (n ? XN[n] : 0)) });
const XMAS_BARS = [
  // Jingle Bells (Refrain, 8 Takte)
  xm('C', 'E5', 0, 'E5', 0, 'E5', 0, 0, 0),
  xm('C', 'E5', 0, 'E5', 0, 'E5', 0, 0, 0),
  xm('C', 'E5', 0, 'G5', 0, 'C5', 0, 0, 'D5'),
  xm('C', 'E5', 0, 0, 0, 0, 0, 0, 0),
  xm('F', 'F5', 0, 'F5', 0, 'F5', 0, 0, 'F5'),
  xm('C', 'F5', 0, 'E5', 0, 'E5', 0, 'E5', 'E5'),
  xm('G', 'G5', 0, 'G5', 0, 'F5', 0, 'D5', 0),
  xm('C', 'C5', 0, 0, 0, 0, 0, 0, 0),
  // O Tannenbaum (8 Takte)
  xm('C', 0, 0, 'G4', 0, 'C5', 0, 'C5', 0),
  xm('C', 'C5', 0, 'D5', 0, 'E5', 0, 'E5', 0),
  xm('G', 'E5', 0, 'E5', 'D5', 'E5', 0, 'F5', 0),
  xm('C', 'B4', 0, 'D5', 0, 'C5', 0, 0, 0),
  xm('G', 'G5', 0, 'G5', 'E5', 'A5', 0, 'G5', 0),
  xm('F', 'G5', 0, 'F5', 0, 'F5', 0, 0, 0),
  xm('G', 'F5', 0, 'F5', 'D5', 'G5', 0, 'F5', 0),
  xm('C', 'F5', 0, 'E5', 0, 'C5', 0, 0, 0),
  // We Wish You a Merry Christmas (8 Takte)
  xm('C', 0, 0, 'G4', 0, 'C5', 0, 'C5', 'D5'),
  xm('F', 'C5', 'B4', 'A4', 0, 'A4', 0, 'A4', 0),
  xm('G', 'D5', 0, 'D5', 'E5', 'D5', 'C5', 'B4', 0),
  xm('C', 'G4', 0, 'G4', 0, 'E5', 0, 'E5', 'F5'),
  xm('Am', 'E5', 'D5', 'C5', 0, 'A4', 0, 'G4', 'G4'),
  xm('Dm', 'A4', 0, 'D5', 0, 'B4', 0, 0, 0),
  xm('G', 'C5', 0, 0, 0, 'G4', 0, 'C5', 0),
  xm('C', 'C5', 0, 'B4', 0, 'C5', 0, 0, 0),
  // Leise rieselt der Schnee (8 Takte)
  xm('C', 'E5', 0, 0, 0, 'E5', 0, 'D5', 'E5'),
  xm('G', 'D5', 0, 0, 0, 'C5', 0, 0, 0),
  xm('F', 'D5', 0, 'C5', 'B4', 'A4', 0, 0, 0),
  xm('C', 'G4', 0, 0, 0, 0, 0, 0, 0),
  xm('G', 'D5', 0, 'C5', 'B4', 'C5', 0, 'E5', 0),
  xm('Dm', 'D5', 0, 'B4', 0, 'G4', 0, 'A4', 'B4'),
  xm('C', 'C5', 0, 0, 0, 0, 0, 0, 0),
  xm('G', 0, 0, 'G4', 0, 'B4', 0, 'D5', 0),
];
const XMAS_SLEIGH_PATTERN = 'x.xxx.xx'; // Schellenkranz im Gefecht

/** Kampfeffekte (game.effects), die als Gefecht zählen: Schuss, Mündung, Einschlag, Explosion, Tod. */
export const BATTLE_TYPES = new Set(['tracer', 'muzzle', 'shell', 'explosion', 'death']);

/** Hüllkurve: Anstieg auf `peak` in `atk` s, dann Abklingen bis `t + dur`. */
function envelope(g, t, peak, atk, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

export class Music {
  /** `ctx`: AudioContext; `noise`: Rausch-Puffer (von Sound erzeugt). `level`: Musik-Regler 0–1. */
  constructor(ctx, noise, level = MIX.defaults.music, budget = new NodeBudget()) {
    this.budget = budget;
    this.rng = makeRng(0x4d555349);
    this.ctx = ctx;
    this.noise = noise;
    this.level = level;
    this.ring = new Float64Array(BATTLE_EFFECTS).fill(-1e9); // Spielzeit der letzten Kampfeffekte
    this.ringAt = 0; // ältester Eintrag im Ring
    this.alarmUntil = -1e9; // Spielzeit, bis zu der ein Alarm gilt
    this.intensity = 0; // Lage 0 ruhig … 1 Gefecht
    this.christmas = false; // Weihnachtsmodus: gemeinfreies Weihnachts-Medley statt d-Moll
    this.next = 0; // AudioContext-Zeit des nächsten Achtels
    this.step = 0; // laufende Nummer des Achtels (bestimmt Akkord und Takt)
    this.last = { bus: -1, quiet: -1, battle: -1 }; // zuletzt gesetzte Pegel (nur bei Änderung neu setzen)
    this.budget.take(7); // drei Busse, vier Filter
    this.build();
  }

  /** Ausgänge: Musik-Bus direkt zum Ausgang (nicht durch den Kompressor der Geräusche), zwei Schichten, Filter. */
  build() {
    const ctx = this.ctx;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(ctx.destination);
    this.quiet = ctx.createGain();
    this.quiet.gain.value = 1;
    this.quiet.connect(this.bus);
    this.battle = ctx.createGain();
    this.battle.gain.value = 0;
    this.battle.connect(this.bus);
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 700;
    this.padFilter.connect(this.quiet);
    this.bassFilter = ctx.createBiquadFilter();
    this.bassFilter.type = 'lowpass';
    this.bassFilter.frequency.value = 320;
    this.bassFilter.connect(this.battle);
    this.drumFilter = ctx.createBiquadFilter();
    this.drumFilter.type = 'bandpass';
    this.drumFilter.frequency.value = 2000;
    this.drumFilter.Q.value = 1.2;
    this.drumFilter.connect(this.battle);
    this.sleighFilter = ctx.createBiquadFilter();
    this.sleighFilter.type = 'bandpass';
    this.sleighFilter.frequency.value = 7500;
    this.sleighFilter.Q.value = 1.6;
    this.sleighFilter.connect(this.battle);
  }

  /** Neues Spiel: Lage und Ring zurücksetzen (die Spielzeit beginnt bei 0). */
  reset() {
    this.ring.fill(-1e9);
    this.ringAt = 0;
    this.alarmUntil = -1e9;
    this.intensity = 0;
    this.step = 0;
  }

  setLevel(v) {
    this.level = Math.min(1, Math.max(0, v));
  }

  /** Sofort leise (Ton aus, Partie beendet, Menü): keine neuen Noten, Bus blendet aus. */
  silence() {
    const now = this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(0, now, 0.1);
    this.last.bus = 0;
    this.next = now + 0.05;
  }

  /** Ein Kampfeffekt (Spielzeit `clock`) in Bildnähe oder bei eigenen Einheiten. */
  hit(clock) {
    this.ring[this.ringAt] = clock;
    this.ringAt = (this.ringAt + 1) % BATTLE_EFFECTS;
  }

  /** Alarm „Basis wird angegriffen“: gilt wie Gefecht für BATTLE_WINDOW s. */
  alert(clock) {
    this.alarmUntil = clock + BATTLE_WINDOW;
  }

  /**
   * Einmal je Bild: Lage nachführen, Pegel setzen und die Noten der nächsten LOOKAHEAD Sekunden planen.
   * `game`: die laufende Partie (liest game.time, game.winner und game.weather.christmas); `paused`: Pause (Musik leiser, nicht stumm).
   */
  update(dt, game, paused) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const clock = game.time;
    const xmas = !!game.weather?.christmas;
    if (xmas !== this.christmas) {
      this.christmas = xmas;
      this.step = 0;
    }
    // Lage: Gefecht, wenn sechs Kampfeffekte im Fenster liegen oder der Alarm gilt; weich nachgeführt
    const battle = clock - this.ring[this.ringAt] <= BATTLE_WINDOW || this.alarmUntil > clock;
    const d = (battle ? 1 : 0) - this.intensity;
    this.intensity += Math.sign(d) * Math.min(Math.abs(d), dt / (d > 0 ? RISE : FALL));
    // Pegel: Spielende blendet aus, Pause senkt auf 30 %
    const ended = game.winner !== null;
    const bus = ended ? 0 : this.level * levels.master * (paused ? levels.pause : 1);
    this.setTo(this.bus.gain, 'bus', bus, now, ended ? END_TC : 0.3);
    // Sanfte S-Kurve mit waagerechten Enden, auch beim Ausklang keine hörbare Stufe.
    const blend = this.intensity ** 2 * (3 - 2 * this.intensity);
    this.setTo(this.quiet.gain, 'quiet', 1 - levels.quietDuck * blend, now, 0.5);
    this.setTo(this.battle.gain, 'battle', blend, now, 0.5);
    // Ohne hörbaren Pegel (Musik 0 %, Spielende) keine Noten; beim Wiederbeginn nichts nachholen
    if (bus < 0.001) {
      this.next = now + 0.05;
      return;
    }
    if (this.next < now) this.next = now + 0.05;
    while (this.next < now + LOOKAHEAD) {
      this.planStep(this.step, this.next);
      this.step++;
      this.next += STEP;
    }
  }

  /** Pegel nur setzen, wenn er sich merklich ändert (keine Flut von Automationsereignissen je Bild). */
  setTo(param, key, v, now, tc) {
    if (this.last[key] === v || (v > 0 && v < 1 && Math.abs(v - this.last[key]) < 0.002)) return;
    this.last[key] = v;
    param.setTargetAtTime(v, now, tc);
  }

  /** Alle Stimmen eines Achtels (Index `s`) zur Zeit `t`. */
  planStep(s, t) {
    const p = s % BAR_STEPS;
    const bar = Math.floor(s / BAR_STEPS);
    if (this.christmas) {
      const entry = XMAS_BARS[bar % XMAS_BARS.length];
      if (p === 0) this.xmasPad(entry.chord, t);
      const freq = entry.notes[p];
      if (freq > 0) this.chime(freq, t);
      if (p === 0 || p === 4) this.kick(t);
      if (XMAS_SLEIGH_PATTERN.charAt(p) === 'x') this.sleigh(t, p % 2 === 0);
      this.bass(entry.chord, t);
      return;
    }
    const chord = CHORDS[bar % CHORDS.length];
    if (p === 0) this.pad(chord, t);
    if (p % 4 === 0) this.bell(chord, t, Math.floor(s / 4));
    if (p === 0 || p === 4) this.kick(t);
    if (DRUM_PATTERN.charAt(p) === 'x') this.snare(t);
    this.bass(chord, t);
  }

  /** Fläche für einen Takt: zwei verstimmte Sägezahn-Oszillatoren durch den Tiefpass, langsam eingeblendet. */
  pad(chord, t) {
    if (!this.budget.take(3)) return;
    const ctx = this.ctx;
    const dur = BAR_STEPS * STEP;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(levels.pad, t + PAD_ATTACK);
    g.gain.setValueAtTime(levels.pad, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8);
    g.connect(this.padFilter);
    const sources = [];
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(chord.pad[i], t);
      o.detune.setValueAtTime(i === 0 ? -6 : 6, t);
      o.connect(g);
      sources.push(o);
      o.start(t);
      o.stop(t + dur + 0.9);
    }
    this.budget.watch(sources, g);
  }

  /** Glocke (Sinus) je Halbtakt, ein Ton aus dem Akkord. */
  bell(chord, t, half) {
    if (!this.budget.take(2)) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(chord.bell[BELL_ORDER[half & 3]], t);
    const g = ctx.createGain();
    envelope(g, t, levels.bell, 0.01, BELL_DECAY);
    o.connect(g);
    g.connect(this.quiet);
    this.budget.watch([o], g);
    o.start(t);
    o.stop(t + BELL_DECAY + 0.05);
  }

  /** Pauke: tiefer Sinus mit fallender Tonhöhe. */
  kick(t) {
    if (!this.budget.take(2)) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    const g = ctx.createGain();
    envelope(g, t, levels.kick, 0.005, 0.3);
    o.connect(g);
    g.connect(this.battle);
    this.budget.watch([o], g);
    o.start(t);
    o.stop(t + 0.35);
  }

  /** Marschtrommel: kurzes Rauschen durch das Bandfilter. */
  snare(t) {
    if (!this.budget.take(2)) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const g = ctx.createGain();
    envelope(g, t, levels.snare, 0.002, 0.09);
    src.connect(g);
    g.connect(this.drumFilter);
    this.budget.watch([src], g);
    src.start(t, this.rng.next() * 2);
    src.stop(t + 0.1);
  }

  /** Bass-Ostinato: Grundton in jedem Achtel, Rechteck durch den Tiefpass. */
  bass(chord, t) {
    if (!this.budget.take(2)) return;
    const ctx = this.ctx;
    const dur = STEP * 0.85;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(chord.root, t);
    const g = ctx.createGain();
    envelope(g, t, levels.bass, 0.01, dur);
    o.connect(g);
    g.connect(this.bassFilter);
    this.budget.watch([o], g);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Weihnachtsfläche: warmer Dreiklang (Dreieck-Oszillatoren) durch den Tiefpass. */
  xmasPad(chord, t) {
    if (!this.budget.take(chord.pad.length + 1)) return;
    const ctx = this.ctx;
    const dur = BAR_STEPS * STEP;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(levels.xmasPad, t + 0.6);
    g.gain.setValueAtTime(levels.xmasPad, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    g.connect(this.padFilter);
    const sources = [];
    for (let i = 0; i < chord.pad.length; i++) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(chord.pad[i], t);
      o.detune.setValueAtTime((i - 1) * 4, t);
      o.connect(g);
      sources.push(o);
      o.start(t);
      o.stop(t + dur + 0.7);
    }
    this.budget.watch(sources, g);
  }

  /** Glockenspiel/Celesta (Weihnachtsmelodie): Sinus-Grundton mit hellem Oktav-Oberton. */
  chime(freq, t) {
    if (!this.budget.take(4)) return;
    const ctx = this.ctx;
    const dur = 0.75;
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, t);
    const g1 = ctx.createGain();
    envelope(g1, t, levels.xmasChime, 0.008, dur);
    o1.connect(g1);
    g1.connect(this.quiet);
    this.budget.watch([o1], g1);
    o1.start(t);
    o1.stop(t + dur + 0.05);

    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq * 2, t);
    const g2 = ctx.createGain();
    envelope(g2, t, levels.xmasChime * 0.28, 0.004, dur * 0.45);
    o2.connect(g2);
    g2.connect(this.quiet);
    this.budget.watch([o2], g2);
    o2.start(t);
    o2.stop(t + dur * 0.5 + 0.05);
  }

  /** Schellenkranz (Weihnachtsgefecht): kurzes helles Rauschen durch das hohe Bandfilter. */
  sleigh(t, accent) {
    if (!this.budget.take(2)) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const g = ctx.createGain();
    envelope(g, t, levels.xmasSleigh * (accent ? 1 : 0.65), 0.003, 0.07);
    src.connect(g);
    g.connect(this.sleighFilter);
    this.budget.watch([src], g);
    src.start(t, this.rng.next() * 2);
    src.stop(t + 0.08);
  }
}
