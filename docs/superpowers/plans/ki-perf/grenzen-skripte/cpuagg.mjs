// Inklusivzeit je Funktion unterhalb einer Wurzel-Funktion (Name) aus einem .cpuprofile
import fs from 'node:fs';
const [file, root = 'aiCity', topN = 30] = process.argv.slice(2);
const p = JSON.parse(fs.readFileSync(file));
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map(); for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const dt = new Map(); // nodeId -> µs
for (let i = 0; i < p.samples.length; i++) dt.set(p.samples[i], (dt.get(p.samples[i]) ?? 0) + (p.timeDeltas[i + 1] ?? 0));
const incl = new Map(); let rootT = 0;
for (const [id, us] of dt) {
  const chain = []; let cur = id; while (cur !== undefined) { chain.push(byId.get(cur)); cur = parent.get(cur); }
  const names = chain.map((n) => `${n.callFrame.functionName || '(anon)'}@${n.callFrame.url.split('/').slice(-2).join('/')}:${n.callFrame.lineNumber + 1}`);
  const ri = names.findIndex((s) => s.startsWith(root + '@'));
  if (ri < 0) continue; rootT += us;
  for (const nm of new Set(names.slice(0, ri))) incl.set(nm, (incl.get(nm) ?? 0) + us);
}
console.log(`${root} gesamt ${(rootT / 1000).toFixed(0)} ms`);
for (const [k, v] of [...incl].sort((a, b) => b[1] - a[1]).slice(0, Number(topN))) console.log(((v / rootT) * 100).toFixed(1).padStart(5) + ' %  ' + k);
