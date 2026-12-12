# Frontline PRD – Stadt

> Teil des PRD, Abschnitte §15 (Kern) ohne Fliegerhorst/Heliport, Straßentransport, Wirtschaft und Aussehen. Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 15. Stadt (SimCity-Teil)

Im Startmenü **Stadt An/Aus** (Standard **An**; wer es einmal umgestellt hat, behält seine Wahl).
Aus: wie bisher, die Hauptstadt hat unendlich Baumaterial, Munition und Treibstoff.
**An:** Jedes Team hat eine **Zonenstadt**.
Ihr Raster deckt **die ganze Karte** (je Zelle 64 × 64 px); gebaut wird **überall** (Quelle aller Werte: `js/data/city.js`, Logik `js/game/city/`).
**Rathaus und Lager** (Paket „Rathaus und Lager“): Die erste FOB heißt **Rathaus**; sie gibt Bau- und Sichtradius (1000 px), forscht,
schickt Nachschub und entscheidet die Partie, hält aber keinen Vorrat. Alle Waren (BM, MUN, TS, Stahl, Kerosin) liegen im **Lager**,
dem **Hauptlager**, einem Großbau 2 × 2 der Stadt (nur Geld, 300). Zum Start steht es schon im Startviertel. Weitere Lager
(im gesamten eigenen Stadtgebiet frei baubar, im Radius jeder vorderen FOB weiterhin höchstens eines) sind **Außenlager** und füllen sich über die Straße daraus (§15 „Straßentransport“).
Das Lager ist **endlich** (Start 1500 BM, 600 MUN, 1000 TS, höchstens 100 000 je Sorte; vordere FOBs weiter 3000) und wird nur von den
**Werken** der Stadt gefüllt, die ihre Rohwaren über die **Einfuhr** holen und ihre Waren über **Straßen** liefern (§15 „Import“,
„Straßentransport“); Straßen am Lager und am Rathaus zählen als Anschluss. LKW laden am Lager und fahren zu den vorderen FOBs; ist es
leer, steht der Nachschub. **Lager zerstört:** Der ganze Vorrat ist verloren, Werke liefern nicht mehr (Waren verfallen), Bauen mit
Baumaterial und Markt stehen, bis ein neues Lager steht (die KI baut es sofort nach). Steht noch ein Außenlager, wird das dem Rathaus
nächste zum Hauptlager und bringt seinen Vorrat mit.
„Front-Lager“ in der Wirtschaftsanzeige zählt weiter nur die vorderen FOBs.

- **Startviertel:** Jede Seite beginnt mit einem fertigen kleinen Viertel nahe der Hauptstadt: 12 Zellen Straße, darunter Wohnen, Raffinerie (als 2 × 2-Werk) und Wohnen (Stufe 1),
  darüber nebeneinander die Großbauten **Kaserne** (4 × 4), **Fabrikhalle** (5 × 5, Stufe 1) und das **Lager** (2 × 2),
  die Raffinerie ist ein fertiges Werk, ohne Kosten an die Straße zum Lager angeschlossen.
  Eine ebenfalls kostenlose Straße führt vom Viertel zum nächsten Kartenrand, so führt die Raffinerie ab der ersten Sekunde Öl ein (§15 „Import“).
  Passt das Viertel nirgends, stehen Kaserne und Fabrikhalle einzeln so nah wie möglich an der Hauptstadt, je mit Straße zur Hauptstadt hin.
  So fließt Treibstoff von Anfang an und man kann sofort Soldaten und Fahrzeuge ausbilden.
