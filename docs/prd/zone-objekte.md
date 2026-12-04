# Frontline PRD – Versorgungskisten, Zäune und Mauern, Hot Zone

> Teil des PRD, Abschnitt §7 (Teil). Konfliktzone, Gelände, Fluss, Bohrer: [zone-gelaende.md](zone-gelaende.md). Einstieg: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 7. Konfliktzone & Punkte (Teil)

### Versorgungskisten

- **Fundorte:** Die Zufallskarte legt **3 Kistenpaare** (`BALANCE.crates.pairs`, punktsymmetrisch, also gleich weit von beiden Starts) abseits von allem: mehr als 350 px außerhalb der Zone,
  mehr als 2000 px von den Startpunkten (außerhalb des Baulands), mindestens 900 px voneinander, nicht an der Bahnlinie, auf freiem Boden, den beide Starts zu Fuß erreichen.
  Sie werden nach allem anderen gelegt, die übrige Karte eines Seeds bleibt dieselbe.
  Findet sich für ein Paar kein Platz, gibt es weniger Kisten.
  Eigene Karten: Werkzeug „Kiste“ im Editor (höchstens 24, `crates` im Kartenformat); eine Kiste auf verbautem Boden rückt im Spiel zur nächsten freien Stelle.
- **Holen:** Infanterie gewählt, Rechtsklick oder Tippen auf eine Kiste: der nächste Soldat ohne Kiste holt sie (bis 40 px heran), die übrigen gehen als Begleitschutz mit.
  Fahrzeuge tragen keine Kisten, jeder Soldat höchstens eine.
- **Tragen:** Der Träger geht mit **75 %** Tempo, **schießt nicht** (auch kein Angriffsbefehl), steigt nicht in Fahrzeuge und besetzt keine Häuser.
  Er bringt die Kiste von selbst zur **nächsten eigenen fertigen FOB** (auch die Hauptstadt); Rechtsklick auf eine eigene FOB wählt das Ziel, **K** legt die Kiste ab.
  Ein Träger, der untätig steht, macht sich wieder auf den Weg.
  Steckt er im Gedränge an der FOB fest (3 s kein Fortkommen, höchstens 320 px vor der Wand), gilt die Kiste als abgeliefert.
- **Einlagern:** An der FOB (100 px vor der Wand) wird die Kiste eingelagert und bringt dem Team **1 Geld/s** (`BALANCE.crates.income`, mit dem Einkommensfaktor der Schwierigkeit).
  Eingelagerte Kisten stehen im Hof der FOB und lassen sich nicht stehlen.
- **Verlieren:** Fällt der Träger, liegt die Kiste, wo er fiel; wird die FOB zerstört oder abgerissen, liegen ihre Kisten wieder am Boden.
  Jeder kann sie dann aufheben, auch der Gegner.
  Meldungen: eigene Kiste eingelagert (+1 Geld/s), Träger gefallen, FOB mit Kisten verloren, der Gegner hat eine Kiste aufgenommen bzw. eingelagert.
- **Lagebild:** Jedes Team kennt die Fundorte von der Karte (gelbe Quadrate auf der Minimap, auch im Nebel).
  Danach zählt, was es gesehen hat: Sieht es eine Stelle ohne Kiste, verschwindet das Quadrat; eine Kiste am Boden in Sicht wird vermerkt.
  Auf der Karte erscheinen Kisten am Boden nur in erkundeten Zellen (schimmernd), getragene auf dem Rücken des Trägers.

### Zäune und Mauern

Props der Karte: Kacheln von je einer Rasterzelle (32 px), die sich mit Nachbarn zu Gerade, Ecke, T-Stück, Kreuz und Ende verbinden.

