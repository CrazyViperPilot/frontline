# Frontline PRD – Formationen, Gruppen und Verbände

> Teil des PRD, Abschnitt §8b. Steuerung und Oberfläche (§8, §9): [steuerung-oberflaeche.md](steuerung-oberflaeche.md). Einstieg: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 8b. Formationen, Gruppen und Verbände

### Formationen

**F** (Einheiten gewählt) wechselt die Formation (nach Age of Empires II): Locker → Linie → Keil → Kolonne; gilt für alle folgenden Marsch- und
Angriffsbefehle (Rechtsklick/Tippen und A), ab zwei Bodeneinheiten. Bei gewähltem Verband gilt sie für den Verband (unten).
Reihenfolge: Kampfpanzer vorn, dann Schützenpanzer, Infanterie (Schütze, PAK), Scharfschützen, unbewaffnete Fahrzeuge (LKW, Baufahrzeug) hinten; Linie:
Panzer in der Mitte, Infanterie an den Flügeln (bis 10 je Reihe); Keil: gefüllter Keil mit der Spitze am Ziel; Kolonne: einzeln, ab 9 Einheiten zu zweit.
Abstand 26–44 px (nach der größten Einheit).
Die Gruppe marschiert **geschlossen**: Grundtempo ist das der langsamsten Bodeneinheit, wer mehr als 16 px vor dem Nachzügler liegt, bremst (bis 10 %),
wer mehr als 80 px hinter dem Mittel liegt, holt mit eigenem Tempo auf; ein festgefahrenes Mitglied (3 s ohne Fortschritt) hält niemanden auf.
Am Ziel rückt jeder genau auf seinen Platz.
Hubschrauber fliegen locker hinter der Formation und bremsen sie nicht.
Die Zielmarke zeigt kurz die Plätze.
`BALANCE.formation`, `js/game/formation.js`

### Gruppen und Verbände

Paket GRP; Vertrag [frontline6-ux.md](../superpowers/specs/frontline6-ux.md) §2–§5, Entwurf [frontline6-grp.md](../superpowers/specs/frontline6-grp.md).

| Eingabe | Aktion |
|---|---|
| Strg+0–9 / 0–9 | Auswahl als Gruppe speichern / Platz wählen (2× = Kamera hin); auf einem Verbandsplatz ersetzt Strg+Ziffer die Mitglieder (Sollstärke bleibt) |
| Shift+0–9 | Platz zur Auswahl hinzufügen |
| Strg+Shift+0–9 | Auswahl dem Platz hinzufügen |
| Chip der Verbandsleiste | Klick bzw. Antippen wählt (Shift = dazu, zweimal = Kamera hin); Rechtsklick bzw. Halten 0,5 s = Menü |
| ＋-Chip (nur Touch) | ab 2 gewählten Einheiten: Auswahl als Gruppe auf dem nächsten freien Platz |

Ein **Platz** (Ziffer 1–9, 0) hält eine **Gruppe** (nur Oberfläche, wie bisher, nicht im Spielstand) oder einen **Verband** (Spielzustand: Spielstand und Replay).
Jeder belegte Platz steht als **Chip** in der Verbandsleiste am linken Rand (Ziffer, Typzeichen der Mehrheit, Stärkebalken; Verband mit kräftigem Rahmen
und Status in Farbe und Zeichen: **bereit** ✓, **im Gefecht** ⚔ (pulsiert), **geschwächt** ▼, **füllt auf** ↻; gelber Punkt = braucht Aufmerksamkeit:
geschwächt, ein Mitglied ohne Munition oder Mitglieder mit Einzelbefehl). Auf Touch erscheint ab 2 gewählten Einheiten ein **Plus-Chip** (Auswahl als Gruppe).
**Verband führen** (Menü oder Knopf der Gruppenkarte) macht eine Gruppe dauerhaft: Name („Verband 2“, umbenennbar, höchstens 24 Zeichen), Sollstärke je
Einheitentyp (= Zusammensetzung jetzt), Formation, Status. Eine Einheit gehört höchstens einem Verband an. Tote fallen heraus, Eingestiegene bleiben
Mitglieder; ein leerer Verband bleibt mit Sollstärke stehen, bis man ihn auflöst.
**Status** (je Schritt von der Simulation, `BALANCE.squad`): im Gefecht, wenn ein Mitglied ein Ziel hat oder vor weniger als 5 s getroffen wurde; sonst
füllt auf, wenn weniger Mitglieder als Soll da sind und das Team einen fehlenden Typ ausbildet; sonst geschwächt unter 60 % (Summe der Lebensanteile durch
Sollstärke); sonst bereit.
**Verbandskarte** statt Infofeld, solange genau ein Platz gewählt ist: Name ✎, Status, je Typ lebend/Soll, Formation, Munition und Treibstoff (Mittel,
niedrigster Wert), „manuell“ mit „Zurückholen“, Knöpfe „Soll = jetzt“, „Gruppe statt Verband“, „Auflösen“ (ohne Rückfrage). Telefon: nur die Kopfzeile, ⋯
öffnet die ganze Karte als Fenster. **F** bei gewähltem Verband ändert die Formation des Verbands; Marschbefehle an den ganzen Verband nutzen sie.
**Einzelbefehl:** Ein Befehl an einen Teil der Mitglieder markiert sie als „manuell“ (sie übergehen Verbandsformation und künftige Automatik), ein Befehl
an alle hebt das auf, ebenso „Zurückholen“ (sie marschieren zum Verband). Menü (Rechtsklick bzw. Halten): Verband führen, Umbenennen, Auswahl hinzufügen,
Mit Auswahl ersetzen, Soll = jetzt, Zurückholen, Gruppe statt Verband, Auflösen. Beim Ansehen eines Replays zeigt die Leiste die Verbände nur an.
Befehle `squadForm` … `squadDisband` (ARCHITEKTUR §6), `js/game/squads.js`, `js/ui/hud/squadbar.js`.

### Routineautomatik

In der Verbandskarte sind Auffüllen, Reparatur und Nachschub zunächst aus.
Die Ausbildung füllt die Sollstärke, Bodenfahrzeuge fahren bei niedrigem Zustand zur Reparatur, LKW des Verbands liefern bei Mangel Munition und Treibstoff.
Einzelbefehle haben bis zum Zurückholen oder zum Verbandsbefehl Vorrang. Ausgegraute Schalter nennen den Grund.

Das Zahnrad in der Verbandsleiste bietet „Alle Automatiken anhalten“, Massenschalter und drei armeeweite Schalter.
Forschung weiterführen steht zusätzlich im Forschungsfenster, Stadtprioritäten im Stadt-Baumodus und Luftbereitschaft neuer Jets in der Befehlskarte am Fliegerhorst.
Die bestehende Jet-Bereitschaft ist als Vorgabe an. Die Pause erhält die Einstellungen. Spielstand und Replay enthalten die Schalter und ihren Simulationszustand.
[Regeln und Grenzen der Routineautomatik](../superpowers/specs/frontline6-auto.md).
