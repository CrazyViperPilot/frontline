# Frontline PRD – Ton, Musik und Spielstand

> Teil des PRD, Abschnitte §14, §16. Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 14. Ton

Alle Geräusche werden im Browser mit WebAudio **selbst erzeugt** (Rauschen und Schwingungen, `js/audio/sound.js`): keine Audiodateien, keine fremden Lizenzen, sofort offline da.
Der Ton liest `game.effects`, Meldungen, Wetter, Einheiten, Kameraposition und die für das Bild gewählte Lichtstimmung. Eigene Zufallsfolgen für den Ton lassen die Simulation unverändert.
Die Simulation hängt Effekten den Hinweis `snd` an (Waffen-ID, Rüstungsklasse eines Gefallenen oder `building`).
Ein Schuss, Mündungsblitz oder Einschlag kann zusätzlich `shotSound` (bzw. `impactSound` an der Granate) für den Klang seiner konkreten Waffe tragen.

- **Schalter:** Lautsprecher-Knopf oben (🔊/🔇), Taste **F2** und im Startmenü „Ton“ An/Aus; gemerkt unter `frontline-ton`, Standard An.
  Aus = der AudioContext schläft, kein Rechenaufwand (auch die Musik schweigt).
  Der Browser erlaubt Ton erst nach der ersten Berührung oder Taste, das ist das Startmenü.
- **Lautstärke:** zwei Regler 0–100 % im Startmenü und im Pausenmenü (wirkt dort sofort):
  **Geräusche** (Standard 80 %, gemerkt unter `frontline-ton-laut`) und **Musik** (Standard 50 %, `frontline-musik-laut`).
  Die Werte speichert `js/audio/sound.js` (`loadLevel`, `saveLevel`, `LEVEL_KEYS`).
- Das Gewehr der Infanterie knallt kurz und scharf. Die Bord-MGs von Kampf- und Schützenpanzer haben je einen eigenen metallischen Schlag.
- **Schwere Rohrwaffen** rechnet `js/audio/gunshots.js` beim Aufbau des Tons einmal vor, je Waffe vier Varianten, abgespielt mit leicht schwankender Tonhöhe.
  Das ist weiterhin selbst erzeugt, ohne Audiodateien.
  Die Hauptkanone des Kampfpanzers knallt hart: Überschallknall, Mündungsblast und ein Druckschlag, dessen Obertöne auch auf
  Laptop- und Handylautsprechern ankommen. Danach klingen Rohr und Wanne kurz metallisch nach, der Verschluss klackt, und der Schuss rollt dumpf über das Gelände.
  Die Hauptwaffe des Schützenpanzers (im Spiel „Granatwerfer“) klingt wie eine 30-mm-Maschinenkanone: ein Feuerstoß aus zwei oder drei
  harten, trockenen Schüssen mit Klacken der Zuführung. Nahe der Kamera ziehen beide Schüsse die übrigen Weltgeräusche und Motoren
  kurz leiser (Kampfpanzer stärker), damit sie durchschlagen.
  Eine weiche Kennlinie am Ausgang rundet Spitzen über 0,8 ab, statt hart zu übersteuern.
  Die Panzerhaubitze (155 mm) feuert mit wuchtigem Mündungsriss, tiefem Druckschlag, Rohrklang und langem Artillerie-Nachhall.
  Das Raketenwerferfahrzeug (MLRS 227 mm) startet jede Rakete der Salve mit Zündstoß im Werferrohr, reißendem Feststoff-Fauchen und tiefem Schubgrollen.
  MP, Scharfschützengewehr, RPG, Raketen, Flak, SAM, Basis-MG und Mörser haben ebenfalls eigene Klänge.
  Leichte Tonhöhenschwankungen sorgen für Abwechslung bei wiederholten Schüssen.
- **Einschläge und Gefallene:** kleine, mittlere und große Explosion (Treffer einer Panzerabwehrwaffe, Fahrzeug, Einschlag/Gebäude);
  155-mm-Granaten der Panzerhaubitze kündigen sich im Endanflug mit anschwellendem Pfeifen an und schlagen mit hartem Aufschlagknall, seismischer Druckwelle, Splitterauswurf und langem Grollen ein;
  227-mm-Raketen des Raketenwerfers zischen kurz heran und detonieren mit scharfem Einschlagriss, straffer Sprengkopf-Druckwelle und Splitterprasseln passend zur 12er-Salve;
  Soldaten leise, abgeschossene Hubschrauber mit Absturzpfeifen, abgefangene Granate als Zing.
