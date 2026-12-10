// Leuchten heller Stellen (Bloom) für die HDR-Bildkette (Paket „Grafik HDR – Grundlage“; Vorgabe docs/architektur/render3d.md,
// Abschnitt „HDR-Bildkette“). Stummel: liefert kein Bild, der Zusammensetz-Shader (post3d.js) rechnet dann mit uBloom = 0.
// Das Folgepaket „Bloom“ füllt render() und behält die Schnittstelle. Werte: BALANCE.post3d.bloom.

/** Bloom aus dem HDR-Zwischenbild. */
export class Bloom3D {
  /**
   * gl: THREE.WebGLRenderer; srcTexture: HDR-Zwischenbild (HalfFloat, Werte über 1 möglich); w, h: Größe in Gerätepixeln;
   * cfg: BALANCE.post3d.bloom ({ k, threshold, radius, levels, scale }). Ergebnis: Textur, die post3d.js mit cfg.k gewichtet addiert, oder null (kein Bloom).
   * Darf das Ziel (setRenderTarget) ändern; Post3D.end setzt es danach selbst.
   */
  render(gl, srcTexture, w, h, cfg) {
    return null;
  }

  dispose() {}
}