- **Ausbildung in der Stadt:** Mit Stadt bildet die Hauptstadt **keine** Einheiten mehr aus (sie forscht weiter, schickt den kostenlosen Soldaten-Nachschub und hält das Lager).
  Truppen entstehen in drei Stadtgebäuden, die man im Baumodus ausweist wie andere Zonen (Straße daneben nötig,
  wachsen nach 15 s; Kaserne und Heliport erreichen Stufe 2 ab **300 Einwohnern** und Stufe 3 ab **900** (`CITY.trainerPop`, je danach 45 s Ausbau, kein Abstieg),
  die Fabrikhalle nur per Ausbau, siehe unten): **Kaserne** (80 Geld + 100 BM; Schütze, Panzerabwehr, Scharfschütze, Kommandeur),
  **Fabrikhalle** (150 Geld + 200 BM; LKW, Baufahrzeug, FOB-Fahrzeug, Schützenpanzer, Kampfpanzer, Flakpanzer, SAM, Flakpanzer Gepard, Panzerhaubitze, Bagger) und **Heliport** (200 Geld + 150 BM;
  Little Bird, Transporter, AH-64).
  BM kommt aus dem Lager der Hauptstadt.
  Sie zahlen **direkt aus der Stadt**: Geld aus der Kasse, Stahl aus dem Stadtlager, Einwohner als Truppen; kein LKW nötig, egal wo sie stehen.
  Gleichzeitige Ausbildungen von Kaserne und Heliport je Stufe 2 / 3 / 4 (`CITY.trainSlots`); die **Fabrikhalle** hat **Fertigungslinien 1 / 2 / 3** (`CITY.factoryLines`),
  sie wächst nicht von selbst: Knopf **Ausbauen** (I) auf Stufe 2 für **1000 Geld + 1000 BM**, auf Stufe 3 für **3000 Geld + 3000 BM**
  (`CITY.factoryUpgrade`, BM aus dem Lager der Hauptstadt, sofort fertig).
  **Warteschlange 10** (`BALANCE.queueMax`). **Bezahlt wird beim Start** eines Auftrags (Geld, Stahl, Einwohner, Platz im Einheitenlimit), nicht beim Einreihen;
  fehlt etwas, bleibt der Auftrag stehen, das Infofeld zeigt „Warten auf: Geld / Stahl / Einwohner / Einheitenlimit“, und er startet von selbst, sobald es reicht.
  Aufträge starten der Reihe nach (kein Überholen); ✕ nimmt den letzten zurück und erstattet nur, was schon bezahlt war. Strom 2 / 8 / 6 je Stufe, keine Arbeitsplätze.
  Antippen wählt das Gebäude: Befehlskarte mit den Einheiten (wie früher an der Hauptstadt, ausgegraut mit Grund: Geld, Einwohner, Stahl, Forschungsstufe, Limit), Abbruch, Baumodus, Abreißen;
  Info zeigt Stufe von 3 und den Weg zur nächsten (Einwohner bzw. Ausbaupreis), was es ausbildet, und die Warteschlange.
  Neue Einheiten erscheinen am Gebäude und laufen zum Sammelpunkt (Standard: eine Zelle Richtung Konfliktzone; Rechtsklick setzt ihn).
  Abreißen oder Räumen erstattet die laufenden Aufträge (Geld und Stahl), wird das Gebäude zerstört, verfällt sie.
  Wie alle Stadtgebäude überall baubar (keine FOB nötig), auch nah an der Front; dort sind sie aber Ziel (300 / 500 / 800 HP).
  Ohne Stadt bleibt alles wie bisher (die Hauptstadt bildet alles aus).
- **Großbauten mit gerader Kantenlänge:** **Kraftwerk** 2 × 2 Zellen (als ganze Anlage gezeichnet wie die Werke, siehe dort),
  **Kaserne** 4 × 4 (schöner: zwei Unterkünfte mit Ziegeldach und Fensterreihen um den Exerzierplatz mit Fahne in Teamfarbe, Fahrzeugschuppen mit Toren, Wache mit Schranke an der Zufahrt von Süden,
  Lkw und Jeep, Bäume, Zaun; ab Stufe 2 Stabsgebäude, Hindernisbahn und Schützenpanzer, Stufe 3 Wachtürme mit Kanzel in allen vier Ecken und ein Panzer auf dem Platz),
  **Fabrikhalle** 5 × 5 (schöner: Montagehalle mit gläsernem Sheddach, Wellblech und drei Rolltoren, Verwaltung mit Fensterreihen, Streifen in Teamfarbe und Vordach, Schornstein, Tanklager,
  zur Straße eine offene Werkstatt mit fünf Reparaturplätzen nebeneinander (Fahrschienen der Hebebühne, Warnstreifen an der Einfahrt, Kranbahn mit Laufkatze,
  Vordach über Werkzeugschränken und Werkbänken, Ölfässer, Reifen); ab Stufe 2 Lackiererei, zweite Halle mit Satteldach und Containerlager,
  Stufe 3 dritte Halle, zweiter Schornstein und gelber Portalkran).
  **Ausstellungsstücke:** Auf der Kaserne stehen die Soldaten jeder Art angetreten an der Antrittslinie sowie ein LKW (ab Stufe 2 Schützenpanzer, Stufe 3 Kampfpanzer).
  Sie tragen eine sandfarbene Grundierung ohne Teamfarbe, damit man sie nicht für echte Einheiten hält (`SHOWROOM` in `unitpaint.js`, `show` in `bigbuild.js`); anklicken lassen sie sich nicht.
  Nur Bild: Größe, Werte und Wirkung unverändert.
  Preis je Gebäude wie bisher je Zelle, Trefferpunkte 300/500/800 × Kantenlänge, Pflege-Umkreis ab dem Gebäuderand.
  Gerade Großbauten liegen mit ihrer Mitte zwischen vier Zellen; im Baumodus folgt das Quadrat dem Finger.
  Bild: Kaserne, Fabrikhalle und Flughafen `js/render/bigbuild.js` (2D von oben,
  isometrisch jeder Körper einzeln in der Tiefenordnung, richtig für jede Drehung), Kraftwerk `js/render/works.js`.

