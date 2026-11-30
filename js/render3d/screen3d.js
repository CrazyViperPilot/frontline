// Bildschirm-Durchläufe für die Zwei-Leinwände-Komposition (Plan „3D mit three.js“, Paket „Zwei-Leinwände-Komposition 3D“):
//   1. Bodenmarken (`drawDecals`): die 2D-Zwischenleinwand aus isoGround, isoMarks, isoShadows und isoFxGround als ein
//      bildschirmfüllendes Viereck direkt über groundScene und unter Schattenfänger/Objekten in WebGL gemischt. Mit Perspektive
//      (Paket „Perspektive“, `drawDecalsProjected`) ist die Leinwand parallel gemalt (Bodenmarken-Kamera des Renderers) und liegt als
//      projizierte Textur auf den Boden-Kacheln: jede Ecke (x, y, Höhe) liest die Stelle, an der die parallele Kamera sie gemalt hat.
//   2. Wetterschleier (`drawVeil`): Regen-, Schnee- und Nebelschleier in einem Durchlauf vor den Wetterteilchen.
//   3. Lichtstimmung (`drawMood`): Multiplikation, radialer Lichtschein („lighter“) und Vignette genau wie render/mood.js,
//      direkt im WebGL-Bildpuffer vor dem Durchlauf „Lichter“ (Fenster und Laternen leuchten darüber).
// Alles läuft rein auf der GPU mit fester WebGL-Mischung, ohne extra RenderTarget und ohne WebGL → Canvas2D-Rücklesung.
import * as THREE from '../vendor/three/three.module.min.js';
import { MOODS } from '../render/mood.js';

const VS = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FS_DECAL = `
uniform sampler2D uTex;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uTex, vUv);
}`;

// Projizierte Bodenmarken: Lage aus dem Höhennetz (position = x, y, sichtbare Höhe), Leinwandstelle affin aus (x, y, Höhe)
const VS_PROJ = `
uniform vec4 uU;
uniform vec4 uV;
varying vec2 vUv;
void main() {
  vUv = vec2(dot(uU.xyz, position) + uU.w, dot(uV.xyz, position) + uV.w);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FS_PROJ = `
