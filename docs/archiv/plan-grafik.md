# Plan Grafik: näher an aktuelle AAA-Optik

**Erledigt (2026-12-10, Gesamtabnahme Welle 9), archiviert.** Alle Pakete wurden gebaut; keines blieb „nicht gebaut“.
Ergebnis der Gesamtabnahme: Abschnitt „Gesamtabnahme (Ergebnis)“ am Ende.

## Stand (2026-12-10, Ende)

Wer was baut, in welcher Umgebung. Fremd = ohne Release, nur Zweig; kommt über „Fremde Zweige zusammenführen“ nach `main`.

| Welle | Paket | Umgebung, Modell, Stufe | Stand |
|---|---|---|---|
| 1–3 | Grafik HDR (Grundlage, Bloom, Kantenglättung, Leuchtende Quellen, Abnahme) | Claude | auf main, v5.393 / v5.397 |
| 1 | Weiche Schatten | fremd: Neon (Gemini), medium | auf main, v5.403 |
| 4 | Tilt-Shift | Claude Sonnet, high | auf main, v5.398 |
| 4 | Glanz – Grundlage | Claude Opus, high | auf main, v5.399 |
| 4 | Spuren | fremd: ChatGPT (`codex/spuren`) | auf main, v5.402 |
| 4 | Kamerawackeln und Feuerschein | fremd: Neon (Gemini), medium | auf main, v5.401 |
| 4→5 | Fremde Zweige zusammenführen (Spuren, Kamerawackeln, Weiche Schatten) | Antigravity | auf main, v5.401–v5.403 |
| 5 | Glanz – Fahrzeuge | Neon (Gemini), medium | auf main, v5.400 (direkt, ohne Abnahme) |
| 5 | Glanz – Gebäude | Opus, medium | auf main, v5.409 (über Glanz – Abnahme) |
| 5 | Glanz – Nässe | Opus, medium | auf main, v5.410 (über Glanz – Abnahme) |
| 5 | Wasser | fremd: Neon (Gemini), high | auf main, v5.407 |
| 5 | Bodennebel und Lichtschächte | Claude Code Opus, high | auf main, v5.408 |
| 6 | Fremde Zweige zusammenführen (nur Wasser) | – | erledigt (v5.407 direkt auf main) |
| 6 | Glanz – Abnahme | Claude Opus, medium | auf main, v5.409–v5.410 |
| 7 | Gefechtslicht | fremd: Neon (Gemini), high | auf main, v5.411 |
| 7 | Zerstörung – Grundlage | Claude Code Opus, high | auf main, v5.412 |
| 7→8 | Fremde Zweige zusammenführen (Gefechtslicht) | – | entfällt: Antigravity hat selbst nach main gebracht (v5.411); Messung von `pointMax` (8) geht an die Gesamtabnahme |
| 8 | Zerstörung – Trümmer und Brand | fremd: Neon (Gemini), high | auf main über die Gesamtabnahme (Zweig `zerstoerung-truemmer`) |
| 9 | Grafik – Gesamtabnahme | Claude Code Opus, high | auf main (Release der Gesamtabnahme) |

```mermaid
flowchart TD
  classDef done fill:#2e7d32,stroke:#1b5e20,color:#fff
  classDef run fill:#f9a825,stroke:#f57f17,color:#000
  classDef pushed fill:#c0ca33,stroke:#827717,color:#000
  classDef wait fill:#eceff1,stroke:#90a4ae,color:#455a64
  classDef here fill:#d32f2f,stroke:#b71c1c,color:#fff

  subgraph W1["Welle 1–3: HDR"]
    HDR["HDR Grundlage, Bloom, Kantenglättung,<br/>Leuchtende Quellen, Abnahme<br/>✔ v5.393–v5.397"]:::done
    WS["Weiche Schatten<br/>✔ v5.403"]:::done
  end
  subgraph W4["Welle 4"]
    TS["Tilt-Shift<br/>✔ v5.398"]:::done
    GG["Glanz – Grundlage<br/>✔ v5.399"]:::done
    SP["Spuren<br/>✔ v5.402"]:::done
    KW["Kamerawackeln + Feuerschein<br/>✔ v5.401"]:::done
  end
  subgraph W5["Welle 5"]
    GF["Glanz – Fahrzeuge<br/>✔ v5.400"]:::done
    GB["Glanz – Gebäude<br/>✔ v5.409"]:::done
    GN["Glanz – Nässe<br/>✔ v5.410"]:::done
    WA["Wasser<br/>✔ v5.407"]:::done
    BN["Bodennebel + Lichtschächte<br/>✔ v5.408"]:::done
  end
  subgraph W6["Welle 6"]
    GA["Glanz – Abnahme<br/>✔ v5.409–v5.410"]:::done
  end
  subgraph W7["Welle 7"]
    GL["Gefechtslicht<br/>✔ v5.411"]:::done
    ZG["Zerstörung – Grundlage<br/>✔ v5.412"]:::done
  end
  subgraph W8["Welle 8"]
    ZT["Zerstörung – Trümmer + Brand<br/>✔ über Gesamtabnahme"]:::done
  end
  subgraph W9["Welle 9"]
    GES["Grafik – Gesamtabnahme<br/>✔"]:::done
  end

  HDR --> TS & GG & KW
  GG --> GF & GB & GN
  GG --> WA
  KW --> WA
  TS --> BN
  GF & GB & GN --> GA
  GA --> GL & ZG
  SP --> GL
  ZG --> ZT
  GL --> ZT
  ZT & BN & WA & WS --> GES
```

Wer den Stand ändert (Paket fertig, neu vergeben): Tabelle und Diagramm hier nachführen.

## Was es schon gibt (gemessen)

- Nachbearbeitung `js/render3d/post3d.js`: Kontaktschatten, Luftdunst, Farbabstimmung; Zwischenbild 8 Bit je Kanal (post3d.js:95),
  alles in sRGB gerechnet (eigene ShaderMaterials), `antialias: false` (renderer3d.js:1402). Nur Detailstufe mid/high.
- Licht der Objekte: `SHADE_GLSL` (shade3d.js) mit Himmel, Sonne, Kantenlicht; kein Glanz, keine Spiegelung.
- Schatten: `PCFShadowMap` (sun3d.js:48), Schattenfänger `ShadowMaterial`, Baukasten über three-Bausteine (kit3d.js:1176, :1245).
- Rauch wird zur Sonne hin heller (fx3d.js, Form 7). Mündungsfeuer werfen additive Lichtflecken auf den Boden (lights3d.js
  `flashSources`), nicht auf Wände und Fahrzeuge.
- Krater und Brandflecken unter Wracks kommen aus dem Spiel (`js/game/scars.js`). Kettenspuren gibt es nicht.
- Schaden: Stadtzellen (`c.ents`, nur „über 25 %“), Kartenstadt-Häuser (`js/game/garrison.js` hp), Militärgebäude (dunklere Variante,
  mil3d.js:22). Kartenstadt-Häuser haben keine Schadensstufen.
- Keine Boote. Klassische Lichtstrahlen vom Sonnenpunkt passen nicht: aus der Draufsicht ist die Sonne nie im Bild.

## Entscheidungen

- Kein Umbau auf linearen Farbraum: HDR heißt Werte über 1 im Fließkomma-Zwischenbild, dann Tonkurve mit weicher Schulter.
- Stufe low und Geräte ohne Fließkomma-Zwischenbild bleiben pixelgleich.
- Kein bildbasiertes Spiegeln, kein GI, kein Raytracing, keine Fototexturen (Rechenzeit, Größe des Offline-Pakets).

## Konfliktzonen (nie zwei Pakete gleichzeitig)

| Stelle | Reihenfolge |
|---|---|
| Bildkette `post3d.js` | HDR → Tilt-Shift → Bodennebel |
| `shade3d.js`, Objekt-Shader | Glanz → Gefechtslicht, Zerstörung |
| Boden-Shader `FS_GROUND` (weather3d.js:317 ersetzt sein Ende per Text) | Spuren → Gefechtslicht |
| `fx3d.js` | HDR 2c → Kamerawackeln → Wasser → Trümmer |

Teilpakete (HDR 2a–2c, Glanz Fahrzeuge/Gebäude/Nässe) pushen nur auf ihren Arbeitszweig; ihre Abnahme findet die Zweige selbst
(an den geänderten Dateien), führt zusammen und macht den Release. Starten, sobald alle Teilpakete gepusht haben.
Eigenständige Pakete führen sich selbst nach `main` zusammen (CLAUDE.md, Zusammenarbeit).

## Wellen

Geplante Modelle; wer tatsächlich baut: Abschnitt „Stand“.

