# Übergabe Transportprüfung

**Branch** `perf/transport-check` · **Referenzstand** `3cc57563`

Der [Ergebnisbericht](Transportprüfung.md) enthält Aufrufer, Invalidierung, Bewertung der sechs Ansätze, Regressionstestentwürfe und die Reihenfolge der P2-Umsetzung. Die Transportprüfung liefert diese beiden Dokumente.

## Einstieg in die Umsetzung

1. **Mit P2.1 beginnen.** In `js/game/roads.js: laneGrid` nur die Spuren für den Transport errechnen lassen. In `js/game/transport.js: build/pathFrom` geordnete Gebäudeanschlüsse einmal ermitteln und nur benötigte Wege materialisieren. Schlüssel, Lesezeitpunkte, Maps und Pfadwahl bleiben dabei wie im Referenzstand.
2. **P2.2 anhand der Browserdaten zuschneiden.** Erst Straßen-/Kapazitätsdaten, Quellfelder und Wege auseinanderziehen. Quellen und Abnehmer separat invalidieren. Flucht und Rückkehr eignen sich als erster isolierter Fall. Schreibpfade für eigene Straßen, gemeinsame Kartenstraßen, Gleise, Lagerwechsel, unfertige Anschlussketten, Wachstum, Ruinen und Fusionen aus der Tabelle im Bericht verwenden.
3. **Weitere Schritte an den Messbefund knüpfen.** Wenn häufige KI-Treffer Arbeit verursachen, Statusabfragen in `aiEdge/aiConnect/homeless` gezielt verkleinern. Falls nach P2 noch doppelte Breitensuchen dominieren, die Felder mit P3 und P4/P5 auf gemeinsame Eingaben und Ausgabeformate abgleichen.

## Abnahme und offene Entscheidungen

- Die Voranalyse meldet rund 35,8 % inklusiver Rechenzeit von `transportOf` in `aiCity`. Für zwei kurze Startfälle (Seeds 3 und 11) ergab die Aufrufzählung jeweils 30 Abfragen und drei Vollaufbauten beim ersten Stadt-KI-Aufruf. Die Wirkung der geplanten Änderungen ist in den parallel erhobenen Browserdaten zu prüfen.
- Als Referenz dienen die bestehenden Transport-, Straßen-, Import-, Ausbildungs-, Stadt-KI- und Spielstandtests. Die Testentwürfe im Bericht prüfen insbesondere Änderungen zwischen zwei Lesern eines Takts, Gleichstand und Rückkehr, Gleisbruch, eigene/gemeinsame Straßen, Lagerwechsel und Stau beim Laden. Im Vergleich exakte Pfade, Besitzer, Werte und KI-Befehlsfolge prüfen.
- Der aktuelle Cache berücksichtigt den Lageranker und die Kartenstraßenreferenz. Rathaus-Zugänge hängen zusätzlich vom lebenden Rathaus ab. Eine Änderung dieses Schlüssels kann Spielverhalten ändern. Der isolierte Rathauswechsel in Seed 3 bestätigte einen veralteten Quelleneintrag. Der Bericht hält die Reproduktion fest.
- Die Glättung bleibt an der heutigen Simulationsphase, Last auf weiter befahrbaren Zellen bleibt verfügbar und entfallene Straßen werden beim bisherigen ersten Leser bereinigt. Frische und geladene Städte beginnen mit leerem Transportcache; `c.congestion` bleibt gespeicherter Spielzustand.
- P2.1 und P2.2 können vor P3/P4/P5 beginnen. Bei P2.3 sich überschneidende KI-Aufrufer abstimmen. Die mögliche gemeinsame Erreichbarkeitsberechnung in P2.4 berührt Zellprüfung und KI und folgt erst nach dem Vergleich ihrer jeweiligen Regeln.
