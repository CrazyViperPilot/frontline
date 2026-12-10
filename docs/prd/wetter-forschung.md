# Frontline PRD – Wetter, Jahreszeiten und Forschung

> Teil des PRD, Abschnitte §7 „Wetter und Jahreszeiten“, §7 „Forschung“. Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 7. Konfliktzone & Punkte (Teil)

### Wetter und Jahreszeiten
- **Lichtstimmung (nur Optik):** Menü „Licht“ (Aus · Zufall · Morgen · Tag · Abend · Nacht, Standard Zufall) färbt die Karte mit Morgenrot, Mittagslicht, Abendglut oder Mondschein;
  gilt in 2D und Iso, ändert weder Sicht noch Wetter noch KI. In der Ansicht 3D steht die Sonne morgens und abends flacher (längere Schatten), abends
  und nachts leuchten Fenster, Laternen und Glaskanzeln über der Stimmung, Laternen und Häuser werfen warmen Schein auf den Boden (nicht im Kriegsnebel).
  Regen und Schnee liegen darunter und mischen sich mit der Stimmung.
- **Gefechtslicht (nur Optik, Ansicht 3D):** Auf Detailstufe „Mittel“ (4) und „Hoch“ (8) (`BALANCE.detail3d.levels.*.pointLights`, höchstens
  `BALANCE.lights3d.flash.pointMax`) beleuchten die stärksten Quellen aus Explosionen, Mündungsfeuer und ruhig flackernden Bränden (brennende Wracks, Häuser, Gebäude und
  Fahrzeuge in Sicht) Boden, Straßen, Wasser, Fahrzeuge, Natur und Gebäude (Wände und Dächer) als echte 3D-Punktlichter mit Entfernungsabfall und Glanz (bei HDR über 1 für Tonkurve
  und Bloom); nur Quellen jenseits davon bleiben additive Bodenflecken. Auf Detailstufe „Niedrig“ bleibt alles bei den additiven Bodenflecken.
- Im Startmenü wählbar („Wetter“: Aus · Zufall · Sommer · Herbst · Winter · Weihnachten, gemerkt, Standard Zufall; `Game({ weather })`, ohne Angabe aus).
  Zufall wählt Sommer, Herbst oder Winter aus dem Seed (nie Weihnachten).
- **Weihnachtsmodus (`weather: 'christmas'`):** läuft regelgleich auf `season: 'winter'` mit Zusatzflag `christmas: true` (alle Winterregeln bleiben gleich).
  Darstellung: alle Fichten in Stadt, Parks und Höfen sowie etwa 25 % der Waldfichten tragen Kugeln und goldenen Stern (`trees3d.js`);
  dazu spawnen rein visuell und seed-deterministisch große geschmückte Park-Weihnachtsbäume mit warmem Lichtschein (`lights3d.js`), Schneemänner und Geschenkpakete (`js/render/christmas.js`).
  Bei „Licht: Zufall“ überwiegen Abend und Nacht; die Musik wechselt auf ein gemeinfreies WebAudio-Weihnachtsmedley (`js/audio/music.js`).
- Die **Jahreszeit** gilt die ganze Partie, das **Wetter** wechselt: klar hält 180–360 s, Regen 100–200 s, Schnee 100–200 s; nie zweimal dasselbe hintereinander
  (mit nur zwei Arten je Jahreszeit wechseln sich klar und Regen bzw. Schnee ab). Nebel als Wetter gibt es seit Paket „Ohne Wetternebel“ nicht mehr.
  Häufigkeit des nächsten Wetters (Gewichte): Sommer klar 6 · Regen 3; Herbst klar 3 · Regen 4;
  Winter klar 4 · Schnee 4. Schon das erste Wetter einer Partie kann schlecht sein.
- **Wirkung:** Regen und Schnee senken die Sichtweite um **20 %**
  (alle Einheiten und Gebäude, auch Hubschrauber; gilt für den Nebel des Krieges und die automatische Zielsuche, Waffenreichweiten bleiben).
  Schneefall bremst Bodenfahrzeuge (LKW, Baufahrzeug, Schützenpanzer, Kampfpanzer) auf **80 %**, Winterboden ohne Schneefall auf **90 %**; Infanterie und Hubschrauber nicht.
  Formationen (§8) fahren dann im Tempo der gebremsten Fahrzeuge, wenn das langsamer ist als das der langsamsten Einheit.
- Übergänge blenden über 20 s (die Sicht in 5-%-Stufen).
  Jeder Wechsel kommt als Meldung an beide („Regen zieht auf: Sicht −20 %“, „Der Regen hört auf: klare Sicht“), zum Start eine mit Jahreszeit und Wetter.
