# Symbol-Index ui-hud

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/ui/hud/`. Pfade relativ zu `js/ui/hud/`.

## cityinfo.js (17 KB)
- cityInfoMethods
  - cityInfo(b) – Stadtgebäude (seit v4.94 antippbar): Stufe, Zustand, Wohn- oder Arbeitsplätze,…
  - trainInfo(g, c, b, k, lv) – Ausbildungsgebäude der Stadt: Typen, Fortschritt, Heliport- und Stellplatz-Zeil…
  - heliportInfo(g, c, b) – Heliport als Landeplatz: Hubschrauber, Luftraum, Kerosin und Munition in der Nä…
  - standInfo(g, c, b, lv) – Stellplatz: Schutz, Flugzeug, Weg zur Bahn, Kerosin und Munition in der Nähe
  - airInfo(g, c, b, k, lv) – Tower (Bahnen im Umkreis), Kerosintank und Munitionslager; für andere Arten leer
  - careInfo(c, lv, care) – Heilen und Reparieren: Zeile und Stahlwarnung
  - cityWarnings(c, i, k, s) – Warnungen am Ende: kein Anschluss, Strommangel, geflohene Bewohner
  - importText(c, i, k, lv, s) – Einfuhr eines Werks (Paket „Import“, nur lesen): je Rohware, was je s ankommt u…
  - stationText(g, c, i, lv) – Güterbahnhof (Paket „Import“, nur lesen): Durchsatz je s, also die Rohwaren all…
  - transportText(g, c, i, k, s) – Straßentransport eines Stadtgebäudes (AP5, nur lesen): Lieferziel und Weg, Stau…

## commands.js (4.4 KB)
- commandMethods
  - initCmdTip() – Tooltip der Befehlsknöpfe als eigenes Element mit position: fixed
  - showCmdTip() – Zeigt den Tooltip über dem Knopf unter der Maus, im Fenster gehalten
  - hideCmdTip()
  - cmdHints() – Telefon quer: Schatten am linken/rechten Rand, wenn links bzw. rechts noch Knöp…
  - updateCommands() – Befehlskarte

## common.js (3.5 KB)
- WX_ICON – Wettersymbole (16 × 16, Strichfarbe = currentColor)
- WX_COLOR
- RES_KEYS – Kopfleiste: nur Geld (Paket „Kopfleiste“; die Front-Lager stehen in der Wirtsch…
- MSG_LIFE – ms
- MSG_MAX
- DOM_EVERY – ms
- NEG_COLOR – Verbrauch (negative Netto-Rate)
- COLOR – Balken der Lager- und LKW-Sorten in der Farbe ihrer Ware (Register js/data/good…
- presetName(p) – Anzeige der Ladungsart: 'Gemischt', eine Sorte oder zwei Sorten mit ' + ' (z. B…
- STORE_CAP
- esc(s)
- pct(f)
- hpColor(f)
- fmtDe(v)
- bar(f, cls, color)
- fmtRate(v)
- fmtTime(s)
- gauge(label, val, max, color) – Zeile „Name · Balken · Zahl / Obergrenze“ (Einheiten: Munition, Treibstoff, Lad…
- storeRow(label, val, cap, color) – Lagerzeile einer FOB: Sorte, Balken, Zahl / Obergrenze

## core.js (13 KB)
- class Hud
  - constructor(root, game, team, controller, app)
  - template()
  - setFolded(on)
  - insets() – Von der HUD verdeckte Höhe oben und unten (CSS-Pixel), damit die Kamera Ziele i…
  - click(e)
  - update(force) – Aktualisiert alle Teile, höchstens alle 200 ms (außer force)
  - updateIdleTrucks() – Zahl der untätigen LKW am Knopf „LKW“; ohne untätige LKW blass
  - refresh()
  - destroy()

## info.js (15 KB)
- infoMethods
  - updateSelection()
  - updateSpawnPick(sel) – Eroberung: Auswahlliste „Neue Einheiten erscheinen“ für gewählte eigene Ausbild…
  - unitInfo(u) – Einzelne Einheit: HP, Vorrat (Munition/Treibstoff), LKW-Ladung, Auftrag
  - houseInfo(u) – Besatzer eines Stadthauses: Haus, Plätze, Zustand
  - worksInfo(h) – Ausbauten eines Stadthauses (Sandsäcke, MG-Nest, Stacheldraht) und der laufende…
  - heightInfo(u) – Standhöhe; zeigt der Zeiger auf einen sichtbaren Gegner, auch den Höhenvorteil…
  - buildingInfo(b) – Gebäude: FOB (Lager, Baustelle), Baustelle (Fortschritt, Status), Stadtgebäude,…
  - queueInfo(b) – Warteschlange: die ersten trainSlots Aufträge laufen gleichzeitig (Stadt: je St…
  - reinforceInfo(b) – Hauptstadt: Soldaten-Nachschub (Restzeit bis zum nächsten Schützen oder Ruhezus…
  - researchInfo(team) – Hauptstadt mit Forschung: Stufe, erforschte Verbesserungen, laufende Forschung…
  - drillInfo(b) – Bohrer: Phase und Restzeit
  - siteStatus(b) – Status einer Baustelle: Baufahrzeug/Bauer, sonst Fortschritt
  - multiInfo(sel) – Mehrfachauswahl: Anzahl je Typ, Einheiten ohne Munition/Treibstoff

## messages.js (1.0 KB)
- messageMethods
  - pushMessage(text, pos) – Meldung anzeigen (höchstens 5, je 6 s)
  - renderMsgs()
  - expire(now)

## squadbar.js (14 KB)
- STATUS_GLYPH – Zeichen je Status (immer mit Farbe zusammen, Rot-Grün-Schwäche; Farben in css/s…
- squadBarMethods
  - initSquadBar()
  - destroySquadBar()
  - squadNeedsCare(sq, units) – Hinweispunkt (UX §3): geschwächt ohne Auffüllen, ein Mitglied ohne Munition ode…
  - chipHtml(slot, cur) – Ein Chip der Leiste
  - updateSquadBar()
  - slotClick(n, shift) – Klick auf einen Chip: wählen (Shift: dazu), zweimal = Kamera hin
  - openSquadMenu(n, chip) – Menü eines Platzes (Rechtsklick bzw. Halten); beim Ansehen eines Replays keines
  - closeSquadMenu()
  - showRename(n) – Feld zum Umbenennen im Menü
  - commitRename(inp)
  - squadAction(act, n) – Knöpfe aus Menü und Verbandskarte (data-act="sq", data-sq, data-slot)
  - openSquadWindow(n) – Telefon: ganze Verbandskarte als Fenster (UX §4)
  - closeSquadWindow()
  - squadCard(n) – Verbandskarte (Verband) bzw. Gruppenkarte für Platz n; ersetzt das Infofeld, so…

## top.js (8.2 KB)
- topMethods
  - updateTop()
  - updateResources(g, t) – Ressourcenfelder (Wert, Rate, Tooltip), Markt- und Forschungsknopf
  - updatePoints(g, cq) – Punktebalken je Team; Eroberung: verbliebene Tickets und gehaltene Flaggen
  - updateFlags(cq) – Die Flaggenknöpfe bleiben bei Besitzwechseln im DOM und behalten ihren Fokus
  - updateZone(g, t, cq) – Konfliktzone: Besitzer, Zahlen je Team, Zonengeld und der Füllbalken
  - updateHot(g) – Hot Zone: Besitzer und Zahlen je Team
  - updateClock(g) – Uhr und Beschriftung der Knöpfe (Tempo, Pause, Ton)
  - weatherText() – Wetter in Worten: „Winter, Schnee: Sicht −20 %, Fahrzeuge −20 %“
  - updateWeather() – Wetteranzeige oben (Symbol und Name; nur neu, wenn sich etwas ändert)
