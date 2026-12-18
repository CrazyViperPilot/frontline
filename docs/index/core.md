# Symbol-Index core

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/`, `js/audio/`, `js/core/`, `js/editor/`. Pfade relativ zu `js/`.

## audio/engine-scene.js (3.7 KB)
- surfaceAt(game, x, y) – Hörbarer Untergrund am Kontaktpunkt
- jetAcoustics(game, camera, u) – Tonhöhenfaktor aus der Bewegung zum Kamerafokus und Reflexionsanteil über bebau…
- cityPresence(game, camera, team) – Verkehr bei eigenen Stadtgebäuden und neutralen Häusern

## audio/engines.js (16 KB)
- class Engines – Positionsgebundene Fahrzeugstimmen mit begrenzter Zahl je Bauart
  - constructor(ctx, out, budget)
  - update(units, locate, scene) – Die im Ausschnitt lautesten Einheiten auswählen und bestehende Stimmen möglichs…
  - silence(immediate) – Dauertöne beim Unterbrechen der Partie ausblenden

## audio/gunshots.js (9.8 KB)
- renderTankCannon(sr, seed) – Hauptkanone des Kampfpanzers (120 mm): harter Überschallknall, Mündungsblast, g…
- renderIfvCannon(sr, seed) – 30-mm-Maschinenkanone des Schützenpanzers: kurzer Feuerstoß aus zwei oder drei…
- GUNSHOTS – Klangname → Erzeuger und Zahl der Varianten
- gunshotData(sr) – Alle Varianten als Rohdaten für eine Abtastrate (zwischengespeichert)
- gunshotBuffers(ctx) – AudioBuffer je Variante für einen AudioContext

## audio/mix.js (3.0 KB)
- MIX – Gemeinsame Mischpultwerte für WebAudio (§14)
- class NodeBudget – Pro AudioContext ein Zähler
  - take(count, reserve)
  - free(nodes)
  - watch(sources, gain) – Ein Instrument kann mehrere Quellen an einem gemeinsamen Pegel haben

## audio/music.js (16 KB)
- BATTLE_TYPES – Kampfeffekte (game.effects), die als Gefecht zählen: Schuss, Mündung, Einschlag…
- class Music
  - constructor(ctx, noise, level, budget) – `ctx`: AudioContext; `noise`: Rausch-Puffer (von Sound erzeugt)
  - build() – Ausgänge: Musik-Bus direkt zum Ausgang (nicht durch den Kompressor der Geräusch…
  - reset() – Neues Spiel: Lage und Ring zurücksetzen (die Spielzeit beginnt bei 0)
  - setLevel(v)
  - silence() – Sofort leise (Ton aus, Partie beendet, Menü): keine neuen Noten, Bus blendet aus
  - hit(clock) – Ein Kampfeffekt (Spielzeit `clock`) in Bildnähe oder bei eigenen Einheiten
  - alert(clock) – Alarm „Basis wird angegriffen“: gilt wie Gefecht für BATTLE_WINDOW s.
  - update(dt, game, paused) – Einmal je Bild: Lage nachführen, Pegel setzen und die Noten der nächsten LOOKAH…
  - setTo(param, key, v, now, tc) – Pegel nur setzen, wenn er sich merklich ändert (keine Flut von Automationsereig…
  - planStep(s, t) – Alle Stimmen eines Achtels (Index `s`) zur Zeit `t`
  - pad(chord, t) – Fläche für einen Takt: zwei verstimmte Sägezahn-Oszillatoren durch den Tiefpass…
  - bell(chord, t, half) – Glocke (Sinus) je Halbtakt, ein Ton aus dem Akkord
  - kick(t) – Pauke: tiefer Sinus mit fallender Tonhöhe
  - snare(t) – Marschtrommel: kurzes Rauschen durch das Bandfilter
  - bass(chord, t) – Bass-Ostinato: Grundton in jedem Achtel, Rechteck durch den Tiefpass
  - xmasPad(chord, t) – Weihnachtsfläche: warmer Dreiklang (Dreieck-Oszillatoren) durch den Tiefpass
  - chime(freq, t) – Glockenspiel/Celesta (Weihnachtsmelodie): Sinus-Grundton mit hellem Oktav-Obert…
  - sleigh(t, accent) – Schellenkranz (Weihnachtsgefecht): kurzes helles Rauschen durch das hohe Bandfi…

## audio/sound.js (38 KB)
- SOUND_KEY
- loadLevel(kind) – Lautstärke-Regler 0–1 aus dem Speicher (Standard: Geräusche 80 %, Musik 50 %)
- saveLevel(kind, v) – Regler 0–1 speichern (als Prozent)
- class Sound
  - constructor({ ctx = null }) – `ctx`: nur für Tests (fertiger AudioContext, z. B. OfflineAudioContext)
  - unlock() – Muss aus einer Nutzergeste kommen (Tippen, Taste): erzeugt den AudioContext und…
  - attach(game, camera, team, mood) – Spiel anbinden (Kamera für Stereo-Position und Entfernung)
  - detach()
  - setOn(on, save)
  - setLevel(kind, v) – Lautstärke-Regler 0–1: 'sfx' Geräusche, 'music' Musik
  - getLevel(kind)
  - applyLevels() – Regler auf die Ausgänge legen (Geräusche: Hauptpegel = MIX.master × Regler; Mus…
  - toggle()
  - build()
  - buildAmbience() – Wettergeräusche für Regen und Wind, deren Pegel weich überblenden
  - setLevels(rain, wind, snow, city) – Pegel der Wettergeräusche weich überblenden
  - stopAmbience(immediate) – Dauergeräusche ausblenden und beim nächsten laufenden Bild neu berechnen
  - rv()
  - bus(vol, pan, clarity, world, punch) – Ausgang mit Lautstärke, Stereo-Position und optionaler Entfernungsdämpfung; `pu…
  - trackEnd(src, nodes, dest) – Beendete One-Shot-Knoten (und ihren Ausgangs-Bus nach der letzten Schicht) saub…
  - noise(t, dur, { type = 'lowpass', f0 = 1000, f1 = 0, q = 0.7, gain = 1, atk = 0.004, dest })
  - tone(t, dur, { type = 'sine', f0 = 440, f1 = 0, gain = 1, atk = 0.004, dest })
  - sample(t, name, dest, lo, hi) – Vorberechneten Schuss abspielen: zufällige Variante, Tonhöhe zwischen `lo` und…
  - punch(t, depth, { hold, release }) – Übrige Weltgeräusche und Motoren für einen Augenblick leiser ziehen (`depth` 0–…
  - play(name, vol, pan, delay, clarity, world) – Spielt ein Geräusch
  - where(x, y, team, up) – Pegel, Stereo-Position und Klarheit eines Weltpunkts
  - at(name, x, y, team, delay, boost) – Ort-Geräusch am Weltpunkt (x, y)
  - effect(e) – Neue Effekte des Spiels (Schüsse, Einschläge, Gefallene) in Geräusche übersetzen
  - message(ev) – Meldung für den Spieler (Text aus game.message)
  - order() – Bestätigung eines gegebenen Befehls (Marsch, Angriff …)
  - click()
  - end(won) – Spielende: Fanfare oder Trauermarsch
  - update(dt, paused) – Neue Effekte je Bild abholen und die Wetter- und Fahrzeuggeräusche in ihren eig…
  - nearBattle(e) – Kampfeffekt im Bild der Kamera oder nahe eigener Einheiten/Gebäude (nur für die…
  - ambience()

## core/digest.js (2.4 KB)
- digest(value) – Prüfsumme (12 Hex-Zeichen) über einen Wert (siehe Kopf)

## core/loop.js (4.8 KB)
- createLoop({ update, render, tickRate = 20, onFrame = null, onSimError = null, maxFps = 0 })

## core/rng.js (0.9 KB)
- makeRng(seed)

## core/snapshot.js (9.6 KB)
- encode(root, statics, classes, replace)
- decode(data, statics, classes) – Gegenstück zu encode: baut den Objektgraphen neu auf (Klassen ohne Konstruktora…
- pack(obj) – JSON → gzip-Bytes (CompressionStream; Chrome/Android und Node 22)
- unpack(bytes)
- toB64
- fromB64

## editor/editor.js (93 KB)
- (keine Exporte)

## editor/space.js (4.9 KB)
- footprint(k, o) – Grundfläche des Objekts o der Art k (wie pickAt in editor.js): Rechteck (Mitte,…
- overlaps(a, b) – Überdecken sich zwei Grundflächen (mehr als EPS)?
- blockerOf(map, k, o, skip) – Erstes Objekt der Karte, das die Grundfläche von o (Art k) überdeckt: { k, o }…
- hasRoom(map, k, o, skip) – Ist der Platz für o (Art k) frei?
- stackTarget(map, kind, x, y) – Einzelstück am Weltpunkt (x, y), auf das sich ein weiteres derselben Art stapel…
- blockerName(b) – Name eines Hindernisses für die Meldung „Kein Platz: …“

## main.js (41 KB)
- (keine Exporte)

## version.js (0.0 KB)
- GAME_VERSION
