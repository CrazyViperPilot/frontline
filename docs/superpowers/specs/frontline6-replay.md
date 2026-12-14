# Frontline 6 – Replay- und Spielstand-Vertrag

Paket **REPLAY** aus [frontline6immersion](../plans/frontline6immersion.md). Stand 2026-12-13. Verbindlich für **GRP, AISTR, STYLE, AUTO**
und jedes spätere Paket, das neuen Simulationszustand anlegt. Grundlage: PRD §16 und §16a (`docs/prd/ton-speichern.md`),
[Spielstand-Architektur](../../architektur/spielstand.md), UI-Vertrag [frontline6-ux.md](frontline6-ux.md) §6 und §9, Baseline §1 und §8.
Rahmen (Daniel, 2026-12-13): Simulation bleibt im Hauptthread (WORK No-Go), keine Frontlinie.

## 1. Kriterien: Nachweis oder Lücke

| Kriterium | Fundstelle im Code | Test | Ergebnis |
|---|---|---|---|
| Seed | `startReplay` speichert `start.opts` (Optionen von `new Game` samt Seed), `start.map` für Karten, die nicht aus dem Seed entstehen; `createPlayback` baut `new Game({ ...opts, map })` | `replay.test.js` „klassisch“, „Eroberung … 3 KIs“, „feste Karte“ | vorhanden |
| Version | `rep.version` / `head.version` (`js/version.js`); `replayError` spielt nur genau dieselbe Version | „Andere Version, anderes Format …“ | vorhanden |
| Startsnapshot | `start.snap` (Spielstand als Text) aus `main.js` `resumeGame`; `createPlayback` → `restoreGame`, KIs aus dem Stand | „Fortsetzen aus einem Stand ohne Aufzeichnung“ | vorhanden |
| Tickgenaue externe Befehle | `game.issue` → `noteCommand`: `[game.steps, team, tiefe Kopie]`, auch abgelehnte; `replayplay.js` speist sie bei genau diesem Schritt vor KIs und `game.update` ein | „klassisch“ (abgelehnter Befehl), „Abspielen erkennt eine Abweichung“ | vorhanden |
| Prüfsummen | `noteStep` alle `BALANCE.replay.sumEvery` s (60) und am Ende; `createPlayback` meldet `mismatch`/`mismatchFrom` | „Abspielen erkennt eine Abweichung …“; **neu** „Prüfsumme sieht Passagiere“ | **Lücke geschlossen** (Passagiere, §2) |
| KI rechnet neu | Aufnahme nur für `rep.human`; Abspielen erzeugt die KIs neu (`new AI`) bzw. aus dem Stand (mit Gedächtnis) | „klassisch“ (nur Spielerbefehle), „Eroberung … 3 KIs“ | vorhanden; KI-Zustand nicht in `stateSum` (§5) |
| Keine doppelten Befehle | Abspielen: `game.replay = null` (nichts wird neu aufgenommen), `game.issue` der Partie für Spieler-Teams gesperrt (Oberfläche **und** innere Aufrufe), jeder aufgenommene Befehl genau einmal (Index `k`) | „Controller gibt keine Befehle aus“; **neu** „Verschachtelte Befehle …“ | **Lücke geschlossen** (ungetestet, §4) |
| Versionskompatibilität | `REPLAY_FORMAT` (1) und exakte Version; `canContinue` beim Fortsetzen; `restoreGame` ergänzt `steps`/`replay` alter Stände | „Andere Version …“, „Fortsetzen aus einem Stand mit Aufzeichnung“ | vorhanden |
| Offline abspielen | Datei nur lokal (`ui/replayfile.js` `pickReplayFile`/`readReplayFile`, kein Server); Module in `sw.js` `ASSETS` | `test/assets.test.js` | vorhanden |

## 2. Geschlossene Lücken (dieses Paket)

