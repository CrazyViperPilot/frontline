// Tiefenprofilierung der Stadt-KI (Arbeitspaket „Profil“, Plan ki-performance.md):
// Zerlegt aiCity in seine einzelnen Funktionsaufrufe, misst Eigenzeit, inklusive Zeit, Perzentile,
// Allokationen (V8 Heap Sampling), Mehrfachberechnungen im selben Denkschritt und Ursachen vollständiger
// Transport-Neuaufbauten in Spielminute 20 bis 30 – ohne Änderungen am produktiven Spielcode oder an
// bestehenden Messwerkzeugen.
//
// Betriebsarten:
//   browser  Chromium (Playwright via tools/smoke.mjs openGame) mit ?stress=20&perf=1&seed=S:
//            Lauf 1 unverändert (nur äußere ai.update-Zeit), Lauf 2 mit CDP-CPU-Profiler (50 µs)
//            und CDP-Heap-Sampling (4 KB) über Minute 20–30 sowie gezielten Einzelprofilen für Spitzen.
//   node     Direkter Simulationslauf in Node (stress = exakt wie ?stress=20, buildRules: false;
//            natur = exakt wie Startmenü / f6-cityperf.mjs, buildRules: true):
//            --level raw    ohne Laufzeit-Instrumentierung (+ optional --inspector V8-CPU/Heap-Profil)
//            --level coarse nur Top-/Mid-Level-Funktionen von aiCity (ohne Mikro-Helfer)
//            --level full   alle Zielfunktionen inkl. buildAllowed, buildWhy, enemyNear, gridBfs,
//                           transport.build und c.ver-Änderungsursachen
//
// Aufruf:
//   NODE_PATH=/tmp/pw-node node tools/ki-profil.mjs browser --seed 7 --json /tmp/prof-b7.json
//   node tools/ki-profil.mjs node --seed 7 --mode stress --level raw --inspector --json /tmp/prof-n7-raw.json
//   node tools/ki-profil.mjs node --seed 7 --mode stress --level full --json /tmp/prof-n7-full.json
//   node tools/ki-profil.mjs node --seed 7 --mode natur --level full --json /tmp/prof-n7-natur.json
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { registerHooks } from 'node:module';
import inspector from 'node:inspector';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');

/** Perzentil (0..1) aus einer aufsteigend sortierten Zahlenliste. */
function pct(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

/** Grundstatistik einer Zahlenreihe (n, sum, mean, p50, p95, p99, max). */
function statsOf(values) {
  const n = values.length;
  if (!n) return { n: 0, sum: 0, mean: 0, p50: 0, p95: 0, p99: 0, max: 0 };
  let sum = 0;
  for (let i = 0; i < n; i++) sum += values[i];
  const s = [...values].sort((a, b) => a - b);
  return { n, sum, mean: sum / n, p50: pct(s, 0.5), p95: pct(s, 0.95), p99: pct(s, 0.99), max: s[n - 1] };
}

/** Befehlszeile lesen. */
function parseArgs(argv) {
  const cmd = argv[2] ?? 'node';
  const get = (name, def = null) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && i + 1 < argv.length ? argv[i + 1] : def;
  };
  const has = (name) => argv.includes(`--${name}`);
  const spikesRaw = get('spike-steps', null);
  const spikeSteps = spikesRaw ? spikesRaw.split(',').map((s) => Number.parseInt(s, 10)).filter(Number.isFinite) : [];
  return {
    cmd,
    seed: Number.parseInt(get('seed', '7'), 10) || 7,
    mode: get('mode', 'stress'),
    level: get('level', 'full'),
    pass: get('pass', 'uninstrumented'),
    minFrom: Number(get('min-from', '20')) || 20,
    minTo: Number(get('min-to', '30')) || 30,
    stress: Number.parseInt(get('stress', '20'), 10) || 20,
    inspector: has('inspector'),
    noHeap: has('no-heap'),
    cpuInterval: Number.parseInt(get('cpu-interval', '100'), 10) || 100,
    topSpikes: Math.max(1, Number.parseInt(get('top-spikes', '6'), 10) || 6),
    spikeSteps,
    json: get('json', null),
    quiet: has('quiet'),
  };
}

/** Zielfunktionen nach Modul (relativer Pfad ab Repo-Wurzel) und Instrumentierungsstufe. */
const COARSE_TARGETS = {
  'js/ai/city/build.js': ['aiCity'],
  'js/ai/city/grow.js': ['growCells', 'growContext', 'workSpot', 'linkPath', 'netChanged', 'chooseKind', 'placeCell', 'findClearableNear'],
  'js/ai/city/roads.js': ['aiEdge', 'supplyGoal', 'linkSpare', 'outletsOf', 'keepsOutlets', 'keepsPassage', 'extendNet', 'connectNear', 'linkField', 'linkPaths', 'atNet', 'aiConnect', 'aiLanes'],
  'js/ai/city/common.js': ['nearCells', 'aiCandidates'],
  'js/ai/city/need.js': ['aiNeed', 'homeless'],
  'js/ai/city/station.js': ['importWatch', 'aiStation', 'stationBusy'],
  'js/ai/city/park.js': ['parkSite', 'parkSlots', 'parkSpot'],
  'js/ai/city/warehouse.js': ['aiWarehouse', 'aiHallTrainer', 'aiDepot'],
  'js/ai/city/airbase.js': ['aiAirport', 'aiHeliDepots'],
  'js/ai/city/market.js': ['aiMarket'],
  'js/ai/city/factory.js': ['aiFactoryUpgrade'],
  'js/game/transport.js': ['transportOf', 'build', 'nearestField', 'pathFrom', 'adjacentOwners', 'routeOf', 'fedNearby', 'transportInfo', 'supplyOf'],
  'js/game/roads.js': ['laneGrid'],
  'js/game/city/roadnet.js': ['roadReach', 'mainRoadReach', 'mainZone', 'connectRoad', 'connectCells', 'connectPath', 'importReach', 'connectEdge'],
  'js/game/city/gridbfs.js': ['gridBfs', 'bfsPath'],
  'js/game/city/cells.js': ['enemyNear', 'stampDisc', 'roadLinked', 'roadLinkWhy', 'fitBig', 'mainAccess'],
  'js/game/city/state.js': ['rebuildList', 'totals', 'updateClaim'],
  'js/game/city/commands.js': ['cmdCity', 'placeBig', 'cmdCityUpgrade'],
};

const MICRO_TARGETS = {
  'js/ai/city/common.js': ['inDanger', 'roadFree', 'touchesRoad'],
  'js/ai/city/roads.js': ['walkCell'],
  'js/game/city/cells.js': ['buildAllowed', 'buildWhy', 'canZone', 'cellFree', 'bigFits', 'accessCells', 'nbrsOf', 'hasRoad', 'depotCell', 'inClaim', 'roadsAround', 'townHallCells'],
};

function targetMapFor(level) {
  const out = {};
  for (const [f, list] of Object.entries(COARSE_TARGETS)) out[f] = [...list];
  if (level === 'full') {
    for (const [f, list] of Object.entries(MICRO_TARGETS)) out[f] = [...(out[f] ?? []), ...list];
  }
  return out;
}

