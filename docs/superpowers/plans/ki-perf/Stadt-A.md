# Stadt-A – Transport-Neuaufbauten ohne Wirkung vermeiden (Bericht)

**Branch:** `perf/stadt-a` (Basis `origin/perf/integration`, `048cdd2b`)
**Commits:** `cd6821f7` Messwerkzeug übernommen · `c263fd57` Analyse/Entwurf · `121965ab` Umsetzung `c.trVer` + Prüftest ·
`4a252e55` Pflichtfall Kartenstraße + Übergabe · Abschluss-Commit mit Bericht/Übergabe.
**Stand:** Umgesetzt, bitgenau geprüft, vermessen; alle Tests grün (auch `[langsam]`).

## 1. Auftrag und Grenzen

Wirkungslose `transport.build()`-Neuaufbauten in `aiCity` vermeiden (Profil P1: 70–77 % in `stress`), bitgenau: gleiche
`stateSum`, gleiche Befehle, gleiche RNG-Folge. Eigene Transportversion `c.trVer` (nicht gespeichert) neben unverändertem
`c.ver`; Transportcache prüft `c.trVer`. P4 schlanke Spurberechnung, falls P2.1 sie nicht schon geliefert hat.
Geändert: `js/game/transport.js`, `js/game/city/state.js`, `commands.js`/`economy.js` (Stadt), neuer Test, Bericht/Übergabe,
generierte Index-Dateien. Nicht geändert: `cells.js`, `roadnet.js`, `plots.js`, `mega.js`, `roadwar.js`, `excavator.js`,
`create.js`, `js/ai/**`, `js/game/roads.js`, Speicherformat, Referenzwerte, Balance.

## 2. Analyse: Schreiber von `c.ver` und Leser

### 2.1 Schreiber (alle `c.ver++`-Stellen in `js/`)

| # | Schreiber / Auslöser | Geänderte Daten | Transportrelevant? | Umsetzung |
| ---: | --- | --- | --- | --- |
| 1 | `city/state.js: rebuildList` (Standard: Startviertel `create.js`, `roadnet.js connectCells/connectEdge`, `roadwar.js destroyRoad/clearRubble`, `excavator.js dig`, Tests) | Zellenliste, Straßen, fertige Anker, Grundstücke, Ruinen | **ja** (konservativ) | `c.ver++` + `c.trVer++` |
| 1a | `commands.js: cmdCity` | neue Straße/Gleis (ja); Abriss Straße/Gleis/fertiges Gebäude (ja); Stufe-0-Bau, Stufe-0-Abriss, Bäume/Kartenhäuser (nein) | **selektiv** | `f.tr` nur bei Straße/Gleis oder `level > 0`; `rebuildList(city, f.tr)` |
| 1b | `commands.js: placeBig` (Großbau Stufe 0) | `kind`, `level=0`, `part` | **nein** | `rebuildList(c, false)` |
| 1c | `commands.js: digCityCell` (Bagger eigene Zelle) | wie `cmdCity` selektiv | **selektiv** | `f.tr` + `rebuildList(city, f.tr)` |
| 2 | `commands.js: cmdCityUpgrade` (Stellplatz/Fabrikhalle 1→2/2→3) | nur `level`-Wert, gleiche Geometrie/Anker | **nein** | `c.ver++`, `bumpTransport(c, true)` (`c.trNoop++`) |
| 3 | `state.js: cityNoise` (Flucht `0→>0`) | Wohnquelle fällt weg | **ja** | `c.ver++` + `c.trVer++` |
| 4 | `economy.js: refreshClaim` (Rückkehr `>0→0`) | Wohnquelle kommt zurück | **ja** | `c.ver++` + `c.trVer++` |
| 5 | `economy.js: syncDepot` (neues Hauptlager, `a >= 0`) | Ziel `main`/Lagerrolle | **ja** | `c.ver++` + `c.trVer++` |
| 6 | `economy.js: clearRuins` | `level=0`, Anker weg, Grundstück/Megawerk aufgelöst | **ja** | `c.ver++` + `c.trVer++` |
| 7 | `economy.js: growCells` Fertigstellung `0→1` | neuer Anker/Quelle/Abnehmer | **ja** | `c.ver++` + `c.trVer++` |
| 7a | `economy.js: growCells` Stufe `1→2`/`2→3` (alle Arten, ohne Fusion) | nur `level`-Wert | **nein** (Beleg §3) | `c.ver++` + `c.trNoop++` |
| 8 | `plots.js: formPlot` (aus `economy.js: growCells → mergePlots`) | Grundstücksanker/Teilzellen | **ja** | in `growCells`: `c.ver`-Änderung innerhalb `mergePlots` erkannt → `c.trVer++`; direkte Aufrufe fallen konservativ über `c.ver - c.trNoop` auf |
| 9 | `plots.js: unmergePlot` (aus `commands.js: zoneCell`) | Grundstück zerfällt | **ja** | `f.tr` (altes Gebäude `level > 0`) + `c.ver++` durch `unmergePlot` |
| 10 | `mega.js: formMega` (aus `economy.js: growCells → mergeMegaWorks`) | 4 Anker → 1 Megawerk-Anker | **ja** | in `growCells`: Rückgabe `> 0` → `c.trVer++` |
| 11 | `economy.js: splitMegaRuin` (aus `clearRuins`) | Megawerk → 4 Ruinen | **ja** | von 6 erfasst |
| 12 | `roadwar.js: touch` (Straße zerstört/geräumt) | eigene Straße des Besitzers oder in-place `mapRoads` aller Städte; `game.roads.ver++` | **ja** | eigene Straße über `rebuildList`; alle übrigen `c.ver++` unklassifiziert → konservativer Rückfall verwirft wie alter Code alle Städte |
| 13 | `excavator.js: dig` (fremde Straße/Kartenstraße) | eigene Straße via `rebuildList(o)`, danach `c.ver++` aller Städte | **ja** | `rebuildList(o)` + unklassifizierter `c.ver++`-Rückfall für alle Städte (Altverhalten) |
| 14 | Test-/Werkzeugschreiber | direkte Zelländerung + `c.ver++` | **ja (konservativ)** | Rückfall `c.ver - c.trNoop` |
| 15 | Gleis Stufe 0 (in 1a ergänzt) | `railLinked`/`stationLinked` → Bahnhofsanbindung, `stations`, `imports` | **ja** | `id === rail` bzw. altes `kind === rail` setzt `f.tr` |