1. **Passagiere in der Prüfsumme** (Baseline §1, §8): Eingestiegene Einheiten (Hubschrauber, Schützenpanzer, LKW, C-130) stehen mit
   `alive = false` nur in `u.passengers` ihres Trägers, nicht in `game.units`. `stateValue` hängt an die Zeile eines Trägers mit Passagieren
   deren Zeilen an (dieselben Felder wie jede Einheit); Träger ohne Passagiere bleiben unverändert. Prüfschemaänderung: Golden-Läufe
   ändern sich nur an Prüfpunkten mit Passagieren an Bord (je Seed 30/60 s, Seed 2 auch 90 s); Karte, Start und 120 s bleiben gleich,
   `npm run metrics` zahlengleich. Verhalten unverändert.
2. **Munition der Passagiere nach dem Laden** (gefunden durch 1.): `Game.restoreAccessors` legte den Getter `ammo` nur für `game.units`
   an; Passagiere eines geladenen Stands hatten `ammo = null` (Waffen selbst richtig, aber alles, was `u.ammo` liest oder setzt, nach dem
   Absetzen falsch). Jetzt auch für Passagiere; Test in `test/save.test.js`.
3. **Verschachtelte Befehle** waren korrekt, aber ungetestet (§4); Test in `test/replay.test.js`.

## 3. Was in `stateValue` / `stateSum` gehört

`stateValue(game, ais)` ist die eine Auswahl für Replay-Prüfsummen und `test/golden.test.js`. Regeln:

- **R1 – Aufnehmen:** jeder Zustand im Spiel (`game`), der über Schritte hinweg gespeichert wird und künftige Simulation beeinflusst
  oder durch einen Befehl entsteht. Dazu gehören Zähler und Merker mit Gedächtnis (Hysterese, Timer).
- **R2 – Weglassen:** Darstellung (Lagekarte, Abzeichen, Chips, Kamera, Steuergruppen `controller.view.groups`), Zwischenspeicher in
  `WeakMap`s, Werte, die jeder Schritt frisch aus anderem Zustand rechnet.
- **R3 – Standard weglassen:** Neues nur aufnehmen, wenn es vom Standard abweicht (Muster: `if (aktiv) v.groups = …`; Träger ohne
  Passagiere). Partien ohne das neue Merkmal behalten so dieselbe Prüfsumme; KI-gegen-KI-Golden bleiben gleich, solange die KI das Merkmal
  nicht nutzt.
- **R4 – Form:** nur Zahlen, Texte, `null`, Wahrheitswerte und Listen davon; Entities als **Id**, nie als Objekt; feste Reihenfolge
  (Spielreihenfolge oder sortiert nach Id bzw. Schlüssel). Keine Zufallswerte außer Zufallszuständen (`rng.getState()`).

**Je Paket (Pflicht):**

| Paket | Neue Zustände in `stateValue` (Namen legt das Paket fest) | Nicht hinein |
|---|---|---|
| GRP | je Team und Verband: Platz, Name, Mitglieder-Ids (Reihenfolge des Verbands), Sollstärke je Einheitentyp (nach Typ sortiert), Formation, „manuell“-Ids, Status nur falls mit Gedächtnis (R1) | Steuergruppen, Chips, Abzeichen |
| AUTO | Schalter je Verband (Auffüllen, Reparatur, Nachschub), „Alle anhalten“, armeeweite Schalter (Luftbereitschaft neuer Jets, Forschung weiterführen, Stadtprioritäten), Timer/Warteschlangen der Automatik | Anzeige „braucht Aufmerksamkeit“, falls frisch gerechnet |
| AISTR | KI-Zustand (§5): Strategieziel, Prioritäten, Ziel-Ids, Zeit bis zur Neubewertung | Messwerte, Fehlersuche |
| STYLE | KI-Profil je KI-Team (KI-Zustand, §5) | Profilname im HUD |

## 4. Befehle und Aufzeichnung

- **Spielerzustand ändert sich nur über `game.issue`** (Regel 2); jede Änderung an Verbänden und Schaltern ist ein Befehl (UX §9) und wird
  damit aufgenommen. Befehle müssen den JSON-Umlauf überstehen (Ids statt Objekte; `NaN` wird `null` und muss dann gleich abgelehnt werden).