- **Umgebung** folgt den vier Lichtstimmungen aus der Art Direction (§6). Morgens singen Vögel deutlicher als tagsüber.
  Abends mischen sich letzte Vogelrufe und Grillen, nachts hört man Grillen. Ohne Lichtstimmung gilt Tag.
  Wind weht auch bei klarem Himmel. Regen, gelegentlicher Donner und das leise Rascheln von Schnee folgen dem Wetter und seinen Übergängen.
  Bei Schnee verstummen die Tiere, bei Regen werden sie leiser. In der Nähe eigener Stadtgebäude und neutraler Häuser
  (bis 500 Weltpixel um die Kamera) hört man gedämpften Verkehr. Nachts und beim Herauszoomen wird er leiser.
- Fahrzeugmotoren erzeugen Grundklang und eine zweite Schicht für Last und Bewegung (`js/audio/engines.js`).
  Diesel klingt im Stand leise und wird beim Anfahren kräftiger. Bei Kettenfahrzeugen schlagen linke und rechte Kette leicht versetzt.
  Beim Anrollen hört man einzelne Glieder, mit dem Tempo verdichtet sich der Takt. In Kurven scheppert das Laufwerk stärker.
  Jets pfeifen beim Rollen leise und fauchen beim Startlauf und im Flug. Hubschrauber haben im Schwebeflug einen hörbaren Rotortakt und
  blenden beim Abheben und Landen weich über. Geparkte Flugzeuge und gelandete Hubschrauber sind stumm.
  Die C-130 hat einen Turboprop-Klang, kleine Drohnen ein leises Surren.
  Pro Hauptgruppe werden die zwei lautesten Fahrzeuge als einzelne Stereoquellen gemischt, bei Turboprops und Drohnen je eines.
  Insgesamt sind höchstens acht Fahrzeuge gleichzeitig ausgewählt. Abstände über 1,85 halbe Bildmaße bleiben für Motoren stumm.
  Am Bildrand und beim Herauszoomen klingen sie leiser und dumpfer. Bei vielen lauten Fahrzeugen drosselt die Mischung die Motoren, damit Meldungen und Effekte hörbar bleiben.
- Das Fahrwerk rollt auf Asphalt, klackert auf Pflaster und knirscht auf Schotter. Auf trockenem Boden rumpelt es weicher und bei Regen
  oder in einer Furt kommt ein dumpfes Schmatzen dazu. Pflasterplätze, Gehwege, Kartenstraßen und gebaute Straßen folgen der Karte.
  Abgetragene Straßen klingen nach Boden. Eine zusätzliche Kontaktspur blendet beim Übergang weich über und verstummt im Stand.
  Pflaster lässt die Kettenglieder hell klacken, auf Schlamm ist ihr Schlag deutlich dumpfer.
- Im Flug ändert sich die Tonhöhe der Düsenjets mit ihrem Tempo in Richtung Kamerafokus (Doppler-Effekt).
  Über bebautem Boden hallt das Triebwerk kurz und dumpf zwischen den Fassaden. Die Dichte der Gebäude steuert den Anteil.
  In tiefen Überflügen ist das stärker hörbar. Rollende Jets und weites Land haben keinen Stadthall.
- **Meldungen:** Ausbildung fertig (zwei Töne), Bau fertig, Alarm bei „Basis wird angegriffen“, Münze bei Prämien, leiser Hinweiston für übrige Meldungen;
  Klick auf HUD-Knöpfe, Bestätigung von Marsch-, Angriffs- und Baubefehlen; Fanfare bei Sieg, Trauermarsch bei Niederlage.
