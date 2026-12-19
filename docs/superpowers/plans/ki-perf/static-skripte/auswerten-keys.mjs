// Paket STATIC: wertet frames-keys.mjs (--stat-json) aus: Ursachen teurer towns3d.add-Aufrufe (neue Geometrie, neuer oder vergrößerter Instanzsatz).
import { readFileSync } from 'node:fs';
const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const f = (v, n = 1) => (Number.isFinite(v) ? v.toFixed(n).replace('.', ',') : '–');
for (const run of d.runs) {
  const S = run.stat;
  if (!S) continue;
  const by = {};
  for (const e of S.ev) (by[e.t] ??= []).push(e);
  console.log(`\n## Lauf ${run.index}: add ${S.adds} Aufrufe ${f(S.addMs, 0)} ms; geometry ${S.geoCalls} Aufrufe ${f(S.geoMs, 0)} ms; setOf ${S.setCalls} Aufrufe`);
  const sums = (a) => `${a.length} Ereignisse, ${f(a.reduce((x, e) => x + e.ms, 0), 0)} ms, Max ${f(Math.max(0, ...a.map((e) => e.ms)))} ms`;
  const geo = by.geometry ?? [];
  const set = by.setOf ?? [];
  console.log(`- geometry (> 0,3 ms, Zwischenspeicher-Fehlgriff): ${sums(geo)}; Ø ${f(geo.reduce((x, e) => x + e.ms, 0) / Math.max(1, geo.length), 2)} ms`);
  console.log(`- setOf neu: ${sums(set.filter((e) => e.neu))}; Wachstum: ${sums(set.filter((e) => e.wachstum))}; sonst > 0,3 ms: ${sums(set.filter((e) => !e.neu && !e.wachstum))}`);
  const add = by.add ?? [];
  console.log(`- add > 1 ms: ${sums(add)}`);
  console.log('\n| Spielzeit s | Art | ms | Einzelheit |\n|---:|---|---:|---|');
  for (const e of S.ev.filter((x) => x.ms > 2).sort((a, b) => a.gt - b.gt)) console.log(`| ${f(e.gt, 1)} | ${e.t} | ${f(e.ms)} | ${e.t === 'geometry' ? `${e.fam} ${e.key}${e.coarse ? ' grob' : ''}` : e.t === 'setOf' ? `${e.id} ${e.neu ? 'neu' : e.wachstum ? `Wachstum ${e.cap}→${e.cap * 2}` : ''}` : `${e.kind ?? ''} ${e.ck ?? ''} ${e.level ?? ''}`} |`);
}
