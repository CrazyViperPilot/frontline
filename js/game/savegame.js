// Spielstand eines laufenden Spiels (Game + KI) als JSON-Abbild und zurück. Kein DOM. Technik: core/snapshot.js.
import { QUICK, BALANCE } from '../data/balance.js';
import { UNITS } from '../data/units.js';
import { BUILDINGS } from '../data/buildings.js';
import { MAPGEN } from '../data/mapgen.js';
import { CITY } from '../data/city.js';
import { KIND_ID } from '../data/citykinds.js';
import * as AI_CONST from '../data/ai.js';
import { encode, decode } from '../core/snapshot.js';
import { Game } from './game.js';
import { gridDelta, patchGrid } from './grid.js';
import { Fog } from './fog.js';
import { Relief, reliefOf, keepRelief } from './relief.js';
import { terrainGrid } from './mapdata.js';
import { migrateResearch } from './research.js';
import { ensureMega } from './city/mega.js';
import { AI } from '../ai/ai.js';

/** Feste Spielwerte: Verweise darauf werden nicht kopiert. */
const STATICS = { QUICK, BALANCE, UNITS, BUILDINGS, MAPGEN, CITY, AI_CONST };
// Grid und Relief fehlen mit Absicht: beide entstehen beim Laden neu; ein Verweis von anderswo bricht das Speichern ab, statt still
// eine Kopie zu speichern, die nach dem Laden nicht mehr dasselbe Objekt wäre.
const CLASSES = { Game, Fog, AI };

/** Version des Abbilds; bei inkompatibler Änderung der Spielzustände erhöhen (alte Stände werden dann nicht geladen). */
// 2 seit v5.14: größere Karte (11072 px). 3 seit v5.56: Migrationen alter Stände entfernt (Flughafen, Universität und Werke als
// Einzelzellen, alter Forschungsbaum, FOB-Baustellen, F-16 mit einer Waffe); Daniels Entscheidung: alte Stände müssen nicht laden.
// 4 seit v5.58: Buchhaltung der Stadt-KI in der KI-Instanz (AI.cityMem) statt im Stadtzustand.
// 5 seit v5.62: ohne Abgeleitetes (Review-Paket P9): Gelände (game.relief) nur als Grobraster oder gar nicht, Raster (game.grid) nur
// als Unterschied zum Raster der Karte; Sichtfelder der Entities nur als Ort der Berechnung (fog.js), Arbeitsspeicher des Nebels gar nicht.
// 6 seit Paket „Import“: Rohwaren kommen von außerhalb der Karte; Förderanlage und Hütte sind Platzhalter, Gleis und Güterbahnhof neu,
// die Stadt hat kein Vorkommen-Raster mehr und andere Stadtzahlen (alte Stände laden nicht).
export const SAVE_FORMAT = 6;

/**
 * Grundraster je Karte (terrainGrid), damit Autospeichern es nicht jedes Mal neu rastert (rund 10 ms); nur zum Vergleichen, nie
 * verändert. Es muss zur Karte von jetzt passen (das Laden rastert die gespeicherte Karte): Räumen streicht Stadthäuser aus
 * map.town.buildings, darum gilt es nur, solange Gelände und Listen der Karte dieselben Objekte mit derselben Länge sind.
 */
const bases = new WeakMap(); // Karte → { key, grid }

function baseGrid(map, relief) {
  const lists = [map.obstacles, map.town?.buildings, map.town?.trees, map.trees, map.fords, map.props];
  const key = [relief, ...lists, ...lists.map((l) => l?.length)];
  let b = bases.get(map);
  if (!b || b.key.some((v, i) => v !== key[i])) bases.set(map, (b = { key, grid: terrainGrid(map, relief) }));
  return b.grid;
}

/**
 * Gelände für den Spielstand: null, wenn es genau dem Text map.relief entspricht (Karten aus dem Editor), sonst nur das Grobraster
 * (Zufallskarten: der Generator rechnet mit ungerundeten Höhen, map.relief hält sie auf 2 px gerundet). Das Feinraster entsteht
 * beim Laden daraus neu (Relief-Konstruktor).
 */
