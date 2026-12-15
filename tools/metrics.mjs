// KI-Kennzahlen (seit v5.83): lange Läufe KI gegen KI mit den Schaltern des Startmenüs, je Seed eine Zeile mit Kennzahlen je Team
// (Stahl, Munition, Ausbildung, Abschüsse, FOBs, Stadtzellen, besetzte Häuser, Stürme, Routen ab Werk, Luftabwehr, Punkte).
// Vergleicht mit den Referenzwerten in tools/metrics-ref.json, je Team und Kennzahl summiert über alle Seeds (ein einzelner Seed
// schwankt stark, z. B. wer die Zone hält). Ausfall (Fehler, Exit-Code 1): die Summe fällt auf 0, obwohl die Referenz deutlich darüber
// lag; das findet Fehler, die kein Test bemerkt, weil nichts abstürzt (z. B. v5.82: eine KI-Stadt erzeugte keinen Stahl).
// Abweichung um mehr als die Hälfte: nur Warnung (Exit-Code 0, in der CI als Hinweis). Punkte und Abschüsse sind Rauschen (wer
// gerade gewinnt) und warnen nie wegen Abweichung. Kurze Ausgabe, damit Agenten wenig Tokens verbrauchen.
//
// Aufruf (im Repo-Wurzelordner):  npm run metrics                 vergleichen (Exit-Code 1 nur bei Ausfall)
//                                  npm run metrics -- --update     Referenzwerte neu setzen (nach gewollten Änderungen an KI oder Wirtschaft)
//   Weitere Läufe (ohne Referenzvergleich, Paket AISTR): --ki easy,normal (Schwierigkeit Blau,Rot), --seeds 1,2,3, --min 25,
//   --stil aggressor,defender (Persönlichkeit Blau,Rot, Paket STYLE; sonst je Seed gezogen); dazu eine Zeile „Stil“ über alle Seeds.
//   Dazu je Seed die Strategie-Kennzahlen: Zielwechsel, Anteil Spielzeit je Ziel (E ausbauen, W Wirtschaft, F Forschung, L Luft,
//   A Angriff, V verteidigen), Wellen (davon auf eine FOB), Sieger und Ende (Spielzeit) bzw. „offen“.
// Läuft in der CI nach npm test; von Hand bei Paketen, die KI, Stadt-Wirtschaft oder Kampf ändern. Je Seed ein Worker (parallel).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cpus } from 'node:os';

export const SEEDS = [3, 7, 11];
export const MINUTES = 15;
const DT = 0.1;
const REF = fileURLToPath(new URL('./metrics-ref.json', import.meta.url));
// Schalter wie im Startmenü (BALANCE.menuDefaults): so spielt man das Spiel
const OPTS = { weather: 'random', research: true, river: true, buildRules: true };
// Kennzahlen: Kürzel für die Ausgabe. Zahlen unter MIN gelten beim Vergleich als „klein“ (keine Prozent-Warnung, Rauschen)
export const KEYS = {
  steel: 'Stahl', mun: 'Mun', trained: 'Ausb', kills: 'Absch', fobs: 'FOB', cells: 'Stadt', houses: 'Häuser',
  storms: 'Sturm', workRoutes: 'Werkroute', airDef: 'Luftabw', points: 'Pkt',
};
const MIN = 10;
export const COVER_SURE = 2; // ab so vielen Seeds der Referenz gilt ein Typ als sicher genutzt: fällt er weg, ist das ein Fehler
export const COVER = { units: 'Einheit', buildings: 'Gebäude', kinds: 'Stadtzelle', cmds: 'Befehl' }; // Gruppen der KI-Abdeckung
// Rauschen: hängt davon ab, wer die Partie gerade gewinnt; keine Warnung wegen Abweichung, Punkte auch nicht bei 0
const NOISY = new Set(['kills', 'points']);