- **Keine Befehle aus der Simulation für Spieler-Teams.** Ruft `game.update` (z. B. eine Automatik aus AUTO) `game.issue(spielerTeam, …)`,
  würde der Befehl mit dem Schritt *vor* dem Update aufgenommen, beim Abspielen innen gesperrt und *vor* dem Update eingespeist: Das
  Replay weicht ab. Automatik ruft deshalb die Befehlsfunktion bzw. Modulfunktion direkt; nur die Schalter kommen über `game.issue`.
  Pflicht-Test AUTO: Aufnahme mit Automatik an enthält nur die Schalterbefehle, Abspielen gleich.
- **Verschachtelte Befehle** (ein Befehl ruft `game.issue`: heute Festung → Bauaufträge, Häuserkampf und Kisten → Marsch der übrigen,
  Abriss eines Stadtgebäudes → Stadtbefehl) sind erlaubt: Der innere Befehl steht einzeln in der Aufzeichnung, beim Abspielen ist er innen
  gesperrt und läuft danach aus der Aufzeichnung genau einmal. Bedingung: Nach einem inneren `game.issue` ändert der äußere Befehl keinen
  Zustand mehr; dessen Ergebnis dient nur der Rückmeldung.
- **KI-Befehle** werden nicht aufgenommen (die KI rechnet neu). KI-Verbände, falls GRP/AISTR sie anlegen, stehen trotzdem im Spielzustand
  und damit in `stateValue`.

## 5. KI-Zustand bei Aufnahme und Wiedergabe

Vor AISTR: `stateSum(game)` enthielt keinen KI-Zustand (das Spiel kannte seine KIs nicht); `test/golden.test.js` übergibt die KIs
(`stateValue(game, ais)`, nur deren Zufallszustand). Beim Abspielen entstehen die KIs aus denselben Startangaben (`start.ais`) bzw. mit
Gedächtnis aus dem Startstand, also konsistent; eine Abweichung im KI-Gedächtnis zeigt sich aber erst, wenn sie das Spiel verändert.

**Vertrag (umgesetzt mit AISTR, Daniel 2026-12-13: Selbstbindung statt Bindung in `main.js`/`createPlayback`):**
1. Die KI liefert `ai.stateValue()` (R1–R4 gelten), `stateValue(game, ais)` nimmt je KI `[team, rng-Zustand, ai.stateValue()]`.
   Liefert eine KI `null` (Leicht ohne Strategie), bleibt ihr Eintrag wie vorher nur der Zufallszustand (R3: Leicht-Prüfsummen gleich).
2. `replay.js` hält eine Bindung Spiel → KIs außerhalb des Spielzustands (`WeakMap`, nicht im Spielstand; `bindAi`, `boundAis`).
   **Jede KI bindet sich selbst:** im Konstruktor (neue Partie, `createPlayback`) und in `restoreMemory()` (nach `restoreGame`), je Team
   höchstens eine, nach Team sortiert. `main.js` und `replayplay.js` binden nichts. `stateValue(game)` und `stateSum(game)` nehmen die
   gebundenen KIs; Aufnahme und Wiedergabe rechnen damit dieselbe Summe.
3. Jedes neue KI-Feld übersteht `snapshotGame`/`restoreGame` bitgleich und hat in `restoreMemory()` einen Standard für ältere Stände;
   deterministisch nur über `this.rng` und Spielzeit.
4. STYLE: Profil als optionale Angabe in `start.ais[i]` (`{ team, difficulty, profile }`); fehlt sie, gilt das heutige Verhalten.

## 6. Pflicht-Negativtests je Paket

Für jede neue Zustandsart in `stateValue`:
- **Negativ:** Zustand herstellen, Summe A; **ein** Feld ändern → Summe ≠ A; zurücksetzen → Summe = A (Muster: „Prüfsumme sieht Passagiere“).
- **Ohne Merkmal gleich:** Partie ohne das Merkmal ergibt dieselben Golden-Werte wie vor dem Paket (R3), außer das Paket ändert absichtlich
  KI-Verhalten (AISTR): dann Golden begründet neu setzen, Metrik-Referenzen getrennt.
