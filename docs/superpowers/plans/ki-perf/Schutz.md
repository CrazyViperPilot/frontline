# Schutz – Sicherung des KI-Verhaltens vor P2–P5 (Arbeitspaket „Schutz“)

Ziel: Bevor die KI schneller oder anders gegliedert wird (P2 Straßentransport, P3 Zellprüfung, P4 Gedächtnis-Register, P5 Phasentabelle;
`Grenzen.md` Abschnitt 10), sichert ein automatischer Test das heutige Verhalten so genau, dass jede Abweichung auffällt. Kein
produktiver Code, keine Balance, keine bestehende Referenz und kein Messwerkzeug wurde geändert. Branch `perf/schutz`, Basis `main`
v5.449 (`1ca7a9b`); die Referenzwerte gelten unverändert auch auf `origin/main` v6.0 (`3cc57563`, nachgeprüft im Worktree).

## 0. Ergebnis in Kürze

- Neu: `test/ki-ablauf.test.js` (8 Tests: Struktur, Laden, älterer Stand), `test/ki-ablauf-spur.test.js` (7 Referenz-Spuren) und die
  Testhilfe `test/kiablaufhelp.js` (Aufzeichner und gemeinsame Fälle, ohne eigene Tests).
- Gesichert je Denkschritt jeder KI: Phasenfolge (Stadt → Lagebild → Strategie → 51 Fachmethoden), `cityTimer` vorher/nachher, ob die
  Stadt-KI lief, Ziel und Prioritäten der Strategie, Zufallszüge je Phase (KI- und Spielgenerator), Zustand beider Generatoren und ein
  Digest des ganzen KI-Gedächtnisses (mit `cityMem`). Je Befehl: Schritt, Team, Phase (Fachmethode), Verschachtelung, Befehl und
  Ergebnis von `game.issue`. Je Minute: `stateSum`-Digest und je ein Digest über Befehle und Denkschritte der Minute.
- Klassisch Seeds 3/7/11 (Normal–Normal, Schwer–Leicht, Normal–Schwer), Eroberung mit 4 KIs Seeds 3/7/11 (Stufen gemischt), ein
  älterer Stand; Browser-Reihenfolge (alle KIs, dann `game.update`).
- Speichern und Laden über JSON an fünf Stellen (vor/nach Denkschritt, mitten im Schritt nach dem Denken, vor/nach Stadt-KI) ist
  bitgleich zum durchgehenden Spiel; in den Referenz-Spuren zusätzlich jede Minute verlustfrei (Gedächtnis und `stateSum`).
- Mutationsnachweis: 9 vorübergehende Änderungen an `js/` (danach `git diff` leer). Jede, die das Verhalten tatsächlich ändert, macht
  die neuen Tests rot, vier davon erkennt `golden.test.js` nicht. Zwei Mutationen ändern das Verhalten nachweislich nicht. Eine Lücke
  (beim Laden verworfenes Gedächtnisfeld) wurde so gefunden und geschlossen (Abschnitt 5).
- Einschätzung: P2, P3, P4 und P5 können beginnen (Abschnitt 8), mit den Lücken aus Abschnitt 6 als Auflage.

## 1. Abgrenzung zu den vorhandenen Tests

| Vorhanden | sichert | sichert nicht |
|---|---|---|
| `golden.test.js` | `stateSum` alle 30 s, Klassisch, 2 × Normal, Seeds 2/3/7, 120 s (ohne Baugebiet) | Befehle der KI, Phasen, Zufall je Phase, Gedächtnis außerhalb `strat`, Eroberung, Leicht/Schwer |
| `ai-strategie.test.js` | Leicht/Schwer `stateSum` (Seeds 2/3, 240 s), Strategie-Takt, `strat` übersteht Laden | Befehlsfolge, Eroberung, Stadt-Takt |
| `save.test.js` | Laden mitten im Spiel (1 KI, Seed 11, 75 s) bitgleich; Stadt mit Stau | Laden an Takt-Grenzen, 4 KIs, Gedächtnis je Denkschritt |
| `replay.test.js`, `qa-replay.test.js` | Abspielen und Fortsetzen, `stateSum` je Minute, Eroberung 3 KIs | KI-Befehle (Replay nimmt sie nicht auf), Phasen, Zufall je Phase |
| `cooldown.test.js`, `ai-strategie.test.js` | `restoreMemory` an Einzelfeldern | Weiterspielen eines älteren Stands auf exakte Werte |
| `ki-partie.test.js` | Regeln in langen Partien (20 min), keine exakten Werte | Befehlsfolge, Zufall, Gedächtnis |

