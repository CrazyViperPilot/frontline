// Einheiten aus fertigen Low-Poly-Modellen (Paket „Modelle aus Dateien“): Datenmodule in ./mesh/ (erzeugt mit tools/glb2mesh.mjs aus
// .glb-Dateien unter freier Lizenz) werden hier zur gewohnten Körperliste { S, turret, foot }. Danach läuft alles wie bei den gebauten
// Modellen: Teamfarbe, Lackfoto, Wracks, Schatten (render3d/solids3d.js). Je Palettenfarbe der Datei ein Körper aus Dreiecken; die
// Dreiecke sind schon richtig herum (wound: true), weil die Mitte eines verwinkelten Körpers nicht sagt, wo außen ist.
// Welche Palettenfarbe Lack, Metall oder Teamfarbe wird, steht beim Modell unten (colors). Teamfarbe nur auf kleinen Flächen (Rezept).
import heavytankData from './mesh/heavytank.js';
import { mix } from '../color.js';

const TRACK = '#2a2c2e';

const decoded = new WeakMap(); // Datenmodul → entpackte Teile (einmal je Lauf)
function bytesOf(b64) {
  const s = atob(b64);
  const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8.buffer;
}
function partOf(p, q) {
  if (!p) return null;
  const pos = new Int16Array(bytesOf(p.pos));
  return { pos: Float32Array.from(pos, (v) => v / q), tri: new Uint16Array(bytesOf(p.tri)), col: new Uint8Array(bytesOf(p.col)) };
}
function unpack(data) {
  let d = decoded.get(data);
  if (!d) decoded.set(data, (d = { hull: partOf(data.hull, data.q), turret: partOf(data.turret, data.q) }));
  return d;
}

/** Teil (Wanne oder Turm) als Körperliste: je Palettenfarbe ein Körper, Ecken mal k. cols[i] = Farbe der Palettenfarbe i. */
function solidsOf(part, k, cols) {
  const groups = new Map();
  const { pos, tri, col } = part;
  for (let t = 0; t < col.length; t++) {
    const face = [0, 1, 2].map((j) => {
      const v = tri[t * 3 + j] * 3;
      return [pos[v] * k, pos[v + 1] * k, pos[v + 2] * k];
    });
    let g = groups.get(col[t]);
    if (!g) groups.set(col[t], (g = []));
    g.push(face);
  }
  const S = [];
  for (const [ci, faces] of groups) {
    const c = [0, 0, 0];
    for (const f of faces) for (const p of f) for (let a = 0; a < 3; a++) c[a] += p[a] / (faces.length * 3);
    S.push({ faces, col: cols[ci], c, wound: true });
  }
  return S;
}

/** Modell aus einem Datenmodul: k = Welt-Pixel je Modell-Einheit, cols = Farben je Palettenfarbe. */
export function meshModel(data, k, cols) {
  const d = unpack(data);
  const S = solidsOf(d.hull, k, cols);
  const [L, W] = data.size;
  const m = { S, foot: [(-L / 2) * k, (L / 2) * k, (-W / 2) * k, (W / 2) * k] };
  if (d.turret) m.turret = { x: data.pivot[0] * k, S: solidsOf(d.turret, k, cols) };
  return m;
}

/**
 * Kampfpanzer aus der Datei (heavytank: „Heavy Tank (extra low poly RTS)“, CC0). Palette: dunkel (Wanne, Turm), grau (Ketten, Laufwerk),
 * rot (große Streifen: gedämpfte Teamfarbe, sonst zu grell). Wanne 7,3 Einheiten × 4,9 ≈ 36 Welt-Pixel wie das gebaute Modell
 * (dazu SIZE 1,12 in unitpaint.js).
 */
export function tankMesh(P) {
  return meshModel(heavytankData, 4.9, [P.body, TRACK, mix(P.mark, P.dark, 0.55)]);
}
