# Frontline PRD – Steuerung, Oberfläche, Karten und Editor

> Teil des PRD, Abschnitte §8, §9, §9a. Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 8. Steuerung

| Eingabe | Aktion |
|---|---|
| Linksklick / Tippen | Einheit/Gebäude wählen; **mit gewählten Einheiten: Tippen auf Boden = Gehen, auf sichtbaren Gegner = Angriff** (Standardaktion, kein Angriff-Knopf nötig); (weiter unten) |
| Linksklick halten und ziehen (Maus) | Rahmenauswahl; Shift = hinzufügen |
| Rechtsklick halten und ziehen (Maus) / Finger ziehen | **Karte verschieben** (ein kurzer Rechtsklick bleibt der Befehl Bewegen/Angreifen) |
| Zwei Finger | Zoomen (Abstand) und Karte verschieben |
| Knopf „⬚ Auswahl“ rechts (nur Touch) | **Rahmenauswahl per Finger**: danach zieht ein Finger einen Rahmen statt die Karte zu schieben, alle eigenen Einheiten darin werden gewählt; ein Rahmen je Knopfdruck, Antippen wählt wie sonst, erneut drücken oder Esc bricht ab |
| Rechtsklick | Bewegen (**Shift + Rechtsklick** = Wegpunkt anhängen, bis `BALANCE.move.maxQueue`; dezente Wegpunkt-Linie im 3D-Overlay; normaler Klick leert die Warteschlange); auf Gegner = Angreifen; Gebäude gewählt = Sammelpunkt; (weiter unten) |
| Kaserne oder Fabrikhalle gewählt | **G Sammelpunkt** (Knopf der Befehlskarte, auch per Touch, wo es keinen Rechtsklick gibt): danach Stelle auf der Karte antippen bzw. anklicken, neue Bodeneinheiten fahren dorthin; Heliport und Stellplatz haben den Knopf nicht |
| A + Linksklick | Angriffsbewegung (**Shift** = Wegpunkt anhängen); auf eine intakte Brücke = sie beschießen, bis sie einstürzt (§7, nur so greift jemand eine Brücke an) |
| S | Stopp |
| F (Einheiten gewählt) | **Formation** wechseln (seit v4.48, nach Age of Empires II): Locker → Linie → Keil → Kolonne; gilt für alle folgenden Marsch- und Angriffsbefehle (Rechtsklick/Tippen und A), ab zwei Bodeneinheiten. (weiter unten) |
| B | Baumenü (Baufahrzeug: alles, Soldaten: nur Mauer/Tor); darin E Mauer, R Tor, T Mörser, Z Flugabwehr, C Phalanx, F Gefechtsturm, X Bohrer · FOBs baut das FOB-Fahrzeug (D) |
| Mörser gewählt | G Ziel wählen (oder Rechtsklick auf die Karte) · C Ziel löschen |
| Bohrer gewählt | G aktivieren |
| Jets mit Luft-Luft-Waffe gewählt | **Q Bereitschaft** an/aus (Alarmrotte, §15): startbereite Jets starten von selbst gegen feindliche Luftfahrzeuge am Fliegerhorst |
| Transportfahrzeuge | Infanterie wählen + **I** (Einsteigen, dann Fahrzeug antippen) oder Rechtsklick auf LKW / Baufahrzeug / Schützenpanzer / Hubschrauber = einsteigen · Fahrzeug wählen + **O** und Zielpunkt = absetzen · Transporthubschrauber: L/U/T wie LKW |
| Versorgungskisten | Infanterie wählen + Rechtsklick/Tippen auf eine Kiste = holen (der nächste trägt, die übrigen begleiten) · Träger + Rechtsklick auf eigene FOB = dorthin bringen · **K** = Kiste ablegen |
| Häuserkampf | Infanterie wählen + Rechtsklick/Tippen auf ein Haus der Stadt (oder **I**, dann Haus antippen) = besetzen · (weiter unten) |
| Hauptstadt gewählt | Ausbildung: Q Schütze · W PAK · T Scharfschütze · E LKW · R Baufahrzeug · B FOB-Fahrzeug · A SPz · S KPz · D Little Bird · F Transporter · (weiter unten) |
| FOB-Fahrzeug gewählt | **D Aufbauen**: wird an seiner Stelle sofort zur FOB (§4) |
| LKW gewählt | L Laden · U Entladen · T Pendeln (Start: FOB oder Werk mit Ausgangslager, dann Ziel-FOB) · (weiter unten) |
| Entf | Gebäude abreißen |
| Esc | Abbrechen / Auswahl aufheben |
| Strg+0–9 / 0–9 | Gruppe speichern / wählen (2× = Kamera hin) |
| Rechte Maustaste/Finger ziehen, Pfeiltasten, Bildschirmrand (10 px am Fensterrand, auch über Statusleiste und Bedienfeldern) | Kamera bewegen |
| Mausrad | Zoom |
| Ansicht | Spiel und Editor zeigen die Karte nur in 3D (three.js, WebGL2); kein Wechsel, Taste V frei. Ohne WebGL2 erscheint statt des Menüs die Meldung „3D-Grafik nicht verfügbar“ mit Hinweisen (Browser aktualisieren, Hardwarebeschleunigung, Schutzmodi) |
| `,` / `.` / Knöpfe ⟲ ⟳ | `,` / `.` gedrückt halten = stufenlos drehen (90° je Sekunde), zwei Finger drehen die Karte mit, die Knöpfe drehen um 90° |
| Mittlere Maustaste oder Alt + rechte Maustaste ziehen | Links/rechts dreht die Karte um die Bildmitte (≈ 0,34° je Pixel), hoch/runter neigt den Blick (hoch = steiler), wie zwei Finger am Touchgerät |
| Umschalt + Mausrad | Blick neigen von 30° bis 60° (steiler); Körper in echten Maßen, Höhen nicht gestreckt (Paket „Echte Höhen“); Drehung und Neigung merkt der Spielstand |
| Perspektive | Die Kamera sieht mit leichter Perspektive (Bildwinkel `BALANCE.camera3d.fov`, 20°): Nahes größer, Fernes kleiner, Kanten laufen zusammen; auf Höhe der Bildmitte gilt der Zoom. `?fov=0` parallel wie früher |
| Leertaste / H | Kamera auf Auswahl / Hauptstadt |
| P | Pause; `+` / `-` Spielgeschwindigkeit 1×–3× |
| F2 / Lautsprecher-Knopf oben | Ton an/aus (wird gemerkt, §14) |
| F4 / Knopf „✈ Luftschlag“ rechts | Luftschlag: Ziel oder Punkt anklicken, startbereite Jets mit Bodenwaffen fliegen hin und landen danach (§15 „Luftschlag“) |
| F3 | Messanzeige an/aus: Bildrate, Bildzeit, Zeit je Ebene, Eingabeverzögerung (wird gemerkt; `?perf=1` startet damit, §9 „Messanzeige“) |
| F1 / ? | Hilfe |
| Minimap | Linksklick = Kamera, Rechtsklick = Bewegen |