- **Funk** ersetzt den Hinweiston bei „Konfliktzone umkämpft“, „… hält die Hot Zone“, „… nimmt Flagge … ein“ und „Flagge … verloren“.
  Klick, kurzes Rauschen und ein Piepton ohne Stimme teilen sich fünf Sekunden Mindestabstand in Audiozeit, auch bei erhöhtem Spieltempo.
  Weitere Meldungen in dieser Zeit bleiben lesbar. Basisalarm und Alarmstart behalten ihr eigenes Signal.
- **Musik (`js/audio/music.js`):** ein Stück in d-Moll, 96 BPM, Akkordfolge Dm – B♭ – F – C (je ein Takt, endlos).
  Zwei Schichten laufen immer, nur ihre Pegel ändern sich: **ruhig** (weiche, langsam eingeblendete Flächen und eine leise Glocke) und **Gefecht** (Marschtrommel, Pauke auf 1 und 3, Bass-Ostinato).
  Die Lage steigt auf Gefecht, wenn in den letzten 6 s mindestens sechs Kampfeffekte (Schuss, Mündung, Einschlag, Explosion,
  Tod) im Bild oder nahe eigenen Einheiten und Gebäuden lagen oder die Basis angegriffen wird (Meldung „Basis wird angegriffen“); sie steigt in 3 s und fällt in 10 s.
  Die Überblendung folgt einer S-Kurve mit sanftem Anfang und Ende. Der Gefechtsanteil beträgt Lage² · (3 − 2 · Lage),
  die ruhige Schicht bleibt mit 1 − 0,6 · Gefechtsanteil hörbar.
  Noten plant ein Vorausplaner (0,25 s voraus).
  Pause: Musik auf 30 %, nicht stumm.
  Spielende: Musik blendet in etwa 3 s aus.
  Musik-Regler 0 % oder Ton aus: keine Noten.
  Im Weihnachtsmodus (`game.weather.christmas`) spielt stattdessen ein gemeinfreies Weihnachtsmedley in C-Dur (Jingle Bells, O Tannenbaum, We Wish You a Merry Christmas,
  Leise rieselt der Schnee) mit warmen Dreiklang-Flächen und Glockenspiel (ruhig) sowie Schellenkranz, Pauke und Bass im Gefecht.
  Das Tempo und die Zeitkonstanten stehen in `music.js`.
- **Raumklang:** Stereo-Position, Lautstärke und Höhenklarheit nach Lage und Zoom; in der strategischen Übersicht und am Bildrand
  dämpft ein Tiefpassfilter Schüsse und Explosionen weich, während Meldungen und UI-Töne klar bleiben; außerhalb des Bilds leiser,
  weit weg stumm; Gegner im Nebel bleiben stumm (wie in der Grafik).
  Gleiche Geräusche werden gedrosselt, gleichzeitige Stimmen zusätzlich je Kategorie begrenzt (Explosionen, Dauerfeuer, schwere Waffen;
  schwere Einschläge behalten Vorrang) und beendete Knoten über `onended` sauber getrennt; ein Kompressor verhindert Übersteuern.
  Pause, Tabwechsel und Spielende halten die Dauergeräusche an.
- **Knotengrenze und Pegel** stehen in `js/audio/mix.js`. Maximal 256 selbst erzeugte WebAudio-Knoten sind gleichzeitig belegt.
  Gezählt werden auch stumme Dauerschleifen, Filter, Pegel, Stereoknoten, vorgeplante und ausklingende Töne bis zum Ende ihrer Quellen.
  Weltgeräusche und Motoren lassen 24 Plätze für Musik und Meldungen frei. Bei Platzmangel entfallen weitere Klangschichten.
  In der Debug-Konsole zeigt `frontlineSound.budget` die aktuelle Zahl (`live`) und den Höchststand (`peak`).

## 16. Spielstand speichern

