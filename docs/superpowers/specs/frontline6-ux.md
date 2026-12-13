# Frontline 6 – UI-Vertrag für Verbände, Automatik und Zoomstufen

Paket **UX** aus [frontline6immersion](../plans/frontline6immersion.md). Stand 2026-12-13. Keine Codeänderung.
Gilt als Vorgabe für **GRP** (Verbände), **AUTO** (Routineautomatik) und **ZOOM** (Zoomstufen). Eine Frontlinie gibt es nicht:
Daniel hat sie am 2026-12-13 verworfen ([frontline6-front.md](frontline6-front.md)).
Skizze zum Anschauen: [frontline6-ux-mockup.html](frontline6-ux-mockup.html) (nicht vom Spiel geladen).

Rahmen (Daniel, 2026-12-13): weniger Mikromanagement bei heutiger Armeegröße (kein höheres Einheitenlimit), Simulation im Hauptthread.
In der KI-Partie hat ein Team rund 40 bis 45 Einheiten (Baseline §3: 150 bis 180 für vier Teams). Zehn Steuerplätze reichen also.

## Entscheidungen Daniels (2026-12-13)

| Frage | Entscheidung |
|---|---|
| Verbände und Steuergruppen | **Gruppe → Verband:** Strg+Ziffer speichert wie heute eine Gruppe. Jede Gruppe steht als Chip in der Verbandsleiste. „Verband führen“ macht sie dauerhaft (Spielzustand). |
| Strategische Zoomstufe | **Lagekarte:** Eine flache Karte der ganzen Partie über der 3D-Ansicht. Kein tieferer 3D-Zoom. |
| Globale Automatik | **In der Verbandsleiste:** ein Zahnrad-Chip am Ende der Leiste. |
| Frontlinie | **Entfällt** (passt nicht zum Spiel). Weder FRONT noch ZOOM zeigen eine Frontlinie. |

Abweichung vom Fragetext: Die Lagekarte sollte zuerst auf **Tab** liegen. Tab bewegt aber den Tastaturfokus durch die Flaggenleiste
(Leertaste aktiviert den fokussierten Flaggenknopf, `input.js`). Vorschlag deshalb **M** (siehe „Tasten“). Daniel bestätigt das mit der Freigabe.

## 1. Bestand (geprüft am Code, main 05341e4)

