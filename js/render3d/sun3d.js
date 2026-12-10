// Licht und Schatten der Ansicht 3D (Plan „3D mit three.js“, Paket „Licht und Schatten“): Sonne als DirectionalLight mit Schattenkarte.
// Richtung = Renderer.lightVec (wie Boden-Shader: feste Himmelsrichtung LIGHT_AZ in der Welt, bei Drehung 0 Licht von rechts oben im
// Bild; dreht nicht mit der Kamera, Paket „Sonne fest“), Deckkraft je Lichtstimmung (BALANCE.shadows3d.opacity); die Farbe der Stimmung legt drawMood danach über alles.
//
// Aufbau (Begründung in js/render3d/CLAUDE.md): Boden und Objekte sind getrennte gl.render-Aufrufe, die Einheiten stehen aber erst im
// Durchlauf „Objekte“ an ihrem Platz. Darum fängt ein Schattenfänger die Schatten im Objekt-Bild: dasselbe Höhennetz wie der Boden
// (geteilte Geometrie aus ground3d.js) mit THREE.ShadowMaterial, durchsichtig schwarz, wo Schatten liegt. Ablauf in objects3d:
//   1. Kamera nur Ebene CATCH: three rendert die Schattenkarte (Werfer auf Ebene CAST) und den Fänger mit Tiefe (Hügel verdecken
//      Täler richtig), 2. Tiefe löschen, 3. Kamera Ebene 0: Einheiten und Billboards wie bisher, Schattenkarte nicht neu.
// So liegen die Schatten wie die alten gemalten über Bodenmarken und Wegen, unter Einheiten und Billboards; FS_GROUND bleibt unverändert.
//
// Weiche Schatten (Paket „Weiche Schatten“, BALANCE.shadows3d.soft): THREE.ShaderChunk.shadowmap_pars_fragment wird einmal zentral vor
// dem ersten Kompilieren ersetzt, damit Schattenfänger (ShadowMaterial) und Gebäude-Baukasten (kit3d.js) exakt dasselbe Verfahren
// nutzen. In three r187 bindet PCFShadowMap eine Hardware-Vergleichstextur (sampler2DShadow), BasicShadowMap rohe Tiefe (sampler2D):
//   - Stufe mid  → PCFShadowMap: feste Vogel-Poisson-Filterung ohne Drehung je Bildpixel (flimmerfrei, billig).
//   - Stufe high → BasicShadowMap: PCSS (Blockersuche in der Tiefenkarte, Halbschattenbreite aus Abstand Empfänger–Blocker und
//     Sonnengröße, danach feste Vogel-Poisson-Filterung: am Fuß des Werfers scharf, mit Abstand weicher).
//
// Schattenkarte über dem Ausschnitt: die vier Bildecken auf der niedrigsten und höchsten Geländehöhe (8 Punkte) im Lichtraum, dazu
// margin. Die Ausdehnung hängt nur von Zoom, Drehung und Bildgröße ab (beim Verschieben gleich, auf snap gerundet), die Mitte rastet
// auf das Texel-Raster ein: beim Verschieben wandern die Schatten ganze Texel weit, kein Flimmern.
import * as THREE from '../vendor/three/three.module.min.js';
import { BALANCE } from '../data/balance.js';
import { RELIEF } from '../game/relief.js';
import { HEIGHT_SCALE } from './camera3d.js';

const CFG = BALANCE.shadows3d;
/** Ebenen der three-Kamera: CATCH = Schattenfänger, CAST = wirft Schatten (Einheiten-Meshes, später Bäume). */
export const CATCH = 1;
export const CAST = 2;
/** Kennzeichen im gepatchten three-Baustein shadowmap_pars_fragment (Prüfung in Tests). */
export const SOFT_SHADOW_MARKER = '// FRONTLINE_SOFT_SHADOWS';
/** Stufen in der Reihenfolge des Pausenmenüs. */
const TOP = 160; // Welt-px über dem höchsten Gelände, bis zu der Werfer (Hubschrauber, Jets im Tiefflug) noch in der Karte liegen
const GOLDEN_ANGLE = 2.399963229728653;

const f32 = (v) => (Number.isInteger(v) ? `${v}.0` : v.toFixed(6));

