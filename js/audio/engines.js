// Fahrzeugklänge (§14): je zwei nahtlose Klangschichten pro Bauart, im Browser berechnet.
import { makeRng } from '../core/rng.js';
import { hasTracks } from '../data/units.js';
import { jetGrounded } from '../game/aircraft.js';

const RATE = 24000;
const LOOP = RATE * 2;
const OVERLAP = RATE * 0.055;
const MIN_GAIN = 0.005;
const MIX_LIMIT = 0.48; // Leistungsgrenze für dichte Fahrzeuggruppen, damit andere Effekte Platz behalten
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const tone = (t, hz) => Math.sin(2 * Math.PI * hz * t);

/** Weicher Schlag mit kurzem Anstieg und einer Ruhephase zwischen den Schlägen. */
function pulse(t, hz, width, offset = 0) {
  const phase = (t * hz + offset) % 1;
  return phase < width ? Math.sin(Math.PI * phase / width) ** 2 : 0;
}

const PROFILES = {
  diesel: {
    volume: 0.32, voices: 2,
    layers(t, low, body, grit) {
      const firing = pulse(t, 38, 0.7);
      return [
        0.25 * tone(t, 38) + 0.22 * tone(t, 76) + 0.09 * tone(t, 114) + (0.25 + 0.5 * firing) * low,
        (0.35 + 0.55 * firing) * body + 0.24 * grit + 0.07 * tone(t, 228),
      ];
    },
    drive: (speed) => ({ level: 0.12 + 0.88 * Math.sqrt(speed), rpm: 0.72 + 0.86 * speed, detail: 0.12 + 0.63 * speed }),
  },
  tracks: {
    volume: 0.37, voices: 2,
    layers(t, low, body, grit) {
      const link = pulse(t, 22, 0.48) + 0.42 * pulse(t, 22, 0.36, 0.48);
      return [
        0.23 * tone(t, 31) + 0.19 * tone(t, 62) + 0.11 * tone(t, 93) + 0.64 * low + 0.22 * body,
        0.3 * body + link * (0.95 * grit + 0.15 * tone(t, 573) + 0.08 * tone(t, 917)),
      ];
    },
    drive: (speed) => ({ level: 0.1 + 0.9 * Math.sqrt(speed), rpm: 0.76 + 0.51 * speed, detail: Math.sqrt(speed), detailRpm: 0.46 + 0.82 * speed }),
  },
  jet: {
    volume: 0.41, voices: 2,
    layers(t, low, body, grit, hiss) {
      const turbulence = 0.9 + 0.1 * tone(t, 2.5);
      return [
        turbulence * (0.9 * low + 0.72 * body + 0.43 * grit),
        0.28 * body + 0.65 * grit + 0.82 * hiss + 0.045 * tone(t, 1138) + 0.024 * tone(t, 1737),
      ];
    },
    drive(speed, u) {
      const rolling = jetGrounded(u);
      const thrust = u.jet?.phase === 'roll' ? 0.72 + 0.28 * speed : speed;
      return {
        level: rolling ? 0.24 + 0.58 * thrust : 0.69 + 0.31 * speed,
        rpm: 0.6 + 0.45 * thrust,
        detail: 0.2 + 0.8 * thrust,
        detailRpm: 0.58 + 0.8 * thrust,
      };
    },
  },
  heli: {
    volume: 0.4, voices: 2,
    layers(t, low, body, grit) {
      const blade = pulse(t, 13, 0.52) + 0.34 * pulse(t, 13, 0.4, 0.57);
      const slap = blade * (0.92 + 0.08 * tone(t, 6.5));
      return [
        0.13 * tone(t, 52) + 0.055 * tone(t, 78) + slap * (0.32 * tone(t, 65) + 0.82 * low + 0.4 * body),
        (0.24 + 0.73 * blade) * body + 0.2 * grit + 0.068 * tone(t, 215),
      ];
    },
    drive(speed, u) {
      const lift = 0.32 + 0.68 * clamp(u.heli?.alt ?? 1);
      return { level: lift * (0.65 + 0.35 * speed), rpm: (0.8 + 0.2 * lift) * (0.94 + 0.1 * speed), detail: 0.36 + 0.64 * speed };
    },
  },
  // Die Simulationsklasse „jet“ umfasst auch den Turboprop C-130. Kleine Drohnen nutzen den Heliport.
  prop: {
    volume: 0.34, voices: 1,
    layers(t, low, body, grit) {
      const blades = 0.7 + 0.18 * tone(t, 4) + 0.12 * tone(t, 7);
      return [blades * (0.23 * tone(t, 68) + 0.20 * tone(t, 136) + 0.46 * low), 0.67 * body + 0.25 * grit + 0.095 * tone(t, 271)];
    },
    drive: (speed, u) => ({ level: jetGrounded(u) ? 0.28 + 0.5 * speed : 0.7 + 0.3 * speed, rpm: 0.74 + 0.32 * speed, detail: 0.45 + 0.35 * speed }),
  },
  drone: {
    volume: 0.11, voices: 1,
    layers(t, low, body, grit) {
      const vibration = 0.68 + 0.2 * tone(t, 12) + 0.12 * tone(t, 23);
      return [vibration * (0.35 * tone(t, 144) + 0.24 * tone(t, 288)), 0.13 * tone(t, 436) + 0.21 * grit];
    },
    drive: (speed) => ({ level: 0.62 + 0.38 * speed, rpm: 0.82 + 0.52 * speed, detail: 0.6 }),
  },
};

