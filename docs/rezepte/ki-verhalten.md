# Rezept: KI-Verhalten anpassen

Teil der Rezepte für Erweiterungen (Einstieg: `CLAUDE.md` im Wurzelordner, Abschnitt „Wegweiser“).

1. Schwellen und Takte zuerst über `BALANCE.difficulty` oder `js/data/ai.js` ändern.
2. Neues Verhalten als Methode in einem der Module unter `js/ai/army/` (Bau, Ausbildung, Logistik, Kampf; per Mixin an die
   Klasse `AI` in `js/ai/ai.js` gehängt), aufgerufen aus `think()` (Denkschritt).
   Die KI ändert das Spiel nur über `game.issue`.
   Die Armee ist je Spielart verschieden (`game.mode.aiArmy`):
   in der Eroberung läuft `conquestArmy` (`js/ai/army/conquest.js`: Flaggenziele, Erscheinungsort), nicht `army()`.
   Wellenschätzung, Späher-Schätzung und Flankenangriff gelten nur klassisch.
3. `test/ai.test.js` und `test/ki-partie.test.js` (KI gegen KI über feste Seeds) und `npm run metrics` (Kennzahlen, KI-Abdeckung) laufen lassen; PRD §10 (`docs/prd/ki.md` bzw. `docs/prd/ki-luft-stadt.md`, passender Unterabschnitt) anpassen; die Tabelle `docs/prd/ki-konstanten.md` erzeugt `npm run docs`.
4. Strategie und Persönlichkeiten (`js/ai/strategy.js`): Ein Ziel wirkt nur über Faktoren an vorhandenen Schwellen (`this.prio('…')`).
   Eine Persönlichkeit ändern oder neu anlegen heißt nur Daten ändern: `STYLE_*` in `js/data/ai.js` (Gewichte `w`, Faktoren `p` je Ziel,
   `all` für alle Ziele, `first` für die Forschungsreihenfolge); eine neue hinten an `STYLE_KEYS` anhängen (die Reihenfolge bestimmt die
   Ziehung und damit die Partien) und in `STYLES` (`strategy.js`) eintragen. Messen je Persönlichkeit:
   `npm run metrics -- --stil aggressor,aggressor --seeds 1,2,3,4,5,6,7,8,9,10 --min 25` (Zeile „Stil“: Zielanteile, erste Welle,
   Luftanteil, Forschungen). Die Persönlichkeit wird dem Spieler nicht angezeigt.
