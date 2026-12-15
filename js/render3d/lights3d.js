// Tag und Nacht der Ansicht 3D (Plan „3D mit three.js“, Paket „Tag und Nacht 3D“): Lichter, die über der Lichtstimmung leuchten.
// Die Stimmung (render/mood.js drawMood) dunkelt das ganze Bild ab, auch die Fenster. Der Durchlauf „Lichter“ (nach „Wetter“) zeichnet
// darum in ein eigenes three-Bild, das additiv („lighter“) in die 2D-Leinwand kommt:
//   1. Fenster und Lampen der Gebäude: dieselben InstancedMeshes noch einmal (Ebene GLOW, Baukasten mit setKitGlow), Tiefentest gegen den
//      Tiefenpuffer aus „Objekte“ (gleiche Geometrie, gleiche Tiefe), was davor steht, verdeckt sie;
//   2. Lichtflecken am Boden und Leuchtköpfe der Laternen: ein InstancedMesh flacher Scheiben (weicher Abfall im Shader), höchstens max
//      (BALANCE.lights3d), Tiefentest ohne Schreiben; das Gelände steht nicht im Tiefenpuffer, die Flecken liegen also über jedem Hang;
//   3. Maske aus dem Kriegsnebel: das Nebel-Netz (fog3d.js, gleiche Uniforms) multipliziert das Lichterbild mit 1 − Deckkraft des Nebels,
//      damit im Unerkundeten nichts leuchtet und im Erkundeten nur gedämpft.
// Echte Lichtquellen in allen Shadern (Boden, Einheiten, Bäume) wären teurer; die Flecken geben den Schein der Laternen auf allem darunter.
//
// Leuchtende Quellen (HDR-Bildkette, Paket „Grafik HDR – Leuchtende Quellen“): Bei renderer.hdr (Lights3D.hdr, je Bild gesetzt) schreiben
// leuchtende Fenster und Lampen der Gebäude (Faktor BALANCE.post3d.emit.windows, Stärke über windowGlow) und die Leuchtköpfe der
// Laternen und Lichterketten (emit.lamps) Werte über 1 ins Zwischenbild; die Tonkurve macht daraus helle Kerne, der Bloom den Schein.
// Die Lichtflecken am Boden (Schein, Mündungsfeuer und Explosionen als Licht) sind Beleuchtung, keine Quelle: sie bleiben bei 1.
// Ohne hdr ist jeder Faktor 1, das Bild bleibt pixelgleich. Die Kriegsnebel-Dämpfung multipliziert danach (Unerkundetes bleibt dunkel).
//
// Gefechtslicht (Paket „Gefechtslicht“): Auf Detailstufe mid/high werden die stärksten N Quellen aus Mündungsfeuer, Explosionen und
// ruhig flackernden Bränden (brennende Wracks, Häuser, Militär- und Stufe-3-Stadtgebäude, fireSources) über selectCombatLights
// ausgewählt und als gemeinsame Uniform-Liste (shade3d.js POINT_LIGHT_UNIFORMS) in den Objekt- und Boden-Shadern ausgewertet.
// Nur Quellen jenseits von N bleiben additive Bodenflecken; auf Detailstufe low bleibt alles unverändert (nur Bodenflecken).
import * as THREE from '../vendor/three/three.module.min.js';
import { BALANCE } from '../data/balance.js';
import { KINDS, FLAT_KINDS } from '../data/citykinds.js';
import { cellRect, bigCenter, bigSizeAt } from '../game/city/cells.js';
import { FOG_EXPLORED_ALPHA } from '../render/ground.js';
import { HEIGHT_SCALE } from './camera3d.js';
import { FLAK, SIZE } from '../render/fx.js';
import { damageStage, hpDamage } from './damage3d.js';

/** Ebene der three-Kamera mit allem, was im Lichter-Durchlauf noch einmal gezeichnet wird (Gebäude des Baukastens, town3d.js). */
export const GLOW = 3;