| Welle | Paket | Modell | Aufwand | Voraussetzung |
|---|---|---|---|---|
| 1 | Grafik HDR – Grundlage | Opus | high | – |
| 1 | Weiche Schatten | Sonnet | high | – |
| 2 | Grafik HDR – Bloom / Kantenglättung / Leuchtende Quellen (parallel) | Sonnet | high / medium / high | HDR – Grundlage |
| 3 | Grafik HDR – Abnahme | Opus | high | HDR 2a–2c |
| 4 | Tilt-Shift | Sonnet | high | HDR – Abnahme |
| 4 | Glanz – Grundlage | Opus | high | HDR – Abnahme |
| 4 | Spuren | Sonnet | high | – |
| 4 | Kamerawackeln und Feuerschein | Sonnet | medium | HDR – Abnahme |
| 5 | Glanz – Fahrzeuge / Gebäude / Nässe (parallel) | Sonnet | high | Glanz – Grundlage |
| 5 | Wasser | Sonnet | high | Glanz – Grundlage, Kamerawackeln |
| 5 | Bodennebel und Lichtschächte | Opus | high | Tilt-Shift |
| 6 | Fremde Zweige zusammenführen (was fremd gebaut wurde) | Opus | medium | Zweige gepusht |
| 6 | Glanz – Abnahme | Opus | medium | Glanz-Teilpakete; erst nach dem Zusammenführen davor (beide machen einen Release) |
| 7 | Gefechtslicht | Sonnet | high | Glanz – Abnahme, Spuren |
| 7 | Zerstörung – Grundlage | Opus | high | Glanz – Abnahme |
| 8 | Zerstörung – Trümmer und Brand | Sonnet | high | Zerstörung – Grundlage, Gefechtslicht |
| 9 | Grafik – Gesamtabnahme | Opus | high | alle |

Haiku baut nirgends selbst: in jedem Paket nur Hilfsagent für Testläufe, Fotos, Messungen (Aufwand high).
Kürzen: größter Gewinn HDR, Weiche Schatten, Tilt-Shift, Glanz, Zerstörung; Kamerawackeln, Wasser, Nebel sind verzichtbar.

## So startest du ein Paket

Eine neue Sitzung je Paket; Modell und Aufwand beim Start nach der Tabelle oben einstellen (ein Prompt kann das nicht). Kurzprompt:

```
Lies docs/plan-grafik.md (Übersicht und deinen Auftrag) und führe den Auftrag „<Paketname>“ genau so aus, als stünde er hier.
```

Für die drei Glanz-Teilpakete: „… samt gemeinsamem Anfang der Glanz-Teilpakete“ anhängen. Nicht „weiter im Plan“ schreiben:
Eine Sitzung weiß nicht, was fertig ist oder parallel läuft.

| Welle | Paketnamen (je eine Sitzung, innerhalb einer Welle parallel) |
|---|---|
| 1 | „Grafik HDR – Grundlage“, „Weiche Schatten“ |
| 2 | „Grafik HDR – Bloom“, „Grafik HDR – Kantenglättung“, „Grafik HDR – Leuchtende Quellen“ |
| 3 | „Grafik HDR – Abnahme“ |
| 4 | „Tilt-Shift“, „Glanz – Grundlage“, „Spuren“, „Kamerawackeln und Feuerschein“ |
| 5 | „Glanz – Fahrzeuge“, „Glanz – Gebäude“, „Glanz – Nässe“, „Wasser“, „Bodennebel und Lichtschächte“ |
| 6 | erst „Fremde Zweige zusammenführen“ (Wasser), danach „Glanz – Abnahme“ |
| 7 | „Gefechtslicht“, „Zerstörung – Grundlage“ |
| 8 | „Zerstörung – Trümmer und Brand“ |
| 9 | „Grafik – Gesamtabnahme“ |

Nächste Welle: wenn die Berichte einen Commit auf main nennen; nach Teilpaketen (Welle 2, Glanz-Teile in Welle 5), wenn alle ihre
Zweige gepusht haben. Zu früh gestartet ist harmlos: Jeder Auftrag prüft seine Voraussetzung und bricht sonst ab.
„Weiche Schatten“ und „Spuren“ hängen an keiner Welle und können jederzeit laufen.
Welle 5 läuft verteilt (Neon, Opus, Claude Code), siehe „Stand“ und „Welle 5 verteilt“ im nächsten Abschnitt.

## Pakete außerhalb von Claude (ChatGPT, Codex …)

Jedes Paket kann auch dort laufen; die Wellen und Voraussetzungen gelten gleich. Dem Kurzprompt anhängen:

```
Hinweise für diese Umgebung (gehen dem Auftrag vor): Anweisungen zu Hilfsagenten (Haiku, Sonnet) gelten nicht; Tests, Fotos und
Messungen selbst ausführen (npm run bench3d läuft in Node). Fehlt ein Browser für Fotos oder Bildraten, diese Schritte auslassen und
im Bericht nennen. Hängt eine Entscheidung an einer Browser-Messung (z. B. „kostet mehr als 2 ms: weglassen“), trotzdem bauen, hinter
dem vorgesehenen Schalter, und die Entscheidung der Zusammenführung überlassen. Kein npm run release und nicht nach main pushen, auch
wenn der Auftrag es erlaubt: Zweig auf dem aktuellen main aufsetzen, nur ihn pushen (oder Pull Request), Eintrag nach docs/changes/
wie beschrieben. Bericht mit Zweigname.
```

Grund: Mehrere Releases gleichzeitig vergeben dieselbe Version (Konflikte in `docs/changelog.md`, `sw.js`), und solche Sitzungen
können meist nicht nach `main` pushen. Zusammenführen danach in einer Claude-Sitzung (Opus, medium) mit:

```
Paket „Fremde Zweige zusammenführen“ (Frontline). Lies CLAUDE.md und docs/plan-grafik.md (Übersicht). git pull origin main.
Zweige: <ZWEIGE ODER PR-NUMMERN>. Je Zweig: git fetch, Diff gegen main durchsehen (Grenzen des Auftrags im Plan eingehalten,
Werte nur in js/data, Zufall nur über game.rng, keine Spielwerte in js/render3d, Tests vorhanden), nacheinander mergen; Konflikte
in js/data/balance.js: alle Blöcke behalten, erzeugte Tabellen mit npm run docs neu. Fehlende Fotos oder Messungen (kein Browser
dort) hier nachholen: Fotos vorher/nachher, bench3d. Dann npm test (alle grün), npm run release, npm test, committen, nach main pushen
(erlaubt). Arbeitsteilung: Durchsicht selbst; Fotos, Messungen, Testläufe an Haiku-Hilfsagenten (Aufwand high).
Bericht: je Zweig zusammengeführt ja/nein mit Grund, Release-Version, Messwerte, Vergleichsbilder im Arbeitsordner.
```

Aufwand medium; high, wenn ein Zweig offene Messentscheidungen hat (Bodennebel: Lichtschächte, 2-ms-Regel). Offene
Messentscheidungen hier treffen: messen, Schalter je Detailstufe setzen, im Bericht begründen.

### Welle 5 verteilt

Wer welches Paket baut: Abschnitt „Stand“. Die Glanz-Teile pushen in jeder Umgebung nur ihren Zweig (gemeinsamer Anfang);
Wasser läuft fremd mit dem Anhang oben; Bodennebel läuft in Claude Code und führt sich selbst nach `main` zusammen
(vor dem Release erneut `git pull origin main`).

Danach, nacheinander und nie gleichzeitig (jeder macht einen Release; Bodennebel ebenso):
1. „Fremde Zweige zusammenführen“ mit dem Zweig von Wasser (Opus, medium).
2. „Glanz – Abnahme“ (Opus, medium): findet die drei Glanz-Zweige selbst.

---

## Aufträge

### Welle 1: Grafik HDR – Grundlage (Opus, high)