const sameAsText = new WeakMap(); // Relief → entspricht es map.relief?

function reliefDesc(map, relief) {
  let same = sameAsText.get(relief);
  if (same === undefined) {
    const d = Relief.decode(map.relief);
    same = !!d && d.coarse.length === relief.coarse.length && d.coarse.every((v, i) => v === relief.coarse[i]);
    sameAsText.set(relief, same);
  }
  return same ? null : { coarse: relief.coarse };
}

/**
 * Spielstand als JSON-Abbild. Abgeleitetes fehlt: das Gelände entsteht beim Laden aus `map.relief` bzw. dem Grobraster, das Raster
 * aus der Karte (terrainGrid) plus dem gespeicherten Unterschied (Gebäude, Brücken, gerodete und gebaggerte Zellen …).
 */
export function snapshotGame(game, ai) {
  const replace = new Map([[game.grid, gridDelta(game.grid, baseGrid(game.map, game.relief))]]);
  if (game.relief) replace.set(game.relief, reliefDesc(game.map, game.relief));
  return encode({ game, ai }, STATICS, CLASSES, replace);
}

export function restoreGame(data) {
  let dec;
  try {
    dec = decode(data, STATICS, CLASSES);
  } catch (err) {
    // Sendemast ausgebaut (Paket „Ohne Sendemast“): Stände mit gebautem Mast verweisen auf BUILDINGS.radio, das es nicht mehr gibt
    if (/BUILDINGS.radio\b/.test(String(err?.message))) throw new Error('Spielstand mit Sendemast wird nicht mehr unterstützt'); // Pfad mit \u0001 getrennt
    throw err;
  }
  const { game, ai } = dec;
  if (!game.city) throw new Error('Spielstand ohne Stadt wird nicht mehr unterstützt'); // Plan „Stadt ist Kern“ (S2f)
  for (const a of [ai].flat()) a?.restoreMemory?.(); // Stände vor dem KI-Gedächtnis (cooldown.js): fehlende Felder ergänzen
  game.sapperMines ??= []; // Stände vor Paket E8 haben keine Pionier-Minen
  game.steps ??= Math.round(game.time * BALANCE.tickRate); // Stände vor Paket „Replays“: Schrittzähler aus der Spielzeit
  game.replay ??= null; // Stände vor Paket „Replays“: ohne Aufzeichnung
  game.squads ??= []; // Stände vor Paket GRP: ohne Verbände (SAVE_FORMAT bleibt)
  const rd = game.relief;
  game.relief = rd ? new Relief(rd.coarse) : reliefOf(game.map);
  if (rd) keepRelief(game.map, game.relief); // Darstellung (reliefOf) zeigt dasselbe Gelände wie die Simulation
  game.grid = patchGrid(terrainGrid(game.map, game.relief), game.grid);
  game.restoreAccessors();
  // Paket „Rathaus und Lager“: ältere Stände hielten den Vorrat in der Hauptstadt und haben kein Lager (ein zerstörtes Lager hinterlässt
  // dagegen einen leeren Vorrat)
  for (const c of game.city) {
    const m = game.mainFob(c.team);
    if (m?.store && !game.depotOf(c.team) && Object.values(m.store).some((v) => v > 0)) throw new Error('Spielstand vor „Rathaus und Lager“ wird nicht mehr unterstützt');
  }
  // Paket „Ein Lagertyp“: die Lagerhalle (Nummer 28) ist stillgelegt, ihre Zellen hätten keine Größe mehr
  if (game.city.some((c) => c.kind.includes(KIND_ID.warehouse))) throw new Error('Spielstand mit Lagerhalle wird nicht mehr unterstützt');
  for (const c of game.city) ensureMega(c); // ältere Spielstände ohne Megawerk-Feld
  migrateResearch(game); // Stände vor dem Baum nach Einheiten: Forschung erstattet, neu ab Stufe 1
  return { game, ai };
}