const CFG = BALANCE.lights3d;
const MAP_W = BALANCE.map.width;
const TILE = BALANCE.map.tile;
const FLAT = new Set(FLAT_KINDS);
const CAP = 256; // Platz im InstancedMesh (max bleibt darunter)
const FIRE_AT = 0.3; // Lebensanteil, unter dem Häuser und Gebäude brennen (wie render/layers/world.js)
const WRECK_FIRE = 20; // s: so lange brennt ein frisches Wrack (wie render/layers/world.js)
const FIRE_PAD = 250; // Rand um den Ausschnitt (Welt-px): Brände knapp außerhalb strahlen noch ins Bild
const SELECT_DIST2 = 450 * 450; // Abstandsmaß (Welt-px²) für die Gewichtung zur Bildmitte in selectCombatLights

const VS = `
attribute vec4 aLight; // Weltmitte x, y, Höhe, Radius (Welt-px)
attribute vec4 aCol;   // Farbe 0–1 · Stärke, Form (0 Fleck am Boden, 1 Leuchtkopf)
uniform float uS;
varying vec2 vUv;
varying vec2 vPos;
varying vec4 vCol;
void main() {
  vUv = position.xy;
  vCol = aCol;
  vec3 w = vec3(aLight.xy + position.xy * aLight.w, aLight.z);
  vPos = w.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
}`;

const FS = `
uniform sampler2D uFog;
uniform float uFogOn;
varying vec2 vUv;
varying vec2 vPos;
varying vec4 vCol;
void main() {
  float r2 = dot(vUv, vUv);
  if (r2 >= 1.0) discard;
  float f = vCol.a > 0.5 ? 1.0 - smoothstep(0.35, 1.0, sqrt(r2)) : (1.0 - r2) * (1.0 - r2) * (0.55 + 0.45 * (1.0 - sqrt(r2)));
  vec3 c = vCol.rgb * f;
  if (uFogOn > 0.5) {
    vec4 fg = texture2D(uFog, vPos / ${MAP_W.toFixed(1)});
    float vis = smoothstep(0.3, 0.7, fg.r);
    float unk = 1.0 - smoothstep(0.3, 0.7, fg.g);
    c *= 1.0 - (1.0 - vis) * (${(FOG_EXPLORED_ALPHA / 255).toFixed(4)} + ${(1 - FOG_EXPLORED_ALPHA / 255).toFixed(4)} * unk);
  }
  gl_FragColor = vec4(c, 0.0); // rein additiv direkt in den WebGL-Bildpuffer
}`;

/** Stärke des Lichter-Durchlaufs für eine Lichtstimmung (0 = aus). */
export const glowOf = (mood) => CFG.glow[mood] ?? 0;
/** Stärke des Mündungsfeuers als Licht für eine Lichtstimmung (BALANCE.lights3d.flash.mood). */
export const flashOf = (mood) => CFG.flash.mood[mood ?? 'none'] ?? CFG.flash.mood.none;

/**
 * Mündungsfeuer und Explosionen als Lichtquellen (Pakete „Mündungsfeuer als Licht“, „Explosionen als Licht“): je frischem Schuss (shell,
 * tracer, muzzle jünger als flash.time) ein Fleck am Schützen, je Explosion (ohne Baggerstaub, jünger als flash.boomTime) ein größerer am
 * Einschlag; Stärke fällt mit dem Alter und flackert (aus e.t und Lage, ohne Zufall). shown(x, y, team): Ort sichtbar (eigenes Team oder
 * in Sicht), damit der Schein keine verdeckten Gegner verrät. Höchstens flash.max, die nächsten an (cx, cy) zuerst.
 */
