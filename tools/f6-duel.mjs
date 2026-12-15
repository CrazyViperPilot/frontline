// Duell zweier KIs (Plan frontline6immersion, Pakete AISTR, STYLE, QA): KI A gegen KI B, klassisch mit den Schaltern des Startmenüs
// (Wetter, Forschung, Fluss, Baugebiet), je Seed zweimal mit getauschten Seiten (A als Blau, dann A als Rot). Sieg = Sieger der Partie
// oder nach Ablauf der Zeit mehr Punkte; gleich viele Punkte zählen für keinen. Ergebnis: „A gewinnt X von 2 × Seeds“.
// Mit --alt spielt B mit dem Code eines älteren Stands (git worktree; Spiel und Regeln immer aus diesem Ordner, nur die KI von dort):
// so misst man, ob eine neue KI schwächer ist als die alte (Bezug alt gegen alt: die Hälfte). Ohne --alt spielen beide mit diesem Stand
// (Persönlichkeiten oder Schwierigkeiten gegeneinander). Nur Node, kein Bild; je Partie ein Worker, parallel (Kerne − 1).
//
// Aufruf (im Repo-Wurzelordner):
//   node tools/f6-duel.mjs [--a hard] [--b hard] [--alt origin/main] [--seeds 1-20] [--min 30]
//     --a, --b    Schwierigkeit, optional mit Persönlichkeit: normal:aggressor (sonst je Seed gezogen, nur Stufen mit Strategie)
//     --alt REF   B mit der KI aus REF (Commit, Zweig); legt einen git worktree im Temp-Ordner an und entfernt ihn am Ende
//     --alt-dir D B mit der KI aus einem vorhandenen Ordner D (z. B. ein eigener Worktree); --alt entfällt dann
//     --seeds     Liste „1,2,5“ oder Bereich „1-20“
//     --einmal    je Seed eine Partie, Seiten wechseln von Seed zu Seed; --liste je Partie eine Zeile
//   Beispiele: neue Schwer-KI gegen Schwer aus main:        node tools/f6-duel.mjs --a hard --b hard --alt origin/main
//              Aggressor gegen Verteidiger (Normal):       node tools/f6-duel.mjs --a normal:aggressor --b normal:defender --seeds 1-10
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir, cpus } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OPTS = { weather: 'random', research: true, river: true, buildRules: true }; // klassisch wie im Startmenü
const DT = 0.1;

/** „normal:aggressor“ → { ki: 'normal', stil: 'aggressor' }. */
const side = (s) => {
  const [ki, stil = null] = String(s).split(':');
  return { ki, stil };
};

/** Eine Partie: A auf Team aBlue ? 0 : 1. Liefert Sieger (0/1/null), Punkte, Spielzeit des Endes. */
async function play({ seed, minutes, a, b, aBlue, altDir }) {
  const { Game } = await import(pathToFileURL(join(ROOT, 'js/game/game.js')).href);
  const NewAI = (await import(pathToFileURL(join(ROOT, 'js/ai/ai.js')).href)).AI;
  const OldAI = altDir ? (await import(pathToFileURL(join(altDir, 'js/ai/ai.js')).href)).AI : NewAI;
  const g = new Game({ seed, ...OPTS });
  const ta = aBlue ? 0 : 1;
  // Reihenfolge wie im Spiel: Team 0 zuerst angelegt (Ziehung der Persönlichkeit über game.rng)
  const make = (t) => (t === ta ? new NewAI(g, t, a.ki, a.stil) : new OldAI(g, t, b.ki, b.stil));
  const ais = [make(0), make(1)];
  const steps = Math.round((minutes * 60) / DT);
  for (let k = 0; k < steps && g.winner === null; k++) {
    ais[0].update(DT);
    ais[1].update(DT);
    g.update(DT);
  }
  const pts = g.teams.slice(0, 2).map((t) => t.points);
  let win = g.winner;
  if (win === null && pts[0] !== pts[1]) win = pts[0] > pts[1] ? 0 : 1;
  return { seed, aBlue, aWins: win === ta, bWins: win !== null && win !== ta, aPts: pts[ta], bPts: pts[1 - ta], end: g.winner !== null ? Math.round(g.time) : null, styles: ais.map((x) => x.profile ?? null) };
}

