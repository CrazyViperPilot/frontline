# Frontline PRD – Eroberung (Flaggen, Tickets, Viertel, bis zu 4 Spieler)

> Teil des PRD, Abschnitt §7 „Eroberung“. Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
> Neue Regeln hier eintragen, die Version in [docs/changelog.md](../changelog.md).

## 7. Eroberung

Modus des Startmenüs (Standard **An**; `new Game()` ohne Angabe: aus, dann gilt die klassische Partie mit Punktebalken und zwei Teams,
[zone-gelaende.md](zone-gelaende.md)). Werte: `BALANCE.conquest` (`js/data/balance.js`), Logik: `js/game/conquest.js`.

### Spieler

- **2 bis 4 Spieler**: der Mensch (Blau) und **1 bis 3 Computergegner** (Rot, Grün, Gelb). Im Startmenü hat **jeder Computergegner seine
  eigene Schwierigkeit** (Leicht, Normal, Schwer; gemerkt). **Jeder gegen jeden**, keine Allianzen.
- Jeder Spieler startet in einer Kartenecke mit Hauptstadt, Stadt und Startarmee wie bisher. Startecken: Blau unten links, Rot oben
  rechts, Grün oben links, Gelb unten rechts.
- **Kein kostenloser Soldaten-Nachschub** (`reinforce: false`):
  Die Hauptstadt stellt in der Eroberung keine Schützen von selbst nach (klassisch weiter alle 6 s, solange weniger als 29 Soldaten leben, §4); Truppen kosten immer Geld, Einwohner und Stahl.
- **Einheitenlimit** je Spieler nach Spielerzahl (`slotCap`): **500** bei 2, 3 und 4 Spielern (klassisch 300). Viele Einheiten kosten Bildrate, vor allem auf Tablet und Telefon.
- Zufallskarten mit 2 Spielern sind je Seed dieselben wie klassisch. Mit 3 oder 4 Spielern bekommen auch die beiden anderen Ecken
  Bauland, flaches Gelände und eine Zufahrt; die Karte bleibt **punktsymmetrisch** (Blau/Rot und Grün/Gelb spiegeln sich, die beiden
  Paare haben verschiedenes Gelände). Das ganze Quadrat der Zone bleibt frei von Wald, Felsen, steilen Hängen und Versorgungskisten
  (die Stadt liegt wie bisher darin). Flüsse liegen nur vor den Ecken von Blau und Rot; mit Fluss schneiden sie dort die Spitzen der
  Quadrat-Ecken ab. Gespeicherte und feste Karten haben 2 bis 4 Startpunkte: dort spielen höchstens so viele Spieler; feste Karten können eigene Flaggen
  und Baugebiete an den Seiten haben ([feste-karten.md](feste-karten.md)).

### Konfliktzone und Flaggen

- Die Konfliktzone ist ein **Quadrat** in der Kartenmitte (Kantenlänge 2 × `half` = 6600 px) aus **4 × 4 gleich großen Gebieten**
  (je 1650 × 1650 px). In der Mitte jedes Gebiets steht eine **Flagge** mit Buchstabe **A bis P** (zeilenweise von links oben).
- **Einnehmen:** Wer in einem Gebiet **mehr Einheiten** hat als jeder andere, bewegt den Balken der Flagge (Gleichstand: nichts
  geschieht). Gehört die Flagge einem anderen, sinkt dessen Balken zuerst auf 0 (Flagge wird **neutral**, grau), dann steigt der
  eigene auf voll (**Besitz**). Jede Phase dauert `capTime` 20 s bei einer Einheit Vorsprung; das Tempo ist der Vorsprung in Einheiten
  (2 Einheiten = 2 ×), höchstens `capMaxMul` 3 ×. Flugzeuge im Überflug zählen nicht, Hubschrauber und Besatzer in Häusern schon.
  Die Hot Zone wandert wie bisher im eingeschriebenen Kreis (Radius 3300 px) des Quadrats; in ihr bringt eine Einheit 0,8 statt 0,4 Geld/s.
