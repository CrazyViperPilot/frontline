# Entwurf „Unterhalt“: Armeegröße kostet laufend (nur Entwurf, nicht gebaut; Daniel entscheidet)

Befund: Fast nur die Ausbildung wächst mit der Armee. Einwohner und das Einheitenlimit bremsen in den Messungen nicht.
In der Eroberung hat eine KI nach 30 min im Mittel 76 Einheiten, höchstens 121.
Dieses Dokument misst den Stand, entwirft zwei Varianten und schätzt ihre Wirkung.
Code wird erst gebaut, wenn Daniel entschieden hat. Danach gilt das Rezept `docs/rezepte/neues-spielsystem.md`.

## 1. Messung (Stand v5.363, KI gegen KI, Normal)

Gemessen mit `npm run econ -- --min 30 [--conquest --players 4]` (Seeds 3, 7, 11; Fluss, Forschung, Baugebiet an).
Die Armee kam aus einem Zusatzskript mit denselben Partien: je Minute und Team lebende Einheiten samt Passagieren,
Plätze, Armeewert (Summe `cost.money`) und `c.made`. Die Werte sind Mittel über die Teams, die nach 30 min noch leben
(Eroberung 12, klassisch 6). Die Raten gelten für die Minute vor der Marke und streuen deshalb.

| min | Eroberung: Einheiten Mittel (höchstens) | Plätze | Armeewert | Ausbildung Geld/s | Einkommen Geld/s | klassisch: Einheiten | Plätze | Armeewert | Ausbildung | Einkommen |
|---|---|---|---|---|---|---|---|---|---|---|
| 5 | 44 (55) | 56 | 6 500 | 10,9 | 33,7 | 41 (46) | 52 | 6 100 | 5,7 | 12,9 |
| 10 | 45 (54) | 59 | 7 600 | 21,5 | 52,0 | 44 (52) | 54 | 6 200 | 12,1 | 38,3 |
| 15 | 50 (63) | 68 | 9 900 | 30,6 | 67,8 | 45 (48) | 60 | 7 700 | 11,9 | 40,4 |
| 20 | 63 (93) | 89 | 14 000 | 42,2 | 88,3 | 46 (66) | 62 | 8 500 | 33,7 | 57,0 |
| 25 | 64 (111) | 98 | 18 700 | 49,8 | 90,9 | 54 (81) | 72 | 11 300 | 24,5 | 67,5 |
| 30 | 76 (121) | 120 | 24 900 | 71,3 | 106,0 | 57 (87) | 86 | 15 200 | 47,5 | 73,1 |

Kassenbuch über 30 min (`bookSummary`, Geld/s je Team):

- **Eroberung:** Ausgaben 66,6. Davon Ausbildung 33,7 (51 %), Einfuhr 14,0, Forschung 9,4, Stadt 4,6, Militärbau 3,3 und Markt 1,7.
  Einnahmen 66,5. Davon Steuer 29,7, Flaggen 23,3, Abschüsse 10,5, Markt 1,6 und Kisten 1,3.
- **Klassisch:** Ausgaben 44,5. Davon Ausbildung 19,1 (43 %), Einfuhr 10,7, Forschung 7,3, Stadt 4,7, Militärbau 1,6 und Markt 1,1.
  Einnahmen 44,4. Davon Steuer 26,7, Zone 7,8, Abschüsse 6,1, Kisten 2,5 und Hot Zone 1,3.

Weitere Befunde:

- **Die KI gibt alles aus.** Die Kasse liegt dauerhaft bei 300 bis 900 Geld. Die Ausbildung bekommt, was Stadt und Forschung übrig lassen.
  Jede laufende Ausgabe kürzt deshalb fast 1 : 1 das Ausbildungsgeld.
- **Die Armeen verbrauchen sich schnell.** Je Minute gehen 10 bis 15 % des Armeewerts verloren (Eroberung; klassisch 6 bis 17 %).
  Die Armee wächst nur, weil das Einkommen mit der Stadt steigt (Eroberung von 34 auf 106 Geld/s).
- **Einwohner bremsen nicht.** Nach 30 min binden die Besatzungen (`CITY.crew`) in der Eroberung 116 von 3 435 Einwohnern
  (3,4 %, höchstens 9,3 %), klassisch 83 von 3 563 (2,3 %).