uniform sampler2D uTex;
varying vec2 vUv;
void main() {
  if (vUv.x < 0.0 || vUv.x > 1.0 || vUv.y < 0.0 || vUv.y > 1.0) discard;
  gl_FragColor = texture2D(uTex, vUv);
}`;

const FS_SOLID = `
uniform vec4 uCol;
void main() {
  gl_FragColor = uCol;
}`;

const FS_GLOW = `
uniform vec2 uSize;
uniform vec2 uCenter;
uniform float uRadius;
uniform vec4 uGlow;
varying vec2 vUv;
void main() {
  vec2 p = vec2(vUv.x * uSize.x, (1.0 - vUv.y) * uSize.y);
  float t = clamp(length(p - uCenter) / max(1e-5, uRadius), 0.0, 1.0);
  float a = uGlow.a * (1.0 - t);
  gl_FragColor = vec4(uGlow.rgb * a, 0.0);
}`;

const FS_VIG = `
uniform vec2 uSize;
uniform vec2 uRadii;
uniform vec4 uTint;
varying vec2 vUv;
void main() {
  vec2 p = vec2(vUv.x * uSize.x, (1.0 - vUv.y) * uSize.y);
  float d = length(p - uSize * 0.5);
  float t = clamp((d - uRadii.x) / max(1e-5, uRadii.y - uRadii.x), 0.0, 1.0);
  float a = uTint.a * t;
  gl_FragColor = vec4(uTint.rgb * a, a);
}`;

/** Drei Wetterschleier (Regen, Schnee, Nebel) wie weather3dPass zu einer vormultiplizierten Farbe [r, g, b, a] zusammenfassen. */
export function composeVeil(sh) {
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  const over = (cr, cg, cb, ca) => {
    const k = Math.min(1, ca);
    const inv = 1 - k;
    r = (cr / 255) * k + r * inv;
    g = (cg / 255) * k + g * inv;
    b = (cb / 255) * k + b * inv;
    a = k + a * inv;
  };
  if (sh.rain > 0.01) over(22, 32, 48, 0.2 * sh.rain);
  if (sh.snow > 0.01) over(218, 227, 238, 0.12 * sh.snow);
  if (sh.fog > 0.01) over(198, 206, 208, 0.1 * sh.fog);
  return [r, g, b, a];
}

function makePass(geo, mat) {
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { scene, mat };
}

export class Screen3D {
  constructor() {
    this.cam = new THREE.Camera();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geometry = geo;
    this.decalTex = null;
    this.decalW = 0;
    this.decalH = 0;

    // 1. Bodenmarken (vormultipliziert, source-over, Ziel-Alpha bleibt 1)
    this.decal = makePass(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uTex: { value: null } },
        vertexShader: VS,
        fragmentShader: FS_DECAL,
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
    );

    // 2. Wetterschleier (vormultipliziert, source-over)
    this.veil = makePass(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Vector4() } },
        vertexShader: VS,
        fragmentShader: FS_SOLID,
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
    );

    // 3a. Lichtstimmung: Multiplikation (dst * uCol)
    this.mult = makePass(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Vector4(1, 1, 1, 1) } },
        vertexShader: VS,
        fragmentShader: FS_SOLID,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.DstColorFactor,
        blendDst: THREE.ZeroFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
    );

    // 3b. Lichtstimmung: radialer Lichtschein (additiv, wie Canvas „lighter“)
    this.glow = makePass(
      geo,
      new THREE.ShaderMaterial({
        uniforms: {
          uSize: { value: new THREE.Vector2(1, 1) },
          uCenter: { value: new THREE.Vector2(0, 0) },
          uRadius: { value: 1 },
          uGlow: { value: new THREE.Vector4() },
        },
        vertexShader: VS,
        fragmentShader: FS_GLOW,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
    );

    // 3c. Lichtstimmung: Vignette (vormultipliziert, source-over)
    this.vig = makePass(
      geo,
      new THREE.ShaderMaterial({
        uniforms: {
          uSize: { value: new THREE.Vector2(1, 1) },
          uRadii: { value: new THREE.Vector2(0, 1) },
          uTint: { value: new THREE.Vector4() },
        },
        vertexShader: VS,
        fragmentShader: FS_VIG,
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
    );
  }

  /** Einzeln ohne Löschen des Bild- oder Tiefenpuffers zeichnen. */
  run(gl, pass) {
    const prev = gl.autoClear;
    gl.autoClear = false;
    try {
      gl.render(pass.scene, this.cam);
    } finally {
      gl.autoClear = prev;
    }
  }

  /**
   * Perspektive: Boden-Kacheln für die projizierten Bodenmarken (geteilte Geometrie wie Fog3D) unter root (makeWorldRoot) anlegen.
   * ground3d: Ground3D; root: Wurzelgruppe in Weltkoordinaten, die dieser Durchlauf selbst in eine eigene Szene hängt.
   */
  initProjected(ground3d, root) {
    this.projMat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: null }, uU: { value: new THREE.Vector4() }, uV: { value: new THREE.Vector4() } },
      vertexShader: VS_PROJ,
      fragmentShader: FS_PROJ,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    this.projScene = new THREE.Scene();
    this.projScene.add(root);
    const tiles = ground3d.tiles ?? [{ geo: ground3d.mesh.geometry }];
    for (const tile of tiles) {
      const m = new THREE.Mesh(tile.geo, this.projMat);
      m.frustumCulled = !!ground3d.tiles;
      m.matrixAutoUpdate = false;
      root.add(m);
    }
    this.projRoot = root;
  }

  /**
   * Perspektive: Bodenmarken-Leinwand (parallel gemalt) hochladen und als projizierte Textur auf die Boden-Kacheln legen.
   * U, V: Leinwandstelle u = U·(x, y, h) + U.w, v = V·(x, y, h) + V.w (Renderer3D, aus der Bodenmarken-Kamera), cam3: three-Kamera.
   */
  drawDecalsProjected(gl, canvas, cam3, U, V) {
    if (!canvas || !canvas.width || !canvas.height || !this.projMat) return;
    if (!this.projTex || this.projW !== canvas.width || this.projH !== canvas.height) {
      this.projTex?.dispose();
      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.LinearFilter; // Texel liegen nicht mehr genau auf Bildpixeln
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.NoColorSpace;
      tex.premultiplyAlpha = true;
      this.projTex = tex;
      this.projW = canvas.width;
      this.projH = canvas.height;
      this.projMat.uniforms.uTex.value = tex;
    }
    this.projTex.needsUpdate = true;
    this.projMat.uniforms.uU.value.set(U[0], U[1], U[2], U[3]);
    this.projMat.uniforms.uV.value.set(V[0], V[1], V[2], V[3]);
    this.projRoot.updateMatrixWorld();
    const prev = gl.autoClear;
    gl.autoClear = false;
    try {
      gl.render(this.projScene, cam3);
    } finally {
      gl.autoClear = prev;
    }
  }

  /** 2D-Bodenmarken-Leinwand hochladen und über das Gelände blenden. */
  drawDecals(gl, canvas) {
    if (!canvas || !canvas.width || !canvas.height) return;
    if (!this.decalTex || this.decalW !== canvas.width || this.decalH !== canvas.height) {
      this.decalTex?.dispose();
      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.NoColorSpace;
      tex.premultiplyAlpha = true;
      this.decalTex = tex;
      this.decalW = canvas.width;
      this.decalH = canvas.height;
      this.decal.mat.uniforms.uTex.value = tex;
    }
    this.decalTex.needsUpdate = true;
    this.run(gl, this.decal);
  }

  /** Wetterschleier (Regen, Schnee, Nebel) in einem Durchlauf über das Bild legen. */
  drawVeil(gl, sh) {
    const [r, g, b, a] = composeVeil(sh);
    if (!(a > 0)) return;
    this.veil.mat.uniforms.uCol.value.set(r, g, b, a);
    this.run(gl, this.veil);
  }

  /** Lichtstimmung (mood.js MOODS) pixelgleich in WebGL: Multiplikation, Lichtschein, Vignette. */
  drawMood(gl, mood, cssW, cssH) {
    const m = MOODS[mood];
    if (!m || !(cssW > 0) || !(cssH > 0)) return;
    const prev = gl.autoClear;
    gl.autoClear = false;
    try {
      if (m.mult[0] + m.mult[1] + m.mult[2] < 765) {
        this.mult.mat.uniforms.uCol.value.set(m.mult[0] / 255, m.mult[1] / 255, m.mult[2] / 255, 1);
        gl.render(this.mult.scene, this.cam);
      }
      const gu = this.glow.mat.uniforms;
      gu.uSize.value.set(cssW, cssH);
      gu.uCenter.value.set(m.gx * cssW, m.gy * cssH);
      gu.uRadius.value = Math.max(cssW, cssH) * 0.85;
      gu.uGlow.value.set(m.glow[0] / 255, m.glow[1] / 255, m.glow[2] / 255, m.glow[3]);
      gl.render(this.glow.scene, this.cam);

      const vu = this.vig.mat.uniforms;
      vu.uSize.value.set(cssW, cssH);
      vu.uRadii.value.set(Math.min(cssW, cssH) * 0.45, Math.hypot(cssW, cssH) * 0.55);
      vu.uTint.value.set(m.tint[0] / 255, m.tint[1] / 255, m.tint[2] / 255, m.vig);
      gl.render(this.vig.scene, this.cam);
    } finally {
      gl.autoClear = prev;
    }
  }

  dispose() {
    this.decalTex?.dispose();
    this.decal.mat.dispose();
    this.projMat?.dispose();
    this.projTex?.dispose();
    this.veil.mat.dispose();
    this.mult.mat.dispose();
    this.glow.mat.dispose();
    this.vig.mat.dispose();
    this.geometry.dispose();
  }
}