/**
 * Laufzeit-Transformator (nur im Speicher via module.registerHooks, keine Dateiänderung auf Platte):
 * benennt ausgewählte Top-Level-Funktionsdeklarationen um und ergänzt Hüllfunktionen mit eigenem Aufrufstapel.
 */
function installNodeHooks(level) {
  const targets = targetMapFor(level);
  const fns = []; // id -> { id, file, name, label, micro }
  const idByLabel = new Map();
  const microSet = new Set();
  for (const [f, list] of Object.entries(MICRO_TARGETS)) for (const n of list) microSet.add(`${f}:${n}`);

  const regFn = (file, name) => {
    const short = file.replace(/^js\//, '');
    const label = `${name} (${short})`;
    if (idByLabel.has(label)) return idByLabel.get(label);
    const id = fns.length;
    fns.push({ id, file, name, label, micro: microSet.has(`${file}:${name}`) });
    idByLabel.set(label, id);
    return id;
  };

  // Laufzeit-Zustand im globalen Objekt (nur für dieses Profilierungswerkzeug)
  const MAX_CALL_SAMPLES = 250000;
  const kp = {
    active: false,
    inAiCity: false,
    aiCityDepth: 0,
    stack: [],
    fns,
    // Gesamtstatistik innerhalb von aiCity (nach Funktions-ID)
    stats: [],
    // Gesamtstatistik außerhalb von aiCity (für transportOf / build / roadLinked / enemyNear)
    outStats: [],
    // Aktueller aiCity-Schritt (wird bei Eintritt angelegt, bei Austritt abgeschlossen)
    curStep: null,
    // Aktueller Kontext (Schritt, Team, Spielzeit)
    simStep: 0,
    simTime: 0,
    curTeam: -1,
    // Aktuelle c.ver-Änderungen je Stadt (zur Ursachenzuordnung von transport.build)
    lastVerReason: new Map(), // team -> [{ step, time, inAiCity, reason, stackTop, cmdKind }]
    verEvents: [], // alle c.ver-Änderungen in Minute 20–30
    rebuildEvents: [], // alle transport.build-Aufrufe in Minute 20–30
    aiCitySteps: [], // Zusammenfassung jedes aiCity-Aufrufs in Minute 20–30
    activeCmd: null, // aktueller game.issue-Befehl
    ensureStats(id) {
      while (this.stats.length <= id) {
        this.stats.push({
          calls: 0,
          selfMs: 0,
          inclMs: 0,
          maxCallIncl: 0,
          maxCallSelf: 0,
          callInclSamples: [],
          callSelfSamples: [],
          stepsCalled: 0,
          multiSteps: 0,
          maxCallsInStep: 0,
          stepIncl: [],
          stepSelf: [],
          slow16Incl: 0,
          slow25Incl: 0,
          slow50Incl: 0,
          slow100Incl: 0,
          slow16Self: 0,
          slow25Self: 0,
          slow50Self: 0,
          slow100Self: 0,
        });
        this.outStats.push({ calls: 0, selfMs: 0, inclMs: 0, maxCallIncl: 0 });
      }
    },
    call(id, orig, self, args) {
      if (!kp.active) return orig.apply(self, args);
      const fn = kp.fns[id];
      const isAiCity = fn.name === 'aiCity';
      const isTransportBuild = fn.file === 'js/game/transport.js' && fn.name === 'build';
      const isTransportOf = fn.file === 'js/game/transport.js' && fn.name === 'transportOf';
      const isCmdCity = fn.file === 'js/game/city/commands.js' && (fn.name === 'cmdCity' || fn.name === 'cmdCityUpgrade');

      if (isAiCity) {
        kp.aiCityDepth++;
        if (kp.aiCityDepth === 1) {
          kp.inAiCity = true;
          const game = args[0];
          const team = args[1];
          const city = game?.city?.[team];
          kp.curTeam = team;
          kp.curStep = {
            step: kp.simStep,
            time: kp.simTime,
            team,
            verBefore: city ? city.ver : -1,
            verAfter: city ? city.ver : -1,
            totalMs: 0,
            byFn: new Map(), // id -> { calls, selfMs, inclMs }
            verMutations: [],
            rebuilds: [],
            issued: [],
            transportCalls: 0,
            transportRebuilds: 0,
            gridBfsCalls: 0,
            roadLinkedCalls: 0,
            enemyNearCalls: 0,
          };
        }
      }

      const prevCmd = kp.activeCmd;
      if (isCmdCity) {
        const cmd = args[2];
        kp.activeCmd = fn.name === 'cmdCityUpgrade' ? 'cmdCityUpgrade' : `cmdCity:${cmd?.kind ?? '?'}`;
      }

      const inCity = kp.inAiCity;
      const t0 = performance.now();
      const frame = { id, t0, childMs: 0, inCity };
      kp.stack.push(frame);
      let res;
      try {
        res = orig.apply(self, args);
      } finally {
        const dt = performance.now() - t0;
        kp.stack.pop();
        const selfMs = Math.max(0, dt - frame.childMs);
        const parent = kp.stack.length ? kp.stack[kp.stack.length - 1] : null;
        if (parent && parent.inCity === inCity) parent.childMs += dt;

        if (isCmdCity && kp.curStep) {
          kp.curStep.issued.push({
            cmd: kp.activeCmd,
            ok: !!res?.ok,
            placed: res?.placed ?? (res?.ok ? 1 : 0),
          });
        }
        if (isCmdCity) kp.activeCmd = prevCmd;

        kp.ensureStats(id);
        if (inCity) {
          const st = kp.stats[id];
          st.calls++;
          st.selfMs += selfMs;
          st.inclMs += dt;
          if (dt > st.maxCallIncl) st.maxCallIncl = dt;
          if (selfMs > st.maxCallSelf) st.maxCallSelf = selfMs;
          if (!fn.micro && st.callInclSamples.length < MAX_CALL_SAMPLES) {
            st.callInclSamples.push(dt);
            st.callSelfSamples.push(selfMs);
          }
          if (kp.curStep) {
            let e = kp.curStep.byFn.get(id);
            if (!e) {
              e = { calls: 0, selfMs: 0, inclMs: 0 };
              kp.curStep.byFn.set(id, e);
            }
            e.calls++;
            e.selfMs += selfMs;
            e.inclMs += dt;
            if (isTransportOf) kp.curStep.transportCalls++;
            if (isTransportBuild) kp.curStep.transportRebuilds++;
            if (fn.name === 'gridBfs') kp.curStep.gridBfsCalls++;
            if (fn.name === 'roadLinked') kp.curStep.roadLinkedCalls++;
            if (fn.name === 'enemyNear') kp.curStep.enemyNearCalls++;
          }
        } else {
          const os = kp.outStats[id];
          os.calls++;
          os.selfMs += selfMs;
          os.inclMs += dt;
          if (dt > os.maxCallIncl) os.maxCallIncl = dt;
        }

        if (isTransportBuild) {
          const c = args[1];
          const team = c?.team ?? -1;
          const pending = kp.lastVerReason.get(team) ?? [];
          const caller = kp.stack.length ? kp.fns[kp.stack[kp.stack.length - 1].id].name : 'outside';
          const caller2 = kp.stack.length >= 2 ? kp.fns[kp.stack[kp.stack.length - 2].id].name : '';
          const caller3 = kp.stack.length >= 3 ? kp.fns[kp.stack[kp.stack.length - 3].id].name : '';
          const ev = {
            step: kp.simStep,
            time: kp.simTime,
            team,
            inAiCity: inCity,
            ms: dt,
            ver: c?.ver ?? -1,
            callerChain: [caller3, caller2, caller].filter(Boolean).join(' -> '),
            reasons: pending.length ? pending.map((p) => p.reason) : ['initial_or_main_or_mapRoads'],
            reasonDetails: pending.slice(),
          };
          kp.rebuildEvents.push(ev);
          if (kp.curStep && inCity) kp.curStep.rebuilds.push(ev);
          kp.lastVerReason.set(team, []);
        }

        if (isAiCity) {
          kp.aiCityDepth--;
          if (kp.aiCityDepth === 0) {
            const cur = kp.curStep;
            const game = args[0];
            const team = args[1];
            const city = game?.city?.[team];
            cur.verAfter = city ? city.ver : -1;
            cur.totalMs = dt;
            const s16 = dt > 16.7;
            const s25 = dt > 25;
            const s50 = dt > 50;
            const s100 = dt > 100;
            for (const [fid, e] of cur.byFn) {
              const st = kp.stats[fid];
              st.stepsCalled++;
              if (e.calls >= 2) st.multiSteps++;
              if (e.calls > st.maxCallsInStep) st.maxCallsInStep = e.calls;
              st.stepIncl.push(e.inclMs);
              st.stepSelf.push(e.selfMs);
              if (s16) { st.slow16Incl += e.inclMs; st.slow16Self += e.selfMs; }
              if (s25) { st.slow25Incl += e.inclMs; st.slow25Self += e.selfMs; }
              if (s50) { st.slow50Incl += e.inclMs; st.slow50Self += e.selfMs; }
              if (s100) { st.slow100Incl += e.inclMs; st.slow100Self += e.selfMs; }
            }
            kp.aiCitySteps.push({
              step: cur.step,
              time: cur.time,
              team: cur.team,
              totalMs: cur.totalMs,
              verBefore: cur.verBefore,
              verAfter: cur.verAfter,
              verDelta: cur.verAfter - cur.verBefore,
              transportCalls: cur.transportCalls,
              transportRebuilds: cur.transportRebuilds,
              gridBfsCalls: cur.gridBfsCalls,
              roadLinkedCalls: cur.roadLinkedCalls,
              enemyNearCalls: cur.enemyNearCalls,
              // Detaildaten für Spitzen (> 16.7 ms) sichern
              detail: dt > 16.7 ? {
                verMutations: cur.verMutations,
                rebuilds: cur.rebuilds,
                issued: cur.issued,
                topFns: [...cur.byFn.entries()]
                  .map(([fid, e]) => ({
                    name: kp.fns[fid].name,
                    file: kp.fns[fid].file.replace(/^js\//, ''),
                    calls: e.calls,
                    selfMs: e.selfMs,
                    inclMs: e.inclMs,
                  }))
                  .sort((a, b) => b.inclMs - a.inclMs)
                  .slice(0, 25),
              } : null,
            });
            kp.curStep = null;
            kp.inAiCity = false;
          }
        }
      }
      return res;
    },
  };
  globalThis.__kp = kp;

  registerHooks({
    load(url, context, nextLoad) {
      const res = nextLoad(url, context);
      if (!url.startsWith('file://') || !res.source) return res;
      const rel = relative(ROOT, fileURLToPath(url)).replace(/\\/g, '/');
      const list = targets[rel];
      if (!list?.length) return res;
      let src = typeof res.source === 'string' ? res.source : Buffer.from(res.source).toString('utf8');
      const wrappers = [];
      for (const name of list) {
        const re = new RegExp(`^(export\\s+)?function\\s+${name}\\s*\\(`, 'm');
        const m = src.match(re);
        if (!m) continue;
        const id = regFn(rel, name);
        const isExport = !!m[1];
        const isMicro = microSet.has(`${rel}:${name}`);
        src = src.replace(re, `function __kp_orig_${name}(`);
        const guard = isMicro ? '!globalThis.__kp.inAiCity' : '!globalThis.__kp.active';
        wrappers.push(`${isExport ? 'export ' : ''}function ${name}(a,b,c,d,e,f,g,h,i,j,k,l) { if (${guard}) return __kp_orig_${name}(a,b,c,d,e,f,g,h,i,j,k,l); return globalThis.__kp.call(${id}, __kp_orig_${name}, this, arguments); }`);
      }
      if (wrappers.length) src = `${src}\n// __kp_wrappers\n${wrappers.join('\n')}\n`;
      return { ...res, source: src };
    },
  });
  return kp;
}

/** c.ver-Änderungen je Stadt im laufenden Spiel verfolgen (rein im Speicher, ohne Dateiänderung). */
function attachVerWatchers(game, kp) {
  for (const c of game.city ?? []) {
    if (!c) continue;
    let val = c.ver;
    Object.defineProperty(c, 'ver', {
      configurable: true,
      enumerable: true,
      get() { return val; },
      set(next) {
        if (next !== val && kp.active) {
          let reason = kp.activeCmd;
          if (!reason) {
            const st = new Error().stack ?? '';
            const lines = st.split('\n').slice(2, 8);
            const hit = lines.find((l) => l.includes('/js/'));
            const m = hit?.match(/\/js\/([^:)]+:\d+)/);
            const fnM = hit?.match(/at\s+([^\s(]+)/);
            reason = m ? `${fnM?.[1] ?? 'anon'}@${m[1]}` : 'unknown';
          }
          const topFn = kp.stack.length ? kp.fns[kp.stack[kp.stack.length - 1].id].name : 'outside';
          const ev = { step: kp.simStep, time: kp.simTime, team: c.team, inAiCity: kp.inAiCity, reason, topFn, from: val, to: next };
          kp.verEvents.push(ev);
          const list = kp.lastVerReason.get(c.team) ?? [];
          list.push(ev);
          kp.lastVerReason.set(c.team, list);
          if (kp.curStep && kp.inAiCity && kp.curTeam === c.team) kp.curStep.verMutations.push(ev);
        }
        val = next;
      },
    });
  }
}

/** V8-CPU-Profil (CDP / node:inspector) in Funktionsstatistiken (selbst, inklusiv, Treffer) zerlegen. */
function summarizeCpuProfile(profile, rootFilter = null) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const selfUs = new Map();
  const hits = new Map();
  for (let i = 0; i < (profile.samples?.length ?? 0); i++) {
    const id = profile.samples[i];
    const dt = profile.timeDeltas?.[i] ?? 0;
    selfUs.set(id, (selfUs.get(id) ?? 0) + dt);
    hits.set(id, (hits.get(id) ?? 0) + 1);
  }
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);

  // Prüfen, ob ein Knoten unterhalb von rootFilter (z. B. 'aiCity') liegt
  const underRoot = (id) => {
    if (!rootFilter) return true;
    for (let k = id; k !== undefined; k = parent.get(k)) {
      if (byId.get(k)?.callFrame?.functionName === rootFilter) return true;
    }
    return false;
  };

  const normUrl = (u) => {
    if (!u) return '(nativ)';
    const i = u.indexOf('/js/');
    return i >= 0 ? u.slice(i + 4) : u;
  };
  const labelOf = (n) => `${n.callFrame.functionName || '(anonym)'} (${normUrl(n.callFrame.url)}:${n.callFrame.lineNumber + 1})`;

  const agg = new Map(); // key -> { name, file, line, selfMs, inclMs, selfHits }
  let totalUs = 0;
  for (const [id, us] of selfUs) {
    if (!underRoot(id)) continue;
    totalUs += us;
    const node = byId.get(id);
    const key0 = labelOf(node);
    const e0 = agg.get(key0) ?? {
      key: key0,
      name: node.callFrame.functionName || '(anonym)',
      file: normUrl(node.callFrame.url),
      line: node.callFrame.lineNumber + 1,
      selfMs: 0,
      inclMs: 0,
      selfHits: 0,
    };
    e0.selfMs += us / 1000;
    e0.selfHits += hits.get(id) ?? 0;
    agg.set(key0, e0);

    const seen = new Set();
    for (let k = id; k !== undefined; k = parent.get(k)) {
      const n = byId.get(k);
      const key = labelOf(n);
      if (seen.has(key)) continue;
      seen.add(key);
      const e = agg.get(key) ?? {
        key,
        name: n.callFrame.functionName || '(anonym)',
        file: normUrl(n.callFrame.url),
        line: n.callFrame.lineNumber + 1,
        selfMs: 0,
        inclMs: 0,
        selfHits: 0,
      };
      e.inclMs += us / 1000;
      agg.set(key, e);
      if (rootFilter && n.callFrame.functionName === rootFilter) break;
    }
  }
  const rows = [...agg.values()].sort((a, b) => b.inclMs - a.inclMs);
  return { totalMs: totalUs / 1000, rows };
}

