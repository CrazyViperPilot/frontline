// Kantenglättung für die HDR-Bildkette (Paket „Grafik HDR – Grundlage“; Vorgabe docs/architektur/render3d.md, Abschnitt „HDR-Bildkette“).
// Letzter Schritt: Post3D.end setzt das Bild in ein 8-Bit-Zwischenbild zusammen (fertige Farben 0 … 1, nach Tonkurve und Farbabstimmung),
// Aa3D.draw bringt es ins aktuelle Ziel (die Leinwand). Stummel: Kopie 1 : 1. Das Folgepaket „Kantenglättung“ füllt draw()
// und behält die Schnittstelle. Werte: BALANCE.post3d.aa.
import * as THREE from '../vendor/three/three.module.min.js';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(tSrc, vUv).rgb, 1.0); }
`;

/** Kantenglättung des fertigen 8-Bit-Bildes. */
export class Aa3D {
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: { tSrc: { value: null } },
    });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /**
   * gl: THREE.WebGLRenderer; srcTexture: fertiges Bild (8 Bit, sRGB wie die Leinwand); w, h: Größe in Gerätepixeln;
   * cfg: BALANCE.post3d.aa ({ edge, edgeMin, sub }, der Stummel liest sie nicht).
   * Zeichnet srcTexture ins aktuelle Ziel (setRenderTarget wählt Post3D.end, sonst die Leinwand), ohne es zu ändern.
   */
  draw(gl, srcTexture, w, h, cfg) {
    this.mat.uniforms.tSrc.value = srcTexture;
    const ac = gl.autoClear;
    gl.autoClear = false;
    gl.render(this.scene, this.cam);
    gl.autoClear = ac;
  }

  dispose() {
    this.mat.dispose();
  }
}