- **Heilen und Reparieren, Krankenhaus:** Die Gebäude, die Einheiten ausbilden, pflegen sie auch: **Kaserne** heilt Soldaten, **Fabrikhalle** repariert Bodenfahrzeuge,
  **Heliport** repariert Hubschrauber, jeweils eigene Einheiten im **Umkreis von 2 Feldern** (Stadtzellen, gemessen von der Gebäudemitte bis zur Einheit, (2 + ½) × 64 px).
  Neues Stadtgebäude **Krankenhaus** ✚ (120 Geld + 80 BM, Strom 6 je Stufe, keine Arbeitsplätze, Straße daneben nötig wie alle): heilt eigene Soldaten im **Umkreis von 3 Feldern**.
  Tempo als Anteil der vollen HP je Sekunde auf Stufe 1: Kaserne 2 %, Fabrikhalle 2 %, Heliport 3 %, Krankenhaus 5 % (0 auf voll in 50 / 50 / 33 / 20 s); Stufe 2 × 1,5, Stufe 3 × 2;
  Strommangel bremst im Verhältnis.
  Gepflegt wird erst **6 s nach dem letzten Treffer** (nicht mitten im Gefecht); mehrere Gebäude in Reichweite zählen nicht doppelt, das schnellste gilt.
  Soldaten heilen gratis, **Fahrzeuge kosten Stahl** aus dem Stadtlager: die Hälfte ihres Stahlpreises für eine volle Reparatur (Kampfpanzer 60, Schützenpanzer 30), ohne Stahl keine Reparatur.
  **Werkstatt der Fabrikhalle** (Paket „Werkstatt“): Die südliche Zellenreihe der Fabrikhalle ist eine offene Werkstatt mit **5 Reparaturplätzen** nebeneinander.
  Sie ist für das eigene Team befahrbar (wie ein Tor), für den Gegner und für Bauten gesperrt. **Rechtsklick mit Fahrzeugen auf die eigene Fabrikhalle** (Befehl `workshop`)
  schickt jedes auf einen freien Platz (nächstes Fahrzeug zuerst); ohne freien Platz warten sie vor der Werkstatt und werden dort im Umkreis repariert.
  Auf einem Platz geht die Reparatur **× 1,5** so schnell (`CITY.care.workshop.mul`). Die KI schickt beschädigte Fahrzeuge beim Rückzug auf einen freien Platz.
  Eine Einheit, die gerade gepflegt wird, zeigt ein kleines grünes Kreuz links am Lebensbalken; ein gewähltes Pflegegebäude zeigt seinen Umkreis grün.
  Insassen (im Hubschrauber) werden nicht gepflegt.
  Die KI baut ab 10 Arbeitsstätten ein Krankenhaus (`CITY.ai.hospitalFrom`).
  **Kerosin** tanken Hubschrauber nicht hier, sondern gelandet auf ihrem Heliport aus dem nächsten Kerosintank (`docs/prd/stadt-luft.md`, Heliport).
  Werte: `CITY.care` in `js/data/city.js`.
- **Universität:** Mit Stadt braucht **jede** Forschung eine fertige Universität (eine reicht, ihre Stufe zählt nicht für die Forschung). Uni-Arbeitsplätze: 8/16/28 je Stufe.
- **Rechenzentrum:** beschleunigt die Forschung: jede Stufe jedes Rechenzentrums +20 %, alle zählen, höchstens dreifaches Tempo (`CITY.research`).
  Arbeitsplätze 6/12/20.
  (Der frühere Forschungsast KI ist jetzt der Ast Elektronik und KI für alle.)
- **Strom:** Grundversorgung 40, jedes Kraftwerk liefert 60/120/200 je Stufe (mal Besetzung).
  Verbrauch je Stufe: Wohnen 1, Gewerbe und Markt 3, Werke 8–10 (Stahlwerk 10, Raffinerien und Munitionswerk 8), Güterbahnhof 6, Uni 12, Rechenzentrum 30 (`CITY.power`).
  Reicht der Strom nicht, arbeiten alle Werke, der Güterbahnhof und die Forschung im Verhältnis Angebot/Verbrauch langsamer.
  Anzeige im Baumodus: „Strom Angebot/Verbrauch“, ⚠ bei Mangel.