Ein Simulationsfehler hält die Partie sofort an. Der Dialog zeigt Version, Seed, Schritt, Spielzeit und Fehlerdetails und bietet einen
Diagnosebericht sowie eine separate JSON-Datei des inkonsistenten Zustands an. Reguläres Speichern, Autosave, Cloud-Save, Replay-Export,
Match-Wertung und Statistik sind für diesen Lauf gesperrt. Spieler können einen gültigen Stand laden oder neu starten. Im Debug-Modus
können sie nach Bestätigung auch weiterlaufen lassen, wobei die Sperren bestehen bleiben. Zeichenfehler halten die Partie weiter am
Laufen und erscheinen als Zähler in der F3-Messanzeige.
- **Beliebig viele Stände** (seit SP2): jede Partie ist ein Stand mit **id** (UUID, vom Client erzeugt), **Name**,
  **Spielversion** (`js/version.js`), **erstellt am** (`createdAt`) und **zuletzt gespeichert** (`updatedAt`, ms seit 1970).
  Der Name ist beim ersten Speichern „Partie TT.MM.JJJJ HH:MM“ (Ortszeit, `defaultName` in `js/ui/saves.js`).
  Die laufende Partie schreibt immer in ihren Stand; wer sie fortsetzt, schreibt in den geladenen Stand weiter.
  Spielen ohne Konto geht; Stände liegen dann nur auf dem Gerät.
  Mit Konto (§17) liegen sie zusätzlich auf dem Webspace, gehören dem Konto und sind nur dort sichtbar.
- **Startmenü:** „Fortsetzen“ lädt den neuesten **nicht beendeten** Stand (Spielzeit, Punkte, Schwierigkeit, Spielversion, Zeitpunkt und Quelle stehen dabei).
  Darunter die Liste **Spielstände** (SP3): je Stand Name, Version, erstellt am, zuletzt gespeichert (Datum und Uhrzeit), Spielzeit, Punkte, Schwierigkeit;
  Hinweis „beendet“ bzw. „nur auf diesem Gerät“.
  Je Zeile **Laden** (nicht bei beendeten), **Umbenennen** (bis 60 Zeichen) und **Löschen** (mit Rückfrage).
  Bei vielen Ständen scrollt die Liste.
- **Pausenmenü:** „Speichern unter …“ fragt einen Namen (Vorschlag: Name des laufenden Stands + „ (Kopie)“), legt einen neuen Stand mit neuer id und neuem `createdAt` an;
  die Partie spielt darin weiter.
  Der Name des laufenden Stands steht im Pausenmenü.
- **Wann:** alle 90 s Echtzeit bei laufendem Spiel, beim Öffnen der Pause, bei „Speichern und zum Startmenü“ und wenn die App in den Hintergrund geht.
  Erst ab 20 s Spielzeit; nicht im Debug-Modus.
  Eine beendete Partie (Sieg/Niederlage) wird **nicht** gelöscht: sie bekommt einmal den Endstand mit `ended: true` (nicht fortsetzbar, bleibt in der Liste zum Ansehen und Löschen).
  Speicherungen laufen je Partie nacheinander.
- **Wohin:** immer zuerst auf das Gerät (IndexedDB, Datenbank `frontline-save` Version 2, Store `saves` nach id, läuft offline),
  dazu auf den Webspace (`api/save.php` in diesem Repo, Deploy über `.github/workflows/deploy.yml`, `phpexpert.de/frontline/api/save.php`),
  aber nur angemeldet: ohne Sitzung (401) bleibt es beim Gerät, ohne Fehlermeldung (KO2, §17).
  Der alte Einzelstand (Version 1) wird beim ersten Start einmal als „Alter Spielstand“ übernommen.
  Die **Liste** (`listSaves`) ist die Vereinigung beider Seiten; je id gewinnt der neuere `updatedAt`, die Quelle steht dabei.
  Ohne Netz bleibt es beim Gerät; `syncUp` (beim Öffnen des Startmenüs) schickt neuere lokale Stände nach.
  Eine Speicherung, die den Webspace nicht erreicht, bleibt lokal und wird nur gemeldet.
  So setzt Daniel auf Pixel und Tablet dieselbe Partie fort.
- **Löschen und Umbenennen:** gelöscht wird auf beiden Seiten.
  Ist der Webspace nicht erreichbar, merkt sich das Gerät die Löschung (localStorage `frontline-spielstand-loeschen`) und holt sie beim nächsten Abgleich nach;
  gelöschte Stände erscheinen nicht mehr in der Liste.
  Umbenennen ändert `updatedAt` nirgends (ein veralteter Stand darf keinen neueren überschreiben).
  Gelingt das Umbenennen auf dem Webspace nicht, merkt sich das Gerät den Namen (localStorage `frontline-spielstand-umbenannt`) und schickt ihn beim nächsten Abgleich nach.