- **Das Einheitenlimit bremst nicht.** Gemessen wurden höchstens 216 Plätze. Das Limit liegt in der Eroberung bei 500 Plätzen, klassisch bei 300.
- **Mischung nach 30 min (Eroberung, Einheiten je Preisklasse):** 34 kosten unter 100, 29 unter 500, 10 unter 1 500 und 4 ab 1 500.
- **Lager:** Munition liegt im Hauptlager in 48 % (Eroberung) bzw. 46 % (klassisch) der Messpunkte unter 200, ist also schon knapp.
  Treibstoff liegt in der Eroberung in 38 % über 2 500. Erzeugt werden je Team und s etwa 3,6 Treibstoff und 13,3 Munition
  (klassisch 4,2 und 9,3; Minute 20 bis 30).
- **Den Schlüssel `upkeep` gibt es schon** in `OUT_KEYS`. Er bucht das Geld je Schuss der Phalanx und heißt in der Anzeige „Phalanx-Munition“.

## 2. Variante A: Sold in Geld/s je Einheit nach Preisklasse

**Formel.** Jede lebende eigene Einheit kostet je s Sold nach ihrer Preisklasse. Passagiere zählen mit, Warteschlangen nicht.
Der Freibetrag F trägt etwa die Startarmee:

    Sold/s = max(0, Σ_Einheiten pay(cost.money) × mul − F)

Gebucht wird einmal je s in `updateEconomy` (`js/game/economy.js`) mit `spend(team, 'pay', …)`.
Reicht die Kasse nicht, zahlt das Team, was da ist. Der Rest wird zum Rückstand `team.payDue`, den der nächste Zufluss zuerst tilgt.
Solange ein Rückstand besteht, bleiben Ausbildung und Forschung gesperrt (Meldung „Sold fehlt“).
So wird die Kasse nie negativ, und die Armee hört nur auf zu wachsen. Einheiten sterben nicht und laufen nicht weg.

**Werte (Vorschlag, `js/data/balance.js`):**

```js
// Sold (Entwurf „Unterhalt“): Geld je s und lebende Einheit nach Preisklasse (cost.money unter `below`), Passagiere zählen mit.
// free: so viel Sold je s trägt das Team frei (Startarmee ≈ 9–11 Geld/s). units.js `pay` überschreibt die Klasse einzeln.
upkeep: {
  classes: [{ below: 100, pay: 0.1 }, { below: 500, pay: 0.4 }, { below: 1500, pay: 1.2 }, { below: null, pay: 3 }], // null = ohne Obergrenze
  free: 10,
  mul: 1, // Gesamtfaktor zum Durchmessen (--set BALANCE.upkeep.mul=1.5)
},
```

Beispiele: Ein Schütze kostet 0,1/s. Er bringt in der Zone 0,4/s ein, Infanterie an der Front bleibt also ein Gewinn.
Ein Kampfpanzer kostet 1,2/s und zahlt seinen Preis damit in 14 min ein zweites Mal. Ein Jet kostet 3/s.

**Hochrechnung.** Je Team wird die gemessene Reihe nachgerechnet.
Der Sold kürzt das Ausbildungsgeld der Minute; Verluste fallen als gemessener Anteil des Armeewerts an.
Die Zahl der Einheiten folgt aus dem Armeewert und dem gemessenen Durchschnittspreis.

| Satz | Eroberung: Einheiten 30 min Mittel / höchstens | Sold Geld/s | Anteil am Einkommen | klassisch: Einheiten | Sold | Anteil |
|---|---|---|---|---|---|---|
| ohne (gemessen) | 76 / 121 | – | – | 57 / 87 | – | – |
| mul 0,5, F 5 | 64 / 95 | 10 / 20 | 8 / 15 % | 49 / 60 | 4 / 8 | 5 / 8 % |
| **mul 1, F 10 (Vorschlag)** | **57 / 82** | **16 / 33** | **14 / 25 %** | **46 / 53** | **7 / 13** | **9 / 13 %** |
| mul 1, F 5 | 53 / 77 | 19 / 35 | 17 / 28 % | 41 / 48 | 10 / 15 | 14 / 18 % |
| mul 1,5, F 10 | 49 / 68 | 24 / 43 | 21 / 36 % | 40 / 44 | 12 / 18 | 16 / 22 % |
| mul 2, F 10 | 43 / 58 | 29 / 49 | 27 / 44 % | 35 / 38 | 15 / 21 | 21 / 29 % |