- **Replay:** Aufnahme mit den neuen Befehlen, packen/entpacken, Abspielen ohne `mismatch`, `endSum` wahr.
- **Spielstand:** Speichern mitten im Merkmal, Laden, Weiterspielen bitgleich (`test/save.test.js`); Fortsetzen der Aufzeichnung gleich.

| Paket | geänderte Felder im Negativtest (mindestens) |
|---|---|
| GRP | Mitglied entfernt, Sollstärke eines Typs, Formation, Name |
| AUTO | jeder Schalter je Verband einzeln, „Alle anhalten“, ein armeeweiter Schalter |
| AISTR | Strategieziel einer KI (über `stateSum(game)` mit gebundener KI, §5) |
| STYLE | Profil einer KI; Replay-Start mit Profil spielt gleich |

## 7. Versionen und alte Dateien

- **Replays** spielen nur in genau derselben Spielversion. Eine Änderung von `stateValue` braucht deshalb **kein** höheres `REPLAY_FORMAT`
  (die Version steigt mit jedem Release). `REPLAY_FORMAT` steigt nur, wenn der Dateiaufbau sich so ändert, dass ein Leser ihn nicht mehr
  versteht (neues Pflichtfeld, umbenanntes Feld, andere Befehlszeile). Optionale Felder mit Standard (z. B. `profile`) erhöhen es nicht.
  Alte Dateien: Meldung mit beiden Versionen (vorhanden), keine Umwandlung.
- **Aufzeichnung im Spielstand:** `canContinue` setzt nur bei gleicher Version und gleichem Format fort, sonst beginnt eine neue Aufzeichnung
  mit dem geladenen Stand als Start (vorhanden).
- **Spielstand:** Neue Zustände bekommen beim Laden einen Standard (`restoreGame`, KI: `restoreMemory`): keine Verbände, alle Automatiken
  aus, KI ohne Strategieziel bzw. Startziel, kein Profil. Dann bleibt `SAVE_FORMAT` (6). Neue Klassen mit Instanzen im Zustand in
  `CLASSES`; besser einfache Objekte. Muss ein Paket `SAVE_FORMAT` erhöhen (alte Stände laden nicht mehr, für Spieler sichtbar), ist das
  eine Entscheidung Daniels: Paket auf WARTET.
- **Getter und Funktionen** im Zustand übersteht der Spielstand nicht; sie werden in `restoreAccessors` für **alle** betroffenen Objekte
  neu angelegt, auch für solche außerhalb von `game.units` (Lehre aus §2.2).

## 8. Externe KI-Entscheidungen (später, LLM-Pilot)

Nicht gebaut, nur der Anschluss: Entscheidungen von außen (Sprachmodell) sind nicht aus dem Seed wiederholbar und müssen aufgezeichnet
werden. Anschluss in `replay.js`: eigene Liste `rep.ext` (`[Schritt, Team, Entscheidung]`), aufgenommen dort, wo die KI die Entscheidung
übernimmt (Eingang der KI, nicht `game.issue`, weil die KI daraus weiter selbst Befehle ableitet). `replayplay.js` speist sie im Schritt vor
`a.update(dt)` in die KI ein, statt das Modell zu fragen. Neues Pflichtfeld der Datei: `REPLAY_FORMAT` + 1. Die Entscheidung gehört in den
KI-Zustand (§5), damit Spielstände sie enthalten.

## 9. Vorschlag an Daniel (nicht gebaut)

`stateValue` erfasst Einheiten, Gebäude, Kassen, Lager, Punkte, Zone, Stadtzellen und `game.rng`, aber nicht: Tickets und Flaggen der
Eroberung, Hot Zone, Forschungsstand, Wetter (eigener Zufall), Tiere (eigener Zufall), Minen, Raketen und Geschosse, Kisten am Boden,
Props, Wracks. Abweichungen dort fallen erst auf, wenn sie Einheiten oder Kassen verändern (spätere Meldung, nicht keine). Eine Erweiterung
nach R3 wäre klein, ändert aber die Golden-Werte einmal: als eigenes kleines Paket oder jeweils durch das Paket, das den Bereich anfasst.