export function flashSources(effects, shown, cx, cy, F = CFG.flash) {
  const out = [];
  for (const e of effects ?? []) {
    if (e.type === 'explosion') {
      if (e.snd === 'dig' || e.t >= F.boomTime || !shown(e.x, e.y, e.team)) continue;
      const S = SIZE[e.snd] ?? 1;
      const age = 1 - e.t / F.boomTime;
      const flicker = 0.85 + 0.15 * Math.sin(e.t * 97 + e.x * 0.31 + e.y * 0.17);
      const rise = Math.min(1, e.t / 0.04 + 0.35); // erstes Aufblitzen in 0,03 s
      out.push({ combat: true, x: e.x, y: e.y, z: F.boomHeight, r: F.boom.r * S * (0.7 + 0.3 * Math.sqrt(1 - age)), k: F.boom.k * Math.min(F.boomKMax, S) * age * age * rise * flicker, color: F.boom.color });
      continue;
    }
    if (e.t >= F.time || !(e.type === 'shell' || e.type === 'tracer' || e.type === 'muzzle')) continue;
    if (!shown(e.x, e.y, e.team)) continue;
    const L = e.type === 'shell' ? F.cannon : e.type === 'muzzle' ? F.mortar : FLAK.test(e.snd ?? '') ? F.flak : F.gun;
    const age = 1 - e.t / F.time;
    const flicker = 0.8 + 0.2 * Math.sin(e.t * 157 + e.x * 0.37 + e.y * 0.23);
    out.push({ combat: true, x: e.x, y: e.y, z: F.pointHeight, r: L.r * (0.85 + 0.15 * age), k: L.k * age * age * flicker, color: L.color });
  }
  if (out.length > F.max) {
    out.sort((p, q) => (p.x - cx) ** 2 + (p.y - cy) ** 2 - ((q.x - cx) ** 2 + (q.y - cy) ** 2));
    out.length = F.max;
  }
  return out;
}

/** Ruhiges deterministisches Flackern eines Feuers (kein Zufall, nur aus Zeit und Seed). */
function fireFlicker(t, seed, fi) {
  const w = 0.5 + 0.35 * Math.sin(t * fi.speed + seed * 1.7) + 0.15 * Math.sin(t * fi.speed * 2.31 + seed * 3.13);
  return 1 - fi.flicker + fi.flicker * w;
}

/**
 * Feuer als ruhig flackernde Gefechtslicht-Quellen (Pakete „Gefechtslicht“, „Zerstörung – Trümmer und Brand“): brennende Wracks
 * (jünger als 20 s), brennende Häuser der Kartenstadt, Militärgebäude, Stufe-3-Stadtgebäude (damageStage === 3) und stark brennende
 * Fahrzeuge in Sicht. Reine Funktion (liest nur das Spiel).
 */