/** Ein Lauf: Kennzahlen je Team. Läuft im Worker (oder direkt, z. B. in Tests). */
export async function runSeed(seed, minutes = MINUTES, ki = ['normal', 'normal'], stil = null) {
  const { Game } = await import('../js/game/game.js');
  const { AI } = await import('../js/ai/ai.js');
  const { KINDS } = await import('../js/data/citykinds.js');
  const g = new Game({ seed, ...OPTS });
  const { UNITS } = await import('../js/data/units.js');
  const ais = [new AI(g, 0, ki[0], stil?.[0] ?? null), new AI(g, 1, ki[1], stil?.[1] ?? null)];
  // Strategie-Kennzahlen (Paket AISTR): nur beobachtet, nicht im Spielzustand
  const strat = [0, 1].map(() => ({ switches: 0, goals: {}, waves: 0, fobWaves: 0, last: null, lastWave: 0, fobAt: null, firstWave: null }));
  // Persönlichkeit (Paket STYLE): Geldwert neu gesehener Einheiten (Luft/alle, ohne Startaufstellung)
  const made = [0, 1].map(() => ({ ids: new Set(), air: 0, all: 0 }));
  let endTime = null;
  const peak = [0, 1].map(() => ({ houses: 0, storms: 0, workRoutes: 0, airDef: 0 }));
  // KI-Abdeckung: was die KI dieser Partie nutzt (Einheiten, fertige Gebäude, Stadtzellenarten, Befehle über game.issue)
  const seen = { units: new Set(), buildings: new Set(), kinds: new Set(), cmds: new Set() };
  const issue = g.issue.bind(g);
  g.issue = (team, cmd) => {
    const r = issue(team, cmd);
    if (r?.ok && cmd?.type) seen.cmds.add(cmd.type);
    return r;
  };
  const steps = Math.round((minutes * 60) / DT);
  for (let k = 0; k < steps; k++) {
    ais[0].update(DT);
    ais[1].update(DT);
    g.update(DT);
    if (g.winner !== null && endTime === null) endTime = g.time; // Partie entschieden (der Lauf geht weiter wie bisher)
    for (let t = 0; t < 2; t++) {
      const st = strat[t];
      const a = ais[t];
      if (a.lastWave !== st.lastWave) {
        st.lastWave = a.lastWave;
        st.waves++;
        if (st.firstWave === null) st.firstWave = Math.round(g.time);
      }
      const fobAt = a.strat?.fobWaveAt ?? null; // Wellen auf eine gegnerische FOB (eigene Sperrzeit)
      if (fobAt !== st.fobAt) {
        st.fobAt = fobAt;
        st.waves++;
        st.fobWaves++;
      }
      const goal = a.strat?.goal ?? '-';
      if (st.last !== null && goal !== st.last) st.switches++;
      st.last = goal;
      st.goals[goal] = (st.goals[goal] ?? 0) + DT;
    }
    if (k % 50 !== 0) continue; // alle 5 s Spielzeit: Höchstwerte
    for (const u of g.units) if (u.alive) seen.units.add(u.type);
    for (const u of g.units) {
      const m = made[u.team];
      if (!m || !u.alive || m.ids.has(u.id)) continue;
      m.ids.add(u.id);
      if (k === 0) continue; // Startaufstellung
      const v = UNITS[u.type].cost.money || 0;
      m.all += v;
      if (UNITS[u.type].air) m.air += v;
    }
    for (const b of g.buildings) if (b.alive && b.built) seen.buildings.add(b.type);
    for (const c of g.city ?? []) if (c) for (const id of new Set(c.kind)) if (id > 0) seen.kinds.add(KINDS[id - 1]);
    for (let t = 0; t < 2; t++) {
      const p = peak[t];
      let storms = 0;
      let work = 0;
      let air = 0;
      for (const u of g.units) {
        if (!u.alive || u.team !== t) continue;
        if (u.order.type === 'storm') storms++;
        if (u.order.work != null) work++;
        if (u.type === 'flak' || u.type === 'sam' || u.type === 'gepard') air++;
      }
      p.houses = Math.max(p.houses, g.garrisoned.filter((h) => h.alive && h.team === t).length);
      p.storms = Math.max(p.storms, storms);
      p.workRoutes = Math.max(p.workRoutes, work);
      p.airDef = Math.max(p.airDef, air);
    }
  }
  const cover = Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v].sort()]));
  return [0, 1].map((t) => {
    const c = g.city?.[t];
    const s = g.teams[t].stats;
    return {
      steel: Math.round(c?.made.metal ?? 0),
      mun: Math.round(c?.made.mun ?? 0),
      trained: s.trained,
      kills: s.kills,
      fobs: g.buildings.filter((b) => b.alive && b.built && b.team === t && b.type === 'fob').length,
      cells: c?.list.length ?? 0,
      ...peak[t],
      points: Math.round(g.teams[t].points),
      strat: { switches: strat[t].switches, goals: strat[t].goals, waves: strat[t].waves, fobWaves: strat[t].fobWaves },
      style: { profile: ais[t].profile, firstWave: strat[t].firstWave, air: made[t].all ? made[t].air / made[t].all : 0, tech: g.teams[t].tech?.done.length ?? 0 },
      ...(t === 0 ? { end: { winner: g.winner, time: endTime === null ? null : Math.round(endTime) } } : {}),
      ...(t === 0 ? { cover } : {}), // Abdeckung je Partie (beide KIs zusammen), nur bei Team 0
    };
  });
}