- Eigener Zufall je Seed: die übrige Partie läuft bei gleichem Seed gleich. `BALANCE.weather`, `js/game/weather.js`.
- **Darstellung:** Herbst färbt Wiesen gelblich-oliv und das Laub gelb, orange und rotbraun;
  Winter legt Schnee über Wiesen und Bäume (Straßen, Dächer und Fels im Bodenbild eine dünne Schicht;
  sind Laubbäume kahl mit Schnee auf den Ästen, Nadelbäume, Büsche und Felsen verschneit, siehe §7 „Natur“;
  Schnee liegt auch auf den gemalten Dächern, Autos, Parkbänken, dem Wachturm, den Äckern, Weiden und Ballen), im WebGL-Gelände sind flacher Fels und Ufer verschneit, Seen haben einen Eisrand.
  Regen: schräge Schnüre und dunkleres Licht; Schnee: treibende Flocken; Nebel: heller Dunst mit ziehenden Schwaden und dichterem Bildrand (`js/render/season.js`, `js/render/weatherfx.js`).
  **Aussehen**: Regen in drei Tiefen (ferne Schnüre dünn und blass, nahe lang und hell),
  die Schräge folgt wechselnden Böen, am Boden Spritzer (Ring, der aufgeht und verblasst, dazu zwei hochspringende Tröpfchen);
  Schnee als runde, weiche Flocken in drei Tiefen (nahe groß und schneller) mit zartem Schatten, damit sie auch über Schnee sichtbar sind, sie treiben stetig im Wind und taumeln;
  Nebel in flachen, ziehenden Bänken, nahe größer und schneller.
  **Nässe** (Ansicht 3D, Paket „Glanz – Nässe“, Detail Mittel und Hoch): Bei Regen werden Boden, Straßen, Wege und Pflaster dunkler und
  spiegeln den Himmel (Asphalt und Pflaster am stärksten, Wiese und Felder wenig); Pfützen in Senken, auf Wegen und Plätzen mit Regenringen;
  bei Morgen- und Abendsonne lange Glanzstreifen entlang der Sonnenrichtung; nachts spiegeln nasse Straßen die Lichtflecken der Laternen.
  Trocken unverändert, Stufe Niedrig wie vorher.
  Nur Bild, die Wirkung des Wetters bleibt.

### Forschung (ein Baum mit 10 Stufen)
- Im Startmenü schaltbar („Forschung“: An/Aus, gemerkt, Standard An; `Game({ research })`, ohne Angabe aus: keine Verbesserungen).
- **Einheiten erforschen** (Paket „Einheiten erforschen“, Daniels Wunsch 2026-12-03; Baum nach Einheiten seit Paket „Forschungsbaum nach Einheiten“, 2026-12-04):
  Mit Forschung schalten 21 eigene Forschungen je eine oder zwei Einheiten frei (`RESEARCH.unitReq`), erst dann bilden Kaserne, Fabrikhalle, Heliport und Stellplatz sie aus.
  Gesperrt ist nur die Ausbildung; die Startarmee bleibt. **Frei ab Start:** Schütze, Sanitäter, Panzerabwehr, Pionier, Flammenwerfer, LKW, Aufklärer, Baufahrzeug,
  FOB-Fahrzeug, Bagger, Brückenleger, Flakpanzer, Kommandeur. **Ohne Forschung** (Startmenü aus, `new Game()` ohne Angabe) ist alles frei, nur den Kampfpanzer A2 gibt es dann nicht.
  Staffelung: Stufe 1 Scharfschütze, Kampfpanzer A1, Schützenpanzer, Mörsertrupp, MANPADS und SAM, Little Bird, Bergepanzer, Aufklärungsdrohne;
  Stufe 3 Panzerhaubitze, F-16 und Su-27, Transporthubschrauber, Störsender; Stufe 4 Gepard, Kampfhubschrauber, A-10;
  Stufe 5 Kampfpanzer A2, Kamikazedrohne; Stufe 6 Raketenwerfer; Stufe 7 F-22; Stufe 8 C-130, U-2; Stufe 9 B-2 (mit der Schnellwartung).
  Gemessen (KI gegen KI, Normal, Seeds 1–3, je 40 min): Kampfpanzer nach etwa 6 statt 10 Minuten, F-16 nach 11 statt 20, Gepard 17 statt 20,
  Raketenwerfer 22 statt 28, Kampfpanzer A2 nach etwa 20, F-22 nach etwa 31 (vorher nie); Kamikazedrohne (18 statt 14) und C-130 (33 statt 30) kommen bei der KI später.
  Die Befehlskarte zeigt gesperrte Einheiten mit 🔒 und dem Grund („Kampfpanzer A1: erst „Kampfpanzer A1“ erforschen (Kampfpanzer, Stufe 1)“);
  Antippen oder die Taste öffnen den Forschungsbaum an dieser Forschung. Im Baum tragen Freischaltungen einen goldenen Stern ★.