export function fireSources(game, team, seen, time = game?.time ?? 0, inRect = () => true, F = CFG.flash) {
  const fi = F.fire;
  if (!game || !fi) return [];
  const RF = BALANCE.fx3d.ruin?.fire;
  const out = [];
  const gTime = game.time ?? 0;
  for (const w of game.wrecks ?? []) {
    const age = gTime - w.t0;
    if (age < 0 || age >= WRECK_FIRE || w.small || !inRect(w.x, w.y, FIRE_PAD) || !seen(w.x, w.y)) continue;
    const big = w.kind === 'building';
    const fade = Math.min(1, (WRECK_FIRE - age) / 4);
    const fl = fireFlicker(time, (w.id | 0) * 29, fi);
    out.push({ x: w.x, y: w.y, z: big ? fi.z + 6 : fi.z, r: big ? fi.houseR : fi.r, k: (big ? fi.houseK : fi.k) * fade * fl, color: fi.color, fire: true });
  }
  for (const h of game.houses ?? []) {
    if (!h.alive || h.ruined) continue;
    const st3 = damageStage(hpDamage(h.hp, h.maxHp)) >= 3;
    if ((!st3 && h.hp >= h.maxHp * FIRE_AT) || !inRect(h.x, h.y, FIRE_PAD) || !(h.team === team || seen(h.x, h.y))) continue;
    const fl = fireFlicker(time, -(h.id | 0) * 7, fi);
    const baseR = st3 && RF ? Math.max(fi.houseR, RF.lightR) : fi.houseR;
    const baseK = st3 && RF ? Math.max(fi.houseK, RF.lightK) : fi.houseK;
    out.push({ x: h.x, y: h.y, z: fi.z + 8, r: baseR + 0.25 * Math.max(h.pw ?? 0, h.ph ?? 0), k: baseK * fl, color: fi.color, fire: true, stage3: st3 });
  }
  for (const b of game.buildings ?? []) {
    if (!b.alive || !b.built || b.def?.blocksAll || b.def?.gate) continue;
    const st3 = damageStage(hpDamage(b.hp, b.maxHp)) >= 3;
    if ((!st3 && b.hp >= b.maxHp * FIRE_AT) || !inRect(b.x, b.y, FIRE_PAD) || !(b.team === team || seen(b.x, b.y))) continue;
    const fl = fireFlicker(time, (b.id | 0) * 13, fi);
    const baseR = st3 && RF ? Math.max(fi.houseR, RF.lightR) : fi.houseR;
    const baseK = st3 && RF ? Math.max(fi.houseK, RF.lightK) : fi.houseK;
    out.push({ x: b.x, y: b.y, z: fi.z + 10, r: baseR, k: baseK * fl, color: fi.color, fire: true, stage3: st3 });
  }
  for (const c of game.city ?? []) {
    if (!c?.ents) continue;
    for (const [i, e] of c.ents) {
      if (!e || !e.alive || (c.level && !c.level[i])) continue;
      const kind = c.kind ? KINDS[c.kind[i] - 1] : null;
      if (kind && FLAT.has(kind)) continue;
      if (damageStage(hpDamage(e.hp, e.def?.hp ?? 0)) < 3) continue;
      let x = e.x;
      let y = e.y;
      const p = c.part?.[i];
      const n = p && kind ? bigSizeAt(c, i) : 1;
      if (x == null || y == null) {
        const col = i % c.cols;
        const ctr = p ? bigCenter(c, i, n) : cellRect(c, col, (i - col) / c.cols);
        x = ctr.x;
        y = ctr.y;
      }
      if (!inRect(x, y, FIRE_PAD) || !(c.team === team || seen(x, y))) continue;
      const sz = e.w ? e.w * TILE : n * (c.cell ?? 64);
      const fl = fireFlicker(time, ((e.id | 0) * 19) ^ i, fi);
      out.push({ x, y, z: fi.z + 10, r: (RF?.lightR ?? fi.houseR) + 0.25 * sz, k: (RF?.lightK ?? fi.houseK) * fl, color: fi.color, fire: true, stage3: true });
    }
  }
  for (const u of game.units ?? []) {
    if (!u.alive || u.house || u.def?.armor === 'inf' || u.hp >= u.maxHp * (FIRE_AT * 0.5) || !inRect(u.x, u.y, FIRE_PAD) || !(u.team === team || seen(u.x, u.y))) continue;
    const fl = fireFlicker(time, (u.id | 0) * 17, fi);
    out.push({ x: u.x, y: u.y, z: fi.z, r: fi.r * 0.85, k: fi.k * 0.85 * fl, color: fi.color, fire: true });
  }
  return out;
}

/**
 * Auswahl der stärksten max Gefechtslicht-Quellen (nahe der Bildmitte (cx, cy) bevorzugt) für die 3D-Punktlichter; alle übrigen
 * Quellen gehen als `spots` an die additiven Bodenflecken. Bei max ≤ 0: points leer, alle gültigen Quellen in spots (Stufe low).
 */
