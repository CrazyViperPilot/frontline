// KI-Gegner (docs/archiv/verlauf.md §5, §10.2, §11.5). Steuert nur über game.issue und liest den Zustand. Kein DOM.
// Reihenfolge je Denkschritt: Stadt-KI, Lagebild, Strategieziel (strategy.js, Paket AISTR), Baustellen pflegen, Verteidigung, Rückzug, Expansion (FOB-Baustellen: Zone, Relais, Flanken),
// Forschung, Produktion (nur Hauptstadt), Verteidigungsgebäude und Mauer, Brücken, Baufahrzeuge, LKW (Lieferant/Pendler/Versorger), Sammelpunkte, Armee.

import { CITY } from '../data/city.js';
import { aiCity, aiRaid, aiDefend } from './cityai.js';
import { take, prune } from './cooldown.js';
import { MAX_PLACE, ZONE_BAN } from '../data/ai.js';
import { freshMemory, migrateMemory } from './memory.js';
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
    prune(this.memo, this.game.time);
    this.cityTimer = (this.cityTimer ?? 0) + this.cfg.think;
    aiRaid(this.game, this.team, this.difficulty, this.cfg.think, this.cityMem); // Angriffe auf die gegnerische Stadt (Werke zuerst)
    aiDefend(this.game, this.team, this.cityMem); // eigene Stadt verteidigen
    if (this.cityTimer >= CITY.ai.interval[this.difficulty] / this.prio('city')) {
      this.cityTimer = 0;
      if (this.usesStrategy()) this.cityMem.fleet = this.prio('fleet'); // Stellplätze für die Jets der Persönlichkeit (STYLE)
      aiCity(this.game, this.team, this.difficulty, this.cityMem); // Stadt ausbauen: Ringe, Viertel, Einfuhr, Markt (cityai.js)
    }
    const s = this.snapshot();
    this.strategize(s); // Strategieziel und Prioritäten (Paket AISTR), bevor die Fachmodule sie lesen
    this.budget = MAX_PLACE;
    if (this.hadZoneFob && !s.zoneFob) this.zoneBan = this.game.time + ZONE_BAN;
    this.hadZoneFob = !!s.zoneFob;
    this.manageTransports(s); // laufende Truppentransporte pflegen, Not-Absitzen & Sicherheits-Timeouts (Paket „KI-Truppentransport“)
    this.defend(s);
    this.retreat(s);
    this.fallBack(s);
    this.useAbilities(s); // Forschungs-Fähigkeiten: Nebelwerfer (log5) und Minenleger (log7) (Paket „KI-Fähigkeiten“)
    this.expand(s); // FOB-Fahrzeuge ausbilden, hinschicken und aufbauen
    this.updateSead(s); // gesichtete gegnerische Flugabwehr für SEAD-Schleife erfassen (Paket „KI-Aufklärung und SEAD“)
    this.scout(s); // vor produce: der Späher bekommt das Geld zuerst
    this.replaceCommander(s);
    this.research(s); // vor produce: die nächste Stufe bekommt das Geld zuerst
    this.gunships(s); // vor produce: der erste Kampfhubschrauber bekommt das Geld zuerst (Paket „KI-Einheiten“)
    this.gunshipOps(s); // Kampfhubschrauber: Luftnahunterstützung vom Heliport aus (Paket „Hubschrauber im Gefecht“)
    this.jets(s); // Fliegerhorst: Jets kaufen und losschicken (seit v5.03); vor produce, sonst bekommen die Bodentruppen alles Geld (Paket „Jets und Späher“)
    this.recon(s); // Fliegerhorst: U-2 zur Aufklärung (seit v5.83)
    this.produce(s);
    this.paratroops(s); // Fliegerhorst: C-130 + Fallschirmjäger im Spätspiel aus Überschuss (Paket „KI-Truppentransport“)
    this.artillery(s); // Panzerhaubitzen hinter der Armee in Stellung (seit v5.26)
    this.artilleryFire(s); // Mörsertrupps und Raketenwerfer feuern auf Ziele (K2)
    this.shellEnemyRoads(s); // Straßenkrieg per Artillerie auf Schwer (Paket „KI-Pioniertechnik und Straßenkrieg“)
    this.buildDefense(s);
    this.buildWall(s);
    this.fortify(s);
    this.crewTowers(s); // Türme besetzen, jeden Denkschritt (Paket „Turmbesatzung“)
    this.buildDrill(s); // Bohrer an der Zonen-FOB (Klassisch, Normal & Schwer; Paket „KI-Hot-Zone“)
    this.manageDrills(s); // bereite Bohrer aktivieren, wenn Treibstoff und Zonenpräsenz reichen
    this.drone(s); // Aufklärungsdrohne am Heliport, nach der Festung: sie bekommt nur Geld, das übrig ist (K3)
    this.kamikaze(s); // Kamikazedrohnen greifen Panzer nahe der Zone an (K3)
    this.sappers(s); // Pioniere in der Kaserne (K4)
    this.minesweep(s); // sichtbare gegnerische Minen räumen, wenn sicher (Paket „KI-Pioniere reparieren“)
    this.minelay(s); // Pioniere legen Minen im Bauradius der vordersten FOB (K4)
    this.rebuildBridges(s);
    this.bridgeLayers(s); // Brückenleger für umkämpfte/ferne zerstörte Schlüsselbrücken (Paket „KI-Pioniertechnik und Straßenkrieg“)
    this.repairRoads(s); // Schutt eigener Straßen räumen (Paket „Straßen“)
    this.excavators(s); // situativer Bagger bei blockiertem Stadtwachstum (Paket „KI-Pioniertechnik und Straßenkrieg“)
    this.manageEngineers(s);
    this.manageTrucks(s);
    this.rally(s);
    this.ungarrisonSmart(s); // einsturzgefährdete Gebäude und sichere Hinterland-Häuser räumen (Paket „KI-Einheiten-Mikro“)
    this.garrisonZone(s);
    this.stormHouses(s); // Häuser stürmen (seit v5.67)
    this.fortifyHouses(); // eigene Besatzungshäuser ausbauen (seit v5.67)
    this[this.game.mode.aiArmy](s); // Armee je Spielart (modes.js: army bzw. conquestArmy)
    this.heliAssault(s); // Transporthubschrauber-Luftlandung bei freier Kapazität (Paket „KI-Truppentransport“)
    this.focusFire(s); // Fokusfeuer auf Hochwertziele und besetzte Häuser (Paket „KI-Einheiten-Mikro“)
    this.clearEnemyProps(s); // gegnerische Feldstellungen räumen (Paket „KI-Pioniertechnik und Straßenkrieg“)
    this.sniperMicro(s); // Scharfschützen hinter der Front hinlegen und ausweichen (Paket „KI-Einheiten-Mikro“)
    this.digIn(s); // nach der Armee: wer untätig bleibt, gräbt sich ein (Paket „Deckung“, cover.js)
    this.takeCover(s); // und besetzt freie eigene Sandsack-Stellungen
    this.engineerFieldworks(s); // untätige Baufahrzeuge setzen Hesco-/Jersey-Barrieren an vorderen FOBs und Engpässen (Paket „KI-Phalanx und Feldstellungen“)
    this.guardCommander(s);
    this.collectCrates(s); // nach der Welle: Kisten holen nur, die zurückbleiben (Reserve, Nachschub)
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
