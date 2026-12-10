# Frontline PRD – Karten und Karteneditor

> Teil des PRD, Abschnitt §9a. Steuerung und Oberfläche (§8, §9): [steuerung-oberflaeche.md](steuerung-oberflaeche.md). Einstieg: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 9a. Karten und Karteneditor

- **Karte pro Spiel:** *Zufall* erzeugt bei jedem Start eine Karte aus einem Seed (`?seed=N` = feste Karte).
  Seit v5.03 hat jede Zufallskarte um jeden Startpunkt **Bauland** (2000 px, ohne Felsen, Wälder, Bäume, Gehöfte, Felder und Einzelhäuser;
  ebener Grund bis 1400 px, Übergang bis 1800 px, `MAPGEN.general.buildLand`, `MAPGEN.terrain.spawnFlat/spawnBlend`), damit die Großbauten der Stadt Platz finden.
  In gespeicherten Karten mit eigenen Straßen werden die Straßen (nicht die Feldwege) als Stadtstraßen gezeichnet; schräge Straßen ergeben eine Treppe aus Zellen.
  *Gespeichert* nimmt eine eigene Karte aus dem Browser-Speicher (localStorage `frontline-karten`), die Auswahl merkt sich das Menü.
  *Neue Karte* öffnet den Editor mit leerer Karte.
  Gespeicherte Karten lassen sich im Menü bearbeiten, löschen und aus einer JSON-Datei importieren.
- **Kartenformat (JSON):** `name`, `obstacles` (Kreise: Wald = gerader Radius, Fels = ungerader),
  `town` (`roads`, `buildings` mit `kind` house/factory/hall/tower/train, `parks`, `cars`, `trees`, `rail`,
  `fields`: Rechtecke `{x, y, w, h, angle?, kind: field|pasture, crop: wheat|green|soil|rape}`, höchstens 300; fehlt bei älteren Karten = keine), `trees`, `spawns` (genau 2),
  `zone` (Mitte und Radius), `crates` (Versorgungskisten, Punkte, höchstens 24; fehlt bei älteren Karten = keine), optional `relief` (Gelände, siehe §7), optional `fords` (Furten, Kreise `{x, y, r}`,
  r 60–400, höchstens 24) und `bridges` (Brücken, Linien `{x1, y1, x2, y2}`, 96–900 px lang, höchstens 24).
  Karten sind **nicht** gespiegelt; `Game({ map })` nimmt jede gültige Karte (`js/game/mapdata.js`: Normalisieren, Prüfen, Speicher).
  Die Kartengröße steht in `width`/`height`; **ältere Karten** mit kleinerer Größe (bis v5.11:
  9024 px) setzt das Normalisieren beim Laden mittig in die heutige Karte (alle Punkte um 1024 px verschoben, Zone und Startpunkte behalten ihren Abstand, außen freies Land;
  Gleise und Wege, die am alten Rand endeten, laufen bis zum neuen Rand, das Gelände setzt den alten Rand fort).
  Erneut gespeichert hat die Karte die neue Größe.
