// Fahrzeugklänge (§14): je zwei nahtlose Klangschichten pro Bauart, im Browser berechnet.
import { makeRng } from '../core/rng.js';
import { MIX, NodeBudget } from './mix.js';
import { hasTracks } from '../data/units.js';
import { jetGrounded } from '../game/aircraft.js';
import { jetAcoustics, surfaceAt } from './engine-scene.js';

const RATE = 24000;
const LOOP = RATE * 2;
const OVERLAP = RATE * 0.055;
const levels = MIX.engines;
const phases = makeRng(0x4d4f544f); // Startphase der Schleifen, unabhängig vom Spiel
const MAX_DISTANCE = 1.85; // Abstand zur Bildmitte in halben Bildmaßen
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const tone = (t, hz) => Math.sin(2 * Math.PI * hz * t);

/** Weicher Schlag mit kurzem Anstieg und einer Ruhephase zwischen den Schlägen. */
function pulse(t, hz, width, offset = 0) {
  const phase = (t * hz + offset) % 1;
  return phase < width ? Math.sin(Math.PI * phase / width) ** 2 : 0;
}

/** Aufschlag eines Kettenglieds mit einem kurzen, unharmonischen Stahlklang. */
function trackLink(clock, rate, steel, grit, hiss) {
  const phase = clock - Math.floor(clock);
  const age = phase / rate;
  const envelope = clamp(age / 0.0009) * clamp((1 - phase) * 12);
  const knock = Math.exp(-age * 195) * (0.76 * grit + 0.40 * tone(age, 335 * steel) + 0.36 * hiss);
  const ring = Math.exp(-age * 104) * (0.50 * tone(age, 708 * steel) + 0.32 * tone(age, 1169 * steel) + 0.19 * tone(age, 1927 * steel));
  return envelope * (knock + ring);
}

const PROFILES = {
  diesel: {
    voices: 2,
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
    voices: 2,
    layers(t, low, body, grit, hiss) {
      // Linke und rechte Kette schlagen leicht versetzt, mit wechselnder Belastung am Antriebsrad.
      const flutter = 0.068 * tone(t, 3.5) + 0.035 * tone(t, 7);
      const left = trackLink(20 * t + flutter, 20, 1, grit, hiss);
      const right = trackLink(21.5 * t + 0.43 - flutter, 21.5, 0.89, grit, hiss);
      const load = 0.89 + 0.13 * tone(t, 3) + 0.07 * tone(t, 5.5);
      const clatter = load * (left + 0.76 * right);
      return [
        0.23 * tone(t, 31) + 0.19 * tone(t, 62) + 0.11 * tone(t, 93) + 0.64 * low + 0.22 * body,
        0.11 * body + clatter / (1 + 0.29 * Math.abs(clatter)),
      ];
    },
    drive(speed) {
      return {
        level: 0.1 + 0.9 * Math.sqrt(speed),
        rpm: 0.76 + 0.51 * speed,
        detail: speed ? 0.46 + 1.04 * Math.sqrt(speed) : 0,
        detailRpm: 0.30 + 0.96 * speed,
      };
    },
  },
  jet: {
    voices: 2,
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
    voices: 2,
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
    voices: 1,
    layers(t, low, body, grit) {
      const blades = 0.7 + 0.18 * tone(t, 4) + 0.12 * tone(t, 7);
      return [blades * (0.23 * tone(t, 68) + 0.20 * tone(t, 136) + 0.46 * low), 0.67 * body + 0.25 * grit + 0.095 * tone(t, 271)];
    },
    drive: (speed, u) => ({ level: jetGrounded(u) ? 0.28 + 0.5 * speed : 0.7 + 0.3 * speed, rpm: 0.74 + 0.32 * speed, detail: 0.45 + 0.35 * speed }),
  },
  drone: {
    voices: 1,
    layers(t, low, body, grit) {
      const vibration = 0.68 + 0.2 * tone(t, 12) + 0.12 * tone(t, 23);
      return [vibration * (0.35 * tone(t, 144) + 0.24 * tone(t, 288)), 0.13 * tone(t, 436) + 0.21 * grit];
    },
    drive: (speed) => ({ level: 0.62 + 0.38 * speed, rpm: 0.82 + 0.52 * speed, detail: 0.6 }),
  },
};