### 2.2 Leser von `c.ver` (bleiben unverändert)

| Leser | Datei | Verwendung | Nach Umbau |
| --- | --- | --- | --- |
| Transportcache | `transport.js` | `st.ver === c.ver` | jetzt `c.trVer` (+ konservativer Rückfall `c.ver - c.trNoop`) |
| `roadLinked`-Maske | `cells.js:568,585` | `c.ver` + Hauptlager | `c.ver` |
| `airLinked`, `railLinked` | `cells.js:1253,1291` | `c.ver` | `c.ver` |
| `cityDiscMask`/`enemyNear` | `cells.js:823,934,1055` | `o.ver` Gegner | `c.ver` |
| Fliegerhorst `airOf` | `aircraft.js:89,126` | `c.ver` | `c.ver` |
| `aiNeed`-Takt-Cache | `js/ai/city/need.js:29,41` | `cache.ver === c.ver` | `c.ver` (nicht geändert; Antwort §7) |
| `outletsOf`-Cache | `js/ai/city/roads.js:62–80` | `c.ver` der übrigen Städte + `roadLinked`-Maske | `c.ver` (nicht geändert) |
| Minimap, Straßenknopf-Vorschau | `minimap.js:382`, `cards.js:502` | `c.ver` | `c.ver` |
| Profilwerkzeug | `tools/ki-profil.mjs` | beobachtet `c.ver`-Mutationen | `c.ver` |

## 3. Auflage 1: Stufen 1→2/2→3 sind transportneutral (grep-Beleg)

