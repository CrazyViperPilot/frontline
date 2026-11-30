// Hilfen für Geometrie-Tests der Ansicht 3D (Paket „Ecken indizieren 3D“): Prüfungen je Dreieck laufen über die aufgelöste Geometrie.
import { trisOf } from '../js/render3d/solids3d.js';

const flats = new WeakMap();

/** Geometrie ohne Index (drei Ecken je Dreieck in Zeichenreihenfolge); indizierte einmal aufgelöst und gemerkt. */
export function flat(g) {
  if (!g?.index) return g;
  let f = flats.get(g);
  if (!f) {
    f = g.toNonIndexed();
    f.boundingBox = g.boundingBox;
    flats.set(g, f);
  }
  return f;
}

export { trisOf };
