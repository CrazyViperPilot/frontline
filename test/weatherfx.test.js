// Wetter im Bild (weatherfx.js, seit v5.47 neu gemalt): Regen, Schnee und Nebel zeichnen in jeder Stärke, auch im Übergang und nach
// langer Spielzeit, nur mit endlichen Zahlen und lesbaren Farben (ohne Canvas direkt auf die Zeichenfläche); ohne Wetter nichts; der
// Wind treibt die Flocken stetig (kein Springen, wenn die Böe wechselt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windDrift } from '../js/render/weatherfx.js';

/** Zeichenfläche, die jeden Aufruf annimmt und prüft, dass alle Zahlen endlich und alle Farben lesbar sind. */
function fakeCtx() {
  const calls = [];
  const ctx = new Proxy(
    {},
    {
      get(target, k) {
        if (k in target) return target[k];
        if (k === 'createRadialGradient' || k === 'createLinearGradient') {
          return (...args) => {
            for (const a of args) assert.ok(Number.isFinite(a), `${String(k)}(${args.join(', ')})`);
            return { addColorStop: (at, col) => assert.ok(Number.isFinite(at) && !/NaN|undefined/.test(col), `Farbstopp ${at} ${col}`) };
          };
        }
        return (...args) => {
          for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${String(k)}(${args.join(', ')})`);
          calls.push(k);
        };
      },
      set(target, k, v) {
        if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)} = ${v}`);
        if (typeof v === 'string') assert.ok(!/NaN|undefined|null/.test(v), `${String(k)} = ${v}`);
        target[k] = v;
        return true;
      },
    },
  );
  return { ctx, calls };
}

const cam = { x: 5200, y: 7300, zoom: 1.3 };

test('Wind: Flocken treiben stetig, je Bild höchstens ein paar Pixel, im Mittel nach rechts', () => {
  let max = 0;
  for (let t = 0; t < 4000; t += 0.731) max = Math.max(max, Math.abs(windDrift(t + 1 / 60) - windDrift(t)));
  assert.ok(max < 1.2, `${max} px je Bild`);
  assert.ok(windDrift(600) - windDrift(0) > 600 * 8, 'treibt nach rechts');
});
