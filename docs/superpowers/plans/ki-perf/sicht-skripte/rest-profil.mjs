// Hilfsskript: zerlegt den Rest-Anteil von game.update (ohne Stadt und Fog.update) im eigenen Prozess
// in die Aufrufe der Update-Schleife. Keine Änderung unter js/ (Lade-Haken nur in-memory).
// Aufruf: node docs/superpowers/plans/ki-perf/sicht-skripte/rest-profil.mjs --seed 3 --from 20 --to 30
import { performance } from 'node:perf_hooks';
import { registerHooks } from 'node:module';

const arg = (name, def) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
};
const seed = Number(arg('--seed', '3'));
const from = Number(arg('--from', '20'));
const to = Number(arg('--to', '30'));
const fromTick = Math.floor(from * 1200);
const toTick = Math.floor(to * 1200);
const skip = new Set(['updateCity', 'updatePropIntel', 'updateCrateIntel', 'updateScarIntel']);

registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!/\/js\/game\/game\.js(?:\?.*)?$/.test(url) || result.format !== 'module') return result;
    let src = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString('utf8');
    const start = src.indexOf('  update(dt) {');
    const end = src.indexOf('    if (this.replay) noteStep(this);', start);
    if (start < 0 || end < 0) throw new Error('rest-profil: update() nicht gefunden.');
    const before = src.slice(0, start);
    let body = src.slice(start, end);
    body = body.replace(/^    ([a-zA-Z_$][\w$]*(?:\(this(?:, dt)?\)|\(this\)|\(dt\))|separate\(this\)|this\.mode\.update\(this, dt\));(.*)$/gm, (m, call, comment) => {
      const name = call.startsWith('this.mode.') ? 'mode.update' : call.slice(0, call.indexOf('('));
      if (skip.has(name)) return m;
      return `    globalThis.__restMess && globalThis.__restMess('${name}', () => ${call});${comment}`;
    });
    const after = src.slice(end);
    src = before + body + after;
    return { ...result, source: src };
  },
});

globalThis.__restMess = (label, fn) => {
  if (!globalThis.__restCurrent) return fn();
  const t = performance.now();
  const r = fn();
  globalThis.__restCurrent.labels[label] = (globalThis.__restCurrent.labels[label] || 0) + (performance.now() - t);
  return r;
};

const { Game } = await import('../../../../../js/game/game.js');
const origUpdate = Game.prototype.update;
const ticks = new Map();
Game.prototype.update = function (dt) {
  const tick = this.steps + 1;
  if (tick <= fromTick || tick > toTick) return origUpdate.call(this, dt);
  const cur = { labels: {}, total: 0 };
  const t0 = performance.now();
  globalThis.__restCurrent = cur;
  try {
    return origUpdate.call(this, dt);
  } finally {
    cur.total = performance.now() - t0;
    globalThis.__restCurrent = null;
    ticks.set(tick, cur);
  }
};

const { browserReport } = await import('../../../../../tools/f6-takt.mjs');
browserReport(['--seeds', String(seed), '--from', String(from), '--to', String(to)]);

const sum = {};
for (const cur of ticks.values()) for (const [k, v] of Object.entries(cur.labels)) sum[k] = (sum[k] || 0) + v;
const n = ticks.size;
console.log(`Seed ${seed}, ${n} Ticks, Summe je Aufruf (ms) und Mittel je Tick (ms):`);
for (const [k, v] of Object.entries(sum).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(20)} sum=${v.toFixed(1)} mean=${(v / n).toFixed(4)}`);
console.log('Top 10 Rest-Ticks und groesste Aufrufe:');
const top = [...ticks.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 10);
for (const [tick, cur] of top) {
  const parts = Object.entries(cur.labels).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k}=${v.toFixed(2)}`).join(' ');
  console.log(`  tick ${tick} total=${cur.total.toFixed(2)} ${parts}`);
}