| Bereich | Heute | Fundstelle | Folge für den Vertrag |
|---|---|---|---|
| Steuergruppen | Strg+0–9 speichert, 0–9 wählt, zweimal = Kamera hin. **Nur Oberfläche** (`controller.view.groups`): nicht im Spielstand, nach dem Laden weg, im Replay nicht vorhanden. **Per Touch nicht erreichbar** (kein Strg). | `ui/controller.js` `assignGroup`, `selectGroup`; `ui/input.js` | Die Verbandsleiste macht Gruppen erstmals per Touch nutzbar. Verbände (GRP) liegen im Spielzustand, einfache Gruppen bleiben Oberfläche. |
| Formationen | F wechselt Locker → Linie → Keil → Kolonne; gilt für folgende Marschbefehle der Auswahl, geschlossener Marsch. | `game/formation.js`, `BALANCE.formation` | Ein Verband merkt sich seine Formation (GRP). F bei gewähltem Verband ändert sie. |
| Befehlskarte | Rechts unten, Knöpfe mit Kosten und Tasten; Telefon quer: Spalten 50 × 48 px, **Wischleiste** in zwei Zeilen, Klick nur ohne Bewegung. | `ui/controller/cards.js`, `ui/hud/commands.js` | Neue Verbandsbefehle gehören nicht in die Befehlskarte (sie ist je Einheitentyp voll), sondern in die Verbandskarte. |
| Infofeld | Mitte unten; Telefon 60 px hoch, scrollbar; „▾“ klappt Infofeld und Befehle ein (`frontline-hud-fold`). | `ui/hud/info.js` | Die Verbandskarte ersetzt das Infofeld, solange genau ein Verband gewählt ist. |
| Rechte Knopfspalte | Stadt, Forschung, Wirtschaft, Bauer (J), LKW (V, mit Zahl), Auswahl (nur Touch), Luftschlag (F4). | `ui/hud/core.js` | Bleibt unverändert. Kein neuer Knopf (auf dem Telefon ist die Spalte voll). |
| Untätige LKW | V bzw. Knopf „LKW“ wählt reihum, Kamera hin, Zahl am Knopf. | `ui/input.js` `nextIdleTruck` | Vorbild für „Verband braucht Aufmerksamkeit“: Zahl am Zahnrad-Chip. |
| Minimap | Links unten, wie das Spielfeld gedreht (Raute 2 : 1), Linksklick = Kamera, Rechtsklick = Bewegen; Flaggengebiete, Viertelgrenzen (rot = gesperrt), Kisten, Nebel weich. Telefon 100 px. | `render/minimap.js` | Bekommt einen Knopf, der die Lagekarte öffnet. Sonst unverändert. |
| Zoom und Detailstufen | Zoom 0,35 bis 3. Detail (3D): Bäume, Büsche, Gebäude unter `treeLod`/`bushLod`/`buildLod` grob; Gras ab 1,1. Bei 0,35 sieht man auf 1600 × 900 etwa ein Drittel der Karte; Infanterie ist ein Fleck in Teamfarbe, Panzer bleiben Modelle. Flaggenmarker wachsen beim Herauszoomen. | `render/camera.js` (`ZOOM_MIN`), `render3d/renderer3d.js`, `BALANCE.detail3d` | Taktisch = heutiger Bereich. Strategisch = Lagekarte statt tieferem 3D-Zoom. |
| Pausenmenü | Speichern, Laden, Lautstärke, Grafik (Auflösung, Schatten, Detail, Tiefenschärfe, Wackeln, Bildrate), Messanzeige, Vollbild, Konto. | `ui/menu/pause.js` | Keine Automatik im Pausenmenü (Daniel: in der Leiste). |
| Touch-Gesten | Tippen wählt bzw. befiehlt (Boden = gehen, Gegner = angreifen); ein Finger ziehen schiebt; zwei Finger zoomen, schieben, drehen; Knopf „Auswahl“ für einen Rahmen. | `ui/input.js` | Neu: Antippen, zweimal Antippen und Halten auf Chips; zwei Finger zusammen unter Zoom 0,35 öffnen die Lagekarte. |
| Vorhandene Automatiken | Soldaten-Nachschub der Hauptstadt (nur klassisch), Alarmrotte (Q, `game/scramble.js`), Werkstatt (Rechtsklick auf Fabrikhalle), LKW pendeln (T), Ausbildungs- und Forschungswarteschlange, Nachfüllen im FOB-Radius bzw. am LKW. | PRD §3, §8, §15 | AUTO baut darauf auf; das UI zeigt sie im Zahnrad-Panel, statt neue Doppel anzulegen. |

## 2. Begriffe

- **Gruppe:** Steuergruppe wie heute, Ziffer 0–9, nur in der Oberfläche. Speichert nur die Auswahl.
- **Verband:** eine Gruppe, die „geführt“ wird. Liegt im Spielzustand (GRP): Platz (Ziffer), Name, Mitglieder, Sollstärke je Einheitentyp,
  Formation, Status, später Automatik-Schalter (AUTO). Änderungen nur über `game.issue`. Damit gilt er für Spielstand und Replay.
- **Platz:** die Ziffer 1–9 und 0. Ein Platz hält entweder eine Gruppe oder einen Verband. Die Ziffer wählt beides gleich.

## 3. Verbandsleiste

Eine senkrechte Leiste aus **Chips**, je belegtem Platz einer, links am Bildrand. Sie spiegelt die rechte Knopfspalte.