- **Inhalt:** das ganze Spiel samt KI und Zufallszuständen (`js/core/snapshot.js`, `js/game/savegame.js`), gzip-gepackt (nach 15 min KI gegen KI mit allen Schaltern rund 0,25 MB), dazu Einstellungen,
  Kamera, Tempo.
  **Abgeleitetes wird nicht gespeichert, sondern beim Laden neu erzeugt**: das Gelände aus `map.relief` bzw. aus dem gespeicherten Grobraster (Zufallskarten rechnen mit ungerundeten Höhen),
  das Raster aus der Karte (`terrainGrid` in `js/game/mapdata.js`) plus dem gespeicherten Unterschied (Gebäude, Brücken, gerodete Zellen),
  die Sichtfelder der Entities aus dem gemerkten Ort ihrer Berechnung (`e.fogAt`); Zwischenspeicher liegen in `WeakMap`s außerhalb des Spielzustands.
  Gleichförmige Typed Arrays (Stadt-, Nebelfelder) stehen als Füllwert plus abweichende Stellen im Stand.
  Ein geladenes Spiel läuft bitgenau wie ohne Unterbrechung weiter (`test/save.test.js`).
  Beim Fortsetzen startet die Partie pausiert.
- **Server:** `api/save.php` speichert beliebig viele Stände in MySQL 8 (Tabelle `saves`, legt sich beim ersten Aufruf selbst an;
  Zugang in `api/config.php`, die der Deploy aus den Secrets `DB_*` schreibt, nicht im Repo).
  Seit KO2 nur mit Sitzung des Kontos (Cookie `fl_session`), jeder Stand hat `user_id`; fremde Stände sind nicht sichtbar, eine fremde id überschreibt nichts (403).
  Stände sind über ihre UUID (`id`) getrennt: Speichern legt an oder ersetzt (`createdAt` bleibt beim ersten Wert),
  Umbenennen und Löschen sind eigene Aktionen, die Liste kommt ohne Spieldaten, neueste zuerst.
  Prüft Größe (12 MB), gzip-Kopf, Name (1 bis 60 Zeichen) und Herkunft (nur phpexpert.de und localhost schreiben aus dem Browser).
  Ohne Anmeldung antwortet er mit 401. Ohne `api/config.php` antwortet er mit HTTP 500 und klarer Meldung.
- **Format-Version** `SAVE_FORMAT` (`js/game/savegame.js`): bei jeder Änderung, die gespeicherte Zustände unlesbar macht (neue Pflichtfelder im Spielzustand ohne Vorgabe, umbenannte Klassen), erhöhen;
  alte Stände werden dann nicht mehr angeboten.
  Heute ist es 6. Daniels Entscheidung „alte Spielstände müssen nicht laden“: statt Migrationen wird das Format erhöht.
  **Stände davor laden nicht mehr** (die Liste zeigt sie mit „andere Version, nicht ladbar“, Fortsetzen und Laden fehlen).
  Keine Migrationen bauen: bricht ein Stand, `SAVE_FORMAT` erhöhen.
  Neue Klassen mit Instanzen im Spielzustand in `CLASSES` (`savegame.js`) eintragen, sonst meldet `test/save.test.js` einen Fehler.
  Funktionen oder Getter im Zustand werden nicht gespeichert (Beispiel `ammo`: `Game.restoreAccessors`).

## 16a. Replays
- **Was:** Eine Partie lässt sich als Datei speichern und später ansehen, auch auf einem anderen Gerät oder zum Nachstellen eines Fehlers.
  Ein Replay ist kein Video: Es enthält den Start (Seed und alle Optionen von `new Game` samt `startMoney`, `debug`, `tickets`, `players`,
  die Schwierigkeiten der KIs, die Karte als Text, wenn sie nicht aus dem Seed entsteht) und alle Befehle der Spieler-Teams (heute Blau)
  mit ganzzahligem Spielschritt (`game.steps`), auch abgelehnte. KI-Befehle fehlen: Beim Abspielen rechnen Simulation und KIs alles neu
  (Regeln 2 und 4: deterministisch je Seed, jeder Eingriff über `game.issue`). Kein Replay im Belastungstest (`?stress`).
