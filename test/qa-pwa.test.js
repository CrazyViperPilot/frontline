// Offline (PWA, Befund QA): js/main.js wartet oben auf three.js (await import). Bis die Registrierung des Service Workers drankommt,
// ist das load-Ereignis meist vorbei; nur ein load-Haken registrierte ihn deshalb nie, und das Spiel startete offline nicht. Der Block
// aus main.js läuft hier mit Attrappen für window, document und navigator. Im Browser prüft das `node tools/smoke-pwa.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');

/** Den Registrierungsblock aus main.js mit Attrappen ausführen; liefert die Registrierungen und die load-Haken. */
function runBlock(readyState) {
  const start = src.indexOf("if ('serviceWorker' in navigator)");
  assert.ok(start >= 0, 'main.js registriert einen Service Worker');
  let depth = 0;
  let end = src.indexOf('{', start);
  for (; end < src.length; end++) {
    if (src[end] === '{') depth++;
    if (src[end] === '}' && --depth === 0) break;
  }
  const calls = [];
  const hooks = [];
  const navigator = { serviceWorker: { register: (url) => (calls.push(url), Promise.resolve()) } };
  const window = { addEventListener: (ev, fn) => hooks.push([ev, fn]) };
  const document = { readyState };
  new Function('navigator', 'window', 'document', src.slice(start, end + 1))(navigator, window, document);
  return { calls, hooks };
}

test('Service Worker: nach dem load-Ereignis sofort registriert, davor im load-Haken (Offline-Start)', () => {
  const late = runBlock('complete');
  assert.deepEqual(late.calls, ['./sw.js'], 'Seite schon geladen: sofort registrieren');
  const early = runBlock('loading');
  assert.deepEqual(early.calls, [], 'noch nicht geladen: erst im Haken');
  const load = early.hooks.find(([ev]) => ev === 'load');
  assert.ok(load, 'load-Haken gesetzt');
  load[1]();
  assert.deepEqual(early.calls, ['./sw.js']);
});
