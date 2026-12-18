// Gemeinsame Mischpultwerte für WebAudio (§14). Pegel sind lineare Faktoren vor den Reglern.
// Die einzelnen Klangbausteine behalten ihre relativen Hüllkurven im jeweiligen Instrument.
export const MIX = {
  defaults: { sfx: 0.8, music: 0.5 },
  master: 2,
  maxNodes: 256, // alle gleichzeitig belegten Knoten, auch vorgeplante Noten und ausklingende Stimmen
  reserve: 24, // bei Gefechtslärm für Meldungen und Musik freihalten
  maxVoices: 26, // Einzelgeräusche, laute Effekte dürfen zehn weitere Plätze nutzen
  radioGap: 5, // Sekunden Audiozeit zwischen zwei Funksprüchen, unabhängig vom Spieltempo
  effects: {
    rifle: 0.8, smg: 0.7, mg: 0.8, tankMg: 0.8, ifvMg: 0.8, sniper: 0.85,
    cannon: 0.9, tankCannon: 1, ifvCannon: 0.68, grenade: 0.72, rpg: 0.7, rocket: 0.8,
    flare: 0.5, flak: 0.8, sam: 0.8, base: 0.7, mortar: 0.85,
    howitzerShot: 1, howitzerIncoming: 0.58, mlrsShot: 0.92, mlrsIncoming: 0.48,
    boomS: 0.6, boomM: 0.8, boomL: 1, howitzerImpact: 1, mlrsImpact: 0.96,
    dieInf: 0.6, dieAir: 0.45, intercept: 0.6, click: 0.6, order: 0.5,
    ready: 0.4, built: 0.45, alarm: 0.45, coin: 0.3, note: 0.4, win: 0.6, lose: 0.6,
    thunder: 0.7, radio: 0.32, bird: 0.065, cricket: 0.035,
  },
  // Ausgang: Kompressor (Schwelle dB, Verhältnis, Anstieg und Rückkehr s); dahinter fängt eine weiche Kennlinie Spitzen über 0,8 ab
  comp: { threshold: -16, ratio: 6, attack: 0.004, release: 0.16 },
  // Wegdrücken der übrigen Weltgeräusche bei schweren Schüssen: Tiefe bei voller Nähe (0–1), Haltezeit s, Rückkehr-Zeitkonstante s
  punch: {
    tankCannon: { depth: 0.5, hold: 0.07, release: 0.28 },
    ifvCannon: { depth: 0.25, hold: 0.04, release: 0.15 },
  },
  ambience: { rain: 0.2, wind: 0.052, snow: 0.095, city: 0.075 },
  engines: {
    master: 0.75, minGain: 0.005, powerLimit: 0.43, maxActive: 8,
    diesel: 0.32, tracks: 0.37, jet: 0.41, heli: 0.4, prop: 0.34, drone: 0.11,
  },
  music: {
    master: 0.5, pause: 0.3, quietDuck: 0.6,
    pad: 0.05, bell: 0.09, kick: 0.5, snare: 0.25, bass: 0.12,
    xmasPad: 0.042, xmasChime: 0.085, xmasSleigh: 0.16,
  },
};

/** Pro AudioContext ein Zähler. Vor dem Anlegen reservieren, erst bei ended freigeben.
 * Dauerhafte Knoten (auch stumme Motorschleifen) bleiben über Partiewechsel belegt.
 * AudioBuffer, AudioParam und der Ausgang des Browsers sind keine selbst erzeugten Knoten. */
export class NodeBudget {
  live = 0;
  peak = 0;

  take(count, reserve = 0) {
    if (this.live + count + reserve > MIX.maxNodes) return false;
    this.live += count;
    this.peak = Math.max(this.peak, this.live);
    return true;
  }

  free(nodes) {
    for (const n of nodes) n.disconnect();
    this.live -= nodes.length;
  }

  /** Ein Instrument kann mehrere Quellen an einem gemeinsamen Pegel haben. */
  watch(sources, gain) {
    let remaining = sources.length;
    for (const src of sources) {
      src.onended = () => {
        this.free([src]);
        if (--remaining === 0) this.free([gain]);
      };
    }
  }
}