**Hohe Mauern (Paket „Mauern“, `js/game/walls.js`):** Betonmauer und Hesco-Barriere (und Mauer und Tor aus dem Baumenü) halten **Direktfeuer** ganz auf,
egal wie weit das Ziel dahinter steht: Schütze und Ziel in Bodenhöhe, eine heile Mauerzelle auf der Linie dazwischen, dann trifft der Schuss die Mauer.
Darüber schießen Steilfeuer (Mörser, Panzerhaubitze, Raketenwerfer), Luftfahrzeuge und Schützen in Häusern und Türmen; offene Tore und Trümmer halten nichts auf.
Gewehre, MG und andere Handwaffen suchen sich hinter einer Mauer kein Ziel; Kampfpanzer und Panzerabwehr nehmen es trotzdem und schießen die Mauer dazwischen auf
(Schadensklasse `wall`: 120 je Schuss, Mauerstück 2400 Trefferpunkte, also etwa 20 Schuss; Torkachel doppelter Schaden, Tor aus dem Baumenü 1200, etwa 10 Schuss).
Waffen ohne eigenen Mauerschaden richten `BALANCE.combat.wallOther` (10 %) ihres Gebäudeschadens aus, Explosionen den vollen. Eigene Mauern beschießt niemand.
Werte je Art in `js/data/props.js` (Tabelle unten), Regeln in `js/game/props.js`.

| Art | hält auf | Kette walzt nieder | Deckung Inf. / Fz. | verdeckt Sicht | Treffer­punkte | danach |
|---|---|---|---|---|---|---|
| Holzzaun | alle | ja | 15 % / – | nein | 60 | weg |
| Metallzaun (Sockel, Gitter) | alle | ja | 30 % / – | nein | 120 | Trümmer: Sockelrest, 10 % Deckung |
| Maschendraht mit Stacheldraht | alle | ja | – | nein | 50 | weg |
| Betonmauer | alle | nein | 60 % / 30 % | ja | 600 | Schuttwall: hält Radfahrzeuge auf, 35 % Deckung |
| Bruchsteinmauer | alle | ja | 50 % / 15 % | nein | 300 | Trümmer: 25 % Deckung |

**Militär** (Gruppe „Militär“ im Editor; Kacheln oben, Einzelstücke unten mit Drehung in 45°-Schritten):

| Art | hält auf | Kette walzt nieder | Deckung Inf. / Fz. | verdeckt Sicht | Treffer­punkte | danach / Besonderes |
|---|---|---|---|---|---|---|
| Sandsackwall | alle | ja | 55 % / 20 % | nein | 250 | Trümmer: 25 % Deckung |
| Hesco-Barriere | alle | nein | 70 % / 40 % | nein | 800 | Sandhaufen: hält Radfahrzeuge auf, 30 % Deckung |
| Betonsperre (Jersey) | Fahrzeuge | nein | 40 % / 25 % | nein | 500 | Brocken: 15 % Deckung |
| Stacheldrahtrolle | alle | ja | – | nein | 30 | weg |
| Panzersperre (Tschechenigel) | Fahrzeuge | nein | 10 % / – | nein | 400 | weg; je Zelle ein Igel, ohne Verbindung |
| Sandsack-Stellung (Halbkreis) | Fahrzeuge | ja | 60 % / – | nein | 300 | Infanterie darin hat Deckung nach allen Seiten |
| Tarnnetz | niemanden | ja | – | nein | 40 | Einheiten darunter getarnt (wie Scharfschützen) |
| Zelt | alle | ja | 10 % / – | ja | 80 | Fahne; eingefallene Plane |
| Funkmast | alle | nein | – | nein | 300 | Fahne; umgestürzt |
| Munitionskisten | alle | ja | 35 % / – | nein | 60 | explodiert (70 px) |
| Treibstofftank | alle | nein | 40 % / 30 % | nein | 200 | explodiert (110 px); ausgebrannte Hülle sperrt weiter |
| Kontrollpunkt-Häuschen | alle | nein | 50 % / 20 % | ja | 400 | Fahne; Mauerreste halten Radfahrzeuge auf |
| Schranke | Fahrzeuge (zu) | ja | – | nein | 40 | offen: hält niemanden auf |

- **Fahnen:** Zelt, Funkmast und Kontrollpunkt tragen eine Fahne. Im Editor einstellbar (neutral weiß, Blau, Rot, Grün, Gelb); in
  der Eroberung zeigt sie den Besitzer der nächsten Flagge (bis 700 px, grau-weiß solange niemand sie hält).