```
Desktop 1600 × 900                                          iPad quer 1180 × 820: gleich, Chips 52 px
┌──────────────────────────────────────────────────────────────────────────┐
│ Geld · Tickets · Flaggen · Zeit · Pause · Hilfe               (Kopfleiste) │
│                  [A][B][C] … [P]                         (Flaggenleiste)  │
│┌────┐                                                          [Stadt]    │
││1 ▲ │ ← Chip: Ziffer, Typzeichen, Stärkebalken, Status         [Forschung]│
││▮▮▮▯│                                                          [Wirtschaft]
│├────┤                                                          [Bauer]    │
││2 ◆ │                                                          [LKW 3]    │
││▮▮▯▯│                                                          [Luftschlag]
│├────┤                                                                     │
││4 ● │  (einfache Gruppe: Rahmen dünn, kein Status)                         │
│├────┤                                                                     │
││ ⚙ 1│ ← Zahnrad: globale Automatik, Zahl = Verbände mit Hinweis            │
│└────┘                                                                     │
│┌─Minimap──┐⤢  ┌──── Infofeld / Verbandskarte ────┐      ┌─Befehlskarte─┐  │
│└──────────┘   └──────────────────────────────────┘      └──────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘

Telefon quer 915 × 412 (Pixel 8a)             Chips 44 × 40 px, senkrecht wischbar
┌───────────────────────────────────────────────────────────┐
│ Kopfleiste 36 px                                           │
│ [A][B] … [P]                                               │
│[1▲]                                          [Stadt]       │
│[2◆]   ← höchstens 4 sichtbar, wischen         [Forschung]   │
│[4●]     wie die Wischleiste                   …             │
│[⚙1]                                                        │
│[Minimap]⤢▾ [Info 60 px] [Befehle, Wischleiste]             │
└───────────────────────────────────────────────────────────┘
```

**Lage:** Desktop und iPad: links, von unter der Flaggenleiste bis über die Minimap (auf 1600 × 900 rund 570 px, Platz für zehn Chips
und das Zahnrad). Telefon quer: links zwischen Flaggenleiste und Minimap (rund 170 px), senkrecht wischbar wie die Wischleiste.
Die Leiste verdeckt die Karte nur, wo Chips sind; dazwischen gehen Klicks auf die Karte durch. Mit „▾“ eingeklappter Leiste unten bleibt
die Verbandsleiste stehen: Sie ist die schnellste Auswahl auf Touch.

**Chip** (Desktop 56 × 48 px, iPad 52 × 52, Telefon 44 × 40; Touch-Ziel mindestens 40 px):
- Ziffer des Platzes.
- Typzeichen der Mehrheit (Panzer, Infanterie, Luft, gemischt). Das genaue Zeichen legt ART fest.
- Stärkebalken: lebende Mitglieder durch Sollstärke (Verband) bzw. durch die Größe beim Speichern (Gruppe).
- Status, nur bei Verbänden: **bereit**, **im Gefecht**, **geschwächt**, **füllt auf**. Immer Farbe **und** Zeichen (Rot-Grün-Schwäche,
  ART-Palette); „im Gefecht“ pulsiert langsam (aus bei `prefers-reduced-motion`).
- Gruppe ohne Verband: dünner Rahmen, kein Status. Verband: kräftiger Rahmen.
- Hinweispunkt oben rechts, wenn der Verband Aufmerksamkeit braucht (unter Sollstärke ohne Auffüllen, ohne Munition, Mitglieder
  „manuell“, siehe §5).
- Gewählter Platz: heller Rahmen wie die Auswahl auf der Karte.
- Leere Plätze erscheinen nicht. Reihenfolge: 1 bis 9, dann 0.

**Zahnrad-Chip** am Ende: erscheint, sobald der erste Verband geführt wird (§6). Zahl = Verbände mit Hinweispunkt.

**Plus-Chip (nur Touch):** erscheint, wenn mindestens zwei eigene Einheiten gewählt sind und ein Platz frei ist. Antippen speichert die
Auswahl als Gruppe auf dem nächsten freien Platz (Ersatz für Strg+Ziffer).

## 4. Verbandskarte

Ersetzt das Infofeld, solange die Auswahl genau einem Platz entspricht (gleiche Einheiten). Weicht die Auswahl ab, zeigt das Infofeld
wieder die Einheitenauswahl wie heute. Die Befehlskarte zeigt weiter die Befehle der Einheiten.

```
┌─ 2 · Panzerspitze ✎ ──────────── ◆ geschwächt ─┐
│ KPz 4/6   SPz 2/2   PAK 0/2      Formation: Keil │
│ Munition ▮▮▮▯ niedrigste 22 %   Treibstoff ▮▮▮▮  │
│ 2 Einheiten manuell [zurückholen]                │
│ Automatik: [Auffüllen ●] [Reparatur ○] [Nachschub ○] │
│ [Soll = jetzt]  [Gruppe statt Verband]  [Auflösen]   │
└──────────────────────────────────────────────────┘
Gruppe (nicht geführt):
┌─ Gruppe 4 · 7 Einheiten ───────────────────────┐
│ Schütze 5  PAK 2                                │
│ [Verband führen]                                │
└─────────────────────────────────────────────────┘
```

