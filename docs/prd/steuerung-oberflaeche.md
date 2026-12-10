# Frontline PRD – Steuerung und Oberfläche

> Teil des PRD, Abschnitte §8, §9. Karten und Karteneditor (§9a): [karten-editor.md](karten-editor.md). Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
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
| F (Einheiten gewählt) | **Formation** wechseln (nach Age of Empires II): Locker → Linie → Keil → Kolonne; gilt für alle folgenden Marsch- und Angriffsbefehle (Rechtsklick/Tippen und A), ab zwei Bodeneinheiten. (weiter unten) |
| B | Baumenü (Baufahrzeug: alles, Soldaten: nur Mauer/Tor); darin E Mauer, R Tor, T Mörser, Z Flugabwehr, C Phalanx, F Gefechtsturm, X Bohrer · FOBs baut das FOB-Fahrzeug (D) |
| Mörser gewählt | G Ziel wählen (oder Rechtsklick auf die Karte) · C Ziel löschen |
| Bohrer gewählt | G aktivieren |
| Jets mit Luft-Luft-Waffe gewählt | **Q Bereitschaft** an/aus (Alarmrotte, §15): startbereite Jets starten von selbst gegen feindliche Luftfahrzeuge am Fliegerhorst |
| Transportfahrzeuge | Infanterie wählen + **I** (Einsteigen, dann Fahrzeug antippen) oder Rechtsklick auf LKW / Baufahrzeug / Schützenpanzer / Hubschrauber = einsteigen · Fahrzeug wählen + **O** und Zielpunkt = absetzen · Transporthubschrauber: L/U/T wie LKW |
| Versorgungskisten | Infanterie wählen + Rechtsklick/Tippen auf eine Kiste = holen (der nächste trägt, die übrigen begleiten) · Träger + Rechtsklick auf eigene FOB = dorthin bringen · **K** = Kiste ablegen |
| Häuserkampf | Infanterie wählen + Rechtsklick/Tippen auf ein Haus der Stadt (oder **I**, dann Haus antippen) = besetzen · (weiter unten) |
| Hauptstadt gewählt | Ausbildung: Q Schütze · W PAK · T Scharfschütze · E LKW · R Baufahrzeug · B FOB-Fahrzeug · A SPz · S KPz · D Little Bird · F Transporter · (weiter unten) |
| FOB-Fahrzeug gewählt | **D Aufbauen**: wird an seiner Stelle sofort zur FOB (§4) |
| LKW gewählt | L Laden (eigenes Hauptlager, Außenlager oder fertige FOB anklicken) · U Entladen · T Pendeln (Start: FOB oder Werk mit Ausgangslager, dann Ziel-FOB) · (weiter unten) |
| Entf | Gebäude abreißen |
| Esc | Abbrechen / Auswahl aufheben |
| Strg+0–9 / 0–9 | Gruppe speichern / wählen (2× = Kamera hin) |
| Rechte Maustaste/Finger ziehen, Pfeiltasten, Bildschirmrand (10 px am Fensterrand, auch über Statusleiste und Bedienfeldern) | Kamera bewegen |
| Mausrad | Zoom (0,35 bis 3, ganz nah bis an einzelne Häuser) |
| Ansicht | Spiel und Editor zeigen die Karte nur in 3D (three.js, WebGL2); kein Wechsel (die frühere Ansicht-Taste V wählt jetzt untätige LKW). Ohne WebGL2 erscheint statt des Menüs die Meldung „3D-Grafik nicht verfügbar“ mit Hinweisen (Browser aktualisieren, Hardwarebeschleunigung, Schutzmodi) |
| `,` / `.` / Knöpfe ⟲ ⟳ | `,` / `.` gedrückt halten = stufenlos drehen (90° je Sekunde), zwei Finger drehen die Karte mit, die Knöpfe drehen um 90° |
| Mittlere Maustaste oder Alt + rechte Maustaste ziehen | Links/rechts dreht die Karte um die Bildmitte (≈ 0,34° je Pixel), hoch/runter neigt den Blick (hoch = steiler), wie zwei Finger am Touchgerät |
| Umschalt + Mausrad | Blick neigen von 30° bis 60° (steiler); Körper in echten Maßen, Höhen nicht gestreckt (Paket „Echte Höhen“); Drehung und Neigung merkt der Spielstand |
| Perspektive | Die Kamera sieht mit leichter Perspektive (Bildwinkel `BALANCE.camera3d.fov`, 20°): Nahes größer, Fernes kleiner, Kanten laufen zusammen; auf Höhe der Bildmitte gilt der Zoom. `?fov=0` parallel wie früher |
| Leertaste / H | Kamera auf Auswahl / Hauptstadt |
| J / Knopf „🚧 Bauer“ rechts | Nächstes Baufahrzeug wählen, Kamera darauf; wiederholt = reihum |
| V / Knopf „🚚 LKW“ rechts | **Untätige LKW** (Paket „Untätige LKW“): nächsten eigenen LKW ohne Auftrag wählen, Kamera darauf; wiederholt = reihum. Der Knopf zeigt die Zahl der untätigen LKW (ohne solche blass); keiner da = Meldung „Kein untätiger LKW.“ |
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
  Befehlskarte mit Spalten à 50 × 48 px (Touch-Ziele; Tastenkürzel ausgeblendet), wischbar (Wischleiste): Ausbildung eines Gebäudes in der oberen
  Zeile, die übrigen Aktionen (Baumodus, Abreißen, Abbruch, Abwählen …) darunter; beide Zeilen wischen gemeinsam, Schatten am Rand zeigt Inhalt dahinter.
  Ein Wischen zählt nicht als Tippen (Klick nur ohne Bewegung).
  Die Karte liegt links neben der rechten Knopfspalte (Stadt, Forschung, Wirtschaft, Bauer, LKW, Auswahl nur auf Touch, Luftschlag), die sich nicht überdeckt.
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
  Zerstörte Fahrzeuge und Hubschrauber hinterlassen ein ausgebranntes **Wrack** (Iso und 2D: das verkohlte 3D-Modell mit Schatten,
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
  Bäume, Büsche, Felsen und Tiere sind gemalt (§7 „Natur“); Wachturm, geparkte Autos, Parkbänke und Versorgungskisten ebenso (§7 „Kleinkram der Karte“),
  damit gibt es keine Bilddateien mehr; Äcker und Weiden mit Zaun, Gatter und Ballen scharf (§7 „Felder und Weiden (Aussehen)“);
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
- **Grafik (Iso):** Einheiten gemalte 3D-Modelle (§6 „Aussehen“, `js/render/unitpaint.js`);
  Der **Wachturm** und die Autos sind gemalt (§7 „Kleinkram der Karte“);
  Frontline hat außer den App-Symbolen keine Bilddateien mehr.
- **Wetter** (§7): oben neben der Uhr ein Symbol (Sonne, Regenwolke, Schneeflocke) mit Jahreszeit und Wetter (Tablet und PC; Telefon nur das Symbol);
  Antippen meldet die Wirkung („Winter, Schnee: Sicht −20 %, Fahrzeuge −20 %“).
  Regen und Schnee liegen über der Karte (unter Lebensbalken und Hinweisen), Herbst- und Winterfarben gelten in 2D, Iso und auf der Minimap.
- **Fluss** (§7): Brücken aus Beton mit Fahrbahn, Bordsteinen, Geländer,
  Laternen und Pfeilern aus runden Stützen (Iso als 3D-Körper auf Fahrbahnhöhe, Aussehen siehe §7 „Straßen, Gleise, Brücken“);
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
- **Schneller Einstieg**: „Starten“ steht direkt unter dem Titel neben der Zusammenfassung aus Modus, Gegnerzahl, Schwierigkeit und Spielziel.
  Die standardmäßig geschlossenen **Partieoptionen** enthalten auch die Kartenwahl. Bei einem fortsetzbaren Spielstand steht „Fortsetzen“ direkt unter der Startzeile.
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
  Welt (bei Drehung 0 von rechts oben): Wer die Karte dreht, sieht Licht und Schatten mit ihr wandern, auch die gemalten Schatten der Stufe „Aus“.
  „Hoch“ (Standard am Rechner) mit feinerer Schattenkarte und weichen Schatten (PCSS, `BALANCE.shadows3d.soft`): am Fuß des Werfers scharf,
  mit Abstand weicherer Halbschatten; „Mittel“ (Standard auf Handys) gröber mit fester weicher Poisson-Filterung (flimmerfrei, billiger);
  „Aus“ malt die Schatten wie in Iso. Bäume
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
    „Hoch“ und „Mittel“ bearbeiten das fertige Bild nach (`js/render3d/post3d.js`, `BALANCE.post3d`): Luftdunst nach hinten in der Farbe
    der Lichtstimmung und eine Farbabstimmung (Helligkeitskurve, Sättigung, warme Lichter) und Kontaktschatten an Ecken und
    Fußpunkten statt der früheren dunklen Umrisslinien (`render3d/outline3d.js` liefert nur noch das Tiefenbild; Linien wieder mit
    `BALANCE.post3d.lines` oder bei `?post=0`). „Niedrig“ hat weder Nachbearbeitung noch Linien. Wirkt sofort.
    HDR-Bildkette (Schalter `hdr`, `bloom`, `aa` je Stufe; `docs/architektur/render3d.md`): Auf „Hoch“ und „Mittel“ rechnet die Nachbearbeitung
    mit einem Fließkomma-Zwischenbild, wenn das Gerät es kann (sonst 8 Bit wie bisher); Lichter dürfen dann heller als Weiß werden, eine weiche
    Tonkurve (`BALANCE.post3d.hdr`) bringt sie zurück, statt hart abzuschneiden. „Hoch“ und „Mittel“ glätten Treppenkanten an Dächern,
    Wänden und Fahrzeugen nach (FXAA, `BALANCE.post3d.aa`, schonend eingestellt: Gras, Putz und Schnee bleiben scharf); „Hoch“ lässt alles,
    was heller als Weiß ist, weich in die Umgebung strahlen (Bloom, `BALANCE.post3d.bloom`). „Mittel“ (Standard auf Telefonen) bleibt ohne
    Bloom, weil die Verkleinerungskette auf schwachen Grafikchips am meisten kostet. Vergleich: `?hdr=0`, `?bloom=0`, `?aa=0`.
    Glanz (Schalter `gloss` je Stufe, `BALANCE.gloss3d`, `js/render3d/shade3d.js`): Auf „Hoch“ und „Mittel“ glänzen Objekte je Materialklasse
    (matt, Lack, Metall, Glas, Blech, Ziegel, Putz, Laub, nass): Sonnenglanz und Spiegelung des Himmels in den Farben der Lichtstimmung,
    an schräg gesehenen Flächen stärker (Fresnel); nachts spiegelt kaum etwas. Fahrzeuge und Luftfahrzeuge: Teamlack seidenmatt, blankes Metall
    glänzend, Glas spiegelt, Reifen und Planen matt; Soldaten bleiben matt. Gebäude: Fensterglas spiegelt den Himmel (nachts überstrahlt das
    Licht beleuchteter Fenster die Spiegelung), Blechdächer und Glasdächer glänzen, Ziegel, Putz und Beton fast matt, Verwitterung und Schnee
    machen matter. Nasse Böden und Straßen bei Regen: `wetter-forschung.md` (Nässe). Mit Fließkomma-Zwischenbild darf der Glanz heller als
    Weiß werden (Bloom). „Niedrig“ ohne Glanz.
    Tilt-Shift (Schalter `dof` je Stufe, nur „Hoch“; `render3d/dof3d.js`, `BALANCE.post3d.dof`): Zum oberen und unteren Bildrand hin wird das Bild
    unscharf wie die Luftaufnahme eines Miniaturmodells; ein Band um die Bildmitte (`band`), in dem gespielt wird, bleibt scharf (Einheiten und
    Auswahlringe dort). Der Unschärfekreis hängt an der Tiefe relativ zur Bildmitte, also unabhängig von
    Neigung (30° bis 60°) und Kameraart. Weit herausgezoomt ist der Effekt voll (bis `zoomFar`), nah herangezoomt fast aus (ab `zoomNear` nur
    noch `min`). Pausenmenü „Tiefenschärfe“ An/Aus (gemerkt unter `frontline-tiefenschaerfe`, Standard an, wirkt nur auf Detail Hoch), `?dof=0|1`.
    Ohne Tiefenbild tut die Stufe nichts. „Mittel“ und „Niedrig“ ohne.
    Höhennebel (Schalter `fog`, „Hoch“ und „Mittel“; `render3d/fog3dpost.js`, `BALANCE.post3d.fog`): Nebelschicht über dem Gelände, unten
    dicht, nach oben dünner; liegt in Senken, Flussbett und über Seen, Hügel und Brücken ragen heraus. Morgens deutlich, mittags kaum, abends
    warm, nachts bläulich; mit dem Luftdunst eine Mischung. Nur Bild. Lichtschächte (`shafts`, nur „Hoch“, mit Sonnenschatten): Bäume und
    Häuser werfen ihre Schatten sichtbar in den Nebel. `?fog=0` (mit `?debug=1` auch ohne Kriegsnebel).
    Leuchtende Quellen (`BALANCE.post3d.emit`, nur mit Fließkomma-Zwischenbild): Feuerball und heißer Kern, Flammen, Blitz und Funken der
    Explosion, Mündungsfeuer, Leuchtspur, Raketenflamme und Täuschkörper sowie nachts die Fenster und Lampen der Gebäude und die Leuchtköpfe
    der Laternen schreiben Werte über 1 ins Bild und erscheinen als hellere, weißgelbe Kerne. Die Lichtstimmung färbt sie nicht ein
    (nachts bleibt Feuer warm statt bläulich, die Stimmung wirkt nur auf beleuchtete Flächen). Rauch, Staub, Erdklumpen, Brocken und
    Nebelwände leuchten nie; im Unerkundeten leuchtet nichts.
    Kampfeffekte (`js/render3d/fx3d.js`, `BALANCE.fx3d`, Schalter `softFx` und `after` je Stufe): Auf „Hoch“ und „Mittel“ ist Rauch
    weich und wolkig (Rand und Dichte aus Rauschen, zur Sonne hin hell), Rauchsäulen breiten sich beim Aufsteigen weiter aus; über Feuer,
    brennenden Wracks und Häusern leuchtet weicher Rauch von unten orange (`BALANCE.fx3d.fireLit`, nachts deutlich, am Tag schwach, bei HDR
    über `BALANCE.post3d.emit.fire`). Nach einem Einschlag fliegen Erdklumpen im Bogen und bleiben kurz liegen, ein Staubring breitet sich am
    Boden aus und Nachrauch steigt einige Sekunden lang auf, wird größer, heller und lockerer (nur Bild, Spielzeit: Pause hält ihn an);
    „Mittel“ mit halb so vielen Teilchen, „Niedrig“ ohne Nachwirkungen und mit den gemalten Schwaden. Große Einschläge nahe der Bildmitte
    lassen die 3D-Kamera kurz abklingend wackeln (`camera3d.js` `shakeOffset`, `BALANCE.fx3d.shake`; Klicks, Auswahl und Minikarte bleiben
    unberührt): Pausenmenü „Bildschirmwackeln“ An/Aus (gemerkt unter `frontline-wackeln`, aus bei `prefers-reduced-motion`, `?shake=0|1`).
    Landschaft (`BALANCE.land3d`, `BALANCE.grass3d`, Schalter `land` und `grass` je Stufe): Auf „Hoch“ und „Mittel“ hat der Boden
    Rauschflecken (feuchte, dunklere Mulden, sonnige, gelbliche Stellen) und Straßen, Wege und Plätze einen ausgefransten, erdigen
    Saum; nur auf „Hoch“ wachsen nah herangezoomt (ab `grass3d.minZoom`) Grasbüschel, die sich im Wind wiegen (nicht im Winter, nicht auf
    Wegen und Feldern). Bäume sind auf allen Stufen je Baum fest gestreut in Größe, Wuchs, Schräglage und Laubton. Nur Bild.
    Alle Bäume bleiben stehen (Wald ist Deckung, darf nicht verschwinden).
    Spuren (`BALANCE.tracks3d`, Schalter `tracks`): Auf „Mittel“ und „Hoch“ hinterlassen fahrende Bodenfahrzeuge Ketten- und
    Reifenspuren. Im Schnee sind sie besonders deutlich, auf Straßen kaum sichtbar. Einschläge hinterlassen Brandringe mit Ruß und Asche.
    Auf verbranntem Boden fehlen die Grasbüschel. Die Spuren verblassen mit der Spielzeit und die Spurenkarte ist nach dem Laden leer.
    Gebäude (`BALANCE.build3d`, Schalter `wear` je Stufe): Auf „Hoch“ und „Mittel“ sind Fassaden verwittert (fleckiger Putz,
    Schmutz am Sockel, senkrechte Schmutzstreifen) und Dächer je Gebäude leicht anders getönt, mit verwitterten und ausgeblichenen
    Flecken; Fenster und Teamfarbe bleiben sauber. „Niedrig“ ohne. Nur Bild.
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