- **Linksklick / Tippen:** LKW/Transporter/Baufahrzeug auf eigene Gebäude: **Maus = Gebäude wählen** (Befehl per Rechtsklick), **Touch = Befehl** (es gibt keinen Rechtsklick);
  Doppelklick = alle dieses Typs im Bild; Esc = abwählen
- **Rechtsklick:** LKW auf eigene FOB = laden (leer) bzw. entladen; Baufahrzeug/Infanterie auf eigene Baustelle = dort bauen; Baufahrzeug auf beschädigtes eigenes Gebäude = reparieren;
  Baufahrzeug auf eingestürzte Brücke = wieder aufbauen (200 Geld)
- **F (Einheiten gewählt):** Reihenfolge: Kampfpanzer vorn, dann Schützenpanzer, Infanterie (Schütze, PAK), Scharfschützen, unbewaffnete Fahrzeuge (LKW, Baufahrzeug) hinten; Linie:
  Panzer in der Mitte, Infanterie an den Flügeln (bis 10 je Reihe); Keil: gefüllter Keil mit der Spitze am Ziel; Kolonne: einzeln, ab 9 Einheiten zu zweit.
  Abstand 26–44 px (nach der größten Einheit).
  Die Gruppe marschiert **geschlossen**: Grundtempo ist das der langsamsten Bodeneinheit, wer mehr als 16 px vor dem Nachzügler liegt, bremst (bis 10 %),
  wer mehr als 80 px hinter dem Mittel liegt, holt mit eigenem Tempo auf; ein festgefahrenes Mitglied (3 s ohne Fortschritt) hält niemanden auf.
  Am Ziel rückt jeder genau auf seinen Platz.
  Hubschrauber fliegen locker hinter der Formation und bremsen sie nicht.
  Die Zielmarke zeigt kurz die Plätze.
  `BALANCE.formation`, `js/game/formation.js`
- **Häuserkampf:** Klick auf eigenes besetztes Haus = Besatzung wählen · **O** = Raus · Rechtsklick auf gegnerisch besetztes Haus = angreifen · **X** = Stürmen (dann gegnerisches Haus antippen) ·
  Besatzung gewählt: **Z** Sandsäcke, **N** MG-Nest, **W** Stacheldraht
- **Hauptstadt gewählt:** G AH-64 · Z Flakpanzer · N SAM-Startrampe · L Flakpanzer Gepard · O Panzerhaubitze · X Bagger · C Kommandeur (einmalig) ·
  **U Forschung** (wenn eingeschaltet): öffnet das Forschungsmenü (auch Knopf „🔬 Forschung“ rechts oben; Regeln in §7 „Forschung“):
  Antippen einer Forschung zeigt Wirkung, Preis und Voraussetzung, „Erforschen“ bzw. „Einreihen“ startet, ✕ in der Warteschlange bricht ab (Geld zurück), Esc schließt
- **Scharfschütze gewählt:** X Hinlegen/Aufstehen · O Beobachten/Feuer frei (§ Einheiten „Liegen und Beobachten“)
- **LKW gewählt:** Ladung Q Gemischt (alle drei Sorten; alle drei Sorten-Knöpfe leuchten mit; nochmaliges Drücken schaltet auf Munition + Treibstoff) /
  W Baumaterial / E Munition / R Treibstoff als Umschalter: jede Taste schaltet nur ihre Sorte an oder ab,
  ohne die anderen zu ändern (z. B. E + R: Munition und Treibstoff, je zur Hälfte geladen; die Art heißt `bm+mun`, `bm+fuel` oder `mun+fuel`)

## 9. Oberfläche

