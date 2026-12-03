// Fremdes Low-Poly-Modell (glTF-Binärdatei .glb) einmalig in ein Datenmodul für die Einheiten-Modelle umwandeln (Paket „Modelle aus
// Dateien“, Rezept docs/rezept-einheiten.md, Abschnitt „Fertige Modelle (GLB)“). Kein Build-Schritt fürs Spiel: Das Ergebnis ist eingecheckt
// und wird wie die Körperlisten gelesen (js/render/units/meshunit.js). Nur bei neuem oder geändertem Modell ausführen.
//
//   node tools/glb2mesh.mjs <datei.glb> --name heavytank --title "Heavy Tank" --author "…" --url "https://…" --license CC0
//   → js/render/units/mesh/<name>.js
//
// Was geschieht:
// - Knoten mit Netz werden in Weltlage gebracht (Verschiebung, Drehung, Größe); Teile, deren Knoten oder Elternknoten „turret“ heißt,
//   werden der Turm, alles andere die Wanne. Drehpunkt des Turms: Knoten „TurretPivot“ (sonst Ursprung des Turmknotens).
// - Achsen: glTF (y oben) → Spiel (x vorn, y rechts, z oben). Vorn ist die Richtung zur Mündung (Knoten „Muzzle“), sonst die längere Seite.
// - Textur: Die Farbe jedes Dreiecks wird an seiner UV-Mitte aus der Bildtextur gelesen und auf die häufigsten Farben (Palette) gerundet.
//   Low-Poly-Modelle mit Palettentextur (je Fläche eine Farbe) verlieren dabei nichts. Welche Palettenfarbe Teamfarbe, Lack oder Metall
//   wird, entscheidet das Modell in js/render/units/meshunit.js, nicht dieses Werkzeug.
// - Dreiecke laufen gegen den Uhrzeigersinn um ihre Außennormale (aus den Eckennormalen der Datei), Ecken auf 1/1000 gerundet.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const name = opt('name');
const meta = { title: opt('title', ''), author: opt('author', ''), url: opt('url', ''), license: opt('license', '') };
const minShare = Number(opt('min-share', 0.01)); // Anteil der Texel, ab dem eine Farbe in die Palette kommt
const file = args[0];
if (!file || !name) {
  console.error('Aufruf: node tools/glb2mesh.mjs <datei.glb> --name <name> [--title … --author … --url … --license …]');
  process.exit(1);
}
const Q = 1000; // Ecken in 1/1000 Modell-Einheiten (Int16: ±32 Einheiten)

// ---------- GLB lesen ----------
const buf = readFileSync(file);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('keine GLB-Datei');
let off = 12;
let json = null;
let bin = null;
while (off < buf.length) {
  const len = buf.readUInt32LE(off);
  const type = buf.readUInt32LE(off + 4);
  const data = buf.subarray(off + 8, off + 8 + len);
  if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
  else if (type === 0x004e4942) bin = data;
  off += 8 + len;
}
const view = (i) => {
  const bv = json.bufferViews[i];
  return bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
};
const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function accessor(i) {
  const a = json.accessors[i];
  const [T, bytes] = COMP[a.componentType];
  const n = SIZE[a.type];
  const bv = json.bufferViews[a.bufferView];
  const v = view(a.bufferView);
  const stride = bv.byteStride || n * bytes;
  const out = [];
  const dv = new DataView(v.buffer, v.byteOffset + (a.byteOffset ?? 0));
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  for (let k = 0; k < a.count; k++) {
    const e = [];
    for (let c = 0; c < n; c++) e.push(dv[get](k * stride + c * bytes, true));
    if (a.normalized && T !== Float32Array) for (let c = 0; c < n; c++) e[c] /= T === Uint8Array ? 255 : T === Uint16Array ? 65535 : 1;
    out.push(n === 1 ? e[0] : e);
  }
  return out;
}

// ---------- PNG lesen (8 Bit, nicht verschachtelt: genügt für Palettentexturen) ----------
function decodePng(b) {
  let p = 8;
  let w = 0;
  let h = 0;
  let ct = 0;
  let plte = null;
  const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p);
    const type = b.toString('ascii', p + 4, p + 8);
    const d = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = d.readUInt32BE(0);
      h = d.readUInt32BE(4);
      if (d[8] !== 8 || d[12] !== 0) throw new Error('PNG: nur 8 Bit, nicht verschachtelt');
      ct = d[9];
    } else if (type === 'PLTE') plte = d;
    else if (type === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const bpp = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct];
  const raw = inflateSync(Buffer.concat(idat));
  const row = w * bpp;
  const px = Buffer.alloc(h * row);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const v = raw[y * (row + 1) + 1 + x];
      const a = x >= bpp ? px[y * row + x - bpp] : 0;
      const up = y > 0 ? px[(y - 1) * row + x] : 0;
      const ul = y > 0 && x >= bpp ? px[(y - 1) * row + x - bpp] : 0;
      let r = v;
      if (f === 1) r = v + a;
      else if (f === 2) r = v + up;
      else if (f === 3) r = v + ((a + up) >> 1);
      else if (f === 4) {
        const pp = a + up - ul;
        const pa = Math.abs(pp - a);
        const pb = Math.abs(pp - up);
        const pc = Math.abs(pp - ul);
        r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? up : ul);
      }
      px[y * row + x] = r & 255;
    }
  }
  const rgb = (x, y) => {
    const i = y * row + x * bpp;
    if (ct === 3) return [plte[px[i] * 3], plte[px[i] * 3 + 1], plte[px[i] * 3 + 2]];
    if (ct === 0 || ct === 4) return [px[i], px[i], px[i]];
    return [px[i], px[i + 1], px[i + 2]];
  };
  return { w, h, rgb };
}