Die neuen Tests wiederholen keine dieser Prüfsummen: andere Fälle (Baugebiet an, Eroberung 4 KIs, gemischte Stufen, Seed 11) und andere
Größen (Befehle, Phasen, Zufall, Gedächtnis). Nur `stateSum` wird als eine von drei Spalten mitgeführt, damit eine Abweichung in der
Simulation (P2, P3) von einer in der KI (P4, P5) zu unterscheiden ist.

## 2. Aufbau

**Aufzeichner** (`test/kiablaufhelp.js`): Hüllen auf `AI.prototype` (`think`, `prio`, `snapshot`, `strategize`, die 51 Fachmethoden
und `conquestArmy`) und `Game.prototype.issue`, nie auf Instanzen. `encode` speichert alle eigenen Felder einer KI; eine Funktion auf der
Instanz würde den Spielstand ändern. `node --test` startet je Datei einen eigenen Prozess, die Hüllen wirken nur dort. Ohne laufende
Aufzeichnung (`rec.log = null`) rufen sie nur das Original.

- **Phase eines Befehls** = äußerste laufende Fachmethode. Vor dem ersten `prio()` in `think` laufen `aiRaid` und `aiDefend`
  („stadtwehr“), danach bis `snapshot()` die Prüfung des Stadt-Takts und ggf. `aiCity` („stadt“). Modulfunktionen sind von außen nicht
  umhüllbar; `aiCity` wird an `cityMem.turn` erkannt.
- **Zufallszüge** ergeben sich aus dem Zustandsunterschied: mulberry32 addiert je Zug `0x6d2b79f5`, die Zahl der Züge ist der
  Unterschied mal dem Inversen mod 2³².
- **Gedächtnis-Digest** über alle eigenen Felder der KI außer `game`, `cfg`, `rng`, darstellungsfrei: Objektschlüssel sortiert, Map
  und Set als Liste in Einfügereihenfolge (die Reihenfolge kann Verhalten tragen), Entitäten als Kennung, leere Behälter und `undefined`
  weggelassen. Ein Register (P4) darf also Map statt Tabelle verwenden; jede geänderte Zahl fällt auf.
- **Digest** wie in `golden.test.js` (SHA-1, 12 Hex-Zeichen).

**Kompakte Referenz:** je Fall und Minute eine Zeile „stateDigest befehle denkschritte“, am Ende eine lesbare Zählung (Befehle,
angenommen, Denkschritte, Stadt-KI-Läufe, KI-Zufallszüge). Neu setzen nur bei gewollter Verhaltensänderung:
`KIABLAUF=print node --test test/ki-ablauf-spur.test.js` (Anleitung im Testkopf, Hinweis in `docs/testen.md`).
Bricht eine Minute, liegt dort die erste Abweichung; bei den Struktur- und Ladetests nennt die Meldung die erste abweichende Zeile.

## 3. Tests

| Test | prüft | Marker | Laufzeit* |
|---|---|---|---|
| Denkschritt-Reihenfolge | Klassisch und Eroberung (4 KIs, alle Stufen): jeder Denkschritt `stadtwehr stadt lagebild strategie` + 51 Fachmethoden in fester Folge; Befehle nur fürs eigene Team, außerhalb nur `setDifficulty` | – | 2,7 s |
| Stadt-Takt | `aiCity` genau bei erreichtem Takt (`interval/prio('city')` mit dem Wert vor `strategize`), `cityTimer` dann 0, sonst + Denktakt; Startversatz je Team; mindestens ein Takt mit Überschreitung | – | 2,3 s |
| Denktakt | Browser-Reihenfolge: alle KIs im ersten Schritt, danach genau im Takt der Stufe, nie zweimal je Schritt | – | 1,8 s |
| Aufzeichner erkennt Abweichungen | gleicher Lauf gleich; ein Zufallszug bzw. ein Gedächtniswert mehr fällt im nächsten Denkschritt auf | – | 3,7 s |
| Aufzeichner verändert nichts | mit/ohne Aufzeichnung und in einem eigenen Prozess ganz ohne Hüllen dieselbe `stateSum` und derselbe Zufall | – | 4,0 s |
| Älterer Stand | gealtertes Gedächtnis (Sperren als Map, Rückzug als Array, ohne `strat`/`profile`/Sparuhren/Transporte/SEAD, altes `cityMem`) → Laden ergänzt dieselben Felder und Arten wie heute; zweimal geladen gleicher Ablauf | – | 2,1 s |
| Laden Klassisch Seed 11 | Normal–Schwer, 110 s, Laden an 5 Stellen = durchgehend: Befehle, Denkschritte, `stateSum`, Gedächtnis, Zufall, ganzer Spielstand | [langsam] | 6,8 s |
| Laden Eroberung Seed 7 | 4 KIs Normal/Schwer/Leicht/Normal, 100 s, wie oben | [langsam] | 14,6 s |
| Referenz-Spuren kl3, kl7, kl11 | Klassisch 10/8/8 min, exakte Werte je Minute, Laden je Minute verlustfrei | [KI-Partie] [langsam] | 19,8 / 18,3 / 17,3 s |
| Referenz-Spuren cq3, cq7, cq11 | Eroberung 4 KIs, 2 min | [KI-Partie] [langsam] | 7,8 / 8,4 / 7,1 s |
| Referenz-Spur alt3 | älterer Stand (nach 60 s gealtert), 1 min weiter | [KI-Partie] [langsam] | 4,1 s |