- **Editor** (`editor.html`, Maus und Touch; Ansicht isometrisch oder 3D wie im Spiel, V bzw. „Iso/3D“, gemerkt; ⟲ ⟳ bzw. `,` `.` drehen,
  in 3D gehalten stufenlos, Umschalt + Mausrad neigt, zwei Finger drehen; die Draufsicht 2D gibt es nicht mehr):
  Werkzeuge Hand, Wählen, Löschen; **Haus** (rechts den Haustyp wählen: Zufällig nach Lage, Altbau, Mietshaus, Klinker, Fachwerk, Neubau,
  Plattenbau 5 oder 10 Geschosse, Stadtvilla, Reihenhäuser, Holzhaus, Gehöft; Wohn- und Gewerbebauten der Spielerstadt; Wolkenkratzer und
  Bürogebäude ([feste-karten.md](feste-karten.md)); gewähltes Haus: Typ im Inspektor ändern; nur Aussehen),
  Fabrik, Halle, Wachturm; Lok, Waggon, Kesselwagen, Bahnsteig, Bahnhof, Gleis (ziehen wie eine Straße);
  Straße und Feldweg (ziehen), **Bürgersteig** (ziehen; rastet an der Kante von Straßen und an anderen Bürgersteigen ein, Inspektor: Breite),
  **Platz** (graue Pflasterfläche 64 × 64 px = ein Feld, im 32-px-Raster; Ziehen malt lückenlos weitere; Inspektor: Breite, Höhe in halben Feldern, Drehen in 15°-Schritten),
  Park, **Feld** (Acker oder Weide; Inspektor: Breite, Höhe, Drehen in 15°-Schritten,
  „Frucht“ schaltet Weizen → junge Saat → gepflügt → Raps → Weide weiter, neue Felder übernehmen die zuletzt gewählte),
  Baum (ziehen malt eine Reihe), Wald, Fels, Auto; **Gelände: Heben, Senken, Glätten, Ebnen** (Pinsel); **Fluss: Fluss** (ziehen gräbt ein Flussbett mit Ufern wie der Generator),
  **Furt** (auf den Fluss tippen, hebt das Bett auf seichtes Wasser), **Brücke** (von Ufer zu Ufer ziehen, Enden rasten an Straßen ein; Inspektor zeigt Länge);
  Startpunkt Blau/Rot und Konfliktzone verschieben; **Kiste** (Versorgungskiste setzen, der Inspektor zeigt den Abstand zu beiden Starts).
  **Vorschau:** Mit der Maus zeigt der Editor vor dem Klick halb durchsichtig, was das Werkzeug setzen würde, genau dort, wo es landet
  (Raster, an Gleisen ausgerichtet), mit gestricheltem Fußabdruck, Gebäude als gemaltes Bild. Ziehwerkzeuge zeigen den eingerasteten Startpunkt.
  Bürgersteige und Plätze sind nur Boden (`town.walks`, `town.plazas`, je höchstens 2000; ältere Karten haben keine): Einheiten fahren darüber, die Stadt baut darüber.
  **Platz:** Gebäude, Zugteile, Deko, Autos, Bäume, Wald, Felsen und Kisten gehen nur auf freien Platz (kein Überlappen); die Vorschau
  zeigt belegten Platz rot, Setzen, Verschieben, Drehen, Vergrößern und Kopieren dorthin unterbleibt („Kein Platz: … im Weg“). Boden
  (Straßen, Gleise, Plätze, Felder, Parks) und Spielmarken zählen nicht; Tarnnetz und Krater dürfen über allem liegen. Zaunlinien lassen
  belegte Kacheln aus. Stapelbare Deko (Container, Paletten, Kisten, Reifen, Holz) auf ein Stück derselben Art gesetzt wird eine Lage höher.
  Ein Zugteil auf einen Zug gesetzt hängt sich an dessen Ende.
  Gewähltes Objekt: verschieben, Größe/Breite/Höhe, drehen, Art/Farbe, Kopie (neben das Original, auf freien Platz), Löschen,
  **Abwählen** (wie Esc: Auswahl weg, Werkzeug „Wählen“); Straßenenden ziehbar.
  Deko-Einzelstück: „Drehen“ im Werkzeug Deko dreht das zuletzt gesetzte Stück mit (sonst Wählen → Drehen); „Abwählen“ beendet das Setzen.
  Rückgängig/Wiederholen (60 Schritte, Strg+Z/Y), Zoom (Rad, Zwei-Finger), Verschieben (Hand, rechte Maustaste, ein Finger auf leerem Grund), Zufallskarte als Ausgangspunkt, Leer,
  Import/Export als Datei, Speichern, **Spielen**.
