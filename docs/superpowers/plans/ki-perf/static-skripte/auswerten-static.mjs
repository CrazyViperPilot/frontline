// Paket STATIC: wertet die JSON-Datei von frames-static.mjs (--stat-json) aus.
// Aufruf: node auswerten-static.mjs <s.json> [Minuten des Fensters, Standard: aus Spielzeit der Neuaufbauten]
import { readFileSync } from 'node:fs';

const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const f = (v, n = 1) => (Number.isFinite(v) ? v.toFixed(n).replace('.', ',') : '–');
const pct = (a, p) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))] : 0;
};
for (const run of d.runs) {
  const R = run.stat?.rebuilds ?? [];
  if (!R.length) continue;
  const t0 = Math.min(...R.map((r) => r.gt));
  const t1 = Math.max(...R.map((r) => r.gt));
  const min = Math.max(0.5, (Number(process.argv[3]) || (t1 - t0) / 60));
  console.log(`\n## Lauf ${run.index}: ${R.length} Neuaufbauten, Spielzeit ${f(t0, 0)}–${f(t1, 0)} s (≈ ${f(min, 1)} min)`);
  console.log('| Schicht | Neuaufbauten je min | Ø ms | p95 ms | Max ms | > 16,7 ms je min | Summe ms je min |');
  console.log('|---|---:|---:|---:|---:|---:|---:|');
  for (const name of ['Town', 'Trees', 'Nature', 'Props']) {
    const a = R.filter((r) => r.name === name).map((r) => r.ms);
    if (!a.length) continue;
    console.log(`| ${name} | ${f(a.length / min)} | ${f(a.reduce((x, y) => x + y, 0) / a.length, 2)} | ${f(pct(a, 0.95))} | ${f(Math.max(...a))} | ${f(a.filter((v) => v > 16.7).length / min)} | ${f(a.reduce((x, y) => x + y, 0) / min)} |`);
  }
  const T = R.filter((r) => r.name === 'Town');
  const by = {};
  for (const r of T) {
    const k = r.why || '(erster oder nicht in den Teilen: Nebel, Zoom, Ausschnitt)';
    (by[k] ??= []).push(r.ms);
  }
  console.log('\nUrsache der Town-Neuaufbauten (seit dem letzten Neuaufbau geänderte Stempelteile):');
  console.log('| Ursache | Anzahl | Ø ms | Max ms |');
  console.log('|---|---:|---:|---:|');
  for (const [k, a] of Object.entries(by).sort((x, y) => y[1].length - x[1].length)) console.log(`| ${k} | ${a.length} | ${f(a.reduce((x, y) => x + y, 0) / a.length)} | ${f(Math.max(...a))} |`);
  const big = T.filter((r) => r.ms > 8);
  const subSum = {};
  for (const r of T) for (const [k, v] of Object.entries(r.sub)) { const e = (subSum[k] ??= { n: 0, ms: 0 }); e.n += v.n; e.ms += v.ms; }
  const tot = T.reduce((x, r) => x + r.ms, 0);
  console.log(`\nTeilzeiten im Town-Neuaufbau (Summe ${f(tot, 0)} ms über ${T.length} Neuaufbauten; Rest = Schleife, cityBuildings, Filter):`);
  for (const [k, v] of Object.entries(subSum).sort((x, y) => y[1].ms - x[1].ms)) console.log(`- ${k}: ${v.n} Aufrufe, ${f(v.ms, 0)} ms (${f((v.ms * 100) / tot, 0)} %), je Aufruf ${f(v.ms / v.n, 3)} ms`);
  console.log(`- Länge der Stadtliste (Gebäude im Ausschnitt): Ø ${f(T.reduce((x, r) => x + r.list, 0) / T.length, 0)}, Max ${Math.max(...T.map((r) => r.list))}`);
  console.log(`- Kosten von _townStamp je Bild seit dem letzten Neuaufbau ist nicht erfasst; Summe über die Neuaufbauten: ${f(T.reduce((x, r) => x + r.stampMs, 0), 0)} ms`);
  console.log(`- Zoom in den Neuaufbauten: ${[...new Set(T.map((r) => r.zoom))].join(', ')}; Neuaufbauten > 8 ms: ${big.length}`);
}