\* Einzeln gemessen (`--test-reporter=spec`, eine Datei allein, Cloud-Container, 4 Kerne); nur zur Orientierung, kein Testkriterium.
Beide Dateien zusammen (parallel, wie `npm test`): 84 s Wandzeit. Die acht Tests in `ki-ablauf.test.js` brauchen zusammen etwa 38 s,
die Struktur-Tests ohne Marker davon etwa 17 s. Unter voller Last von `npm test` lagen drei Struktur-Tests vor dem Kürzen knapp über
5 s (nur Warnung von `tools/runtests.mjs`); die Partien wurden danach verkürzt (4–8 s Spielzeit). Die Spuren brauchen etwa 83 s.

Keine Zeitgrenzen in den Tests. Die Struktur-Tests (ohne Marker, je unter 5 s) laufen im Deploy-Tor (`test:tor`); die Ladetests und
Referenz-Spuren nur in `npm test`, `test:langsam` und im Workflow „KI-Partien“.

## 4. Welche Umbauten welche Tests schützen

| Umbau | muss gleich bleiben | schützende Tests | Was eine Abweichung zeigt |
|---|---|---|---|
| P2 Straßentransport (`game/transport.js`, `game/roads.js`) | Stadtwirtschaft, Lieferungen, KI-Entscheidungen auf Transportdaten | Referenz-Spuren (Spalte stateDigest), Laden (Caches werden nach dem Laden neu aufgebaut), `golden.test.js`, `save.test.js` (Stau) | erste Minute mit abweichendem stateDigest; Befehle weichen meist mit ab |
| P3 Zellprüfung (`buildAllowed`, `buildWhy`, `enemyNear`, `growCells`) | welche Zellen die Stadt-KI wählt, Ergebnisse der Baubefehle | Referenz-Spuren (Befehle in Phase „stadt“ mit Ergebnis), Laden | Befehlsspalte: andere Zelle bzw. anderes `ok`/`reason` |
| P4 Gedächtnis-Register (`ai/ai.js` Konstruktor, `restoreMemory`) | Felder, Vorgaben, Migrationen, was gespeichert wird | Älterer Stand, alt3, Laden an Takt-Grenzen, Laden je Minute in den Referenz-Spuren, `save.test.js`, `cooldown.test.js` | Gedächtnis-Digest bzw. Feldform weicht ab |
| P5 Phasentabelle (`ai/ai.js` `think`, `ai/think/*`) | Reihenfolge der Phasen, Stadt vor Lagebild vor Strategie, Budget, Geld, Zufall je Phase, Stadt-Takt | Denkschritt-Reihenfolge, Stadt-Takt, Denktakt, Referenz-Spuren (Zufall je Phase), `golden.test.js` | Phasenfolge, Spalte Zufallszüge oder Befehlsreihenfolge |

**Auflage für P5:** Die Liste `PHASES` in `test/kiablaufhelp.js` ist die Referenz der Reihenfolge. Werden Fachmethoden aus
`AI.prototype` in freie Funktionen einer Phasentabelle verlegt, muss der Aufzeichner mitziehen (Hüllen auf die Tabelle). Der Test
„Aufzeichner verändert nichts“ und die unveränderten Referenzwerte belegen dann, dass er weiter dasselbe misst. Die Erkennung von
„stadtwehr“/„stadt“ hängt daran, dass `think` vor der Takt-Prüfung kein `prio()` ruft.