A trifft vor allem die großen Armeen: Mit dem Vorschlag sinkt in der Eroberung das Mittel um 25 %, der Höchstwert um 32 %.
In den ersten 10 min ändert sich fast nichts, weil der Freibetrag die Startarmee trägt.

**KI (`js/ai`), Stellen:**

- `army/produce.js` `canTrain`, `produce`: Vor einem Auftrag prüft die KI, ob Sold + `pay(type)` höchstens
  `UPKEEP_SHARE` × Einkommen der letzten Minute beträgt. Neue Konstante in `js/data/ai.js`, je Schwierigkeit über `BALANCE.difficulty`.
  Darüber spart die KI, statt auszubilden. Ohne diese Stelle bildet sie trotzdem aus und gerät bei jedem Einbruch in den Rückstand.
- `army/combat.js`: Jet-Kauf (`jetReserve`, `a10Reserve`, `c130Reserve`), Kampfhubschrauber (`GUN_RESERVE`), Späher, Drohnen und FPV.
  Die Reserve muss den Sold der neuen Einheit für etwa 60 s mittragen, sonst kippt die Kasse nach dem Kauf.
- `city/build.js` und `CITY.ai.reserve`: Die Reserve der Stadt-KI wächst mit dem laufenden Sold (z. B. + 30 s Sold),
  damit Ausbau und Sold sich nicht gegenseitig in den Rückstand treiben.
- `army/produce.js` Forschung (`UPGRADE_RESERVE`): Im Rückstand ist Forschung gesperrt, die KI soll dann nicht darauf sparen.
- Wellen (`WAVE_ODDS`, `WAVE_PATIENCE`) brauchen keine Änderung. Die Armeen sind auf beiden Seiten kleiner, und die Geduld senkt die Schwelle ohnehin.

**Kassenbuch.** Neuer Zweck `pay` in `OUT_KEYS` direkt nach `train`, Anzeige „Sold der Truppen“ (`OUT_NAME` in `js/ui/flowpanel.js`).
`upkeep` bleibt bei der Phalanx; denkbar ist, dessen Anzeige in „Phalanx (je Schuss)“ umzubenennen.
`test/ledger.test.js`, `test/econ.test.js` und `tools/econ.mjs` übernehmen den neuen Schlüssel ohne Änderung, weil sie `OUT_KEYS` lesen.
Im Kassenbuch steht dazu der Rückstand (`team.payDue`), solange es einen gibt.

**Risiken:**

- *Es gibt kein Entlassen.* Wer zu viel ausgebildet hat, kann den Sold nur durch Verluste senken. Es braucht einen Befehl
  „Entlassen“ (Rezept `neuer-befehl.md`, ohne Erstattung, Besatzung zurück an die Stadt). Ohne ihn sind 2 bis 3 Jets eine Falle für den Spieler.
- *Abwärtsspirale:* Wer verliert, verdient weniger aus Flaggen und Abschüssen, zahlt aber für die Armee, die ihm bleibt.
  Der Freibetrag und die Sperre ohne Strafe für vorhandene Einheiten dämpfen das. Trotzdem prüfen, ob Partien früher kippen (`npm run metrics`).
- *Mischung kippt zu billiger Infanterie:* Klassen nach Preis verteuern Panzer und Jets mehr als Schützen. Die KI-Mischung bleibt fest,
  ein Spieler weicht aber aus. Bei Bedarf gilt der Sold je Platz statt je Einheit.
- *Klassisch:* Der freie Nachschub (`reinforce`) bringt kostenlose Schützen, die Sold kosten. Mit F = 10 ist das unkritisch.
- *Prüfsummen und Tests:* Jede Partie ändert sich, also müssen Prüfsummen-Tests (`docs/testen.md`) und KI-Kennzahlen neu gesetzt werden.
  Der Spielstand braucht `payDue`.