- **Zufriedenheit:** 0–100 %, aus Grundwert 20 %, Gewerbe (bis 35 %, nur mit Baumaterial-Versorgung, Nenner arbeitsfähige Einwohner),
  Sicherheit (25 %, sinkt mit Treffern in der Stadt in den letzten 60 s; ab 10 Treffern null) und Strom (20 %).
  Sie wirkt als Faktor 0,7–1,1 auf Erträge und Steuern und beschleunigt den Zuzug.
  Die KI baut Kraftwerke bei knappem Strom (15 % Reserve), eine Uni ab 6 Arbeitsstätten (Zellen, auch Gewerbe), ein Rechenzentrum ab 16 und nur mit Uni;
  Zonen setzt sie nur auf Zellen, auf denen wirklich gebaut werden kann.
- **Baugebiet (Daniels Entscheidung, Schalter „Baugebiet“ im Startmenü, Standard **an**, gemerkt;
  `Game({ buildRules })`, ohne Angabe **aus**):** Stadtgebäude, Fabriken und Markt lassen sich nur noch dort bauen, wo **alle** der folgenden Bedingungen gelten (Werte:
  `CITY.build` in `js/data/city.js`; Prüfung `buildWhy` / `buildAllowed` in `js/game/city/cells.js`):
  1. **Eigenes Gebiet:** Die Zelle liegt im Gebiet des Teams: um die Hauptstadt (10 Zellen),
     um jede fertige FOB (`CITY.build.fobClaim` = 6 Zellen, ohne Schalter 4) und um jedes fertige Stadtgebäude (`CITY.build.buildingClaim` = 3 Zellen ab dem Gebäuderand, gemessen von der echten Mitte;
     ohne Schalter 2 Zellen um die Ankerzelle).
     Damit passt auch schräg neben ein Gebäude noch ein 2 × 2-Großbau.
     Großbauten (Werke 2 × 2, Universität …) dürfen am Rand über die Grenze ragen:
     jede Zelle des Quadrats muss höchstens ⌊n/2⌋ Zellen vom Gebiet entfernt liegen (Universität 3 × 3 und Werk 2 × 2 bis 1 Zelle).
     **Kaserne und Fabrikhalle** (`CITY.build.anyClaim`, Paket „Großbau am Gebietsrand“) dürfen gesetzt werden,
     sobald **eine einzige Zelle** ihrer Fläche im Gebiet liegt;
     die übrigen Zellen dürfen beliebig weit hinausragen.
     Die Regeln 2 bis 4 (erkundet, Feind, Konfliktzone) und das eigene Viertel gelten weiter für jede Zelle, der Anschluss (5) wie bei allen Großbauten
     (Prüfung `claimWhy` in `fitBig`; die KI nutzt dieselbe Prüfung, auch für die Kaserne an der Lagerhalle).
     Bahn und Rollfeld sind wie Straßen vom Gebiet frei.
     Im Baumodus zeichnet das Spiel die Grenze des Gebiets als dünne Linie in der Teamfarbe.
  2. **Erkundet:** Das Team hat die Zelle schon einmal aufgedeckt (Kriegsnebel, „unerkundetes Gelände: erst aufklären“).
  3. **Nicht nahe dem Feind:** Kein Zentrum einer Stadtzelle liegt näher als 500 px (`enemyR`) an einer **sichtbaren** gegnerischen Bodeneinheit (keine Flugzeuge oder Hubschrauber)
     oder an einem gegnerischen Gebäude bzw. gegnerischen Stadtgebäude (dort gilt die Sicht nicht).
  4. **Nicht in der Konfliktzone** (`CITY.build.noZone`).
  5. **Anschluss ans Straßennetz** (Paket „Straßen“, Teil 1; Schalter `CITY.build.needRoad`): Die Zelle grenzt (4er-Nachbarschaft) an eine Straße,
     die mit dem Lager der Hauptstadt verbunden ist (eigene Straßen und Stadtstraßen der Karte; Bahn und Rollfeld sind keine Straße, Paket „Fliegerhorst-Anschluss“;
     höchstens `CITY.transport.maxDist` = 260 Schritte vom Lager; wie `mainRoadReach`).
     Großbauten: eine Randzelle des Quadrats genügt.
     Wohnen, Gewerbe und BM-Werk dürfen wie beim Straßenanschluss (`hasRoad`) auch über ein direkt benachbartes Gebäude gleicher Art angeschlossen sein, das selbst an einer solchen Straße liegt.
     **Ausgenommen:** Straßen, Gleise, Bahn und Rollfeld (ein Güterbahnhof dagegen braucht Anschluss wie ein Gebäude).
     Der **Stellplatz** des Fliegerhorsts ist ebenfalls ausgenommen: er braucht stattdessen eine Verbindung zur Startbahn (`airLinkWhy`, PRD §15 „Stellplatz“), auch ohne Baugebiet.
     Der **Tower** steht frei (ohne Anschluss).
     Der **Heliport** braucht eine Straße zum Lager oder ein Rollfeld, das mit einer Bahn verbunden ist (`heliLinkWhy` in `cells.js`, Meldung „Heliport braucht …“).
     Gebäude, die ihren Anschluss später verlieren, bleiben stehen; die Regel gilt nur beim Bauen.
     Im Baumodus sind solche Zellen dunkel wie die übrigen gesperrten; Meldung „Nur an einer Straße bauen, die mit dem Lager der Hauptstadt verbunden ist“.
     Prüfung: `buildWhy` (Einzelzellen), `roadLinkWhy` (ganze Gebäude, `fitBig`), Maske `roadLinked` je Stadtstand zwischengespeichert (`js/game/city/cells.js`).
  **Straßen** (Befehl `road`) dürfen außerhalb des Gebiets liegen; die Regeln 2 bis 4 gelten für sie auch.
  **Abreißen eigener Stadtzellen** bleibt überall erlaubt; **Bäume fällen und Kartenhäuser abreißen** per Stadt-Werkzeug „Räumen“ gilt dagegen nur im erlaubten Bereich
  (Eroberung: nur im eigenen Viertel; mit Baugebiet: erkundet, außerhalb der Konfliktzone, nicht nahe am Feind; in der Konfliktzone räumt der Bagger vor Ort).
  Die Meldung nennt den Grund („Nur im eigenen Gebiet bauen …“, „Unerkundetes Gelände:
  erst aufklären“, „Zu nah am Feind“, „Nicht in der Konfliktzone“, „Nur an einer Straße bauen, die mit dem Lager der Hauptstadt verbunden ist“).
  Startviertel und Anschlüsse beim Spielstart bauen ohne Regel.
  Die KI prüft dieselben Regeln, bevor sie Befehle schickt; mit Regel erzeugt sie weiter Stahl und Munition (`test/cityprod.test.js`).
  Mit Anschlusspflicht baut sie erst Straße, dann Gebäude: Gebäude nur an verbundenen Straßen, neue Straßen nur dort, wo sie das verbundene Netz verlängern, und sie verlängert ihr Netz,
  wenn um den Anker zu wenige freie Anschlusszellen liegen (`CITY.ai.linkSpare`, `linkBm`, `linkTries`, `linkRetry`); sie lässt beim Bauen Ausgänge offen,
  damit ihr Netz nicht von eigenen Gebäuden eingeschlossen wird (`linkOutlets`), schließt keine kleine freie Fläche ein (`passReach`, Paket „Stadt ohne Taschen“),
  schließt ein FOB-Viertel zuerst mit einer Straße an (sonst baut sie an der Hauptstadt) und plant den Fliegerhorst an einer Stelle neben der Bahn; die Bahn braucht dafür keine Straße,
  Kerosintank und Munitionslager bekommen ihre Straße zum Lager vor dem Bau (Paket „Fliegerhorst-Anschluss“).