/** Abdeckung über alle Seeds: je Gruppe (units, buildings, kinds, cmds) die vereinigte, sortierte Liste. */
export function coverOf(bySeed, seeds) {
  const out = { units: new Set(), buildings: new Set(), kinds: new Set(), cmds: new Set() };
  for (const s of seeds) for (const [k, list] of Object.entries(bySeed?.[s]?.[0]?.cover ?? {})) for (const x of list) out[k]?.add(x);
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v].sort()]));
}

/** Je Gruppe: Typ → Zahl der Seeds, auf denen die KI ihn genutzt hat. */
export function coverCount(bySeed, seeds) {
  const out = Object.fromEntries(Object.keys(COVER).map((k) => [k, new Map()]));
  for (const s of seeds) for (const [k, list] of Object.entries(bySeed?.[s]?.[0]?.cover ?? {})) for (const x of list) out[k]?.set(x, (out[k].get(x) ?? 0) + 1);
  return out;
}

/**
 * Abdeckung vergleichen (Zählungen aus coverCount): lost = in der Referenz auf mindestens COVER_SURE Seeds genutzt, jetzt auf keinem
 * (Fehler); faded = in der Referenz nur auf einem Seed, jetzt auf keinem (Hinweis: seltene Typen kommen und gehen mit kleinen
 * Änderungen); gained = neu genutzt (Hinweis).
 */
export function compareCover(now, ref) {
  const lost = [];
  const faded = [];
  const gained = [];
  for (const k of Object.keys(COVER)) {
    const a = now[k] ?? new Map();
    const r = ref[k] ?? new Map();
    for (const [x, n] of r) if (!a.has(x)) (n >= COVER_SURE ? lost : faded).push(`${COVER[k]} ${x}`);
    for (const x of a.keys()) if (!r.has(x)) gained.push(`${COVER[k]} ${x}`);
  }
  return { lost, faded, gained };
}

/** Summe je Team und Kennzahl über die Seeds (fehlende Seeds zählen nicht). */
export function sumSeeds(bySeed, seeds) {
  return [0, 1].map((t) => Object.fromEntries(Object.keys(KEYS).map((k) => [k, seeds.reduce((a, s) => a + (bySeed?.[s]?.[t]?.[k] ?? 0), 0)])));
}

/**
 * Vergleich der Summen über alle Seeds: errors = Ausfälle (Summe 0 bei Referenz ≥ MIN, außer Punkte), warnings = Abweichung über
 * 50 % (beide ≥ MIN, außer NOISY). Liefert { errors, warnings } als Textzeilen.
 */