// Kontakt mit dem Boden: durchgehendes Reifenrauschen, Fugen, einzelne Steine und weiches Einsinken.
const SURFACES = {
  asphalt: { metal: 0.94, trackHz: 4050, layer: (t, low, body, grit, hiss) => [0.26 * body + 0.30 * grit + 0.37 * hiss] },
  paving: {
    metal: 1.12, trackHz: 5950,
    layer(t, low, body, grit) {
      const joint = pulse(t, 11, 0.35) + 0.55 * pulse(t, 11, 0.25, 0.65);
      return [0.3 * body + joint * (0.66 * grit + 0.15 * tone(t, 490) + 0.12 * tone(t, 803))];
    },
  },
  gravel: {
    metal: 0.86, trackHz: 3250,
    layer(t, low, body, grit, hiss) {
      const chips = 0.11 + 0.90 * pulse(t, 17.5, 0.42) + 0.46 * pulse(t, 11, 0.30, 0.18);
      return [0.22 * body + chips * (0.78 * grit + 0.63 * hiss + 0.095 * tone(t, 2107))];
    },
  },
  earth: {
    metal: 0.75, trackHz: 2450,
    layer(t, low, body, grit) {
      return [(0.48 + 0.44 * pulse(t, 8.5, 0.72)) * (0.42 * low + 0.53 * body + 0.10 * grit)];
    },
  },
  mud: {
    metal: 0.59, trackHz: 1220,
    layer(t, low, body, grit) {
      const slap = pulse(t, 6.5, 0.68) + 0.48 * pulse(t, 9.5, 0.53, 0.31);
      return [0.19 * low + slap * (0.81 * low + 0.44 * body + 0.12 * grit + 0.1 * tone(t, 146))];
    },
  },
};

function profileOf(u) {
  if (u.def.jet) return u.type === 'c130' ? 'prop' : 'jet';
  if (u.def.air) return u.type === 'drone' || u.type === 'fpv' ? 'drone' : 'heli';
  return hasTracks(u) ? 'tracks' : 'diesel';
}

/** Die Schleifen teilen sich Farbrauschen und bekommen einen weichen Übergang am Ende. */
function renderLoops(ctx, layers, count = 2) {
  const buffers = Array.from({ length: count }, () => ctx.createBuffer(1, LOOP, RATE));
  const data = buffers.map((buf) => buf.getChannelData(0));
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
    const sample = layers(i / RATE, low * 4, (body - low) * 2.4, (grit - body) * 1.8, (hiss - grit) * 1.6);
    for (let k = 0; k < count; k++) {
      if (i < LOOP) data[k][i] = sample[k];
      else {
        const j = i - LOOP;
        data[k][j] = sample[k] + (data[k][j] - sample[k]) * (j / OVERLAP);
      }
    }
  }
  return buffers;
}

function connectStereo(ctx, from, out, position = 0) {
  const pan = ctx.createStereoPanner?.();
  if (!pan) {
    from.connect(out);
    return null;
  }
  pan.pan.value = position;
  from.connect(pan);
  pan.connect(out);
  return pan;
}

/** Zwei dunkle, leicht versetzte Fassadenreflexionen hinter dem direkten Jetklang. */
function makeEcho(ctx, amp, out) {
  const wet = ctx.createGain();
  wet.gain.value = 0;
  wet.connect(out);
  const dark = ctx.createBiquadFilter();
  dark.type = 'lowpass';
  dark.frequency.value = 1450;
  dark.Q.value = 0;
  amp.connect(dark);
  for (const [seconds, position] of [[0.106, -0.55], [0.187, 0.55]]) {
    const early = ctx.createDelay(0.25);
    early.delayTime.value = seconds;
    dark.connect(early);
    connectStereo(ctx, early, wet, position);
  }
  return wet;
}

