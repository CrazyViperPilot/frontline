// Startet node --test mit einem Prozess je Kern (Paket „Schnellere Tests“). Node nimmt ohne Angabe einen Kern weniger; die Tests
// rechnen fast nur, der Hauptprozess wartet: auf 4 Kernen ist ein vierter Prozess etwa 11 % schneller (gemessen 5:42 statt 6:26 min).
// Name nicht test.mjs: node --test nähme die Datei sonst selbst als Test.
// Aufruf: npm test (alle), npm run test:fast (ohne „[langsam]“); weitere Angaben gehen an node --test, z. B. npm test -- test/scramble.test.js
//
// Wächter für „[langsam]“ (Paket „Testlauf“): ein zweiter Reporter (tools/slowreporter.mjs) schreibt die Dauer jedes Tests in eine
// Datei; danach zeigt der Lauf die langsamsten Tests und schlägt fehl, wenn ein Test ohne „[langsam]“ länger als FAIL_S rechnet
// (test:fast bliebe sonst nicht schnell). Zwischen WARN_S und FAIL_S nur ein Hinweis. Grenzen mit Abstand, weil die Dauer im
// parallelen Lauf und in der CI schwankt. In der CI (Umgebung CI gesetzt, GitHub Actions) nur eine Warnung, kein Fehler: Die Rechner
// dort schwanken so stark (lokal 5,8 s, CI 8,9 s), dass der Wächter sonst Deploys ohne echten Fehler aufhielt (Paket „Testlauf in der CI“).
// In der CI schreibt der Lauf außerdem die roten Tests in die Zusammenfassung des Jobs (GITHUB_STEP_SUMMARY).
import { spawnSync } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { readFileSync, rmSync, existsSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WARN_S = 5;
const FAIL_S = 8;
const SHOW = 8; // so viele langsamste Tests zeigen
const CI = !!process.env.CI; // in der CI: Zeitwächter nur als Warnung

const args = process.argv.slice(2);
const own = args.some((a) => a.startsWith('--test-concurrency'));
const reporters = args.filter((a) => a.startsWith('--test-reporter=')).map((a) => a.slice('--test-reporter='.length));
const dests = args.filter((a) => a.startsWith('--test-reporter-destination=')).map((a) => a.slice('--test-reporter-destination='.length));
const rest = args.filter((a) => !a.startsWith('--test-reporter'));
if (!reporters.length) reporters.push(process.stdout.isTTY ? 'spec' : 'tap'); // Standard von node --test
while (dests.length < reporters.length) dests.push('stdout');
const report = join(tmpdir(), `frontline-dauer-${process.pid}.jsonl`);
const slowReporter = fileURLToPath(new URL('./slowreporter.mjs', import.meta.url));
const r = spawnSync(
  process.execPath,
  [
    '--test',
    ...(own ? [] : [`--test-concurrency=${availableParallelism()}`]),
    ...reporters.map((x) => `--test-reporter=${x}`),
    `--test-reporter=${slowReporter}`,
    ...dests.map((x) => `--test-reporter-destination=${x}`),
    `--test-reporter-destination=${report}`,
    ...rest,
  ],
  { stdio: 'inherit' },
);

let tooSlow = 0;
if (existsSync(report)) {
  const tests = readFileSync(report, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  rmSync(report, { force: true });
  tests.sort((a, b) => b.ms - a.ms);
  const total = tests.reduce((a, t) => a + t.ms, 0) / 1000;
  const file = (t) => t.file.split(/[\\/]/).pop();
  const s = (t) => `${(t.ms / 1000).toFixed(1).padStart(5)} s  ${file(t)}  ${t.name.slice(0, 110)}`;
  if (tests.length > SHOW) {
    console.log(`\nLangsamste Tests (zusammen ${total.toFixed(0)} s Rechenzeit in ${tests.length} Tests):`);
    for (const t of tests.slice(0, SHOW)) console.log(s(t));
  }
  const unmarked = tests.filter((t) => !t.slow && t.ms > WARN_S * 1000);
  for (const t of unmarked) {
    const bad = t.ms > FAIL_S * 1000;
    if (bad && CI) {
      console.log(`::warning::Test ohne [langsam] über ${FAIL_S} s (nur Hinweis in der CI): ${s(t).trim()}`);
      continue;
    }
    if (bad) tooSlow++;
    console.log(`${bad ? '✖ ohne [langsam] über ' + FAIL_S : '⚠ ohne [langsam] über ' + WARN_S} s: ${s(t).trim()}`);
  }
  if (tooSlow) console.log(`${tooSlow} Test(s) ohne „[langsam]“ über ${FAIL_S} s: kürzer machen oder „[langsam]“ in den Namen (docs/testen.md).`);
  const failed = tests.filter((t) => t.fail);
  if (process.env.GITHUB_STEP_SUMMARY && failed.length) {
    const lines = failed.map((t) => `- \`${file(t)}\`: ${t.name.replace(/\s+/g, ' ')}`);
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${failed.length} rote(r) Test(s)\n\n${lines.join('\n')}\n`);
  }
}
process.exit(r.status || (tooSlow ? 1 : 0));