- **Kopf:** Ziffer, Name (Standard „Verband 2“, umbenennbar, höchstens 24 Zeichen), Status.
- **Zusammensetzung:** je Einheitentyp lebend/Soll; fehlende Typen ausgegraut.
- **Versorgung:** Mittel und niedrigster Wert von Munition und Treibstoff (wie die Balken über den Einheiten).
- **Manuell:** Mitglieder, die einen Einzelbefehl bekommen haben und die Verbandsautomatik übergehen (§5). „Zurückholen“ gibt sie dem Verband zurück.
- **Automatik:** die Schalter je Verband (AUTO), nur bei geführten Verbänden. Ohne AUTO fehlt die Zeile.
- **Knöpfe:** „Verband führen“ (Gruppe → Verband, Sollstärke = Zusammensetzung jetzt), „Soll = jetzt“, „Gruppe statt Verband“ (Verband
  zurück zur Gruppe, Mitglieder bleiben gewählt), „Auflösen“ (Platz frei). Auflösen fragt nicht nach; ein versehentliches Auflösen
  macht Strg+Ziffer rückgängig (Gruppe neu speichern, dann wieder führen).
- **Telefon:** das Infofeld ist 60 px hoch. Dort zeigt die Karte eine Zeile (Name, Stärke, Status, Automatik als drei Zeichen);
  Antippen der Zeile öffnet die ganze Karte als Fenster wie das Forschungsmenü (Esc bzw. ✕ schließt).

## 5. Bedienung: Maus, Tastatur, Touch

| Aktion | Maus | Tastatur | Touch |
|---|---|---|---|
| Auswahl als Gruppe speichern | – (Tastatur) | **Strg+Ziffer** (wie heute) | **Plus-Chip** |
| Platz wählen | Chip klicken | **Ziffer** (wie heute) | Chip antippen |
| Platz zur Auswahl hinzufügen | Shift + Chip klicken | **Shift+Ziffer** (neu, heute frei) | – (Antippen ersetzt) |
| Auswahl dem Platz hinzufügen | Kontextmenü „Auswahl hinzufügen“ | **Strg+Shift+Ziffer** (neu) | Chip halten → Menü |
| Kamera auf Platz | Doppelklick auf Chip | Ziffer zweimal (wie heute) | Chip zweimal antippen |
| Verband führen, umbenennen, Gruppe statt Verband, auflösen | Rechtsklick auf Chip → Menü; Knöpfe der Verbandskarte | – (selten, keine Taste) | Chip halten (0,5 s) → Menü |
| Mitglieder eines Verbands ersetzen | – | Strg+Ziffer auf belegtem Verbandsplatz (Meldung „Verband 2: Mitglieder ersetzt“; Soll bleibt) | Chip halten → „Mit Auswahl ersetzen“ |
| Formation des Verbands | – | **F** (wie heute; mit gewähltem Verband gilt sie für den Verband) | Knopf „Formation“ der Befehlskarte (wie heute) |
| Verband bewegen, angreifen | wie heute: Rechtsklick, A + Klick, Shift = Wegpunkt | wie heute | wie heute: Boden bzw. Gegner antippen |
| Globale Automatik | Zahnrad-Chip | – | Zahnrad-Chip |
| Lagekarte | Knopf ⤢ an der Minimap; Mausrad weiter heraus bei Zoom 0,35 | **M** | Knopf ⤢; zwei Finger zusammen bei Zoom 0,35 |

**Einzelbefehl in einem Verband:** Wer einzelne Mitglieder wählt und befiehlt, übersteuert für sie die Verbandsautomatik (AUTO) und die
Verbandsformation, bis „Zurückholen“ oder ein Befehl an den ganzen Verband kommt. Die Einheiten bleiben Mitglieder (zählen zur Stärke).
So bleibt jede manuelle Handlung möglich, ohne den Verband aufzulösen.

