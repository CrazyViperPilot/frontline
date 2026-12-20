# Feature-Landkarte

Ergänzung zu `ARCHITEKTUR.md` §9. Spielwerte stehen in `docs/wo-aendern.md`, Dateilisten in der jeweiligen `CLAUDE.md`.
Je neuem Feature eine Zeile mit höchstens 200 Zeichen ergänzen.

| Feature | PRD (`docs/prd/<name>.md`) | Hauptmodul (unter `js/`, sonst ab Wurzel) | Weitere | Test (`test/<name>.test.js`) |
|---|---|---|---|---|
| Spielzustand, Befehle, Sieg, Endstatistik | `PRD.md` | `game/game.js` | Bild `ui/menu/end.js` | `game-regeln`, `game-start`, `stats` |
| Ausbildung, Einheitenlimit, Nachschub, Einkommen | `ressourcen-bau` | `game/economy.js` | KI `ai/army/produce.js` | `economy` |
| Eroberung (Flaggen, Tickets, Viertel-Sperre) | `eroberung` | `game/conquest.js` | KI `ai/army/conquest.js`; Bild `render/layers/zones.js` | `conquest` |
| Eroberungs-HUD (Ticketabzug, Flaggenknöpfe, 3D-Marker) | `eroberung` | `ui/hud/top.js` | `ui/hud/core.js`, `render/layers/zones.js` | `eroberungs-hud` |
| Feste Karten, eigene Flaggen, Seiten-Baugebiete | `feste-karten` | `data/maps/index.js` | `game/mapdata.js`, `game/conquest.js`; Bild `render/landmarks.js` | `fixedmaps` |
| Wolkenkratzer und Bürogebäude (Office City, Editor) | `feste-karten` | `render3d/skyline3d.js` | `game/mapdata.js` (`sky`), `render3d/maptown3d.js` | `skyline` |
| Konfliktzone, Punkte, Zonengeld | `zone-gelaende` | `game/zone.js` | Bild `render/layers/zones.js` | `economy`, `game-regeln` |
| Hot Zone und Bohrer | `zone-objekte`, `zone-gelaende` | `game/hotzone.js` | Bild `render/layers/zones.js` | `game-verbrauch` |
| Lager, LKW, Nachfüllen, Werkslager | `ressourcen-bau` | `game/logistics.js` | KI `ai/army/logistics.js`; Bild `render/layers/overlays.js` | `logistics`, `pickup` |
| LKW-Ladungsarten | `steuerung-oberflaeche` | `game/logistics.js` | UI `ui/controller/cards.js` | `cargo-presets` |
| Bauen, Reparieren, neue FOBs | `ressourcen-bau` | `game/construction.js` | KI `ai/army/build.js`; UI `ui/controller.js` | `game-bau` |
| Hauptstadt als Regierungsgebäude | `ressourcen-bau` | `render/govquarter.js` | Bild `render/cityhall.js` | `govquarter` |
| Bewegung, Wegsuche, Raster | – | `game/movement.js` | `game/pathplan.js` | `path`, `pathplan`, `movement` |
| Routineautomatik | `verbaende` | `game/automation.js` | `ui/hud/squadbar.js`, `ui/autocontrol.js` | `auto` |
| Formationen, Verbände | `verbaende` | `game/squads.js` | `game/formation.js` | `formation`, `squads` |
| Kampf, Waffen, Schaden, Treffer | `einheiten` | `game/combat.js` | Bild `render/fx.js` | `hits`, `fx` |
| Flugabwehr (Flak, SAM, Phalanx) | `einheiten` | `game/combat.js` | KI `ai/army/produce.js`; Bild `render3d/mil3d.js` | `airdefense`, `aiair` |
| Gepard und Panzerhaubitze | `einheiten` | `game/combat.js` | Bild `render/layers/radii.js` | `artillery`, `aiart` |
| Reichweitenkreis Flugabwehr (Flak, Gepard, SAM; `rangeRing`) | `einheiten` | `data/units.js` | Bild `render/layers/radii.js` | `game-regeln` |
| Scharfschütze, Tarnung, Liegen und Beobachten, Tarnanzug nach Umgebung | `einheiten` | `game/game.js` `sees` | `game/commands.js` `cmdSniper`; Bild `render/units/camo.js` | `sniper` |
| Kommandeur | `einheiten` | `game/commander.js` | – | `commander` |
| Bagger | `einheiten` | `game/excavator.js` | Bild `render/fx.js` | `fx` |
| Sanitäter (heilt Infanterie im Umkreis) | `einheiten` | `game/medic.js` | – | `medic` |
| Bergepanzer (repariert Fahrzeuge im Umkreis) | `einheiten` | `game/recovery.js` | – | `recovery` |
| Bomber B-2 (Bomben fallen aus der Flughöhe, Bombenanflug, Bombenteppich G) | `einheiten` | `game/combat.js` `bombPoint` | `game/aircraft.js` `bombRun`, `cmd/units.js`; Bild `render3d/fx3d.js` | `bomber` |
| Kamikazedrohne | `einheiten` | `game/fpv.js` | – | `fpv` |
| Minen des Pioniers | `einheiten` | `game/mines.js` | KI `ai/army/mines.js` | `sapper` |
| Fallschirmabsprung aus der C-130 | `einheiten` | `game/paradrop.js` | – | `paradrop` |
| KI-Truppentransport (IFV, Luftlandung, Fallschirmjäger) | `ki-luft-stadt` | `ai/army/transport.js` | – | `ai-truppentransport` |
| U-2 Höhenaufklärer | `einheiten` | `game/aircraft.js` | KI `ai/army/air.js` | `u2` |
| Nebel und Sicht | `zone-gelaende` | `game/fog.js` | Bild `render/layers/fog.js` | `terrain`, `fogpaint` |
| Gelände: Höhe, Hänge, Seen | `zone-gelaende` | `game/relief.js` | Bild `render/ground.js` | `relief`, `terrain` |
| Fluss, Brücken, Furten | `zone-gelaende` | `game/river.js` | Bild `render/bridge.js` | `river` |
| Natur: Bäume, Büsche, Felsen | `zone-gelaende` | `render/nature.js` | `render/layers/relief.js` | `nature` |
| Versorgungskisten | `zone-objekte` | `game/crates.js` | KI `ai/army/logistics.js`; Bild `render/props.js` | `crates` |
| Props: Zäune, Militär, Industrie, Raffinerie, Zivil, Kriegsspuren (Sperren je Klasse, Deckung, Sicht) | `zone-objekte` | `game/props.js` | Werte `data/props.js`; Bild `render/mapprops.js` u. a. | `mapprops` |
| Hohe Mauern halten Direktfeuer auf (Beton, Hesco, Mauer, Tor) | `zone-objekte` | `game/walls.js` | `game/combat.js`, `game/props.js` | `walls` |
| Feldstellungen bauen, KI gräbt sich ein | `zone-objekte`, `ki` | `game/fieldwork.js` | KI `ai/army/cover.js`; Werte `PROPS.field`, `FIELD_*` | `fieldwork` |
| Häuserkampf | `haeuserkampf` | `game/garrison.js` | KI `ai/army/housefight.js`; Bild `render/layers/garrison.js` | `garrison`, `housefight` |
| Festung: Gefechtsturm, Dachaufbau | `ressourcen-bau` | `game/tower.js` | KI `ai/army/build.js` | `tower`, `fortress-ai` |
| Wetter und Jahreszeiten | `wetter-forschung` | `game/weather.js` | Bild `render/weatherfx.js` | `weather` |
| Weihnachtsmodus (Deko, Bäume, Musik) | `wetter-forschung` | `render/christmas.js` | `game/weather.js`, `render3d/trees3d.js`, `audio/music.js` | `christmas` |
| Lichtstimmung | `wetter-forschung` | `render/mood.js` | – | `mood` |
| Forschungsbaum | `wetter-forschung` | `game/research.js` | `game/abilities.js`; UI `ui/researchpanel.js` | `research` |
| Einheiten erforschen (Sperre bis zur Forschung, 🔒) | `wetter-forschung` | `game/research.js` `unitBlock` | Werte `RESEARCH.unitReq`; `cmd/train.js`; KI `ai/army/produce.js` | `research` |
| Ausbaustufe Kampfpanzer A2 (ersetzt A1 im Baumenü) | `wetter-forschung` | `game/research.js` `unitShown`, `trainType` | Werte `UNITS.tank2`; Karte `ui/controller/cards.js`; KI `ai/army/produce.js` | `research` |
| Zufallskarte, Gehöfte, Felder | `zone-gelaende` | `game/map.js` | `game/landscape.js`; Bild `render/terrain.js` | `map`, `golden` |
| Wracks und Krater, Tiere (nur Optik) | `steuerung-oberflaeche` | `game/scars.js` | `game/animals.js`; Bild `render/nature.js` | `scars`, `animals` |
| Karteneditor, gespeicherte Karten | `karten-editor` | `editor/editor.js` | `game/mapdata.js`, `ui/mapstore.js` | `mapdata` |
| Pflaster: Plätze, Bürgersteige; Bauvorschau im Editor | `karten-editor` | `render/paving.js` | `editor/editor.js`, `game/mapdata.js` | `mapdata` |
| Ausbildung: Warteschlange 10, Start, Fabriklinien, Stufen nach Einwohnern | `stadt` | `game/trainqueue.js`, `game/city/commands.js` | KI `ai/city/factory.js` | `ausbildung-warteschlange`, `fabrikhalle-linien`, `ausbildung-stufen` |
| Stadt (Gebiet, Einwohner, Strom, Ausbildung, Pflege) | `stadt` | `game/city/economy.js` | KI `ai/city/build.js`, `ai/city/grow.js`; UI `ui/citypanel.js` | `city-bau`, `city-ausbildung`, `buildrules` |
| Werkstatt der Fabrikhalle (5 Reparaturplätze, Befehl `workshop`, Rechtsklick, KI-Rückzug) | `stadt` | `game/workshop.js` | `city/cells.js` `bayAt`, `city/care.js`; Bild `render/bigplan.js` | `workshop` |
| Anschlusspflicht ans Straßennetz, Straßennetz der Stadt-KI | `stadt` | `game/city/cells.js` | `game/city/roadnet.js`; KI `ai/city/roads.js` | `buildrules`, `citynet` |
| Großbauten mit gerader Kante | `stadt` | `game/city/cells.js` | KI `ai/city/need.js`; Bild `render/bigbuild.js` | `city-grossbau`, `bigbuild` |
| Aussehen der Stadtgebäude, Baustellen, Ruinen | `stadt-aussehen` | `render/townhouses.js` | Bild `render/works.js`, `render/citysite.js` | `citysite` |
| Stadtgebäude-Vielfalt & Mehrzell-Grundstücke (Wohnen/Gewerbe) | `stadt-aussehen` | `game/city/plots.js`, `render3d/townstyles3d.js`, `townplots3d.js` | `town3d.js`, `citylayer.js` | – |
| Materialfotos auf Wänden und Dächern (Ziegel, Putz, Beton, Blech, Holz) | `stadt-aussehen` | `render/materials.js` | Fotos `textures/`, `render/isokit.js` | `assets` |
| Stadtstraßen der Karte | `stadt-transport` | `game/roads.js` | Bild `render/citylayer.js` | `roads` |
| Straßentransport, Stau, Pendler, Versorgung der Ausbildung | `stadt-transport` | `game/transport.js` | Bild `render/citylayer.js` | `transport`, `supply` |
| Straße zum Lager (Knopf am Stadtgebäude) | `stadt-transport` | `game/city/commands.js` | Weg `game/city/roadnet.js` `connectPath` | `cityconnect` |
| Außenlager (außer dem Hauptlager: füllt sich über die Straße, LKW laden) | `stadt-transport` | `game/city/economy.js` `fillWarehouses` | `game/logistics.js`; Bild `render/bigbuild.js` | `warehouse` |
| Lager (Waren der Stadt, Startlager, Verlust bei Zerstörung) | `stadt` | `game/city/economy.js` `syncDepot`, `game.depotOf` | `ai/city/warehouse.js` `aiDepot` | `city-lager` |
| Straßen zerstören und räumen | `stadt-transport` | `game/roadwar.js` | `game/excavator.js`; KI `ai/army/logistics.js` | `roadwar` |
| Wirtschaftsanzeige (Reiter Ressourcen, Geld) | `stadt-wirtschaft` | `game/flow.js` | UI `ui/flowpanel.js` | `flow`, `ledger` |
| Kassenbuch (Einnahmen und Ausgaben je Grund) | `stadt-wirtschaft` | `game/ledger.js` | UI `ui/flowpanel.js` | `ledger` |
| Einfuhr der Rohwaren, Güterbahnhof | `stadt-wirtschaft` | `game/transport.js` | `game/city/roadnet.js`; KI `ai/city/roads.js` | `import`, `flow` |
| Industriepark der Stadt-KI | `ki-luft-stadt` | `ai/city/station.js` | `ai/city/park.js` | `industriepark` |
| Fliegerhorst, F-16, F-22, Su-27, Anschluss | `stadt-luft` | `game/aircraft.js` | KI `ai/city/airbase.js`; Bild `render3d/airbase3d.js` | `airbase-bahn`, `airbase-einsatz`, `airbase-jets`, `airfield-link` |
| Alarmrotte (Jets starten selbst gegen Luftziele) | `stadt-luft` | `game/scramble.js` | KI `ai/army/air.js` `jets()` | `scramble` |
| Wärmesuchraketen und Flares der Flugzeuge | `einheiten` | `game/heatseeker.js` | `game/combat.js`; Bild `render3d/fx3d.js` | `heatseeker` |
| Luftschlag (Knopf im HUD, Taste H) | `stadt-luft` | `game/airstrike.js` | UI `hud/core.js`, `controller/modes.js` | `airstrike` |
| Heliport als Landeplatz | `stadt-luft` | `game/helipad.js` | KI `ai/army/produce.js` | `helipad` |
| KI-Strategie, Stil | `ki` | `ai/strategy.js` | – | `ai`, `ai-strategie`, `ai-stil` |
| Steuerung, Befehlskarte, HUD, Hilfe | `steuerung-oberflaeche` | `game/commands.js` | UI `ui/controller.js`, `ui/hud.js` | `commands` |
| Untätige LKW (Taste V, Knopf „LKW“ mit Zahl) | `steuerung-oberflaeche` | `ui/controller.js` `idleTrucks` | `ui/input.js`, `ui/hud/core.js` | `untaetige-lkw` |
| Wischleiste der Befehlskarte | `steuerung-oberflaeche` | `ui/hud/commands.js` | – | – |
| Anzeigen auf der Karte | `steuerung-oberflaeche` | `render/marks.js` | `render/layers/overlays.js` | `marks` |
| Zoomstufen, Lagekarte | `steuerung-oberflaeche` | `render/minimap.js` | `ui/input.js`, `ui/hud/core.js` | `zoom` |
| Kamera, Iso-Ansicht, Minimap | `steuerung-oberflaeche` | `render/renderer.js` | `render/iso.js`, `render/minimap.js` | – |
| Detailstufen beim Herauszoomen | `steuerung-oberflaeche` | `render/layers/core.js` | `render/layers/top.js` | – |
| Bildauflösung „Scharf“ oder „Leistung“ | `steuerung-oberflaeche` | `main.js` | `ui/menu/prefs.js` | – |
| Grafik-Einstellungen (Bildauflösung, Schatten, Detail 3D, Bildrate, schwache Geräte) | `steuerung-oberflaeche` | `ui/menu/pause.js` | `ui/menu/prefs.js`, `render3d/renderer3d.js`, `core/loop.js` | `grafik` |
| Belastungstest `?stress` (4 KIs, vorgespult) | `docs/testen.md` | `main.js` | – | – |
| Messanzeige | `steuerung-oberflaeche` | `ui/perfmeter.js` | `core/loop.js` | `perfmeter` |
| Ton, Funk, Umgebung, Musik | `ton-speichern` | `audio/sound.js`, `audio/mix.js` | `audio/engines.js`, `audio/music.js` | `sound`, `music` |
| Schneller Einstieg im Startmenü | `steuerung-oberflaeche` | `ui/menu/start.js` | `start-html.js`, `start-state.js`, `tools/smoke.mjs` | – |
| Spielstand speichern und laden | `ton-speichern` | `game/savegame.js` | `core/snapshot.js`; `ui/saves.js` | `save`, `saves` |
| Simulationsfehler und Diagnose | `ton-speichern` | `core/loop.js`, `ui/simerror.js` | `main.js`, `ui/saves.js` | `renderguard` |
| Replays (§16a) | `ton-speichern` | `game/replay.js` | `game/replayplay.js`, `ui/replayfile.js` | `replay` |
| Offline, Installation | `PRD.md` | `sw.js` | `manifest.json` | `assets` |
| Benutzerkonten, Konto-Bereich | `konto` | `api/auth.php` | `api/lib/konto.php`; UI `ui/menu/account-html.js` | `konto` |
| Kasse am Konto | `konto` | `api/auth.php` | UI `ui/menu/start-saves.js` | `kasse` |
| Signierter Match-Start, Spielstatistik | `konto` | `api/match.php` | `api/lib/match.php`; UI `ui/match.js`, `ui/stats.js` | `match`, `spielstatistik` |
| Admin-Panel | `konto` | `api/admin.php` | `admin/` | – |
| 3D, Schatten (weiche Schatten: PCSS auf Hoch, Poisson auf Mittel) | `steuerung-oberflaeche` | `render3d/renderer3d.js` | `sun3d.js` | `trees3d`, `weiche-schatten` |
| Schattenwerfer und Fernform 3D (grobe Werfer, Kleinkram je Stufe, Busch-LOD, Signatur) | `steuerung-oberflaeche` | `render3d/town3d.js` | `sun3d.js`, `nature3d.js`, `props3d.js` | `schattenwerfer3d`, `perf3d` |
| Leistungsmessung 3D (`npm run bench3d`) | – | `tools/bench3d.mjs` | `tools/node3d.mjs`, `trisOf` in `render3d/solids3d.js` | `bench3d`, `perf3d` |
| Ecken indizieren 3D (gleiche Ecken zusammengelegt, Index) | – | `render3d/index3d.js` | Erzeuger in `kit3d.js`, `trees3d.js`, `solids3d.js` | `index3d` |
| Effekte in 3D (Explosion, Leuchtspur, Geschoss, Rauch, Feuer) | – | `render3d/fx3d.js` | `renderer3d.js` `fx3dPass`; `render/fx.js` | `fx3d` |
| Großbauten 3D | – | `render3d/bigbuild3d.js`, `gov3d.js` | `town3d.js` | `kit3d` |
| Militärgebäude 3D (FOB, Mauer, Tor, Mörser, Flak, Phalanx, Turm, Bohrer, Baustellen, Ausbauten) | – | `render3d/mil3d.js` | `town3d.js` | `mil3d` |
| Nur 3D (Regel 12; Typen, Höhen, Pläne; WebGL2-Meldung `ui/menu/nowebgl.js`) | – | `render/milspec.js`, `cityspec.js`, `bigplan.js` | `mil3d.js` `BUILD3D` | `gebaeude-spec`, `nur3d` |
| Fliegerhorst 3D (Stellplatz, Tower, Kerosintank, Munitionslager; Dach und Shelter halb durchsichtig) | `stadt-luft` | `render3d/airbase3d.js` | `town3d.js`, `render/bigplan.js` | `airbase3d` |
| Baustellen und Ruinen 3D (Baustellen in 5 Abschnitten, Schutt, Ruinen, Wracks) | – | `render3d/site3d.js`, `rubble3d.js` | `town3d.js`, `render/citysite.js`, `render/isobuild.js` `rubblePlan` | `site3d` |
| Vorbau der Stadt-Geometrien 3D (nächste Bauabschnitte, Werks- und Hausstufen in freien Bildern) | – | `render3d/town3d.js` `warmStep` | `data/balance.js` `townWarm3d` | `static-geometrie` |
| Vorbau der Einheiten-Geometrien 3D (jede Art in üblichen Ansichten, freie Bilder) | – | `render3d/units3d.js` `warmStep` | `data/balance.js` `townWarm3d` | `rest-vorbau` |
| Straßenpfade der Stadt mit Zeitbudget je Bild (nach Straßenbau verteilt) | – | `render/citylayer.js` `roadPaths` | `data/balance.js` `roadBuild` | `rest-strassen` |
| Schadensstufen 3D (Einschüsse, Ruß, Löcher, verkohlt) | `stadt-aussehen` | `render3d/damage3d.js` | `kit3d.js`, `town3d.js`, `renderer3d.js` | `zerstoerung3d` |
| Zerstörung – Trümmer und Brand (Staub, Trümmer, Staubwalze, Wackeln, Stufe-3-Brand) | `stadt-aussehen` | `render3d/fx3d.js` `ruinBursts3d`, `stage3Fire3d` | `lights3d.js`, `camera3d.js`, `renderer3d.js` | `zerstoerung-truemmer` |
| Props in 3D (Zäune, Mauern, Militär, Industrie, Autos, Bänke, Ballen, Kisten) | – | `render3d/props3d.js` | `renderer3d.js` `prop3d` | `props3d` |
| Wetter in 3D (Regen, Schnee als Teilchen, nasser Boden und nasse Wege mit Glanz) | `wetter-forschung` | `render3d/weather3d.js` | `renderer3d.js` `weather3dPass`; `ways3d.js`; `render/weatherfx.js` | `weather3d`, `naesse3d` |
| Tag und Nacht in 3D (Sonnenhöhe je Stimmung, Fenster und Laternen leuchten, Lichtflecken) | `wetter-forschung` | `render3d/lights3d.js` | `renderer3d.js` `lights3dPass`, `lightVec`; `kit3d.js` `setKitGlow` | `lights3d` |
| Brücken und Furtstangen in 3D (Pfeiler, Fahrbahn, zerstört, Wiederaufbau) | – | `render3d/bridge3d.js` | `renderer3d.js` `bridge3d`, `ford3d` | `bridge3d` |
| Freie Kamera in 3D (stufenlos drehen, Neigung 30° bis 60°, Klick per Sichtstrahl) | `steuerung-oberflaeche` | `render/camera.js` `turnBy`, `setTilt`, `rayToGround` | `render3d/camera3d.js`, `ui/input.js`, `ui/controller.js` | `freecam` |
| Sonne fest in der Welt (Schatten drehen mit der Karte) | `steuerung-oberflaeche` | `render/ground.js` `LIGHT_AZ`, `relief.js` `lightVec` | `camera.js` `sunShift`, `sunSkew` | `freecam` |
| Echte Höhen in 3D (Körper nicht gestreckt) | `steuerung-oberflaeche` | `render/camera.js` `HEIGHT_SCALE`, `heightK` | `render3d/camera3d.js` | `freecam`, `camera` |
| Perspektive in 3D (Bildwinkel, Bodenmarken projiziert) | `steuerung-oberflaeche` | `render/camera.js` `project` | `camera3d.js`, `renderer3d.js` `decalView` | `perspektive` |
| Straßen, Wege, Gleise, Felder, Pflaster in 3D (Kacheltexturen auf dem Höhennetz, Schienen als Körper) | – | `render3d/ways3d.js` | `renderer3d.js` `terrain3d`, `render/ways.js` | `ways3d` |
| 3D, Kartenstadt (Häuser in elf Typen, im Editor wählbar, Hallen, Mauern, Turm, Masten, Leitung) | `zone-gelaende` | `render3d/maptown3d.js` | `town3d.js`, `render/maptown.js` | `maptown3d` |
| Einheiten und Wracks in 3D (Instancing, Lackfoto, Form-Codes ▲◆■●, Schmutz, Wracks) | `einheiten` | `render3d/units3d.js`, `render/units/emblem.js` | `solids3d.js`, `wrecks3d.js` | `mat`, `wrecks3d` |
| Objektlicht: Himmelslicht, Sonne warm/kühl, Umrisslinien (Detailstufe) | `steuerung-oberflaeche` | `render3d/shade3d.js`, `outline3d.js` | `renderer3d.js` Durchlauf „Objekte“ | `outline3d` |
| Kampfeffekte 3D: Rauch, Nachrauch, Staubring, Erdklumpen, Rauchsäule, Staubfahne (Detailstufe) | `steuerung-oberflaeche` | `render3d/fx3d.js` `aftermath3d`, `vehicleDust3d`, `SMOKE` | `renderer3d.js` `fx3dPass`, `tracks3d.js` | `fx3d` |
| Fahrspuren, Brandringe und Asche | `steuerung-oberflaeche` | `render3d/tracks3d.js` | `ground3d.js`, `grass3d.js` | `tracks3d` |
| Landschaft 3D: Wiese, Schnee, Wegsaum, Gras, Baumfuß, Bäume (Detail) | `zone-gelaende` | `render3d/grass3d.js`, `ground3d.js`, `ways3d.js` | `renderer3d.js` `setDetail`, `nature3d.js` | `grass3d` |
| Leuchtende Quellen: Feuer, Blitz, Leuchtspur, Fenster, Lampen über 1 (HDR, `post3d.emit`) | `steuerung-oberflaeche` | `render3d/fx3d.js` `EMIT`, `lights3d.js` `windowGlow` | `renderer3d.js` `fx3dPass`, `lights3dPass` | `fx3d`, `lights3d` |
| Glanz: Sonnenglanz, Himmelsspiegelung, Klassen (`gloss3d`, aGloss); Fahrzeuge, Gebäude | `steuerung-oberflaeche` | `render3d/shade3d.js`, `solids3d.js`, `kit3d.js` | `renderer3d.js` `setGlossFrame` | `glanz3d`, `glanzgebaeude3d` |
| HDR-Bildkette: Fließkomma-Bild, Tonkurve, Bloom (Hoch), FXAA (Mittel, Hoch) | `steuerung-oberflaeche` | `render3d/post3d.js`, `bloom3d.js`, `aa3d.js` | `renderer3d.js` `render` | `hdr3d`, `bloom3d`, `aa3d` |
| Tilt-Shift: Randunschärfe (Hoch), Pausenmenü „Tiefenschärfe“, `?dof=0` | `steuerung-oberflaeche` | `render3d/dof3d.js` | `post3d.js` `end` | `dof3d` |
| Kamerawackeln & Feuerschein im Rauch (Pausenmenü „Bildschirmwackeln“, `?shake=0`) | `steuerung-oberflaeche` | `render3d/camera3d.js` `shakeOffset`, `render3d/fx3d.js` | `ui/menu/prefs.js` | `fx3d`, `grafik` |
| Höhennebel (Hoch, Mittel), Lichtschächte (Hoch), `?fog=0` | `steuerung-oberflaeche` | `render3d/fog3dpost.js` `Shafts3D` | `post3d.js` `end` | `fog3dpost` |
| Wasser 3D: Fresnel, HDR-Glitzern, Wellen, Tiefe, Schaum, Fontäne, Furt-Kielwelle | `zone-gelaende` | `render3d/ground3d.js` `FS_WATER`, `render3d/fx3d.js` | `renderer3d.js` `terrain3d`, `fx3dPass` | `water3d` |
| Gefechtslicht: 3D-Punktlichter von Feuer & Explosionen (Mittel 4, Hoch 8) | `wetter-forschung` | `shade3d.js` `shadePoints`, `lights3d.js`, `kit3d.js` | `renderer3d.js` `lights3dPass` | `lights3d` |
| Megawerk (4 × 4-Großwerk, ×8, 5 3D-Modelle) | `stadt-wirtschaft` | `game/city/mega.js`, `render3d/megaworks3d.js` | `economy.js`, `town3d.js` | `megawerk` |