function makeVoice(ctx, out, buffers, kind, budget) {
  // Zwei Quellen, zwei Pegel und ein Filter, dazu ggf. Stereo, Kettenfilter und Jet-Echos.
  const stereo = ctx.createStereoPanner ? 1 : 0;
  const extra = kind === 'jet' ? 4 + 2 * stereo : kind === 'tracks' ? 1 : 0;
  if (!budget.take(5 + stereo + extra, MIX.reserve)) return null;
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const detail = ctx.createGain();
  detail.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0;
  filter.connect(amp);
  const trackFilter = kind === 'tracks' ? ctx.createBiquadFilter() : null;
  if (trackFilter) {
    trackFilter.type = 'lowpass';
    trackFilter.Q.value = 0;
    trackFilter.connect(filter);
  }
  detail.connect(trackFilter ?? filter);
  const pan = connectStereo(ctx, amp, out);
  const echo = kind === 'jet' ? makeEcho(ctx, amp, out) : null;
  const ground = kind === 'tracks' || kind === 'diesel';
  const offset = phases.next(); // unabhängige Phase bei zwei Fahrzeugen derselben Bauart
  const sources = buffers.map((buffer, i) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(i === 0 ? filter : detail);
    src.start(0, offset);
    return src;
  });
  return { budget, unit: null, amp, detail, filter, pan, sources, echo, ground, trackFilter, contact: null, heading: null };
}

function fadeContact(voice, time, immediate = false) {
  if (!voice.contact) return;
  const { src, gain } = voice.contact;
  gain.gain.setTargetAtTime(0, time, 0.032);
  src.stop(time + (immediate ? 0 : 0.15));
  voice.contact = null;
}

function followSurface(ctx, buffers, voice, target, game, time, turn) {
  if (!game || !target.speed) {
    fadeContact(voice, time);
    return null;
  }
  const u = target.unit;
  const kind = surfaceAt(game, u.x, u.y);
  const profile = SURFACES[kind];
  if (kind !== voice.contact?.kind) {
    fadeContact(voice, time);
    if (!voice.budget.take(2, MIX.reserve)) return profile;
    if (!buffers[kind]) [buffers[kind]] = renderLoops(ctx, profile.layer, 1);
    const src = ctx.createBufferSource();
    src.buffer = buffers[kind];
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain);
    gain.connect(voice.filter);
    voice.budget.watch([src], gain);
    src.start(0, phases.next());
    voice.contact = { kind, src, gain };
  }
  const { src, gain } = voice.contact;
  src.playbackRate.setTargetAtTime(0.48 + 0.94 * target.speed + 0.12 * turn, time, 0.09);
  gain.gain.setTargetAtTime(Math.sqrt(target.speed) * (voice.trackFilter ? 0.84 + 0.28 * turn : 0.76), time, 0.055);
  return profile;
}

function follow(ctx, buffers, voice, target, time, mix, scene) {
  const variance = 1 + (target.unit.id % 13 - 6) * 0.006;
  const air = voice.echo && scene ? jetAcoustics(scene.game, scene.camera, target.unit) : null;
  const pitch = (air?.pitch ?? 1) * variance;
  const heading = target.unit.angle ?? 0;
  const delta = heading - (voice.heading ?? heading);
  const turn = voice.trackFilter ? clamp(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * 1.35) : 0;
  const surface = voice.ground ? followSurface(ctx, buffers, voice, target, scene?.game, time, turn) : null;
  const metal = voice.trackFilter ? (surface?.metal ?? 1) * (1 + 0.28 * turn) : 1;
  voice.unit = target.unit;
  voice.heading = heading;
  voice.amp.gain.setTargetAtTime(target.gain * mix, time, 0.055);
  voice.pan?.pan.setTargetAtTime(target.pan, time, 0.045);
  voice.filter.frequency.setTargetAtTime(580 + 6800 * target.clarity ** 2, time, 0.08);
  voice.trackFilter?.frequency.setTargetAtTime(surface?.trackHz ?? 4900, time, 0.065);
  voice.detail.gain.setTargetAtTime(target.detail * metal, time, 0.065);
  voice.sources[0].playbackRate.setTargetAtTime(target.rpm * pitch, time, 0.1);
  voice.sources[1].playbackRate.setTargetAtTime((target.detailRpm ?? target.rpm) * pitch, time, 0.1);
  voice.echo?.gain.setTargetAtTime(air?.echo ?? 0, time, 0.14);
}