- **Geländepinsel:** Gedrückt halten oder ziehen; Heben/Senken mit 150 Höhe/s in der Pinselmitte (Stärke sanft ×0,45, mittel ×1, stark ×2), Glätten gleicht an die Nachbarn an,
  Ebnen zieht auf die Höhe am Startpunkt des Strichs (z. B. ein Weg über einen Hügel).
  Pinselgröße 256 …
  1536 px (Knöpfe oder `[` `]`), Kreis zeigt den Pinsel auf dem Gelände.
  Unter dem Wasserspiegel entsteht ein See, steile Hänge werden Fels.
  Eine flache Karte bekommt beim ersten Strich ein Höhenraster; „Alles eben“ entfernt es.
  Jeder Strich ist ein Rückgängig-Schritt.
  Die Statuszeile zeigt Höhe und „steil“/„unpassierbar“/„See“ unter dem Zeiger.
  2D zeigt das Gelände wie im Spiel (Kacheln, nur geänderte werden neu gezeichnet), Iso mit WebGL in 3D.
- **Ansicht:** 2D oder isometrisch (Knopf bzw. V, Drehen mit , und .). Iso nutzt den Spiel-Renderer mit einem leeren Hilfsspiel; Straßen, Parks und Bahn werden nach dem Loslassen neu gezeichnet.
- **Straßen:** Beim Ziehen rasten Start und Ende an Enden und Mittellinien anderer Straßen ein;
  wo Straßen sich kreuzen oder aufeinandertreffen, wird eine Kreuzungsfläche gezeichnet (ohne Mittellinie).
- **Gleise:** freie Strecken (`town.rails`, Liste von Linien), wie Straßen gezogen; Enden rasten an Enden und Gleisen ein.
  Wo Gleise sich treffen oder kreuzen (Abzweig, Weiche, Kreuzung), entsteht ein durchgehendes Schotterbett, damit sich Bahnhöfe bauen lassen.
  Gleise sind begehbar und nur Dekoration; Zugteile (Lok, Waggon, Kesselwagen) werden einzeln gesetzt und blockieren.
  Ältere Karten mit einer Bahnlinie (`rail`) werden beim Laden zu einer Strecke.
  Die Zufallskarte hat weiter eine Strecke quer durch die Zonenmitte.
- **Bahnhof:** Lok, Waggon und Kesselwagen setzen sich beim Tippen auf ein Gleis in Gleisrichtung (auch schräg), Waggons schließen an ein Zugteil an.
  Der **Bahnsteig** (begehbar, mit Dach auf Stützen) legt sich parallel neben das nächste Gleis.
  Das **Bahnhofsgebäude** (Satteldach, Uhrenturm, Tore; blockiert) setzt sich neben gerade, waagerechte oder senkrechte Gleise; Bahnhof lässt sich um 90° drehen.
  Gedrehte Zugteile und Bahnsteige (`angle`) lassen sich im Inspektor in 15°-Schritten drehen; gedrehte Zugteile sperren ihr umschließendes Rechteck.
  Isometrisch sind Zugteile und Bahnsteige in jeder Gleisrichtung gemalt (gedrehtes Bild in 2°-Schritten), nicht als einfache Kästen.
- **Prüfung:** Startpunkte brauchen 180 px freien Platz (auch kein Steilhang oder Wasser) und Abstand zum Rand, die Startpunkte mindestens 2500 px Abstand,
  von Start 1 müssen Zonenmitte und Start 2 erreichbar sein (Pfadsuche, Gelände eingeschlossen, Furten passierbar, Brücken offen).
  Brücken dürfen höchstens 900 px lang sein und beide Enden müssen auf festem Grund liegen.
  Ist die Karte spielbar, nennt „Prüfen“ die Zahl getrennter Zugänge zur Zone je Seite (bis „4+“) und warnt unter 2. Speichern geht immer, **Spielen** nur bei bestandener Prüfung.
