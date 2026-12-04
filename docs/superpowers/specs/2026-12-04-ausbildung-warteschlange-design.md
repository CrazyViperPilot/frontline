# Ausbildung: Warteschlange, Fertigungslinien, Stufen nach Einwohnern

Stand: 2026-12-04, im Gespräch mit Daniel entworfen.

## Warum

Daniel reiht Einheiten ein, und sie kommen **fast gleichzeitig** heraus. Gewohnt aus anderen RTS ist: nacheinander.
Ursache: Die ersten 2 / 3 / 4 Einträge laufen parallel (`CITY.trainSlots` je Stufe), und Kaserne und Fabrikhalle sind
nach etwa 2 Minuten schon auf Stufe 3. Gemessen wurde das an 3 Seeds (3, 7, 11), KI gegen KI über 25 min: in allen
6 Städten nach 2 min Stufe 3. Die Stufen spielen also kaum eine Rolle, und niemand sieht, wie sie entstehen.

## Ziele

1. Alle Ausbildungsgebäude (Kaserne, Fabrikhalle, Heliport, Stellplatz, ohne Stadt auch die Hauptstadt):
   **Warteschlange 10** (`BALANCE.queueMax`), **bezahlt wird beim Start** eines Auftrags, nicht beim Einreihen.
2. Fehlt beim Start etwas, bleibt die Schlange stehen. Das Infofeld zeigt dann
   **„Warten auf: Geld / Stahl / Einwohner / Einheitenlimit“** (alle fehlenden Gründe). Sobald es reicht, startet der Auftrag von selbst.
3. **Fabrikhalle:** Fertigungslinien 1 / 2 / 3 je Stufe. Die Stufe **kauft man** mit dem Knopf „Ausbau“, sie wächst nicht mehr von selbst.
4. **Kaserne und Heliport:** gleichzeitige Ausbildungen wie heute (`CITY.trainSlots` 2 / 3 / 4). Die Stufe hängt
   an den **Einwohnern der Stadt**: **Stufe 2 ab 300, Stufe 3 ab 900**. Ist die Schwelle erreicht, folgen wie bisher 45 s Ausbau (Baustelle).
   Es gibt **keinen Abstieg**, wenn die Einwohnerzahl später sinkt.
5. **Infofeld:** Stufe mit Höchststufe und Weg zur nächsten Stufe, z. B. „Stufe 1 von 3 · Stufe 2 ab 300 Einwohnern (jetzt 214)“,
   auf Stufe 3 „Höchststufe“. Bei der Fabrikhalle stattdessen „Ausbau auf Stufe 2: 1000 Geld, 1000 BM“.

## Nicht-Ziele

- Kein Endlos- oder Wiederholmodus (verworfen).
- Keine eigene Schlange je Linie: Alle Linien bedienen die eine Schlange, wie heute.
- Kaserne und Heliport bekommen keinen kaufbaren Ausbau.
- Wachstum der übrigen Stadtzellen bleibt unverändert.

## Was es nicht werden darf

- Eine Schlange, die ohne erkennbaren Grund stillsteht. Ein Stillstand braucht immer den Grund im Infofeld.
- Bezahlen beim Start darf keine Lücke öffnen: Ein laufender Auftrag ist bezahlt, ein wartender nicht. Abbruch erstattet nur, was bezahlt wurde.

## Ansätze (besprochen)

- **A) Kaserne einspurig mit kürzeren Zeiten:** zuerst vorgeschlagen, verworfen. Daniel will die Kaserne lassen, wie sie ist.
- **B) Einspurig ohne Zeitausgleich:** verworfen, Infanterie wäre zu langsam.
- **C) Linien wie heute, nur versetzt gestartet:** verworfen, behebt das Gefühl nur halb.
- **Gewählt:** Kaserne und Heliport parallel wie heute, aber mit Stufen nach Einwohnern statt nach 45-s-Takt;
  Fabrikhalle 1 / 2 / 3 Linien per Kauf; für alle 10 Plätze und Zahlen beim Start.

## Festgelegte Werte (in `js/data/`, mit deutschem Kommentar)

| Wert | Ort | Wert |
|---|---|---|
| Länge der Warteschlange | `BALANCE.queueMax` (`QUICK`) | 10 (heute 5) |
| Linien der Fabrikhalle je Stufe | neu, z. B. `CITY.factoryLines` | [0, 1, 2, 3] |
| Ausbau der Fabrikhalle | neu, z. B. `CITY.factoryUpgrade` | Stufe 2: 1000 Geld + 1000 BM; Stufe 3: 3000 Geld + 3000 BM, kein Stahl (Daniel: der Ausbau soll spürbar sein) |
| Einwohnerschwellen Kaserne, Heliport | neu, z. B. `CITY.trainerPop` | [0, 0, 300, 900] |

## Entscheidungen des Entwerfers (Claude), zur Prüfung

- **Beim Einreihen** wird nur geprüft, was sich nicht ändern kann: Gebäude, Einheit, Forschung, ein Kommandeur je Team
  (zählt Einträge in der Schlange, wie heute) und Stellplatz bzw. Heliport (ein Luftfahrzeug je Platz).
  Geld, Stahl, Einwohner und Einheitenlimit werden **beim Start** geprüft und bezahlt.
- **Wartende Einträge** belegen weder Einwohner noch Einheitenlimit. Erst laufende Einträge zählen dort mit
  (`freePop` und `slotsUsed` zählen nur bezahlte Einträge).
- **Start in Reihenfolge:** Kann der vorderste wartende Auftrag nicht starten, wartet auch der dahinter (kein Überholen).
- **Abbruch (✕):** nimmt den letzten Eintrag. Erstattet wird nur, wenn er schon bezahlt (gestartet) war.
  Abreißen erstattet alle bezahlten Einträge, Zerstörung wie heute.
- **Bestehende Fabrikhallen** (Startviertel, KI) starten auf Stufe 1. Das Aussehen der Stufen 2 und 3 (zweite und dritte Halle) bleibt.
- **Ausbau der Fabrikhalle** nutzt den vorhandenen Befehl `cityUpgrade` (bisher nur Stellplatz) und dessen Knopf auf der Befehlskarte.
- **KI:** baut die Fabrikhalle aus, sobald nach dem Kauf eine Geldreserve bleibt (Muster `CITY.air.upgradeAiReserve`).
  Ihre Schlangengrenzen (`QUEUE_LONG`, `QUEUE_SHORT`, `TRUCK_QUEUE_MAX`, `JET_QUEUE`) gelten weiter.
  Weil sie jetzt erst beim Start zahlt, ist mit `npm run metrics` zu prüfen, ob sie zu viel einreiht.
- **Spielstand:** Ein Eintrag der Schlange bekommt ein Feld `paid`. Alte Spielstände: Einträge gelten als bezahlt.

## Dem Umsetzenden überlassen

- Wortlaut und Platz der Infozeilen, Anzeige wartender Einträge in der Schlange (z. B. ausgegraut).
- Wo genau der Start eines Auftrags geprüft wird (`js/game/economy.js` und `js/game/city/economy.js`, beide Schleifen über `trainSlots`).

## Mitzupflegen (Regeln 6, 7)

`docs/prd/stadt.md`, `docs/prd/ressourcen-bau.md`, `docs/prd/ki-konstanten.md` (falls neue KI-Werte), Eintrag unter `docs/changes/`,
Hilfe `js/ui/helptext.js` und `js/ui/menu/start-html.js`, `docs/feature-landkarte.md`, Tests zur Schlange und zur Bezahlung.