- **Explosion:** Zerstört Beschuss Munitionskisten oder einen Treibstofftank, explodieren sie im nächsten Schritt wie eine Granate
  ohne Team (trifft alle, auch andere Props: Kettenreaktion möglich). Überfahrene Kisten explodieren nicht.
- **Tarnnetz:** Bodeneinheiten unter einem heilen Netz erkennt der Gegner nur aus 160 px Nähe oder 4 s nach einem Schuss.
- **Zufallskarten:** An der Hälfte der Kistenpaare steht ein kleines Feldlager (Zelt, Munitionskisten, Sandsack-Stellung) 110 bis 170 px
  um die Kiste, gespiegelt.

**Industrie und Logistik** (Gruppe „Industrie und Logistik“ im Editor, alles Einzelstücke mit Drehung in 45°-Schritten):

| Art | hält auf | Kette walzt nieder | Deckung Inf. / Fz. | verdeckt Sicht | Treffer­punkte | danach / Besonderes |
|---|---|---|---|---|---|---|
| Container (1 bis 3 Lagen) | alle | nein | 60 % / 40 % | ja (je Lage höher) | 400 je Lage | aufgerissen, sperrt weiter |
| Paletten | niemanden | ja | 10 % / – | nein | 30 | weg |
| Kistenstapel | alle | ja | 30 % / – | nein | 60 | weg |
| Fässer stehend, liegend | alle | ja | 30 % bzw. 25 % / – | nein | 50 | explodieren (50 px) |
| Reifenstapel | alle | ja | 30 % / – | nein | 80 | weg |
| Gabelstapler | alle | ja | 30 % / – | nein | 120 | Wrack |
| Portalkran | nur an den Beinen | nein | 20 % / – | nein | 1500 | Trümmer an den Beinen; darunter fährt man durch |
| Laderampe | Fahrzeuge | nein | 45 % / 20 % | nein | 800 | Brocken, 20 % Deckung |
| Laternenmast | niemanden | ja | – | nein | 30 | umgeknickt |
| Stromverteiler | niemanden | ja | 15 % / – | nein | 40 | weg |

- **Stapeln:** Container (bis 3 Lagen), Paletten (3), Kistenstapel (2), Reifenstapel (3) und Holzstapel (2). Im Editor setzt die
  Deko auf ein Stück derselben Art eine Lage darauf, oder „Wählen“ und „Lagen“. Trefferpunkte und Sichthöhe wachsen je Lage; jede
  Container-Lage hat ihre eigene Farbe (sieben Reedereifarben, aus der Lage gewählt), die anderen Arten wechseln die Einzelheiten je Lage.
- **Zufallskarten:** Die Hälfte der freistehenden Hallenpaare bekommt einen Lagerhof: eine Reihe Container (bis zwei Lagen), Paletten,
  Kisten, Fässer, Reifen, Gabelstapler oder Stromverteiler 34 px vor einer Längsseite, dazu oft ein Laternenmast an der Ecke; gespiegelt.
  Fabrikhöfe bleiben frei (Umfahrung innerhalb der Mauer).

**Raffinerie und Ölfeld** (Gruppe „Raffinerie und Ölfeld“ im Editor; Rohrleitung und Rohrbrücke als Kacheln, sonst Einzelstücke mit
Drehung in 45°-Schritten; Bild `js/render/refprops.js`). Bausteine für große Raffinerien und Tanklager in Wüstenoptik:

