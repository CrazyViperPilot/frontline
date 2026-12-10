// Weltfeste Bodenmarken. Die GPU stempelt in RGBA8: R Spur, G Brand, B Asche, A Frische.
// Der Renderer liest Einheiten, Effekte und Krater. Seine Textur und Positionsproben gehören nicht zum Spielstand.
import * as THREE from '../vendor/three/three.module.min.js';
import { BALANCE } from '../data/balance.js';
import { SIZE } from '../render/fx.js';

const CFG = BALANCE.tracks3d;
// Fahrwerke der Modelle in render/units/{armor,heavy,wheeled}.js.
const TRACKED = new Set(['tank', 'ifv', 'flak', 'sam', 'gepard', 'pzh', 'mlrs', 'recovery', 'bridgelayer', 'engineer', 'excavator']);

export function trackMapSize(width, height, limit = CFG.maxSize) {
  limit = Math.min(limit, CFG.maxSize);
  const scale = Math.min(1 / CFG.texel, limit / Math.max(width, height));
  return { width: Math.min(limit, Math.ceil(width * scale)), height: Math.min(limit, Math.ceil(height * scale)) };
}

const groundVehicle = (u) => u.alive && !u.def.air && (u.def.armor === 'light' || u.def.armor === 'heavy');

/** Zwei parallele Streifen je gefahrener Strecke, mit der Bewegungsrichtung statt der Stellung des Turms. */
export function movementStamps(units, previous) {
  const stamps = [];
  for (const u of units) {
    if (!groundVehicle(u)) continue;
    const p = previous.get(u.id);
    if (!p) continue;
    const dx = u.x - p.x;
    const dy = u.y - p.y;
    const length = Math.hypot(dx, dy);
    if (length < CFG.minMove || length > CFG.maxMove) continue;
    const nx = -dy / length;
    const ny = dx / length;
    const tracked = TRACKED.has(u.def.model ?? u.type);
    const offset = u.def.radius * (tracked ? CFG.trackOffset : CFG.wheelOffset);
    const width = tracked ? CFG.trackWidth : CFG.wheelWidth;
    const angle = Math.atan2(dy, dx);
    for (const side of [-1, 1]) {
      stamps.push({
        x: (u.x + p.x) / 2 + side * offset * nx,
        y: (u.y + p.y) / 2 + side * offset * ny,
        length: length / 2 + CFG.texel, width, angle, kind: tracked ? 0 : 1,
      });
    }
  }
  return stamps;
}

const STAMP_VS = `
attribute vec4 aPlace;
attribute vec3 aShape;
uniform vec2 uTrackScale;
varying vec2 vLocal;
varying float vKind;
void main() {
  vec2 p = position.xy * aPlace.zw;
  vec2 at = aPlace.xy + mat2(aShape.x, aShape.y, -aShape.y, aShape.x) * p;
  vLocal = position.xy;
  vKind = aShape.z;
  gl_Position = vec4(at * uTrackScale * 2.0 - 1.0, 0.0, 1.0);
}`;

const STAMP_FS = `
varying vec2 vLocal;
varying float vKind;
void main() {
  if (vKind < 1.5) {
    float edge = (1.0 - smoothstep(0.20, 1.0, abs(vLocal.y))) * (1.0 - smoothstep(0.60, 1.0, abs(vLocal.x)));
    float mark = edge * (vKind < 0.5 ? 1.0 : 0.72);
    gl_FragColor = vec4(mark, 0.0, 0.0, mark);
  } else {
    float r = length(vLocal);
    float ring = smoothstep(0.18, 0.46, r) * (1.0 - smoothstep(0.53, 0.84, r));
    float core = 1.0 - smoothstep(0.15, 0.66, r);
    float soot = 1.0 - smoothstep(0.32, 1.0, r);
    gl_FragColor = vec4(0.0, max(ring, core * 0.70), soot, max(ring, core));
  }
}`;

const FADE_VS = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FADE_FS = 'uniform vec4 uLoss; void main() { gl_FragColor = uLoss; }';
const material = (vertexShader, fragmentShader, uniforms, equation) => new THREE.ShaderMaterial({
  vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: equation,
});