```
Paket „Grafik HDR – Grundlage“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, docs/architektur/render3d.md, docs/plan-grafik.md (Übersicht). Zuerst git pull origin main.

Ziel: Die Nachbearbeitung (js/render3d/post3d.js) bekommt eine HDR-Bildkette. An sie docken danach drei Pakete PARALLEL an:
Bloom (bloom3d.js), Kantenglättung (aa3d.js), leuchtende Quellen (fx3d.js/lights3d.js). Dieses Paket ändert das Bild sichtbar fast
nicht; es legt Grundlage, Schnittstellen und Werte fest. Die Schnittstellen sind ein Vertrag: genau so bauen, die Folgepakete verlassen sich darauf.

Ist-Stand (gemessen): Post3D.begin legt ein WebGLRenderTarget mit 8 Bit je Kanal an (post3d.js:95), alle Durchläufe zeichnen hinein;
Post3D.end macht in einem Durchlauf Kontaktschatten, Dunst, Farbabstimmung, clamp, auf die Leinwand. Alle Shader rechnen in sRGB
(eigene ShaderMaterials, kein three-Tonemapping). WebGLRenderer mit antialias:false (renderer3d.js:1402). Post nur auf Detailstufe
mid/high (BALANCE.detail3d.levels.*.post), ?post=0 schaltet ab.

Bauen:
1. Zwischenbild als HalfFloatType, wenn möglich (WebGL2 + EXT_color_buffer_float, über gl.extensions prüfen), sonst 8 Bit wie heute.
   renderer.hdr (je Bild gesetzt) = Post an UND Stufe hdr an UND Fließkomma-Zwischenbild aktiv. KEIN Umbau auf linearen Farbraum.
2. Zusammensetz-Shader in dieser Reihenfolge: Kontaktschatten → Dunst → + texture(tBloom)·uBloom → Tonkurve → bestehende Farbabstimmung → Ausgabe.
   Tonkurve auf den größten Farbkanal m: m ≤ knee unverändert; darüber weiche Schulter (stetig differenzierbar am knee, monoton, Grenzwert 1),
   Farbton bleibt, nur sehr helle Werte laufen um den Anteil whiten Richtung Weiß (Feuerkern weißgelb). Als reine JS-Funktion
   toneMap(rgb, cfg) exportieren und den GLSL-Text aus denselben Werten erzeugen.
3. Neue Dateien als Durchreiche-Stummel (Vertrag für die Folgepakete):
   - js/render3d/bloom3d.js: export class Bloom3D { render(gl, srcTexture, w, h, cfg) → THREE.Texture | null; dispose() }. Stummel: null → uBloom = 0.
   - js/render3d/aa3d.js: export class Aa3D { draw(gl, srcTexture, w, h, cfg); dispose() } zeichnet srcTexture ins aktuelle Ziel. Stummel: Kopie 1:1.
   Post3D.end: Bloom aus dem HDR-Zwischenbild (nur bei Stufe bloom und renderer.hdr); bei Stufe aa Zusammensetzen in ein 8-Bit-Zwischenbild,
   dann Aa3D.draw auf die Leinwand; sonst direkt auf die Leinwand. Beide Dateien in sw.js ASSETS und je eine Zeile in js/render3d/CLAUDE.md
   (≤ 4 KB), damit die Folgepakete sw.js und CLAUDE.md nicht anfassen.
4. Werte in js/data/balance.js (Regel 3, deutscher Kommentar), neutral, also Bild wie heute:
   post3d.hdr { knee: 0.85, whiten: 0.25 }
   post3d.bloom { k: 0, threshold: 1, radius: 1, levels: 5, scale: 0.5 }
   post3d.aa { edge: 0.125, edgeMin: 0.0312, sub: 0.75 }
   post3d.emit { fire: 1, flash: 1, tracer: 1, windows: 1, lamps: 1 }  (Faktoren für leuchtende Quellen, wirken nur bei renderer.hdr)
   detail3d.levels: neue Schalter hdr, bloom, aa; low alle false; mid hdr true, aa true, bloom false; high alle true.
   Startwerte sind Vorschläge; weichst du ab, begründe es im Bericht. Jeder Block ist eigener Bereich eines Folgepakets.
5. URL-Parameter zum Vergleichen wie ?post=0: ?hdr=0, ?bloom=0, ?aa=0 (docs/testen.md).
6. Tests (Node, ohne WebGL): toneMap gleich bis knee, monoton, < 1, stetig; neue Schlüssel und Schalter vorhanden; Stufe low ohne Post unverändert.
7. Doku: docs/architektur/render3d.md, Abschnitt „HDR-Bildkette“ mit Reihenfolge und den Schnittstellen aus Punkt 3 (Vorgabe für die Folgepakete);
   PRD-Themen-Datei der Detailstufe (grep -rln "Detailstufe" docs/prd); Hilfe, falls dort Detailstufen erklärt sind;
   docs/feature-landkarte.md eine Zeile; Eintrag als Datei nach docs/changes/. npm run docs, npm run test:quick.

Prüfen: Fotos vorher (git worktree auf origin/main) und nachher mit node tools/smoke-3d.mjs --only rundgang --devices desktop.
Tag, Nacht, Winter müssen gleich aussehen; Schnee und weiße Dächer dürfen nicht grauer werden (sonst knee anpassen).
npm run bench3d vorher/nachher; Zahlen in den Bericht.

Arbeitsteilung: Entwurf, Shader und Tests machst du selbst (nicht an Sonnet oder Haiku). Testläufe (npm test, smoke, bench3d)
an Hilfsagenten mit Haiku, Aufwand high; sie melden nur „grün“ bzw. Fehlschläge und Zahlen (≤ 150 Wörter).

Am Ende npm test (alle grün, auch [langsam]), dann nach CLAUDE.md zusammenführen: git pull origin main, npm run release, npm test,
committen, nach main pushen. Das erlaube ich ausdrücklich. Bericht: Commit auf main, Messwerte vorher/nachher, Abweichungen von dieser Vorgabe.
```

### Welle 1: Weiche Schatten (Sonnet, high)

```
Paket „Weiche Schatten“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, Kopf von js/render3d/sun3d.js, docs/architektur/render3d.md. git pull origin main.

Ist-Stand: Sonne als DirectionalLight, gl.shadowMap.type = PCFShadowMap (sun3d.js:48), Karte über dem Ausschnitt mit Texel-Einrasten gegen Flimmern.
Schatten fängt ein THREE.ShadowMaterial (Schattenfänger), Gebäude des Baukastens nutzen three-Bausteine (kit3d.js:1176 shadowmap_pars_fragment,
:1245 getShadowMask). Stufen BALANCE.shadows3d.levels (mid 1024/radius 1, high 2048/radius 2).

Ziel: Schatten wie draußen: am Fuß des Werfers scharf, mit Abstand weicher (Halbschatten).
- Stufe high: PCSS (Blockersuche, dann Poisson-Filter mit Breite aus Abstand Empfänger–Blocker und Sonnengröße).
- Stufe mid: feste weiche Poisson-Filterung, billiger.
- Einmal zentral den three-Baustein shadowmap_pars_fragment (THREE.ShaderChunk) in sun3d.js anpassen, vor dem ersten Kompilieren,
  damit Fänger und Baukasten dasselbe nutzen. kit3d.js nicht ändern. Prüfe die three-Version in js/vendor/three, was sie dort vorsieht.
- Kein Rauschen, das beim Verschieben oder Zoomen flimmert (keine Drehung je Bildpixel; wenn gedreht, dann fest in Weltkoordinaten).
- Werte in BALANCE.shadows3d.soft (deutscher Kommentar): Sonnengröße, Proben für Blockersuche und Filter je Stufe, größte Halbschattenbreite.

Prüfen: Fotos vorher (git worktree origin/main) und nachher mit node tools/smoke-3d.mjs --only rundgang --devices desktop,phone,
nah gezoomt an Häusern und Bäumen; npm run bench3d und Bildrate vorher/nachher. Schatten im Fänger und am Gebäude müssen gleich weich sein.
Tests (Node): Baustein ist ersetzt (Kennzeichen im Chunk), Werte vorhanden, Stufe off unverändert.

Arbeitsteilung: Shader selbst schreiben. Testläufe, Fotos, bench3d an Hilfsagenten mit Haiku, Aufwand high (melden nur grün/Fehlschläge/Zahlen, ≤ 150 Wörter).
Abschluss: npm test (alle grün), Eintrag als Datei nach docs/changes/, PRD-Themen-Datei der Schattenstufen, Feature-Landkarte; dann nach CLAUDE.md
zusammenführen (pull, release, test, commit) und nach main pushen, das erlaube ich ausdrücklich. Bericht ≤ 200 Wörter: Commit, Messwerte, Abweichungen.
```

### Welle 2: Grafik HDR – Bloom (Sonnet, high)

```
Paket „Grafik HDR – Bloom“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md und in docs/architektur/render3d.md den Abschnitt
„HDR-Bildkette“. git pull origin main. Voraussetzung: js/render3d/bloom3d.js existiert als Stummel (Paket „Grafik HDR – Grundlage“).
Fehlt er, brich ab und melde das.

Ziel: Leuchtschein um sehr helle Bildteile (Explosionen, Mündungsfeuer, Feuer, Lichter bei Nacht). Nur js/render3d/bloom3d.js ausbauen,
Schnittstelle unverändert: Bloom3D.render(gl, srcTexture, w, h, cfg) → Textur; dispose().

Verfahren (Vorgabe): Hellanteil ab cfg.threshold mit weichem Knie; erste Verkleinerung mit Karis-Mittel (gegen Flimmern einzelner
heller Pixel); Mip-Kette mit cfg.levels Stufen ab cfg.scale der Bildgröße, 13-Tap-Verkleinerung, 3×3-Zelt beim Vergrößern,
Stufen aufaddiert, cfg.radius regelt die Breite. HalfFloat-Ziele, nur bei Größenänderung neu anlegen, alles in dispose freigeben.

Grenzen (drei Pakete laufen parallel): Nur bloom3d.js, ein neuer Test und der Block BALANCE.post3d.bloom in js/data/balance.js.
NICHT anfassen: post3d.js, renderer3d.js, aa3d.js, fx3d.js, lights3d.js, sw.js, CLAUDE.md, andere Blöcke in balance.js.
Müsste post3d.js geändert werden: nicht ändern, im Bericht begründen.
Werte: k so, dass helle Quellen deutlich, aber nicht milchig strahlen. Leuchtende Quellen über 1 kommen erst aus einem Parallelpaket;
zum Probieren darfst du lokal einen Effekt heller machen, aber nicht committen. Die Feinabstimmung macht die Abnahme.

Test: test/bloom3d.test.js (Node, ohne WebGL: Stufenzahl und -größen, kein Neuanlegen bei gleicher Größe, dispose).
Fotos mit und ohne ?bloom=0 über node tools/smoke-3d.mjs --only rundgang --devices desktop, Nachtbild dabei; npm run bench3d vorher/nachher.
Eintrag als Datei nach docs/changes/. npm test grün. Kein npm run release, nicht nach main pushen: nur auf deinen Arbeitszweig.

Arbeitsteilung: Shader selbst schreiben. Testläufe, Fotos, bench3d an Hilfsagenten mit Haiku, Aufwand high (melden nur grün/Fehlschläge/Zahlen).
Bericht (≤ 200 Wörter): Zweigname, gewählte Werte, Kosten in ms, offene Punkte.
```