## 5. Mutationsnachweis

Je Änderung in einem eigenen Worktree des Branches: Ersetzung angewandt, `test/ki-ablauf.test.js`, `test/golden.test.js` und
`test/save.test.js` laufen lassen, mit `git checkout -- <datei>` zurückgenommen, `git diff --stat` danach leer (bei allen geprüft).
Das Skript lag nur im Scratch-Ordner; Beschreibung hier.

Zwei Runden: Runde 1 gegen Stand `1cccefce` (14 Tests, Spuren 6/4/4 min, noch ohne Laden je Minute), Runde 2 gegen `8db7e7cc`
(15 Tests, mit Laden je Minute und nachgeschärftem Stadt-Takt-Test). Danach wurden die klassischen Spuren nur verlängert (die
Anfangsminuten blieben gleich); das kann Befunde nur hinzufügen. Spalte „ki-ablauf“ zählt rote Tests der damals einen Datei.

| Mutation (vorübergehend) | entspricht Risiko von | ki-ablauf rot | golden rot | save rot |
|---|---|---|---|---|
| `buildDefense` und `buildWall` in `think` getauscht | P5 Phasentabelle | 7/14: Denkschritt-Reihenfolge, Spuren kl3, kl7, kl11, cq3, cq7, alt3 | 2/10 | 0/7 |
| `cityTimer = 0` → `cityTimer -= interval/prio('city')` | P5 Stadt-Takt als Kapsel | R1 3/14 (kl11, cq3, alt3); R2 4/15, jetzt auch Struktur-Test Stadt-Takt (Deploy-Tor) | **0/10** | 0/7 |
| ein zusätzlicher `this.rng.next()` in `strategize` | P5 (Zufallsreihenfolge) | 6/14: alle Spuren außer kl7 (Schwer–Leicht ohne Strategie: richtig unberührt) | 3/10 | 0/7 |
| `restoreMemory`: Vorgaben überschreiben gespeichertes `cityMem` | P4 Register | R2 9/15: beide Ladetests, alle 7 Spuren | **0/10** | 3/7 |
| `restoreMemory`: `routes` beim Laden verworfen | P4 (Feld fälschlich flüchtig) | R1 **0/14** (Lücke: bis 110 s gibt es keine Pendlerrouten); R2 nach Laden je Minute 6/15 | **0/10** | 1/7 (Stau) |
| `transportOf` ohne Prüfung von `c.ver` (veralteter Neuaufbau) | P2 Cache | 9/14 | 3/10 | 3/7 |
| `buildAllowed` je Spielzeit zwischengespeichert | P3 Cache | 0/14, **gleichwertig**: gemessen 12 335 Cache-Treffer, keiner mit anderem Ergebnis | 0/10 | 0/7 |
| `buildAllowed` je `c.ver` zwischengespeichert | P3 Cache (vergessene Invalidierung) | R2 1/15 (kl3); 61 310 Treffer, 5 veraltet, alle in Klassisch Seed 3 | **0/10** | 0/7 |
| Reihenfolge angrenzender Bahnhöfe umgedreht (`adjacentOwners`) | P2 Reihenfolge | 0/14, **gleichwertig**: 601 Aufrufe, nie mehr als ein Nachbar | 0/10 | 0/7 |

Gleichwertig heißt: die Änderung ändert in diesen Partien kein einziges Ergebnis. Das wurde mit einer zählenden Variante derselben
Änderung gemessen (ebenfalls zurückgenommen). Es ist keine Testlücke, zeigt aber, dass diese Fälle in den Partien nicht vorkommen
(Abschnitt 6). Fett: Abweichungen, die nur die neuen Tests finden. `git diff --stat` war nach jeder Mutation leer, und im
Arbeitsverzeichnis des Branches wurde `js/` nie geändert (die Mutationen liefen in Worktrees unter dem Scratch-Ordner).

## 6. Lücken

