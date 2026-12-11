# Symbol-Index ui-menu

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/ui/menu/`. Pfade relativ zu `js/ui/menu/`.

## account-flow.js (5.9 KB)
- accMsg(err) – Meldung zu einem Fehler: err.status gesetzt → Satz aus api/auth.php, sonst Netz…
- makeToggles(acc, draw) – Statistik und Detailbereich ein-/ausklappen: { toggleDetail, toggleStats }
- makeRun(acc, draw) – Liefert run(job)
- makeSubmit(acc, draw, run, accountChanged, onSynced) – Formulare abschicken: liefert submit(kind, form)
- makeClick(acc, draw, run, { toggleDetail, toggleStats }, accountChanged) – Knöpfe im Konto-Bereich: liefert click(act)

## account-html.js (8.4 KB)
- accountHtml(st, { compact = false, hint = '', locked = null, stats = false, details = false }) – Konto-Bereich (KO3)

## account.js (5.4 KB)
- takeAccountLink() – Link-Parameter aus der Adresse (Rücksprung von den Mails): ?verified=1|0, ?rese…
- initFromLink(link) – Anfangszustand für wireAccount aus dem Rücksprung-Link (takeAccountLink): Hinwe…
- wireAccount(box, { compact = false, hint = '', locked = null, stats = fals… – Konto-Bereich in `box` (das Element mit [data-account]) für Start- und Pausenme…

## common.js (3.2 KB)
- DIFFS – Gemeinsame Bausteine der Overlay-Menüs (Start, Pause, Hilfe, Ende): Auswahllist…
- POINTS
- WEATHER_LABELS
- MOOD_LABELS
- setFullscreen(on)
- markFullscreen(root) – Schalter im offenen Menü an den Vollbild-Zustand anpassen (auch nach Zurück-Ges…
- volRow(kind, value) – Lautstärke-Regler 0–100 % mit Prozentzahl; kind 'sfx' (Geräusche) oder 'music'…
- esc(s)
- fmtTime(s)
- show(root, kind, html)
- hideOverlay(root)

## end.js (5.5 KB)
- showEnd(root, { winner, team, reason, stats }, onRestart, onMenu, onReplay) – Endbildschirm
- showReplayEnd(root, { winner, reason, time, mismatch = null }, onMenu) – Ende eines abgespielten Replays (Paket „Replays“): Ergebnis (Sieger und Grund o…

## help.js (0.7 KB)
- showHelp(root) – Hilfe mit allen Tasten

## nowebgl.js (1.7 KB)
- hasWebGL2() – Kann der Browser WebGL2 anlegen? (Eigene Prüfleinwand, wird sofort wieder freig…
- showNoWebGL2(root, why) – Meldung „3D-Grafik nicht verfügbar“ im Overlay root; why = kurzer technischer G…

## pause.js (14 KB)
- pauseHtml(saveAs, account, display, audio, extra) – Das HTML des Pausenmenüs; saveAs, account, display und audio wie bei showPause…
- showPause(root, onResume, onQuit, onSave, audio, saveAs, account, display, extra) – Pausenmenü: onResume() bei „Weiter“, onQuit() bei „Zum Startmenü“

## prefs.js (6.8 KB)
- MOOD_KEY – Startmenü: Lichtstimmung (nur Optik)
- WEATHER_KEY – Startmenü: Wetter aus, Zufall oder feste Jahreszeit
- RESEARCH_KEY – Startmenü: Forschung an/aus
- RIVER_KEY – Startmenü: Flüsse auf Zufallskarten an/aus
- CONQUEST_KEY – Startmenü: Modus Eroberung an/aus
- TICKETS_KEY – Startmenü: Start-Tickets der Eroberung
- OPP_KEY – Startmenü: Zahl der Computergegner (1 bis 3, nur Eroberung)
- OPP_DIFF_KEY – + Nummer des Gegners: seine Schwierigkeit
- BUILD_KEY – Startmenü: Baugebiet der Stadt an/aus
- LOWRES_KEY – Start- und Pausenmenü: Bildauflösung „Leistung“ (1× statt bis 2×, nur Darstellu…
- deviceClass() – Geräteklasse für die Standardwerte der Grafik: 'weak' (höchstens BALANCE.graphi…
- readLowRes() – Bildauflösung „Leistung“ an? URL ?lowres=1 bzw. ?lowres=0 hat Vorrang (zum Prüf…
- writeLowRes(on) – Bildauflösung merken (Startmenü und Pausenmenü)
- SHADOW_KEY – Pausenmenü: Schatten der Ansicht 3D ('off' | 'mid' | 'high', nur Darstellung)
- readShadows() – Schattenstufe der Ansicht 3D: URL ?shadows=off|mid|high hat Vorrang (zum Prüfen…
- writeShadows(level) – Schattenstufe merken (Pausenmenü)
- DETAIL_KEY – Pausenmenü: Detail der Ansicht 3D ('low' | 'mid' | 'high', nur Darstellung)
- readDetail() – Detailstufe der Ansicht 3D: ?detail=low|mid|high, sonst gemerkt, sonst je Gerät…
- writeDetail(level) – Detailstufe merken (Pausenmenü)
- DOF_KEY – Pausenmenü: Tiefenschärfe (Tilt-Shift) an/aus (nur Darstellung, wirkt nur auf D…
- readDof() – Tiefenschärfe (Tilt-Shift): ?dof=0|1 hat Vorrang (zum Prüfen), sonst gemerkt, s…
- writeDof(on) – Tiefenschärfe merken (Pausenmenü)
- SHAKE_KEY – Pausenmenü: Bildschirmwackeln bei großen Einschlägen an/aus (nur Darstellung)
- readShake() – Bildschirmwackeln: ?shake=0|1 hat Vorrang (zum Prüfen), sonst gemerkt, sonst au…
- writeShake(on) – Bildschirmwackeln merken (Pausenmenü)
- FPS_KEY – Pausenmenü: Bildrate ('30' | '60' | 'off', nur Darstellung)
- readFrameCap() – Bildrate: ?fps=30|60|off, sonst gemerkt, sonst je Geräteklasse (BALANCE.frameCa…
- writeFrameCap(level) – Bildrate merken (Pausenmenü)
- readMapSel()
- readFlag(key, dflt) – Ein/Aus-Einstellung des Startmenüs (gemerkt)
- writeFlag(key, on)
- readChoice(key, allowed, dflt) – Gemerkte Auswahl des Startmenüs (eine von `allowed`, sonst dflt)
- writeChoice(key, v)
- writeMapSel(v)

## start-account.js (1.7 KB)
- wireStartAccount(root, wallet, saves) – Konto im Startmenü: `wallet` und `saves` sind createWallet/createSaves aus star…

## start-html.js (15 KB)
- startHtml() – Das ganze Startmenü (Abschnitt „menu start“)

## start-maps.js (6.1 KB)
- renderMapBox(root, s) – Bereich unter „Karte“ neu zeichnen (Zufall: Hinweis, gespeichert: Auswahl, Bear…
- mapChange(root, s, mark) – change-Handler des Startmenüs: Kartenauswahl und Import einer Karten-Datei, dan…
- mapClick(root, s, b) – Knöpfe der Kartenwahl (Zufall, Gespeichert, Neue Karte, Editor, Bearbeiten, Lös…

## start-saves.js (6.8 KB)
- createWallet(root) – Kasse (KA1): nur am Konto
- createSaves(root, resume) – Schnellknopf „Fortsetzen“ (neuester nicht beendeter Stand) und die Liste der Sp…

## start-state.js (6.6 KB)
- readStartState() – Gemerkte Wahlen des Startmenüs als Zustandsobjekt (Standards: BALANCE.menuDefau…
- markStart(root, s) – Knöpfe und Felder des Startmenüs an den Zustand `s` anpassen
- applySetting(s, b) – Eine Schalter-Wahl nach einem Klick übernehmen und merken

## start.js (4.2 KB)
- showStartMenu(root, onStart, { resume = null, replay = null }) – Startmenü: onStart({conquest, difficulty, difficulties (je Computergegner), win…