### Welle 2: Grafik HDR – Kantenglättung (Sonnet, medium)

```
Paket „Grafik HDR – Kantenglättung“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md und in docs/architektur/render3d.md den
Abschnitt „HDR-Bildkette“. git pull origin main. Voraussetzung: js/render3d/aa3d.js existiert als Stummel (Paket „Grafik HDR – Grundlage“).
Fehlt er, brich ab und melde das.

Ziel: Treppenkanten an Dächern, Wänden, Fahrzeugen glätten (WebGLRenderer läuft mit antialias:false). Nur js/render3d/aa3d.js ausbauen,
Schnittstelle unverändert: Aa3D.draw(gl, srcTexture, w, h, cfg) zeichnet ins aktuelle Ziel; dispose().
Verfahren: FXAA 3.11 (Qualitätsvariante), Helligkeit im Shader aus RGB berechnen; Werte cfg.edge, cfg.edgeMin, cfg.sub.
Achte darauf: Dünne Linien (Stromleitungen, Schienen, Geländer, Leuchtspuren) dürfen nicht verschwinden oder flimmern;
Bodenmarken und Schrift auf dem Boden nicht verwaschen. Miss, ob es bei Pixeldichte ≥ 2 (Tablet/Phone) sichtbar etwas bringt;
wenn nicht, schlag im Bericht vor, es dort abzuschalten (nicht selbst in detail3d ändern).

Grenzen (drei Pakete laufen parallel): Nur aa3d.js, ein neuer Test und der Block BALANCE.post3d.aa in js/data/balance.js.
NICHT anfassen: post3d.js, renderer3d.js, bloom3d.js, fx3d.js, lights3d.js, sw.js, CLAUDE.md, andere Blöcke in balance.js.

Test: test/aa3d.test.js (Node, ohne WebGL: Werte werden als Uniforms übernommen, dispose). Fotos mit und ohne ?aa=0
(node tools/smoke-3d.mjs --only rundgang --devices desktop,phone), Ausschnitte nah gezoomt vergleichen; npm run bench3d vorher/nachher.
Eintrag als Datei nach docs/changes/. npm test grün. Kein npm run release, nicht nach main pushen: nur auf deinen Arbeitszweig.

Arbeitsteilung: Shader selbst schreiben. Testläufe, Fotos, bench3d an Hilfsagenten mit Haiku, Aufwand high (melden nur grün/Fehlschläge/Zahlen).
Bericht (≤ 200 Wörter): Zweigname, Werte, Kosten in ms, Empfehlung für Pixeldichte ≥ 2.
```

### Welle 2: Grafik HDR – Leuchtende Quellen (Sonnet, high)

```
Paket „Grafik HDR – Leuchtende Quellen“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md und in docs/architektur/render3d.md den
Abschnitt „HDR-Bildkette“. git pull origin main. Voraussetzung: renderer.hdr und BALANCE.post3d.emit existieren (Paket „Grafik HDR – Grundlage“).
Fehlen sie, brich ab und melde das.

Ziel: Was leuchtet, schreibt bei renderer.hdr Werte über 1 ins Zwischenbild; die Tonkurve macht daraus weißgelbe Kerne, ein
Parallelpaket (Bloom) den Schein. Betroffen:
- js/render3d/fx3d.js (ein Draw-Call, Formen im Fragment-Shader): Feuerballkern, Blitz, Funken, Mündungsfeuer, Flammenzunge (k == 3),
  Feuer, Leuchtspur und Raketenflamme. NICHT: Rauch, Staub, Erdklumpen, Brocken, Nebelwände.
- js/render3d/lights3d.js (Durchlauf „Lichter“, additiv): leuchtende Fenster und Lampen bei Nacht, Leuchtköpfe der Laternen.
Faktoren aus BALANCE.post3d.emit (fire, flash, tracer, windows, lamps) als Uniforms; ohne renderer.hdr immer 1, damit Stufe low und
Geräte ohne Fließkomma-Zwischenbild pixelgleich bleiben. fx3d mischt vormultipliert (gl_FragColor = vec4(c * a, a)): Hellfaktor nur
auf die Farbe, nie auf Alpha. Bei Kriegsnebel-Maske in lights3d: Unerkundetes leuchtet weiterhin nicht.
Weitergabe von renderer.hdr an Fx3D/Lights3D in renderer3d.js mit möglichst wenigen Zeilen.
Werte: so, dass das Bild über die Tonkurve allein gut aussieht (Kerne heller, weißgelb, nicht ausgebrannt). Die gemeinsame
Abstimmung mit Bloom macht die Abnahme.

Grenzen (drei Pakete laufen parallel): Nur fx3d.js, lights3d.js, renderer3d.js (Weitergabe), deren Tests und der Block
BALANCE.post3d.emit in js/data/balance.js. NICHT anfassen: post3d.js, bloom3d.js, aa3d.js, sw.js, CLAUDE.md, andere Blöcke in balance.js.

Tests: test/fx3d.test.js und test/lights3d.test.js erweitern (ohne hdr Faktor 1; Rauch und Staub nie über 1).
Fotos mit und ohne ?hdr=0: Gefecht mit Explosionen am Tag und Nachtbild mit Stadt (node tools/smoke-3d.mjs oder ein kurzes Skript mit
openGame aus tools/smoke.mjs, siehe docs/testen.md). Eintrag als Datei nach docs/changes/; Kopfkommentare von fx3d.js und lights3d.js
nachführen. npm test grün. Kein npm run release, nicht nach main pushen: nur auf deinen Arbeitszweig.

Arbeitsteilung: Shader-Änderungen selbst. Testläufe und Fotos an Hilfsagenten mit Haiku, Aufwand high (melden nur grün/Fehlschläge/Zahlen).
Bericht (≤ 200 Wörter): Zweigname, Werte je Art, was bewusst nicht leuchtet.
```

### Welle 3: Grafik HDR – Abnahme (Opus, high)