- *Lesbarkeit:* Hilfe, `helptext.js`, Startmenü und PRD (`docs/prd/stadt-wirtschaft.md`, `einheiten.md`) erklären den Sold.
  Im HUD steht er neben dem Einkommen.

## 3. Variante B: Bereitschaft in Treibstoff und Munition aus dem Hauptlager

**Formel.** Einmal je s zieht das Team aus dem Lager der Hauptstadt ab:

    Treibstoff/s = f × max(0, Fahrzeugplätze − freiF)      (Bodenfahrzeuge und Hubschrauber mit fuelPerSec; Jets nicht, sie brauchen schon Kerosin)
    Munition/s   = a × max(0, alle Plätze − freiM)

Ist eine Sorte leer, sperrt das die Ausbildung der Einheiten, die sie brauchen: ohne Treibstoff keine Fahrzeuge, ohne Munition keine Einheiten.
Dazu kommt eine Meldung. Vorhandene Einheiten bleiben unberührt.
Die Armee wird so durch die Erzeugung gedeckelt: tragbare Fahrzeugplätze ≈ freiF + Treibstofferzeugung / f.

**Werte (Vorschlag, `js/data/balance.js`):**

```js
// Bereitschaft (Entwurf „Unterhalt“, Variante B): je s aus dem Lager der Hauptstadt, je Platz (slots) über dem Freibetrag.
// fuel: Treibstoff je Fahrzeugplatz (Boden, Hubschrauber); mun: Munition je Platz aller Einheiten.
readiness: { fuel: 0.05, mun: 0.02, freeVeh: 25, freeAll: 50 },
```

Der Freibetrag 25 Fahrzeugplätze deckt die Startarmee (23).

**Hochrechnung** (Stand nach 30 min, je Team). Gemessen wurden in der Eroberung 73 Fahrzeugplätze (höchstens 149) und 120 Plätze,
klassisch 50 (93) und 86. Die Anteile beziehen sich auf die gemessene Erzeugung.

| f / a | Eroberung: Treibstoff Mittel / höchstens | Munition | tragbare Fahrzeugplätze | klassisch: Treibstoff | Munition | tragbare Fahrzeugplätze |
|---|---|---|---|---|---|---|
| 0,03 / 0,01 | 41 / 101 % | 6 / 18 % | 146 | 23 / 59 % | 5 / 15 % | 166 |
| **0,05 / 0,02 (Vorschlag)** | **69 / 168 %** | **11 / 35 %** | **98** | **38 / 98 %** | **10 / 30 %** | **110** |
| 0,08 / 0,03 | 110 / 268 % | 17 / 53 % | 70 | 61 / 156 % | 14 / 45 % | 78 |

Mit dem Vorschlag braucht ein Team in der Eroberung 2,4 Treibstoff/s und 1,4 Munition/s.
Am Markt ist das 1,2 Geld/s wert, wenn man die Ware sonst verkauft hätte, oder 11,5 Geld/s, wenn man sie zukaufen muss.
B kostet also kaum Geld. Es wirkt als Deckel, sobald das Lager leer ist. Bei 3,6 Erzeugung und rund 4,5 Treibstoff/s Fahrverbrauch
leert der Bedarf die etwa 2 800 Treibstoff im Lager nach grob 10 bis 15 min. Danach sind etwa 100 Fahrzeugplätze tragbar.
Das trifft nur die stärksten Teams: Das Mittel (73) liegt darunter, der Höchstwert (149) weit darüber.

**KI (`js/ai`), Stellen:**

- `army/produce.js` `produce`: Fahrzeuge nur, wenn die Treibstofferzeugung den Bedarf einer weiteren Einheit trägt
  oder das Lager über einer Schwelle liegt. Neue Konstante in `js/data/ai.js`.
- `city/market.js` `aiMarket`: `sellAbove` darf den Vorrat für die Bereitschaft (z. B. 120 s Bedarf) nicht verkaufen.
  Die KI kauft Treibstoff und Munition zu, wenn das Lager leer ist und sie Geld hat.