function release(voice, time, immediate) {
  voice.unit = null;
  voice.heading = null;
  fadeContact(voice, time, immediate);
  if (immediate) {
    for (const node of [voice.amp, voice.echo]) {
      if (!node) continue;
      node.gain.cancelScheduledValues(time);
      node.gain.setValueAtTime(0, time);
    }
  } else {
    voice.amp.gain.setTargetAtTime(0, time, 0.022);
    voice.echo?.gain.setTargetAtTime(0, time, 0.12);
  }
}

/** Positionsgebundene Fahrzeugstimmen mit begrenzter Zahl je Bauart. */
export class Engines {
  constructor(ctx, out, budget = new NodeBudget()) {
    this.budget = budget;
    this.ctx = ctx;
    this.out = out;
    this.surfaceBuffers = {};
    this.banks = Object.fromEntries(Object.keys(PROFILES).map((kind) => [kind, { voices: [], buffers: null }]));
  }

  /** Die im Ausschnitt lautesten Einheiten auswählen und bestehende Stimmen möglichst am Fahrzeug lassen. */
  update(units, locate, scene = null) {
    const candidates = Object.fromEntries(Object.keys(PROFILES).map((kind) => [kind, []]));
    for (const u of units) {
      if (!u.alive || u.def.armor === 'inf' || u.parked || u.heli?.phase === 'landed') continue;
      const relativeSpeed = clamp((u.speedNow ?? 0) / u.def.speed);
      const speed = relativeSpeed < 0.025 ? 0 : relativeSpeed;
      if (!u.def.air && !speed && u.fuel <= 0) continue;
      const loc = locate(u);
      if (!loc || loc.distance > MAX_DISTANCE) continue;
      const kind = profileOf(u);
      const profile = PROFILES[kind];
      // Kamerazentrum, Bildschirmrand und Zoom wirken auch innerhalb des Bilds auf den Klang.
      const clarity = loc.clarity;
      const drive = profile.drive(speed, u);
      const gain = levels[kind] * drive.level * loc.vol * clarity;
      if (gain < levels.minGain) continue;
      const retained = this.banks[kind].voices.some((voice) => voice.unit === u);
      candidates[kind].push({ ...drive, unit: u, gain, pan: loc.pan, clarity, speed, rank: gain * (retained ? 1.15 : 1) });
    }
    // Erst je Bauart begrenzen, dann die lautesten über alle Gruppen auswählen.
    const loudest = [];
    for (const [kind, targets] of Object.entries(candidates)) {
      targets.sort((a, b) => b.rank - a.rank);
      targets.length = Math.min(targets.length, PROFILES[kind].voices);
      loudest.push(...targets);
    }
    loudest.sort((a, b) => b.rank - a.rank);
    const selected = new Set(loudest.slice(0, levels.maxActive));
    let power = 0;
    for (const target of selected) power += target.gain ** 2;
    const mix = Math.min(1, levels.powerLimit / Math.sqrt(power));
    const time = this.ctx.currentTime;
    for (const [kind, targets] of Object.entries(candidates)) {
      while (targets.length && !selected.has(targets.at(-1))) targets.pop();
      const bank = this.banks[kind];
      const profile = PROFILES[kind];
      const available = [];
      for (const voice of bank.voices) {
        if (!voice.unit) {
          available.push(voice);
          continue;
        }
        const index = targets.findIndex((target) => target.unit === voice.unit);
        if (index >= 0) follow(this.ctx, this.surfaceBuffers, voice, targets.splice(index, 1)[0], time, mix, scene);
        else release(voice, time, false); // erst im nächsten Takt neu belegen, damit der alte Ort ausblendet
      }
      for (const target of targets) {
        let voice = available.shift();
        if (!voice) {
          if (bank.voices.length >= profile.voices) break;
          bank.buffers ??= renderLoops(this.ctx, profile.layers);
          voice = makeVoice(this.ctx, this.out, bank.buffers, kind, this.budget);
          if (!voice) break;
          bank.voices.push(voice);
        }
        follow(this.ctx, this.surfaceBuffers, voice, target, time, mix, scene);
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