- **Kampfpanzer A2** (`tank2`): Ausbaustufe des Kampfpanzers mit demselben Modell und denselben Waffen, aber 1400 statt 1100 HP und 80 statt 60 s Tank
  (mehr Fahrreichweite), 1200 statt 1000 Geld. Ist er erforscht, **ersetzt er den A1** in der Fabrikhalle: ein Knopf, gleiche Taste S (`replaces`).
  Vorhandene A1 bleiben; die Forschungen des Strangs Kampfpanzer wirken auf beide. Die KI bildet dann ebenfalls A2 aus.
  Die F-22 ersetzt die F-16 nicht (sie trägt nur Luft-Luft-Raketen), beide bleiben baubar.
- Daneben **verbessert** die Forschung Einheiten: Werte je Einheitengruppe und drei Fähigkeiten (Nebel, Minen, autonome Türme).
  Daniels Wunsch: Panzer bekommen von Stufe zu Stufe mehr Kanonenreichweite, mehr Fahr-Reichweite usw.;
  das System lehnt sich an die Freischaltungen der Fahrzeuge in Battlefield 4 / Battlefield 6 (Optik, Munition, Panzerung, Gegenmaßnahmen, Wartung) und an Wardogs an.
- **Aufbau:** 10 Stufen (Spalten) und 11 Stränge (Zeilen), je einer für eine Einheitenfamilie:
  🪖 Infanterie, 🛡 Kampfpanzer (A1 → A2), ⚙ Schützenpanzer, 🎯 Artillerie (Mörser → Panzerhaubitze → Raketenwerfer),
  📡 Flugabwehr (MANPADS und SAM → Gepard), 🚁 Hubschrauber (Little Bird → Kampfhubschrauber), ✈ Kampfjets (F-16 → F-22, ab Stufe 3),
  🛩 Erdkampf (A-10, ab Stufe 4; B-2 auf Stufe 9), 🔧 Logistik und Transport (Bergepanzer → Transporthubschrauber → C-130, dazu Nebel und Minen),
  🖥 Elektronik und Aufklärung (Drohne → Störsender → Kamikazedrohne → U-2), 🏰 Stellungen (Militärgebäude, keine Einheit).
  Jeder Strang beginnt mit der Freischaltung seiner Einheit (★), dann folgen Verbesserungen dieser Familie, dann die nächste Einheit.
  Je Strang und Stufe genau eine Forschung, 105 insgesamt (Schlüssel `<Strang><Stufe>`, z. B. `tank5`); die A-10 hat eine eigene Gruppe `cas`,
  der Mörsertrupp zählt auch zur Artillerie.
  Daten: `js/data/research.js` (`RESEARCH`), Logik `js/game/research.js`.
- **Regeln:** Jede Forschung braucht ihren **Vorgänger im selben Strang** (Stufe davor).
  Eine Stufe ist **offen**, wenn auf der Stufe davor **3 Forschungen** fertig sind (`perTier`; welche, ist egal; weitere der alten Stufe darf man jederzeit nachholen).
  Preis je Stufe 250 / 350 / 450 / 550 / 700 / 850 / 1000 / 1200 / 1400 / 1600 Geld, Zeit 30 bis 102 s (+8 s je Stufe).
- **Warteschlange:** Die Hauptstadt forscht eins zugleich, **bis zu 3 weitere warten** (`queueMax`).
  Bezahlt wird beim Einreihen; ✕ nimmt eine Forschung heraus und erstattet ganz, was davon abhängt (Nachfolger, Stufe), fällt mit heraus und wird auch erstattet.
  Beim Einreihen zählt, was läuft und wartet, schon als erforscht: man kann also z. B. Kampfpanzer A1, Scharfschütze, Schützenpanzer und danach schon Richtoptik (Stufe 2) einreihen.
  Ist eine fertig, rückt die nächste nach.
- **Stadt:** Ohne **fertige Universität** ruht jede Forschung (eine reicht, ihre Stufe zählt nicht; Meldung „Forschung ruht: keine Universität in der Stadt“).
  **Rechenzentren beschleunigen:** Tempo × (1 + 20 % × Summe der Stufen aller Rechenzentren), höchstens dreifach (`CITY.research`); Strommangel bremst im Verhältnis.
  Ohne Stadt forscht die Hauptstadt mit Tempo 1.