- **Überall bauen (ohne Baugebiet):** Die erste FOB heißt **Hauptstadt**.
  Stadtgebäude, Straßen, Gleise, Fabriken und Markt lassen sich **überall auf der Karte** bauen, wo nichts im Weg steht (nicht auf Zellen des Gegners).
  FOBs außerhalb der Hauptstadt braucht man nur noch für militärische Gebäude (Bauradius).
  Im Baumodus sind gesperrte Zellen dunkel.
  Das Gebiet (Kreise um Hauptstadt, FOBs und Stadtgebäude, `CITY.territory`) wird trotzdem berechnet:
  Die KI plant darin ihre Stadt, und mit Schalter „Baugebiet“ an gilt stattdessen die Regel „Baugebiet“ oben (Gebiet sichtbar im Baumodus).
- **Bedienung (direkt auf der Karte):** großer Knopf **🏙 Stadt** rechts unter der oberen Leiste,
  kleiner Knopf „Stadt“ in der Leiste oder Taste **Y** schaltet den **Baumodus** ein (das Spiel läuft weiter).
  Rechts erscheint die Werkzeugleiste (in Gruppen mit Überschrift: Grundlagen, Wohnen & Gewerbe, Ressourcen, Einheiten, Stadt, Fliegerhorst): **Straße** (10 BM je Zelle),
  **Gleis** (5 Geld und 5 BM je Zelle), **Wohnen** (20 Geld), **Gewerbe** (30), **Baumaterial-Werk**, **Munitionswerk**, **Raffinerie** (je 40), **Stahlwerk** und **Kerosin-Raffinerie** (je 50),
  **Güterbahnhof** (300 Geld und 200 BM, Einfuhr), **Markt** (60), Kraftwerk, Universität, Rechenzentrum, **Kaserne**, **Fabrikhalle**, **Heliport**, Fliegerhorst-Bausteine **Bahn**, **Stellplatz**,
  **Tower**, **Kerosintank**, **Munitionslager**, **Räumen** (kostenlos, keine Erstattung; fällt auch Bäume, siehe unten), dazu **Handel** (öffnet das Marktmenü), „Zur Stadt“ (Kamera zur Hauptstadt),
  „▴ Einklappen“ (Menü ausblenden, der Stadt-Knopf holt es zurück) und „Fertig (Y)“ (auch Esc).
  Mit einem Finger oder der linken Maustaste zieht man auf der Karte ein Rechteck, zwei Finger schieben und zoomen weiter.
  Mit der Maus zeigt das Spiel schon vor dem Klick unter dem Zeiger, wo gebaut würde: die Zelle bzw. das Quadrat des Großbaus in der Farbe des Werkzeugs,
  rot, wenn dort nicht gebaut werden darf (Räumen: rot auf leerer Zelle); bei Tower, Kerosintank und Munitionslager auch der Umkreis.
  Im Baumodus sind gesperrte Zellen dunkel.
  Reicht das Geld nicht für alle Zellen, werden die ersten bezahlt.
  **Nichts überbauen:** Gebaut wird nur auf leeren Zellen; liegt im Rechteck schon etwas (auch eine eigene Straße oder ein anderes Stadtgebäude),
  bleibt es stehen und wird übersprungen („Belegte Zellen bleiben, wie sie sind: erst räumen“, ist nur Belegtes darin: „Dort steht schon etwas: erst räumen“).
  Erst **Räumen**, dann neu ausweisen.
  **Bäume fällen:** Räumen über Bäumen (Einzelbäume, Stadtbäume, Wald) fällt sie kostenlos:
  Die Zelle wird frei für Gebäude und Einheiten (für alle Teams, Bäume sind Karte), auf dem Boden bleibt eine Lichtung mit Baumstümpfen.
  Gefällt wird nur, wo danach gebaut werden kann; Fels, Wasser, steile Hänge, Wachtürme, Zug,
  Mauern und der Platz um die Hauptstadt bleiben gesperrt („Nur Bäume und Häuser lassen sich räumen, kein Fels, Wasser, Turm oder Mauer“).
  **Häuser abreißen:** Räumen reißt auch **Wohnhäuser, Hallen und Fabriken der Karte** ab (in der Zonenstadt und außerhalb, `CITY.clearable`), kostenlos wie das übrige Räumen: Ein Gebäude,
  das eine geräumte Zelle berührt, verschwindet ganz (aus der Karte, der Häuserliste für den Häuserkampf und dem Wegraster; seine Zellen werden für alle Teams frei, außer wo noch anderes sperrt).
  **Besetzte Häuser** (eigene oder gegnerische Truppen drin) bleiben stehen („Besetzte Häuser lassen sich nicht räumen“); Ruinen lassen sich abreißen.
  So passt auf einen großen Block der Zone ein Fliegerhorst.
  Auf ausgewiesenen Zellen zeigt die Karte keine Bäume mehr.
  Gespeichert im Feld `felled` der Stadt (alte Spielstände bekommen es beim ersten Fällen).
  Ausgewiesene, noch nicht gebaute Zellen zeigen einen Balken:
  hell = wächst (voll nach 15 s), rot = kein Straßenanschluss (dann meldet das Ausweisen auch „Gebäude wachsen nur mit einer Straße direkt daneben“).
  Oben steht ein Streifen mit Einwohnern, Truppen, freien Einwohnern, Arbeit, Steuern, Stahl, Einfuhr je Rohware und Lager der Hauptstadt mit Ertrag je Sekunde.