1. **Spätspiel-Fachmethoden ohne Befehl.** In keiner Referenzpartie geben diese 18 Fachmethoden einen Befehl: `useAbilities`,
   `updateSead`, `gunships`, `gunshipOps`, `jets`, `recon`, `paratroops`, `artilleryFire`, `shellEnemyRoads`, `drone`, `kamikaze`,
   `minesweep`, `rebuildBridges`, `bridgeLayers`, `repairRoads`, `excavators`, `heliAssault`, `sniperMicro`. Gesichert sind ihre Stelle in
   der Reihenfolge, ihre Zufallszüge und ihre Wirkung aufs Gedächtnis (sie laufen in jedem Denkschritt). Ihre Befehlslogik ist nicht
   auf exakte Werte gesichert. Dafür gibt es weiter `ki-partie.test.js` (20 min, Regeln) und `npm run metrics`. Eine 20-min-Spur würde
   etwa 60 s mehr kosten.
2. **`prio('city')` ist in keiner Referenzpartie ungleich 1.** Der Teiler `interval / prio('city')` wird nur mit 1 geprüft. Der
   Stadt-Takt-Test prüft die Regel allgemein, aber ohne Fall mit anderem Faktor.
3. **P2: mehrere angrenzende Bahnhöfe** (`adjacentOwners` mit mehr als einem Ergebnis) kommen nie vor; deren Reihenfolge ist ungesichert.
4. **P3: seltene Veraltung** sieht nur eine Spur (kl3, 5 von 61 310 Abfragen). Eine Zellprüfung, die nur selten falsch antwortet, kann
   durchrutschen, wenn sie in diesen sieben Partien nie falsch antwortet. Für P3 empfiehlt sich zusätzlich ein Gleichheitstest
   „Cache gegen Neuberechnung“ je Abfrage, im Paket P3 selbst.
5. **Ältere Stände sind nachgestellt** (Gedächtnis eines laufenden Spiels in die Form älterer Versionen gebracht), keine echten Dateien
   älterer Versionen: Das Repository hat keine Stand-Dateien, und große JSON-Stände waren ausgeschlossen. Einen echten v5-Stand lädt
   `test/rel-major.test.js` auf `main` (v6.0).
6. **Weiterspielen nach dem Laden** wird bis 110 s geprüft (5 Stellen), später nur „Laden verlustfrei“ (Gedächtnis und `stateSum`
   gleich, je Minute). Bitgleiches Weiterspielen nach spätem Laden prüft weiterhin `save.test.js` (eine Stelle, 75 s).
7. **Karten und Schalter:** nur Zufallskarten mit allen Menü-Schaltern (Wetter zufällig, Forschung, Fluss, Baugebiet). Feste Karten,
   Editor-Karten und Partien ohne Schalter sichern `golden.test.js`, `replay.test.js` und `fixedmaps.test.js`, aber ohne Befehlsspur.
8. **Feinheit der Stadt-Phase:** `aiRaid`, `aiDefend` und `aiCity` sind Modulfunktionen; innerhalb von „stadt“ gibt es keine Unterphasen.
   Die Reihenfolge der Befehle darin ist über die Befehlsspalte trotzdem gesichert.
9. **Menschliche Befehle** zusammen mit KI-Befehlen (Replay) sind nicht Teil der Spuren; das deckt `qa-replay.test.js` ab.
10. **Deploy-Tor:** Ladetests und Spuren tragen „[langsam]“ bzw. „[KI-Partie]“ und laufen nicht in `test:tor`. Rot im Workflow
    „KI-Partien“ ist dort nur ein Hinweis. Wer P2–P5 umsetzt, muss vor dem Push `npm test` laufen lassen (CLAUDE.md, Regel 10).

## 7. Risiken

1. **Darstellung im Gedächtnis-Digest:** Map und Set werden als Liste (mit Reihenfolge), Tabellen als Objekt mit sortierten Schlüsseln
   verglichen. Stellt P4 ein Feld von Map auf Tabelle um (oder umgekehrt), schlägt der Test an, obwohl das Verhalten gleich sein kann.
   Dann bewusst entscheiden: Behältertyp lassen oder `norm` in `test/kiablaufhelp.js` mit Begründung anpassen. Nicht einfach neu setzen.
2. **Aufzeichner hängt an `AI.prototype`:** Verlegt P5 die Fachmethoden in eine Tabelle freier Funktionen, müssen die Hüllen mitziehen.
   Das fällt nicht still aus: Der Test zur Denkschritt-Reihenfolge wird rot, wenn Hüllen nicht mehr greifen. Der Test „Aufzeichner
   verändert nichts“ samt Gegenprobe ohne Hüllen belegt danach, dass er weiter dasselbe misst.