- **Wirkung:** je Gruppe (Infanterie, Kampfpanzer, Schützenpanzer, Flak und SAM, LKW und Baufahrzeug, Hubschrauber, Kampfflugzeuge, dazu „alle Bodenfahrzeuge“, „Hubschrauber und Kampfflugzeuge“,
  „alle Einheiten“ und Militärgebäude) auf Waffenreichweite, Sicht (auch Nebel des Krieges und Zielsuche), Schaden (allgemein oder gegen Infanterie, Fahrzeuge und Gebäude, Luftziele), Nachladezeit,
  erlittenen Schaden, Tempo, Treibstoffverbrauch (= Fahr- bzw. Flugreichweite), Trefferchance gelenkter Waffen (Flak, SAM, Raketen, Abfangen), Ausweichen gegen sie,
  Selbstheilung (nach 6 s ohne Treffer), Bodenzeit der Jets, Bau- und Reparaturtempo und die Ladezeit von Nebel und Minen.
  Mehrere Forschungen multiplizieren sich (Selbstheilung addiert sich).
  Ein Schuss, der das unverletzte Ziel sofort tötet, bleibt trotz Panzerung tödlich.
  Stadtgebäude bekommen nichts.
- **Meldungen:** „<Name> erforscht: <Wirkung>“; öffnet sich eine Stufe „Forschungsstufe N offen“, der Gegner erfährt „Der Gegner forscht auf Stufe N“.
- **Forschungsmenü** (`js/ui/researchpanel.js`): großer Knopf **🔬 Forschung** rechts oben oder U an der Hauptstadt.
  Links der **Baum**: oben die Stufenköpfe („fertig / 3“, 🔒 gesperrt, grün unterstrichen, wenn die Stufe voll ist), links die Äste (bleiben beim waagrechten Scrollen stehen),
  dazwischen die Knoten mit Linie zum Vorgänger (grün erforscht, blau geplant).
  Knoten zeigen ✓, Fortschritt in %, „Platz N“ in der Warteschlange, 🔒 oder den Preis.
  Rechts die **Warteschlange** (laufende mit Balken und Restzeit, wartende, freie Plätze, je ✕) und die **Einzelheiten** der gewählten Forschung (Wirkung, Preis, Zeit, Voraussetzungen,
  Sperrgrund) mit „Erforschen“ bzw. „Einreihen“.
  Beim Öffnen rückt die aktuelle Stufe ins Bild.
  Das Spiel läuft weiter.
  Knöpfe im Fenster bleiben beim Auffrischen stehen, damit jeder Tipp beim ersten Mal wirkt.
- **KI:** forscht ab `difficulty.research[0]` s (Leicht 240, Normal 150, Schwer 90) zuerst entlang des Strangs zur ersten noch gesperrten Einheit aus `UNLOCK_ORDER`
  (Schützenpanzer, Kampfpanzer, Mörsertrupp, MANPADS, Little Bird, Drohne, Scharfschütze …, F-16 an elfter Stelle, Kampfpanzer A2 an sechzehnter, F-22 zuletzt);
  geht dort nichts, Stufe für Stufe, in jeder Stufe die Stränge in der Reihenfolge `UPGRADES`,
  nur aus Überschuss (400 Geld Reserve, Leicht 800) und mit höchstens einer wartenden Forschung.
  Nebel und Minen nutzt sie nicht.

Alle 105 Forschungen (aus `js/data/research.js` erzeugt, `npm run docs`):

