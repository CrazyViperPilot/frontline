// Paket WEGE, Phase 2: wertet die Ausgabe von messreihe-wege.sh aus (je Lauf <stand>-<name>-k.json von ki-frames und -w.json vom Haken).
// Aufruf: node auswerten-reihe.mjs <Ordner>  → Tabellen je Gruppe (Seed 7/3/11 bei Minute 20, früh) und Stand (vor/nach), Markdown.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const f1 = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');
const pct = (a, p) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))] : 0;
};
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const median = (a) => pct(a, 0.5);

const names = [...new Set(readdirSync(dir).filter((f) => f.endsWith('-k.json')).map((f) => f.replace('-k.json', '')))];
const groups = {};
for (const n of names) {
  const [stand, name] = [n.slice(0, n.indexOf('-')), n.slice(n.indexOf('-') + 1)];
  const grp = name.startsWith('frueh') ? 'frueh7' : name.split('-')[0];
  if (!existsSync(join(dir, `${n}-w.json`))) continue;
  const k = JSON.parse(readFileSync(join(dir, `${n}-k.json`), 'utf8')).runs[0];
  const w = JSON.parse(readFileSync(join(dir, `${n}-w.json`), 'utf8')).runs[0].wege;
  const win = k.windows[0];
  if (!w) continue;
  const upd = w.upd.filter((u) => u[0] >= win.gameTimeStart && u[0] <= win.gameTimeEnd);
  const minutes = (win.gameTimeEnd - win.gameTimeStart) / 60;
  // erstes paint je Bild mit Neuaufbau: Bilder, deren update > 5 ms kostet
  const paints = w.paints.filter((p) => p.gt >= win.gameTimeStart && p.gt <= win.gameTimeEnd);
  ((groups[grp] ??= {})[stand] ??= []).push({
    minutes,
    frames: win.frames,
    work16: win.overWork['16.7'].count,
    work25: win.overWork['25'].count,
    workMax: win.work.max,
    workP99: win.work.p99,
    workMean: win.work.mean,
    renderMax: win.render.max,
    updN: upd.length,
    updMean: mean(upd.map((u) => u[1])),
    updP99: pct(upd.map((u) => u[1]), 0.99),
    updMax: Math.max(...upd.map((u) => u[1])),
    upd16: upd.filter((u) => u[1] > 16.7).length,
    upd5: upd.filter((u) => u[1] > 5).length,
    paintMax: Math.max(0, ...paints.map((p) => p.total)),
    paintFrames: upd.filter((u) => u[7] > 0).length,
    paintN: paints.length,
    pathMax: Math.max(0, ...paints.map((p) => p.paths)),
    co: win.jankWork16_7.co ?? {},
    byPrimary: win.jankWork16_7.byPrimary ?? {},
  });
}
const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);
for (const grp of Object.keys(groups).sort()) {
  const g = groups[grp];
  console.log(`\n### ${grp}`);
  console.log('| Stand | Läufe | Minuten | Arbeit > 16,7 ms je min | Arbeit > 25 ms je min | Arbeit Max je Bild (Median / Max der Läufe) | Arbeit p99 | update Ø ms | update p99 | update Max (Median / Max) | update > 5 ms je min | update > 16,7 ms je min | größter paint ms | größte Zahl neuer Path2D je paint |');
  console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const stand of ['vor', 'nach']) {
    const r = g[stand];
    if (!r) continue;
    const min = sum(r, 'minutes');
    console.log(
      `| ${stand === 'vor' ? 'vorher' : 'nachher'} | ${r.length} | ${f1(min, 1)} | ${f1(sum(r, 'work16') / min)} | ${f1(sum(r, 'work25') / min)} | ${f1(median(r.map((x) => x.workMax)), 1)} / ${f1(Math.max(...r.map((x) => x.workMax)), 1)} | ${f1(mean(r.map((x) => x.workP99)), 1)} | ${f1(mean(r.map((x) => x.updMean)), 3)} | ${f1(mean(r.map((x) => x.updP99)), 2)} | ${f1(median(r.map((x) => x.updMax)), 1)} / ${f1(Math.max(...r.map((x) => x.updMax)), 1)} | ${f1(sum(r, 'upd5') / min)} | ${f1(sum(r, 'upd16') / min)} | ${f1(Math.max(...r.map((x) => x.paintMax)), 1)} | ${Math.max(...r.map((x) => x.pathMax))} |`,
    );
  }
}

// Mitläufer der Bilder mit CPU-Arbeit > 16,7 ms (ki-frames: jankWork16_7.co) je Stand, alle Gruppen zusammen
console.log('\n### Bilder mit CPU-Arbeit > 16,7 ms: Mitläufer');
console.log('| Stand | Bilder | mit Neuaufbau der statischen Stadt-Schicht | mit Stadt-KI | mit Mehrfach-Tick | mit GC | Rendering (CPU) als Hauptursache |');
console.log('|---|---:|---:|---:|---:|---:|---:|');
for (const stand of ['vor', 'nach']) {
  const all = Object.values(groups).flatMap((g) => g[stand] ?? []);
  const c = (k) => all.reduce((n, r) => n + (r.co[k] ?? 0), 0);
  console.log(`| ${stand === 'vor' ? 'vorher' : 'nachher'} | ${sum(all, 'work16')} | ${c('withStaticRebuild')} | ${c('withAiCity')} | ${c('withMultiTick')} | ${c('withGc')} | ${all.reduce((n, r) => n + (r.byPrimary['Rendering (CPU)'] ?? 0), 0)} |`);
}