export function compare(now, ref) {
  const errors = [];
  const warnings = [];
  for (let t = 0; t < 2; t++) {
    for (const k of Object.keys(KEYS)) {
      const a = now[t][k];
      const r = ref?.[t]?.[k];
      if (r === undefined) continue;
      const team = t ? 'Rot' : 'Blau';
      if (a === 0 && r >= MIN && k !== 'points') errors.push(`${team} ${KEYS[k]} 0, Referenz ${r}`);
      else if (!NOISY.has(k) && Math.max(a, r) >= MIN && Math.abs(a - r) > 0.5 * Math.max(a, r))
        warnings.push(`${team} ${KEYS[k]} ${a}, Referenz ${r} (${a > r ? '+' : ''}${Math.round((100 * (a - r)) / Math.max(r, 1))} %)`);
    }
  }
  return { errors, warnings };
}

// Kürzel der Strategieziele für die Ausgabe (js/data/ai.js STRAT_GOALS)
const GOAL_SHORT = { expand: 'E', economy: 'W', tech: 'F', air: 'L', attack: 'A', defend: 'V', '-': '-' };
const stratLine = (seed, v) => {
  const team = (t) => {
    const s = v[t].strat;
    if (!s) return '-';
    const all = Object.values(s.goals).reduce((a, b) => a + b, 0) || 1;
    const share = Object.entries(s.goals).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${GOAL_SHORT[k] ?? k}${Math.round((100 * x) / all)}`).join(' ');
    return `Wechsel ${s.switches} · ${share} · Wellen ${s.waves} (FOB ${s.fobWaves})`;
  };
  const e = v[0].end;
  const end = e ? (e.winner === null ? 'offen' : `Sieg ${e.winner ? 'Rot' : 'Blau'} nach ${e.time} s`) : '';
  return `  Strategie ${seed}: Blau ${team(0)} | Rot ${team(1)} | ${end}`;
};

/**
 * Persönlichkeits-Kennzahlen (Paket STYLE) über alle Seeds und beide Teams: Zielanteile, erste Welle (Median s), Wellen je Partie,
 * Luftanteil am Geldwert neuer Einheiten, Forschungen je Partie, Persönlichkeiten.
 */
export function styleSummary(results, seeds) {
  const rows = seeds.flatMap((s) => [0, 1].map((t) => results[s][t]));
  const goals = {};
  let all = 0;
  for (const r of rows) for (const [k, x] of Object.entries(r.strat.goals)) {
    goals[k] = (goals[k] ?? 0) + x;
    all += x;
  }
  const first = rows.map((r) => r.style.firstWave ?? Infinity).sort((a, b) => a - b);
  const mid = first[Math.floor(first.length / 2)];
  const mean = (f) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
  const styles = {};
  for (const r of rows) styles[r.style.profile] = (styles[r.style.profile] ?? 0) + 1;
  return {
    goals: Object.fromEntries(Object.entries(goals).map(([k, x]) => [k, x / (all || 1)])),
    firstWave: mid, waves: mean((r) => r.strat.waves), air: mean((r) => r.style.air), tech: mean((r) => r.style.tech), styles,
  };
}

const styleLine = (results, seeds) => {
  const m = styleSummary(results, seeds);
  const share = Object.entries(m.goals).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${GOAL_SHORT[k] ?? k}${Math.round(100 * x)}`).join(' ');
  const st = Object.entries(m.styles).map(([k, n]) => `${k} ${n}`).join(', ');
  return `Stil: Ziele ${share} · erste Welle ${Number.isFinite(m.firstWave) ? m.firstWave + ' s' : 'keine'} · Wellen ${m.waves.toFixed(1)} · Luft ${Math.round(100 * m.air)} % · Forschung ${m.tech.toFixed(1)} · ${st}`;
};

const line = (seed, v) =>
  `Seed ${seed}: ` + Object.keys(KEYS).map((k) => `${KEYS[k]} ${v[0][k]}/${v[1][k]}`).join(' · ');