| Art | hält auf | Kette walzt nieder | Deckung Inf. / Fz. | verdeckt Sicht | Treffer­punkte | danach / Besonderes |
|---|---|---|---|---|---|---|
| Rohrleitung (Kachel) | Fahrzeuge | nein | 40 % / 20 % | nein | 400 | geborstene Rohre in einer Öllache, 15 % Deckung |
| Rohrbrücke (Kachel) | niemanden | nein | 10 % / – | nein | 800 | darunter fahren alle durch; eingestürzt hält sie Fahrzeuge auf |
| Großtank (Schwimmdach), 112 × 112 px | alle | nein | 60 % / 50 % | ja (Höhe 36) | 4000 | explodiert (200 px); ausgebrannte Hülle sperrt weiter |
| Festdachtank, 64 × 64 px | alle | nein | 60 % / 50 % | ja (Höhe 34) | 2500 | explodiert (150 px); ausgebrannte Hülle |
| Kugeltank (Gas), 60 × 60 px | alle | nein | 40 % / 30 % | ja (Höhe 40) | 2000 | explodiert (220 px); eingesackte Kugel |
| Destillationskolonne | alle | nein | 50 % / 30 % | nein | 2500 | umgestürzter Turm |
| Prozessanlage, 96 × 64 px | alle | nein | 50 % / 30 % | ja (Höhe 30) | 4000 | Stahlgerüst am Boden |
| Fackelturm (mit Flamme) | alle | nein | 20 % / – | nein | 1000 | abgeknickter Schlot |
| Schornstein | alle | nein | 40 % / 20 % | nein | 2000 | Stumpf und umgestürzter Schaft |
| Pferdekopfpumpe | alle | nein | 30 % / 10 % | nein | 300 | Wrack, Kette walzt es nieder |
| Druckbehälter | alle | nein | 50 % / 35 % | nein | 1200 | explodiert (120 px) |
| Schieberstation | Fahrzeuge | nein | 45 % / 20 % | nein | 500 | Trümmer, 20 % Deckung |
| Leitstand, 72 × 48 px | alle | nein | 60 % / 40 % | ja (Höhe 30) | 3000 | Mauerreste halten Fahrzeuge auf |

- **Kettenreaktion:** Tanks, Kugeltank und Druckbehälter explodieren wie Treibstofftank und Fässer und treffen dabei andere Props;
  ein dichtes Tanklager kann so nacheinander in Flammen aufgehen.
- **Bauen:** Tanks hinter Betonmauern (Auffangbecken), dazwischen Rohrleitungen am Boden und Rohrbrücken über den Wegen;
  Farbe (weiß, sandbeige, silbergrau) und Einzelheiten wechseln je Stück.

**Zivil und Natur, Kriegsspuren** (Gruppen „Zivil und Natur“, „Kriegsspuren“; Hecke als Kachel, sonst Einzelstücke):

| Art | hält auf | Kette walzt nieder | Deckung Inf. / Fz. | verdeckt Sicht | Treffer­punkte | danach / Besonderes |
|---|---|---|---|---|---|---|
| Zivilauto | alle | ja | 40 % / 20 % | nein | 100 | ausgebrannt; Farbe aus der Lage; Drehung in 90°-Schritten |
| Bushaltestelle | alle | ja | 10 % / – | nein | 60 | Gestell ohne Scheiben |
| Parkbank, Briefkasten, Verkehrsschild, Busch | niemanden | ja | bis 10 % | nein | 20 bis 30 | Schild: Stopp, Vorfahrt achten, Tempo, Hinweis |
| Heuballen | alle | ja | 40 % / – | nein | 40 | weg |
| Holzstapel | alle | ja | 50 % / – | nein | 150 | verstreute Stämme, 20 % Deckung |
| Brunnen | alle | nein | 40 % / – | nein | 300 | Brunnenring hält Fahrzeuge auf |
| Felsen | alle | nein | 50 % / 30 % | nein | 3000 | praktisch unzerstörbar |
| Hecke (Kachel) | alle | ja | 20 % / – | ja (Höhe 20) | 80 | weg; Laub je Jahreszeit, im Winter kahl |
| Krater | niemanden | – | 35 % / – | nein | unzerstörbar | Infanterie darin hat Deckung nach allen Seiten |
| Trümmerhaufen | Fahrzeuge | ja | 40 % / 20 % | nein | 1000 | Infanterie klettert darüber |
| Ausgebranntes Auto | alle | ja | 35 % / – | nein | 150 | weg |
| Umgestürzter Baum | alle | ja | 35 % / – | nein | 120 | weg |

