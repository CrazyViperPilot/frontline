// Paket WEGE: wertet die JSON-Datei von frames-wege.mjs aus. Aufruf: node auswerten-wege.mjs <w.json> [von-min=20] [bis-min=99]
import { readFileSync } from 'node:fs';

const [file, from = '20', to = '99'] = process.argv.slice(2);
const d = JSON.parse(readFileSync(file, 'utf8'));
const lo = Number(from) * 60;
const hi = Number(to) * 60;
const f1 = (v) => (Number.isFinite(v) ? v.toFixed(2) : '–');
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const pct = (a, p) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))] : 0;
};
for (const run of d.runs) {
  const W = run.wege;
  if (!W) continue;
  const upd = W.upd.filter((u) => u[0] >= lo && u[0] <= hi);
  const paints = W.paints.filter((p) => p.gt >= lo && p.gt <= hi);
  const rails = W.rails.filter((p) => p.gt >= lo && p.gt <= hi);
  const cities = W.cities.filter((p) => p.gt >= lo && p.gt <= hi);
  const probe = W.probe.filter((p) => p[0] >= lo && p[0] <= hi);
  const span = upd.length ? (upd[upd.length - 1][0] - upd[0][0]) / 60 : 0;
  console.log(`\n== Lauf ${run.index}: ${upd.length} Bilder, Spielzeit ${f1(upd[0]?.[0] / 60)}–${f1(upd.at(-1)?.[0] / 60)} min (${f1(span)} min) ==`);
  const col = (i) => upd.map((u) => u[i]);
  console.log('Je Bild (ms)      Ø      p95     p99     max');
  for (const [name, i] of [['update gesamt', 1], ['  paint', 2], ['  syncRails', 3], ['  refreshCity', 4], ['  wetLamps', 5], ['  Rest (Sicht, Stempel…)', 6]]) {
    const c = col(i);
    console.log(`${name.padEnd(24)}${f1(mean(c)).padStart(6)} ${f1(pct(c, 0.95)).padStart(7)} ${f1(pct(c, 0.99)).padStart(7)} ${f1(Math.max(...c)).padStart(7)}`);
  }
  const grund = upd.filter((u) => u[7] === 0);
  console.log(`Bilder ohne paint: ${grund.length} von ${upd.length}; Ø update dort ${f1(mean(grund.map((u) => u[1])))} ms, p99 ${f1(pct(grund.map((u) => u[1]), 0.99))}, max ${f1(Math.max(...grund.map((u) => u[1])))}`);
  const mitPaint = upd.filter((u) => u[7] > 0);
  console.log(`Bilder mit paint: ${mitPaint.length} (${f1(mitPaint.length / (span || 1))}/min); update Ø ${f1(mean(mitPaint.map((u) => u[1])))}, max ${f1(Math.max(...mitPaint.map((u) => u[1])))}; Kacheln je solchem Bild Ø ${f1(mean(mitPaint.map((u) => u[7])))}, max ${Math.max(...mitPaint.map((u) => u[7]))}; wartend (pending) max ${Math.max(...upd.map((u) => u[8]))}`);
  console.log(`Bilder mit update > 16,7 ms: ${upd.filter((u) => u[1] > 16.7).length}; > 8 ms: ${upd.filter((u) => u[1] > 8).length}; > 4 ms: ${upd.filter((u) => u[1] > 4).length}`);
  console.log('\npaint-Aufrufe (Zeit, Kachel, d, geänderter Stempelteil, ms: gesamt = Malen + Upload + getImageData, neue Path2D, fill):');
  for (const p of paints) console.log(`  ${f1(p.gt)} s (${f1(p.gt / 60)} min) ${p.key.padEnd(5)} d=${p.d} ${p.why.padEnd(14)} ${f1(p.total).padStart(6)} = ${f1(p.draw).padStart(6)} + ${f1(p.init).padStart(5)} + ${f1(p.img).padStart(5)}  Path2D ${String(p.paths).padStart(5)} fill ${String(p.fills).padStart(5)}`);
  const withPaths = paints.filter((p) => p.paths > 50);
  const fillOnly = paints.filter((p) => p.paths <= 50);
  console.log(`paint mit Straßenpfad-Neuaufbau (> 50 neue Path2D): ${withPaths.length}, Ø ${f1(mean(withPaths.map((p) => p.total)))} ms (Malen ${f1(mean(withPaths.map((p) => p.draw)))}); ohne: ${fillOnly.length}, Ø ${f1(mean(fillOnly.map((p) => p.total)))} (Malen ${f1(mean(fillOnly.map((p) => p.draw)))}, Upload ${f1(mean(fillOnly.map((p) => p.init)))}, getImageData ${f1(mean(fillOnly.map((p) => p.img)))})`);
  const why = {};
  for (const p of paints) why[p.why] = (why[p.why] ?? 0) + 1;
  console.log('Auslöser (geänderter Stempelteil):', JSON.stringify(why));
  console.log(`\nSchienen/Zäune neu gebaut: ${rails.length}`, rails.map((r) => `${f1(r.gt)} s ${r.changed} ${f1(r.ms)} ms`).join('; '));
  console.log(`refreshCity neu berechnet: ${cities.length} (${f1(cities.length / (span || 1))}/min), Ø ${f1(mean(cities.map((c) => c.ms)))} ms, max ${f1(Math.max(0, ...cities.map((c) => c.ms)))}`);
  console.log(`Stichprobe cityRailPieces Ø ${f1(mean(probe.map((p) => p[1])))} ms (max ${f1(Math.max(0, ...probe.map((p) => p[1])))}), cityStreetStamp Ø ${f1(mean(probe.map((p) => p[2])))} ms; Gleisstücke ${probe.at(-1)?.[3]}, Zellen ${probe.at(-1)?.[4]}`);
  const dark = [...upd].sort((a, b) => b[1] - a[1]).slice(0, 8);
  console.log('Teuerste Bilder (Spielzeit s: gesamt / paint / rails / refresh / rest, paint-Zahl):');
  for (const u of dark) console.log(`  ${f1(u[0])}: ${f1(u[1])} / ${f1(u[2])} / ${f1(u[3])} / ${f1(u[4])} / ${f1(u[6])}, ${u[7]}`);
}
