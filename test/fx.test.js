// Effekte, Rauch, Feuer, Krater und Trümmer (fx.js, seit v5.34): jede Art zeichnet über die ganze Lebensdauer ohne Fehler und
// nur mit endlichen Zahlen, auch ohne Canvas (Node: weiche Flecken als einfache Kreise), Narben sind je id gleich.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawEffect } from '../js/render/fx.js';

/** Zeichenfläche, die jeden Aufruf annimmt und prüft, dass alle Zahlen endlich sind. */
function fakeCtx() {
  const calls = [];
  const ctx = new Proxy(
    {},
    {
      get(target, k) {
        if (k in target) return target[k];
        if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
        return (...args) => {
          for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${String(k)}(${args.join(', ')})`);
          calls.push(k);
        };
      },
      set(target, k, v) {
        if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)} = ${v}`);
        target[k] = v;
        return true;
      },
    },
  );
  return { ctx, calls };
}

const LIFE = { tracer: 0.12, shell: 0.3, explosion: 0.5, intercept: 0.4, muzzle: 0.1, death: 0.1 };

test('alle Effektarten zeichnen ihren Bodenteil über die ganze Lebensdauer (Feuerschein, Druckring; aufrecht: render3d/fx3d.js)', () => {
  const kinds = [
    ['tracer', 'base'], ['tracer', 'flak'], ['tracer', 'twin35'], ['shell', 'cannon'], ['shell', 'rpg'], ['shell', 'aim'],
    ['explosion', 'hit'], ['explosion', 'building'], ['explosion', null], ['intercept', null], ['muzzle', 'mortar'], ['muzzle', null], ['death', 'inf'],
  ];
  for (const [type, snd] of kinds) {
    for (const k of [0, 0.1, 0.35, 0.7, 1]) {
      const e = { type, snd, x: 100, y: 80, x2: type === 'muzzle' && snd === 'mortar' ? 100 : 240, y2: 30, team: 0, t: k * LIFE[type], life: LIFE[type] };
      const { ctx, calls } = fakeCtx();
      drawEffect(ctx, e, 1.2);
      drawEffect(ctx, e, 0.5, true);
      if (type !== 'death' && k < 1) assert.ok(calls.length > 0, `${type} ${snd} bei ${k} zeichnet nichts`);
    }
  }
});