- **Wachstum:** Eine ausgewiesene Zone wächst nur mit **Straße als Nachbarzelle**; bei **Wohnen und Gewerbe** und beim **Baumaterial-Werk** genügt auch **genau eine Zelle gleicher Art dazwischen**,
  die selbst direkt an der Straße liegt (Wohnen-Wohnen-Straße ok; Wohnen-Gewerbe-Straße gilt nur für das Gewerbe, nicht für das Wohnen; keine längeren Ketten).
  Nach 15 s steht Stufe 1, weitere Stufen (bis 3) nach je 45 s, aber nur bei **Bedarf**: Wohnen wächst, wenn Arbeitsplätze ≥ 80 % der Einwohner da sind;
  Gewerbe und Werke wachsen, wenn Einwohner ≥ 80 % der Arbeitsplätze da sind; Gewerbe nur, solange seine Arbeitsplätze höchstens ein Viertel der arbeitsfähigen Einwohner ausmachen (eigene Nachfrage).
  Wachsende Zellen sind Baustellen mit Fortschrittsbalken (rot = ohne Straßenanschluss), „?“ = ohne Straßenanschluss, Punkte = Stufe.
- **Einwohner:** Wohnplätze 8 / 20 / 40 je Stufe. Einwohner ziehen mit 2/s ein, bis alle Wohnplätze voll sind (ohne jeden Arbeitsplatz nur 4), und wandern ab, wenn Wohnraum fehlt.
- **Einwohner als Truppen:** Jede **ausgebildete** Einheit braucht freie Einwohner:
  1 je Soldat, LKW, Baufahrzeug und Kommandeur, 3 je Schützen- und Kampfpanzer, 2 je Flak, SAM und Hubschrauber (`CITY.crew`).
  Startarmee und kostenloser Soldaten-Nachschub kosten keine.
  Frei = Einwohner − lebende ausgebildete Einheiten − laufende Aufträge; reicht es nicht, wartet der Auftrag („Warten auf: Einwohner“).
  Truppen wohnen weiter in der Stadt, arbeiten aber nicht und zahlen keine Steuern.
  Fällt eine Einheit, verliert die Stadt ihre Einwohner; neue ziehen mit 2/s nach.
  Wohnen wächst, wenn Arbeitsplätze ≥ 80 % der arbeitsfähigen Einwohner da sind, Arbeitsstätten, wenn arbeitsfähige Einwohner ≥ 80 % der Arbeitsplätze sind.
