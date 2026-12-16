# Stadt-A – Transport-Neuaufbauten ohne Wirkung vermeiden (Entwurf)

**Branch:** `perf/stadt-a` · **Basis:** `origin/perf/integration` (`048cdd2b`, enthält P2.1, Schutz-Tests, Gedächtnis, Schnitt, Messwerkzeuge)
**Status:** Analyse und Entwurf abgeschlossen, Umsetzung wartet auf Freigabe.

## 1. Auftrag und Grenzen

Ziel: 70–77 % der `transport.build()`-Neuaufbauten in `aiCity` sind wirkungslos, weil `rebuildList` bei jedem `cmdCity` blind
`c.ver++` erhöht und `aiNeed` → `homeless` → `transportOf` danach bis zu 4× je Stadt-Takt neu aufbaut, obwohl Stufe-0-Bauten,
`cmdCityUpgrade` und Stufenaufstiege 1→2/2→3 weder Straßen noch fertige Anker ändern. Lösung: eigene Transportversion `c.trVer`
(nicht gespeichert), die nur bei transportrelevanten Änderungen steigt; `c.ver` und alle anderen Leser bleiben unverändert.
Zusätzlich P4 (Profil): schlanke Spurberechnung nur für `transport.build`, falls P2.1 das nicht schon erledigt hat.

Erlaubte Code-Dateien: `js/game/transport.js`, `js/game/roads.js`, `js/game/city/state.js`, `js/game/city/commands.js`,
`js/game/city/economy.js`, neuer Test `test/transport-version.test.js`, Bericht/Übergabe/Werkzeug. Nicht geändert werden:
`js/game/city/cells.js`, `roadnet.js`, `js/ai/**`, `plots.js`, `mega.js`, `roadwar.js`, `excavator.js`, `create.js`, Speicherformat.

## 2. Analyse: Schreiber von `c.ver` und benötigte Transportneuberechnung

Alle Fundstellen von `c.ver++` (ohne Test-/Werkzeugschreiber):

| # | Schreiber / Auslöser | Daten, die sich wirklich ändern | Transportrelevant? | Betroffene Transportdaten |
| ---: | --- | --- | --- | --- |
| 1 | `city/state.js: rebuildList` (allgemein; aufgerufen aus `create.js` Startviertel, `roadnet.js connectCells/connectEdge`, `roadwar.js destroyRoad/clearRubble`, `excavator.js dig`, Tests) | `c.list` neu, je Aufrufer Zellen/Roads/Gebäude | **ja, Standard** (Straßen, fertige Anker, Grundstücke, Ruinen; konservativ) | Alles: `cap/lanes/list`, Quellen `res/imp/main/hall`, Wege |
| 1a | `commands.js: cmdCity` → `rebuildList` | neue Straße (relevant); neues Nicht-Straßen-Gebäude Stufe 0 (nicht relevant); Abriss Straße oder fertiges Gebäude (relevant); Abriss Stufe 0 (nicht relevant); Bäume/Kartenhaus räumen (nicht relevant) | **selektiv** | Nur bei Straße, fertigem Anker/Ruine/Grundstücksänderung; nicht bei Stufe-0-Bau |
| 1b | `commands.js: placeBig` → `rebuildList` | Großbau Stufe 0 ausgewiesen (`kind`, `level=0`, `part`) | **nein** (Anker-Schleife überspringt `!c.level[i]`) | keine |
| 1c | `commands.js: digCityCell` → `rebuildList` | Bagger räumt eigene Zelle: Straße oder fertiges Gebäude (relevant), sonst Bäume/Kartenhaus/Stufe 0 (nicht) | **selektiv** wie `cmdCity` | wie 1a |
| 2 | `commands.js: cmdCityUpgrade` (Stellplatz/Fabrikhalle Stufe 1→2/2→3) | nur `level`-Wert, gleiche Geometrie/Anker/Art | **nein** (Transport prüft nur `level > 0`) | keine |
| 3 | `state.js: cityNoise` (Flucht `flee 0 → >0`) | Wohnquelle fällt weg | **ja** | `res`/`commute`, `commute`-Map |
| 4 | `economy.js: refreshClaim` (Rückkehr `flee >0 → 0`) | Wohnquelle kommt zurück | **ja** | `res`/`commute`, `commute`-Map |
| 5 | `economy.js: syncDepot` (neues Hauptlager gewählt, `a >= 0`) | Ziel `main`/Lagerrolle ändert sich | **ja** (zusätzlich Schlüssel `main === depotCell(c)`) | `main`-Feld, `routes/shop/store/depot/supply/hall` |
| 6 | `economy.js: clearRuins` (Stadt-Entity zerstört) | `level=0`, Anker weg, ggf. Grundstück/Megawerk aufgelöst | **ja** | Anker/Quellen, `res/imp/main/hall`, Wege |
| 7 | `economy.js: growCells` Fertigstellung `0→1` | neuer fertiger Anker bzw. neue Quelle/Abnehmer | **ja** | Anker-Schleife, `res/commute/shop/routes/imports/supply/depot/store` |
| 7a | `economy.js: growCells` Stufe `1→2`/`2→3` (nicht res/com, kein Megawerk) | nur `level`-Wert | **nein** | keine |
| 7b | `economy.js: growCells` Stufe `1→2`/`2→3` bei res/com, ohne Grundstücksfusion | nur `level`-Wert | **nein** | keine |
| 8 | `plots.js: formPlot` (aus `economy.js: growCells` → `mergePlots`) | Grundstücksanker/Teilzellen ändern sich (Anker werden zu `isPart`) | **ja** | `anchors`, `res/commute/shop`-Schlüssel, `accessCells` |
| 9 | `plots.js: unmergePlot` (aus `commands.js: zoneCell`) | Grundstück zerfällt in Einzelanker | **ja** | wie 8 |
| 10 | `mega.js: formMega` (aus `economy.js: growCells` → `mergeMegaWorks`) | 4 Anker → 1 Megawerk-Anker, `part` ändert sich | **ja** | Anker/Quellen, `routes/imports/supply` |
| 11 | `economy.js: splitMegaRuin` (aus `clearRuins`) | Megawerk → 4 Ruinenanker | **ja** (von 6 mit erfasst) | wie 6 |
| 12 | `roadwar.js: touch` (Straße zerstört/geräumt) | eigene Straße des Besitzers oder in-place `mapRoads` für alle Städte; `game.roads.ver++` | **ja** für Besitzer bzw. alle Städte bei Kartenstraße | `lanes/cap/list`, `imp`, alle Wege |
| 13 | `excavator.js: dig` (eigene/fremde Straße, Kartenstraße) | eigene Straße via `rebuildList`; Kartenstraße in-place + `game.roads.ver++` + `c.ver++` aller Städte | **ja** | wie 12 |
| 14 | Test-/Werkzeugschreiber (`*.test.js`, `tools/cityshots.mjs`) | direkte Zelländerung + `c.ver++` | **ja (konservativ)** | vollständiger Neuaufbau |