- `city/build.js` / `CITY.ai.mix`: Das feste Verhältnis der Werke (mun 3, fuel 3) bekommt einen Zuschlag nach dem Bedarf der Bereitschaft.
  Sonst bleibt der Deckel bei der KI starr, während ein Spieler einfach mehr Treibstoffwerke baut.
- `army/logistics.js`: Die LKW-Pendler halten Vorräte an FOBs (`warehouse.keep` 500). Die Bereitschaft zieht aus demselben Hauptlager,
  der Nachschub an die Front wird also knapper. Schwellen prüfen.

**Kassenbuch.** B bucht kein Geld, also kommt kein Zweck in `OUT_KEYS`. Zukäufe am Markt laufen wie bisher unter `market`.
Angezeigt wird B in der Ressourcenanzeige (`js/game/flow.js`, `resourceFlow`) als Verbrauch „Bereitschaft“ je s am Lager
von Treibstoff und Munition. Wer es im Kassenbuch sehen will, bekommt dort eine Zeile „Bereitschaft (Warenwert)“ ohne Buchung.

**Risiken:**

- *Munition ist schon knapp* (Hauptlager in fast der Hälfte der Zeit unter 200). Eine Bereitschaft in Munition nimmt sie dem Nachschub
  an die Front und senkt die Kampfkraft, ohne die Armee kleiner zu machen. Treibstoff liegt dagegen oft im Überfluss.
  Deshalb wäre es besser, B nur mit Treibstoff zu bauen (a = 0).
- *Schwer zu sehen:* Der Spieler merkt den Deckel erst, wenn das Lager leer ist und die Ausbildung stockt.
  Ein Geldbetrag wie in Variante A ist leichter zu verstehen.
- *Starre Grenze statt Kosten:* Unter dem Deckel ist eine große Armee kostenlos. B trifft nur die stärksten Teams,
  das Mittel ändert sich kaum.
- *Die Stadt bestimmt die Armee:* Wer die Treibstoffwerke des Gegners zerstört (Überfälle, `raid.js`), deckelt dessen Armee.
  Das ist reizvoll, aber eine neue Achse für die Balance.
- Prüfsummen, Tests und Spielstand wie bei A, dazu die Ressourcenanzeige (`test/flow.test.js`).

## 4. Empfehlung und offene Entscheidungen

Empfehlung: **Variante A** mit mul 1 und F 10 als erstes Paket.
Sie wirkt in beiden Modi sichtbar und gleichmäßig: In der Eroberung sinkt die Zahl der Einheiten nach 30 min von 76 auf etwa 57 im Mittel
und von 121 auf etwa 82 im Höchstwert. Der Sold steht in Geld im Kassenbuch, und die KI braucht nur eine Regel beim Ausbilden.
B kann später als Ergänzung kommen, dann nur in Treibstoff.

Daniel entscheidet:

1. A, B, beide oder keine; bei A der Satz (Tabelle oben, `mul` und `free`).
2. Sold je Einheit nach Preisklasse (Vorschlag) oder je Platz.
3. Ob „Entlassen“ als eigener Befehl im selben Paket kommt. Empfohlen, weil sonst Jets zur Falle werden.
4. Was ein Rückstand bewirkt: nur Sperre (Vorschlag), oder später auch Kampfwert-Abzug bzw. Fahnenflucht.
5. Ob der Sold je Schwierigkeit für die KI unterschiedlich ist (`BALANCE.difficulty`).

**Grenzen der Schätzung.** Gemessen wurden nur Normal, 3 Seeds und 30 min. Die Hochrechnung nimmt eine feste Mischung,
feste Verlustquoten und unveränderte Ausgaben für Stadt und Forschung an.
Nicht enthalten sind der Rückgang der Abschussprämie (senkt das Einkommen weiter), kleinere gegnerische Armeen
(weniger Verluste, wirkt dagegen) und ein Ausweichen auf billige Einheiten (mehr Einheiten bei gleichem Wert).
Vor dem Bau gilt: `--set BALANCE.upkeep.mul=…` mit `npm run econ` und `npm run metrics` an echten Partien nachmessen.
Dafür bekommt `tools/econ.mjs` im selben Paket die Spalten Einheiten, Plätze und Armeewert je Team.