if (!isMainThread) {
  runSeed(workerData.seed, workerData.minutes, workerData.ki, workerData.stil).then((v) => parentPort.postMessage(v));
} else if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (k) => {
    const i = process.argv.indexOf(`--${k}`);
    return i > 0 ? process.argv[i + 1] : null;
  };
  const ki = arg('ki') ? arg('ki').split(',') : ['normal', 'normal'];
  const stil = arg('stil') ? arg('stil').split(',') : null; // Persönlichkeit Blau,Rot (Paket STYLE), sonst gezogen
  const seeds = arg('seeds') ? arg('seeds').split(',').map(Number) : SEEDS;
  const minutes = arg('min') ? Number(arg('min')) : MINUTES;
  // Eigener Lauf (andere Schwierigkeit, Seeds oder Dauer): nur ausgeben, kein Vergleich mit der Referenz, kein --update
  const custom = !!(arg('ki') || arg('seeds') || arg('min') || stil);
  const update = !custom && process.argv.includes('--update');
  const t0 = Date.now();
  const n = Math.max(1, Math.min(seeds.length, cpus().length));
  const results = {};
  const queue = [...seeds];
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (queue.length) {
        const seed = queue.shift();
        results[seed] = await new Promise((resolve, reject) => {
          const w = new Worker(fileURLToPath(import.meta.url), { workerData: { seed, minutes, ki, stil } });
          w.once('message', resolve);
          w.once('error', reject);
        });
      }
    }),
  );
  const ref = existsSync(REF) ? JSON.parse(readFileSync(REF, 'utf8')) : {};
  console.log(`KI-Kennzahlen (Blau/Rot, ${ki.join('/')}), ${minutes} min je Seed, ${((Date.now() - t0) / 1000).toFixed(0)} s:`);
  for (const seed of seeds) console.log(line(seed, results[seed]) + '\n' + stratLine(seed, results[seed]));
  const ci = !!process.env.GITHUB_ACTIONS;
  let res = { errors: [], warnings: [] };
  if (custom) {
    console.log(line('Summe', sumSeeds(results, seeds)).replace('Seed Summe', 'Summe'));
    const wins = [0, 1].map((t) => seeds.filter((x) => results[x][0].end?.winner === t).length);
    console.log(`Siege Blau/Rot: ${wins[0]}/${wins[1]}, offen ${seeds.length - wins[0] - wins[1]}`);
    console.log(styleLine(results, seeds));
  } else if (update) {
    writeFileSync(REF, JSON.stringify(results, null, 1) + '\n');
    console.log('Referenzwerte gesetzt: tools/metrics-ref.json');
  } else if (!Object.keys(ref).length) console.log('Keine Referenzwerte: npm run metrics -- --update');
  else {
    res = compare(sumSeeds(results, SEEDS), sumSeeds(ref, SEEDS));
    console.log(line('Summe', sumSeeds(results, SEEDS)).replace('Seed Summe', 'Summe'));
    const cov = compareCover(coverCount(results, SEEDS), coverCount(ref, SEEDS));
    if (cov.faded.length) console.log(`Selten, diesmal nicht genutzt: ${cov.faded.join(', ')}`);
    res.errors.push(...cov.lost.map((x) => `KI nutzt nicht mehr: ${x}`));
    const { AI_GAPS } = await import('./ai-gaps.mjs');
    const gaps = Object.values(AI_GAPS).flatMap((o) => Object.values(o));
    const n = (r) => gaps.filter((x) => x === r).length;
    console.log(`KI-Abdeckung: ${Object.values(coverOf(results, SEEDS)).flat().length} Typen und Befehle genutzt; in tools/ai-gaps.mjs ${n("selten")} selten, ${n("nie")} nie`);
    if (cov.gained.length) console.log(`Neu genutzt: ${cov.gained.join(', ')} (Referenz mit --update nachziehen)`);
    for (const e of res.errors) console.log(ci ? `::error::KI-Kennzahl ausgefallen: ${e}` : `  ✖ Ausfall: ${e}`);
    for (const w of res.warnings) console.log(ci ? `::warning::KI-Kennzahl weicht ab: ${w}` : `  ⚠ ${w}`);
    if (res.errors.length) console.log(`${res.errors.length} Ausfall/Ausfälle: Fehler suchen (gewollt? npm run metrics -- --update).`);
    else if (res.warnings.length) console.log(`${res.warnings.length} Abweichung(en), nur Hinweis. Gewollt? npm run metrics -- --update`);
    else console.log('Keine Ausreißer.');
  }
  process.exit(res.errors.length ? 1 : 0);
}