- **Farben:** Die Flagge, ihr **Gebiet** und ihr Gebiet auf der Minimap tragen die Farbe des Besitzers, neutral grau. Die leicht getönte
  Bodenmarkierung mit mindestens 3 Bildschirmpixel breitem Rand zeigt das Einnahmegebiet. Solange es umkämpft ist, ist der Rand gestrichelt.
  Ein Bogen am Sockel und ein Balken am Buchstaben zeigen den laufenden Einnahmefortschritt.
- **Flaggenmarker:** Über dem Mast steht der Buchstabe auf dunkler Fläche. Der Marker bleibt beim Herauszoomen lesbar und zeigt mit ○
  neutral, ■ gehalten und × umkämpft. Er folgt dem Kriegsnebel wie die Bodenmarkierung: im erkundeten Gebiet außerhalb der Sicht
  abgedunkelt, im unerkundeten Gebiet verborgen.
- **Flaggenleiste:** Die Buchstaben der aktuellen Karte tragen die Farbe ihres Besitzers. Klick, Tipp, Eingabe- oder Leertaste zentrieren
  die Kamera auf dem Mast, bei derselben Auswahl, Drehung und Zoomstufe. Bei benannten Flaggen gehört der Ortsname zum Namen des Knopfs.
- **Geld:** Jede gehaltene Flagge bringt `flagIncome` 1,5 Geld/s. Das Zonengeld je Einheit (0,4/s, Hot Zone 0,8/s) bleibt, es gilt
  im ganzen Quadrat. Hot Zone, Kisten, Häuserkampf und Bohrer bleiben unverändert.

### Tickets und Sieg

- Jeder startet mit **Tickets** nach Wahl im Startmenü (`ticketChoices`: 75, 150, 300 oder **1000** für lange Partien; Standard 300, gemerkt).
- Alle `tickEvery` 10 s verliert jeder, der **weniger Flaggen hält als der Führende**, `behindLoss` 1 Ticket; wer **gar keine** Flagge hält,
  zusätzlich `noFlagLoss` 1. Der Führende (auch mehrere bei Gleichstand) verliert nichts. Hält niemand eine Flagge, verliert niemand.
  Bei den eigenen Tickets stehen der voraussichtliche Abzug im nächsten Takt und sein Grund.
- Fällt ein Kommandeur, kostet das sein Team 5 Tickets (statt Punkte für den Gegner); bei 0 Tickets scheidet es aus, auch wenn es führt.
- **Ausscheiden:** Wer keine Tickets mehr hat oder dessen Hauptstadt fällt, scheidet aus: seine Einheiten und Gebäude verschwinden
  (ohne Prämie), seine Flaggen werden neutral, sein Viertel ist offen. Stadt, Forschung und Sicht dieses Teams stehen still.
- **Sieg:** Der letzte Spieler mit Tickets gewinnt. Scheidet der Mensch aus, endet die Partie sofort als Niederlage (Sieger ist
  dann, wer die meisten Tickets hat).

### Viertel und Sperre

- Die Karte außerhalb der Zone ist durch ein Kreuz durch die Kartenmitte in **vier Viertel** geteilt; jedes gehört dem Spieler, dessen
  Startecke darin liegt. Viertel ohne Spieler sind für alle gesperrt.
- In ein **fremdes Viertel** kann niemand hineinfahren, hineinfliegen oder hineinschießen: Befehle mit Ziel dort werden abgelehnt
  („Gesperrtes Viertel eines anderen Spielers“), die Wegsuche behandelt es als unpassierbar, die Zielsuche übergeht Ziele dort, und
  Schaden wirkt dort nicht (auch nicht durch Granaten oder Flächenfeuer). Hubschrauber halten an der Grenze. **Nur das
  Aufklärungsflugzeug (U-2)** darf dort auch ein Ziel anfliegen. Aus dem eigenen Viertel heraus darf in die Zone geschossen werden.
- Kampfflugzeuge und die C-130 werden auf ihrer Flugbahn nicht angehalten (Kurven und Überflug können ein fremdes Viertel streifen);
  ihr Ziel dort wird abgelehnt, und sie wirken dort nicht.
- **Die Sperre fällt:** Hält ein Spieler `lockGrace` 300 s lang keine Flagge, während ein anderer eine hält, ist sein Viertel **für den
  Rest der Partie offen** (Meldung an alle). Dann kann seine Stadt angegriffen und seine Hauptstadt zerstört werden.
