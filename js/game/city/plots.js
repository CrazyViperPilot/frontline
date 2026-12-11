// Stadt (PRD §15), zusammengelegte Grundstücke (Wohnen und Gewerbe): benachbarte fertige Zellen gleicher Art und gleicher Stufe
// wachsen zu größeren Gebäuden zusammen (z. B. 2 × 2 Supermarkt/Bürokomplex/Park-Villa, 4 × 8 Einkaufszentrum, 2 × 1 Plattenbau-Riegel).
// Fällt ein solches Gebäude im Kampf, stürzen alle seine Zellen ein (economy.js clearRuins). Deterministisch, kein DOM.
import { CITY } from '../../data/city.js';
import { KIND_ID } from '../../data/citykinds.js';
import { plotSize, plotCells } from './cells.js';
import { syncEntity, dropEntity } from './state.js';

/** Stellt sicher, dass die Grundstücks-Felder auf Stadt c vorhanden sind (auch nach älteren Spielständen). */
function ensurePlots(c) {
  const n = c.cols * c.rows;
  c.plot ??= new Int32Array(n);
  c.plotW ??= new Uint8Array(n);
  c.plotH ??= new Uint8Array(n);
  c.plotStyle ??= new Uint8Array(n);
}

/** Deterministische Gleitkommazahl in [0, 1) aus Lage, Größe, Art, Team und Karten-Seed (ohne game.rng zu verschieben). */
function plotHash(seed, team, kindId, anchor, w, h, salt = 0) {
  let x = (anchor * 374761393 + team * 668265263 + kindId * 2147483647 + w * 1274126177 + h * 1597334677 + (seed | 0) * 2654435761 + salt * 2246822519) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}

/**
 * Prüft, ob das Rechteck (q0..q0+w-1, r0..r0+h-1) vollständig aus unbeschädigten, nicht geflohenen Zellen derselben Art und Stufe
 * besteht und kein bestehendes Grundstück teilweise schneidet (oder gleich groß/größer überschreibt).
 */
function canFormPlot(c, q0, r0, w, h, kid, lv) {
  if (q0 < 0 || r0 < 0 || q0 + w > c.cols || r0 + h > c.rows) return false;
  const area = w * h;
  const seenAnchors = new Set();
  for (let r = r0; r < r0 + h; r++) {
    for (let q = q0; q < q0 + w; q++) {
      const j = r * c.cols + q;
      if (c.kind[j] !== kid || c.level[j] !== lv || c.part?.[j] || c.flee?.[j] > 0) return false;
      const p = c.plot[j];
      if (p) {
        const a = p - 1;
        if (!seenAnchors.has(a)) {
          seenAnchors.add(a);
          const [ew, eh] = plotSize(c, a);
          if (ew * eh >= area) return false; // bestehendes gleich großes oder größeres Gebäude nie aufbrechen
          const eq = a % c.cols;
          const er = (a - eq) / c.cols;
          if (eq < q0 || er < r0 || eq + ew > q0 + w || er + eh > r0 + h) return false; // kein teilweises Überlappen
          const ent = c.ents.get(a);
          if (ent && ent.hp < ent.def.hp * CITY.plots.intactHp) return false; // beschädigte Gebäude nie heimlich heilen
        }
      } else {
        const ent = c.ents.get(j);
        if (ent && ent.hp < ent.def.hp * CITY.plots.intactHp) return false;
      }
    }
  }
  return true;
}

/** Liegt direkt außerhalb des Rechtecks (q0..q0+w-1, r0..r0+h-1) keine Nachbarzelle gleicher Art und Stufe (freistehender Block)? */
function isSoloRect(c, q0, r0, w, h, kid, lv) {
  const same = (q, r) => q >= 0 && r >= 0 && q < c.cols && r < c.rows && c.kind[r * c.cols + q] === kid && c.level[r * c.cols + q] === lv;
  for (let q = q0; q < q0 + w; q++) if (same(q, r0 - 1) || same(q, r0 + h)) return false;
  for (let r = r0; r < r0 + h; r++) if (same(q0 - 1, r) || same(q0 + w, r)) return false;
  return true;
}