- **Flucht:** Wird in einer Wohnzelle **in der Konfliktzone** oder einer Nachbarzelle geschossen oder schlägt dort etwas ein, fliehen ihre Bewohner:
  die Zelle zählt nicht mehr als Wohnraum, bis 60 s Ruhe war; dann ziehen Bewohner langsam (2/s) zurück.
  Leere Häuser zahlen keine Steuern.
- **Arbeit:** Arbeitsplätze in Werken 8 / 20 / 40, im Gewerbe 6 / 14 / 28 je Stufe. Alle Arbeitsplätze sind im gleichen Maß besetzt (Einwohner ÷ Arbeitsplätze, höchstens 100 %).
- **Stadtgebäude wählen:** Ein eigenes fertiges Stadtgebäude (nicht Straße) antippen oder anklicken wählt es, auch wenn Einheiten gewählt sind (isometrisch zählt auch das Dach).
  Unten links stehen Name, Stufe (von 3), Trefferpunkte und je Art Wohnplätze (mit Einwohnern der Stadt), Arbeitsplätze,
  Leistung der Stadt (Werke: Ertrag je Sekunde und Einfuhr, Güterbahnhof: Einfuhr je Sekunde, Kraftwerk: Strom),
  der Hinweistext der Werkzeugleiste und Warnungen (keine Straße daneben, Strommangel, Bewohner geflohen; Lieferziel und Stau, siehe „Straßentransport“).
  Aktionen: **Handel** (nur Markt, T), **Baumodus** (Y), **Abreißen** (Entf, kostenlos, keine Erstattung) und Abwählen.
  Stadtgebäude werden nur einzeln gewählt (nicht mit Rahmen oder Umschalt zusammen mit Einheiten).
- **Angriff auf die Stadt:** Jedes fertige Stadtgebäude (nicht Straßen) ist ein Ziel mit 300 / 500 / 800 Trefferpunkten je Stufe und zählt als Gebäude (Schaden „struct“).
  Einheiten und Geschütze schießen von selbst darauf, wenn kein anderes Ziel in Reichweite ist; Rechtsklick oder Tippen auf ein sichtbares gegnerisches Stadtgebäude befiehlt den Angriff;
  Granaten und Mörser treffen es mit Flächenschaden.
  Beschädigte Gebäude werden dunkler (2D) oder rauchen (isometrisch).
  Zerstört bringt es dem Angreifer die Gebäudeprämie (20 % von 100 BM je Stufe) und wird **Ruine** (Schutt, begehbar; ein Schutthaufen in den Farben des Gebäudes, siehe „Baustellen und Ruinen“);
  nach 30 s wächst die Zelle von selbst neu (Wiederaufbau, wie beim Ausweisen).
  Verteidigt wird mit den üblichen Mitteln (Truppen, Gefechtstürme, Mörser, Flak im Bauradius einer FOB).