```
Paket „Grafik HDR – Abnahme“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, in docs/architektur/render3d.md den Abschnitt
„HDR-Bildkette“. git pull origin main (enthält „Grafik HDR – Grundlage“).
Zweige selbst finden: git fetch --unshallow origin (die Kopie ist flach, sonst kein merge-base), dann
git fetch origin '+refs/heads/*:refs/remotes/origin/*' (alle Zweige, auch codex/… aus ChatGPT). Kandidaten sind Zweige, die den Commit
„Grafik HDR – Grundlage“ enthalten (git merge-base --is-ancestor) und noch nicht in origin/main sind. Zuordnung über
git diff --name-only origin/main...<zweig>: Bloom ändert js/render3d/bloom3d.js, Kantenglättung js/render3d/aa3d.js,
Leuchtende Quellen js/render3d/fx3d.js und lights3d.js. Je Paket genau ein Treffer: nehmen. Kein Treffer oder mehrere:
nichts zusammenführen, abbrechen und die Kandidaten mit letztem Commit melden.
Zusammenführen: die drei Zweige nacheinander mergen. Konflikte in js/data/balance.js
betreffen nur verschiedene Unterblöcke von post3d: alle behalten. Erzeugte Tabellen in docs/prd nicht von Hand lösen, sondern mit npm run docs neu erzeugen.

1. Durchsicht der drei Zweige: Ziele nicht je Bild neu angelegt, dispose vollständig, Rückfall ohne Fließkomma-Zwischenbild
   (im Browser erzwingen) pixelgleich zu vorher, Stufe low unverändert, keine Spielwerte außerhalb js/data.
2. Abstimmen: BALANCE.post3d.hdr, .bloom, .emit, .aa gemeinsam einstellen. Fotos vorher (git worktree auf den Release vor
   „Grafik HDR – Grundlage“) und nachher: Tag, Abend, Nacht, Regen, Winter, Gefecht mit Explosionen, nah und fern;
   dazu ?hdr=0, ?bloom=0, ?aa=0. Maßstab: filmischer, nicht milchig; Einheiten und Teamfarben bleiben gut lesbar.
3. Leistung: npm run bench3d und node tools/smoke-3d.mjs --only rundgang --devices desktop,tablet,phone (Bildrate) vorher/nachher.
   Entscheide mit Zahlen, was auf Stufe mid (Phone) läuft (bloom ja/nein, bloom.scale, aa bei Pixeldichte ≥ 2). weak → low bleibt unverändert.
4. Doku: PRD-Themen-Datei der Detailstufe, Hilfe (js/ui/helptext.js), docs/architektur/render3d.md, docs/feature-landkarte.md auf Endstand.
5. npm run docs, npm test (alle grün), git pull origin main, npm run release, npm test, committen, nach main pushen (das erlaube ich ausdrücklich).

Arbeitsteilung: Durchsicht, Abstimmung und Entscheidungen selbst. Fotos, Bildraten, bench3d und Testläufe an Hilfsagenten mit Haiku,
Aufwand high (nur Zahlen und grün/Fehlschläge). Doku-Nachträge darf ein Sonnet-Hilfsagent, Aufwand medium, mit klarer Vorgabe schreiben.
Bericht an mich: 4 Vergleichsbilder vorher/nachher (Tag-Gefecht, Nacht-Stadt, Regen, Nahaufnahme Kanten) im Arbeitsordner zeigen,
Leistungszahlen je Gerät, endgültige Werte, was du auf mid abgeschaltet hast und warum.
```

### Welle 4: Tilt-Shift (Sonnet, high)

```
Paket „Tilt-Shift“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, in docs/architektur/render3d.md den Abschnitt „HDR-Bildkette“. git pull origin main.
Voraussetzung: Paket „Grafik HDR – Abnahme“ ist auf main (post3d.js mit bloom3d.js/aa3d.js). Sonst abbrechen und melden.

Ziel: Unschärfe zum oberen und unteren Bildrand hin (Miniatur-Look einer Luftaufnahme); die Bildmitte, in der gespielt wird, bleibt scharf.
- Neue Datei js/render3d/dof3d.js (sw.js ASSETS, Zeile in js/render3d/CLAUDE.md). Einhängen in post3d.js: nach Tonkurve und Farbabstimmung, vor der Kantenglättung.
- Unschärfekreis aus der Tiefe (Tiefenbild wie Dunst und Kontaktschatten) relativ zur Tiefe der Bildmitte; dazu ein Band um die Bildmitte,
  in dem nie unscharf wird. Weich gefaltet in halber Auflösung, nach Unschärfekreis gemischt. Ohne Tiefenbild: nichts tun.
- Stärke hängt am Zoom: weit herausgezoomt deutlich, nah fast aus. Kamera neigt 30°–60° (js/render/camera.js TILT_MIN/MAX); beide Kameraarten
  (perspektivisch BALANCE.camera3d.fov und parallel) prüfen.
- Werte in BALANCE.post3d.dof (deutscher Kommentar); Schalter dof in BALANCE.detail3d.levels (nur high).
- Pausenmenü-Schalter „Tiefenschärfe“ an/aus, gemerkt wie Detail und Bildrate (js/ui/menu/prefs.js, readLevel-Muster); URL ?dof=0.
  Hilfe (js/ui/helptext.js) nachführen.

Prüfen: Fotos fern/mittel/nah, flach/steil, mit und ohne ?dof=0; Auswahlringe und Einheiten in der Mitte bleiben scharf; bench3d vorher/nachher.
Tests (Node): Werte und Schalter, Stufe low/mid unverändert.

Arbeitsteilung: Shader selbst schreiben. Testläufe, Fotos, bench3d an Hilfsagenten mit Haiku, Aufwand high (melden nur grün/Fehlschläge/Zahlen).
Abschluss: npm test grün, Eintrag nach docs/changes/, PRD-Themen-Datei, Feature-Landkarte; nach CLAUDE.md zusammenführen und nach main pushen
(erlaubt). Bericht ≤ 200 Wörter: Commit, Kosten in ms, Abweichungen.
```

### Welle 4: Glanz – Grundlage (Opus, high)

```
Paket „Glanz – Grundlage“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, js/render3d/shade3d.js ganz, Kopf von js/render3d/solids3d.js,
docs/architektur/render3d.md. git pull origin main. Voraussetzung: „Grafik HDR – Abnahme“ auf main.

Ist-Stand: Alle Objekte nutzen den GLSL-Baustein SHADE_GLSL (shadeK, shadeRim) aus shade3d.js: Himmelslicht, Sonne, Kantenlicht, kein Glanz,
keine Spiegelung. Eingebunden in kit3d.js, nature3d.js, props3d.js, trees3d.js, units3d.js, wrecks3d.js. Geometrie aus Körperlisten
(solids3d.js; Glas schon getrennt). units3d.js:78 begrenzt die Farbe mit min(…, 1).

Ziel: Material bekommt Glanz. Dieses Paket baut den Baustein und die Datenquelle. Drei Folgepakete wenden ihn PARALLEL an
(Fahrzeuge, Gebäude, Nässe), darum ist die Schnittstelle ein Vertrag und kommt nach docs/architektur/render3d.md, Abschnitt „Glanz“.
1. SHADE_GLSL erweitern: shadeSpec(n, L, eye, gloss, metal) = Sonnenglanz (energieerhaltendes Blinn-Phong, Breite aus gloss) und
   envColor(dir) = Himmel als einfacher Verlauf Horizont→Zenit je Lichtstimmung (Farben in BALANCE), Spiegelung mit Fresnel (Schlick).
   Glanz darf bei HDR über 1 gehen (Bloom); ohne HDR wird begrenzt.
2. Datenquelle: Materialklassen in BALANCE.gloss3d (z. B. matt, Lack, Metall, Glas, Blech, Ziegel, Putz, Laub, nass) mit gloss und metal.
   Eckattribut aGloss (Klasse oder gepackt gloss/metal) aus solids3d.js. Körper ohne Angabe = matt = Bild wie heute.
3. Zum Nachweis nur EINE Anwendung: Teamlack der Einheiten (units3d.js). Alles andere machen die Folgepakete.
4. Lichtstimmung Nacht: kaum Himmelsspiegelung. Kosten im Shader gering halten (kein Texturzugriff für envColor).
Tests (Node): Werte vorhanden; matt ergibt exakt den alten Lichtfaktor (GLSL aus denselben Konstanten wie eine JS-Spiegelfunktion, wie toneMap in post3d.js).

Arbeitsteilung: Entwurf, Shader, Tests selbst. Testläufe, Fotos (Tag/Abend/Nacht, nah an Panzern), bench3d an Hilfsagenten mit Haiku, Aufwand high.
Abschluss: npm test grün, Eintrag nach docs/changes/, Doku; nach CLAUDE.md zusammenführen und nach main pushen (erlaubt).
Bericht: Commit, Schnittstelle in drei Sätzen, Messwerte.
```

### Welle 4: Spuren (Sonnet, high)

```
Paket „Spuren“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, docs/architektur/render3d.md, Kopf von js/render3d/ground3d.js und js/render3d/fog3d.js. git pull origin main.

Ist-Stand: Krater und Brandflecken unter Wracks kommen aus dem Spiel (js/game/scars.js, BALANCE.scars) und werden als Bodenmarke gemalt
(js/render/layers/isoview.js:60). Kettenspuren, verbranntes Gras und Asche gibt es nicht. fog3d.js zeigt, wie eine Textur in
Weltkoordinaten auf den Boden kommt.

Ziel: Gefechte hinterlassen den Boden sichtbar zerfurcht.
- Spurenkarte: eine Textur in Weltkoordinaten (RGBA8; R Ketten-/Reifenspur, G verbrannt, B Asche/Ruß, A frisch). Auflösung so, dass
  sie auf der größten Karte ≤ 2048² bleibt (Kartengrößen messen). Gestempelt auf der GPU (Vierecke in ein Renderziel, kein Zurücklesen).
- Fahrzeuge am Boden stempeln beim Fahren Spuren (Ketten: zwei Streifen, Räder: schmaler), Einschläge einen Brandring.
  Langsames Verblassen (selten ein Durchlauf, nicht jedes Bild).
- Nur Darstellung: der Renderer liest game.units, ändert nichts (Regel 2); nach dem Laden eines Spielstands leer (dokumentieren).
- Boden-Shader liest die Karte: Spur dunkler, im Schnee deutlich, auf Straßen kaum; verbrannt dunkelbraun-schwarz.
  ACHTUNG: weather3d.js:317 ersetzt im Boden-Shader per Text das Ende (gl_FragColor = vec4(col, 1.0);). Das muss weiter greifen,
  nasser Boden muss weiter funktionieren.
- Gras (grass3d.js): keine Halme auf verbrannten Stellen.
- Werte in BALANCE.tracks3d (deutscher Kommentar); Schalter tracks in BALANCE.detail3d.levels (low aus).
Tests (Node): Stempelliste aus Einheitenbewegung als reine Funktion (Abstand, Richtung, nur Bodenfahrzeuge), Größe der Karte begrenzt.
Prüfen: kurzer Lauf KI gegen KI (npm run smoke -- --long 5), Fotos von Front und Winterkarte; Speicher und bench3d vorher/nachher.

Arbeitsteilung: Entwurf und Shader selbst. Testläufe, Fotos, Messungen an Hilfsagenten mit Haiku, Aufwand high.
Abschluss: npm test grün, docs/changes/, PRD-Themen-Datei, Feature-Landkarte; nach CLAUDE.md zusammenführen und nach main pushen (erlaubt).
Bericht ≤ 200 Wörter: Commit, Größe der Karte und Speicher, Kosten in ms.
```