if (!isMainThread) {
  parentPort.postMessage(await play(workerData));
} else {
  const arg = (k, d) => {
    const i = process.argv.indexOf(`--${k}`);
    return i > 0 ? process.argv[i + 1] : d;
  };
  const seedsArg = String(arg('seeds', '1-20'));
  const seeds = seedsArg.includes('-')
    ? (([lo, hi]) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i))(seedsArg.split('-').map(Number))
    : seedsArg.split(',').map(Number);
  const minutes = Number(arg('min', 30));
  const a = side(arg('a', 'hard'));
  const b = side(arg('b', 'hard'));
  let altDir = arg('alt-dir', null);
  const ref = arg('alt', null);
  let made = null;
  if (!altDir && ref) {
    made = mkdtempSync(join(tmpdir(), 'f6-duel-'));
    execFileSync('git', ['worktree', 'add', '--detach', made, ref], { cwd: ROOT, stdio: 'ignore' });
    altDir = made;
  }
  // --einmal: je Seed nur eine Partie, A auf ungeraden Seeds Blau, auf geraden Rot (halbe Rechenzeit, z. B. alle Paare einer Runde)
  const once = process.argv.includes('--einmal');
  const jobs = seeds.flatMap((seed) => (once ? [seed % 2 === 1] : [true, false]).map((aBlue) => ({ seed, minutes, a, b, aBlue, altDir })));
  const results = [];
  const pool = Math.max(1, cpus().length - 1);
  let next = 0;
  const runOne = () =>
    new Promise((resolve, reject) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: jobs[next++] });
      w.once('message', (r) => {
        results.push(r);
        resolve();
      });
      w.once('error', reject);
    });
  const lane = async () => {
    while (next < jobs.length) await runOne();
  };
  try {
    await Promise.all(Array.from({ length: Math.min(pool, jobs.length) }, lane));
  } finally {
    if (made) {
      execFileSync('git', ['worktree', 'remove', '--force', made], { cwd: ROOT, stdio: 'ignore' });
      rmSync(made, { recursive: true, force: true });
    }
  }
  results.sort((x, y) => x.seed - y.seed || Number(y.aBlue) - Number(x.aBlue));
  const name = (s) => `${s.ki}${s.stil ? ':' + s.stil : ''}`;
  const count = (f) => results.filter(f).length;
  const share = (blue) => {
    const r = results.filter((x) => x.aBlue === blue);
    if (!r.length) return '–';
    const v = r.map((x) => (x.aPts + x.bPts ? x.aPts / (x.aPts + x.bPts) : 0.5));
    return (v.reduce((s, x) => s + x, 0) / v.length).toFixed(2);
  };
  console.log(`A ${name(a)} gegen B ${name(b)}${altDir ? ` (B aus ${ref ?? altDir})` : ''}, klassisch ${minutes} min, Seeds ${seedsArg}`);
  console.log(
    `A gewinnt ${count((r) => r.aWins)} von ${results.length} (als Blau ${count((r) => r.aWins && r.aBlue)}, als Rot ${count((r) => r.aWins && !r.aBlue)}), ` +
      `B ${count((r) => r.bWins)}, offen ${count((r) => !r.aWins && !r.bWins)}, entschieden ${count((r) => r.end !== null)} · Punkteanteil A als Blau/Rot ${share(true)}/${share(false)}`,
  );
  if (process.argv.includes('--liste')) for (const r of results) console.log(`  Seed ${r.seed} A ${r.aBlue ? 'Blau' : 'Rot '} ${r.aWins ? 'Sieg' : r.bWins ? 'Niederlage' : 'offen'} ${r.aPts}:${r.bPts} ${r.end ?? '–'} ${r.styles.map((s) => s ?? '–').join('/')}`);
}