function profileOf(u) {
  if (u.def.jet) return u.type === 'c130' ? 'prop' : 'jet';
  if (u.def.air) return u.type === 'drone' || u.type === 'fpv' ? 'drone' : 'heli';
  return hasTracks(u) ? 'tracks' : 'diesel';
}

/** Motor und Lastschicht teilen sich gefiltertes Rauschen. Den Schleifenstoß überblenden. */
function renderLoops(ctx, layers) {
  const buffers = [ctx.createBuffer(1, LOOP, RATE), ctx.createBuffer(1, LOOP, RATE)];
  const [motor, detail] = buffers.map((buf) => buf.getChannelData(0));
  const rng = makeRng(3071);
  let low = 0;
  let body = 0;
  let grit = 0;
  let hiss = 0;
  for (let i = 0; i < LOOP + OVERLAP; i++) {
    const white = rng.range(-1, 1);
    low += 0.024 * (white - low);
    body += 0.115 * (white - body);
    grit += 0.37 * (white - grit);
    hiss += 0.73 * (white - hiss);
    const [a, b] = layers(i / RATE, low * 4, (body - low) * 2.4, (grit - body) * 1.8, (hiss - grit) * 1.6);
    if (i < LOOP) {
      motor[i] = a;
      detail[i] = b;
    } else {
      const j = i - LOOP;
      const mix = j / OVERLAP;
      motor[j] = a + (motor[j] - a) * mix;
      detail[j] = b + (detail[j] - b) * mix;
    }
  }
  return buffers;
}

function makeVoice(ctx, out, buffers) {
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const detail = ctx.createGain();
  detail.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0;
  filter.connect(amp);
  detail.connect(filter);
  const pan = ctx.createStereoPanner?.();
  if (pan) {
    amp.connect(pan);
    pan.connect(out);
  } else amp.connect(out);
  const offset = Math.random(); // unabhängige Phase bei zwei Fahrzeugen derselben Bauart
  const sources = buffers.map((buffer, i) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(i === 0 ? filter : detail);
    src.start(0, offset);
    return src;
  });
  return { unit: null, amp, detail, filter, pan, sources };
}