// ---------- Knoten in Weltlage ----------
const mat = (n) => {
  if (n.matrix) return n.matrix.slice();
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
};
const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const apply = (m, p, w = 1) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * w);
const world = new Map(); // Knotenindex → { m, turret }
const walk = (i, parent, turret) => {
  const n = json.nodes[i];
  const m = mul(parent, mat(n));
  const t = turret || /turret/i.test(n.name ?? '');
  world.set(i, { m, turret: t, name: n.name ?? '' });
  for (const c of n.children ?? []) walk(c, m, t);
};
const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
for (const r of json.scenes?.[json.scene ?? 0]?.nodes ?? json.nodes.map((_, i) => i)) walk(r, I4, false);
const nodeByName = (re) => [...world.values()].find((w) => re.test(w.name));
const pivotNode = nodeByName(/^turretpivot$/i) ?? nodeByName(/turret/i);
const muzzleNode = nodeByName(/muzzle/i);

// ---------- Dreiecke sammeln ----------
const tex = json.images?.length ? decodePng(json.images[0].bufferView !== undefined ? Buffer.from(view(json.images[0].bufferView)) : readFileSync(resolve(dirname(file), json.images[0].uri))) : null;
const tris = []; // { part, p: [a,b,c], n, col }
for (const [, w] of world) {
  const node = json.nodes[[...world.entries()].find(([, v]) => v === w)[0]];
  if (node.mesh === undefined) continue;
  for (const prim of json.meshes[node.mesh].primitives) {
    if ((prim.mode ?? 4) !== 4) continue;
    const P = accessor(prim.attributes.POSITION).map((p) => apply(w.m, p));
    const N = prim.attributes.NORMAL !== undefined ? accessor(prim.attributes.NORMAL).map((n) => apply(w.m, n, 0)) : null;
    const UV = prim.attributes.TEXCOORD_0 !== undefined ? accessor(prim.attributes.TEXCOORD_0) : null;
    const idx = prim.indices !== undefined ? accessor(prim.indices) : P.map((_, i) => i);
    const base = json.materials?.[prim.material]?.pbrMetallicRoughness?.baseColorFactor;
    for (let k = 0; k + 2 < idx.length; k += 3) {
      const [a, b, c] = [idx[k], idx[k + 1], idx[k + 2]];
      let col = base ? base.slice(0, 3).map((v) => Math.round(Math.pow(v, 1 / 2.2) * 255)) : [128, 128, 128];
      if (tex && UV) {
        const u = (UV[a][0] + UV[b][0] + UV[c][0]) / 3;
        const v = (UV[a][1] + UV[b][1] + UV[c][1]) / 3;
        const fx = ((u % 1) + 1) % 1;
        const fy = ((v % 1) + 1) % 1;
        col = tex.rgb(Math.min(tex.w - 1, Math.floor(fx * tex.w)), Math.min(tex.h - 1, Math.floor(fy * tex.h)));
      }
      const n = N ? [0, 1, 2].map((r) => N[a][r] + N[b][r] + N[c][r]) : null;
      tris.push({ part: w.turret ? 'turret' : 'hull', p: [P[a], P[b], P[c]], n, col });
    }
  }
}