export function selectCombatLights(sources, cx, cy, max = CFG.flash.pointMax) {
  const valid = [];
  for (const p of sources ?? []) if (p && p.k > 0 && p.r > 0) valid.push(p);
  const lim = Math.max(0, max | 0);
  if (lim === 0 || valid.length === 0) return { points: [], spots: valid };
  const scored = valid.map((p) => {
    const d2 = (p.x - cx) ** 2 + (p.y - cy) ** 2;
    return { p, d2, s: (p.k * p.r) / (1 + d2 / SELECT_DIST2) };
  });
  scored.sort((a, b) => b.s - a.s || a.d2 - b.d2);
  const points = [];
  const spots = [];
  for (let i = 0; i < scored.length; i++) (i < lim ? points : spots).push(scored[i].p);
  return { points, spots };
}

/** Nachtanteil der Fenster (kit3d uNight) für eine Lichtstimmung. */
export const nightOf = (mood) => CFG.night[mood] ?? 0;
/** Sonnenhöhe (z-Anteil des Lichtvektors) für eine Lichtstimmung, null = wie ohne Stimmung. */
export const elevOf = (mood) => CFG.elev[mood] ?? null;

/**
 * Lichtquellen eines Bildes aus der Objektliste (f.items, isoItems): Laternen der Karte (t 16, street_lamp, nicht zerstört), Häuser
 * mit Fenstern (t 0: Stadthäuser kind 'town', Häuser und Bahnhof der Kartenstadt) und Megawerke (o.mega: Arbeitslichter). house(o) entscheidet, ob ein Haus als 3D-Körper steht.
 * Rückgabe [{ x, y, r, k, color, head? }], nach Abstand zur Mitte (cx, cy) gekürzt auf max.
 */
export function lightSources(items, cx, cy, house = () => true, max = CFG.max) {
  const out = [];
  for (const it of items ?? []) {
    const o = it.o;
    if (it.t === 16 && o.kind === 'street_lamp' && !o.rubble) {
      const a = o.a ?? 0;
      const L = CFG.lamp;
      out.push({ x: o.x + Math.cos(a) * 7.25, y: o.y + Math.sin(a) * 7.25, r: L.r, k: L.k, color: L.color, head: true });
    } else if (it.t === 0 && (o.kind === 'town' || o.mega || (!o.ck && (o.kind === 'house' || o.kind === 'station'))) && house(o)) {
      const H = CFG.house;
      out.push({ x: o.x, y: o.y, r: H.r + 0.5 * Math.max(o.w ?? 56, o.h ?? 56), k: o.mega ? H.k * 1.35 : H.k, color: H.color }); // reicht über die Grundfläche hinaus
    }
  }
  if (out.length > max) {
    out.sort((p, q) => (p.x - cx) ** 2 + (p.y - cy) ** 2 - ((q.x - cx) ** 2 + (q.y - cy) ** 2));
    out.length = max;
  }
  return out;
}

