// Paket STATIC: wertet die JSON-Datei von frames-teile.mjs (--stat-json) aus: welche Teile füllen die langsamen Bilder (render() > 9 ms)?
// Aufruf: node auswerten-teile.mjs <t.json> [Fenster in Minuten]
import { readFileSync } from 'node:fs';

const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const f = (v, n = 1) => (Number.isFinite(v) ? v.toFixed(n).replace('.', ',') : '–');
for (const run of d.runs) {
  const S = run.stat;
  if (!S) continue;
  const min = Number(process.argv[3]) || 2.5;
  console.log(`\n## Lauf ${run.index}: ${S.frames} Bilder, ${S.slow.length} mit render() > 9 ms (${f(S.slow.length / min)} je min), Fenster ≈ ${min} min`);
  console.log('| Spielzeit s | render ms | Neuaufbau | größte Teilzeiten (inklusive, ms × Aufrufe) |');
  console.log('|---:|---:|---|---|');
  for (const r of S.slow) console.log(`| ${f(r.gt, 1)} | ${f(r.ms)} | ${r.rb || '–'} | ${r.top.slice(0, 5).map(([k, ms, n]) => `${k} ${f(ms)}×${n}`).join('; ')} |`);
  // Häufigster Spitzenreiter
  const lead = {};
  for (const r of S.slow) {
    const k = r.top.find(([n]) => !/^R\.objects3d$|^R\.terrain3d$/.test(n))?.[0] ?? '?';
    lead[k] = (lead[k] ?? 0) + 1;
  }
  console.log('\nGrößter Einzelposten in den langsamen Bildern (ohne die Sammelposten objects3d/terrain3d):', JSON.stringify(lead));
  console.log('\nMittel je Bild (alle Bilder) und Maximum je Name:');
  for (const [k, v] of Object.entries(S.sum).sort((a, b) => b[1].ms - a[1].ms).slice(0, 18)) console.log(`- ${k}: Ø ${f(v.ms / S.frames, 3)} ms/Bild, Max ${f(v.max)} ms, ${f(v.n / S.frames, 2)} Aufrufe/Bild`);
}