// ---------- Achsen: glTF → Spiel ----------
// glTF: y oben. Spiel: z oben. Vorn (x) = waagrechte Richtung zur Mündung, sonst die längere Achse der Wanne.
const hullPts = tris.filter((t) => t.part === 'hull').flatMap((t) => t.p);
const ext = (pts, k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))];
let fwd;
if (muzzleNode) {
  const m = apply(muzzleNode.m, [0, 0, 0]);
  const cx = (ext(hullPts, 0)[0] + ext(hullPts, 0)[1]) / 2;
  const cz = (ext(hullPts, 2)[0] + ext(hullPts, 2)[1]) / 2;
  fwd = Math.abs(m[0] - cx) > Math.abs(m[2] - cz) ? [Math.sign(m[0] - cx), 0, 0] : [0, 0, Math.sign(m[2] - cz)];
} else {
  const ex = ext(hullPts, 0);
  const ez = ext(hullPts, 2);
  fwd = ex[1] - ex[0] > ez[1] - ez[0] ? [1, 0, 0] : [0, 0, -1];
}
// Spiel: x = vorn, z = glTF-y, y = rechts, so dass (x, y, z) zum Spielraum passt (rechts = vorn × oben in glTF, rechtshändig)
const up = [0, 1, 0];
const right = [fwd[1] * up[2] - fwd[2] * up[1], fwd[2] * up[0] - fwd[0] * up[2], fwd[0] * up[1] - fwd[1] * up[0]];
const toGame = (p) => [p[0] * fwd[0] + p[1] * fwd[1] + p[2] * fwd[2], p[0] * right[0] + p[1] * right[1] + p[2] * right[2], p[1]];
for (const t of tris) {
  t.p = t.p.map(toGame);
  if (t.n) t.n = toGame(t.n);
}
const hp = tris.filter((t) => t.part === 'hull').flatMap((t) => t.p);
const [x0, x1] = ext(hp, 0);
const [y0, y1] = ext(hp, 1);
const z0 = Math.min(...tris.flatMap((t) => t.p.map((p) => p[2])));
const cx = (x0 + x1) / 2;
const cy = (y0 + y1) / 2;
const pivot = pivotNode ? toGame(apply(pivotNode.m, [0, 0, 0])) : [cx, cy, 0];
const shift = (p, part) => (part === 'turret' ? [p[0] - pivot[0], p[1] - pivot[1], p[2] - z0] : [p[0] - cx, p[1] - cy, p[2] - z0]);
for (const t of tris) t.p = t.p.map((p) => shift(p, t.part));

// ---------- Palette ----------
const count = new Map();
for (const t of tris) count.set(t.col.join(','), (count.get(t.col.join(',')) ?? 0) + 1);
if (tex) {
  count.clear();
  for (let y = 0; y < tex.h; y++) for (let x = 0; x < tex.w; x++) count.set(tex.rgb(x, y).join(','), (count.get(tex.rgb(x, y).join(',')) ?? 0) + 1);
}
const total = [...count.values()].reduce((a, b) => a + b, 0);
const palette = [...count.entries()].filter(([, n]) => n / total >= minShare).sort((a, b) => b[1] - a[1]).map(([k]) => k.split(',').map(Number));
const nearest = (c) => {
  let best = 0;
  let bd = Infinity;
  palette.forEach((p, i) => {
    const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
    if (d < bd) [bd, best] = [d, i];
  });
  return best;
};

// ---------- Ausgabe ----------
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const b64 = (ta) => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength).toString('base64');
const newell = (p) => {
  const n = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const a = p[i];
    const b = p[(i + 1) % 3];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return n;
};
function packPart(part) {
  const keys = new Map();
  const pos = [];
  const tri = [];
  const col = [];
  for (const t of tris.filter((tt) => tt.part === part)) {
    let p = t.p;
    if (t.n) {
      const f = newell(p);
      if (f[0] * t.n[0] + f[1] * t.n[1] + f[2] * t.n[2] < 0) p = [p[0], p[2], p[1]];
    }
    const ids = p.map((v) => {
      const q = v.map((x) => Math.round(x * Q));
      const k = q.join(',');
      if (!keys.has(k)) {
        keys.set(k, pos.length / 3);
        pos.push(...q);
      }
      return keys.get(k);
    });
    if (ids[0] === ids[1] || ids[1] === ids[2] || ids[0] === ids[2]) continue; // durch Rundung zerfallen
    tri.push(...ids);
    col.push(nearest(t.col));
  }
  if (!tri.length) return null;
  return { pos: b64(Int16Array.from(pos)), tri: b64(Uint16Array.from(tri)), col: b64(Uint8Array.from(col)), n: col.length };
}
const hull = packPart('hull');
const turret = packPart('turret');
const r3 = (v) => Math.round(v * 1000) / 1000;
const muzzle = muzzleNode ? shift(toGame(apply(muzzleNode.m, [0, 0, 0])), 'turret').map(r3) : null;
const data = {
  ...meta,
  file: file.split('/').pop(),
  q: Q,
  palette: palette.map(hex),
  size: [r3(x1 - x0), r3(y1 - y0)],
  pivot: turret ? [r3(pivot[0] - cx), r3(pivot[1] - cy)] : null,
  muzzle,
  hull,
  turret,
};
const out = join(ROOT, 'js', 'render', 'units', 'mesh', `${name}.js`);
mkdirSync(dirname(out), { recursive: true });
const head = `// Erzeugt mit tools/glb2mesh.mjs aus ${data.file} – nicht von Hand ändern. ${meta.title} von ${meta.author}, Lizenz ${meta.license}${meta.url ? `, ${meta.url}` : ''}.
// Achsen wie die Körperlisten (x vorn, y rechts, z oben), Modell-Einheiten der Datei; Größe und Farben setzt js/render/units/meshunit.js.
`;
writeFileSync(out, `${head}export default ${JSON.stringify(data, null, 1)};\n`);
const kb = (readFileSync(out).length / 1024).toFixed(1);
console.log(`${out} (${kb} KB): Wanne ${hull?.n ?? 0}, Turm ${turret?.n ?? 0} Dreiecke, Palette ${data.palette.join(' ')}, Größe ${data.size.join(' × ')}, Drehpunkt ${data.pivot}, Mündung ${muzzle}`);
