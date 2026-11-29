// Durchläufe des Renderers als Listen (Paket „Renderer-Durchläufe“): eine feste Reihenfolge von Einträgen (ISO_PASSES, Iso und 3D)
// { name, run(r, f), when?(f) }. name ist der Name der Ebene in der Messanzeige (ui/perfmeter.js, F3); run zeichnet mit dem
// Renderer r und den Werten des Bildes f (layers/core.js frameOf); when (wahlfrei) schaltet einen ganzen Durchlauf ab, z. B. bei der
// Detailstufe (f.lodFx, f.lodUnit). Detailstufen einzelner Objekte (kleine Effekte, Einheit als Symbol) bleiben in den Durchläufen.
// runPasses misst jeden Eintrag an genau einer Stelle und nur, wenn die Messanzeige an ist (r.perf).
// Importiert core.js nicht (kein Zyklus); core.js hängt die Methoden ein, auf die run über r zugreift.
import { drawCityBadges } from '../citylayer.js';

/** Gelände, Boden, Bodenmarken, Objekte nach Tiefe (Sortierung, Schatten, 3D-Szene), Schilder, Effekte, Nebel, Wetter, Lichter, Balken, Anzeigen. */
export const ISO_PASSES = [
  { name: 'Gelände', run: (r, f) => r.terrain3d(f) }, // Höhennetz in three (render3d/ground3d.js)
  { name: 'Boden', run: (r, f) => r.isoGround(f) },
  { name: 'Markierungen', run: (r, f) => r.isoMarks(f) },
  {
    name: 'Sortierung',
    run: (r, f) => {
      const { items, air } = r.isoItems(f);
      f.items = items; // für Schatten und Objekte
      f.air = air; // Flieger: über allen Gebäuden
    },
  },
  { name: 'Schatten', run: (r, f) => r.isoShadows(f, f.items) },
  { name: 'Objekte', run: (r, f) => r.objects3d(f) }, // 3D-Szene, Luftfahrzeuge mit Tiefe (render3d/renderer3d.js)
  {
    name: 'Schilder', // Stadt: Schilder über den Dächern (über allen Gebäuden)
    run: (r, f) => {
      f.ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
      drawCityBadges(r, f.ctx, f.team, f.known, f.inRect, true);
    },
  },
  { name: 'Effekte', run: (r, f) => r.fx3dPass(f) }, // Teilchen in three (render3d/fx3d.js)
  { name: 'Nebel', run: (r, f) => r.fog3dPass(f) }, // Kriegsnebel auf dem Höhennetz (render3d/fog3d.js)
  { name: 'Wetter', run: (r, f) => r.weather3dPass(f) }, // Regen, Schnee, Nebelbänke, Lichtstimmung (render3d/weather3d.js)
  { name: 'Lichter', run: (r, f) => r.lights3dPass(f) }, // Fenster, Laternen, Schein (render3d/lights3d.js)
  { name: 'Balken', run: (r, f) => r.isoBars(f) },
  { name: 'Anzeigen', run: (r, f) => r.isoScreen(f) },
];

/**
 * Durchläufe der Reihe nach: Einträge mit when(f) === false überspringen; mit Messanzeige die Zeit je Eintrag (eine Messstelle).
 * swap (wahlfrei): Map Name → run(r, f) oder null; ersetzt bzw. überspringt Durchläufe, die ein anderer Zeichner übernimmt
 * (Plan „3D mit three.js“, render3d/renderer3d.js). Gemessen wird der Ersatz unter demselben Namen.
 */
export function runPasses(r, passes, f, swap = null) {
  const pf = r.perf; // Messanzeige: je Ebene (sonst ohne Kosten)
  let t = pf ? performance.now() : 0;
  for (const p of passes) {
    if (p.when && !p.when(f)) continue;
    const run = swap?.has(p.name) ? swap.get(p.name) : p.run;
    if (!run) continue;
    run(r, f);
    if (pf) t = pf.lap(p.name, t);
  }
}