/** V8-Heap-Sampling-Profil in Allokationen je Funktion (selbst und inklusiv, in Bytes) zerlegen. */
function summarizeHeapProfile(profile, rootFilter = null) {
  const byId = new Map();
  const parent = new Map();
  const walkBuild = (node, pId) => {
    byId.set(node.id, node);
    if (pId != null) parent.set(node.id, pId);
    for (const ch of node.children ?? []) walkBuild(ch, node.id);
  };
  if (profile?.head) walkBuild(profile.head, null);

  const selfBytes = new Map();
  const selfCount = new Map();
  for (const s of profile?.samples ?? []) {
    selfBytes.set(s.nodeId, (selfBytes.get(s.nodeId) ?? 0) + s.size);
    selfCount.set(s.nodeId, (selfCount.get(s.nodeId) ?? 0) + 1);
  }

  const underRoot = (id) => {
    if (!rootFilter) return true;
    for (let k = id; k !== undefined; k = parent.get(k)) {
      if (byId.get(k)?.callFrame?.functionName === rootFilter) return true;
    }
    return false;
  };
  const normUrl = (u) => {
    if (!u) return '(nativ)';
    const i = u.indexOf('/js/');
    return i >= 0 ? u.slice(i + 4) : u;
  };
  const labelOf = (n) => `${n.callFrame.functionName || '(anonym)'} (${normUrl(n.callFrame.url)}:${n.callFrame.lineNumber + 1})`;

  const agg = new Map();
  let totalBytes = 0;
  for (const [id, bytes] of selfBytes) {
    if (!underRoot(id)) continue;
    totalBytes += bytes;
    const node = byId.get(id);
    if (!node) continue;
    const key0 = labelOf(node);
    const e0 = agg.get(key0) ?? {
      key: key0,
      name: node.callFrame.functionName || '(anonym)',
      file: normUrl(node.callFrame.url),
      line: node.callFrame.lineNumber + 1,
      selfBytes: 0,
      inclBytes: 0,
      samples: 0,
    };
    e0.selfBytes += bytes;
    e0.samples += selfCount.get(id) ?? 0;
    agg.set(key0, e0);

    const seen = new Set();
    for (let k = id; k !== undefined; k = parent.get(k)) {
      const n = byId.get(k);
      if (!n) break;
      const key = labelOf(n);
      if (seen.has(key)) continue;
      seen.add(key);
      const e = agg.get(key) ?? {
        key,
        name: n.callFrame.functionName || '(anonym)',
        file: normUrl(n.callFrame.url),
        line: n.callFrame.lineNumber + 1,
        selfBytes: 0,
        inclBytes: 0,
        samples: 0,
      };
      e.inclBytes += bytes;
      agg.set(key, e);
      if (rootFilter && n.callFrame.functionName === rootFilter) break;
    }
  }
  const rows = [...agg.values()].sort((a, b) => b.inclBytes - a.inclBytes);
  return { totalBytes, rows };
}