### Leser von `c.ver`

| Leser | Datei | Verwendung | Nach Entwurf |
| --- | --- | --- | --- |
| Transportcache | `js/game/transport.js:554` | `st.ver === c.ver` | **wechselt auf `c.trVer`** (+ unklassifizierte `c.ver`-Sprünge konservativ, siehe 3) |
| `roadLinked`-Maske | `city/cells.js:568,585` | `hit.ver === c.ver`, Schlüssel zusätzlich Hauptlager | bleibt `c.ver` |
| `airLinked` | `city/cells.js:1253,1261` | `hit.ver === c.ver` | bleibt `c.ver` |
| `railLinked` | `city/cells.js:1291,1298` | `hit.ver === c.ver` | bleibt `c.ver` |
| `cityDiscMask`/`enemyNear` | `city/cells.js:823,856,879,895,934,1055` | `o.ver` für Gegnerstände/Stempel | bleibt `c.ver` |
| Fliegerhorst `airOf` | `js/game/aircraft.js:89,126` | `st.ver === c.ver` | bleibt `c.ver` |
| `aiNeed`-Takt-Cache | `js/ai/city/need.js:29,41` | `cache.ver === c.ver` | bleibt `c.ver` |
| `outletsOf`-Cache | `js/ai/city/roads.js:69` | `c.ver` der übrigen Städte + `roadLinked`-Maske | bleibt `c.ver` |
| Minimap | `js/render/minimap.js:382` | `key = c.ver/...` | bleibt `c.ver` |
| Straßenknopf-Vorschau | `js/ui/controller/cards.js:502` | `key = b.id:c.ver` | bleibt `c.ver` |
| Profilwerkzeug | `tools/ki-profil.mjs:407` | beobachtet `c.ver`-Mutationen | bleibt `c.ver` |

## 3. Entwurf

