// Phasentabelle der KI (Paket „Schnitt“): geordnete Folge der Phasen eines Denkschritts, synchron von AI.think() durchlaufen.
// Feste Phasen und die 51 Fachmethoden in heutiger Reihenfolge; die Fachmethoden bleiben am Prototyp (Aufzeichner-Hüllen greifen).
import { MAX_PLACE, ZONE_BAN } from '../../data/ai.js';
import { clockTick, cityWehr, cityPhase } from './citytick.js';

/** Feste Phasen vor den Fachmethoden: Takt/Timer, Stadtwehr, Stadt-KI, Lagebild, Strategie, Vorbereitung. */
const HEAD_PHASES = [
  { key: 'takt', group: 'takt', run: (ai) => clockTick(ai) },
  { key: 'stadtwehr', group: 'stadt', run: (ai) => cityWehr(ai) },
  { key: 'stadt', group: 'stadt', run: (ai) => cityPhase(ai) },
  { key: 'lagebild', group: 'lagebild', run: (ai, ctx) => { ctx.s = ai.snapshot(); } },
  { key: 'strategie', group: 'strategie', run: (ai, ctx) => ai.strategize(ctx.s) },
  {
    key: 'vorbereitung',
    group: 'vorbereitung',
    run: (ai, ctx) => {
      ai.budget = MAX_PLACE;
      if (ai.hadZoneFob && !ctx.s.zoneFob) ai.zoneBan = ai.game.time + ZONE_BAN;
      ai.hadZoneFob = !!ctx.s.zoneFob;
    },
  },
];

/** Fachmethoden in heutiger Reihenfolge und Gruppe (wie test/kiablaufhelp.js PHASES). */
const METHOD_PHASES = [
  ['manageTransports', 'sicherheit'], ['defend', 'sicherheit'], ['retreat', 'sicherheit'], ['fallBack', 'sicherheit'], ['useAbilities', 'sicherheit'],
  ['expand', 'investition'], ['updateSead', 'investition'], ['scout', 'investition'], ['replaceCommander', 'investition'], ['research', 'investition'],
  ['gunships', 'investition'], ['gunshipOps', 'investition'], ['jets', 'investition'], ['recon', 'investition'], ['produce', 'investition'],
  ['paratroops', 'investition'],
  ['artillery', 'feuer'], ['artilleryFire', 'feuer'], ['shellEnemyRoads', 'feuer'],
  ['buildDefense', 'bauen'], ['buildWall', 'bauen'], ['fortify', 'bauen'], ['crewTowers', 'bauen'], ['buildDrill', 'bauen'],
  ['manageDrills', 'bauen'], ['drone', 'bauen'], ['kamikaze', 'bauen'], ['sappers', 'bauen'], ['minesweep', 'bauen'],
  ['minelay', 'bauen'], ['rebuildBridges', 'bauen'], ['bridgeLayers', 'bauen'], ['repairRoads', 'bauen'], ['excavators', 'bauen'],
  ['manageEngineers', 'bauen'],
  ['manageTrucks', 'logistik'], ['rally', 'logistik'],
  ['ungarrisonSmart', 'haeuser'], ['garrisonZone', 'haeuser'], ['stormHouses', 'haeuser'], ['fortifyHouses', 'haeuser'],
  ['army', 'armee'], ['heliAssault', 'armee'], ['focusFire', 'armee'], ['clearEnemyProps', 'armee'], ['sniperMicro', 'armee'],
  ['digIn', 'nachlauf'], ['takeCover', 'nachlauf'], ['engineerFieldworks', 'nachlauf'], ['guardCommander', 'nachlauf'], ['collectCrates', 'nachlauf'],
];

const methodPhase = (key, group) => {
  if (key === 'fortifyHouses') return { key, group, run: (ai) => ai.fortifyHouses() };
  if (key === 'army') return { key, group, run: (ai, ctx) => ai[ai.game.mode.aiArmy](ctx.s) };
  return { key, group, run: (ai, ctx) => ai[key](ctx.s) };
};

/** Geordnete, eingefrorene Phasentabelle: feste Phasen und danach die 51 Fachmethoden. */
export const PHASES = Object.freeze(
  [...HEAD_PHASES, ...METHOD_PHASES.map(([key, group]) => methodPhase(key, group))].map((p) => Object.freeze(p)),
);