`grep -n "level" js/game/transport.js js/game/city/gridbfs.js` liefert in `transport.js` nur:
`430: if (isPart(c, i) || !c.level[i]) continue;` – also ausschließlich die Wahrheitsprüfung „fertig oder nicht“.
In den von `transport.build` gelesenen Funktionen in `cells.js` steht `level` nur in
`55–56: depotReady: return a >= 0 && c.kind[a] === KIND_ID.depot && c.level[a] > 0 && !isPart(c, a);` – ebenfalls nur `> 0`.
Geprüfte Quellen und Wege: `res` (`level > 0`, `flee === 0`), `imp` (Straße am Rand/Güterbahnhof `stationLinked` über
`railLinked`, `kind`, kein `level`), `main`/`hall` (`depotCell`/`depotReady` nur `level > 0`, `mainAccess` über
`accessCells`/`townHallCells` ohne `level`), `commute`, `shop`, `routes`, `imports`, `supply`, `store`, `depot`,
`cap`/`lanes`/`list` (`kind` + `game.roads.kind` + Spuren), `factor`/`load` (Stau), `CITY.transport.*`, `CITY.supply.*`,
`CITY.air.supplyRadius` – alle ohne stufenabhängige Zahlen. Einwohner-/Arbeitsplatzzahlen liest `transport.js` nicht
(keine `housing`/`jobs`-Werte). `fedNearby` liest nur Position `e.x/e.y` und `alive` der Entity; `syncEntity` ändert bei
Stufenaufstieg weder Position noch Art/Anker. **Ergebnis:** 1→2 und 2→3 ändern keinen von `transportOf` gelesenen Wert; sie
erhöhen nur `c.ver`/`c.trNoop`. (Ändert sich das später, muss die Stufe wieder `c.trVer` erhöhen.)

## 4. Entwurf / Umsetzung

- `c.trVer` und `c.trNoop`: nicht aufzählbare Felder per `Object.defineProperty` (→ `snapshotGame`/JSON speichert sie nicht;
  geladene Städte beginnen ohne Cache wie bisher). Zugriff überall `(c.trVer ?? 0)`/`(c.trNoop ?? 0)`.
- `rebuildList(c, transportChanged = true)`: `c.ver++`; bei `true` `c.trVer++`, sonst `c.trNoop++`.
- `transportOf`: `fresh = st.built && st.ver === c.trVer && st.cver === c.ver - c.trNoop && st.main === main && st.mapRoads === c.mapRoads`.
  `build`/Pufferlogik aus P2.1 unverändert. Unklassifizierte direkte `c.ver++`-Sprünge ändern `c.ver - c.trNoop` und
  invalidieren konservativ (so bleiben bestehende Tests mit `finish(); c.ver++` korrekt); ein späterer No-op kann einen
  solchen Sprung nicht verdecken.
- Nicht erlaubte direkte Schreiber (`plots.js`, `mega.js`, `roadwar.js`, `excavator.js`) werden über erlaubte Aufrufer
  (`economy.js growCells`, `commands.js zoneCell`, `rebuildList`) erfasst; direkte Aufrufe fallen auf den konservativen
  Rückfall zurück.
- **Rathaus-Lücke:** `mainAccess` liest weiter das lebende Rathaus, Cache-Schlüssel bleibt `depotCell(c)` (kein
  Rathaus-Zusatzschlüssel). Der bekannte veraltete Rathaus-Zugang bleibt unverändert, nicht verschlimmert.
- **P4:** P2.1 hat `laneGrid(..., { lanesOnly: true, out })` mit Einpass-Zeilenlauf, `Uint8Array`-Maske und ohne
  Callback-Closure eingeführt; `transport.build` nutzt nur diesen Modus (`transport.js:407`). Keine weitere `roads.js`-Änderung
  nötig, keine zweite Spurfunktion neben `laneGrid`.

## 5. Auflage 3: Befund zu `game.roads.ver` / `roadwar.touch`

Alter Code: `transportOf` prüfte `st.ver === c.ver`; `roadwar.touch` erhöht `c.ver` **aller** Städte (`roadwar.js:61`) und
`game.roads.ver` (`:62`). Damit verwarf der alte Cache bei einer Kartenstraßen-Änderung (und auch bei eigener Straße) die
Transportdaten **aller** Städte, nicht nur der betroffenen. Deshalb ist **kein** `game.roads.ver`-Schlüssel im neuen Cache
nötig; der unklassifizierte `c.ver++`-Sprung in `touch` ändert `c.ver - c.trNoop` und verwirft exakt wie bisher alle Städte
(Test prüft in `test/transport-version.test.js`, dass die andere Stadt bei Kartenstraßen-Zerstörung/-Räumung wie bisher neu
rechnet). **Altlast (unverändert, nicht Teil dieses Pakets):** `roadwar.touch` und `excavator.dig` invalidieren fremde Städte
unnötig; eine spätere Optimierung könnte dort gezielt nur Besitzer bzw. Kartenstraßen-Nutzer invalidieren (dafür müssten
`roadwar.js`/`excavator.js` geändert werden, hier verboten). Kartenstraßen in-place ohne `c.ver`-Sprung waren schon vorher
eine Lücke und bleiben eine solche.

## 6. Vorher/Nachher (ruhiger Rechner, Rückfrage bei Daniel)