function follow(voice, target, time, mix) {
  const variance = 1 + (target.unit.id % 13 - 6) * 0.006;
  voice.unit = target.unit;
  voice.amp.gain.setTargetAtTime(target.gain * mix, time, 0.055);
  voice.pan?.pan.setTargetAtTime(target.pan, time, 0.045);
  voice.filter.frequency.setTargetAtTime(580 + 6800 * target.clarity ** 2, time, 0.08);
  voice.detail.gain.setTargetAtTime(target.detail, time, 0.09);
  voice.sources[0].playbackRate.setTargetAtTime(target.rpm * variance, time, 0.1);
  voice.sources[1].playbackRate.setTargetAtTime((target.detailRpm ?? target.rpm) * variance, time, 0.1);
}

function release(voice, time, immediate) {
  voice.unit = null;
  if (immediate) {
    voice.amp.gain.cancelScheduledValues(time);
    voice.amp.gain.setValueAtTime(0, time);
  } else voice.amp.gain.setTargetAtTime(0, time, 0.022);
}

/** Positionsgebundene Fahrzeugstimmen mit begrenzter Zahl je Bauart. */
export class Engines {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.out = out;
    this.banks = Object.fromEntries(Object.keys(PROFILES).map((kind) => [kind, { voices: [], buffers: null }]));
  }

  /** Die im Ausschnitt lautesten Einheiten auswählen und bestehende Stimmen möglichst am Fahrzeug lassen. */
  update(units, locate) {
    const candidates = Object.fromEntries(Object.keys(PROFILES).map((kind) => [kind, []]));
    for (const u of units) {
      if (!u.alive || u.def.armor === 'inf' || u.parked || u.heli?.phase === 'landed') continue;
      const speed = clamp((u.speedNow ?? 0) / u.def.speed);
      if (!u.def.air && speed < 0.025 && u.fuel <= 0) continue;
      const loc = locate(u);
      if (!loc) continue;
      const kind = profileOf(u);
      const profile = PROFILES[kind];
      // Kamerazentrum, Bildschirmrand und Zoom wirken auch innerhalb des Bilds auf den Klang.
      const clarity = loc.clarity;
      const drive = profile.drive(speed < 0.025 ? 0 : speed, u);
      const gain = profile.volume * drive.level * loc.vol * clarity;
      if (gain < MIN_GAIN) continue;
      const retained = this.banks[kind].voices.some((voice) => voice.unit === u);
      candidates[kind].push({ ...drive, unit: u, gain, pan: loc.pan, clarity, rank: gain * (retained ? 1.15 : 1) });
    }
    let power = 0;
    for (const [kind, targets] of Object.entries(candidates)) {
      targets.sort((a, b) => b.rank - a.rank);
      targets.length = Math.min(targets.length, PROFILES[kind].voices);
      for (const target of targets) power += target.gain ** 2;
    }
    const mix = Math.min(1, MIX_LIMIT / Math.sqrt(power));
    const time = this.ctx.currentTime;
    for (const [kind, targets] of Object.entries(candidates)) {
      const bank = this.banks[kind];
      const profile = PROFILES[kind];
      const available = [];
      for (const voice of bank.voices) {
        if (!voice.unit) {
          available.push(voice);
          continue;
        }
        const index = targets.findIndex((target) => target.unit === voice.unit);
        if (index >= 0) follow(voice, targets.splice(index, 1)[0], time, mix);
        else release(voice, time, false); // erst im nächsten Takt neu belegen, damit der alte Ort ausblendet
      }
      for (const target of targets) {
        let voice = available.shift();
        if (!voice) {
          if (bank.voices.length >= profile.voices) break;
          bank.buffers ??= renderLoops(this.ctx, profile.layers);
          voice = makeVoice(this.ctx, this.out, bank.buffers);
          bank.voices.push(voice);
        }
        follow(voice, target, time, mix);
      }
    }
  }

  /** Dauertöne beim Unterbrechen der Partie ausblenden. */
  silence(immediate = false) {
    const time = this.ctx.currentTime;
    for (const bank of Object.values(this.banks)) {
      for (const voice of bank.voices) release(voice, time, immediate);
    }
  }
}