/**
 * Zusammengelegtes Grundstück (q0, r0, w, h) anlegen: alle bisherigen Entities darin entfernen, Grundstücks-Arrays setzen,
 * gemeinsame Ziel-Entity am Anker (linke obere Ecke) anlegen.
 */
function formPlot(game, c, q0, r0, w, h, style = 0) {
  ensurePlots(c);
  const a = r0 * c.cols + q0;
  const oldAnchors = new Set();
  for (let r = r0; r < r0 + h; r++) {
    for (let q = q0; q < q0 + w; q++) {
      const j = r * c.cols + q;
      const prev = c.plot[j] ? c.plot[j] - 1 : j;
      oldAnchors.add(prev);
    }
  }
  for (const prev of oldAnchors) dropEntity(game, c, prev);
  for (let r = r0; r < r0 + h; r++) {
    for (let q = q0; q < q0 + w; q++) {
      const j = r * c.cols + q;
      c.plot[j] = a + 1;
      c.plotW[j] = j === a ? w : 0;
      c.plotH[j] = j === a ? h : 0;
      c.plotStyle[j] = j === a ? style : 0;
      c.timer[j] = 0;
    }
  }
  syncEntity(game, c, a);
  c.ver++;
}

/**
 * Zusammengelegtes Grundstück am Anker `anchor` wieder in Einzelzellen zerlegen (z. B. beim Abriss einer Randzelle):
 * alle Zellen behalten Stufe und anteilige Trefferpunkte.
 */
export function unmergePlot(game, c, anchor) {
  if (!c.plot || c.plot[anchor] !== anchor + 1) return;
  const all = plotCells(c, anchor);
  const old = c.ents.get(anchor);
  const frac = old && old.def.hp > 0 ? Math.max(CITY.plots.minHpFrac, Math.min(1, old.hp / old.def.hp)) : 1;
  dropEntity(game, c, anchor);
  for (const j of all) {
    c.plot[j] = 0;
    c.plotW[j] = 0;
    c.plotH[j] = 0;
    c.plotStyle[j] = 0;
  }
  for (const j of all) {
    if (!c.level[j]) continue;
    syncEntity(game, c, j);
    const e = c.ents.get(j);
    if (e && frac < 1) e.hp = Math.max(1, e.def.hp * frac);
  }
  c.ver++;
}

/**
 * Nach Wachstum oder Ausbau von Wohnen/Gewerbe: prüft alle fertigen Zellen und legt passende Rechtecke (größte Formen zuerst)
 * deterministisch mit leichter Zufallsstreuung zusammen.
 */
export function mergePlots(game, c) {
  const cfg = CITY.plots;
  if (!cfg) return;
  ensurePlots(c);
  const seed = game.map?.seed ?? game.seed ?? 0;
  for (const kind of ['com', 'res']) {
    const specs = cfg[kind];
    if (!specs?.length) continue;
    const kid = KIND_ID[kind];
    const cells = [];
    for (const i of c.list) if (c.kind[i] === kid && c.level[i] > 0 && !c.part?.[i]) cells.push(i);
    if (cells.length < 2) continue;
    for (const spec of specs) {
      const { w, h, chance, solo, styles = 2 } = spec;
      if (cells.length < w * h) continue;
      for (const i of cells) {
        const lv = c.level[i];
        if (!lv || c.kind[i] !== kid) continue;
        // Schneller Ausschluss: gehört schon zu einem gleich großen oder größeren Grundstück
        const p = c.plot[i];
        if (p) {
          const [ew, eh] = plotSize(c, p - 1);
          if (ew * eh >= w * h) continue;
        }
        const q0 = i % c.cols;
        const r0 = (i - q0) / c.cols;
        if (!canFormPlot(c, q0, r0, w, h, kid, lv)) continue;
        const prob = isSoloRect(c, q0, r0, w, h, kid, lv) ? (solo ?? chance) : chance;
        if (plotHash(seed, c.team, kid, i, w, h, 1) >= prob) continue;
        const style = Math.floor(plotHash(seed, c.team, kid, i, w, h, 2) * styles);
        formPlot(game, c, q0, r0, w, h, style);
      }
    }
  }
}
