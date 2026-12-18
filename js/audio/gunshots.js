// Vorberechnete Schussklänge schwerer Rohrwaffen (§14): Hauptkanone des Kampfpanzers und 30-mm-Maschinenkanone des Schützenpanzers.
// Statt bei jedem Schuss ein paar Oszillatoren live zu mischen, rechnet dieses Modul beim Aufbau des Tons je Waffe einige
// Varianten Sample für Sample in reinem JavaScript aus (Rauschen, Filter, Sättigung, frühe Reflexionen). Abgespielt wird dann
// nur ein Puffer: viele Klangschichten ohne Laufzeitkosten, und Node-Tests können die Wellenform direkt prüfen.
// Kein DOM, kein AudioContext nötig; eigener Zufallsstrom je Variante, die Simulation bleibt unberührt.

import { makeRng } from '../core/rng.js';

const TAU = Math.PI * 2;

/** Biquad nach dem Audio-EQ-Cookbook (Tief-, Hoch-, Bandpass) mit nachführbarer Frequenz. */
class Biquad {
  constructor(type, f, q, sr) {
    this.type = type;
    this.q = q;
    this.sr = sr;
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.set(f);
  }

  set(f) {
    const w = TAU * Math.min(f, this.sr * 0.45) / this.sr;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * this.q);
    let b0, b1, b2;
    if (this.type === 'lowpass') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
    else if (this.type === 'highpass') [b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
    else [b0, b1, b2] = [alpha, 0, -alpha]; // Bandpass, 0 dB in der Mitte
    const a0 = 1 + alpha;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = -2 * cos / a0; this.a2 = (1 - alpha) / a0;
  }

  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x;
    this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

/** Hüllkurve: linearer Anstieg in `atk` s, danach exponentielles Abklingen mit Zeitkonstante `tau` s. */
const env = (t, atk, tau) => (t < atk ? t / atk : Math.exp(-(t - atk) / tau));

/**
 * Gefiltertes Rauschen in `buf` ab `start` s. f0 → f1 gleitet exponentiell über `sweep` s (ohne f1: fest).
 * Endet, sobald die Hüllkurve unter −80 dB fällt.
 */
function noise(buf, sr, rng, start, { type, f0, f1 = 0, sweep = 0.2, q = 0.7, atk = 0.001, tau, gain }) {
  const filter = new Biquad(type, f0, q, sr);
  const i0 = Math.floor(start * sr);
  const n = Math.min(buf.length - i0, Math.ceil((atk + tau * 9.2) * sr));
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if (f1 && (i & 31) === 0) filter.set(f0 * (f1 / f0) ** Math.min(1, t / sweep));
    buf[i0 + i] += filter.run(rng.range(-1, 1)) * env(t, atk, tau) * gain;
  }
}

/** Sinus, dessen Tonhöhe von f0 auf f1 fällt (Zeitkonstante `glide` s): Druckschlag und Rohrklang. */
function tone(buf, sr, start, { f0, f1 = f0, glide = 0.05, atk = 0.001, tau, gain }) {
  const i0 = Math.floor(start * sr);
  const n = Math.min(buf.length - i0, Math.ceil((atk + tau * 9.2) * sr));
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    phase += TAU * (f1 + (f0 - f1) * Math.exp(-t / glide)) / sr;
    buf[i0 + i] += Math.sin(phase) * env(t, atk, tau) * gain;
  }
}

/** Überschall-Knall der Mündung als N-Welle: kurzer Über- und Unterdruck, Länge `len` s. */
function nWave(buf, sr, start, len, gain) {
  const i0 = Math.floor(start * sr);
  const n = Math.max(2, Math.round(len * sr));
  for (let i = 0; i < n && i0 + i < buf.length; i++) buf[i0 + i] += gain * (1 - 2 * i / (n - 1));
}

/** Weiche Sättigung: erzeugt Obertöne des Basses, damit der Druckschlag auch auf kleinen Lautsprechern ankommt. */
function saturate(buf, drive) {
  const norm = Math.tanh(drive);
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * drive) / norm;
}