/** Hilfsfunktion für Promises über node:inspector / CDP. */
function postInspector(session, method, params = {}) {
  return new Promise((res, rej) => session.post(method, params, (e, r) => (e ? rej(e) : res(r))));
}

/** Node-Profilierung (raw, coarse, full) für Minute minFrom–minTo. */
async function runNode(args) {
  let kp = null;
  if (args.level !== 'raw') kp = installNodeHooks(args.level);

  const { Game } = await import('../js/game/game.js');
  const { AI } = await import('../js/ai/ai.js');
  const { stateSum } = await import('../js/game/replay.js');
  const { BALANCE } = await import('../js/data/balance.js');

  const DT = 1 / BALANCE.tickRate;
  const startStep = Math.round((args.minFrom * 60) / DT);
  const endStep = Math.round((args.minTo * 60) / DT);
  const midStep = Math.round(((args.minFrom + args.minTo) * 30) / DT);

  const isStress = args.mode === 'stress';
  const g = isStress
    ? new Game({ conquest: true, players: 4, seed: args.seed, research: true, river: true, debug: false })
    : new Game({ conquest: true, players: 4, seed: args.seed, research: true, river: true, buildRules: true });
  const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));

  const wallStart = performance.now();
  // Vorspulen bis minFrom (uninstrumentiert, damit nur Minute 20–30 gemessen wird)
  for (let k = 1; k <= startStep && g.winner === null; k++) {
    if (isStress) {
      for (const a of ais) a.update(DT);
      g.update(DT);
    } else {
      g.update(DT);
      for (const a of ais) a.update(DT);
    }
  }
  const warmupMs = performance.now() - wallStart;
  const sums = { [`min${args.minFrom}`]: stateSum(g) };

  if (kp) {
    attachVerWatchers(g, kp);
    kp.active = true;
  }

  let inspSession = null;
  if (args.inspector) {
    inspSession = new inspector.Session();
    inspSession.connect();
    await postInspector(inspSession, 'Profiler.enable');
    await postInspector(inspSession, 'Profiler.setSamplingInterval', { interval: args.cpuInterval });
    await postInspector(inspSession, 'Profiler.start');
    if (!args.noHeap) {
      await postInspector(inspSession, 'HeapProfiler.enable');
      await postInspector(inspSession, 'HeapProfiler.startSampling', {
        samplingInterval: 16384,
        includeObjectsCollectedByMajorGC: true,
        includeObjectsCollectedByMinorGC: true,
      });
    }
  }

  const measureStart = performance.now();
  const gameMsList = [];
  const aiTickMsList = [];
  const aiThinkMsList = [];
  const aiCityOuterList = []; // ai.update-Dauer für Schritte, in denen aiCity lief (cityTimer fiel zurück)
  const aiNonCityThinkList = [];
  const outerSpikes = []; // Schritte mit ai.update > 16.7 ms

  for (let k = startStep + 1; k <= endStep && g.winner === null; k++) {
    if (kp) {
      kp.simStep = k;
      kp.simTime = g.time;
    }
    let gMs = 0;
    let aSum = 0;
    const runAis = () => {
      for (const a of ais) {
        const preCityTimer = a.cityTimer;
        const preTimer = a.timer;
        const t0 = performance.now();
        a.update(DT);
        const dt = performance.now() - t0;
        aSum += dt;
        const ranThink = a.timer < preTimer;
        if (ranThink) {
          aiThinkMsList.push(dt);
          const ranCity = a.cityTimer < preCityTimer;
          if (ranCity) aiCityOuterList.push(dt);
          else aiNonCityThinkList.push(dt);
          if (dt > 16.7) outerSpikes.push({ step: k, time: g.time, team: a.team, aiMs: dt, ranCity });
        }
      }
    };
    const runGame = () => {
      const t0 = performance.now();
      g.update(DT);
      if (isStress) g.fog[0].revealAll();
      gMs = performance.now() - t0;
    };
    if (isStress) {
      runAis();
      runGame();
    } else {
      runGame();
      runAis();
    }
    gameMsList.push(gMs);
    aiTickMsList.push(aSum);
    if (k === midStep) sums[`min${Math.round((args.minFrom + args.minTo) / 2)}`] = stateSum(g);
  }
  const measureMs = performance.now() - measureStart;
  sums[`min${args.minTo}`] = stateSum(g);
  if (kp) kp.active = false;

  let cpuSummary = null;
  let cpuAllSummary = null;
  let heapSummary = null;
  let heapAllSummary = null;
  if (inspSession) {
    const { profile } = await postInspector(inspSession, 'Profiler.stop');
    cpuSummary = summarizeCpuProfile(profile, 'aiCity');
    cpuAllSummary = summarizeCpuProfile(profile, null);
    if (!args.noHeap) {
      const { profile: hProf } = await postInspector(inspSession, 'HeapProfiler.stopSampling');
      heapSummary = summarizeHeapProfile(hProf, 'aiCity');
      heapAllSummary = summarizeHeapProfile(hProf, null);
    }
    inspSession.disconnect();
  }

  // City-Metadaten am Ende
  const citySizes = (g.city ?? []).map((c) => ({
    team: c.team,
    cols: c.cols,
    rows: c.rows,
    cells: c.list.length,
    ver: c.ver,
    entities: c.ents?.size ?? 0,
  }));

  const result = {
    kind: 'node',
    seed: args.seed,
    mode: args.mode,
    level: args.level,
    buildRules: !isStress,
    window: { minFrom: args.minFrom, minTo: args.minTo, startStep, endStep },
    wallMs: { warmupMs, measureMs },
    winner: g.winner,
    finalTime: g.time,
    sums,
    citySizes,
    outer: {
      ticks: gameMsList.length,
      gameUpdate: statsOf(gameMsList),
      aiPerTick: statsOf(aiTickMsList),
      aiThink: statsOf(aiThinkMsList),
      aiCityThinkOuter: statsOf(aiCityOuterList),
      aiNonCityThinkOuter: statsOf(aiNonCityThinkList),
      outerSpikesOver16: outerSpikes.length,
      outerSpikesOver25: outerSpikes.filter((s) => s.aiMs > 25).length,
      outerSpikesOver50: outerSpikes.filter((s) => s.aiMs > 50).length,
      outerSpikesOver100: outerSpikes.filter((s) => s.aiMs > 100).length,
      outerSpikesTop: [...outerSpikes].sort((a, b) => b.aiMs - a.aiMs).slice(0, 30),
    },
    inspector: args.inspector ? {
      cpuAiCityTotalMs: cpuSummary.totalMs,
      cpuAiCityTop: cpuSummary.rows.slice(0, 60),
      cpuAllTotalMs: cpuAllSummary.totalMs,
      cpuAllTop: cpuAllSummary.rows.slice(0, 40),
      heapAiCityTotalBytes: heapSummary?.totalBytes ?? 0,
      heapAiCityTop: heapSummary?.rows.slice(0, 50) ?? [],
      heapAllTotalBytes: heapAllSummary?.totalBytes ?? 0,
      heapAllTop: heapAllSummary?.rows.slice(0, 30) ?? [],
    } : null,
    instrumented: kp ? buildInstrumentedReport(kp) : null,
  };

  if (args.json) {
    await mkdir(dirname(args.json), { recursive: true });
    await writeFile(args.json, JSON.stringify(result, null, 2));
  }
  if (!args.quiet) printNodeSummary(result);
  return result;
}