Alle Läufe auf `048cdd2b` (Basis) bzw. `perf/stadt-a`; Dateien `../stadt-a-{vorher,nachher}-*.txt`.

### 6.1 `stateSum` (Tick 24000 / 30000 / 36000)

| Seed | Modus | min20 (24000) | min25 (30000) | min30 (36000) | Vorher = Nachher |
| ---: | --- | --- | --- | --- | :---: |
| 3 | stress | `c7738df271bc` | `a71a9f92554f` | `ec3a32fc2972` | ja |
| 7 | stress | `8a2ebfcbf7b0` | `0f11243f7c0f` | `0153a0d83de9` | ja |
| 11 | stress | `7546e49dcf54` | `daa27e84dcaf` | `a207dd3df7ac` | ja |
| 3 | natur | `6ca642eff572` | `74e8b429e6b2` | `f25fc3d45176` | ja |
| 7 | natur | `d0f9e70d72d4` | `4639b1df16fb` | `db3c64cf463e` | ja |
| 11 | natur | `971016a07d72` | `58c73f956e0d` | `6ec459856620` | ja |

### 6.2 `ki-profil` Node, Stufe raw (stress): `ai.update` mit `aiCity` (Mittel / p95 / Max)

| Seed | Modus | Vorher | Nachher |
| ---: | --- | --- | --- |
| 3 | stress raw | 2,65 / 4,45 / 10,46 ms | 2,42 / 3,75 / 9,71 ms |
| 7 | stress raw | 3,07 / 6,13 / 19,08 ms | 2,89 / 5,14 / 18,74 ms |
| 11 | stress raw | 2,76 / 5,94 / 19,93 ms | 2,49 / 5,13 / 15,30 ms |

### 6.3 `ki-profil` Node, Stufe full: `aiCity` direkt, `transport.build` in `aiCity`

| Seed | Modus | Vorher Mittel/p95/Max | Nachher Mittel/p95/Max | Voll-Neuaufbauten vorher → nachher | Änderung |
| ---: | --- | --- | --- | ---: | ---: |
| 3 | stress full | 2,30 / 5,86 / 15,78 ms | 2,24 / 5,18 / 16,46 ms | 114 → **29** | −74,6 % |
| 7 | stress full | 2,54 / 6,14 / 22,18 ms | 2,41 / 5,94 / 18,31 ms | 190 → **43** | −77,4 % |
| 11 | stress full | 2,35 / 6,59 / 26,58 ms | 2,20 / 5,94 / 27,00 ms | 172 → **51** | −70,3 % |
| 3 | natur full | 3,28 / 7,54 / 22,29 ms | 3,13 / 6,72 / 11,37 ms | 328 → **242** | −26,2 % |
| 7 | natur full | 3,82 / 7,73 / 16,19 ms | 3,57 / 7,41 / 13,49 ms | 349 → **259** | −25,8 % |
| 11 | natur full | 4,09 / 7,99 / 16,87 ms | 3,66 / 7,19 / 16,19 ms | 356 → **229** | −35,7 % |

Histogramm stress (Neuaufbauten je `aiCity`-Schritt, vorher → nachher): Seed 3 `{0:314,1:24,2:22,3:14,4:1}` →
`{0:348,1:25,2:2}`; Seed 7 `{0:200,1:38,2:35,3:26,4:1}` → `{0:259,1:39,2:2}`; Seed 11 `{0:205,1:38,2:38,3:18,4:1}` →
`{0:251,1:47,2:2}`. Natur: Seed 3 `{0:123,1:172,2:36,3:28}` → `{0:139,1:200,2:18,3:2}`; Seed 7 `{0:66,1:146,2:62,3:25,4:1}` →
`{0:82,1:177,2:41}`; Seed 11 `{0:58,1:168,2:36,3:36,4:2}` → `{0:91,1:190,2:18,3:1}`. (Zeiten in `full` sind
instrumentiert; die raw-Tabelle ist die unbeeinflusste Zeitmessung.)

### 6.4 `metrics` / `econ`

`npm run metrics` und `npm run econ`: inhaltlich identisch (nur Laufzeitkopf 13 s → 11 s bzw. 31 s → 29 s; `diff -u` zeigt
ausschließlich diese beiden Kopfzeilen). Keine Ausreißer, KI-Abdeckung unverändert (77 Typen/Befehle genutzt).

## 7. Auflage 4: `aiNeed`-Takt-Cache (`need.js`, Schlüssel `c.ver`) und `homeless`

