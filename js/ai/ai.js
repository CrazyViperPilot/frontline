// KI-Gegner (docs/archiv/verlauf.md §5, §10.2, §11.5). Steuert nur über game.issue und liest den Zustand. Kein DOM.
// Reihenfolge je Denkschritt: Stadt-KI, Lagebild, Strategieziel (strategy.js, Paket AISTR), Baustellen pflegen, Verteidigung, Rückzug, Expansion (FOB-Baustellen: Zone, Relais, Flanken),
// Forschung, Produktion (nur Hauptstadt), Verteidigungsgebäude und Mauer, Brücken, Baufahrzeuge, LKW (Lieferant/Pendler/Versorger), Sammelpunkte, Armee.

import { take } from './cooldown.js';
import { freshMemory, migrateMemory } from './memory.js';
import { PHASES } from './think/phases.js';
import { sense } from './think/sense.js';
import { buildMethods } from './army/build.js';
import { produceMethods } from './army/produce.js';
import { logisticsMethods } from './army/logistics.js';
import { combatMethods } from './army/combat.js';
import { conquestMethods } from './army/conquest.js';
import { coverMethods } from './army/cover.js';
import { transportMethods } from './army/transport.js';
import { strategyMethods } from './strategy.js';
import { bindAi } from '../game/replay.js';

export class AI {
  constructor(game, team, difficulty = 'normal', profile = null) {
    // Alle Felder (Bindung, Takt, Gedächtnis, cityMem, Profil, Strategie) kommen aus dem Register in js/ai/memory.js;
    // Vorgaben sind Fabriken (eigene Behälter je Team), die Reihenfolge entspricht dem bisherigen Konstruktor.
    Object.assign(this, freshMemory(game, team, difficulty, profile));

    game.issue(team, { type: 'setDifficulty', difficulty: this.difficulty }); // Team als KI markieren, Einkommensfaktor (Regel 2)
    bindAi(game, this); // Prüfsumme der Aufzeichnung nimmt den KI-Zustand (Replay-Vertrag §5, Selbstbindung)
  }

  update(dt) {
    if (this.game.winner !== null || this.game.teams[this.team].out) return; // ausgeschieden (Eroberung): nichts mehr tun
    this.timer += dt;
    if (this.timer < this.cfg.think) return;
    this.timer -= this.cfg.think;
    this.think();
  }

  think() {
    const ctx = { s: null };
    for (let i = 0; i < PHASES.length; i++) PHASES[i].run(this, ctx);
  }

  // ---- Lesen des Zustands ---------------------------------------------------------

  snapshot() {
    const { s, corridor } = sense(this.game, this.team, () => this.pickupWorks());
    this.corridor = corridor;
    return s;
  }

  /** Befehls-Drosselung: true, wenn der Schlüssel `secs` s lang nicht gesperrt war; dann sperrt once() ihn für `secs` s (cooldown.js). */
  once(key, secs) {
    return take(this.memo, key, secs, this.game.time);
  }

  /**
   * Ergänzt nach dem Laden eines älteren Standes fehlende Felder und Migrationen nach dem Register in js/ai/memory.js
   * (cityMem-Defaults und alte Sperrfelder, memo Map → Tabelle, hpRetreat Array → Set, strat/profile). Bindet die KI an ihr
   * Spiel (Prüfsumme der Aufzeichnung).
   */
  restoreMemory() {
    migrateMemory(this);
    if (this.game) bindAi(this.game, this); // nach dem Laden neu binden (Replay-Vertrag §5)
  }
}

Object.assign(AI.prototype, buildMethods, produceMethods, logisticsMethods, combatMethods, conquestMethods, coverMethods, transportMethods, strategyMethods);