1. **Transportversion `c.trVer`** (nicht im Spielstand; Startwert überall `(c.trVer ?? 0)`, kein Speicherformat).
   - `rebuildList(c, transportChanged = true)`: bleibt Standard für konservative Aufrufer (create/roadnet/roadwar/excavator/Tests);
     inkrementiert weiter `c.ver` und bei `transportChanged` zusätzlich `c.trVer`.
   - `commands.js`: `cmdCity` und `digCityCell` übergeben `f.tr`; `f.tr` wird nur gesetzt bei neuer Straße, Abriss einer Straße
     oder eines fertigen Gebäudes (`oldKind === road || oldLevel > 0`), nicht bei Stufe-0-Bau, `placeBig` Stufe 0, Stufe-0-Abriss,
     Bäumen/Kartenhäusern. `cmdCityUpgrade` bleibt nur `c.ver++` (transportneutral).
   - `state.js: cityNoise`: `c.trVer++` genau beim Übergang `flee[a] === 0 → >0` (wie `c.ver++`).
   - `economy.js`: `refreshClaim` bei `flee → 0`, `syncDepot` bei neuem Hauptlager, `clearRuins` bei entferntem Anker;
     `growCells` bei `lv === 0` (Fertigstellung). Stufenaufstiege `lv >= 1` nur `c.ver++`.
     `mergePlots`/`mergeMegaWorks` (nicht erlaubte Dateien) werden in `growCells` erkannt: Grundstücksfusion über die
     `c.ver`-Änderung ausschließlich innerhalb von `mergePlots` (`vorher/nachher`), Megawerk über Rückgabe `> 0`; dann `c.trVer++`.
     `unmergePlot` läuft in `commands.js zoneCell` und ist über `f.tr` (altes Gebäude `level > 0`) erfasst.
   - **Nicht erlaubte direkte Schreiber (roadwar/excavator):** eigene Straße/Räumung ruft `rebuildList` (Standard `trVer++`).
     Kartenstraßen werden in-place in `game.roads.kind` geändert; `roadwar.touch`/`excavator.dig` erhöhen `game.roads.ver`.
     Deshalb prüft der Transportcache zusätzlich `game.roads?.ver` gegen `st.roadsVer` (Kartenstraßen sind eine gemeinsame
     Transportquelle; eigene Straßen invalidieren dort konservativ mit, was selten und bitgenau ist).
   - **Konservativer Rückfall für unklassifizierte `c.ver`-Sprünge (wichtig für bestehende Tests und künftige Schreiber):**
     transportneutrale Erhöhungen zählen zusätzlich `c.trNoop` (nicht gespeichert). Cache vergleicht
     `c.trVer`, `c.ver - c.trNoop`, `game.roads.ver`, `depotCell(c)` und `c.mapRoads`. Jeder nicht gebuchte direkte `c.ver++`
     (z. B. `finish()` + `c.ver++` in `transport.test.js` oder künftige direkte Mutationen) ändert `c.ver - c.trNoop` und
     erzwingt weiterhin einen vollständigen Neuaufbau; reine Stufe-0-/Upgrade-Folgen heben `c.ver` und `c.trNoop` gemeinsam und
     lassen `c.ver - c.trNoop` unverändert. Ein späterer No-op kann einen vorangegangenen direkten Sprung nicht verwischen.
2. **Transportcache** (`transportOf`): prüft `c.trVer` statt `c.ver`; `st` merkt `trVer`, `noop`, `cver`, `roadsVer`, `main`,
   `mapRoads`. Beim Fehltreffer setzt `build` wie bisher alles neu; `tr.ready`-/Pufferlogik aus P2.1 bleibt unverändert.
3. **Rathaus-Lücke:** `mainAccess` liest weiterhin das lebende Rathaus, Cache-Schlüssel bleibt `depotCell(c)` (kein Rathaus-
   Zusatzschlüssel). Der bekannte veraltete Rathaus-Zugang bleibt unverändert; `trVer` verschlimmert nichts, weil dieselben
   Nicht-Rathaus-Änderungen wie bisher invalidieren.
4. **Stufe 0 → später fertig:** Fertigstellung (`growCells`, `lv === 0`) erhöht `c.trVer`; das Gebäude zählt dann als Anker.
5. **Ruinen/Abriss/Fusionen/Lagerwechsel:** `clearRuins`, `cmdCity`/`digCityCell` (Abriss), `mergePlots`/`unmergePlot`, `formMega`,
   `syncDepot` erhöhen `c.trVer`; `splitMegaRuin` läuft innerhalb `clearRuins`. Flucht/Rückkehr über `cityNoise`/`refreshClaim`.
6. **P4 (`roads.js`):** P2.1 hat `laneGrid(..., { lanesOnly: true, out })` mit Einpass-Zeilenlauf und `Uint8Array`-Maske bereits
   umgesetzt; `transport.build` ruft nur noch diesen Modus, ohne `dir/width/idx` und ohne Callback-Closure. Damit ist P4 nach
   Prüfung erledigt; keine weitere Änderung an `roads.js` nötig (kein Doppelweg neben `laneGrid`).

## 4. Prüfplan (nach Freigabe)

- Neuer Test `test/transport-version.test.js`: je Schreibpfad (Stufe-0-Bau, Straße, Abriss, Stufe-0→1, 1→2/2→3, `cityUpgrade`,
  Flucht/Rückkehr, Grundstücksfusion/-trennung, Megawerk, Ruine, Lagerwechsel, Kartenstraße/Bagger) `transportOf` gegen einen
  vollständigen Neuaufbau mit verworfenem Cache (frische Stadtobjekt-Kopie als WeakMap-Schlüssel) vergleichen; Seeds 3/7/11,
  früh/spät, `buildRules` an/aus, keine Zeitgrenzen.
- Schutz- und Fachtests nach jedem Schritt: `ki-ablauf`, `ki-ablauf-spur`, `ki-gedaechtnis`, `transport`, `roads`, `save`,
  `golden`, `transport-version`, `npm run test:quick`; vorher/nachher `ki-profil` (S3/7/11 stress raw, S7 natur full, nach
  Rückfrage on ruhigem Rechner), `stateSum` Tick 24000/36000, `metrics`/`econ` inhaltlich, vor letztem Push `npm test`.

## 5. Vorläufige Antwort zu `aiNeed`/`homeless` (Auftrag 6, nur Bericht)

Wird nach Umsetzung/Prüfung im Abschlussbericht ausformuliert; `aiNeed`-Cache wird nicht geändert.