<!-- auto:research:start -->
| Stufe | Strang | Forschung | Schlüssel | Preis, Zeit | Wirkung |
|---|---|---|---|---|---|
| 1 | 🪖 Infanterie | Scharfschütze | `inf1` | 250 Geld, 30 s | schaltet frei: Scharfschütze |
| 1 | 🛡 Kampfpanzer | Kampfpanzer A1 | `tank1` | 250 Geld, 30 s | schaltet frei: Kampfpanzer A1 |
| 1 | ⚙ Schützenpanzer | Schützenpanzer | `ifv1` | 250 Geld, 30 s | schaltet frei: Schützenpanzer |
| 1 | 🎯 Artillerie | Mörsertrupp | `art1` | 250 Geld, 30 s | schaltet frei: Mörsertrupp |
| 1 | 📡 Flugabwehr | Flugabwehrraketen | `aa1` | 250 Geld, 30 s | schaltet frei: MANPADS-Soldat, SAM-Startrampe |
| 1 | 🚁 Hubschrauber | Little Bird | `heli1` | 250 Geld, 30 s | schaltet frei: Little Bird |
| 1 | 🔧 Logistik und Transport | Bergepanzer | `log1` | 250 Geld, 30 s | schaltet frei: Bergepanzer |
| 1 | 🖥 Elektronik und Aufklärung | Aufklärungsdrohne | `elec1` | 250 Geld, 30 s | schaltet frei: Aufklärungsdrohne |
| 1 | 🏰 Stellungen | Sandsäcke | `def1` | 250 Geld, 30 s | Militärgebäude: nehmen 10 % weniger Schaden |
| 2 | 🪖 Infanterie | Gefechtsausbildung | `inf2` | 350 Geld, 38 s | Infanterie: Schaden +8 % |
| 2 | 🛡 Kampfpanzer | Richtoptik | `tank2` | 350 Geld, 38 s | Kampfpanzer: Waffenreichweite +6 %, Sicht +5 % |
| 2 | ⚙ Schützenpanzer | Maschinenkanone | `ifv2` | 350 Geld, 38 s | Schützenpanzer: Schaden +10 % |
| 2 | 🎯 Artillerie | Ballistikrechner | `art2` | 350 Geld, 38 s | Artillerie: Waffenreichweite +8 % |
| 2 | 📡 Flugabwehr | Suchradar | `aa2` | 350 Geld, 38 s | Flugabwehr: Waffenreichweite +8 %, Sicht +10 % |
| 2 | 🚁 Hubschrauber | Rotorwartung | `heli2` | 350 Geld, 38 s | Hubschrauber und Drohnen: Reichweite mit einer Tankfüllung +18 % |
| 2 | 🔧 Logistik und Transport | Geländereifen | `log2` | 350 Geld, 38 s | LKW, Baufahrzeug und Bergepanzer: Tempo +10 % |
| 2 | 🖥 Elektronik und Aufklärung | Gefechtsfunk | `elec2` | 350 Geld, 38 s | alle Einheiten: Sicht +5 % |
| 2 | 🏰 Stellungen | Schwere MG | `def2` | 350 Geld, 38 s | Militärgebäude: Schaden +10 % |
| 3 | 🪖 Infanterie | Schutzwesten | `inf3` | 450 Geld, 46 s | Infanterie: nehmen 10 % weniger Schaden |
| 3 | 🛡 Kampfpanzer | Wuchtgeschosse (APFSDS) | `tank3` | 450 Geld, 46 s | Kampfpanzer: Schaden +10 % |
| 3 | ⚙ Schützenpanzer | Leichtbaupanzerung | `ifv3` | 450 Geld, 46 s | Schützenpanzer: nehmen 10 % weniger Schaden |
| 3 | 🎯 Artillerie | Panzerhaubitze | `art3` | 450 Geld, 46 s | schaltet frei: Panzerhaubitze |
| 3 | 📡 Flugabwehr | Annäherungszünder | `aa3` | 450 Geld, 46 s | Flugabwehr: Trefferchance gelenkter Waffen +10 % |
| 3 | 🚁 Hubschrauber | Stabilisierte Bordkanone | `heli3` | 450 Geld, 46 s | Hubschrauber und Drohnen: Schaden +8 % |
| 3 | ✈ Kampfjets | F-16 | `jet3` | 450 Geld, 46 s | schaltet frei: F-16, Su-27 |
| 3 | 🔧 Logistik und Transport | Transporthubschrauber | `log3` | 450 Geld, 46 s | schaltet frei: Transporthubschrauber |
| 3 | 🖥 Elektronik und Aufklärung | Störsender | `elec3` | 450 Geld, 46 s | schaltet frei: Störsender |
| 3 | 🏰 Stellungen | Mörser-Feuerleitung | `def3` | 450 Geld, 46 s | Militärgebäude: Waffenreichweite +8 % |
| 4 | 🪖 Infanterie | Zielfernrohre | `inf4` | 550 Geld, 54 s | Infanterie: Waffenreichweite +8 %, Sicht +5 % |
| 4 | 🛡 Kampfpanzer | Verbundpanzerung | `tank4` | 550 Geld, 54 s | Kampfpanzer: nehmen 10 % weniger Schaden |
| 4 | ⚙ Schützenpanzer | Programmierbare Munition | `ifv4` | 550 Geld, 54 s | Schützenpanzer: feuern 14 % schneller, Schaden gegen Infanterie +10 % |
| 4 | 🎯 Artillerie | Wetter- und Vermessungsdaten | `art4` | 550 Geld, 54 s | Artillerie: Streuung der Granaten −20 % |
| 4 | 📡 Flugabwehr | Flakpanzer Gepard | `aa4` | 550 Geld, 54 s | schaltet frei: Flakpanzer Gepard |
| 4 | 🚁 Hubschrauber | Kampfhubschrauber | `heli4` | 550 Geld, 54 s | schaltet frei: Kampfhubschrauber |
| 4 | ✈ Kampfjets | Konforme Tanks | `jet4` | 550 Geld, 54 s | Kampfflugzeuge: Reichweite mit einer Tankfüllung +25 % |
| 4 | 🛩 Erdkampf | A-10 | `cas4` | 550 Geld, 54 s | schaltet frei: A-10 |
| 4 | 🔧 Logistik und Transport | Schnellbau | `log4` | 550 Geld, 54 s | alle Einheiten: Bautempo +20 % |
| 4 | 🖥 Elektronik und Aufklärung | Datenlink | `elec4` | 550 Geld, 54 s | alle Einheiten: feuern 5 % schneller |
| 4 | 🏰 Stellungen | Stahlbeton | `def4` | 550 Geld, 54 s | Militärgebäude: nehmen 12 % weniger Schaden |
| 5 | 🪖 Infanterie | Erweiterte Magazine | `inf5` | 700 Geld, 62 s | Infanterie: feuern 9 % schneller |
| 5 | 🛡 Kampfpanzer | Kampfpanzer A2 | `tank5` | 700 Geld, 62 s | schaltet frei: Kampfpanzer A2 (ersetzt Kampfpanzer A1: 1400 statt 1100 HP, Tank 80 statt 60 s Fahrt) |
| 5 | ⚙ Schützenpanzer | Zusatztanks | `ifv5` | 700 Geld, 62 s | Schützenpanzer: Reichweite mit einer Tankfüllung +18 % |
| 5 | 🎯 Artillerie | Automatischer Lader | `art5` | 700 Geld, 62 s | Artillerie: feuern 18 % schneller |
| 5 | 📡 Flugabwehr | Programmierbare Zerlegemunition | `aa5` | 700 Geld, 62 s | Flakpanzer Gepard: Trefferchance gelenkter Waffen +12 %, Schaden +10 % |
| 5 | 🚁 Hubschrauber | Panzerabwehrraketen (Hellfire) | `heli5` | 700 Geld, 62 s | Hubschrauber und Drohnen: Schaden gegen Fahrzeuge und Gebäude +15 %, Waffenreichweite +8 % |
| 5 | ✈ Kampfjets | Nachbrenner | `jet5` | 700 Geld, 62 s | Kampfflugzeuge: Tempo +8 % |
| 5 | 🛩 Erdkampf | Titanwanne | `cas5` | 700 Geld, 62 s | A-10 und B-2: nehmen 15 % weniger Schaden |
| 5 | 🔧 Logistik und Transport | Nebelwerfer | `log5` | 700 Geld, 62 s | Fahrzeuge und Hubschrauber legen mit V eine Nebelwand: eigene Einheiten darin nehmen halb so viel Schaden |
| 5 | 🖥 Elektronik und Aufklärung | Kamikazedrohne | `elec5` | 700 Geld, 62 s | schaltet frei: Kamikazedrohne |
| 5 | 🏰 Stellungen | Autonome Türme | `def5` | 700 Geld, 62 s | Dachaufbauten von Gefechtstürmen und Häusern feuern auch ohne Besatzung |
| 6 | 🪖 Infanterie | Feldsanitäter | `inf6` | 850 Geld, 70 s | Infanterie: heilen sich selbst um 1,2 % HP/s (nach 6 s ohne Treffer) |
| 6 | 🛡 Kampfpanzer | Ladeautomat | `tank6` | 850 Geld, 70 s | Kampfpanzer: feuern 14 % schneller |
| 6 | ⚙ Schützenpanzer | Wärmebildkamera | `ifv6` | 850 Geld, 70 s | Schützenpanzer: Sicht +10 %, Waffenreichweite +5 % |
| 6 | 🎯 Artillerie | Raketenwerfer | `art6` | 850 Geld, 70 s | schaltet frei: Raketenwerfer |
| 6 | 📡 Flugabwehr | Feuerleitradar | `aa6` | 850 Geld, 70 s | Flugabwehr: Waffenreichweite +10 % |
| 6 | 🚁 Hubschrauber | Panzerglaskanzel | `heli6` | 850 Geld, 70 s | Hubschrauber und Drohnen: nehmen 10 % weniger Schaden |
| 6 | ✈ Kampfjets | Mittelstrecken-Lenkwaffen | `jet6` | 850 Geld, 70 s | Kampfflugzeuge: Waffenreichweite +12 %, Trefferchance gelenkter Waffen +6 % |
| 6 | 🛩 Erdkampf | Uranmunition | `cas6` | 850 Geld, 70 s | A-10 und B-2: Schaden gegen Fahrzeuge und Gebäude +15 % |
| 6 | 🔧 Logistik und Transport | Reparaturset | `log6` | 850 Geld, 70 s | alle Einheiten: Reparatur 1,5× so schnell |
| 6 | 🖥 Elektronik und Aufklärung | KI-Zielerfassung | `elec6` | 850 Geld, 70 s | alle Einheiten: Schaden +8 % |
| 6 | 🏰 Stellungen | Schnellladung | `def6` | 850 Geld, 70 s | Militärgebäude: feuern 14 % schneller |
| 7 | 🪖 Infanterie | Keramikplatten | `inf7` | 1000 Geld, 78 s | Infanterie: nehmen 12 % weniger Schaden |
| 7 | 🛡 Kampfpanzer | Feuerleitrechner | `tank7` | 1000 Geld, 78 s | Kampfpanzer: Waffenreichweite +10 % |
| 7 | ⚙ Schützenpanzer | Panzerabwehrlenkwaffe | `ifv7` | 1000 Geld, 78 s | Schützenpanzer: Schaden gegen Fahrzeuge und Gebäude +20 %, Waffenreichweite +6 % |
| 7 | 🎯 Artillerie | Reichweitengesteigerte Munition | `art7` | 1000 Geld, 78 s | Artillerie: Waffenreichweite +12 % |
| 7 | 📡 Flugabwehr | Leichtbaupanzerung | `aa7` | 1000 Geld, 78 s | Flugabwehr: nehmen 10 % weniger Schaden |
| 7 | 🚁 Hubschrauber | Täuschkörper (Flares) | `heli7` | 1000 Geld, 78 s | Hubschrauber und Drohnen: gegnerische Flak, SAM und Lenkraketen treffen 15 % seltener |
| 7 | ✈ Kampfjets | F-22 | `jet7` | 1000 Geld, 78 s | schaltet frei: F-22 |
| 7 | 🛩 Erdkampf | Zusatztanks | `cas7` | 1000 Geld, 78 s | A-10 und B-2: Reichweite mit einer Tankfüllung +18 % |
| 7 | 🔧 Logistik und Transport | Minenleger | `log7` | 1000 Geld, 78 s | Baufahrzeuge legen mit M Minen, die Bodeneinheiten des Gegners treffen |
| 7 | 🖥 Elektronik und Aufklärung | Elektronische Gegenmaßnahmen | `elec7` | 1000 Geld, 78 s | alle Einheiten: nehmen 5 % weniger Schaden |
| 7 | 🏰 Stellungen | Radarstellung | `def7` | 1000 Geld, 78 s | Militärgebäude: Sicht +15 % |
| 8 | 🪖 Infanterie | Tandem-Gefechtskopf | `inf8` | 1200 Geld, 86 s | Infanterie: Schaden gegen Fahrzeuge und Gebäude +18 % |
| 8 | 🛡 Kampfpanzer | Reaktivpanzerung | `tank8` | 1200 Geld, 86 s | Kampfpanzer: nehmen 12 % weniger Schaden |
| 8 | ⚙ Schützenpanzer | Allradantrieb | `ifv8` | 1200 Geld, 86 s | Schützenpanzer: Tempo +10 % |
| 8 | 🎯 Artillerie | Minenschutz und Zusatzpanzerung | `art8` | 1200 Geld, 86 s | Artillerie: nehmen 10 % weniger Schaden |
| 8 | 📡 Flugabwehr | Feuerleitrechner mit Laser | `aa8` | 1200 Geld, 86 s | Flakpanzer Gepard: feuern 14 % schneller, Waffenreichweite +6 % |
| 8 | 🚁 Hubschrauber | Zusatztanks | `heli8` | 1200 Geld, 86 s | Hubschrauber und Drohnen: Reichweite mit einer Tankfüllung +11 % |
| 8 | ✈ Kampfjets | Täuschkörper (Flares) | `jet8` | 1200 Geld, 86 s | Kampfflugzeuge: gegnerische Flak, SAM und Lenkraketen treffen 15 % seltener |
| 8 | 🛩 Erdkampf | Täuschkörper (Flares) | `cas8` | 1200 Geld, 86 s | A-10 und B-2: gegnerische Flak, SAM und Lenkraketen treffen 15 % seltener |
| 8 | 🔧 Logistik und Transport | C-130 | `log8` | 1200 Geld, 86 s | schaltet frei: C-130 |
| 8 | 🖥 Elektronik und Aufklärung | U-2 | `elec8` | 1200 Geld, 86 s | schaltet frei: U-2 |
| 8 | 🏰 Stellungen | Abfangsystem (C-RAM) | `def8` | 1200 Geld, 86 s | Militärgebäude: Trefferchance gelenkter Waffen +12 % |
| 9 | 🪖 Infanterie | Wärmebildvisier | `inf9` | 1400 Geld, 94 s | Infanterie: Sicht +12 %, Waffenreichweite +6 % |
| 9 | 🛡 Kampfpanzer | Bordwerkstatt | `tank9` | 1400 Geld, 94 s | Kampfpanzer: heilen sich selbst um 0,8 % HP/s (nach 6 s ohne Treffer), Reichweite mit einer Tankfüllung +11 % |
| 9 | ⚙ Schützenpanzer | Zusatzpanzerung | `ifv9` | 1400 Geld, 94 s | Schützenpanzer: nehmen 8 % weniger Schaden |
| 9 | 🎯 Artillerie | Zusatztanks | `art9` | 1400 Geld, 94 s | Artillerie: Reichweite mit einer Tankfüllung +18 % |
| 9 | 📡 Flugabwehr | Allradantrieb | `aa9` | 1400 Geld, 94 s | Flugabwehr: Tempo +10 % |
| 9 | 🚁 Hubschrauber | Schnellwartung | `heli9` | 1400 Geld, 94 s | Hubschrauber und Drohnen: heilen sich selbst um 0,8 % HP/s (nach 6 s ohne Treffer) |
| 9 | ✈ Kampfjets | Schnellwartung | `jet9` | 1400 Geld, 94 s | Kampfflugzeuge: auf dem Stellplatz 30 % schneller bereit |
| 9 | 🛩 Erdkampf | Schnellwartung | `cas9` | 1400 Geld, 94 s | schaltet frei: B-2 · A-10 und B-2: auf dem Stellplatz 30 % schneller bereit |
| 9 | 🔧 Logistik und Transport | Feldwerkstatt | `log9` | 1400 Geld, 94 s | Bodenfahrzeuge: heilen sich selbst um 0,5 % HP/s (nach 6 s ohne Treffer) · alle Einheiten: Reparatur 1,3× so schnell |
| 9 | 🖥 Elektronik und Aufklärung | Satellitenaufklärung | `elec9` | 1400 Geld, 94 s | alle Einheiten: Sicht +10 %, Waffenreichweite +4 % |
| 9 | 🏰 Stellungen | Bunkerbau | `def9` | 1400 Geld, 94 s | Militärgebäude: nehmen 10 % weniger Schaden, Waffenreichweite +5 % |
| 10 | 🪖 Infanterie | Spezialkräfte | `inf10` | 1600 Geld, 102 s | Infanterie: Schaden +10 %, feuern 11 % schneller, nehmen 10 % weniger Schaden |
| 10 | 🛡 Kampfpanzer | Kampfwertsteigerung | `tank10` | 1600 Geld, 102 s | Kampfpanzer: Schaden +10 %, Waffenreichweite +6 %, nehmen 8 % weniger Schaden |
| 10 | ⚙ Schützenpanzer | Kampfwertsteigerung | `ifv10` | 1600 Geld, 102 s | Schützenpanzer: Schaden +10 %, nehmen 8 % weniger Schaden |
| 10 | 🎯 Artillerie | GPS-gelenkte Granaten | `art10` | 1600 Geld, 102 s | Artillerie: Streuung der Granaten −29 %, Schaden +10 % |
| 10 | 📡 Flugabwehr | Vernetzte Flugabwehr | `aa10` | 1600 Geld, 102 s | Flugabwehr: Schaden +15 %, Trefferchance gelenkter Waffen +10 % |
| 10 | 🚁 Hubschrauber | Kampfwertsteigerung | `heli10` | 1600 Geld, 102 s | Hubschrauber und Drohnen: Schaden +10 %, nehmen 8 % weniger Schaden |
| 10 | ✈ Kampfjets | Luftüberlegenheit | `jet10` | 1600 Geld, 102 s | Kampfflugzeuge: Schaden +10 %, nehmen 8 % weniger Schaden |
| 10 | 🛩 Erdkampf | Kampfwertsteigerung A-10C | `cas10` | 1600 Geld, 102 s | A-10 und B-2: Schaden +10 %, Waffenreichweite +6 % |
| 10 | 🔧 Logistik und Transport | Pionierbataillon | `log10` | 1600 Geld, 102 s | alle Einheiten: Bautempo +25 %, Nebel und Minen laden 40 % schneller |
| 10 | 🖥 Elektronik und Aufklärung | Vernetzte Operationsführung | `elec10` | 1600 Geld, 102 s | alle Einheiten: Schaden +8 %, feuern 5 % schneller |
| 10 | 🏰 Stellungen | Festungsartillerie | `def10` | 1600 Geld, 102 s | Militärgebäude: Schaden +12 %, feuern 11 % schneller |
<!-- auto:research:end -->
