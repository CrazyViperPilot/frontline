# Frontline 6 – Routineautomatik

## Bestand

- In klassischen Partien erzeugt die Hauptstadt bei wenigen Soldaten kostenlosen Nachschub (`economy.js`). Die Eroberung nutzt diesen Nachschub nicht. Die bezahlte Ausbildung nutzt eigene Warteschlangen mit belegten und wartenden Plätzen (`cmd/train.js`, `trainqueue.js`).
- Werkstattplätze der Fabrikhalle und der Reparaturradius des Bergepanzers sind bereits nutzbar (`workshop.js`, `city/care.js`, `recovery.js`). Die Reparatur verbraucht je nach Quelle Stahl oder Baumaterial.
- LKW laden Baumaterial, Munition und Treibstoff einzeln, in Zweier-Kombinationen oder als gemischte Ladung (`logistics.js`). Die vorhandene Logistik füllt Einheiten im Umkreis aus der LKW-Ladung nach.
- Die Alarmrotte in `scramble.js` startet bereite Jets mit Luft-Luft-Waffen. Neue Jets starten mit Q-Bereitschaft als Vorgabe. Die Forschung nutzt eine laufende Forschung und eine manuelle Warteschlange (`research.js`).

## Schalter

| Schalter | Eingriff | Grenzen |
|---|---|---|
| Auffüllen | Fehlende Typen über vorhandene Ausbildung nachbestellen. Automatikaufträge beginnen auf freien Ausbildungsplätzen und ihr Nachwuchs rückt in den Verband ein. | Geld, Stahl, Einwohner, Limit, Freischaltung, Ausbildungsplatz und Ausrückfeld gelten weiter. Eingestiegene und Mitglieder mit Einzelbefehl zählen. Klassischer kostenloser Soldaten-Nachschub der Hauptstadt bleibt ein eigener Vorgang. |
| Reparatur | Untätige Bodenfahrzeuge unter der Schwelle fahren zur Werkstatt mit freiem Platz oder zum erreichbaren Bergepanzer. | Im Gefecht, bei Einzelbefehl, ohne Ziel, Treibstoff, Reparaturmaterial oder befahrbaren Weg wartet die Routine. Werkstatt und Bergepanzer rechnen die Reparatur selbst. |
| Nachschub | Ein untätiger LKW des Verbands lädt Munition bzw. Treibstoff an eigener FOB oder am Hauptlager. Mit Ladung fährt er zu einem unterversorgten Mitglied. | Ohne freien LKW, Laderaum, verfügbaren Vorrat oder Weg wartet die Routine. Bestehende Ladung bleibt erhalten. Aus der Ladung versorgt das vorhandene Nachfüllsystem Einheiten in Reichweite. |
| Forschung weiterführen | Sobald die Forschungswarteschlange leer ist, startet eine verfügbare Forschung, bevorzugt im zuletzt abgeschlossenen Strang. | Universität, Geld und Voraussetzungen gelten weiter. Die manuell bestückte Warteschlange hat Vorrang. |
| Stadtprioritäten | Bei knapper Kasse bezahlt die Stadt Rohwaren für Werke mit niedrigem Produktvorrat zuerst. | Ohne funktionierende Versorgungskette gibt es keine Einfuhr. Die Stadt verwendet vorhandene Straßen, Bahnhöfe, Werkleistung und Einfuhrkosten. |
| Luftbereitschaft neuer Jets | Legt die Q-Bereitschaft neuer Jets fest. | Standard an wie bisher. Q schaltet die Bereitschaft bestehender Jets einzeln. |

„Alle Automatiken anhalten“ stoppt weitere automatische Aufträge und automatische Reparatur- und LKW-Fahrten. Begonnene Ausbildung, Forschung und laufende Alarmflüge laufen aus. Q bleibt bedienbar, neue Alarmstarts warten bis zur Freigabe. Verbandsbefehle und „Zurückholen“ folgen dem GRP-Vertrag. Kadenzen und Schwellen stehen unter `BALANCE.auto`. Spielstand und Replay übernehmen die Einstellungen, zugeteilte Ausbildung und markierte Fahraufträge. Alte Stände verwenden die Vorgaben.
