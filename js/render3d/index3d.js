// Ecken indizieren 3D (Paket „Ecken indizieren 3D“): legt gleiche Ecken einer festen Geometrie zusammen und setzt einen Index.
// Gleich heißt bitgenau gleich in allen Attributen (Lage, Normale, Farbe, aUv, aInfo …): Flache Normalen und je Fläche eigene
// Werte lassen meist nur die Ecken innerhalb einer Fläche zusammenfallen (Viereck 6 → 4). Dreiecke, ihre Reihenfolge und das Bild
// bleiben gleich; Gruppen und drawRange zählen danach im Index (gleiche Zahlen, weil der Index die alte Eckenfolge nachbildet).
// Ecken in der Reihenfolge ihres ersten Auftretens: deterministisch. three wählt Uint16 oder Uint32 nach der Eckenzahl.
// Prüfen: Umgebungsvariable NO_INDEX3D=1 (nur Node) schaltet das Zusammenlegen ab (test/index3d.test.js vergleicht beide Läufe).
import * as THREE from '../vendor/three/three.module.min.js';

const OFF = typeof process !== 'undefined' && process.env?.NO_INDEX3D === '1';

/** Bitmuster eines Attributs als Uint32-Sicht (Float32 und andere 4-Byte-Arten), sonst null. */
function wordsOf(attr) {
  const a = attr.array;
  if (a.BYTES_PER_ELEMENT !== 4 || attr.isInterleavedBufferAttribute) return null;
  return new Uint32Array(a.buffer, a.byteOffset, a.length);
}

/**
 * Legt gleiche Ecken von geo zusammen (in place) und gibt geo zurück. Schon indizierte oder leere Geometrie bleibt, wie sie ist.
 * Alle Attribute müssen 4-Byte-Werte haben (Float32); sonst bleibt geo ebenfalls unverändert.
 */
export function indexGeometry(geo) {
  if (OFF || geo.index) return geo;
  const pos = geo.getAttribute('position');
  const n = pos ? pos.count : 0;
  if (!n) return geo;
  const names = Object.keys(geo.attributes).sort();
  const words = [];
  const sizes = [];
  for (const name of names) {
    const at = geo.getAttribute(name);
    const w = wordsOf(at);
    if (!w || at.count !== n) return geo;
    words.push(w);
    sizes.push(at.itemSize);
  }
  const stride = sizes.reduce((s, k) => s + k, 0);
  const row = new Uint32Array(n * stride); // alle Werte je Ecke hintereinander
  for (let i = 0; i < n; i++) {
    let o = i * stride;
    for (let a = 0; a < words.length; a++) {
      const k = sizes[a];
      const w = words[a];
      for (let j = 0; j < k; j++) row[o++] = w[i * k + j];
    }
  }
  const index = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  const keep = new Uint32Array(n); // neue Ecke → alte Ecke (erstes Auftreten)
  const buckets = new Map(); // Prüfsumme → [neue Ecken]
  let m = 0;
  for (let i = 0; i < n; i++) {
    const o = i * stride;
    let h = 2166136261;
    for (let j = 0; j < stride; j++) h = Math.imul(h ^ row[o + j], 16777619);
    h >>>= 0;
    let list = buckets.get(h);
    let hit = -1;
    if (list) {
      for (const v of list) {
        const p = keep[v] * stride;
        let same = true;
        for (let j = 0; j < stride; j++) {
          if (row[p + j] !== row[o + j]) {
            same = false;
            break;
          }
        }
        if (same) {
          hit = v;
          break;
        }
      }
    } else {
      list = [];
      buckets.set(h, list);
    }
    if (hit < 0) {
      hit = m++;
      keep[hit] = i;
      list.push(hit);
    }
    index[i] = hit;
  }
  if (m === n) return geo; // nichts zusammengefallen: ohne Index bleibt es kleiner
  for (let a = 0; a < names.length; a++) {
    const old = geo.getAttribute(names[a]);
    const k = sizes[a];
    const src = old.array;
    const dst = new src.constructor(m * k);
    for (let v = 0; v < m; v++) for (let j = 0; j < k; j++) dst[v * k + j] = src[keep[v] * k + j];
    geo.setAttribute(names[a], new THREE.BufferAttribute(dst, k, old.normalized));
  }
  const small = m <= 65535 && index instanceof Uint32Array ? Uint16Array.from(index) : index;
  geo.setIndex(new THREE.BufferAttribute(small, 1));
  return geo;
}

/** Index einer Geometrie als Liste (indiziert: der Index; sonst 0 … n − 1). */
export function indexOf(geo) {
  if (geo.index) return geo.index.array;
  const n = geo.getAttribute('position')?.count ?? 0;
  const out = new Uint32Array(n);
  for (let i = 0; i < n; i++) out[i] = i;
  return out;
}

/** Index aus mehreren Teilen hintereinander, jeder um die Ecken der vorigen versetzt (für aneinandergehängte Attribute). */
export function joinIndex(geos) {
  const parts = geos.map(indexOf);
  const total = parts.reduce((s, p) => s + p.length, 0);
  const verts = geos.reduce((s, g) => s + (g.getAttribute('position')?.count ?? 0), 0);
  const out = verts > 65535 ? new Uint32Array(total) : new Uint16Array(total);
  let o = 0;
  let base = 0;
  for (let g = 0; g < geos.length; g++) {
    const p = parts[g];
    for (let i = 0; i < p.length; i++) out[o++] = p[i] + base;
    base += geos[g].getAttribute('position')?.count ?? 0;
  }
  return new THREE.BufferAttribute(out, 1);
}