/** Frühe Reflexionen (Gelände, Häuser): gedämpfte, tiefpassgefilterte Kopien des trockenen Signals. */
function reflections(buf, sr, taps) {
  const dark = new Float32Array(buf.length);
  const a = 1 - Math.exp(-TAU * 1600 / sr);
  let lp = 0;
  for (let i = 0; i < buf.length; i++) dark[i] = lp += a * (buf[i] - lp);
  for (const [delay, gain] of taps) {
    const d = Math.round(delay * sr);
    for (let i = buf.length - 1; i >= d; i--) buf[i] += dark[i - d] * gain;
  }
}

/** Auf Spitzenwert `peak` bringen (Pegel regelt danach MIX.effects). */
function normalize(buf, peak) {
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < buf.length; i++) buf[i] *= peak / max;
  return buf;
}

/**
 * Hauptkanone des Kampfpanzers (120 mm): harter Überschallknall, Mündungsblast, gesättigter Druckschlag mit hörbaren
 * Obertönen, kurzes metallisches Klingen von Rohr und Wanne, Verschluss-Klack und ein langes, dumpfes Nachrollen.
 */
export function renderTankCannon(sr, seed) {
  const rng = makeRng(seed);
  const r = rng.range(0.94, 1.06);
  const len = 2.0;
  const low = new Float32Array(Math.ceil(len * sr));
  const out = new Float32Array(low.length);
  // Druckschlag: tiefer Sinus mit Tonhöhenfall plus breiter Bassstoß, danach gemeinsam gesättigt
  tone(low, sr, 0, { f0: 120 * r, f1: 46 * r, glide: 0.035, atk: 0.0015, tau: 0.1, gain: 0.75 });
  noise(low, sr, rng, 0, { type: 'bandpass', f0: 190 * r, q: 0.9, atk: 0.0015, tau: 0.07, gain: 6 });
  saturate(low, 2);
  for (let i = 0; i < out.length; i++) out[i] = low[i] * 1.1;
  // Mündungsknall und Blast: trägt auf kleinen Lautsprechern den Großteil der Wucht
  nWave(out, sr, 0, 0.0016, 1.1);
  noise(out, sr, rng, 0, { type: 'highpass', f0: 1700 * r, q: 0.6, atk: 0.0004, tau: 0.009, gain: 1.6 });
  noise(out, sr, rng, 0, { type: 'lowpass', f0: 4200 * r, f1: 320, sweep: 0.22, atk: 0.0008, tau: 0.06, gain: 1.8 });
  noise(out, sr, rng, 0.002, { type: 'bandpass', f0: 260 * r, q: 1, atk: 0.002, tau: 0.09, gain: 8 });
  noise(out, sr, rng, 0.002, { type: 'bandpass', f0: 560 * r, q: 0.8, atk: 0.002, tau: 0.07, gain: 6 });
  // Rohr und Wanne klingen kurz metallisch nach
  for (const [f, tau, g] of [[1170, 0.11, 0.07], [1760, 0.08, 0.05], [2480, 0.06, 0.035], [640, 0.14, 0.06]]) {
    tone(out, sr, 0.003, { f0: f * r, atk: 0.002, tau, gain: g });
  }
  // Verschluss öffnet nach dem Rücklauf
  const breech = 0.38 + rng.range(0, 0.06);
  noise(out, sr, rng, breech, { type: 'bandpass', f0: 2600 * r, q: 3, atk: 0.0008, tau: 0.012, gain: 0.16 });
  tone(out, sr, breech, { f0: 880 * r, f1: 700 * r, atk: 0.001, tau: 0.025, gain: 0.05 });
  // Langes Nachrollen über das Gelände
  noise(out, sr, rng, 0.02, { type: 'lowpass', f0: 1100 * r, f1: 140, sweep: 1.4, atk: 0.07, tau: 0.45, gain: 1.6 });
  reflections(out, sr, [[0.055, 0.3], [0.13, 0.2], [0.24, 0.13], [0.41, 0.08]]);
  saturate(normalize(out, 1), 1.4); // erst auf Vollpegel bringen, dann nur die Spitzen weich runden
  return normalize(out, 0.98);
}

/**
 * 30-mm-Maschinenkanone des Schützenpanzers: kurzer Feuerstoß aus zwei oder drei Schuss, je harter Knall, trockener
 * Druckschlag und Klacken der Zuführung, darüber ein kurzes gemeinsames Nachrollen.
 */