### Welle 4: Kamerawackeln und Feuerschein (Sonnet, medium)

```
Paket „Kamerawackeln und Feuerschein“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, js/render3d/camera3d.js, Kopf von js/render3d/fx3d.js. git pull origin main.
Voraussetzung: „Grafik HDR – Abnahme“ auf main.

1. Kamerawackeln: große Einschläge (Bomben, Artillerie, Explosionen mit großem SIZE aus js/render/fx.js) nahe der Bildmitte lassen das Bild
   kurz wackeln, abklingend, schwächer mit Entfernung. NUR die three-Kamera versetzen (camera3d.js syncIsoCamera), nicht js/render/camera.js:
   Klicks, Auswahl und Minikarte bleiben unberührt. Ohne game.rng (nur Darstellung): Wackeln aus Zeit und Ort berechnet, kein Math.random.
   Pausenmenü-Schalter „Bildschirmwackeln“ (js/ui/menu/prefs.js, gemerkt); Voreinstellung aus, wenn der Browser prefers-reduced-motion meldet. URL ?shake=0.
2. Feuerschein im Rauch: weicher Rauch (fx3d.js, Form 7) über Feuer, brennenden Wracks und Häusern wird von unten orange angeleuchtet,
   bei Nacht deutlich, am Tag schwach; bei HDR über BALANCE.post3d.emit.fire.
Werte in BALANCE.fx3d.shake und BALANCE.fx3d.fireLit (deutscher Kommentar). Hilfe (js/ui/helptext.js) nachführen.
Tests (Node): Wackeln als reine Funktion (Abklingen, Entfernung, aus = 0). Fotos: Nachtgefecht mit brennenden Wracks.

Arbeitsteilung: selbst umsetzen. Testläufe und Fotos an Hilfsagenten mit Haiku, Aufwand high.
Abschluss: npm test grün, docs/changes/, Feature-Landkarte; nach CLAUDE.md zusammenführen und nach main pushen (erlaubt). Bericht ≤ 150 Wörter.
```

### Welle 5: Glanz-Teilpakete (je Sonnet, high, parallel)

Gemeinsamer Anfang, jedem der drei Aufträge voranstellen:

```
Frontline. Lies CLAUDE.md, js/render3d/CLAUDE.md, in docs/architektur/render3d.md den Abschnitt „Glanz“, js/render3d/shade3d.js.
git pull origin main. Voraussetzung: „Glanz – Grundlage“ auf main (shadeSpec, envColor, BALANCE.gloss3d, aGloss). Sonst abbrechen und melden.
Drei Teilpakete laufen PARALLEL; ändere nur die unten genannten Dateien. In BALANCE.gloss3d nur Werte deiner Klassen ändern, neue Klassen nur anfügen.
NICHT anfassen: shade3d.js, solids3d.js (brauchst du dort etwas: im Bericht begründen).
Prüfen: Fotos Tag, Abend, Nacht, Regen, nah und fern, vorher/nachher; bench3d. Kein npm run release, nicht nach main pushen, nur auf deinen Arbeitszweig.
Arbeitsteilung: Shader selbst. Testläufe, Fotos, bench3d an Hilfsagenten mit Haiku, Aufwand high (melden nur grün/Fehlschläge/Zahlen).
Eintrag als Datei nach docs/changes/. npm test grün. Bericht ≤ 200 Wörter: Zweigname, Klassen und Werte, Kosten.
```

Glanz – Fahrzeuge:

```
Paket „Glanz – Fahrzeuge“. Dateien: units3d.js, wrecks3d.js, props3d.js (Autos, Kisten), deren Tests.
Teamlack seidenmatt, blankes Metall (Rohre, Ketten, Felgen) glänzend, Glas der Kanzeln und Fenster mit Himmelsspiegelung,
Reifen und Planen matt, Wracks verkohlt matt mit einzelnen blanken Kanten. Teamfarbe muss aus der Ferne lesbar bleiben.
```

Glanz – Gebäude:

```
Paket „Glanz – Gebäude“. Dateien: kit3d.js, town3d.js, works3d.js, bigbuild3d.js, gov3d.js, mil3d.js, airbase3d.js, maptown3d.js, deren Tests.
Fensterglas spiegelt den Himmel (nachts leuchten Fenster weiter, Spiegelung tritt zurück), Blech- und Glasdächer glänzen,
Ziegel, Putz, Beton matt; Verwitterung (WEAR_GLSL) macht matter. Keine neuen Draw-Calls (test/perf3d.test.js).
```

Glanz – Nässe:

```
Paket „Glanz – Nässe“. Dateien: weather3d.js (nasser Boden, ersetzt per Text das Ende des Boden-Shaders, weather3d.js:317), ways3d.js, deren Tests.
Bei Regen: nasser Asphalt und Pflaster spiegeln Himmel (envColor) mit Fresnel, Pfützen als Rauschmaske in Senken und auf Plätzen,
langer Sonnenglanz-Streifen bei Abendsonne; bei Nacht die Lichtflecken der Laternen auf nassen Straßen verstärkt (ohne lights3d.js zu ändern,
über die Helligkeit am Boden). Trockener Boden unverändert.
```

### Welle 5: Wasser (Sonnet, high)

```
Paket „Wasser“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, in js/render3d/ground3d.js den Abschnitt „Wasser 3D“ (FS_WATER), Kopf von fx3d.js,
in docs/architektur/render3d.md den Abschnitt „Glanz“. git pull origin main. Voraussetzung: „Glanz – Grundlage“ und „Kamerawackeln und Feuerschein“ auf main.
Parallel laufen die Glanz-Teilpakete: ändere in ground3d.js nur FS_WATER und seine Uniforms, nie FS_GROUND.

Ziel:
- Seen und Fluss mit Fresnel-Spiegelung (envColor), Sonnenglitzern (bei HDR über 1), Wellen aus zwei wandernden Rauschlagen
  (Fluss in Fließrichtung, falls vorhanden; sonst Wind), Farbe nach Wassertiefe (flach heller, Grund durchscheinend), weicher Schaumsaum am Ufer.
- Einschlag im Wasser: Fontäne und Gischt statt Erdklumpen und Staub (fx3d.js).
- Fahrzeuge in Furten (bridge3d.js Furtstangen) ziehen Spritzer und eine Kielwelle.
- Es gibt keine Boote (geprüft); nichts dafür bauen.
Werte in BALANCE.water3d (deutscher Kommentar). Tests (Node): Fontäne statt Klumpen, wenn der Einschlagort Wasser ist (reine Funktion).
Fotos Tag, Abend, Winter (Verhalten der Jahreszeit beibehalten); bench3d.

Arbeitsteilung: Shader selbst. Testläufe, Fotos, bench3d an Hilfsagenten mit Haiku, Aufwand high.
Abschluss: npm test grün, docs/changes/, PRD-Themen-Datei, Feature-Landkarte; nach CLAUDE.md zusammenführen und nach main pushen (erlaubt). Bericht ≤ 200 Wörter.
```

### Welle 5: Bodennebel und Lichtschächte (Opus, high)