/** Feste Vogel-Poisson-Scheibe mit n Punkten im Einheitskreis (deterministisch, kein Rauschen je Bildpixel). */
export function vogelDisk(n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt((i + 0.5) / n);
    const a = i * GOLDEN_ANGLE;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** GLSL für Stufe mid (SHADOWMAP_TYPE_PCF, Hardware-sampler2DShadow): feste weiche Poisson-Filterung ohne Bildpixel-Rauschen. */
function buildMidShadowGlsl(soft) {
  const n = soft.filterSamples.mid;
  const taps = vogelDisk(n)
    .map(([x, y]) => `\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vec2( ${f32(x)}, ${f32(y)} ) * radius, shadowCoord.z ) )`)
    .join(' +\n');
  return `\t#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 radius = vec2( shadowRadius ) / shadowMapSize;
				shadow = (
${taps}
				) * ${f32(1 / n)};
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )`;
}

/** GLSL für Stufe high (SHADOWMAP_TYPE_BASIC, rohe Tiefenkarte sampler2D): PCSS mit Blockersuche und variablem Poisson-Filter. */
function buildHighPcssGlsl(soft) {
  const nb = soft.blockerSamples;
  const nf = soft.filterSamples.high;
  const blockerTaps = vogelDisk(nb)
    .map(([x, y]) => `\t\t\t\tdSample = texture2D( shadowMap, shadowCoord.xy + vec2( ${f32(x)}, ${f32(y)} ) * searchRadius ).r; FL_BLOCKER( dSample )`)
    .join('\n');
  const filterTaps = vogelDisk(nf)
    .map(([x, y]) => `\t\t\t\t\t\tFL_LIT( texture2D( shadowMap, shadowCoord.xy + vec2( ${f32(x)}, ${f32(y)} ) * filterRadius ).r )`)
    .join(' +\n');
  return `\t#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				#ifdef USE_REVERSED_DEPTH_BUFFER
					#define FL_BLOCKER(d) if ( (d) > zReceiver ) { blockerSum += (d); blockers += 1.0; }
					#define FL_LIT(d) step( (d), zReceiver )
				#else
					#define FL_BLOCKER(d) if ( (d) < zReceiver ) { blockerSum += (d); blockers += 1.0; }
					#define FL_LIT(d) step( zReceiver, (d) )
				#endif
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				float zReceiver = shadowCoord.z;
				vec2 searchRadius = vec2( ${f32(soft.maxPenumbra)} ) * texelSize;
				float blockerSum = 0.0;
				float blockers = 0.0;
				float dSample = texture2D( shadowMap, shadowCoord.xy ).r; FL_BLOCKER( dSample )
${blockerTaps}
				if ( blockers > 0.0 ) {
					float avgBlocker = blockerSum / blockers;
					#ifdef USE_REVERSED_DEPTH_BUFFER
						float dist = max( 0.0, avgBlocker - zReceiver );
					#else
						float dist = max( 0.0, zReceiver - avgBlocker );
					#endif
					float penumbra = clamp( dist * ${f32(soft.sunSize)} * shadowMapSize.x, ${f32(soft.minPenumbra)}, ${f32(soft.maxPenumbra)} );
					vec2 filterRadius = vec2( penumbra ) * texelSize;
					shadow = (
${filterTaps}
					) * ${f32(1 / nf)};
				}
				#undef FL_BLOCKER
				#undef FL_LIT
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif`;
}

/** Passt THREE.ShaderChunk.shadowmap_pars_fragment einmal zentral vor dem ersten Kompilieren an (Fänger und Baukasten teilen ihn). */
export function patchShadowChunk(soft = CFG.soft) {
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (src.includes(SOFT_SHADOW_MARKER)) return src;
  const pcfRe = /\t#if defined\( SHADOWMAP_TYPE_PCF \)\s*\n\s*float getShadow\([\s\S]*?\n\t#elif defined\( SHADOWMAP_TYPE_VSM \)/;
  const basicRe = /\t#else\s*\n\s*float getShadow\([\s\S]*?\n\t#endif/;
  if (!pcfRe.test(src) || !basicRe.test(src)) {
    throw new Error('sun3d: unexpected THREE.ShaderChunk.shadowmap_pars_fragment layout');
  }
  const patched = `${SOFT_SHADOW_MARKER}\n${src.replace(pcfRe, buildMidShadowGlsl(soft)).replace(basicRe, buildHighPcssGlsl(soft))}`;
  THREE.ShaderChunk.shadowmap_pars_fragment = patched;
  return patched;
}

patchShadowChunk();

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q0 = new THREE.Vector3();
const _q1 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Werfer unter o (nur sichtbare Teilbäume) in die Signatur a. */
function sigWalk(o, a) {
  if (!o.visible) return;
  if (o.isMesh && o.castShadow) {
    a.push(o.id, o.layers.mask, o.geometry.id, o.material.id, o.isInstancedMesh ? o.count : 1, o.instanceMatrix ? o.instanceMatrix.version : -1);
  }
  const ch = o.children;
  for (let i = 0; i < ch.length; i++) sigWalk(ch[i], a);
}

export class Sun3D {
  /** gl: THREE.WebGLRenderer; scene: Szene der Objekte; root: Wurzelgruppe (Weltkoordinaten); ground: Ground3D (Kacheln) oder BufferGeometry. */
  constructor(gl, scene, root, ground) {
    this.gl = gl;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.shadowMap.autoUpdate = false; // nur im ersten der beiden Renders (needsUpdate)
    const light = (this.light = new THREE.DirectionalLight(0xffffff, 1));
    light.layers.enable(CATCH);
    light.shadow.camera.layers.set(CAST); // nur Werfer in die Karte (three nimmt die Ebenen der Schattenkamera, wenn ≠ 0)
    light.shadow.bias = CFG.bias;
    scene.add(light, light.target);
    const mat = (this.catcherMat = new THREE.ShadowMaterial({ color: 0x000000, opacity: CFG.opacity.none }));
    // undurchsichtige Liste (vor allem anderen), aber gemischt: vormultipliziert schwarz mit Deckkraft über dem leeren Bild
    mat.transparent = false;
    mat.blending = THREE.CustomBlending;
    mat.blendSrc = THREE.OneFactor;
    mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha = THREE.OneFactor;
    mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    mat.side = THREE.DoubleSide; // Höhennetz unter gespiegelter Wurzel (wie ground3d.js)
    if (ground?.tiles) {
      this.catcher = new THREE.Group();
      this.catcher.name = 'schattenfaenger';
      this.catcher.layers.set(CATCH);
      this.catcher.matrixAutoUpdate = false;
      for (const tile of ground.tiles) {
        const m = new THREE.Mesh(tile.geo, mat);
        m.layers.set(CATCH);
        m.receiveShadow = true;
        m.frustumCulled = true;
        m.matrixAutoUpdate = false;
        this.catcher.add(m);
      }
    } else {
      this.catcher = new THREE.Mesh(ground, mat);
      this.catcher.name = 'schattenfaenger';
      this.catcher.layers.set(CATCH);
      this.catcher.receiveShadow = true;
      this.catcher.frustumCulled = false;
      this.catcher.matrixAutoUpdate = false;
    }
    root.add(this.catcher);
    this.level = 'off';
    this.cfg = null;
    this.span = null; // Höhenbereich des Geländes { lo, hi, relief, version }
    this.info = null; // letzte Anpassung (Messung, Prüfskript): { w, h, texel }
    this._sig = []; // Schatten-Signatur des letzten Bilds (changed)
    this._sigNext = [];
    this.setLevel('off');
  }

  /** Stufe 'off' | 'mid' | 'high' (BALANCE.shadows3d.levels); wirkt ohne Neustart (Karte neu anlegen, Fänger neu übersetzen). */
  setLevel(level) {
    const cfg = CFG.levels[level] ?? null;
    if (!(level in CFG.levels)) level = 'off';
    const was = this.cfg;
    this.level = level;
    this.cfg = cfg;
    const on = !!cfg;
    this.gl.shadowMap.enabled = on;
    this.light.castShadow = on;
    this.catcher.visible = on;
    if (on) {
      const sh = this.light.shadow;
      const type = level === 'high' ? THREE.BasicShadowMap : THREE.PCFShadowMap;
      let dropMap = false;
      if (this.gl.shadowMap.type !== type) {
        this.gl.shadowMap.type = type;
        dropMap = true;
      }
      if (was?.size !== cfg.size) {
        sh.mapSize.set(cfg.size, cfg.size);
        dropMap = true;
      }
      if (dropMap && sh.map) {
        sh.map.depthTexture?.dispose();
        sh.map.dispose();
        sh.map = null;
      }
      sh.radius = cfg.radius;
    }
    this.catcherMat.needsUpdate = true;
    if (this._sig) this._sig.length = 0; // nach jedem Stufenwechsel die Karte neu zeichnen (Aus verwirft sie, changed vergleicht nur Bilder mit Sonne)
  }

  get on() {
    return !!this.cfg;
  }

  /** Deckkraft aus der Lichtstimmung (mood: Schlüssel aus MOODS oder null). */
  setMood(mood) {
    this.catcherMat.opacity = CFG.opacity[mood ?? 'none'] ?? CFG.opacity.none;
  }

  /** Niedrigste und höchste sichtbare Geländehöhe (Seen als Wasserspiegel), je Geländestand einmal. */
  heightSpan(relief) {
    const s = this.span;
    if (s && s.relief === relief && s.version === relief?.version) return s;
    let lo = 0;
    let hi = 0;
    if (relief) {
      lo = Infinity;
      hi = -Infinity;
      for (const v of relief.fine) {
        const h = Math.max(v, RELIEF.water);
        if (h < lo) lo = h;
        if (h > hi) hi = h;
      }
    }
    return (this.span = { lo, hi, relief, version: relief?.version });
  }

  /**
   * Vor dem Render: Sonne in Weltrichtung light (Vektor zur Sonne, z oben, Renderer.lightVec) und Schattenkamera eng um den Ausschnitt
   * der three-Kamera cam3 legen (Texel-Raster eingerastet); relief für den Höhenbereich (oder null).
   */
  update(cam3, light, relief) {
    if (!this.cfg) return;
    const S = HEIGHT_SCALE;
    // Richtung zur Sonne im three-Raum (die Wurzel bildet linear ab: Parallelprojektion bleibt Parallelprojektion)
    const d = _p.set(light[0], light[2] * S, light[1]).normalize();
    const r = _a.crossVectors(UP, d).normalize();
    const u = _b.crossVectors(d, r);
    const { lo, hi } = this.heightSpan(relief);
    let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity, d0 = Infinity, d1 = -Infinity;
    const q0 = _q0;
    const q1 = _q1;
    for (const nx of [-1, 1]) {
      for (const ny of [-1, 1]) {
        q0.set(nx, ny, -1).unproject(cam3);
        q1.set(nx, ny, 1).unproject(cam3);
        for (const h of [lo, hi + TOP]) {
          const t = (h * S - q0.y) / (q1.y - q0.y);
          const x = q0.x + (q1.x - q0.x) * t;
          const y = h * S;
          const z = q0.z + (q1.z - q0.z) * t;
          const pr = x * r.x + y * r.y + z * r.z;
          const pu = x * u.x + y * u.y + z * u.z;
          const pd = x * d.x + y * d.y + z * d.z;
          if (pr < r0) r0 = pr;
          if (pr > r1) r1 = pr;
          if (pu < u0) u0 = pu;
          if (pu > u1) u1 = pu;
          if (pd < d0) d0 = pd;
          if (pd > d1) d1 = pd;
        }
      }
    }
    const m = CFG.margin;
    const snap = CFG.snap;
    // halbe Ausdehnung: nur von Zoom, Drehung und Bildgröße abhängig, gerundet (kleine Rechenfehler ändern sie nicht)
    const hw = Math.ceil(((r1 - r0) / 2 + m) / snap - 1e-3) * snap;
    const hh = Math.ceil(((u1 - u0) / 2 + m) / snap - 1e-3) * snap;
    const size = this.cfg.size;
    const tr = (2 * hw) / size;
    const tu = (2 * hh) / size;
    const cr = Math.round((r0 + r1) / 2 / tr) * tr; // Mitte auf das Texel-Raster
    const cu = Math.round((u0 + u1) / 2 / tu) * tu;
    const cd = (d0 + d1) / 2;
    const hd = (d1 - d0) / 2 + m;
    const L = this.light;
    L.target.position.set(r.x * cr + u.x * cu + d.x * cd, r.y * cr + u.y * cu + d.y * cd, r.z * cr + u.z * cu + d.z * cd);
    L.position.copy(L.target.position).addScaledVector(d, hd + 10);
    L.updateMatrixWorld();
    L.target.updateMatrixWorld();
    const c = L.shadow.camera;
    c.left = -hw;
    c.right = hw;
    c.top = hh;
    c.bottom = -hh;
    c.near = 1;
    c.far = 2 * hd + 20;
    c.updateProjectionMatrix();
    this.info = { w: 2 * hw, h: 2 * hh, texel: Math.max(tr, tu), cr, cu };
  }

  /**
   * Schatten-Signatur (Paket „Schattenwerfer und Fernform 3D“) nach update: Stufe, Schattenkamera (Lage, Ziel, Ausdehnung), Lichtrichtung
   * light und je sichtbarem Werfer der Szene scene (Mesh mit castShadow, Teilbaum sichtbar) Kennung, Ebenen, Geometrie, Material,
   * Instanzzahl und Version der instanceMatrix. true, wenn sie sich seit dem letzten Aufruf geändert hat (Schattenkarte neu zeichnen).
   * Dynamische Werfer (Einheiten, Wracks, Tiere, Kisten, wehende Fahnen) laden ihre Matrizen je Bild hoch und ändern sie so jedes Mal.
   */
  changed(scene, light) {
    const a = this._sigNext;
    a.length = 0;
    const L = this.light;
    const c = L.shadow.camera;
    const p = L.position;
    const t = L.target.position;
    a.push(this.cfg?.size ?? 0, this.cfg?.radius ?? 0, this.gl.shadowMap.type, p.x, p.y, p.z, t.x, t.y, t.z, c.left, c.right, c.top, c.bottom, c.near, c.far, light[0], light[1], light[2]);
    sigWalk(scene, a);
    const b = this._sig;
    let diff = a.length !== b.length;
    for (let i = 0; !diff && i < a.length; i++) diff = a[i] !== b[i];
    this._sig = a;
    this._sigNext = b;
    return diff;
  }

  dispose() {
    this.catcherMat.dispose();
    this.light.shadow.map?.depthTexture?.dispose();
    this.light.shadow.map?.dispose();
    this.light.dispose();
  }
}