/** Instrumentierte Rohdaten zu einer kompakten, tabellenfähigen Auswertung verdichten. */
function buildInstrumentedReport(kp) {
  const stepTimes = kp.aiCitySteps.map((s) => s.totalMs);
  const aiCityStats = statsOf(stepTimes);
  const totalAiCityMs = aiCityStats.sum || 1e-9;
  const slow16Sum = kp.aiCitySteps.filter((s) => s.totalMs > 16.7).reduce((a, s) => a + s.totalMs, 0);
  const slow25Sum = kp.aiCitySteps.filter((s) => s.totalMs > 25).reduce((a, s) => a + s.totalMs, 0);
  const slow50Sum = kp.aiCitySteps.filter((s) => s.totalMs > 50).reduce((a, s) => a + s.totalMs, 0);
  const slow100Sum = kp.aiCitySteps.filter((s) => s.totalMs > 100).reduce((a, s) => a + s.totalMs, 0);

  const functions = kp.fns.map((fn) => {
    kp.ensureStats(fn.id);
    const st = kp.stats[fn.id];
    const os = kp.outStats[fn.id];
    const callIncl = st.callInclSamples.length ? statsOf(st.callInclSamples) : null;
    const callSelf = st.callSelfSamples.length ? statsOf(st.callSelfSamples) : null;
    const stepIncl = statsOf(st.stepIncl);
    const stepSelf = statsOf(st.stepSelf);
    return {
      name: fn.name,
      file: fn.file.replace(/^js\//, ''),
      micro: fn.micro,
      calls: st.calls,
      outsideCalls: os.calls,
      outsideInclMs: os.inclMs,
      stepsCalled: st.stepsCalled,
      multiSteps: st.multiSteps,
      redundantCalls: Math.max(0, st.calls - st.stepsCalled),
      maxCallsInStep: st.maxCallsInStep,
      selfMs: st.selfMs,
      inclMs: st.inclMs,
      pctTotalSelf: (st.selfMs * 100) / totalAiCityMs,
      pctTotalIncl: (st.inclMs * 100) / totalAiCityMs,
      callMeanIncl: st.calls ? st.inclMs / st.calls : 0,
      callMeanSelf: st.calls ? st.selfMs / st.calls : 0,
      callP95Incl: callIncl?.p95 ?? null,
      callP99Incl: callIncl?.p99 ?? null,
      callMaxIncl: st.maxCallIncl,
      callMaxSelf: st.maxCallSelf,
      stepMeanIncl: stepIncl.mean,
      stepP95Incl: stepIncl.p95,
      stepP99Incl: stepIncl.p99,
      stepMaxIncl: stepIncl.max,
      stepMeanSelf: stepSelf.mean,
      stepP95Self: stepSelf.p95,
      stepP99Self: stepSelf.p99,
      stepMaxSelf: stepSelf.max,
      pctSlow16Incl: slow16Sum ? (st.slow16Incl * 100) / slow16Sum : 0,
      pctSlow25Incl: slow25Sum ? (st.slow25Incl * 100) / slow25Sum : 0,
      pctSlow50Incl: slow50Sum ? (st.slow50Incl * 100) / slow50Sum : 0,
      pctSlow100Incl: slow100Sum ? (st.slow100Incl * 100) / slow100Sum : 0,
      pctSlow25Self: slow25Sum ? (st.slow25Self * 100) / slow25Sum : 0,
      pctSlow50Self: slow50Sum ? (st.slow50Self * 100) / slow50Sum : 0,
    };
  }).filter((f) => f.calls > 0 || f.outsideCalls > 0).sort((a, b) => b.inclMs - a.inclMs);

  // Transport-Neuaufbauten auswerten
  const rebuildsInCity = kp.rebuildEvents.filter((e) => e.inAiCity);
  const rebuildsOutCity = kp.rebuildEvents.filter((e) => !e.inAiCity);
  const reasonCounts = (list) => {
    const m = {};
    for (const e of list) {
      const key = [...new Set(e.reasons)].join(' + ');
      m[key] = (m[key] ?? 0) + 1;
    }
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  const callerCounts = (list) => {
    const m = {};
    for (const e of list) m[e.callerChain] = (m[e.callerChain] ?? 0) + 1;
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  const verReasonCounts = (list) => {
    const m = {};
    for (const e of list) m[e.reason] = (m[e.reason] ?? 0) + 1;
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };

  // Histogramm: wie viele Transport-Neuaufbauten in einem einzigen aiCity-Schritt?
  const rebuildHist = {};
  for (const s of kp.aiCitySteps) {
    const k = String(s.transportRebuilds);
    rebuildHist[k] = (rebuildHist[k] ?? 0) + 1;
  }
  const transportFn = functions.find((f) => f.name === 'transportOf');
  const buildFn = functions.find((f) => f.name === 'build' && f.file === 'game/transport.js');

  const spikesOver16 = kp.aiCitySteps.filter((s) => s.totalMs > 16.7).sort((a, b) => b.totalMs - a.totalMs);
  const spikesOver25 = spikesOver16.filter((s) => s.totalMs > 25);
  const spikesOver50 = spikesOver16.filter((s) => s.totalMs > 50);
  const spikesOver100 = spikesOver16.filter((s) => s.totalMs > 100);

  return {
    aiCity: {
      ...aiCityStats,
      over16: spikesOver16.length,
      over25: spikesOver25.length,
      over50: spikesOver50.length,
      over100: spikesOver100.length,
      slow16SumMs: slow16Sum,
      slow25SumMs: slow25Sum,
      slow50SumMs: slow50Sum,
      slow100SumMs: slow100Sum,
    },
    functions,
    transport: {
      callsInAiCity: transportFn?.calls ?? 0,
      callsOutsideAiCity: transportFn?.outsideCalls ?? 0,
      rebuildsInAiCity: rebuildsInCity.length,
      rebuildsOutsideAiCity: rebuildsOutCity.length,
      hitRateInAiCityPct: transportFn?.calls ? ((transportFn.calls - rebuildsInCity.length) * 100) / transportFn.calls : 0,
      buildMsInAiCity: statsOf(rebuildsInCity.map((e) => e.ms)),
      buildMsOutsideAiCity: statsOf(rebuildsOutCity.map((e) => e.ms)),
      rebuildsPerAiCityStepHist: rebuildHist,
      reasonsInAiCity: reasonCounts(rebuildsInCity),
      reasonsOutsideAiCity: reasonCounts(rebuildsOutCity),
      callersInAiCity: callerCounts(rebuildsInCity),
      verMutationsTotal: kp.verEvents.length,
      verMutationsInAiCity: verReasonCounts(kp.verEvents.filter((e) => e.inAiCity)),
      verMutationsOutsideAiCity: verReasonCounts(kp.verEvents.filter((e) => !e.inAiCity)),
      buildTotalInclMs: buildFn?.inclMs ?? 0,
    },
    spikes: {
      over25: spikesOver25.slice(0, 40),
      top15: spikesOver16.slice(0, 15),
    },
  };
}

/** Konsolen-Kurzbericht für Node-Lauf. */
function printNodeSummary(r) {
  console.log(`\n=== Node-Profil: Seed ${r.seed} | Modus ${r.mode} (buildRules=${r.buildRules}) | Stufe ${r.level} | Min ${r.window.minFrom}–${r.window.minTo} ===`);
  console.log(`Aufwärmen: ${fmt(r.wallMs.warmupMs / 1000, 1)} s | Messfenster: ${fmt(r.wallMs.measureMs / 1000, 1)} s | Summen: ${Object.entries(r.sums).map(([k, v]) => `${k}=${v}`).join(' ')}`);
  const o = r.outer;
  console.log(`Äußere Zeiten (ai.update mit aiCity, n=${o.aiCityThinkOuter.n}): Mittel ${fmt(o.aiCityThinkOuter.mean)} ms | p95 ${fmt(o.aiCityThinkOuter.p95)} ms | p99 ${fmt(o.aiCityThinkOuter.p99)} ms | Max ${fmt(o.aiCityThinkOuter.max)} ms | >25 ms: ${o.outerSpikesOver25} | >50 ms: ${o.outerSpikesOver50} | >100 ms: ${o.outerSpikesOver100}`);
  if (r.instrumented) {
    const a = r.instrumented.aiCity;
    const tr = r.instrumented.transport;
    console.log(`aiCity direkt (n=${a.n}): Mittel ${fmt(a.mean)} ms | p95 ${fmt(a.p95)} ms | p99 ${fmt(a.p99)} ms | Max ${fmt(a.max)} ms | >16,7: ${a.over16} | >25: ${a.over25} | >50: ${a.over50} | >100: ${a.over100}`);
    console.log(`transportOf in aiCity: ${tr.callsInAiCity} Aufrufe, ${tr.rebuildsInAiCity} Voll-Neuaufbauten (Trefferquote ${fmt(tr.hitRateInAiCityPct, 1)} %), Neuaufbau-Histogramm je Schritt: ${JSON.stringify(tr.rebuildsPerAiCityStepHist)}`);
    console.log('Top 15 Funktionen (nach inklusiver Zeit in aiCity):');
    for (const f of r.instrumented.functions.slice(0, 15)) {
      console.log(`  ${f.name.padEnd(20)} (${f.file.padEnd(22)}) Aufrufe=${String(f.calls).padStart(7)} | Inkl=${fmt(f.inclMs, 1).padStart(7)} ms (${fmt(f.pctTotalIncl, 1).padStart(5)}%) | Selbst=${fmt(f.selfMs, 1).padStart(7)} ms (${fmt(f.pctTotalSelf, 1).padStart(5)}%) | Max/Schritt=${fmt(f.stepMaxIncl, 2).padStart(6)} ms | Mehrfach=${f.multiSteps}/${f.stepsCalled} (max ${f.maxCallsInStep})`);
    }
  }
  if (r.inspector) {
    console.log(`V8-CPU-Profiler (unter aiCity): ${fmt(r.inspector.cpuAiCityTotalMs, 1)} ms | V8-Heap-Sampling (unter aiCity): ${fmt(r.inspector.heapAiCityTotalBytes / (1024 * 1024), 2)} MiB`);
    for (const f of r.inspector.cpuAiCityTop.slice(0, 12)) {
      console.log(`  CPU ${f.key.padEnd(48)} Inkl=${fmt(f.inclMs, 1).padStart(7)} ms | Selbst=${fmt(f.selfMs, 1).padStart(7)} ms`);
    }
  }
}

/**
 * Browser-Profilierung über tools/smoke.mjs (openGame, wie in Arbeitspaket Bild):
 *   --pass uninstrumented  unveränderter Lauf in Chromium (nur äußere ai.update-Messung, identische ?stress=20&perf=1-Partie)
 *   --pass profile         Chromium mit CDP-CPU-Profiler und CDP-Heap-Sampling (inkl. GC-gesammelter Kurzzeit-Allokationen)
 *   --pass spikes          Einzel-CDP-Profile (50 µs CPU + 4 KB Heap inkl. GC) gezielt um --spike-steps
 */
async function runBrowser(args) {
  const { openGame } = await import('./smoke.mjs');
  const query = `stress=${args.stress}&perf=1`;

  async function openAtStress() {
    const g = await openGame({ seed: args.seed, query, start: false, scale: 1 });
    await g.page.waitForFunction(() => {
      const s = window.__frontline?.session?.();
      return !!(s && s.stress && s.game && s.ai?.length === 4);
    }, null, { timeout: 300000 });
    // Schleife anhalten, damit die Ticks von Minute 20–30 ohne 10-min-Echtzeitwartezeit
    // exakt im echten Chromium-V8 (mit unverändertem Spielcode) durchlaufen
    const info = await g.page.evaluate(() => {
      const s = window.__frontline.session();
      s.loop.paused = true;
      const gl = s.renderer?.gl?.getContext?.();
      let gpu = 'unbekannt';
      if (gl) {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      }
      return { gpu, time: s.game.time, steps: s.game.steps, units: s.game.units.length, buildings: s.game.buildings.length };
    });
    return { g, info };
  }

  const r = await openAtStress();
  const cdp = await r.g.page.context().newCDPSession(r.g.page);
  let out;
  try {
    if (args.pass === 'uninstrumented') {
      const t0 = performance.now();
      const p1 = await r.g.page.evaluate(async ({ minFrom, minTo }) => {
        const s = window.__frontline.session();
        const { game, ai } = s;
        const dt = 1 / 20;
        const startStep = Math.round(minFrom * 60 * 20);
        const endStep = Math.round(minTo * 60 * 20);
        const midStep = Math.round(((minFrom + minTo) / 2) * 60 * 20);
        const { stateSum } = await import('/js/game/replay.js');
        const sums = { [`min${minFrom}`]: stateSum(game) };
        const aiCityTimes = [];
        const aiNonCityTimes = [];
        const gameTimes = [];
        const spikes = [];
        for (let k = startStep + 1; k <= endStep && game.winner === null; k++) {
          for (const a of ai) {
            const preCity = a.cityTimer;
            const preT = a.timer;
            const a0 = performance.now();
            a.update(dt);
            const adt = performance.now() - a0;
            if (a.timer < preT) {
              const ranCity = a.cityTimer < preCity;
              if (ranCity) aiCityTimes.push(adt);
              else aiNonCityTimes.push(adt);
              if (adt > 16.7) spikes.push({ step: k, time: game.time, team: a.team, ms: adt, ranCity });
            }
          }
          const g0 = performance.now();
          game.update(dt);
          game.fog[0].revealAll();
          gameTimes.push(performance.now() - g0);
          if (k === midStep) sums[`min${Math.round((minFrom + minTo) / 2)}`] = stateSum(game);
        }
        sums[`min${minTo}`] = stateSum(game);
        return { sums, aiCityTimes, aiNonCityTimes, gameTimes, spikes, winner: game.winner, finalTime: game.time };
      }, { minFrom: args.minFrom, minTo: args.minTo });
      const wallMs = performance.now() - t0;
      out = {
        kind: 'browser',
        pass: 'uninstrumented',
        seed: args.seed,
        query,
        gpu: r.info.gpu,
        window: { minFrom: args.minFrom, minTo: args.minTo },
        wallMs,
        sums: p1.sums,
        aiCityThinkOuter: statsOf(p1.aiCityTimes),
        aiNonCityThinkOuter: statsOf(p1.aiNonCityTimes),
        gameUpdate: statsOf(p1.gameTimes),
        over16: p1.aiCityTimes.filter((v) => v > 16.7).length,
        over25: p1.aiCityTimes.filter((v) => v > 25).length,
        over50: p1.aiCityTimes.filter((v) => v > 50).length,
        over100: p1.aiCityTimes.filter((v) => v > 100).length,
        topSpikes: [...p1.spikes].sort((a, b) => b.ms - a.ms).slice(0, 30),
      };
    } else if (args.pass === 'profile') {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: args.cpuInterval });
      await cdp.send('Profiler.start');
      if (!args.noHeap) {
        await cdp.send('HeapProfiler.enable');
        await cdp.send('HeapProfiler.startSampling', {
          samplingInterval: 16384,
          includeObjectsCollectedByMajorGC: true,
          includeObjectsCollectedByMinorGC: true,
        });
      }
      const t0 = performance.now();
      const p2 = await r.g.page.evaluate(async ({ minFrom, minTo }) => {
        const s = window.__frontline.session();
        const { game, ai } = s;
        const dt = 1 / 20;
        const startStep = Math.round(minFrom * 60 * 20);
        const endStep = Math.round(minTo * 60 * 20);
        const { stateSum } = await import('/js/game/replay.js');
        const aiCityTimes = [];
        const spikes = [];
        for (let k = startStep + 1; k <= endStep && game.winner === null; k++) {
          for (const a of ai) {
            const preCity = a.cityTimer;
            const preT = a.timer;
            const a0 = performance.now();
            a.update(dt);
            const adt = performance.now() - a0;
            if (a.timer < preT && a.cityTimer < preCity) {
              aiCityTimes.push(adt);
              if (adt > 16.7) spikes.push({ step: k, time: game.time, team: a.team, ms: adt });
            }
          }
          game.update(dt);
          game.fog[0].revealAll();
        }
        return { sumEnd: stateSum(game), aiCityTimes, spikes };
      }, { minFrom: args.minFrom, minTo: args.minTo });
      const wallMs = performance.now() - t0;
      const { profile } = await cdp.send('Profiler.stop');
      const cpuAiCity = summarizeCpuProfile(profile, 'aiCity');
      const cpuAll = summarizeCpuProfile(profile, null);
      let heapAiCity = null;
      let heapAll = null;
      if (!args.noHeap) {
        const { profile: hProf } = await cdp.send('HeapProfiler.stopSampling');
        heapAiCity = summarizeHeapProfile(hProf, 'aiCity');
        heapAll = summarizeHeapProfile(hProf, null);
      }
      out = {
        kind: 'browser',
        pass: 'profile',
        seed: args.seed,
        query,
        gpu: r.info.gpu,
        window: { minFrom: args.minFrom, minTo: args.minTo },
        wallMs,
        sumEnd: p2.sumEnd,
        aiCityThinkOuter: statsOf(p2.aiCityTimes),
        over16: p2.aiCityTimes.filter((v) => v > 16.7).length,
        over25: p2.aiCityTimes.filter((v) => v > 25).length,
        over50: p2.aiCityTimes.filter((v) => v > 50).length,
        over100: p2.aiCityTimes.filter((v) => v > 100).length,
        cpuAiCityTotalMs: cpuAiCity.totalMs,
        cpuAiCityTop: cpuAiCity.rows.slice(0, 60),
        cpuAllTotalMs: cpuAll.totalMs,
        cpuAllTop: cpuAll.rows.slice(0, 40),
        heapAiCityTotalBytes: heapAiCity?.totalBytes ?? 0,
        heapAiCityTop: heapAiCity?.rows.slice(0, 50) ?? [],
        heapAllTotalBytes: heapAll?.totalBytes ?? 0,
        heapAllTop: heapAll?.rows.slice(0, 30) ?? [],
      };
    } else if (args.pass === 'spikes') {
      const sortedSteps = [...new Set(args.spikeSteps)].sort((a, b) => a - b);
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 50 });
      if (!args.noHeap) await cdp.send('HeapProfiler.enable');
      const spikeProfiles = [];
      let curStep = Math.round(args.minFrom * 60 * 20);
      for (const targetStep of sortedSteps) {
        if (targetStep - 1 > curStep) {
          await r.g.page.evaluate(({ from, to }) => {
            const s = window.__frontline.session();
            const dt = 1 / 20;
            for (let k = from + 1; k <= to && s.game.winner === null; k++) {
              for (const a of s.ai) a.update(dt);
              s.game.update(dt);
              s.game.fog[0].revealAll();
            }
          }, { from: curStep, to: targetStep - 1 });
        }
        await cdp.send('Profiler.start');
        if (!args.noHeap) {
          await cdp.send('HeapProfiler.startSampling', {
            samplingInterval: 4096,
            includeObjectsCollectedByMajorGC: true,
            includeObjectsCollectedByMinorGC: true,
          });
        }
        const stepInfo = await r.g.page.evaluate(() => {
          const s = window.__frontline.session();
          const dt = 1 / 20;
          const aiRes = [];
          for (const a of s.ai) {
            const preCity = a.cityTimer;
            const preT = a.timer;
            const a0 = performance.now();
            a.update(dt);
            const adt = performance.now() - a0;
            aiRes.push({ team: a.team, ms: adt, ranThink: a.timer < preT, ranCity: a.cityTimer < preCity });
          }
          const g0 = performance.now();
          s.game.update(dt);
          s.game.fog[0].revealAll();
          return { time: s.game.time, gameMs: performance.now() - g0, aiRes };
        });
        const { profile: spCpu } = await cdp.send('Profiler.stop');
        let spHeap = null;
        if (!args.noHeap) {
          const { profile: h } = await cdp.send('HeapProfiler.stopSampling');
          spHeap = summarizeHeapProfile(h, 'aiCity');
        }
        const spSummary = summarizeCpuProfile(spCpu, 'aiCity');
        const mainAi = stepInfo.aiRes.filter((x) => x.ranCity).sort((a, b) => b.ms - a.ms)[0] ?? stepInfo.aiRes[0];
        spikeProfiles.push({
          step: targetStep,
          time: stepInfo.time,
          team: mainAi?.team ?? -1,
          ms: mainAi?.ms ?? 0,
          cpuTotalMs: spSummary.totalMs,
          cpuTop: spSummary.rows.slice(0, 25),
          heapTotalBytes: spHeap?.totalBytes ?? 0,
          heapTop: spHeap?.rows.slice(0, 20) ?? [],
        });
        curStep = targetStep;
      }
      out = { kind: 'browser', pass: 'spikes', seed: args.seed, query, gpu: r.info.gpu, spikeProfiles };
    } else {
      throw new Error(`Unbekannter Browser-Pass: ${args.pass}`);
    }
  } finally {
    await cdp.detach().catch(() => {});
    await r.g.close();
  }

  if (args.json) {
    await mkdir(dirname(args.json), { recursive: true });
    await writeFile(args.json, JSON.stringify(out, null, 2));
  }
  if (!args.quiet) {
    console.log(`\n=== Browser-Profil (${out.pass}): Seed ${args.seed} | ?${query} | GPU: ${out.gpu} ===`);
    if (out.aiCityThinkOuter) {
      const u = out.aiCityThinkOuter;
      console.log(`aiCity-Denkschritte (n=${u.n}): Mittel ${fmt(u.mean)} ms | p95 ${fmt(u.p95)} ms | p99 ${fmt(u.p99)} ms | Max ${fmt(u.max)} ms | >25: ${out.over25} | >50: ${out.over50} | >100: ${out.over100} | Dauer ${fmt(out.wallMs / 1000, 1)} s`);
    }
    if (out.cpuAiCityTop) {
      console.log(`CPU unter aiCity: ${fmt(out.cpuAiCityTotalMs, 1)} ms | Heap-Allokation (inkl. GC) unter aiCity: ${fmt(out.heapAiCityTotalBytes / (1024 * 1024), 2)} MiB`);
      for (const f of out.cpuAiCityTop.slice(0, 15)) {
        console.log(`  CPU ${f.key.padEnd(50)} Inkl=${fmt(f.inclMs, 1).padStart(7)} ms | Selbst=${fmt(f.selfMs, 1).padStart(7)} ms`);
      }
      for (const f of out.heapAiCityTop.slice(0, 10)) {
        console.log(`  MEM ${f.key.padEnd(50)} Inkl=${fmt(f.inclBytes / (1024 * 1024), 2).padStart(7)} MiB | Selbst=${fmt(f.selfBytes / (1024 * 1024), 2).padStart(7)} MiB`);
      }
    }
    if (out.spikeProfiles) {
      for (const sp of out.spikeProfiles) {
        console.log(`  Spitze Schritt ${sp.step} (${fmt(sp.time, 1)} s, Team ${sp.team}): ${fmt(sp.ms)} ms | CPU ${fmt(sp.cpuTotalMs, 1)} ms | Heap ${fmt(sp.heapTotalBytes / (1024 * 1024), 2)} MiB`);
      }
    }
  }
  return out;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = parseArgs(process.argv);
  if (args.cmd === 'browser') await runBrowser(args);
  else if (args.cmd === 'node') await runNode(args);
  else {
    console.error('Unbekannter Befehl. Nutzung: node tools/ki-profil.mjs browser|node [Optionen]');
    process.exit(1);
  }
}
