// Großbauten gemalt, nur noch für den isometrischen Rückfall ohne WebGL (seit v5.03, PRD §15; die Ansicht 3D baut sie in
// render3d/bigbuild3d.js und airbase3d.js). Den Plan je Art und Stufe (Boden und Körper in Weltkoordinaten: Kaserne, Fabrikhalle,
// Güterbahnhof, Lagerhalle, Bausteine des Fliegerhorsts) liefert bigplan.js; hier werden Körper einzeln in der Tiefenordnung gemalt
// (Quader, Zylinder, Fahnen; Teile des Fliegerhorsts über airbase.js) und der Boden über die Zeichenhilfen von citylayer.js.
// Teilarten ohne Maler zeigen einen Platzhalter. Nur Zeichnen, keine Spielregeln.

// ---- Boden (citylayer.js stellt die Zeichenhilfen: Fläche, Linie, Kreis auf dem Gelände) ----

/**
 * Boden einer gebauten Anlage über die Hilfen `g` = { begin(), rect(x0, y0, x1, y1), line(x0, y0, x1, y1), poly(pts), fill(color),
 * stroke(color, width) }: aufeinanderfolgende Teile gleicher Art, Farbe und Breite in einem Pfad (seit v5.22). detail = false lässt
 * feine Teile (fine) weg, winter = Schneefarbe für Rasen (grass).
 */
export function drawBigGround(g, plan, detail = true, winter = false) {
  const L = plan.ground;
  const kind = (p) => (p.t === 'line' ? 'l' : 'f');
  const col = (p) => (winter && (p.snow ?? p.grass) ? (p.snow ?? p.grass) : p.c); // Winter: Schnee für Rasen (grass) und Gleisbett (snow)
  for (let i = 0; i < L.length; ) {
    const p = L[i];
    let j = i;
    g.begin();
    let any = false;
    while (j < L.length && kind(L[j]) === kind(p) && col(L[j]) === col(p) && (L[j].w ?? 0) === (p.w ?? 0)) {
      const q = L[j++];
      if (q.fine && !detail) continue;
      any = true;
      if (q.t === 'rect') g.rect(q.x0, q.y0, q.x1, q.y1);
      else if (q.t === 'line') g.line(q.x0, q.y0, q.x1, q.y1);
      else if (q.t === 'poly') g.poly(q.pts);
    }
    if (any) {
      if (kind(p) === 'l') g.stroke(col(p), p.w);
      else g.fill(col(p));
    }
    i = j;
  }
}

// ---- Isometrisch ----