- **Aufnahme** (`js/game/replay.js`): läuft in jeder Partie mit und liegt im Spielzustand (`game.replay`), wird also mit dem Spielstand (§16)
  gespeichert. Alle `BALANCE.replay.sumEvery` Spielsekunden (60) eine Prüfsumme des Zustands (`stateSum`, dieselbe Auswahl wie
  `test/golden.test.js`, Hash `js/core/digest.js`), eine am Ende. Sie umfasst auch eingestiegene Passagiere (stehen nicht in `game.units`).
  Was neue Zustände dort brauchen, wann `REPLAY_FORMAT` steigt und wie Befehle aufgenommen werden: Vertrag
  `docs/superpowers/specs/frontline6-replay.md`. Befehle zwischen zwei Schritten gehen vor den KIs und `game.update` ein,
  wie im Spiel.
- **Fortsetzen:** Ein Stand mit Aufzeichnung aus derselben Version zeichnet weiter, der Start bleibt der ursprüngliche. Ein Stand ohne
  Aufzeichnung (älter) oder aus einer anderen Version beginnt eine neue Aufzeichnung, deren Start der geladene Spielstand selbst ist
  (Kopf `fromSave`, Datei um den Stand größer). `SAVE_FORMAT` bleibt: fehlende Felder bekommen beim Laden eine Vorgabe (`steps` aus der Spielzeit).
- **Speichern nur auf Wunsch:** „Replay speichern“ im Pausenmenü (Stand bis jetzt, die Aufzeichnung läuft weiter) und auf dem Endbildschirm.
  Datei: gzip-gepacktes JSON wie die Spielstände, `frontline-replay-JJJJ-MM-TT-HHMM-v<Version>.flreplay` (Beginn der Aufnahme),
  Kopf mit `REPLAY_FORMAT`, Version, Datum, Dauer, Ergebnis, Teams und Schwierigkeiten. Download über einen Link; in der installierten
  App über das Teilen-Menü, wenn das Gerät Dateien teilen kann. Keine Ablage auf dem Server, keine Liste im Startmenü.
  Größe gemessen: 30 min Eroberung mit 2 358 Befehlen 12 KB; mit Spielstand als Start (15 min) rund 300 KB.
- **Ansehen:** Startmenü „Replay ansehen …“ öffnet eine Datei. Nur genau dieselbe Spielversion (`js/version.js`) und dasselbe
  `REPLAY_FORMAT` spielen; sonst eine Meldung mit beiden Versionsnummern und dem Kopf (Datum, Dauer, Teams, Ergebnis). Kaputte oder
  fremde Dateien geben eine Meldung, kein Absturz.
  Beim Ansehen keine Eingriffe: der Controller gibt keine Befehle (`watchOnly`), `game.issue` der Oberfläche ist für die Spieler-Teams
  gesperrt, Stadt-, Markt-, Forschungs- und Wirtschaftsfenster und die Befehlskarte fehlen; Auswählen und Ansehen bleibt.
  Kein Speichern, keine Wertung, kein Match-Token, keine Kasse. Leiste unter der Kopfleiste: Pause/Weiter (auch P), Tempo
  (Stufen des Spieltempos, auch + / −), Spielzeit/Gesamtdauer, Blick (Nebel eines Teams der Partie oder „Alles sichtbar“), Beenden.
  Kein Zurückspringen. Weicht eine Prüfsumme ab, meldet das Spiel einmal „Replay weicht ab Spielzeit … ab“ und spielt weiter.
  Am Ende „Replay zu Ende“ mit Ergebnis und „Zurück zum Startmenü“.
- **Prüfen:** `test/replay.test.js` (klassisch, Eroberung mit allen Schaltern und 3 KIs, feste Karte, Fortsetzen mit und ohne Aufzeichnung,
  Abweichung, Ablehnung, keine Befehle beim Ansehen, verschachtelte Befehle wirken genau einmal, Prüfsumme sieht Passagiere).