- Oben: Summe aller FOB-Lager und Geld mit Netto-Rate/s (rot bei Verlust),
  Punkte Blau/Rot mit Balken (klassisch; Eroberung: Tickets je Team mit Balken und Flaggenzahl, dazu die Leiste A bis P in der Farbe der Besitzer, [eroberung.md](eroberung.md)),
  Zonenstatus mit Geld/s und Einheitenzahl (Zone, Hot Zone; klassisch), Hot-Zone-Anzeige,
  Spielzeit, Geschwindigkeit.
- **Minimap in der Iso-Ansicht (Paket „Minimap isometrisch“):** Sie ist dann wie das Spielfeld gedreht und in der Höhe gestaucht (Raute 2 : 1,
  auch nach ⟲/⟳): Bildschirm rechts = Minimap rechts, der Kamerarahmen ist ein gerades Rechteck, Antippen setzt die Kamera auf den Punkt
  unter dem Finger. Box 228 × 114 px, auf dem Handy quer 138 × 69 px; in 2D genordet und quadratisch wie bisher.
- Unten links Minimap, Mitte Auswahlinfo (FOB: Lager; LKW: Ladung und Ladungsart; Einheiten: Munition/Treibstoff;
  Eroberung: bei Gebäuden, die Bodeneinheiten ausbilden, die Auswahl „Neue Einheiten erscheinen“),
  rechts Befehlskarte mit Kosten und Tastenkürzeln (nicht bezahlbare Buttons ausgegraut mit Grund).
- **Eroberung** ([eroberung.md](eroberung.md)): Die Minimap zeigt die Flaggengebiete in der Farbe ihres Besitzers und die Viertelgrenzen, in Rot, solange das Viertel für das eigene Team gesperrt ist.
- **Telefon quer** (Bildschirmhöhe ≤ 520 px, z. B. Pixel 8a mit 915 × 412 CSS-px): kompakte Oberfläche, damit das Spielfeld sichtbar bleibt.
  Kopfleiste 36 px (statt 44–68 px, Wertungszeile der Zone entfällt), unten nur ≈ 110 px statt 190 px: Minimap 100 px, Auswahl (scrollbar, 60 px hoch; vorher 108 px),
  Befehlskarte mit Spalten à 50 × 48 px (Touch-Ziele; Tastenkürzel ausgeblendet), wischbar (Wischleiste, seit v5.182): Ausbildung eines Gebäudes in der oberen
  Zeile, die übrigen Aktionen (Baumodus, Abreißen, Abbruch, Abwählen …) darunter; beide Zeilen wischen gemeinsam, Schatten am Rand zeigt Inhalt dahinter.
  Ein Wischen zählt nicht als Tippen (Klick nur ohne Bewegung).
  Die Karte liegt links neben der rechten Knopfspalte (Stadt, Forschung, Wirtschaft, Bauer, Auswahl nur auf Touch, Luftschlag), die sich nicht überdeckt.
  Der Knopf „▾“ neben der Minimap klappt Auswahl und Befehle ein (nur die Minimap
  bleibt, Zustand wird gemerkt, `localStorage` `frontline-hud-fold`). Die Kamera zentriert Ziele (Spielstart, Minimap-Klick, Meldung antippen, Taste für Basis) in der
  vom HUD nicht verdeckten Mitte (`camera.insetTop/insetBottom`). In 2D lässt sich die Karte so weit schieben, dass ihr unterer Rand über der Leiste unten
  (Minimap, Infofeld, Befehle) und ihr oberer Rand unter der Kopfleiste liegt:
  auch der Streifen dahinter ist erreichbar (bauen, antippen). Tooltips der Befehlstasten gibt es nur mit Maus (Hover), nicht auf Touch.
  Tablet (Lenovo Tab M11, iPad Air) und Desktop behalten das bisherige Layout; auf Touch-Geräten (ohne Maus) sind Infofeld und Befehlskarte
  wischbar hoch/runter und links/rechts, wenn ihr Inhalt nicht hineinpasst, und unten bleibt Platz für den Home-Balken (`safe-area-inset-bottom`).
- Auf der Karte: Munitions-/Treibstoffbalken bei gewählten Einheiten, Warnzeichen bei Einheiten ohne Munition,
  Route gewählter LKW als gestrichelte Linie mit Pfeil, Bauradius gewählter FOBs als gestrichelter Kreis.