3. **Versuchung, Referenzen neu zu setzen:** Der Druckmodus macht es leicht. Für P2–P5 gilt: Referenzwerte bleiben unverändert. Ein neu
   gesetzter Wert braucht eine Begründung im Commit, wie bei `golden.test.js`.
4. **Laufzeit:** `npm test` wird um etwa 83 s CPU (Spuren) und 35 s (übrige) länger; parallel zu den anderen Dateien fällt das weniger ins
   Gewicht. Das Deploy-Tor wird um etwa 17 s länger. Kein Test hat eine Zeitgrenze. `npm test` gesamt: 1557 Tests, 632 s Wandzeit.
5. **Plattform:** Exakte Werte hängen an derselben Gleitkomma-Rechnung wie `golden.test.js` (gleiches Risiko bei einem Wechsel der
   Node-/V8-Version, nicht größer).
6. **Absichtliche Verhaltensänderungen** (z. B. den Stadt-Takt-Befund unten beheben) machen Struktur-Test und Spuren rot. Das ist
   gewollt, kostet aber einen bewussten Neu-Setzen-Schritt.

## 8. Befunde (bestehende Fehler, nicht behoben)

Aus „Grenzen“ (weiter offen, unverändert): `cityTimer` wird auf 0 gesetzt statt um den Takt verringert, der Rest verfällt. Der Test
„Stadt-Takt“ hält das heutige Verhalten jetzt ausdrücklich fest; eine Korrektur ist eine Verhaltensänderung (eigenes Paket, Referenzen
bewusst neu). Weitere Befunde aus „Grenzen“: Kommentar zu `crewSent` (`js/ai/army/build.js` Zeile 474), alle KIs denken im ersten
Schritt, Messwerkzeuge rechnen `g.update` vor den KIs. Siehe `Grenzen.md`.

Neu beobachtet (nicht behoben, nur festgehalten):

- **Abgelehnte KI-Befehle** (Klassisch Seed 3, 10 min: 37 von 994; Eroberung Seed 7, 2 min: 23 von 493). Häufigste Gründe: `buildWall` auf
  belegter Fläche (14× „Fläche bereits belegt“), Stadt-KI baut auf belegte Zelle (12× bzw. 7× „Dort steht schon etwas: erst räumen“),
  Ausbildung ohne freie Einwohner oder ohne Stahl (`produce`, `expand`). Die KI prüft diese Bedingungen also nicht vollständig vorab.
  Das kostet nur Rechenzeit und ist keine Regelverletzung, ist aber ein Kandidat für P3 (Zellprüfung). Wer es ändert, ändert Verhalten.
- **`prio('city')` wirkt in den sieben Partien nie** (immer 1). Zusammen mit dem Rückstellen auf 0 bleibt die Stadt-Priorität der
  Strategie in diesen Partien folgenlos.
- Keine KI gibt in den Partien verschachtelte Befehle (Tiefe > 0); die Hülle zählt sie trotzdem mit.

## 9. Einschätzung: Können P2–P5 sicher beginnen?

**Ja, P2, P3, P4 und P5 können beginnen**, mit diesen Auflagen:

- **P2 (Straßentransport):** gut gesichert. Eine veraltete Transport-Kopie macht 9 von 14 neuen Tests rot (dazu `golden`, `save`). Vor
  und nach dem Umbau: `npm test`; Referenzwerte unverändert.
- **P3 (Zellprüfung):** bedingt gesichert. Grobe Fehler fallen auf, seltene Veraltung nur in einer Spur (Lücke 4). Auflage: im Paket P3
  einen Gleichheitstest „schnelle Prüfung = alte Prüfung“ über alle Zellen einiger Stände ergänzen.
- **P4 (Gedächtnis-Register):** gut gesichert. Verlorene Felder, falsche Vorgaben und Migrationen fallen auf (Ladetests, älterer
  Stand, alt3, Laden je Minute). Auflage: Behältertypen beibehalten oder `norm` bewusst anpassen (Risiko 1).
- **P5 (Phasentabelle):** gut gesichert für Reihenfolge, Stadt-Takt, Zufall und Befehle der aktiven Fachmethoden. Auflage: den
  Aufzeichner mitziehen (Risiko 2), `PHASES` nur bei gewollter Änderung anpassen. Für die 18 Spätspiel-Methoden ohne Befehl (Lücke 1)
  zusätzlich `ki-partie.test.js` und `npm run metrics` vorher/nachher vergleichen.