- Stadtgebäude baut jeder **immer** nur im **eigenen Viertel** (nicht in der Zone, nicht bei anderen), auch wenn der Schalter
  „Baugebiet“ aus ist. FOBs und Militärgebäude dürfen wie bisher in die Zone. Ein Flaggenmast kann in einem Stadtgebäude stehen;
  gezählt wird das Gebiet, nicht der Mast.
- Auf der Karte: Grenzen gestrichelt, rot solange das Nachbarviertel für das eigene Team gesperrt ist; der Rand eines gesperrten
  Viertels zur Zone hin trägt die Farbe seines Besitzers.

### Einheiten an Flaggen erscheinen lassen

- Ausbildungsgebäude für Bodeneinheiten (Kaserne, Fabrikhalle) haben im Infofeld die Auswahlliste
  **„Neue Einheiten erscheinen“**: **am Gebäude** (Standard) oder an einer **Flagge, die einem gerade gehört** (Befehl `spawnAt`).
- Neue Einheiten erscheinen dann zufällig zwischen 40 % und 100 % von `spawnRing` (90 px) um den Mast (`spawnMin` 0,4).
  Auch an einer **umkämpften** eigenen Flagge erscheinen sie dort; erst wenn die Flagge
  nicht mehr dem Team gehört (neutral oder fremd), erscheint die Einheit am Gebäude und läuft zum Sammelpunkt; die Wahl bleibt bestehen.
- Flugzeuge und Hubschrauber erscheinen immer an Stellplatz bzw. Heliport.

### KI

- Jede KI spielt gegen alle. Statt der Zonenmitte greift sie **Flaggen** an (`js/ai/army/conquest.js`, gebündelt seit Paket „KI-Eroberung bündeln“): Untätige Einheiten außerhalb
  der Zone sammeln sich zur Welle (Stärke `attackStrength`, mit Geduld wie bisher) und ziehen im Keil zur besten Flagge. Bewertung:
  Entfernung, **bedrohte eigene Flaggen** (`contested` oder `p < 1`) wirken `CQ_DEFEND` 3000 px (plus bis `CQ_DEFEND_LOSS` 1500 px)
  näher, **Flaggen des Führenden `CQ_LEADER` 1500 px näher** (der Führende wird gezielt angegriffen), neutrale `CQ_NEUTRAL`
  1000 px näher, je gegnerischer Einheit im Gebiet `CQ_GUARD` 220 px ferner.
- In der Zone bleibt eine Gruppe auf einer fremden Flagge, bis sie eingenommen ist, und greift sichtbare Gegner im Gebiet an. Danach
  bleiben die `CQ_HOLD` 2 günstigsten Einheiten als Wache, alle übrigen sammeln sich im gemeinsamen Reservepool: bedrohte eigene Flaggen
  ziehen nahe Reserven sofort zum Entsatz heran, übrige Reserven bündeln sich an der vordersten sicheren Flagge zu verbundenen Einsatzgruppen
  (Mindestgröße `CQ_GROUP_MIN` 5 und Stärke mit Geduld `CQ_PATIENCE` 90 s; unverteidigte neutrale Flaggen ab `CQ_SNATCH_MIN` 3). Marschbefehle kommen höchstens
  alle `CQ_EVERY` 6 s.
- Ab Normal lässt sie neue Bodeneinheiten an der eigenen, unbestrittenen Flagge erscheinen, die ihrem nächsten Ziel am nächsten liegt
  (alle `CQ_SPAWN_EVERY` 15 s neu gewählt).
- Überfälle der Stadt-KI gelten nur Städten, deren Viertel offen ist. Die Zonen-FOB und Festungen richten ihre Verteidigung zur fernen Seite
  der Zone (Punkt gegenüber der eigenen Ecke, `foeSpawn`), die übrigen Verteidigungsbauten wie bisher zur Zone.
- Die Armee-KI der Eroberung ersetzt die klassische Armee (`army()`): Wellenstärke aus der Zonenbesatzung und Späher-Schätzung
  gelten nur klassisch; Zangenmanöver, kontextabhängige Formationen und Flanken-Überfälle (`startRaid()`) laufen auch in der Eroberung ([ki.md](ki.md)).