**Nein** – nach dieser Änderung gibt es keinen Fall, in dem sich das Transportergebnis innerhalb eines Stadt-Takts ändert,
ohne dass `c.ver` steigt. Jede transportrelevante Änderung erhöht `c.trVer` **und** `c.ver` (alle `bumpTransport(c,false)`-
Aufrufe stehen direkt neben `c.ver++`; `formPlot`/`formMega` erhöhen `c.ver` selbst; direkte Schreiber in
`roadwar.js`/`excavator.js`/Tests erhöhen `c.ver` unklassifiziert). `c.stats`, `game.time` und `game.rng` ändern sich
innerhalb eines `aiCity`-Takts nicht; die KI mutiert die Stadt nur über `game.issue`, und jeder erfolgreiche Befehl erhöht
`c.ver`. `growCells` setzt `ctx.need.ver = -1` nach jedem erfolgreichen `game.issue`; selbst wenn das nicht geschähe, würde
`cache.ver === c.ver` bei jeder Zustandsänderung fehlschlagen. `homeless` liest `transportOf(...).commute`; der
Transportcache kann nur durch `c.trVer`, `c.ver - c.trNoop`, Hauptlager oder `mapRoads` wechseln – alle vier ändern sich
nur zusammen mit `c.ver` (Hauptlagerwechsel über `syncDepot` erhöht `c.ver`; `mapRoads`-Wechsel über `touch`/Editor erhöht
`c.ver`). `cache.homeless` ist damit weiterhin sicher. **Nicht geändert** (Auftrag): `js/ai/city/need.js`.

## 8. Prüfungen

- Neu: `test/transport-version.test.js` vergleicht das vollständige Transportobjekt per SHA-256-Digest je Feld (alle Maps
  in Einfügereihenfolge inkl. Wege/Ziele/Längen, `station`-Liste, `supplyHall`, `load`/`factor`/`cap`/`lanes`/`list`,
  `active`/`nActive`, `on`, `ready`, alle vier BFS-Felder `dist`/`prev`/`owner`/`queue`/`count`/`end`; Arbeitspuffer
  `listBuf`/`active`/`queue` über den gültigen Bereich, `active` als vollständige Menge – die Reihenfolge der activen
  Arbeitsliste ist reines Arbeitsmittel). Geprüft gegen erzwungenen Cache-Fehltreffer auf demselben `tr` (echter
  Neuaufbau-Weg mit erhaltener Last/Stau). Fälle: Seeds 3/7/11 × buildRules an/aus, früh (leere Startstadt) und spät
  (180 s KI-Partie, `[langsam]`): Straße, Stufe-0-Bau (Markt, Cache bleibt), zwei Pfade im selben Takt (Stufe 0 + Straße),
  Straßenabriss, 0→1, res/com 1→2 und 2→3 (inkl. Cache-bleibt-Prüfung), `cityUpgrade`, Flucht/Rückkehr, Ruine,
  Grundstücksfusion über `growCells` + Trennung, Megawerk, Kartenstraße (inkl. Altverhalten andere Stadt), eigene Straße
  zerstören/räumen, Bagger; zusätzlich Gleis Stufe 0 bis Kartenrand/Bahnhofsanbindung und Abriss; Speichern/Laden direkt
  nach transportneutralem Pfad (kein `trVer`/`trNoop` im Stand, geladene Stadt ohne Zähler, voller Vergleich).
- Nach jedem Schritt grün: Schutz-Tests (`ki-ablauf`, `ki-ablauf-spur`, `ki-gedaechtnis`), `transport`, `roads`, `save`,
  `golden`, `transport-version`, `test:quick` (49/49). Zusätzlich `import`, `supply`, `warehouse`, `city-lager`,
  `megawerk` grün.
- `npm test` (alle, auch `[langsam]`): **1595 Tests / 1585 bestanden / 10 übersprungen / 0 Fehler / Exit 0** (206,0 s; keine
  Warnung über 8 s mehr, nachdem die frühen Pfade in sechs Tests je Seed/Modus geteilt wurden).

## 9. Nicht ausgeführte Prüfungen

- Browser-Läufe (`ki-profil browser`, `npm run smoke`) und `f6-simbench` waren nicht Teil dieses Pakets; gemessen wurde
  Node (raw/full) sowie `metrics`/`econ`.
- Keine Performance-Grenzen im neuen Test (Auftrag: keine Zeitgrenzen); die späten Pfade laufen als `[langsam]`.
