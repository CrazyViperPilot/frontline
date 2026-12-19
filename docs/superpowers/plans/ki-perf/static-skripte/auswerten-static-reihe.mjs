// Paket STATIC, Phase 2: wertet die Ausgabe von messreihe-static.sh aus (je Lauf <stand>-<name>-k.json von tools/ki-frames.mjs).
// Aufruf: node auswerten-static-reihe.mjs <Ordner>  → Markdown-Tabellen je Gruppe (Seed 7/3/11 bei Minute 20, früh) und Stand (vor/nach).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const f1 = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);

const groups = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith('-k.json'))) {
  const n = f.replace('-k.json', '');
  const stand = n.slice(0, n.indexOf('-'));
  const name = n.slice(n.indexOf('-') + 1);
  const grp = name.startsWith('frueh') ? 'frueh7' : name.split('-')[0];
  const win = JSON.parse(readFileSync(join(dir, f), 'utf8')).runs[0].windows[0];
  ((groups[grp] ??= {})[stand] ??= []).push({
    minutes: (win.gameTimeEnd - win.gameTimeStart) / 60,
    frames: win.frames,
    fps: win.fps,
    work16: win.overWork['16.7'].count,
    work25: win.overWork['25'].count,
    workMax: win.work.max,
    workP99: win.work.p99,
    workMean: win.work.mean,
    renderMax: win.render.max,
  });
}
let tot = { vor: { m: 0, n: 0 }, nach: { m: 0, n: 0 } };
for (const grp of Object.keys(groups).sort()) {
  console.log(`\n### ${grp}`);
  console.log('| Stand | Läufe | Minuten | Arbeit > 16,7 ms je min | Arbeit > 25 ms je min | Arbeit Max (Median / Max der Läufe) | Arbeit p99 | Arbeit Ø | Render Max | Bilder/s |');
  console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const stand of ['vor', 'nach']) {
    const r = groups[grp][stand];
    if (!r) continue;
    const min = sum(r, 'minutes');
    if (grp !== 'frueh7') { tot[stand].m += min; tot[stand].n += sum(r, 'work16'); }
    console.log(`| ${stand === 'vor' ? 'vorher' : 'nachher'} | ${r.length} | ${f1(min, 1)} | ${f1(sum(r, 'work16') / min)} | ${f1(sum(r, 'work25') / min)} | ${f1(median(r.map((x) => x.workMax)), 1)} / ${f1(Math.max(...r.map((x) => x.workMax)), 1)} | ${f1(mean(r.map((x) => x.workP99)), 1)} | ${f1(mean(r.map((x) => x.workMean)), 2)} | ${f1(Math.max(...r.map((x) => x.renderMax)), 1)} | ${f1(mean(r.map((x) => x.fps)), 1)} |`);
  }
}
console.log(`\nSpät (Seeds 7/3/11 zusammen): vorher ${f1(tot.vor.n / tot.vor.m)} je min, nachher ${f1(tot.nach.n / tot.nach.m)} je min (Ziel ≤ 1).`);