- **Aussehen der Anzeigen auf der Karte** (`js/render/marks.js`; nur Bild, eine Gruppe nach der anderen):
  Jede Anzeige hat einen dunklen Saum unter der hellen Linie, damit sie auf Gras, Sand, Schnee, Wasser und bei Nacht gleich gut lesbar ist; Größe auf dem Bildschirm und Farben wie bisher.
  Häufige Anzeigen werden je Größe und Maßstab einmal gemalt und nur kopiert (flüssig auch mit 100 gewählten Einheiten).
  **Auswahl:** gewählte Einheiten und Kisten tragen einen weißen Ring mit vier kräftigen Bögen auf den Diagonalen (Iso: oben, unten, links, rechts) und einem zarten hellen Schein innen;
  Gebäude und Häuser einen feinen Rahmen mit kräftigen Eckwinkeln.
  Überfahrene Objekte zeigen einen halb durchsichtigen Ring aus zwölf Strichen bzw. nur dünnere Eckwinkel.
  Der aufgezogene Auswahlrahmen ist goldgelb mit dunklem Saum, leicht getönter Fläche und hellen Eckwinkeln.
  Im Iso liegen Ring und Rahmen auf dem Boden (jede Drehung, folgen dem Gelände).
  **Über den Einheiten**: Lebens-, Munitions- und Treibstoffbalken liegen auf einer gemeinsamen dunklen Platte mit 1 px Rand, der leere Teil ist dunkelgrau, die Füllung hat oben eine helle Glanzkante,
  der Lebensbalken Viertelmarken; die LKW-Ladung ist ein Balken in gleicher Art mit den Sorten nebeneinander.
  Das Heilkreuz ist grün mit weißem Rand, der Kommandeursstern golden mit geschliffenen Zacken und dunklem Saum,
  das Zeichen „ohne Munition“ ein rotes Warndreieck mit weißem Ausrufezeichen (statt eines roten „!“).
  Stern, Kreuz und Dreieck sind einmal gemalte Bilder.
  **Befehle**: Das Wegziel ist ein hellgrüner Ring mit dunklem Saum, der wächst und verblasst, während vier Winkel zur Mitte laufen; Formationsplätze sind kleine grüne Punkte mit dunklem Rand.
  Sammelpunkt und Routen gewählter LKW sind gestrichelte Goldlinien über einem dunklen Saum;
  am Sammelpunkt steht ein Ring am Boden und eine aufrechte Fahne mit goldenem Schwalbenschwanz-Wimpel (Iso aufrecht in jeder Drehung), die Route endet in einer Pfeilspitze mit dunklem Rand.
- Meldungen (z. B. „Einheit bereit“, „Basis wird angegriffen“, „Einheiten ohne Munition“, „Route unterbrochen“).
- Nebel des Krieges: Unerkundet schwarz, erkundet abgedunkelt, gegnerische Einheiten nur in Sicht. Mit Gelände verdecken Kämme die Sicht (§7).
  **Aussehen:** Unerforschtes liegt unter einer dunklen Wolkendecke, deren hellere und dunklere Flecken langsam ziehen; Erkundetes ist kühl blau abgedunkelt;
  am Rand des Unerforschten ein schmaler heller Wolkensaum.
  Die Ränder sind glatt statt treppig (die Sicht wird je 64-px-Zelle weichgezeichnet und im Shader wieder schmal gezogen;
  Sicht und Erkundet getrennt, damit am Rand zum Unerforschten kein Streifen „erkundet“ entsteht).
  Die Ansicht 3D legt den Nebel auf das Höhennetz (`js/render3d/fog3d.js`).
  Die Minimap zeigt den Nebel weich, aber ohne Wolken.
  Gerechnet wird nur, wenn sich der Nebel ändert (alle 0,25 s Spielzeit).
  Nur Bild, die Sichtregeln sind unverändert.
- Häuserkampf (§7): besetzte Häuser tragen ein Schild in Teamfarbe mit Besatzung/Plätzen und darunter den Zustand (eigene immer, gegnerische in Sicht); gewählte Besatzer zeigen einen Rahmen ums Haus;
  eingestürzte Häuser sind Schutthaufen (Iso mit Mauerrest und Brocken).
  Die Auswahl zeigt Haus, Plätze und Zustand.
- Versorgungskisten (§7): olivgrüne Holzkisten mit Rahmenleisten, zwei Spanngurten, gelber Plombe und hellem Aufdruck (§7 „Kleinkram der Karte“);
  am Boden mit gelbem Schimmer, auf dem Rücken des Trägers kleiner, eingelagert in Reihen im FOB-Hof; Minimap: gelbe Quadrate (Lagebild).
  Die Auswahl eines Trägers zeigt „Trägt eine Versorgungskiste“, die FOB-Auswahl ihre Kisten und das Geld daraus, die Zonenanzeige oben die Zahl eigener Kisten.
- **Sichtbarer Schaden** (rein optisch, blockiert weder Wege noch Sicht): Teamgebäude und Häuser unter 60 % Leben rauchen, unter 30 % brennen sie;
  Fahrzeuge und Hubschrauber rauchen unter 50 % und brennen unter 15 %.
  Zerstörte Fahrzeuge und Hubschrauber hinterlassen ein ausgebranntes **Wrack** (Iso und seit v5.34 auch 2D: das verkohlte 3D-Modell mit Schatten,
  ohne Modell eine dunkle Wanne mit verdrehtem Turm) mit Brandfleck, zerstörte Gebäude **verkohlte Trümmer** mit großem Brandfleck (Mauern und Tore nur einen Schutthaufen; abgerissene Gebäude nichts;
  ein Neubau räumt die Trümmer weg); Wracks rauchen 60 s, die ersten 20 s brennen sie.
  Mörsereinschläge hinterlassen **Krater**.
  Wracks bleiben 240 s (höchstens 80), Krater 180 s (höchstens 150), beide blassen die letzten 30 s aus (`BALANCE.scars`, `js/game/scars.js`).
  Ein Team sieht eine Narbe erst, wenn ihre Stelle einmal in seiner Sicht lag; Rauch und Feuer nur in Sicht (eigene immer).
  Rauch und Feuer sind gezeichnet (keine Bilder) und laufen in Echtzeit.