export class Tracks3D {
  constructor() {
    this.uniforms = { uTracks: { value: null }, uTrackScale: { value: new THREE.Vector2() }, uTracksOn: { value: 0 } };
    this.previous = new Map();
    this.effects = new WeakSet();
    this.camera = new THREE.Camera();
    this.scene = new THREE.Scene();
    this.stampMat = material(STAMP_VS, STAMP_FS, this.uniforms, THREE.MaxEquation);
    this.loss = new THREE.Vector4();
    this.fadeMat = material(FADE_VS, FADE_FS, { uLoss: { value: this.loss } }, THREE.ReverseSubtractEquation);
    this.fadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fadeMat);
    this.fadeQuad.frustumCulled = false;
    this.quad = new THREE.Mesh(new THREE.InstancedBufferGeometry().copy(this.fadeQuad.geometry), this.stampMat);
    this.quad.frustumCulled = false;
    this.quad.renderOrder = 1; // neue Marken erst nach dem Verblassen stempeln
    this.scene.add(this.fadeQuad, this.quad);
    this.clearColor = new THREE.Color();
    this.target = null;
    this.game = null;
  }

  update(gl, game, shown, seen) {
    if (this.game !== game || game.time < this.time) {
      this.reset();
      this.game = game;
      this.time = game.time;
      this.scarSeq = game.scarSeq;
      this.effects = new WeakSet(game.effects ?? []);
    } else if (game.time === this.time) return;
    this.time = game.time;

    const units = (game.units ?? []).filter((u) => groundVehicle(u) && shown(u));
    const stamps = movementStamps(units, this.previous).filter((s) => seen(s.x, s.y));
    const previous = new Map();
    for (const u of units) {
      const p = this.previous.get(u.id);
      previous.set(u.id, p && Math.hypot(u.x - p.x, u.y - p.y) < CFG.minMove ? p : { x: u.x, y: u.y });
    }
    this.previous = previous;

    const burns = [];
    if (this.scarSeq !== game.scarSeq) {
      for (const c of game.craters ?? []) {
        if (c.id > (this.scarSeq ?? 0) && seen(c.x, c.y)) burns.push({ x: c.x, y: c.y, radius: c.r * CFG.craterScale });
      }
      this.scarSeq = game.scarSeq;
    }
    for (const e of game.effects ?? []) {
      if (e.type !== 'explosion' || e.snd === 'dig' || this.effects.has(e)) continue;
      this.effects.add(e);
      if (seen(e.x, e.y)) burns.push({ x: e.x, y: e.y, radius: CFG.impactRadius * (SIZE[e.snd] ?? 1) });
    }
    for (const { x, y, radius } of burns) stamps.push({ x, y, length: radius, width: radius, angle: 0, kind: 2 });

    if (stamps.length || (this.target && game.time >= this.fadeAt)) this.draw(gl, game, stamps);
  }

  draw(gl, game, stamps) {
    const savedTarget = gl.getRenderTarget();
    const autoClear = gl.autoClear;
    const clearAlpha = gl.getClearAlpha();
    gl.getClearColor(this.clearColor);
    try {
      if (!this.target) {
        const { width, height } = game.map;
        const size = trackMapSize(width, height, gl.capabilities.maxTextureSize);
        this.target = new THREE.WebGLRenderTarget(size.width, size.height, {
          format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false,
        });
        this.uniforms.uTracks.value = this.target.texture;
        this.uniforms.uTrackScale.value.set(1 / width, 1 / height);
        this.uniforms.uTracksOn.value = 1;
        gl.setRenderTarget(this.target);
        gl.setClearColor(0, 0);
        gl.clear(true, false, false);
        this.fadeAt = game.time + CFG.fadeEvery;
      } else gl.setRenderTarget(this.target);

      gl.autoClear = false;
      const intervals = Math.floor((game.time - this.fadeAt) / CFG.fadeEvery) + 1;
      this.fadeQuad.visible = intervals > 0;
      if (intervals > 0) {
        // Subtraktion um ganze 8-Bit-Stufen: auch die schwächsten Marken erreichen Null.
        this.loss.fromArray(CFG.fadeSteps).multiplyScalar(intervals / 255);
        this.fadeAt += intervals * CFG.fadeEvery;
      }
      this.quad.visible = stamps.length > 0;
      if (stamps.length) this.fill(stamps);
      gl.render(this.scene, this.camera);
    } finally {
      gl.setRenderTarget(savedTarget);
      gl.setClearColor(this.clearColor, clearAlpha);
      gl.autoClear = autoClear;
    }
  }

  fill(stamps) {
    const geo = this.quad.geometry;
    if (!this.place || this.place.count < stamps.length) {
      const n = Math.max(32, stamps.length, (this.place?.count ?? 0) * 2);
      // Bei Kapazitätswechsel beide alten GPU-Puffer zusammen freigeben.
      geo.dispose();
      this.place = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
      this.shape = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aPlace', this.place);
      geo.setAttribute('aShape', this.shape);
    }
    for (let i = 0; i < stamps.length; i++) {
      const { x, y, length, width, angle, kind } = stamps[i];
      this.place.setXYZW(i, x, y, length, width);
      this.shape.setXYZ(i, Math.cos(angle), Math.sin(angle), kind);
    }
    for (const attr of [this.place, this.shape]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, stamps.length * attr.itemSize);
      attr.needsUpdate = true;
    }
    geo.instanceCount = stamps.length;
  }

  reset() {
    this.target?.dispose();
    this.target = null;
    this.game = null;
    this.uniforms.uTracks.value = null;
    this.uniforms.uTracksOn.value = 0;
    this.previous.clear();
    this.effects = new WeakSet();
  }

  dispose() {
    this.reset();
    this.quad.geometry.dispose();
    this.fadeQuad.geometry.dispose();
    this.stampMat.dispose();
    this.fadeMat.dispose();
  }
}