```
Paket „Bodennebel und Lichtschächte“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, js/render3d/post3d.js, Kopf von js/render3d/sun3d.js,
in docs/architektur/render3d.md den Abschnitt „HDR-Bildkette“. git pull origin main. Voraussetzung: „Tilt-Shift“ auf main.

Hinweis: Klassische Lichtstrahlen, die sternförmig vom Sonnenpunkt ausgehen, scheiden aus: aus der Draufsicht ist die Sonne nie im Bild.
Ist-Stand: post3d.js hat Luftdunst nach Entfernung (BALANCE.post3d.haze, mood.*.hazeK).
Ziel:
1. Höhennebel: Weltposition aus Tiefe rekonstruieren, Nebel als analytisches Integral eines Höhenprofils entlang des Blickstrahls
   (dicht unten, dünn oben); liegt in Senken und über Wasser. Je Lichtstimmung: morgens deutlich, mittags kaum, abends warm, nachts bläulich.
   Mit dem vorhandenen Dunst zusammenführen, nicht doppeln. Neue Datei js/render3d/fog3dpost.js (sw.js, CLAUDE.md), Einhängen in post3d.js vor der Tonkurve.
2. Lichtschächte (zweiter Schritt, nur Stufe high): Strahl durch die Nebelschicht in wenigen Schritten (8–12, mit Versatz je Pixel) gegen die
   Schattenkarte der Sonne (sun3d.js liefert Karte und Matrix); halbe Auflösung, kantenbewahrend hochskaliert.
   Bäume und Häuser werfen sichtbare Schatten in den Morgennebel.
   Messregel: kostet Schritt 2 auf desktop high mehr als 2 ms (bench3d/Bildrate), weglassen und im Bericht begründen.
Werte in BALANCE.post3d.fog (deutscher Kommentar); Schalter fog und shafts in BALANCE.detail3d.levels. URL ?fog=0.
Tests (Node): Nebelintegral als JS-Spiegelfunktion (monoton mit Weg, 0 über der Schicht).

Arbeitsteilung: Entwurf und Shader selbst. Fotos (Morgen, Abend, Hügelkarte, Fluss), Bildraten, bench3d an Hilfsagenten mit Haiku, Aufwand high.
Abschluss: npm test grün, docs/changes/, PRD, Feature-Landkarte; nach CLAUDE.md zusammenführen und nach main pushen (erlaubt).
Bericht: Commit, Kosten je Schritt, Entscheidung zu Schritt 2.
```

### Welle 6: Glanz – Abnahme (Opus, medium)

```
Paket „Glanz – Abnahme“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, in docs/architektur/render3d.md den Abschnitt „Glanz“. git pull origin main.
Zweige selbst finden: git fetch --unshallow origin (die Kopie ist flach, sonst kein merge-base), dann
git fetch origin '+refs/heads/*:refs/remotes/origin/*' (alle Zweige, auch codex/… aus ChatGPT). Kandidaten sind Zweige, die den Commit
„Glanz – Grundlage“ enthalten (git merge-base --is-ancestor) und noch nicht in origin/main sind. Zuordnung über
git diff --name-only origin/main...<zweig>: Gebäude ändern js/render3d/kit3d.js, Nässe js/render3d/weather3d.js.
„Glanz – Fahrzeuge“ ist schon auf main (v5.400): nicht suchen, aber in Durchsicht und Fotos mit abstimmen. Keine Kandidaten sind Zweige von Wasser (Diff enthält „water3d“) und Bodennebel
(ändert js/render3d/fog3dpost.js). Je Paket genau ein Treffer: nehmen. Kein Treffer oder mehrere: nichts zusammenführen,
abbrechen und die Kandidaten mit letztem Commit melden.
Die beiden Zweige nacheinander mergen. Konflikte in BALANCE.gloss3d: alle Klassen behalten; erzeugte Tabellen in docs/prd mit npm run docs neu erzeugen.
Durchsicht der beiden Zweige und von Fahrzeuge auf main (Begrenzung ohne HDR, keine neuen Draw-Calls, Nacht stimmig). Gemeinsam abstimmen: Glanz darf Einheiten und
Teamfarben nicht unleserlich machen. Fotos Tag, Abend, Nacht, Regen vorher/nachher; bench3d, Bildrate desktop/phone.
Doku (PRD, Hilfe falls betroffen, Feature-Landkarte), npm test, nach CLAUDE.md zusammenführen (vor dem Release erneut
git pull origin main: Bodennebel kann parallel releasen), release, nach main pushen (erlaubt).
Arbeitsteilung: Durchsicht und Abstimmung selbst; Fotos, Messungen, Testläufe an Haiku-Hilfsagenten (Aufwand high).
Bericht mit 3 Vergleichsbildern im Arbeitsordner.
```

### Welle 7: Gefechtslicht (Sonnet, high)

```
Paket „Gefechtslicht“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, js/render3d/shade3d.js, Kopf von js/render3d/lights3d.js und fx3d.js. git pull origin main.
Voraussetzung: „Glanz – Abnahme“ und „Spuren“ auf main.

Ist-Stand: lights3d.js flashSources liefert je Bild Lichtquellen von Explosionen und Mündungsfeuer (Ort, Radius, Stärke, Farbe;
BALANCE.lights3d.flash). Sie erscheinen nur als additive Lichtflecken am Boden; Wände und Fahrzeuge werden nicht angestrahlt.
Ziel: Die stärksten N Quellen (N in BALANCE, z. B. 8, nächste zur Bildmitte) als Uniform-Liste, ein gemeinsames Uniform-Objekt für alle Materialien.
In SHADE_GLSL eine Funktion für Punktlicht mit Abfall und Glanz (shadeSpec); in den Objekt-Shadern und im Boden-Shader auswerten.
Die additiven Bodenflecken nur noch für Quellen jenseits von N. ACHTUNG: weather3d.js ersetzt per Text das Ende des Boden-Shaders; Nässe muss weiter greifen.
Nur Stufen mid/high (low unverändert); bei HDR darf es über 1 gehen. Feuer (brennende Wracks und Häuser) als ruhig flackernde Quellen dazu.
Werte in BALANCE.lights3d.flash (deutscher Kommentar). Tests (Node): Auswahl der N Quellen (reine Funktion), low unverändert.
Prüfen: Nachtgefecht in der Stadt, Fotos; bench3d und Bildrate desktop/phone vorher/nachher (Schleife in allen Fragment-Shadern: Kosten messen, N danach wählen).
Parallel läuft „Zerstörung – Grundlage“ (kit3d.js Fragment-Shader): ändere in kit3d.js nur die Uniform-Liste.

Arbeitsteilung: Shader selbst. Testläufe, Fotos, Messungen an Hilfsagenten mit Haiku, Aufwand high.
Abschluss: npm test grün, docs/changes/, PRD, Feature-Landkarte; nach CLAUDE.md zusammenführen und nach main pushen (erlaubt). Bericht ≤ 200 Wörter mit N und Kosten.
```

### Welle 7: Zerstörung – Grundlage (Opus, high)

```
Paket „Zerstörung – Grundlage“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, docs/architektur/render3d.md, docs/prd/stadt-aussehen.md (Ruinen),
docs/prd/haeuserkampf.md. git pull origin main. Voraussetzung: „Glanz – Abnahme“ auf main.

Ist-Stand (gemessen): Treffer haben drei Quellen: Stadtzellen (c.ents, hp/def.hp; renderer3d.js:738 kennt nur „über 25 % beschädigt“),
Häuser der Kartenstadt (js/game/garrison.js hp/maxHp; maptown3d.js: „keine Schadensstufen“), Militärgebäude (b.hp; mil3d.js:22 dunklere Variante im Schlüssel).
Zerstört: Schutt (rubble3d.js). Rauch über beschädigten Stadtgebäuden: fx3d.js:769.
Ziel: Schaden in Stufen sichtbar, ohne Geometrie-Varianten zu vervielfachen:
- Schadensanteil je Instanz als Attribut (0…1), Stufen aus BALANCE.ruin3d.stages (z. B. 0,25 / 0,5 / 0,75), gemeinsame Hilfsfunktion damageStage().
- Shader (Baukasten kit3d.js, Kartenstadt maptown3d.js): Stufe 1 Einschüsse und Ruß als Flecken; Stufe 2 Löcher in Wänden und Dach
  (Rauschen in Objektkoordinaten, discard, Innenseite dunkel über gl_FrontFacing); Stufe 3 großteils verkohlt, Dach weitgehend offen.
  Löcher auch in der Schattenkarte (Tiefenmaterial anpassen).
- Militärgebäude: auf das Attribut umstellen, wenn es Draw-Calls spart; sonst Variante behalten, Ruß dazu.
- Keine zusätzlichen Draw-Calls (test/perf3d.test.js); statische Sätze nur bei Stufenwechsel neu, nicht bei jedem Treffer.
- Schnittstelle für das Folgepaket „Trümmer und Brand“: Ereignis „Stufenwechsel“ (Gebäude, alte und neue Stufe), die der Renderer je Bild
  bereitstellt (renderer.damageEvents); in docs/architektur/render3d.md, Abschnitt „Zerstörung“.
Parallel läuft „Gefechtslicht“: es ändert shade3d.js und die Uniform-Listen; du änderst in kit3d.js den Fragment-Hauptteil und die Attribute.
Tests (Node): damageStage, Stufenwechsel-Ereignisse, Draw-Calls unverändert. Fotos: Häuserkampf in der Kartenstadt, Stadt unter Artillerie.

Arbeitsteilung: Entwurf, Shader, Tests selbst. Fotos, Messungen, Testläufe an Haiku-Hilfsagenten (Aufwand high).
Abschluss: npm test grün, docs/changes/, PRD (stadt-aussehen, haeuserkampf), Feature-Landkarte; nach CLAUDE.md zusammenführen und nach main pushen (erlaubt).
Bericht: Commit, Schnittstelle, Messwerte.
```

