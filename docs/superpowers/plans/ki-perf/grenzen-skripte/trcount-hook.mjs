// Messhilfe Paket „Grenzen“: Lade-Haken, der in js/game/transport.js einen Zähler für jeden Neuaufbau (build) einsetzt (nur im Speicher,
// die Datei bleibt unverändert). Nutzung: node --import ./trcount-hook.mjs trcount.mjs …
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
export async function load(url, ctx, next) {
  const r = await next(url, ctx);
  if (url.endsWith('/js/game/transport.js')) {
    const src = String(r.source);
    const marker = 'function build(game, c, tr) {';
    if (!src.includes(marker)) throw new Error('trcount: build() nicht gefunden');
    return { ...r, source: src.replace(marker, marker + ' globalThis.__trBuild = (globalThis.__trBuild || 0) + 1;') };
  }
  return r;
}`));
