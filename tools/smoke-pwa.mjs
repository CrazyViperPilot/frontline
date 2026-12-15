// Browser-Prüfung Offline (PWA, Paket QA): öffnet das Spiel, wartet, bis der Service Worker (sw.js) aktiv ist und jede Datei aus
// ASSETS im Cache liegt, schaltet das Netz ab, lädt neu und startet eine Partie. Fehler (Exit-Code 1): kein Service Worker, Cache
// unvollständig, eine Anfrage offline gescheitert, Browserfehler oder keine laufende Partie. Foto in .smoke/pwa/offline.png.
//
// Aufruf (im Repo-Wurzelordner):  node tools/smoke-pwa.mjs [--device desktop|tablet|phone]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openGame } from './smoke.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const i = process.argv.indexOf('--device');
const device = i > 0 ? process.argv[i + 1] : 'desktop';
const assets = readFileSync(`${ROOT}sw.js`, 'utf8').match(/const ASSETS = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).length;

const g = await openGame({ seed: 3, start: false, device, out: '.smoke/pwa' });
const problems = [];
const failed = [];
g.page.on('requestfailed', (r) => failed.push(r.url()));
// Service Worker aktiv und Cache voll (install lädt alle ASSETS; im Container einige Sekunden)
const cache = await g.run(async (want) => {
  const t0 = performance.now();
  while (performance.now() - t0 < 60000) {
    const reg = (await navigator.serviceWorker.getRegistrations())[0];
    const keys = await caches.keys();
    const n = keys.length ? (await (await caches.open(keys.at(-1))).keys()).length : 0;
    if (reg?.active && n >= want) return { active: true, name: keys.at(-1), n };
    await new Promise((r) => setTimeout(r, 250));
  }
  const keys = await caches.keys();
  return { active: !!(await navigator.serviceWorker.getRegistrations())[0]?.active, name: keys.at(-1) ?? null, n: keys.length ? (await (await caches.open(keys.at(-1))).keys()).length : 0 };
}, assets);
if (!cache.active) problems.push('Service Worker nicht aktiv');
if (cache.n < assets) problems.push(`Cache unvollständig: ${cache.n} von ${assets}`);

await g.page.context().setOffline(true);
failed.length = 0;
try {
  await g.page.reload({ waitUntil: 'load', timeout: 30000 });
  await g.press('button.primary');
  await g.page.waitForFunction(() => window.__frontline?.session()?.game?.time > 2, null, { timeout: 60000 });
} catch (e) {
  problems.push(`offline keine Partie: ${e.message.split('\n')[0]}`);
}
await g.shot('offline');
const local = failed.filter((u) => /^https?:\/\/127\.0\.0\.1/.test(u) && !/\/api\//.test(u)); // Konto-API (api/*.php) ist nur online
if (local.length) problems.push(`offline gescheitert: ${local.slice(0, 5).join(', ')}${local.length > 5 ? ' …' : ''}`);
problems.push(...g.errors);
console.log(`PWA ${device}: Service Worker ${cache.active ? 'aktiv' : 'fehlt'}, Cache ${cache.name} ${cache.n}/${assets} Dateien, offline ${problems.length ? 'FEHLER' : 'Partie läuft'}`);
for (const p of problems) console.log(`  ${p}`);
await g.close();
process.exit(problems.length ? 1 : 0);