### Welle 8: Zerstörung – Trümmer und Brand (Sonnet, high)

```
Paket „Zerstörung – Trümmer und Brand“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, in docs/architektur/render3d.md den Abschnitt „Zerstörung“,
Kopf von js/render3d/fx3d.js und lights3d.js. git pull origin main. Voraussetzung: „Zerstörung – Grundlage“ und „Gefechtslicht“ auf main.

Ziel, ausgelöst von renderer.damageEvents:
- Stufenwechsel: Staubwolke aus den Öffnungen, Trümmer im Bogen (Brocken, Ziegel, Glas glitzernd), Größe nach Gebäude.
- Einsturz (zerstört): große Staubwalze am Boden, kurzes Kamerawackeln (vorhandenes Wackeln nutzen).
- Stufe 3: Feuer in Fensteröffnungen (Flammen, bei HDR leuchtend über BALANCE.post3d.emit.fire), dichter Rauch mit Feuerschein,
  Feuer als Lichtquelle für das Gefechtslicht.
- Alles nur Darstellung, ohne game.rng (Zufall aus Ort und Zeit wie in fx3d.js scarRng); Obergrenzen je Bild.
Werte in BALANCE.fx3d.ruin (deutscher Kommentar). Tests (Node): aus Ereignissen werden die richtigen Teilchen (reine Funktion), Obergrenzen.
Fotos: Häuserkampf, Stadt unter Bombenteppich bei Nacht; bench3d und Bildrate.

Arbeitsteilung: selbst umsetzen. Testläufe, Fotos, Messungen an Hilfsagenten mit Haiku, Aufwand high.
Abschluss: npm test grün, docs/changes/, PRD, Feature-Landkarte; nach CLAUDE.md zusammenführen und nach main pushen (erlaubt). Bericht ≤ 200 Wörter.
```

### Welle 9: Grafik – Gesamtabnahme (Opus, high)

```
Paket „Grafik – Gesamtabnahme“ (Frontline). Lies CLAUDE.md, js/render3d/CLAUDE.md, docs/architektur/render3d.md, docs/plan-grafik.md. git pull origin main.
Ziel: Alle Grafik-Pakete (HDR, Weiche Schatten, Tilt-Shift, Glanz, Spuren, Kamerawackeln, Wasser, Bodennebel, Gefechtslicht, Zerstörung) zusammen bewerten.
1. Leistung: Gefechtslicht kam ohne Browser-Messung nach main: Kosten der Punktlicht-Schleife (BALANCE.lights3d.flash.pointMax, 8)
   je Stufe messen und pointMax danach festlegen. bench3d und node tools/smoke-3d.mjs --only rundgang --devices desktop,tablet,phone, dazu npm run smoke -- --long 20
   (Einfrieren, Browserfehler, Speicher). Vergleich mit dem Release vor „Grafik HDR – Grundlage“ (git worktree).
2. Voreinstellungen je Gerät festlegen (BALANCE.detail3d.levels und phone/desktop/weak), mit Zahlen begründet; weak bleibt schnell.
3. Stimmigkeit: Fotos Tag, Morgen, Abend, Nacht, Regen, Winter, Gefecht, Stadt, nah und fern; Einheiten und Teamfarben überall lesbar.
   Werte über Pakete hinweg abstimmen (Bloom gegen Glanz, Nebel gegen Dunst, Feuerschein gegen Gefechtslicht).
4. Doku: PRD-Detailstufen, Hilfe, docs/architektur/render3d.md, Feature-Landkarte auf Endstand. Diesen Plan nach docs/archiv/ verschieben
   und 'plan-grafik.md' aus OPEN_PLANS in test/docs.test.js nehmen (nicht ausgeführte Pakete im Plan als „nicht gebaut“ vermerken).
5. npm test, nach CLAUDE.md zusammenführen, release, nach main pushen (erlaubt).
Arbeitsteilung: Bewertung und Entscheidungen selbst; Fotos und Messungen an Haiku-Hilfsagenten (Aufwand high); Doku-Nachträge an Sonnet, Aufwand medium.
Bericht: 6 Vergleichsbilder vorher/nachher im Arbeitsordner, Bildraten je Gerät, geänderte Voreinstellungen.
```

---

## Gesamtabnahme (Ergebnis, 2026-12-10)

Zweig `zerstoerung-truemmer` (Neon) durchgesehen und zusammengeführt: Grenzen eingehalten (Werte in `BALANCE.fx3d.ruin`, Zufall nur
über `scarRng`, Obergrenzen je Bild, Tests `test/zerstoerung-truemmer.test.js`). Fotos nachgeholt (`node tools/zerstoerungshots.mjs`
mit `BURST=0.5,2`): Staubwolken, Trümmer, Staubwalze und Fensterbrände bei Tag und Nacht, Häuserkampf und Stadt.

**Leistung.** Gemessen ohne GPU (Chromium mit Software-WebGL, 4 Kerne): Bildraten nur relativ deutbar.
- Draw-Calls (`npm run bench3d`): in allen Szenen gleich wie vor dem Zusammenführen und wie v5.392 (z. B. seed7-mitte 55/78, stress
  63/81,4); Dreiecke +0,1 %, Geometriespeicher +5 … 7 % (neue Attribute `aGloss`, `aDmg`).
- Gefechtslicht (`pointMax`): Im ganzen Bild ist die Schleife nicht messbar (Bildzeit von der CPU bestimmt). Mikrotest mit demselben
  GLSL (1280 × 800 Bildpunkte, Lichter wie im Spiel verteilt): Grundbeleuchtung 13 … 14 ms, je Licht +3 ms (≈ 0,85× der übrigen
  Beleuchtung, schlimmster Fall ohne Sprung für Lichter außer Reichweite), 8 Lichter ≈ 2,8×, 16 ≈ 4,8×. Entscheidung: `pointMax` bleibt 8
  (Länge der Uniform-Liste); je Stufe `detail3d.levels.*.pointLights` Niedrig 0, Mittel 4, Hoch 8.
- Bildrate je Stufe (Seed 3, Basis, Zoom 1; neu / v5.392, Bilder je Sekunde Software): Desktop Niedrig 3,61 / 3,27, Mittel 1,99 / 2,22,
  Hoch 1,46 / 2,01; Telefon Niedrig 2,71 / 2,93, Mittel 1,41 / 1,80, Hoch 1,24 / 1,82. Rundgang (`smoke-3d --only rundgang`): Desktop
  1,13 / 1,49, Tablet 1,08 / 1,30, Telefon 1,68 / 1,88; keine Browserfehler. Telefon Mittel zerlegt: HDR, Kantenglättung, Nebel je
  ≈ 10 % (im Rauschen), kein einzelner Baustein auffällig.
- Langer Lauf (`npm run smoke -- --long 20`): auf Hoch 0 Fehler, kein Stillstand, aber Abbruch an der Zeitgrenze des Werkzeugs (verlangt
  Echtzeit; Software-WebGL schafft auf Hoch 1,1 Bilder/s, nach 22 Minuten 11,9 Spielminuten). Auf Niedrig (`--query detail=low`)
  bestanden: 20 Spielminuten, 0 Fehler, langsamstes Bild ≤ 1,03 s, 104 … 111 Einheiten.

**Voreinstellungen.** `phone: 'mid'`, `desktop: 'high'`, `weak: 'low'` bleiben: Niedrig ist so schnell wie vor dem Plan (schwache Geräte
unverändert), auf Mittel ist kein Baustein allein teuer. Einzige Senkung für Telefone: 4 statt 8 Gefechtslichter.

**Stimmigkeit** (`node tools/abnahmeshots.mjs`, Tag, Morgen, Abend, Nacht, Regen, Winter; Stadt nah und fern, Basis, Gefecht):
- Gebäude bekamen kein Gefechtslicht (Lücke zwischen den parallelen Paketen Gefechtslicht und Zerstörung): `kit3d.js` ruft jetzt
  `shadePoints` für Wände und Dächer auf.
- Tilt-Shift verschmierte zusammen mit Nebel und Dunst den oberen Spielbereich: `post3d.dof` band 0,2 → 0,26, radius 5 → 4,5.
- Morgen und Abend stapelten Höhennebel und Luftdunst zu Milchglas: `post3d.fog.mood` morning/evening max 0,55 → 0,45.
- Rauch über Stufe-3-Bränden verdeckte Einheiten: `fx3d.ruin.fire.smokeAlpha` 0,85 → 0,65.
- Bloom gegen Glanz, Feuerschein gegen Gefechtslicht: stimmig, nichts geändert. Teamfarben bleiben in allen Lagen lesbar.