- **Aussehen der Effekte** (`js/render/fx.js`; nur Bild): **Explosionen** mit Lichtblitz, Feuerball aus beleuchteten Flammenwolken (heiß weiß-gelb, abkühlend orange bis dunkelrot), dunkler Rauchwolke,
  Druckring am Boden, Funken und (ab mittlerer Größe) Brocken; in Iso steigt der Feuerball auf, Funken und Brocken fliegen im Bogen, am Boden ein Feuerschein.
  Drei Größen: Treffer, Einschlag, Gebäude.
  **Leuchtspuren** als glühender Kopf mit Schweif, Flugabwehr rötlich; Kanonen als dicker Leuchtkopf, Panzerfaust, Raketen und Lenkwaffen mit Feuerstrahl und weißer Rauchspur.
  **Mündungsfeuer** als Flammenstern in Schussrichtung (Mörser nach oben).
  **Mörsergranaten** fliegen mit Rauchspur, in Iso im Bogen, in 2D mit Schatten; am Ziel ein gestrichelter Ring mit Kreuz (in Iso am Boden).
  **Abfangen** (Phalanx) als dunkle Flakwolke mit Blitz und Splittern in der Luft.
  **Rauch** aus weichen, von links oben beleuchteten Schwaden, **Feuer** mit flackernden Flammenzungen, Lichtschein und Funken.
  **Krater** mit Rußhof, Erdwall mit Lappen, dunkler Mulde mit heller Innenwand und Erdbrocken; große Brandflecken mit Rußstrahlen und Asche.
  **Trümmer** (zerstörte Teamgebäude verkohlt, eingestürzte Stadthäuser staubig in ihren Wandfarben):
  Schutthügel mit Brocken, eine stehende, abgebrochene Mauerecke, Platten und Balken, in Iso als Körper.
  **Nebelwand** als dichte, helle Wolke, die sich am Ort wälzt; eigene **Minen** als olivgrüne Panzerminen.
  Weiche Flecken sind einmal gemalte kleine Bilder, damit viele Effekte gleichzeitig flüssig bleiben.
- **Tiere** (rein optisch, keine Ziele, blockieren nichts): 4 Rudelpaare (punktsymmetrisch, außerhalb der Zone, fern der Starts),
  Rehe (3–5 je Rudel; braun mit hellem Spiegel, Hals und Ohren, beim Grasen mit gesenktem Kopf) und Wildschweine (2–4; dunkel, gedrungen, mit Borstenkamm, Rüssel und Hauern).
  Sie grasen, gehen ein paar Schritte (26 px/s) und ziehen alle 16–34 s 220–480 px weiter (nur über offenen Boden, nie in die Zone); Zurückgebliebene traben hinterher.
  Kommt eine Einheit näher als 180 px (Infanterie), 320 px (Fahrzeug) oder 280 px (Hubschrauber) oder knallt es in 380 px,
  flieht das **ganze Rudel** im Galopp (Reh 170, Wildschwein 130 px/s) 350–520 px weit und grast danach wieder.
  Sichtbar nur in Sicht (nicht im erkundeten Nebel): wer Tiere aus dem Nebel fliehen sieht, ahnt, wo der Gegner fährt.
  Seit v5.28 als kleine 3D-Modelle gemalt wie die Soldaten (Iso in 8 Richtungen, 2D dasselbe Modell von oben, `js/render/nature.js`):
  Gehbild nach zurückgelegtem Weg, auf der Flucht Galopp, beim Äsen meist mit gesenktem Kopf; jedes dritte Reh ist ein Bock mit Geweih.
  `BALANCE.animals`, `js/game/animals.js`, eigener Zufall je Seed.
- Platzierungsvorschau grün/rot mit Bauradien aller eigenen FOBs.
- **Endbildschirm**: Sieg oder Niederlage, Spielzeit und Siegpunkte (Eroberung: Tickets, [eroberung.md](eroberung.md)),
  darunter eine Tabelle mit allen Teams nebeneinander (das eigene Team hervorgehoben): Einheiten ausgebildet, Einheiten verloren, Abschüsse, Gebäude zerstört,
  Gebäude verloren (Mauern und Tore zählen nicht), höchste Armeegröße (lebende Einheiten, einmal je Sekunde gemessen), Geld aus Prämien, Munition und Treibstoff verbraucht.
  Ausgebildet zählt nur, was eine Ausbildung fertigstellt (Hauptstadt, Kaserne, Fabrikhalle, Heliport); Startarmee und kostenloser Nachschub zählen nicht.
  Die Zähler stehen je Team in `stats` (`js/game/game.js`, `newStats`) und sind reine Anzeige.
  Spielstände vor v5.65 laden mit Nullen.