export class Lights3D {
  /** fog3d: Fog3D (Uniforms und Geometrie des Kriegsnebels werden für die Maske mitbenutzt). */
  constructor(fog3d) {
    const geo = new THREE.InstancedBufferGeometry();
    // Scheibe als Viereck −1 … 1 (Kreis im Shader), liegt waagrecht in Weltkoordinaten
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.aLight = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
    this.aLight.setUsage(THREE.DynamicDrawUsage);
    this.aCol.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aLight', this.aLight);
    geo.setAttribute('aCol', this.aCol);
    geo.instanceCount = 0;
    this.geometry = geo;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uS: { value: HEIGHT_SCALE },
        uFog: fog3d.uniforms?.uFog ?? { value: null },
        uFogOn: { value: 0 },
      },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide, // gespiegelte Wurzelgruppe (camera3d.js)
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    // Maske (Kachel-Referenz für Tests; die Nebeldämpfung erfolgt direkt im Lichter-Shader, ohne den Bildpuffer noch einmal abzudunkeln)
    this.maskMaterial = new THREE.ShaderMaterial({
      uniforms: fog3d.uniforms,
      vertexShader: fog3d.material.vertexShader,
      fragmentShader: fog3d.material.fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    if (fog3d.tiles) {
      this.mask = new THREE.Group();
      this.mask.name = 'lichter-maske';
      this.mask.matrixAutoUpdate = false;
      for (const tile of fog3d.tiles) {
        const m = new THREE.Mesh(tile.geo, this.maskMaterial);
        m.frustumCulled = true;
        m.matrixAutoUpdate = false;
        m.renderOrder = 2;
        this.mask.add(m);
      }
    } else {
      this.mask = new THREE.Mesh(fog3d.mesh.geometry, this.maskMaterial);
      this.mask.frustumCulled = false;
      this.mask.matrixAutoUpdate = false;
      this.mask.renderOrder = 2;
    }
    this.group = new THREE.Group();
    this.group.name = 'lichter';
    this.group.add(this.mesh);
    this.count = 0;
    this.hdr = false; // je Bild vom Renderer gesetzt (renderer.hdr): nur dann heben die Faktoren der leuchtenden Quellen über 1
  }

  /** Helligkeitsfaktor einer leuchtenden Quelle (BALANCE.post3d.emit.windows | lamps): bei hdr der Wert aus den Daten, sonst 1. */
  emit(kind) {
    return this.hdr ? BALANCE.post3d.emit[kind] ?? 1 : 1;
  }

  /** Stärke der leuchtenden Fenster und Lampen der Gebäude (setKitGlow) bei Lichter-Stärke k der Stimmung. */
  windowGlow(k) {
    return CFG.windows * k * this.emit('windows');
  }

  /**
   * Lichtquellen setzen (lightSources), Stärke k der Stimmung, ground(x, y) = Geländehöhe; fog: Nebeldämpfung an (false bei aufgedecktem Nebel).
   * Rückgabe: Zahl der Scheiben (Flecken und Leuchtköpfe).
   */
  update(list, k, ground, fog = true) {
    const L = this.aLight.array;
    const C = this.aCol.array;
    let n = 0;
    const lamps = this.emit('lamps'); // Leuchtköpfe über 1 (nur bei hdr)
    const put = (x, y, z, r, col, s, head) => {
      if (n >= CAP) return;
      if (head) s *= lamps;
      L.set([x, y, z, r], n * 4);
      C.set([(col[0] / 255) * s, (col[1] / 255) * s, (col[2] / 255) * s, head ? 1 : 0], n * 4);
      n++;
    };
    const spotK = CFG.flash.spotK ?? 1; // Gefechtslichter als Bodenfleck dämpfen (BALANCE.lights3d.flash.spotK)
    for (const p of list) {
      const h = ground(p.x, p.y);
      if (p.headOnly) {
        put(p.x, p.y, h + (p.z ?? CFG.lamp.z), p.r, p.color, p.k * (p.mul ?? k), true);
        continue;
      }
      put(p.x, p.y, h + 0.6, p.r, p.color, p.k * (p.mul ?? k) * (p.combat || p.fire ? spotK : 1), false); // mul: eigene Stärke der Stimmung (Mündungsfeuer)
      if (p.head) put(p.x, p.y, h + CFG.lamp.z, CFG.lamp.head, [255, 246, 214], Math.min(1, 1.2 * k), true);
    }
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.aLight.clearUpdateRanges();
    this.aLight.addUpdateRange(0, n * 4);
    this.aLight.needsUpdate = true;
    this.aCol.clearUpdateRanges();
    this.aCol.addUpdateRange(0, n * 4);
    this.aCol.needsUpdate = true;
    this.mask.visible = fog;
    this.material.uniforms.uFogOn.value = fog && this.material.uniforms.uFog.value ? 1 : 0;
    return (this.count = n);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.maskMaterial.dispose(); // Geometrie und Uniforms der Maske gehören dem Nebel
  }
}