export function renderIfvCannon(sr, seed) {
  const rng = makeRng(seed);
  const r = rng.range(0.95, 1.05);
  const rounds = rng.next() < 0.35 ? 2 : 3;
  const gap = 0.105 * rng.range(0.94, 1.06);
  const burst = gap * (rounds - 1);
  const len = burst + 0.95;
  const low = new Float32Array(Math.ceil(len * sr));
  const out = new Float32Array(low.length);
  const starts = [];
  for (let k = 0; k < rounds; k++) {
    const t = k * gap + (k ? rng.range(-0.006, 0.006) : 0);
    const a = k ? rng.range(0.85, 1) : 1;
    const rr = r * rng.range(0.97, 1.03);
    starts.push([t, a, rr]);
    tone(low, sr, t, { f0: 170 * rr, f1: 80 * rr, glide: 0.015, atk: 0.001, tau: 0.02, gain: 0.45 * a });
    noise(low, sr, rng, t, { type: 'bandpass', f0: 300 * rr, q: 1, atk: 0.001, tau: 0.014, gain: 4 * a });
  }
  saturate(low, 2);
  for (let i = 0; i < out.length; i++) out[i] = low[i] * 1.3;
  for (const [t, a, rr] of starts) {
    nWave(out, sr, t, 0.0007, 0.8 * a);
    noise(out, sr, rng, t, { type: 'highpass', f0: 2500 * rr, q: 0.6, atk: 0.0003, tau: 0.005, gain: 1.3 * a });
    noise(out, sr, rng, t, { type: 'lowpass', f0: 5200 * rr, f1: 650, sweep: 0.08, atk: 0.0005, tau: 0.014, gain: 0.9 * a });
    noise(out, sr, rng, t + 0.001, { type: 'bandpass', f0: 900 * rr, q: 1.1, atk: 0.001, tau: 0.015, gain: 4 * a });
    tone(out, sr, t + 0.002, { f0: 1930 * rr, atk: 0.001, tau: 0.035, gain: 0.05 * a });
    tone(out, sr, t + 0.002, { f0: 2760 * rr, atk: 0.001, tau: 0.025, gain: 0.035 * a });
    noise(out, sr, rng, t + 0.032, { type: 'bandpass', f0: 4200 * rr, q: 4, atk: 0.0005, tau: 0.006, gain: 0.14 * a }); // Zuführung
  }
  noise(out, sr, rng, 0.01, { type: 'lowpass', f0: 750 * r, f1: 150, sweep: burst + 0.6, atk: 0.03, tau: 0.16 + burst * 0.8, gain: 0.45 });
  reflections(out, sr, [[0.045, 0.26], [0.1, 0.16], [0.19, 0.1]]);
  saturate(normalize(out, 1), 1.3); // erst auf Vollpegel bringen, dann nur die Spitzen weich runden
  return normalize(out, 0.98);
}

/** Klangname → Erzeuger und Zahl der Varianten. */
export const GUNSHOTS = {
  tankCannon: { render: renderTankCannon, variants: 4, seed: 0x7a4c },
  ifvCannon: { render: renderIfvCannon, variants: 4, seed: 0x1f30 },
};

const cache = new Map(); // Abtastrate → { name: Float32Array[] }, einmal je Seite gerechnet

/** Alle Varianten als Rohdaten für eine Abtastrate (zwischengespeichert). */
export function gunshotData(sr) {
  if (!cache.has(sr)) {
    const all = {};
    for (const [name, def] of Object.entries(GUNSHOTS)) {
      all[name] = Array.from({ length: def.variants }, (_, i) => def.render(sr, def.seed + i * 97));
    }
    cache.set(sr, all);
  }
  return cache.get(sr);
}

/** AudioBuffer je Variante für einen AudioContext. */
export function gunshotBuffers(ctx) {
  const out = {};
  for (const [name, list] of Object.entries(gunshotData(ctx.sampleRate))) {
    out[name] = list.map((data) => {
      const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buf.getChannelData(0).set(data);
      return buf;
    });
  }
  return out;
}