- **Bild:** Zivilauto, ausgebranntes Auto, Parkbank, Heuballen, Busch und Felsen zeichnen dieselben Maler wie die Autos, Bänke, Ballen
  und die Natur der Karte; die Hecke verdeckt Infanterie (Augen 16), Fahrzeuge (20) sehen gerade nicht darüber.
- **Zufallskarten:** Hecken an Äckern (wie Mauern und Zäune), 7 Paare Kriegsspuren 120 bis 1300 px außerhalb des Zonenrands, an gut einem
  Drittel der Einzelhäuser ein Stück Kleinkram (Holzstapel, Brunnen, Auto, Briefkasten), alles gespiegelt. Zusammen mit Feldern, Lagern
  und Höfen im Mittel rund 96 Props je Karte.

- **Bewegung:** Infanterie, Radfahrzeuge und Kettenfahrzeuge (`crush` in `units.js`: Kampfpanzer, Schützenpanzer, Bergepanzer,
  Flakpanzer, Gepard, Panzerhaubitze, Raketenwerfer, Bagger, Brückenleger) suchen getrennte Wege. Ein Kettenfahrzeug fährt durch
  überfahrbare Kacheln, die Kachel ist danach weg (die Lücke ist für alle frei). Luftfahrzeuge kümmern sich nicht darum.
  Bauplätze, Stadtzellen und Startformationen meiden jede Kachel.
- **Tore:** Eine gerade Kachel (und die Schranke) kann ein Tor sein. „Zu“: Bodeneinheiten öffnen es im Vorbeigehen (die Wegsuche rechnet
  1,5 Zellen Umweg dafür), ohne Einheit in seiner Zelle schließt es nach 4 s wieder; geschlossen gibt es Deckung und Sicht wie die Kachel.
  „Offen“: bleibt offen, hält niemanden auf, keine Deckung. „Verschlossen“: sperrt wie die Kachel (zerstören oder überfahren).
- **Gezielt beschießen:** A + Klick auf ein Prop (Befehl `attackProp`): die gewählten Einheiten fahren in Reichweite und schießen mit
  ihrer stärksten Waffe gegen die Panzerklasse des Props, bis es Trümmer oder weg ist. Krater sind kein Ziel. Von selbst greift niemand
  Props an.
- **Nebel und Minimap:** Jedes Team sieht Props im Zustand, in dem es sie zuletzt gesehen hat (heil, Trümmer, weg, Tor offen oder zu);
  die Karte selbst kennt jeder. Die Minimap zeigt Props, die etwas aufhalten oder decken, als kleine dunkle Marken (Trümmer blass).
- **Deckung:** Direktfeuer auf eine Einheit, die höchstens 24 px neben einer Kachel steht, wobei die Kachel zwischen ihr und dem
  Schützen liegt (Winkel höchstens 63°), macht entsprechend weniger Schaden; die Kachel nimmt die Hälfte des abgefangenen Schadens
  (gegen ihre Panzerklasse: Holz und Draht „leicht“, Mauern „Bauwerk“). Steilfeuer, Granaten und Angriffe aus der Luft kennen keine Deckung.
- **Sicht:** Betonmauern (Höhe 26) verdecken im Nebel, was dahinter steht, für Infanterie (Augen 16) und Fahrzeuge (20); Gebäude
  und Besatzer (30) sehen darüber. Auch auf flachen Karten.
- **Zerstörung:** Granaten, Raketen und Bomben treffen Kacheln im Umkreis wie Gebäude (Splash). Ohne Trefferpunkte wird die Kachel
  zu Trümmern (Werte oben) oder ist weg. Spielstände speichern den Zustand.
- **Editor:** Werkzeug „Deko“: rechts die Art wählen, tippen setzt eine Kachel, ziehen eine Linie mit höchstens einer Ecke;
  Einzelstücke: tippen setzt (Drehung rechts vorher wählen), ziehen verschiebt. Mit „Wählen“: Tor bzw. Schranke (zu, offen), Drehen,
  Art wechseln, Fahne. Höchstens 6000 Props je Karte.