- **Ansicht 3D** (three.js, `js/render3d/`; seit Paket „Alte Maler entfernen“ die einzige, die gemalte Iso-Ansicht gibt es nicht mehr):
  Boden mit Gelände, Gebäude, Bäume und Fahrzeuge als Körper mit Schatten, Hubschrauber schweben.
  Eigene Modelle (Aussehen wie früher gemalt): Gebäude der Spielerstädte (§15), Werke und Kraftwerk, Militärgebäude (§5 „Aussehen“),
  Flughafen, Häuser, Hallen, Fabriken und Züge der Karte (§7) und alle Einheiten (§6 „Aussehen“).
  Bäume, Büsche, Felsen und Tiere sind seit v5.28 gemalt (§7 „Natur“); Wachturm, geparkte Autos, Parkbänke und Versorgungskisten seit v5.43 (§7 „Kleinkram der Karte“),
  damit gibt es keine Bilddateien mehr; Äcker und Weiden mit Zaun, Gatter und Ballen seit v5.44 scharf (§7 „Felder und Weiden (Aussehen)“);
  die **Hauptstadt** (erste FOB) als **Regierungsviertel** (2D und Iso): In der Mitte steht auf dem Fußabdruck das **Regierungsgebäude** (`js/render/cityhall.js`),
  ein klassizistischer Kuppelbau auf einem Platz mit Rand in Teamfarbe: Terrasse mit Freitreppen an allen vier Seiten, heller Hauptbau mit Rundbogenfenstern und Bannern in Teamfarbe,
  an jeder Seite ein Säulenportikus mit Dreiecksgiebel und Wappen in Teamfarbe, Gesims und Balustrade, vier Eckfahnen, hoher Tambour mit Säulenkranz, weiße Kuppel mit goldenen Rippen und Laterne,
  darüber der Mast mit der großen Fahne (weit herausgezoomt größer).
  Vierfach symmetrisch: isometrisch für jede Drehung dasselbe Bild.
  Ringsum füllt das **Viertel** (`js/render/govquarter.js`) genau die Stadtzellen, die um die Hauptstadt gesperrt sind (§15, 64 px Rand, auf das Zellraster gerundet):
  Rasen mit Hecke und Bordstein, vier Prachtstraßen mit Laternen und Bannern in Teamfarbe, Blumenbeete am Platz;
  an der Ecke, an der der Landweg ankommt, die Zufahrt mit Obelisk im Rondell, Wache, Schilderhaus mit Schranke und drei Fahnen;
  ein klassisches Ministerium mit Walmdach und ein modernes Ministerium mit Fensterbändern und Band in Teamfarbe; ein Park mit Springbrunnen, Bänken und Blumenring;
  Parkplätze mit Dienstwagen auf der Seite zur Straße; Alleebäume.
  Teile mit Höhe stehen nur im Quadrat ±112 px um die Mitte (ein Mauerring der Festung kann den Rand belegen);
  steht ein anderes Gebäude im Viertel, entfällt dort der betroffene Teil (Ecke oder Seite), der Rasen bleibt.
  Für Team Rot ist die Anlage um 180° gedreht (punktsymmetrische Karte).
  Isometrisch stimmt das Viertel bei jeder Drehung mit der 2D-Ansicht überein und ist in acht Gruppen mit eigener Tiefe sortiert, damit Einheiten im Viertel richtig davor oder dahinter stehen.
  Winter: Schnee auf Rasen, Wegen und Dächern, Brunnen gefroren.
  Schaden dunkelt das Regierungsgebäude ab, zerstört bleibt wie bei allen Gebäuden Schutt.
  Nur Bild: Wege, Auswahl und Treffer gelten weiter nur für den Fußabdruck der Hauptstadt (3 × 3 Kacheln), Einheiten fahren durch das Viertel.
  Alle Teile als Bilder je Maßstab zwischengespeichert; unter Zoom 0,42 ohne Fenster, Säulen, Laternen und Bänke (Leistung).
  Die Zeichnung ist pro Gebäudeart durch Sprites ersetzbar (`spriteOverrides` in `js/render/isobuild.js`).
- **Grafik (Iso):** Einheiten seit v5.27 gemalte 3D-Modelle (§6 „Aussehen“, `js/render/unitpaint.js`);
  die früheren vorgerenderten Bilder (`assets/iso/vehicles/`, `assets/iso/units/`, `tools/gen-troops.mjs`, `js/render/isodata.js`) entfallen.
  Der **Wachturm** und die Autos sind seit v5.43 gemalt (§7 „Kleinkram der Karte“);
  ihre Bilder (`assets/iso/`) und Werkzeuge (`tools/render-models`, `tools/gen-cars.mjs`) entfallen, Frontline hat außer den App-Symbolen keine Bilddateien mehr.
- **Wetter** (§7): oben neben der Uhr ein Symbol (Sonne, Regenwolke, Schneeflocke) mit Jahreszeit und Wetter (Tablet und PC; Telefon nur das Symbol);
  Antippen meldet die Wirkung („Winter, Schnee: Sicht −20 %, Fahrzeuge −20 %“).
  Regen und Schnee liegen über der Karte (unter Lebensbalken und Hinweisen), Herbst- und Winterfarben gelten in 2D, Iso und auf der Minimap.
- **Fluss** (§7): Brücken aus Beton mit Fahrbahn, Bordsteinen, Geländer,
  Laternen und Pfeilern aus runden Stützen (Iso als 3D-Körper auf Fahrbahnhöhe, Aussehen seit v5.31 siehe §7 „Straßen, Gleise, Brücken“);
  beschädigt mit Brandflecken und Lebensbalken, eingestürzt nur noch Stümpfe mit gezackten Kanten und Trümmern im Wasser, im Wiederaufbau ein Holzgerüst mit Fortschritt.
  Furten zeigen helleres, seichtes Wasser und rot-weiße Pfosten.
  Minimap: Brücken als helle Striche, eingestürzte rot gestrichelt.
- **Forschung** (§7): Knopf „🔬 Forschung“ rechts oben (unter „Stadt“) öffnet das Forschungsmenü mit dem ganzen Baum.
  Die Auswahl der Hauptstadt zeigt „Stufe n von 3“ mit den erforschten Verbesserungen und die laufende Forschung mit Fortschrittsbalken; der Knopf „Forschung“ leuchtet, solange sie läuft.
  Gesperrte Einheiten sind ausgegraut mit Grund.