**Tastenprüfung** (`ui/input.js`, `ui/helptext.js`, Befehlskarte):
- Ziffern, Strg+Ziffer: unverändert.
- **Shift+Ziffer:** heute ohne Wirkung (die Ziffernprüfung sieht bei Shift „!“, „"“ …). Umsetzung über `e.code` (`Digit1`), damit sie auf
  deutscher und englischer Tastatur gleich wirkt.
- **Strg+Shift+Ziffer:** im Spiel frei. In Browsern nicht belegt, soweit bekannt; GRP prüft es in Chrome, Firefox, Safari (Smoke).
- **M:** heute nur im Debug-Modus (`?debug=1`, „+1000 Geld“), wird aber global vor der Befehlskarte abgefangen; keine Befehlskarte
  nutzt M. Die Debug-Hilfe zieht nach **Shift+M** um.
- **Tab** bleibt frei: Er bewegt den Tastaturfokus (Flaggenleiste, Fenster).
- Rechtsklick auf Chips öffnet das Menü und ist kein Bewegungsbefehl (Ereignis endet an der Leiste).
- Kein Buchstabe der Befehlskarte ändert seine Bedeutung.

## 6. Automatik (Vorgabe für AUTO)

Standard aus. Schalter sind Befehle über `game.issue` (Spielstand, Replay). Was genau eine Automatik tut, legt AUTO fest; das UI zeigt:

**Je Verband** (Zeile der Verbandskarte, nur bei geführten Verbänden): Auffüllen bis Sollstärke, Reparatur, Nachschub.
Ein Antippen schaltet um, der Zustand steht am Knopf (● an, ○ aus). Ist eine Automatik nicht möglich (z. B. keine Fabrikhalle), ist der
Knopf ausgegraut mit Grund im Tooltip bzw. beim Halten, wie in der Befehlskarte.

**Global** (Zahnrad-Chip, Fenster neben der Leiste, Esc schließt):

```
┌─ Automatik ──────────────────────────────┐
│ ⏸ Alle Automatiken anhalten        [ aus ] │  ← hält alles an, Einstellungen bleiben
│ Für alle geführten Verbände:               │
│   Auffüllen  [alle an] [alle aus]          │
│   Reparatur  [alle an] [alle aus]          │
│   Nachschub  [alle an] [alle aus]          │
│ Für die ganze Armee:                       │
│   Luftbereitschaft neuer Jets   [ an ]     │  ← heute: Q je Jet, neue Jets an
│   Forschung weiterführen        [ aus ]    │
│   Stadtprioritäten              [ aus ]    │
│ Braucht Aufmerksamkeit: 2 › 4              │  ← Antippen wählt den Verband
└────────────────────────────────────────────┘
```

- Wirksam ist eine Verbandsautomatik, wenn sie am Verband an ist **und** „Alle anhalten“ aus ist. Es gibt keinen zweiten globalen
  Schalter je Art; „alle an/aus“ setzt nur die Schalter der Verbände (Massenbefehl).
- Vorhandenes wird gezeigt, nicht verdoppelt: Luftbereitschaft schaltet den heutigen Standard der Alarmrotte (Q je Jet bleibt).
- Der Zahnrad-Chip erscheint erst mit dem ersten geführten Verband. Die armeeweiten Schalter erreicht man vorher nicht; AUTO kann
  sie zusätzlich in Stadt- bzw. Forschungsfenster legen, wenn Daniel das will (offene Frage 4).
- Meldung beim Umschalten wie heute („Automatik Auffüllen: Verband 2 an“), keine Bestätigungsfragen.

## 7. Zoomstufen (Vorgabe für ZOOM)

| Stufe | Bereich | Was man sieht | Auswahl |
|---|---|---|---|
| **Nah** | Zoom ≥ 1,1 (Grasgrenze `BALANCE.grass3d.minZoom`) | wie heute: Modelle, Gras, alle Effekte, Balken über gewählten und beschädigten Einheiten | wie heute |
| **Taktisch** | 0,35 ≤ Zoom < 1,1 | wie heute (Detailstufen nach `BALANCE.detail3d`). Neu ab Zoom < 0,6: über jedem eigenen Platz (Gruppe oder Verband) ein **Abzeichen** am Schwerpunkt der Mitglieder: Ziffer und Stärkebalken, bei Verbänden die Statusfarbe. Mitglieder weiter als 600 px vom Schwerpunkt bekommen kein Abzeichen (Nachzügler). Gegner: keine Abzeichen. | Abzeichen anklicken bzw. antippen wählt den Platz |
| **Strategisch** | Lagekarte | flache Karte der ganzen Partie, siehe unten | Symbole wählen, Befehle wie auf der Karte |

Die Grenzen 1,1 und 0,6 und der Nachzüglerabstand sind Vorschläge; ZOOM legt sie in `js/data/` ab (Regel 3) und misst sie im Bild nach.

**Lagekarte** (Daniel: statt tieferem 3D-Zoom):
- **Öffnen:** M; Knopf ⤢ neben der Minimap; Mausrad bei Zoom 0,35 noch eine Raste weiter heraus; zwei Finger zusammen bei Zoom 0,35
  (mit Schwelle, damit ein Zittern sie nicht öffnet). **Schließen:** M, Esc, ⤢, Mausrad bzw. zwei Finger auseinander: Die 3D-Ansicht kommt
  bei Zoom 0,35 über dem Punkt unter Maus bzw. Fingern zurück.
- **Bild:** ganze Karte, genordet oder wie die Minimap gedreht (ZOOM entscheidet nach Lesbarkeit; die Minimap ist gedreht).
  Grundriss aus dem Bild der Minimap (Gelände, Wasser, Straßen, Städte), Nebel wie auf der Minimap.
- **Standardinhalt:** Flaggengebiete in Besitzerfarbe mit Buchstaben (Eroberung) bzw. Zone und Hot Zone (klassisch), Viertelgrenzen
  (rot = gesperrt), eigene Hauptstadt und FOBs, **eigene Plätze als Symbole** (Chip-Form: Ziffer, Typzeichen, Stärke, Status), eigene
  Einheiten ohne Platz als **Bündel nach Lage** (Zahl), gegnerische Einheiten nur in Sicht, ebenfalls gebündelt, mit Zahl, ohne Typ.
- **Einblendbar** (Schalter in der Ecke der Lagekarte, gemerkt je Gerät): Versorgungsnetz (Straßen, Lager, FOB-Radien, LKW-Ströme aus
  `game/transport.js`, `game/logistics.js`, nur lesen), eigene Stadt (Gebiet, Werke).
- **Bedienung:** wie auf der 3D-Karte. Symbol anklicken bzw. antippen wählt; Rahmen ziehen wählt mehrere Symbole; Rechtsklick bzw.
  Tippen auf den Boden befiehlt der Auswahl (Bewegen, auf Gegnerbündel Angriff); A + Klick, Shift-Wegpunkte gelten. Ein Finger ziehen
  verschiebt die Lagekarte, wenn sie größer als der Bildschirm ist. Verbandsleiste, Infofeld/Verbandskarte und Befehlskarte bleiben sichtbar;
  die Minimap ist ausgeblendet (die Lagekarte ersetzt sie).
- **Kosten:** Die Simulation läuft weiter. Während die Lagekarte den Bildschirm deckt, darf die 3D-Ansicht seltener oder gar nicht zeichnen
  (ZOOM misst mit `npm run bench3d`; Ziel aus dem Plan: strategische Ansicht billiger als heute).
- **Telefon:** Lagekarte füllt das Spielfeld zwischen Kopf- und Fußleiste; Symbole mindestens 32 px, Bündel ab 3 Einheiten.

**Minimap:** bleibt wie sie ist. ZOOM darf eigene Plätze als Ziffern zeigen, wenn es lesbar bleibt (keine Pflicht).

## 8. Progressive Offenlegung

| Stand des Spielers | Sieht | Sieht nicht |
|---|---|---|
| Neuling, keine Gruppe | alles wie heute; Lagekarte über ⤢ und M. Hinweis im Infofeld, wenn sechs oder mehr Einheiten gewählt sind: „Strg+1 speichert die Auswahl als Gruppe“ (Touch: „＋ links speichert …“), höchstens dreimal je Partie | Verbandsleiste, Abzeichen, Zahnrad |
| Erste Gruppe gespeichert | Verbandsleiste mit Chips, Abzeichen bei weitem Zoom, in der Gruppenkarte den Knopf „Verband führen“ | Status, Automatik, Zahnrad |
| Erster Verband geführt | Status am Chip, Verbandskarte mit Sollstärke, Automatik-Zeile (mit AUTO), Zahnrad-Chip | – |

Hilfe (F1, `ui/helptext.js`) und Spielhinweise des Startmenüs (`ui/menu/start-html.js`) nennen Leiste, Verband führen, Lagekarte und
Automatik je in einer Zeile (GRP, AUTO, ZOOM pflegen ihre Zeile).

## 9. Vertrag mit Spielzustand, Spielstand und Replay

- **Gruppen** bleiben Oberfläche wie heute: nicht in Spielstand, Replay oder Prüfsumme. (GRP darf sie als Komfort im Spielstand ablegen,
  aber außerhalb von `stateValue`.)
- **Verbände** liegen im Spielzustand (GRP): Platz, Name, Mitglieder, Sollstärke, Formation, „manuell“-Markierung, Automatik-Schalter;
  jede Änderung ist ein Befehl über `game.issue` und landet damit im Replay. Vorgeschlagene Befehle (Namen legt GRP nach
  `docs/rezepte/neuer-befehl.md` fest): Verband führen (aus Ids und Platz), Mitglieder ersetzen/hinzufügen/entfernen, umbenennen,
  Sollstärke setzen, Formation setzen, zurückholen, zur Gruppe machen, auflösen; AUTO: Schalter je Verband, Massenschalter, Anhalten,
  armeeweite Schalter.
- **Status** (bereit, im Gefecht, geschwächt, füllt auf) rechnet die Simulation, damit Replay, KI und Anzeige dasselbe sehen. Schwellen in
  `js/data/` (GRP).
- Neue Zustände in `stateValue`/`stateSum` und Negativtests nach dem REPLAY-Vertrag (Plan, Qualitätsregeln).
- Lagekarte, Abzeichen, Chips und Zoomstufen sind reine Darstellung: nicht im Spielstand. Gemerkt je Gerät: Einblendungen der Lagekarte.
- **Replay ansehen:** Leiste und Lagekarte zeigen die Verbände des aufgezeichneten Spielers, nur lesend (keine Befehle).

## 10. Abgrenzung zu den Paketen

| Paket | Bekommt aus diesem Vertrag |
|---|---|
| GRP | §2 bis §5, §9: Datenmodell, Befehle, Leiste, Verbandskarte, Tasten, Plus-Chip, Kontextmenü |
| AUTO | §4 (Automatik-Zeile), §6, §9 |
| ZOOM | §7 (Abzeichen, Lagekarte, Grenzen in `js/data/`), §8 |
| AISTR | nichts von der Oberfläche; KI-Verbände sind nicht Teil dieses Vertrags. Eine Frontlinie gibt es nicht |

## Offene Fragen

1. **M für die Lagekarte** statt Tab (Grund: Tastaturfokus der Flaggenleiste). Debug „+1000 Geld“ zieht nach Shift+M. Einverstanden?
2. **Lagekarte gedreht oder genordet?** Gedreht passt zur Minimap und zur 3D-Ansicht; genordet ist für Symbole und Bündel ruhiger.
   Empfehlung: gedreht wie die Minimap; ZOOM zeigt beide auf Fotos zur Wahl.
3. **Abzeichen auch für einfache Gruppen** (nicht nur geführte Verbände)? Empfehlung: ja, sonst sieht ein Neuling seine Gruppen bei
   weitem Zoom nicht.
4. **Armeeweite Automatik ohne Verband** (Luftbereitschaft, Forschung, Stadtprioritäten): nur im Zahnrad (erscheint erst mit erstem
   Verband) oder zusätzlich im Stadt- bzw. Forschungsfenster? Empfehlung: zusätzlich dort, wo der Spieler das Thema ohnehin bedient.
5. **Beobachtung außerhalb dieses Pakets:** Im Smoke-Profil „phone“ (Pixel 7 quer, 863 × 360 CSS-px) ist die rechte Knopfspalte unten
   abgeschnitten (sichtbar: Stadt, Forschung, Wirtschaft, Bauer). Die Verbandsleiste liegt links und verschärft das nicht. Soll das als
   eigener Fehler aufgenommen werden?
6. **Gerätewerte:** iPad und Telefon prüft Daniel auf echten Geräten (Lage der Leiste, Größe der Chips, Halten 0,5 s).