- **Zufallskarten:** Mit eigenem Zufall (die übrige Karte eines Seeds bleibt gleich) bekommen 30 % der geraden Äcker an einer Seite
  ein Stück von 4 bis 9 Kacheln (Bruchsteinmauer, Holzzaun oder Maschendraht, lange Zäune mit offenem Tor), punktsymmetrisch, abseits
  von Straßen, Feldwegen, Bauland, Zone, Kisten und Brückenzufahrten. Weiden haben schon ihren gemalten Koppelzaun. Sperrt das die
  Verbindung der Startpunkte, entfallen die Props.
- **Feldstellungen** (Paket „Deckung“, `js/game/fieldwork.js`, Werte `PROPS.field`): Im Baumenü (B) bauen Infanterie und Baufahrzeug
  Props mit Deckung überall auf der Karte, auch außerhalb des FOB-Bauradius. Der Bauer läuft hin (bis 40 px), arbeitet und zahlt das
  Baumaterial erst bei Fertigstellung: aus seiner eigenen Ladung (Soldaten tragen 50), sonst aus dem FOB-Lager im Bauradius, sonst aus
  einem eigenen LKW in Reichweite. Stehen eigene Einheiten auf einer Zelle, die das fertige Prop sperren würde, wartet er.

  | Feldstellung | Taste | Baumaterial | Arbeit | wer baut |
  |---|---|---|---|---|
  | Sandsack-Stellung (Halbkreis; darin Deckung nach allen Seiten) | G | 20 | 10 s | Infanterie, Baufahrzeug |
  | Sandsackwall (Kachel) | H | 8 | 4 s | Infanterie, Baufahrzeug |
  | Hesco-Barriere (Kachel) | K | 20 | 6 s | nur Baufahrzeug |
  | Betonsperre (Kachel) | L | 15 | 5 s | nur Baufahrzeug |

  Kacheln: ein Klick je Feld (Shift hält den Modus), der Befehl nimmt auch Linien bis 12 Kacheln (`x2`, `y2`). Die Stellung dreht sich
  mit der Längsseite quer zur Richtung Bauer → Klick. Gebaute Feldstellungen gehören dem Team: eigene Kettenfahrzeuge walzen sie nicht
  nieder, gegnerische schon. Gegner kennen sie erst, wenn sie sie sehen. Die KI gräbt sich damit ein (§10 „Deckung“).
- **Bild:** Gleicher Painter und gleiches Licht wie Einheiten und Gebäude, Schatten scharf nach links unten (2D nach rechts unten),
  Schnee auf den Oberkanten im Winter, Farbe je Gebiet, Einzelheiten je Kachel. Vorschau: `node tools/propspreview.mjs`.

### Hot Zone
- Kleiner Kreis (Radius 300 px) **innerhalb** der Konfliktzone, orange; auch auf der Minimap.
  In der Eroberung wandert er im eingeschriebenen Kreis des Quadrats.
  Er wandert langsam (13,3 px/s) zu einem
  Zufallspunkt (neues Ziel alle 25–45 s); nur auf dem Weg zu einem aktiven Bohrer ist er mit 40 px/s schneller.
- **Geld:** Einheiten in der Hot Zone bringen **0,8 Geld/s** statt 0,4 (das Doppelte, nicht zusätzlich).
  **Besitz** nur, wenn eine Partei allein darin ist (Anzeige „HOT“); er bringt kein eigenes Geld.
  Punkte gibt es nicht separat; die Einheiten darin zählen doppelt für den Punktebalken (klassisch; in der Eroberung bringt die Hot Zone nur das Geld, [eroberung.md](eroberung.md)).
- Oben zeigt „HOT“ den Besitzer und die Einheitenzahl je Team, klassisch daneben der Punktebalken.

### Sendemast (ausgebaut)
- Den Sendemast-Sieg (zweite Siegbedingung, Gebäude „Sendemast“) gibt es seit dem Paket „Ohne Sendemast“ nicht mehr: kein Schalter im
  Startmenü, kein Gebäude, keine KI dafür. Spielstände mit gebautem Mast lehnt das Laden mit Meldung ab.