- Hilfe (F1) listet alle Tasten, auch V und Drehen.
- **Vollbild**: Das Manifest steht auf `display: fullscreen`, die installierte App läuft also ohne Status- und Navigationsleiste.
  Im Browser-Tab (oder solange Android das geänderte Manifest einer schon installierten App noch nicht übernommen hat)
  gibt es im Start- und im Pausenmenü den Schalter „Vollbild An/Aus“ (Fullscreen API);
  läuft die App schon per Manifest im Vollbild, ist er ausgeblendet.
  Zurück-Geste bzw. Esc beendet das Vollbild des Browsers.
  Am Rand mit Kameraloch (Pixel 8a quer) rückt das HUD um `env(safe-area-inset-left/right)` ein, das Spielfeld bleibt randlos.
- **Messanzeige** (F3, Pausenmenü „Messanzeige“ An/Aus oder `?perf=1`, `js/ui/perfmeter.js`): kleines Textfeld oben links unter der Kopfleiste, nur Anzeige.
  Zeigt Bildrate und Bildzeit (Mittel und langsamstes Bild der letzten 2 s), Simulationszeit je Bild und Schritte,
  Zeichenzeit gesamt und je Ebene (2D: Boden, Objekte, Effekte, Nebel, Wetter, Balken, Anzeigen; Iso zusätzlich Markierungen, Sortierung, Schatten, Flieger, Schilder; Rest als „Minimap, HUD“),
  die Eingabeverzögerung (von Tippen oder Taste bis zum Beginn des nächsten Bildes, Mittel und Höchstwert der letzten 10 Eingaben), die Zahl lebender Einheiten und Gebäude sowie Ansicht,
  Pixeldichte und Canvas-Größe.
  Aktualisiert höchstens 4× je s. Aus heißt: keine Messung, keine Kosten.
  Der Zustand steht im Browser (`localStorage` `frontline-perf`).
  Zweck: Ruckeln und träge Befehle auf dem eigenen Gerät einordnen.
- **Version im Startmenü** (Paket „Version anzeigen“): Ganz unten steht „Version v5.x“ (`GAME_VERSION` aus `js/version.js`, setzt
  `npm run release`). So sieht man nach einem Push, ob der Deploy (GitHub Actions) durch ist; der Service Worker lädt online immer neu.
- **Bildauflösung** (Startmenü und Pausenmenü, `?lowres=1`, gemerkt unter `frontline-lowres`, `js/ui/menu/prefs.js`, `start-html.js`, `pause.js`):
  „Scharf“ (Standard) zeichnet mit der Pixeldichte des Geräts, höchstens 2× (Spielfeld, Boden und Minimap); „Leistung“ mit 1× Pixel schont schwache Geräte auf Kosten der Schärfe.
  Im Pausenmenü wirkt der Schalter sofort (`setMaxDpr` in `js/render/layers/core.js` und `minimap.js`).
  Reine Darstellung: nicht Teil der Partie und nicht im Spielstand.
  In der Ansicht 3D gilt zusätzlich ein Pixelbudget (`PIXEL_BUDGET_3D` in `js/render/layers/consts.js`, 1,6 Mio. Gerätepixel; iPad Air zeichnet damit 1,25×): große Bildschirme
  mit hoher Pixeldichte (Tablets) zeichnen mit entsprechend kleinerer Pixeldichte (mindestens 1×), Handys bleiben unverändert.
- **Schatten (3D)** (Pausenmenü, nur wenn die Ansicht 3D möglich ist, `?shadows=off|mid|high`, gemerkt unter `frontline-schatten3d`,
  `js/ui/menu/prefs.js`, `pause.js`, Werte `BALANCE.shadows3d`): In der Ansicht 3D werfen Fahrzeuge und Luftfahrzeuge echte
  Schatten aufs Gelände, auch am Hang (Sonne aus derselben Richtung wie das Bodenlicht, `js/render3d/sun3d.js`). Die Sonne steht fest in der
  Welt (bei Drehung 0 von rechts oben): Wer die Karte dreht, sieht Licht und Schatten mit ihr wandern, auch die gemalten Schatten der Stufe „Aus“. „Hoch“ (Standard am
  Rechner) mit feinerer, weicherer Schattenkarte, „Mittel“ (Standard auf Handys) gröber, „Aus“ malt die Schatten wie in Iso. Bäume
  stehen in der Ansicht 3D als 3D-Modelle (Laubbaum, Birke, Fichte, Kiefer; Herbstlaub, im Winter kahl bzw. verschneit, `trees3d.js`)
  und werfen ebenfalls echte Schatten, ebenso Soldaten (seit Paket „Rest nach 3D“), Gebäude, Büsche, Felsen und Props.
  Bäume und Gebäude werfen dabei mit ihrer groben Form (spart Dreiecke in der Schattenkarte, sieht man am Schatten nicht).
  Auf „Mittel“ werfen Parkbänke, Heuballen, Versorgungskisten und Farne keinen 3D-Schatten (`BALANCE.shadows3d.noCast`); Bänke, Ballen
  und Kisten bekommen dann den gemalten Fußschatten wie bei „Aus“, damit sie nicht schweben. Steht das Bild
  still und ist keine Einheit, kein Wrack, kein Tier und keine Kiste zu sehen, wird die Schattenkarte nicht neu gezeichnet.
  Wirkt sofort; reine Darstellung, nicht im Spielstand.
