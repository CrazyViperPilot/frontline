// Messhilfe Paket „Grenzen“: statische Abhängigkeiten je Fachmethode aus think() (transitive Hülle über AI.prototype). Aufruf: node deps.mjs
import { AI } from '../../../../../js/ai/ai.js';
const P = AI.prototype;
const src = P.think.toString();
const order = [...src.matchAll(/this(?:\.([a-zA-Z]+)|\[this\.game\.mode\.aiArmy\])\((s)?\)/g)].map((m) => m[1] ?? 'army|conquestArmy');
const methodNames = Object.getOwnPropertyNames(P).filter((n) => typeof P[n] === 'function');
const STATE = ['budget','corridor','badSites','fobGoal','rallyAt','roles','routes','engTarget','supplyAt','memo','airMemo','hadZoneFob','saveForScout','saveForFob','saveForResearch','saveForJet','jetSaveSince','saveForGunship','gunSaveSince','scoutHome','scoutHurt','droneHurt','scoutPatrolIdx','scoutPatrolSince','dronePatrolIdx','dronePatrolSince','seenFobs','seadTargets','fallbackUntil','raid','flankSign','hpRetreat','transports','boardSince','cargoSince','lastWave','lastCqWave','zoneBan','cityMem','strat','profile','crewSent','reconIdx','droneHome','rng'];
// transitive Hülle der Methoden
function closure(name, seen = new Set()) {
  if (seen.has(name) || !P[name]) return seen; seen.add(name);
  const t = P[name].toString();
  for (const m of t.matchAll(/(?:this|ai)\.([a-zA-Z]+)\(/g)) if (methodNames.includes(m[1])) closure(m[1], seen);
  return seen;
}
const rows = [];
for (const n of order.flatMap((x) => x.split('|'))) {
  const all = closure(n); const txt = [...all].map((k) => P[k].toString()).join('\n');
  const sF = [...new Set([...txt.matchAll(/\bs\.([a-zA-Z]+)/g)].map((m) => m[1]))].sort();
  const rd = STATE.filter((k) => new RegExp(`(this|ai)\\.${k}\\b`).test(txt));
  const wr = STATE.filter((k) => new RegExp(`(this|ai)\\.${k}\\s*(=[^=]|\\?\\?=|\\+\\+|--|\\.set\\(|\\.delete\\(|\\.add\\(|\\.clear\\(|\\[)`).test(txt) || (k==='memo' && /this\.once\(/.test(txt)) || (k==='budget' && /this\.budget--/.test(txt)));
  const cm = [...new Set([...txt.matchAll(/cityMem\.([a-zA-Z]+)/g)].map((m) => m[1]))];
  const issue = (txt.match(/\.issue\(/g) ?? []).length;
  const rng = (txt.match(/this\.rng\.|ai\.rng\.|g\.rng|game\.rng/g) ?? []);
  const scans = (txt.match(/\.(units|buildings)\.(filter|some|find|reduce|forEach)|for \(const \w+ of (g|this\.game)\.(units|buildings)\)|\.query\(/g) ?? []).length;
  const prio = [...new Set([...txt.matchAll(/prio\('([a-z]+)'\)/g)].map((m) => m[1]))];
  rows.push({ n, helpers: all.size - 1, sF, rd, wr: [...new Set(wr)], cm, issue, rng: [...new Set(rng)], scans, prio });
}
for (const r of rows) console.log(`${r.n} | h${r.helpers} | s:${r.sF.join(',')} | R:${r.rd.join(',')} | W:${r.wr.join(',')} | cityMem:${r.cm.join(',')} | issue:${r.issue} | scans:${r.scans} | rng:${r.rng.join(',')} | prio:${r.prio.join(',')}`);