- **KI:** baut in Ringen von der Hauptstadt nach außen (jede dritte Zeile und die Spalte durch die FOB werden Straße,
  dazwischen Zonen) und jeden dritten Takt ein kleines Viertel (Radius 3 Zellen) an einer vorderen FOB.
  Welche Zone sie ausweist, richtet sich nach Bedarf: Wohnen, wenn Wohnraum fehlt oder ihre Truppen ihn aufbrauchen,
  sonst Gewerbe, BM-Werk, Munitionswerk, Raffinerie, Kerosin-Raffinerie, Stahlwerk und Markt im Verhältnis 2 : 2 : 3 : 3 : 1 : 2 :
  0,3 (`CITY.ai.mix`), dazu 1,5 Wohnzellen je Arbeitsstätte (`resPerWork`).
  Paket „KI-Munition“ (vorher 2 : 3 : 2 : 2 und 1,2): Baumaterial lag im Überfluss, Munition und Treibstoff der Hauptstadt an `keep`, die Werke
  liefen mit zu wenig Arbeitern zu 50 bis 70 %. Gemessen (20 min, Seeds 3, 5, 7, 11): Munition der Hauptstadt im Mittel 1382 statt 679
  (bei allen 8 Teams mehr), Treibstoff 1926 statt 1472, FOB-Lager 860 statt 792, Ausbildung 43 statt 38,5, Abschüsse gleich.
  Takt 12 / 8 / 5 s (Leicht / Normal / Schwer), 4 Zellen je Takt, solange danach 500 / 300 / 200 Geld für die Armee übrig bleiben.
  Sie verkauft Sorten über 2700 am Markt, kauft Stahl nur, wenn eine Ausbildung daran scheiterte (`steelWait`),
  und Baumaterial unter 120. Seit v5.20 verbindet sie bis zu 4 Gebäude je Takt ohne Lieferweg oder Pendlerweg per `connectRoad` mit dem Lager (oder dem Netz des Ziels), bezahlt mit Baumaterial,
  höchstens 30 neue Straßenzellen.
  Auf Normal alle 240 s, auf Schwer alle 150 s schickt sie bis zu 4 untätige Fahrzeuge zu einem erkundeten Gebäude der Spielerstadt.
- **Freie Planung der KI (Stufe 6):** Die KI plant nach Engpässen: Wohnen, wenn Wohnraum oder freie Einwohner (unter 8) fehlen; sonst zählt im Mix jede knappe Zone 4-fach: BM-Werk bei unter 800 BM,
  Munitionswerk bei unter 800 MUN, Raffinerie bei unter 800 TS, Kerosin-Raffinerie bei weniger als 200 Kerosin im Stadtlager, Stahlwerk bei unter 300 Stahl, Gewerbe bei unter 400 Geld.
  90 s lang baut sie nichts im Umkreis von 3 Zellen um einen Treffer auf ihre Stadt.
  Wird ein Stadtgebäude beschossen, schickt sie bis zu 6 bewaffnete Bodeneinheiten aus bis zu 2500 px dorthin (höchstens alle 12 s; Werke zuerst).
  Ihre Angriffe zielen nach Wert geteilt durch Entfernung: Stahlwerk, Raffinerie, Kerosin-Raffinerie, Munitionswerk, Güterbahnhof, Kraftwerk, Fabrikhalle,
  Heliport und Fliegerhorst (Stellplatz, Tower) zuerst (Wert 3), dann Kaserne, Rechenzentrum, Kerosintank, Munitionslager (2,5), BM-Werk, Markt, Universität, Krankenhaus (2), Gewerbe (1),
  zuletzt Wohnen (0,5) (Feld `target` im Register `js/data/citykinds.js`, daraus `CITY.ai.targetValue`).
- **KI und Ausbildungsgebäude:** Fehlt ihr eine Kaserne oder Fabrikhalle (zerstört), weist sie die zuerst wieder aus (nach Strom); einen Heliport, sobald Hubschrauber freigeschaltet sind;
  ab 14 Arbeitsstätten je eine zweite Kaserne und Fabrikhalle (`CITY.ai.producers`, `moreFrom`).
  Sie bildet in der kürzesten Warteschlange aus (Kommandeur in der Kaserne); ohne Heliport keinen Späher.
- **Stand:** Alle sechs Stufen aus §13 sind gebaut (Strom, Zufriedenheit, Universität und Rechenzentrum).