- **Lichter (3D)** (`js/render3d/lights3d.js`, Werte `BALANCE.lights3d`): Abends und nachts leuchten in der Ansicht 3D Fenster, Laternen
  und Lichtflecken der Häuser über der Lichtstimmung. **Mündungsfeuer als Licht:** Jeder Schuss (Kanone, Gewehr und MG, Flugabwehr,
  Mörser) wirft 0,1 s lang einen flackernden warmen Schein auf den Boden um den Schützen, Kanonen und Mörser größer und heller;
  nachts voll, abends 80 %, morgens 50 %, tags 30 % (`BALANCE.lights3d.flash`), höchstens 48 je Bild (die nächsten zur Bildmitte).
  Nur, wenn der Schütze sichtbar ist (eigenes Team oder in Sicht), damit kein Schein einen verdeckten Gegner verrät. Reine Darstellung.
  **Explosionen als Licht:** Jede Explosion (nicht der Staub des Baggers) blitzt orange auf und glüht 0,45 s nach; der Schein breitet sich
  dabei aus und ist bei Treffern kleiner (Größe 0,75), bei zerstörten Gebäuden größer (1,7) als bei Granaten. Gleiche Stimmungsstufen,
  Sichtregel (Einschlagsort sichtbar) und Höchstzahl wie das Mündungsfeuer (`BALANCE.lights3d.flash.boom`).
- **Grafik-Einstellungen** (Pausenmenü, nur Darstellung, je Gerät gemerkt, `js/ui/menu/prefs.js`, `pause.js`, Werte `BALANCE.graphics`, `BALANCE.detail3d`, `BALANCE.frameCap`):
  - **Detail (3D)** (`?detail=low|mid|high`, gemerkt unter `frontline-detail3d`): „Hoch“ zeigt Bäume und Büsche ab Zoom 0,55 und Gebäude (Kartenstadt,
    Stadthäuser, Werke) ab Zoom 0,5 abwärts grob, „Mittel“ ab 0,8 bzw. 0,7, „Niedrig“ immer grob (Büsche grob: ohne 3D-Beeren, Farn mit
    5 statt 9 Wedeln, kahle Sträucher im Winter mit 4 statt 7 Ruten; `BALANCE.detail3d.levels.*.bushLod`); dazu 65 % bzw. 35 % der Regentropfen,
    Schneeflocken und Spritzer und 75 % bzw. 50 % der Schwaden je Rauch- und Dampfsäule.
    „Hoch“ und „Mittel“ ziehen dunkle Umrisslinien um
    Einheiten, Gebäude, Bäume und Props (`render3d/outline3d.js`, `BALANCE.detail3d.levels.*.outline`), „Niedrig“ nicht. Wirkt sofort.
    Alle Bäume bleiben stehen (Wald ist Deckung, darf nicht verschwinden).
  - **Bildrate** (`?fps=30|60|off`, gemerkt unter `frontline-bildrate`, Werte `BALANCE.frameCap`, `js/core/loop.js` `maxFps`): höchstens
    30 oder 60 Bilder je Sekunde, „Frei“ so oft wie der Bildschirm. Standard 60 auf allen Geräten: Für ein Echtzeit-Strategiespiel reicht
    das, auf 120- bis 144-Hz-Bildschirmen schont es Grafikkarte, Lüfter und Akku. Die Schleife lässt zu frühe Frames aus und hält den Takt
    fest (Schnitt genau 60); die Simulation läuft unverändert schnell. Wirkt sofort; reine Darstellung, nicht im Spielstand.
  - **Schwache Geräte** (höchstens 4 Prozessorkerne oder 4 GB Speicher laut Browser; `?device=weak|phone|desktop` zum Prüfen): ohne
    gemerkte Wahl starten sie mit Bildauflösung „Leistung“, Schatten „Aus“ und Detail „Niedrig“; Handys (grober Zeiger) mit Schatten und
    Detail „Mittel“, Rechner mit „Hoch“. Eine gemerkte Wahl gilt immer vor der Erkennung.
- **Detailstufen beim Herauszoomen** (`js/render/layers/core.js`, Konstante `LOD_ZOOM`: 2D unter 0,8, Iso unter 0,6): Dort ist eine Infanterie-Einheit kleiner als ~10 Bildschirmpixel.
  Größere Einheiten wechseln nach ihrem Radius (Radius × Zoom unter `LOD_ZOOM` × 6); mit Mindestzoom 0,35 bleiben Panzer und schwere Fahrzeuge daher immer Modelle.
  Dann zeichnet der Renderer Bodeneinheiten als Keil in Teamfarbe mit dunklem Rand (Luftfahrzeuge als Dreieck, Richtung wie das Modell; `drawUnitSymbol` in `sprites.js`), ohne Schatten in Iso.
  Kleine Effekte entfallen (Leuchtspur, Mündungsfeuer, Rauch und Staub von Fahrzeugen und Baggern); Granaten, Explosionen und Brände bleiben.
  Lebensbalken nur für gewählte oder beschädigte Einheiten, ohne Hover.
  Der Auswahlring bleibt.
  Reine Darstellung.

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
  Plattenbau 5 oder 10 Geschosse, Stadtvilla, Reihenhäuser, Holzhaus, Gehöft; gewähltes Haus: Typ im Inspektor ändern; nur Aussehen),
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
