# Frontline PRD – KI-Konstanten (zu §10)

> Agenten: in der Datendatei suchen, nicht hier (`grep -n` nach dem Namen in `js/data/ai.js`, `js/data/city.js`, `js/data/balance.js`);
> diese Datei steht in `.ignore` und ist Nachschlagetabelle für Menschen.
> Teil des PRD, Nachschlagetabelle zu §10 [ki.md](ki.md), [ki-luft-stadt.md](ki-luft-stadt.md). Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
> Alles unterhalb der Überschriften ist erzeugt (`npm run docs`, `tools/doc-tables.mjs`) aus Wert und Kommentar der Datendateien:
> Bedeutung ändern = Kommentar in der Datendatei ändern, nie hier. Abschnitte = Kopfkommentare der Datei (`// …` über den Werten).

## Armee-KI (`js/data/ai.js`)

<!-- auto:aiconst:start -->
### Grundwerte

> Grundwerte: Platzsuche, Bedrohung, Sammelpunkte, Verteilen an der Zone, Relais- und Flanken-FOBs, FOB-Fahrzeug (ai.js, build.js, combat.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `MAX_PLACE` | 100 | canPlace-Aufrufe je Denkschritt (Budget für die Platzsuche) |
| `THREAT_RANGE` | 900 | Kampfeinheiten in dieser Nähe zur Bedrohung reagieren |
| `THREAT_DANGER` | 600 | Gegner in dieser Nähe machen ein FOB-Ziel unattraktiver |
| `DEFEND_NEAR` | 120 | px: ein Angriffsbefehl auf Gegner im FOB-Umkreis wird nicht neu gegeben, wenn der Zielpunkt schon so nah am Gegner liegt |
| `LONE_CONTACT` | 300 | px: Einheit in der Zone ohne sichtbaren Gegner in diesem Umkreis rückt auf die Gegner zu |
| `GATHER_DIST` | 300 | Sammelpunkt Richtung Zone, vom Zentrum der Hauptstadt |
| `FIELD_MUL` | 2 | Vielfaches von GATHER_DIST: Einheiten weiter von der Hauptstadt gelten als draußen (Schwerpunkt für den Kommandeur) |
| `ZONE_GATHER_DIST` | 150 | Sammelpunkt an der Zonen-FOB, Richtung eigener Basis |
| `GATHER_HIGH_R` | 120 | px: Suchradius für eine Kuppe am Sammelpunkt an der Zonen-FOB (Höhenvorteil) |
| `RALLY_MOVE` | 150 | Sammelpunkt-Befehl nur neu setzen, wenn sich der Punkt so weit verschiebt |
| `RELAY_STEP` | 1000 | Abstand der Relais-FOBs auf dem Weg zur Zone (Bauradien dürfen sich nicht überlappen) |
| `FLANK_R` | 1000 | Flanken-FOBs: Abstand zur Zonen-FOB |
| `RESERVE` | 0,2 | Anteil der Angriffsgruppe, der als Reserve an der Hauptstadt bleibt (ab RESERVE_FROM Einheiten) |
| `RESERVE_FROM` | 5 | erst ab so vielen Einheiten in der Welle bleibt eine Reserve zurück |
| `CLUMP_DIST` | 200 | px: stehende Einheiten näher als so weit an der Zonenmitte verteilen sich auf Kreispunkte |
| `CLUMP_GROUPS` | 4 | Gruppen, auf die sich die stehenden Einheiten an der Zone verteilen (je Gruppe ein Kreispunkt) |
| `CLUMP_RING` | 400 | px: Radius des Kreises um die Zonenmitte, auf dem die Gruppen Stellung beziehen |
| `CLUMP_MIN` | 2 | stehende Einheiten an der Zonenmitte, ab denen sie sich auf die Kreispunkte verteilen |
| `CLUMP_HIGH_R` | 220 | px: Suchradius um den Kreispunkt nach einer Kuppe (Höhenvorteil) |
| `FOBV_MAX` | 1 | FOB-Fahrzeuge gleichzeitig (unterwegs und in der Warteschlange) |
| `DEPLOY_REACH` | 64 | px: so nah am Ziel baut das FOB-Fahrzeug auf |
| `FOBV_RETRY` | 3 | so oft wird ein angehaltenes FOB-Fahrzeug neu losgeschickt, dann gilt das Ziel als gesperrt |
| `BAD_TIME` | 240 | s, Sperre eines fehlgeschlagenen FOB-Ziels |
| `ZONE_BAN` | 150 | s ohne neue Zonen-FOB nach dem Verlust der alten (gegen Nachschub in den Tod) |
| `ZONE_REACH` | 900 | px über den Zonenradius hinaus: so weit von der Zone sucht sie Plätze für die Zonen-FOB |
| `ZONE_FOB_SLACK` | 16 | px über ZONE_FOB_R hinaus: eine eigene FOB so nah an der Zonenmitte gilt noch als Zonen-FOB |
| `ZONE_FOB_SHARE` | 0,6 | Zonen-FOB: Anteil des Zonenradius, den ihr Mittelpunkt höchstens von der Zonenmitte entfernt ist (util.js: ZONE_FOB_R) |

### Suche nach Bauplätzen

> Suche nach Bauplätzen (js/ai/army/build.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `ZONE_CAND_STEP` | 110 | px: Abstand der Ringe, auf denen die Zonen-FOB gesucht wird (von der Zonenmitte aus) |
| `ZONE_CAND_MARGIN` | 20 | px: die Suche nach der Zonen-FOB endet so viel vor ZONE_FOB_R |
| `ZONE_CAND_RING_N` | 12 | Stellen je Ring bei der Suche nach der Zonen-FOB (gleichmäßig verteilt) |
| `ZONE_HELD_MIN` | 4 | Besatzung eines Gegners in der Zone, ab der sie als gehalten gilt: dann plant die KI keine Zonen-FOB |
| `RELAY_STOP` | 700 | px: Relais-FOBs bleiben so weit vor dem Ziel der Front (Zonen-FOB oder Zonenmitte) stehen |
| `FRONT_SITE_R` | 0, 120, 240 | px: Ausweichstellen um einen Relais- oder Flankenanker, der Reihe nach (0 = der Anker selbst) |
| `FRONT_SITE_ANGLES` | 0, 60, -60, 120, -120, 180 | Grad: Richtungen der Ausweichstellen um einen Anker |
| `FLANK_ANGLES` | 90, -90, 135, -135, 180 | Grad: Flanken-FOBs um die Zonen-FOB, von der Richtung zur eigenen Front aus gezählt |
| `SITE_ANGLES_DEG` | 0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180 | Grad: Richtungen bei der Ringsuche nach einer freien Stelle (in dieser Reihenfolge) |
| `SITE_RING_STEP` | 32 | px: Schrittweite der Ringe bei der Suche nach einer freien Stelle (findSite) |
| `FREE_SEARCH_CELLS` | 8 | Zellen: so weit reicht die Ringsuche nach einer begehbaren Stelle (freeNear) |
| `BAD_SITE_R` | 120 | px: in diesem Umkreis um einen gesperrten Bauplatz sucht die KI nicht neu |
| `CORRIDOR_FROM` | 60 | px: Gasse vor der Hauptstadt (beim Bauen meiden), längs der Richtung zur Zone: ab hier ... |
| `CORRIDOR_TO` | 300 | px: ... bis hier |
| `CORRIDOR_HALF` | 130 | px: halbe Breite der Gasse |
| `HIGH_CENTER_BONUS` | 4 | Höhenpunkte: Bonus für die Mitte bei der Suche nach dem höchsten Punkt (bei Gleichstand gewinnt die Mitte) |
| `HIGH_SAMPLES` | 8 | Punkte auf dem Kreis, die die Suche nach dem höchsten Punkt prüft (gleichmäßig verteilt, dazu die Mitte) |

### Alarm an der Basis und Rückzug zum Nachfüllen

> Alarm an der Basis und Rückzug zum Nachfüllen (combat.js / logistics.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `ALARM_TIME` | 30 | s, Treffer an der Basis gelten als Angriff auf die Basis |
| `DRY` | 0,2 | Einheiten mit weniger Munition/Treibstoff (Anteil) ziehen sich zurück |
| `RETREAT_MIN` | 2 | Einheiten: so viel Vorrat braucht eine FOB oder ein LKW, damit er als Nachfüllquelle für einen Rückzug zählt |
| `RETREAT_AMPLE` | 20 | Einheiten: ab so viel Vorrat ist eine FOB (oder ein LKW) ein gutes Rückzugsziel; darunter gilt RETREAT_EMPTY_PEN |
| `RETREAT_EMPTY_PEN` | 1500 | px: Malus für eine FOB unter RETREAT_AMPLE bei der Wahl des Rückzugsziels |
| `RETREAT_SPREAD` | 200 | px: seitliche Streuung der Rückzugspunkte an einer FOB (zufällig) |
| `RETREAT_OFFSET` | 120 | px: Versatz der Rückzugspunkte von der FOB |

### Mauerlinie vor der Hauptstadt

> Mauerlinie vor der Hauptstadt (build.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `WALL_OFFSET` | 4 | Mauer im Abstand (Zellen) vom Zentrum der Hauptstadt |
| `WALL_HALF` | 3 | Mauerlinie: 2 × WALL_HALF + 1 Zellen, Tor in der Mitte |
| `WALL_RETRY` | 110 | s Pause, wenn die Mauerlinie schon steht oder nichts baubar war |
| `WALL_EVERY` | 10 | s zwischen zwei Versuchen, die Mauerlinie vor der Hauptstadt zu bauen |
| `WALL_BUILDERS_R` | 700 | px: nur Schützen in diesem Umkreis der Mauerlinie bauen sie |
| `WALL_BUILDERS` | 3 | höchstens so viele Schützen bauen die Mauer |

### Armeemischung, Sparen und Angriffswellen

> Armeemischung, Sparen und Angriffswellen (produce.js / combat.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `MIX` | rifleman 0,5, at 0,2, ifv 0,2, tank 0,1 | Zielanteile der Kampfeinheiten |
| `SAVE_DEFICIT` | 0,5 | Defizit einer Sorte (Anteil am Auftrag), ab dem die KI auf sie spart, statt die nächste Sorte auszubilden |
| `SAVE_STEEL_DEFICIT` | 0,5 | Defizit einer stahlpflichtigen Sorte, ab dem die KI Stahl für sie zurückhält (Infanterie ohne Stahlkosten bildet weiter aus) |
| `THREAT_PER_UNIT` | 150 | mittlerer Geldwert einer Kampfeinheit (Mix) für die Schätzung einer Besatzung |
| `WAVE_ODDS` | 1,2 | Welle greift nur an, wenn ihr Wert mindestens so viel Mal die geschätzte Zonenbesatzung beträgt |
| `WAVE_PATIENCE` | 600 | s ohne Welle, bis die geforderte Stärke auf WAVE_MIN fällt |
| `WAVE_MIN` | 0,6 | Untergrenze des Geduld-Faktors |
| `WAVE_NEUTRAL` | 0,6 | gehört die Zone niemandem, geht die Welle schon mit diesem Anteil der geforderten Stärke los |
| `WAVE_SEEN_SHARE` | 0,7 | Anteil der Besatzung einer gegnerischen Zone, den die KI sehen muss, damit der echte Wert statt der Schätzung zählt |

### Späher und Aufklärungsdrohne

> Späher und Aufklärungsdrohne (Normal und Schwer, combat.js); bei schlechtem Wetter früher (WX_*)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `SCOUT_MIN_ARMY` | 10 | Kampfeinheiten, ab denen sich die KI einen Späher leistet |
| `SCOUT_FROM` | 180 | s Spielzeit, ab der ein Späher gebaut wird |
| `SCOUT_FUEL` | 0,35 | Späher kehrt unter diesem Treibstoffanteil zur Hauptstadt zurück |
| `SCOUT_REFILL` | 0,9 | und fliegt erst wieder aus, wenn der Tank so voll ist |
| `SCOUT_EVERY` | 8 | s zwischen zwei Flugbefehlen an den Späher |
| `SCOUT_MOVE` | 120 | px: neuer Flugbefehl nur, wenn der Späher so weit von seinem Beobachtungspunkt ist |
| `SCOUT_EDGE` | 0,8 | Anteil des Zonenradius: Späher und Aufklärungsdrohne fliegen so weit von der Zonenmitte zur Gegnerseite |
| `SCOUT_HP` | 0,6 | Paket „Jets und Späher“: unter diesem Anteil der Trefferpunkte landen Späher und Drohne am Heliport (Reparatur) |
| `SCOUT_HP_BACK` | 0,95 | und starten erst ab diesem Anteil wieder |
| `SCOUT_MARGIN` | 80 | px über die Reichweite gesehener Waffen gegen Luftziele hinaus halten Späher und Drohne Abstand |
| `SCOUT_STEP` | 100 | px: so weit je Schritt zieht sich der Beobachtungspunkt Richtung Hauptstadt zurück, bis er außer Reichweite ist |
| `SCOUT_FLEE_EVERY` | 2 | s zwischen zwei Ausweichbefehlen |
| `SCOUT_HOME_EVERY` | 10 | s zwischen zwei Heimflug-Befehlen an den Späher (Treibstoff fast leer) |
| `DRONE_HOME_EVERY` | 10 | s zwischen zwei Heimflug-Befehlen an die Aufklärungsdrohne (Treibstoff fast leer) |
| `WX_SCOUT_SIGHT` | 0,9 | Sichtfaktor (Wetter), unter dem der Späher früher kommt: |
| `WX_SCOUT_ARMY` | 5 | schon ab so vielen Kampfeinheiten |
| `WX_SCOUT_FROM` | 90 | und ab dieser Spielzeit (s) |

### Konter-Mix

> Konter-Mix (Normal und Schwer, produce.js counterBase): Mischung gegen die gesehene Gegnerarmee

| Konstante | Wert | Bedeutung |
|---|---|---|
| `COUNTER_MIN` | 8 | sichtbare gegnerische Kampfeinheiten, ab denen die Mischung angepasst wird (Gegner nach Geldwert gewichtet) |
| `COUNTER_WEIGHT` | 0,8 | Stärke der Anpassung (0 = Grundmischung) |
| `COUNTER_FLOOR` | 0,05 | Mindestanteil jeder Einheitenart nach der Anpassung |
| `COUNTER_ARMOR_W` | 2 | Gewicht der Anpassung an gepanzerte Gegner für PAK und Panzer (Schützen und Schützenpanzer gehen dagegen mit −1) |
| `TANK_MIN_SHARE` | 0,1 | Mindestanteil Kampfpanzer an der Gesamtmischung (Paket „KI-Panzer und Stahl“: schützt den Panzerkern vor Sonderzielen und Infanterie-Übergewicht) |

### Flanken-Überfälle

> Flanken-Überfälle (RAID_*: Schwer, *_NORMAL: Normal, combat.js startRaid)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `RAID_MIN` | 6 | Besatzung/Reserven ab so vielen freien Einheiten schicken auf Schwer einen Flanken-Überfall |
| `RAID_MIN_NORMAL` | 8 | freie Einheiten auf Normal für einen verkleinerten Flanken-Überfall |
| `RAID_SHARE` | 0,3 | Anteil der Gruppe für den Überfall (Schwer) |
| `RAID_SHARE_NORMAL` | 0,25 | Anteil der Gruppe für den Überfall (Normal) |
| `RAID_SIZE_MIN` | 2 | Mindestzahl Einheiten in einem Überfall-Trupp |
| `RAID_KEEP_MIN` | 2 | Mindestzahl Einheiten, die nach dem Abzweigen eines Überfalls zurückbleiben |
| `RAID_FAR` | 300 | px: klassisch liegt ein Überfallziel mindestens so weit über ZONE_FOB_R hinaus von der Zone entfernt |
| `RAID_EVERY` | 45 | s Pause zwischen zwei Flanken-Überfällen (Schwer) |
| `RAID_EVERY_NORMAL` | 75 | s Pause zwischen zwei Flanken-Überfällen (Normal) |
| `RAID_GUARD_R` | 450 | px: Umkreis um ein Überfallziel zur Prüfung auf sichtbare Verteidiger |
| `RAID_MAX_GUARDS` | 4 | sichtbare gegnerische Kampfeinheiten ab dieser Zahl machen ein Ziel zu stark gedeckt für einen Überfall |

### Flankenmanöver und kontextabhängige Formationen

> Flankenmanöver und kontextabhängige Formationen (Paket „KI-Manöver und Flanken“, combat.js / conquest.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `FLANK_TYPES` | `scout`, `ifv`, `tank`, `tank2` | schnelle mobile Einheiten, bevorzugt für Flankengruppen und Überfälle |
| `FLANK_WAVE_MIN` | 6 | Mindestgröße einer Welle, ab der eine Flankengruppe abgespalten wird |
| `FLANK_MOBILE_MIN` | 2 | Mindestzahl schneller mobiler Einheiten in der Welle für ein Zangenmanöver |
| `FLANK_MAIN_MIN` | 3 | Mindestzahl Einheiten, die im Hauptangriff bleiben |
| `FLANK_SHARE` | 0,28 | Anteil der Welle für die Flankengruppe (~25–30 %) |
| `FLANK_MIN_DIST` | 600 | px: Mindestabstand zum Ziel für eine 2-Wegpunkt-Flanke |
| `FLANK_OFFSET` | 550 | px: seitlicher Versatz des Flanken-Wegpunkts quer zur Angriffsachse |
| `FLANK_OFFSET_SHARE` | 0,45 | höchster seitlicher Versatz als Anteil der Angriffsdistanz |
| `FLANK_FORWARD` | 0,65 | Anteil entlang der Angriffsachse, auf dem der seitliche Flanken-Wegpunkt liegt |
| `FLANK_REAR_PUSH` | 180 | px: Einbruchstiefe hinter das Ziel in Flanke/Rücken des Gegners (ohne sichtbare Artillerie) |
| `FLANK_ARTY_R` | 900 | px: Suchradius um das Ziel nach sichtbarer gegnerischer Artillerie als Flankenziel |
| `FLANK_DEF_R` | 450 | px: Prüfradius um einen Flanken-Wegpunkt auf bekannte gegnerische Verteidigungsbauten |
| `FLANK_DEF_BLDGS` | `mortar`, `aa`, `phalanx`, `tower`, `fob` | gegnerische Verteidigungsbauten, die Flanken meiden |
| `FLANK_MARGIN` | 160 | px: Mindestabstand eines Flanken-Wegpunkts vom Kartenrand |
| `FORM_COLUMN_DIST` | 1400 | px: ab dieser Marschdistanz nutzt ein unbedrängter Marsch die Kolonne |
| `FORM_LINE_FOES` | 4 | sichtbare Gegner am Ziel, ab denen im offenen Feld die Linie statt Keil gewählt wird |
| `FORM_LINE_SPREAD` | 220 | px: mittlere Gegner-Streuung am Ziel, ab der die Linie die breitere Feuerfront bietet |

### Gruppen-Rückzug

> Gruppen-Rückzug (Schwer, combat.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `FALLBACK_ODDS` | 1,8 | Gruppe zieht ab, wenn die Gegner im Feuer so viel Mal ihren Wert übertreffen |
| `FALLBACK_MIN_FOES` | 4 | und mindestens so viele Gegner sichtbar sind |
| `FALLBACK_DIST` | 1400 | Rückzugsstrecke Richtung Basis |
| `FALLBACK_GROUP_EXTRA` | 200 | px: eigene Einheiten zählen zur Rückzugsgruppe bis THREAT_RANGE + so viel um den Schwerpunkt der Gegner |
| `FALLBACK_HOLD` | 30 | s, in denen nach einem Rückzug keine Angriffsbefehle kommen |

### Baufahrzeuge

> Baufahrzeuge (build.js / produce.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `ENG_NEAR` | 250 | Baufahrzeug näher an einer Baustelle: die automatische Zuweisung übernimmt |
| `ENG_BASE` | 1 | Baufahrzeuge, die die KI hält, solange sie weniger fertige FOBs als ENG_MORE_FOBS hat |
| `ENG_MORE` | 2 | Baufahrzeuge, die die KI ab ENG_MORE_FOBS fertigen FOBs hält |
| `ENG_MORE_FOBS` | 3 | fertige FOBs, ab denen die KI ENG_MORE Baufahrzeuge hält |
| `ENG_EVERY` | 8 | s zwischen zwei Anfahrtbefehlen an ein Baufahrzeug je Baustelle |
| `ENG_GAP` | 40 | px: der Anfahrtspunkt liegt so weit unter dem Rand der Baustelle |
| `ENG_TAKEN_PEN` | 1000 | px: Malus für eine Baustelle, die schon ein anderes Baufahrzeug anfährt |

### LKW-Versorger der Armee und Pendler

> LKW-Versorger der Armee und Pendler (logistics.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `SUPPLY_BEHIND` | 150 | Versorger steht so weit hinter dem Schwerpunkt der Armee |
| `SUPPLY_FROM` | 15 | Kampfeinheiten, ab denen ein LKW als Versorger der Armee fährt |
| `PEND_PER` | 2 | ein Pendler-LKW je so vielen Außen-FOBs (aufgerundet) |
| `PEND_MAX` | 3 | höchstens so viele Pendler-LKW |

### Warteschlangen der Ausbildung und Aufträge je Denkschritt

> Warteschlangen der Ausbildung und Aufträge je Denkschritt (produce.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `QUEUE_RICH` | 900 | Geld, ab dem die Warteschlange eines Ausbildungsgebäudes länger sein darf: |
| `QUEUE_LONG` | 4 | so viele Aufträge mit genug Geld |
| `QUEUE_SHORT` | 2 | sonst so viele |
| `TRUCK_QUEUE_MAX` | 2 | LKW: ein Auftrag kommt nur in ein Gebäude, dessen Warteschlange kürzer als so viele ist |
| `TRAIN_PER_THINK` | 4 | Ausbildungsaufträge je Denkschritt (produce) |
| `FOB_WANT` | zone (bm 400, mun 300, fuel 150), home (bm 300, mun 200, fuel 200), other (bm 300, mun 150, fuel 80) | Soll-Lagerstand je FOB (Zonen-FOB, Hauptstadt, übrige FOBs); Pendler füllen darauf auf, Versorger laden dort (dazu FORT_WANT) |

### Luftabwehr

> Luftabwehr (nicht auf Leicht): nach gesehenen gegnerischen Hubschraubern und Flugzeugen (je Art gemerkt AIR_MEMORY s)
> baut die KI Gepard, Flak (gegen Hubschrauber) und SAM (gegen Flugzeuge). Gesamtanteil = min(AIR_MAX, Luftziele × AIR_PER)
> der Kampfeinheiten, aufgeteilt nach AIR_SPLIT und gewichtet mit dem Anteil der Luftart an den gesehenen Luftzielen.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `AIR_PER` | 0,04 | Zielanteil Luftabwehr je gesehenem gegnerischen Hubschrauber oder Flugzeug |
| `AIR_MAX` | 0,25 | höchstens dieser Anteil Luftabwehr an den Kampfeinheiten |
| `AIR_SPLIT` | heli (gepard 0,6, flak 0,4), jet (sam 0,7, gepard 0,3) | Verteilung je Luftart (je Art Summe 1): Hubschrauber → Gepard und Flak, Flugzeuge → SAM und Gepard |
| `AIR_MEMORY` | 120 | s, so lange merkt sich die KI gesehene Luftziele je Art (für die Luftabwehr) |

### Scharfschützen

> Scharfschützen (Normal und Schwer): gegen viele gesehene gegnerische Soldaten, wenn die KI selbst eine Armee hat

| Konstante | Wert | Bedeutung |
|---|---|---|
| `SNIPER_FROM` | 10 | sichtbare gegnerische Soldaten, ab denen Scharfschützen in die Mischung kommen |
| `SNIPER_ARMY` | 12 | und die KI selbst mindestens so viele Kampfeinheiten hat |
| `SNIPER_SHARE` | 0,04 | Zielanteil Scharfschützen an den Kampfeinheiten (laufen mit der Armee) |

### Unterstützer

> Unterstützer (Paket K1): Anzahlen (1, je 8 Infanterie, höchstens …) werden als Anteil an den Kampfeinheiten gerechnet

| Konstante | Wert | Bedeutung |
|---|---|---|
| `SHARE_CAP` | 0,6 | höchstens dieser Anteil der Kampfeinheiten für Sonderziele zusammen (Luftabwehr, Scharfschützen, Haubitzen, Unterstützer) |
| `MEDIC_EVERY` | 8 | eigene Infanterie, je Sanitäter (ab so viel Infanterie kommt der erste) |
| `MEDIC_MAX` | 3 | höchstens so viele Sanitäter |
| `MANPADS_SPLIT` | 0,4 | MANPADS-Soldaten bekommen diesen Anteil des Luftabwehr-Gesamtanteils (wie die Flak) |
| `MANPADS_MAX` | 4 | höchstens so viele MANPADS-Soldaten |
| `FLAMER_MAX` | 3 | Flammenwerfer, solange gesehene Gegner Häuser besetzen (Häuserkampf) |
| `RECON_ARMY` | 10 | Kampfeinheiten, ab denen ein Aufklärungsfahrzeug mitfährt (ein Stück) |
| `RECOVERY_VEH` | 5 | eigene Fahrzeuge, ab denen ein Bergepanzer mitfährt (ein Stück) |
| `JAM_TARGETS` | `sam`, `gepard`, `manpads` | gegnerische Flugabwehr: gesehen → die KI baut einen Störsender |
| `ESCORT_TYPES` | `medic`, `jammer`, `recovery` | Sanitäter, Störsender und Bergepanzer folgen der Armee (sie kämpfen nicht) |
| `ESCORT_EVERY` | 10 | s zwischen zwei Prüfungen, ob ein Begleiter zurückbleibt |
| `ESCORT_DIST` | 250 | px: ein untätiger Begleiter, der weiter als das vom Schwerpunkt der Armee steht, rückt nach |

### Panzerhaubitze

> Panzerhaubitze (nicht auf Leicht): Haubitze ab einer Armee von ART_FROM Kampfeinheiten; sie fährt nicht in den Wellen mit,
> sondern steht ART_BEHIND px hinter der Armee

| Konstante | Wert | Bedeutung |
|---|---|---|
| `ART_SHARE` | 0,06 | Zielanteil Panzerhaubitzen an den Kampfeinheiten |
| `ART_FROM` | 15 | eigene Kampfeinheiten, ab denen sie Panzerhaubitzen ausbildet |

### Kampfhubschrauber

> Kampfhubschrauber (Paket „KI-Einheiten“): hält GUNSHIPS[Schwierigkeit] am Heliport ab GUN_FROM eigenen Kampfeinheiten (Geld danach
> GUN_RESERVE), nur aus Überschuss (Sparen ließ die Armee minutenlang ohne Nachschub). Er fliegt mit den Wellen
> und tankt wie die Bodentruppen an FOB und LKW.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `GUNSHIPS` | easy 0, normal 1, hard 2 | so viele Kampfhubschrauber hält sie je Schwierigkeit am Heliport |
| `GUN_FROM` | 12 | eigene Kampfeinheiten, ab denen sie Kampfhubschrauber ausbildet |
| `GUN_RESERVE` | 200 | Geld, das nach dem Kauf eines Kampfhubschraubers übrig bleiben muss |
| `GUN_SAVE_FROM` | 600 | s Spielzeit, ab der die KI begrenzt auf einen Kampfhubschrauber spart (davor nur aus Überschuss, damit Bahn und erster Jet nicht verzögern) |
| `GUN_SAVE_MAX` | 90 | s: längste Sparphase je Versuch auf einen Kampfhubschrauber (Paket „KI-Heliports und Kampfhubschrauber“); danach Pause |
| `GUN_SAVE_PAUSE` | 150 | s Pause nach einem abgebrochenen Sparversuch auf einen Kampfhubschrauber |
| `GUN_SAVE_COOLDOWN` | 60 | s Pause nach einer Kampfhubschrauber-Bestellung, bevor auf den nächsten gespart wird |

### Stellung der Panzerhaubitzen hinter der Armee

> Stellung der Panzerhaubitzen hinter der Armee (combat.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `ART_BEHIND` | 450 | px hinter dem Schwerpunkt der Armee (Fallback ohne Feldtruppen) |
| `ART_EVERY` | 5 | s zwischen zwei Stellungswechseln einer Artillerie-Einheit |
| `ART_SPACING` | 40 | px: Abstand der Stellplätze der Artillerie (Raster, je Reihe ART_COLS) |
| `ART_COLS` | 3 | Stellplätze der Artillerie je Reihe (Raster quer zur Armee, mittig um den Zielpunkt) |
| `ART_NEAR` | 200 | px: eine Artillerie-Einheit, die so nah an ihrem Stellplatz steht, bleibt dort (kein neuer Stellungswechsel) |

### Frontstellung und Ausweichen der Artillerie

> Frontstellung und Ausweichen der Artillerie (Paket „KI-Artillerie an der Front“)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `ART_RANGE_SHARE` | 0,75 | Anteil der eigenen Waffenreichweite hinter dem Frontanker (70–80 % der Max-Reichweite) |
| `ART_MIN_MARGIN` | 120 | px über minRange hinaus (und unter maxRange): Sicherheitsabstand der Artillerie-Stellung |
| `ART_DANGER_PAD` | 80 | px über minRange hinaus: gegnerische Bodeneinheiten so nah lösen Rückzug aus |
| `ART_DANGER_MIN` | 260 | px: Mindest-Gefahrenabstand für Artillerie gegen nahe gegnerische Bodeneinheiten |
| `ART_RETREAT_STEP` | 420 | px: Rückzugsstrecke einer gefährdeten Artillerie-Einheit |
| `ART_FLEE_EVERY` | 2 | s zwischen zwei Ausweichbefehlen einer gefährdeten Artillerie-Einheit |
| `ART_ZONE_PAD` | 400 | px über den Zonenradius hinaus: Gegner/Truppen so nah an der Zone zählen als Front in der Zone |
| `ART_ENGAGE_R` | 1600 | px: sichtbare gegnerische Bodeneinheiten so nah an eigenen Feldtruppen gelten als Frontkontakt |
| `ART_FOB_MIN` | 120 | px: eine eigene FOB näher am Frontanker zählt nicht als Rückzugsrichtung (sonst Richtung Hauptstadt) |

### Mörsertrupp und Raketenwerfer

> Mörsertrupp und Raketenwerfer (Paket K2, angepasst in „KI-Artillerie an der Front“, nicht auf Leicht): ab ARTY_ARMY Kampfeinheiten

| Konstante | Wert | Bedeutung |
|---|---|---|
| `ARTY_ARMY` | 12 | eigene Kampfeinheiten, ab denen die KI Mörsertrupps und einen Raketenwerfer ausbildet |
| `MORTAR_MAX` | 2 | höchstens so viele Mörsertrupps (Infanterie, Kaserne) |
| `MLRS_MAX` | 1 | höchstens so viele Raketenwerfer (Fabrikhalle) |
| `ARTY_MONEY` | 200 | Geldreserve für Artillerie (Mörsertrupp: Preis + Reserve; Raketenwerfer: ab Reserve, damit produce() auf ihn spart) |
| `ARTY_FIRE_TYPES` | `mortarteam`, `pzh`, `mlrs` | Einheiten, die die KI auf Ziele schießen lässt (Befehl mortarTarget, alle indirekten) |
| `ARTY_FIRE_EVERY` | 4 | s zwischen zwei Zielwahlen je Artillerie-Einheit (sie wählt neu oder schweigt) |
| `ARTY_GROUP` | 3 | sichtbare gegnerische Einheiten innerhalb ARTY_GROUP_R, ab denen die Gruppe ein Ziel ist |
| `ARTY_VEH_GROUP` | 2 | sichtbare gegnerische Fahrzeuge innerhalb ARTY_GROUP_R, ab denen die Gruppe ein Ziel ist |
| `ARTY_GROUP_R` | 140 | px Umkreis, in dem Gegner als eine Gruppe zählen |
| `ARTY_HV_TYPES` | `mortarteam`, `pzh`, `mlrs`, `sam`, `gepard`, `flak` | gesehene gegnerische Artillerie und Flugabwehr: auch einzeln ein Ziel |
| `ARTY_DEF_BLDGS` | `mortar`, `aa`, `phalanx`, `tower`, `fob` | vorrangige gegnerische Gebäude (Verteidigung und FOBs) vor Mauern/sonstigen |

### Luft

> Luft (Paket K3, nicht auf Leicht): Aufklärungsdrohne am Heliport, Kamikazedrohnen gegen gegnerische Panzer nahe der Konfliktzone

| Konstante | Wert | Bedeutung |
|---|---|---|
| `DRONE_ARMY` | 10 | eigene Kampfeinheiten, ab denen die KI eine Aufklärungsdrohne ausbildet (ein Stück, Heliport) |
| `DRONE_FROM` | 240 | s Spielzeit, ab der die Aufklärungsdrohne kommt (nach dem Späher) |
| `DRONE_MONEY` | 800 | Geld, das nach dem Kauf einer Aufklärungsdrohne übrig bleiben muss (Festung und Gebäude gehen vor) |
| `FPV_ARMY` | 12 | eigene Kampfeinheiten, ab denen die KI Kamikazedrohnen ausbildet |
| `FPV_MAX` | 2 | höchstens so viele Kamikazedrohnen gleichzeitig (Heliport) |
| `FPV_MONEY` | 600 | Geld, das nach dem Kauf einer Kamikazedrohne übrig bleiben muss |
| `FPV_EVERY` | 6 | s zwischen zwei Zielbefehlen an die Kamikazedrohnen (wer bereit ist, bekommt ein Ziel) |
| `FPV_TARGET_PRIO` | pzh 1, mlrs 1, sam 2, gepard 2, tank 3, tank2 3, commander 4, ifv 5 | Zielrangfolge der Kamikazedrohnen (Paket „KI-Aufklärung und SEAD“; kleinere Zahl = höhere Priorität) |
| `FPV_RANGE_SHARE` | 0,85 | Anteil der Einweg-Flugreichweite einer Kamikazedrohne als Einsatzradius |

### Aktive Luftaufklärung und SEAD

> Aktive Luftaufklärung und SEAD (Paket „KI-Aufklärung und SEAD“, combat.js / produce.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `PATROL_FLANK_FWD` | 0,35 | Anteil des Zonenradius Richtung Gegner für die Flanken-Wegpunkte der Luftaufklärung (Klassisch) |
| `PATROL_FLANK_LAT` | 0,55 | Anteil des Zonenradius seitlich der Zonenachse für die Flanken-Wegpunkte (Klassisch) |
| `PATROL_PEEK_FWD` | 0,92 | Anteil des Zonenradius Richtung gegnerischer Anmarsch-/FOB-Korridor (Klassisch, ohne Überflug der feindlichen Basis) |
| `PATROL_PEEK_LAT` | 0,25 | Anteil des Zonenradius seitlicher Versatz beim Korridor-Blick, damit Späher und Drohne sich nicht überlappen |
| `PATROL_FOB_STANDOFF` | 320 | px Abstand auf der eigenen Seite einer gemerkten gegnerischen FOB (in Sichtweite, ohne Überflug ihrer Abwehr) |
| `PATROL_ARRIVE` | 180 | px: ab diesem Abstand zum aktuellen Patrouillenpunkt schaltet die Luftaufklärung auf den nächsten Wegpunkt weiter |
| `PATROL_HOLD` | 25 | s: Höchstzeit je Patrouillenpunkt, bevor weitergeschaltet wird (verhindert Hängenbleiben bei Ausweichmanövern) |
| `PATROL_MARGIN` | 160 | px: Mindestabstand eines Patrouillenpunkts vom Kartenrand |
| `SEAD_UNIT_TYPES` | `sam`, `gepard`, `flak`, `manpads` | gegnerische Flugabwehr-Einheiten für die SEAD-Priorisierung |
| `SEAD_BLDG_TYPES` | `aa` | gegnerische Flugabwehr-Gebäude für die SEAD-Priorisierung |
| `SEAD_ROOFS` | `sam`, `flak` | Dachaufbauten auf Gefechtstürmen, die als gegnerische Flugabwehr zählen |
| `SEAD_MEMORY` | 45 | s: so lange bleibt eine gesichtete gegnerische Flugabwehr-Position für SEAD gemerkt |
| `SEAD_STALE_R` | 120 | px: sichtbare gemerkte Flugabwehr, die weiter als das von ihrer letzten Stelle weg ist, wird gelöscht |
| `SEAD_ZONE_PAD` | 450 | px über den Zonenradius hinaus: gegnerische Flugabwehr so nah an der Zone gilt als luftblockierend |
| `SEAD_PRIO` | sam 1, gepard 2, tower 2, aa 3, flak 4, manpads 5 | SEAD-Zielrangfolge für Artillerie (kleinere Zahl = höhere Priorität) |
| `JAM_PUSH_AHEAD` | 120 | px: Störsender rückt bei gegnerischer Lenk-Flugabwehr so weit vor den Front-Schwerpunkt Richtung Flugabwehr/Zone |

### Pioniere

> Pioniere (Paket K4, repariert in „KI-Pioniere reparieren“, nicht auf Leicht): legen Minen im Bauradius der vordersten FOB
> Richtung Zone/Gegner (Befehl layMine) und räumen sichtbare gegnerische Minen

| Konstante | Wert | Bedeutung |
|---|---|---|
| `SAPPER_ARMY` | 12 | eigene Kampfeinheiten, ab denen die KI Pioniere ausbildet (Kaserne) |
| `SAPPER_MAX` | 2 | höchstens so viele Pioniere (Kaserne) |
| `SAPPER_MONEY` | 800 | Geld, das nach dem Kauf eines Pioniers übrig bleiben muss (Festung und Drohnen gehen vor) |
| `MINE_EVERY` | 15 | s zwischen zwei Minenbefehlen je Pionier (ein Befehl = eine Mine) |
| `MINE_FROM` | 0,3 | Anteil des Bauradius der vordersten FOB (Richtung Zone/Gegner), ab dem Minen liegen (die FOB selbst bleibt frei) |
| `MINE_TO` | 0,85 | Anteil des Bauradius der vordersten FOB, bis zu dem Minen liegen (sicher innerhalb des FOB-Lagers) |
| `MINE_SPREAD` | 60 | px: seitliche Streuung der Zufallspunkte um die Zufahrtsrichtung |
| `MINE_ROAD` | 60 | px: liegt eine Straße oder ein Feldweg so nah, legt der Pionier die Mine darauf |
| `MINE_BLDG` | 50 | px: eigene Gebäude so nah – dort keine Mine |
| `MINE_TRIES` | 6 | Zufallspunkte je Minenbefehl |
| `MINE_SWEEP_EVERY` | 4 | s zwischen zwei Minenräum-Befehlen je Pionier |
| `MINE_SWEEP_SAFE` | 300 | px: kein Minenräumen, solange sichtbare gegnerische Kampfeinheiten so nah an der Mine stehen |

### Versorger, Pendler und Werk als Quelle

> Versorger, Pendler und Werk als Quelle (logistics.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `SUPPLY_MIN` | 0,25 | Versorger lädt nach, wenn die Ladung unter diesem Anteil liegt |
| `VERS_STOCK_MIN` | 100 | Lagerstand einer FOB, ab dem der Versorger dort Munition oder Treibstoff lädt |
| `VERS_LOAD_EVERY` | 6 | s zwischen zwei Ladebefehlen an einen Versorger |
| `VERS_MOVE_DIST` | 120 | px: der Versorger fährt erst neu, wenn sein Wunschplatz so weit vom letzten Ziel entfernt liegt |
| `VERS_MOVE_EVERY` | 4 | s zwischen zwei Fahrbefehlen an einen Versorger |
| `SURPLUS_MIN` | 120 | Pendler fährt nur, wenn die Quelle so viel Überschuss hat |
| `ROUTE_HOLD` | 20 | s, früheste Neuplanung einer Pendler-Route |
| `PEND_NEED_MIN` | 0,3 | Anteil des Sollbestands, der einer FOB fehlen muss, bevor ein Pendler für sie fährt |
| `PEND_ZONE_BOOST` | 1,5 | Gewicht des Bedarfs der Zonen-FOB bei der Wahl des Pendlerziels (Faktor) |
| `PEND_HOME_BOOST` | 1,2 | Gewicht des Bedarfs der Hauptstadt bei der Wahl des Pendlerziels (Faktor) |
| `SURPLUS_KEEP` | 0,5 | Anteil des Sollbestands, den eine FOB als eigenen Vorrat behält, bevor sie Überschuss abgibt |
| `ROUTE_LOAD` | 50 | Ladung eines LKW (Einheiten): ab ihr gilt die Route als beladen, sie lohnt die Abgabe |
| `ROUTE_STOCK` | 60 | Lagerstand einer Quell-FOB, ab dem eine Pendler-Route weiterläuft |
| `ROUTE_NEED_MIN` | 0,1 | Anteil des Bedarfs, unter dem eine Pendler-Route endet (Ziel ist fast voll) |
| `WORK_SOURCE_NEAR` | 0,5 | Pendler holt am eigenen Werk (Ausgangslager), wenn es höchstens so weit von der Bedarfs-FOB liegt wie die beste FOB-Quelle mal diesen Faktor (oder keine FOB Überschuss hat) |
| `WORK_SOURCE_TRUCKS` | 1 | so viele KI-LKW pendeln höchstens gleichzeitig ab demselben Werk |
| `WORK_SOURCE_MIN_RATE` | 0,2 | Ware je s: ein Werk taugt als Quelle für Pendler nur, wenn es gerade mindestens so viel erzeugt (sonst zählt nur sein Ausgangslager ab SURPLUS_MIN) |

### Häuserkampf

> Häuserkampf: Häuser besetzen, stürmen und ausbauen (combat.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `GARRISON_SHARE` | 0,4 | Anteil der Infanterie in der Zone, der Stadthäuser besetzt (Häuserkampf) |
| `GARRISON_RANGE` | 500 | ein Soldat geht nur in ein Haus in diesem Umkreis |
| `GARRISON_EVERY` | 8 | s zwischen zwei Besetzungsrunden |
| `STORM_EVERY` | 8 | s zwischen zwei Prüfungen, ob die KI ein vom Gegner besetztes Haus stürmt (Häuserkampf II) |
| `STORM_RANGE` | 450 | px: freie Infanterie in diesem Umkreis um das Haus zählt als Sturmtruppe |
| `STORM_RATIO` | 2 | so viele Stürmer je Besatzer braucht die KI mindestens |
| `STORM_WIRE` | 1,5 | hat das Haus Stacheldraht, steigt dieses Verhältnis um diesen Faktor |
| `STORM_MIN` | 3 | und mindestens so viele Stürmer insgesamt |
| `STORM_MAX` | 8 | höchstens so viele Stürmer gehen los (die nächsten zuerst) |
| `STORM_MARCH` | ja | auch Infanterie im Angriffsmarsch mit Ziel in der Konfliktzone darf stürmen (seit „KI stürmt Häuser wirklich“; sonst nur freie) |
| `HOUSE_WORK_EVERY` | 10 | s zwischen zwei Ausbau-Runden für die eigenen Besatzungshäuser |
| `HOUSE_WORK_ORDER` | `sandbags`, `wire`, `mgnest` | Reihenfolge, in der die KI ein Haus ausbaut (Schlüssel aus BALANCE.garrison.works) |
| `HOUSE_WORK_RESERVE` | 400 | Geld, das nach dem Preis eines Ausbaus übrig bleiben soll |

### Versorgungskisten

> Versorgungskisten (logistics.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `CRATE_EVERY` | 6 | s zwischen zwei Runden der Kistensuche |
| `CRATE_RANGE` | 5500 | ein Soldat holt nur Kisten in diesem Umkreis |
| `CRATE_ZONE_PEN` | 800 | px: Malus für Soldaten in der Konfliktzone bei der Wahl des Kistenholers (sie verdienen dort Geld) |

### Kommandeur

> Kommandeur (combat.js / produce.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `CMD_BEHIND` | 220 | Kommandeur steht so weit hinter dem Schwerpunkt der Armee (seine Aura reicht 300 px) |
| `CMD_FRONT` | 120 | px: bei nahen Gegnern weicht der Kommandeur auf einen Punkt so weit vor der Hauptstadt (Richtung Zone) aus |
| `CMD_FIELD_MIN` | 3 | Kampfeinheiten draußen, ab denen der Kommandeur dem Schwerpunkt folgt (sonst wartet er am Sammelpunkt) |
| `CMD_DANGER` | 450 | sichtbare Gegner so nah: der Kommandeur weicht zur Hauptstadt aus |
| `CMD_MOVE` | 200 | neuer Marschbefehl erst, wenn der Wunschplatz so weit vom alten Ziel liegt |
| `CMD_ARRIVED` | 0,5 | Anteil von CMD_MOVE: steht der Kommandeur so nah am Wunschplatz, bekommt er keinen Befehl |
| `CMD_RESERVE` | 300 | Geld, das nach der Ausbildung eines neuen Kommandeurs übrig bleiben soll |
| `CMD_FROM` | 90 | s Spielzeit, ab der ein gefallener Kommandeur ersetzt wird |

### Forschung

> Forschung (produce.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `UPGRADES` | `tank`, `inf`, `ifv`, `aa`, `elec`, `def`, `heli`, `jet`, `cas`, `log`, `art` | Forschung: Stränge nach Vorliebe (Schlüssel aus RESEARCH.lanes); die KI forscht Stufe für Stufe, in jeder Stufe in dieser Reihenfolge |
| `UNLOCK_ORDER` | `ifv`, `tank`, `mortarteam`, `manpads`, `littlebird`, `drone`, `sniper`, `recovery`, `transporter`, `jammer`, `f16`, `fpv`, `gunship`, `pzh`, `gepard`, `tank2`, `a10`, `mlrs`, `c130`, `u2`, `f22` | Forschung: Reihenfolge, in der die KI Einheiten freischaltet |
| `UPGRADE_RESERVE` | 400 | Geld, das nach einer Verbesserung übrig bleiben soll (sie kommt nur aus Überschuss) |
| `UPGRADE_QUEUE` | 1 | wartende Forschungen hinter der laufenden (mehr nimmt die KI nicht an) |
| `UPGRADE_LEAN_MUL` | 2 | Faktor auf UPGRADE_RESERVE, wenn der Schwierigkeitsgrad Leicht keine Forschung hat (cfg.upgrades aus) |

### Brücken und Straßen räumen

> Brücken und Straßen räumen (build.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `BRIDGE_EVERY` | 10 | s zwischen zwei Prüfungen der eigenen Brücken |
| `BRIDGE_RESERVE` | 150 | Geld, das nach dem Wiederaufbau einer Brücke übrig bleiben soll |
| `ROAD_REPAIR_EVERY` | 10 | s zwischen zwei Prüfungen auf Schutt eigener Straßen (Paket „Straßen“): je Prüfung höchstens ein Baufahrzeug zum Räumen |
| `ROAD_REPAIR_SAFE` | 400 | px: kein Räumen, solange sichtbare gegnerische Kampfeinheiten so nah am Schutt stehen |

### Festung und Verteidigung an den FOBs

> Festung und Verteidigung an den FOBs (build.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `FORT_EVERY` | 15 | s zwischen zwei Ausbau-Runden der Festung (der Befehl ergänzt nur, was fehlt) |
| `FORT_BM_MIN` | 250 | Baumaterial im Lager der FOB, ab dem der Ausbau beginnt (damit Mauern nicht alles aufbrauchen) |
| `FORT_CREW_RANGE` | 800 | ein freier Schütze geht nur in einen Turm in diesem Umkreis |
| `FORT_CREW_GIVEUP` | 60 | s: wer so lange mit Befehl „in den Turm“ nicht drin ist, kommt nicht hin (eingeschlossen) und zählt nicht mehr |
| `FORT_CREW_EVERY` | 90 | s: fehlt Turmbesatzung in der Nähe, bildet die KI höchstens so oft Schützen dafür aus (Paket „Turmbesatzung“) |
| `FORT_CLEAR` | 224 | px ab Mitte einer FOB: Mörser und Flak bauen die KI außerhalb des Mauerrings (sonst belegen sie die Ringzellen) |
| `FORT_ROOFS` | `mortar`, `sam`, `flak` | Reihenfolge der Dachaufbauten je Festung (mit gegnerischen Luftzielen zuerst SAM) |
| `DEF_FULL_FOBS` | 2 | fertige FOBs, ab denen die KI die volle Verteidigung baut (sonst nur bei Alarm an der Hauptstadt) |
| `DEF_BUSY_MAX` | 2 | unfertige Baustellen (ohne FOB), ab denen kein weiterer Verteidigungsbau beginnt (Baufahrzeug ausgelastet) |
| `DEF_PER_FOB` | 1 | Mörser bzw. Flugabwehr je FOB |
| `DEF_ZONE_MORTARS` | 2 | Mörser an der Zonen-FOB (Brennpunkt) |
| `DEF_RING_MIN` | 130 | px: Verteidigungsgebäude stehen mindestens so weit vom FOB-Mittelpunkt (bei Festungen gilt FORT_CLEAR) |
| `DEF_RING_MAX` | 330 | px: ... und höchstens so weit |
| `FORT_WANT` | bm 150, mun 150 | zusätzlicher Soll-Lagerstand einer ausgebauten FOB (Nachschub für Mörser, Flak, Reparatur) |

### Transporthubschrauber und Kampfflugzeuge

> Transporthubschrauber und Kampfflugzeuge (produce.js / combat.js jets)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `HELI_MIN_MONEY` | 300 | so viel über seinem Preis spart die KI auf den Transporthubschrauber (erst bei einer Festung), keine Kampfeinheiten bis dahin; gekauft wird ab seinem Preis |
| `JET_GROUP` | 2 | so viele startbereite F-16 fliegen zusammen los (Zahl der Jets und Reserve: CITY.ai.jets/jetReserve) |
| `JET_EVERY` | 6 | s zwischen zwei Startbefehlen an die Jets |
| `JET_STEEL_LOTS` | 10 | fehlt Stahl für ein Flugzeug, kauft sie davor höchstens so viele Lose am Markt (combat.js steelFor) |

### Sparlogik für Kampfflugzeuge

> Sparlogik für Kampfflugzeuge (Paket „KI-Sparlogik“, combat.js jets): begrenzt die Sparphase und schützt die Bodentruppen

| Konstante | Wert | Bedeutung |
|---|---|---|
| `JET_SAVE_MIN_ARMY` | 10 | eigene Kampfeinheiten, unter denen die KI nicht auf einen Jet spart (Bodentruppen zuerst) |
| `JET_SAVE_MAX` | 120 | s: längste Sparphase je Versuch auf einen Jet; danach bricht sie ab und bildet wieder Bodentruppen aus |
| `JET_SAVE_PAUSE` | 180 | s Pause nach einem abgebrochenen Sparversuch, bevor die KI erneut auf einen Jet spart |
| `JET_SAVE_COOLDOWN` | 60 | s Pause nach einer Jet-Bestellung, bevor die KI wieder für den nächsten Jet spart (Bodentruppen nachziehen) |

### Kampfhubschrauber im Einsatz

> Kampfhubschrauber im Einsatz (Paket „Hubschrauber im Gefecht“, combat.js gunshipOps): Luftnahunterstützung vom Heliport aus

| Konstante | Wert | Bedeutung |
|---|---|---|
| `GUN_EVERY` | 4 | s zwischen zwei Einsatzentscheidungen |
| `GUN_HP` | 0,5 | unter diesem Anteil der Trefferpunkte landet er am Heliport (Reparatur) |
| `GUN_HP_BACK` | 0,9 | und startet erst ab diesem Anteil wieder |
| `GUN_FUEL` | 0,9 | startet erst mit so viel Treibstoff (Anteil) |
| `GUN_AMMO` | 0,25 | startet erst ab diesem Munitionsanteil (verhindert Leer-Start-Schleife nach leer geschossenen Waffen) |
| `GUN_MIN` | 200 | Geldwert der gegnerischen Gruppe mit Kontakt zu eigenen Truppen, ab dem er startet (Paket „KI-Heliports und Kampfhubschrauber“, vorher 300) |
| `GUN_REACH` | 0,45 | Einsatzradius vom Heliport: Anteil seiner Reichweite (Tempo × Flugzeit = Treibstoff ÷ Verbrauch), deckt auch ferne Eroberungsflaggen (vorher 0,4) |
| `GUN_AA_MARGIN` | 100 | px über die Reichweite gesehener reiner Flugabwehr (Flak, SAM, Gepard, Fliegerfaust) hinaus: Ziele darin greift er nicht an |
| `GUN_HOME_R` | 600 | px: Gegner so nah an eigenen Gebäuden (FOB, Stadt) gelten als Kontakt, auch ohne eigene Truppen daneben |
| `GUN_CHASE` | 800 | px: in der Luft ohne Ziel greift er die nächste Gruppe so nah an, sonst landet er |

### Luftschlag der KI

> Luftschlag der KI (Paket „Aufklären und Luftschlag“, combat.js strikeTarget): Jets mit Bodenwaffen greifen gesehene Gruppen an und landen danach

| Konstante | Wert | Bedeutung |
|---|---|---|
| `STRIKE_EVERY` | 20 | s zwischen zwei Luftschlägen |
| `STRIKE_MIN` | 450 | Geldwert der Gegner um das Ziel, ab dem sich ein Luftschlag lohnt (Paket „KI-Luftschläge und Kerosin“, vorher 800) |
| `STRIKE_CLUSTER_R` | 320 | px: gesehene Gegner so nah am Ziel zählen zu seinem Wert (Gruppe; vorher 180) |
| `STRIKE_CONTACT_R` | 500 | px: stehen eigene Bodeneinheiten so nah am Ziel, gilt es als Feindkontakt |
| `STRIKE_CONTACT_MUL` | 1,5 | Wert eines Ziels mit Feindkontakt mal so viel (eigene Truppen entlasten) |
| `STRIKE_AA_MARGIN` | 150 | px über die Reichweite gesehener Flugabwehr hinaus: Ziele darin greift sie nicht aus der Luft an |
| `STRIKE_AIR_MIN` | 1000 | Geldwert eines feindlichen Luftziels, ab dem Mehrzweckjets einen verfügbaren Boden-Luftschlag dafür zurückstellen (Drohne/Späher/FPV lenken nicht ab) |
| `RECON_FOBS` | 2 | so viele gesehene gegnerische FOBs überfliegt die U-2 reihum mit Zone und Hauptstadt |
| `STRIKE_AA_DMG` | 20 | Schaden je Treffer gegen Flugzeuge, ab dem eine Waffe als Flugabwehr gilt (MG zählt nicht) |
| `JET_QUEUE` | 2 | so viele F-16 höchstens in der Warteschlange eines Fliegerhorsts |

### Eroberung

> Eroberung (js/ai/army/conquest.js, PRD §7 „Eroberung“): Flaggen als Angriffsziele, jeder gegen jeden

| Konstante | Wert | Bedeutung |
|---|---|---|
| `CQ_HOLD` | 2 | so viele Einheiten bleiben als Wache an einer eingenommenen Flagge, der Rest zieht zur nächsten |
| `CQ_EVERY` | 6 | s zwischen zwei Marschbefehlen an dieselbe Flaggengruppe |
| `CQ_LEADER` | 1500 | px, um die eine Flagge des führenden Gegners näher wirkt (der Führende wird gezielt angegriffen) |
| `CQ_NEUTRAL` | 1000 | px, um die eine neutrale Flagge näher wirkt (leichte Beute zuerst) |
| `CQ_GUARD` | 220 | px Zuschlag je gegnerischer Einheit im Gebiet (stark besetzte Flaggen später) |
| `CQ_SPAWN_EVERY` | 15 | s, so oft wählt die KI die Flagge, an der neue Einheiten erscheinen (nicht auf Leicht) |
| `CQ_TAKEN_MALUS` | 2 | Vielfaches der Zonengröße: eine Flagge, die eine andere Gruppe schon anfliegt, wirkt so viel weiter weg (verteilen) |
| `CQ_CONTACT` | 300 | px: Kontaktradius; wer im Gebiet ohne Gegner in diesem Umkreis steht, rückt auf sie zu |
| `CQ_MAST_SHARE` | 0,35 | Anteil der Zonengröße: wer weiter als das vom Fahnenmast der Flagge steht, rückt zum Einnehmen heran |
| `CQ_DEFEND` | 3000 | px, um die eine umkämpfte oder verlierende eigene Flagge näher wirkt (höchste Dringlichkeit) |
| `CQ_DEFEND_LOSS` | 1500 | px Zusatz-Bonus je verlorenem Anteil am eigenen Flaggenbalken (1 − f.p) |
| `CQ_DEFEND_R` | 2,5 | Vielfaches der Zonengröße: Reserven in diesem Umkreis rücken zur Verteidigung einer bedrohten eigenen Flagge aus |
| `CQ_DEFEND_MIN` | 2 | Mindestzahl freier Reserven für einen Entsatzangriff auf eine umkämpfte eigene Flagge |
| `CQ_DEFEND_URGENT` | 0,7 | Balkenstand einer eigenen Flagge, unter dem auch einzelne nahe Reserven sofort zum Entsatz ausrücken |
| `CQ_STAGE_R` | 1,15 | Vielfaches der Zonengröße: Reserven so nah am Sammelpunkt zählen zur gemeinsamen Einsatzgruppe |
| `CQ_RALLY_EVERY` | 8 | s zwischen zwei Sammelbefehlen an ferne Reserven Richtung Sammelpunkt |
| `CQ_GROUP_MIN` | 5 | Mindestzahl Einheiten einer gebündelten Einsatzgruppe gegen eine besetzte oder feindliche Flagge |
| `CQ_TIMEOUT_MIN` | 3 | Mindestzahl Einheiten nach Ablauf der Geduld (CQ_PATIENCE), damit kleine Reste nicht ewig warten |
| `CQ_WAVE_SHARE` | 0,65 | Anteil von attackStrength als Mindestwert einer Einsatzgruppe in der Eroberung |
| `CQ_ODDS` | 1,2 | Verhältnis zur geschätzten Gegnerstärke im Zielgebiet (wie WAVE_ODDS) |
| `CQ_PATIENCE` | 90 | s ohne gebündelten Angriff, bis die geforderte Stärke auf CQ_PATIENCE_MIN sinkt |
| `CQ_PATIENCE_MIN` | 0,45 | Untergrenze des Geduld-Faktors in der Eroberung |
| `CQ_SNATCH_MIN` | 3 | Mindestzahl Einheiten für einen schnellen Vorstoß auf eine unverteidigte neutrale Flagge |
| `CQ_SNATCH_MAX` | 4 | Höchstzahl Einheiten eines schnellen Vorstoßes auf eine unverteidigte neutrale Flagge (sofern genug Reserven bleiben) |
| `CQ_FOB_ENEMY_R` | 900 | px: lokaler Prüfkreis für sichtbare Gegner um einen Zonen-FOB-Bauplatz in der Eroberung |
| `CLUSTER_R` | 650 | px: Umkreis für die größte Kampfgruppe (mainCluster: Kommandeur, Begleiter und Versorger folgen dem Hauptgefecht) |

### Deckung

> Deckung (Paket „Deckung“, js/ai/army/cover.js, PRD §10): Infanterie gräbt sich in der Zone mit Sandsack-Stellungen ein und besetzt sie

| Konstante | Wert | Bedeutung |
|---|---|---|
| `FIELD_EVERY` | 8 | s zwischen zwei Bauaufträgen für Sandsack-Stellungen |
| `FIELD_MAX` | 12 | so viele eigene Sandsack-Stellungen hält die KI höchstens (alle Teile der Karte zusammen) |
| `FIELD_R` | 220 | px: steht im Umkreis einer untätigen Infanterie in der Zone keine eigene Stellung, baut sie eine |
| `FIELD_AHEAD` | 48 | px: so weit vor dem Bauer, Richtung Feind, entsteht die Stellung |
| `FIELD_TRIES` | 5 | so viele Plätze (gefächert um die Feindrichtung) probiert sie, wenn der erste belegt ist |
| `FIELD_FAN` | 0,6 | Bogenmaß zwischen zwei probierten Richtungen |
| `FIELD_FOE_R` | 1500 | px: der nächste gesehene Gegner bestimmt die Feindrichtung, sonst die Richtung weg von der Hauptstadt |
| `COVER_EVERY` | 4 | s zwischen zwei Befehlen „in die Stellung“ |
| `COVER_R` | 180 | px: untätige Infanterie so nah an einer freien eigenen Stellung geht hinein |
| `COVER_SEATS` | 2 | so viele Soldaten passen in eine Sandsack-Stellung |
| `COVER_SEAT_R` | 16 | px um die Mitte: wer so nah steht, sitzt schon in der Stellung |
| `COVER_SEAT_OFF` | 10 | px: zwei Plätze links und rechts der Mitte, entlang der Längsseite |

### Einheiten-Mikro

> Einheiten-Mikro (Paket „KI-Einheiten-Mikro“, js/ai/army/combat.js / produce.js): Scharfschützen, HP-Rückzug, Räumen, Fokusfeuer

| Konstante | Wert | Bedeutung |
|---|---|---|
| `SNIPER_BEHIND` | 160 | px: Scharfschützen halten so weit hinter der Frontlinie (überwachen aus sicherer Entfernung) |
| `SNIPER_HIGH_R` | 140 | px: Suchradius für eine Kuppe (Höhenvorteil) an der Scharfschützen-Stellung |
| `SNIPER_NEAR` | 120 | px: steht der Scharfschütze so nah an seiner Stellung, legt er sich hin statt neu zu laufen |
| `SNIPER_DANGER` | 220 | px: sichtbare gegnerische Bodeneinheiten so nah lösen ein Ausweichen des Scharfschützen aus |
| `SNIPER_RETREAT_STEP` | 240 | px: Ausweichstrecke eines bedrängten Scharfschützen Richtung eigene Basis |
| `SNIPER_EVERY` | 5 | s zwischen zwei Stellungswechseln eines Scharfschützen |
| `SNIPER_FLEE_EVERY` | 2 | s zwischen zwei Ausweichbefehlen eines bedrängten Scharfschützen |
| `RETREAT_HP_VEH` | `tank`, `tank2`, `pzh`, `mlrs`, `gepard`, `ifv` | teure Fahrzeuge, die bei schwerem Schaden zur Reparatur abziehen |
| `RETREAT_HP` | 0,35 | Anteil maxHp, unter dem teure Fahrzeuge zur Reparatur (Bergepanzer / Fabrikhalle / FOB) abziehen |
| `RETREAT_INF_HP` | 0,35 | Anteil maxHp, unter dem verwundete Infanterie zu Sanitäter oder Krankenhaus abzieht |
| `RETREAT_HP_BACK` | 0,75 | Anteil maxHp, ab dem reparierte Fahrzeuge bzw. geheilte Infanterie wieder ins Gefecht zurückkehren |
| `RETREAT_REPAIR_NEAR` | 120 | px: Abstand zu Bergepanzer, Fabrikhalle, Sanitäter oder Krankenhaus, ab dem kein neuer Rückzugsbefehl nötig ist |
| `UNGARRISON_HP` | 0,25 | Anteil maxHp, unter dem beschossene eigene Häuser und Türme geräumt werden (schützt vor Einsturzschaden) |
| `UNGARRISON_HIT_RECENT` | 6 | s: ein Treffer innerhalb dieser Zeit gilt als aktiver Beschuss für die Räumung |
| `UNGARRISON_SAFE_R` | 1200 | px: Mindestabstand zu sichtbaren Gegnern, ab dem ein eigenes Haus im Hinterland der Eroberung als sicher gilt |
| `UNGARRISON_REAR_DIST` | 1,4 | Vielfaches der Flaggengröße: Mindestabstand zu fremden/umkämpften Flaggen, damit eine Flagge als Hinterland zählt |
| `FOCUS_TYPES` | `commander`, `fobTruck`, `pzh`, `mlrs` | Hochwertziele für gezieltes Fokusfeuer in Prioritätsreihenfolge |
| `FOCUS_EVERY` | 4 | s zwischen zwei Fokusfeuer-Prüfungen |
| `FOCUS_RANGE` | 450 | px: Umkreis um ein Hochwertziel, in dem nahe freie/vorrückende Einheiten zum Fokusfeuer herangezogen werden |
| `FOCUS_MAX` | 4 | höchstens so viele Einheiten erhalten gleichzeitig einen gezielten Angriffsbefehl auf dasselbe Hochwertziel |
| `FOCUS_HOUSE_RANGE` | 450 | px: Umkreis um ein vom Gegner besetztes Haus für Flammenwerfer und schwere Anti-Gebäude-Einheiten |
| `FOCUS_HOUSE_MAX` | 3 | höchstens so viele Spezialisten greifen gleichzeitig dasselbe besetzte Haus gezielt an |
| `FOCUS_STRUCT_DMG` | 60 | Mindest-Gebäudeschaden einer Waffe (damage.struct), ab dem eine Einheit als schwere Anti-Gebäude-Einheit zählt |

### Forschungs-Fähigkeiten

> Forschungs-Fähigkeiten (Paket „KI-Fähigkeiten“, combat.js useAbilities / popSmoke, Normal und Schwer): Nebelwerfer (log5) und Minenleger (log7)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `SMOKE_VEH_TYPES` | `tank`, `tank2`, `ifv`, `pzh`, `gepard`, `sam` | Bodenfahrzeuge, die bei Beschuss oder Rückzug Nebelwerfer zünden |
| `SMOKE_HIT_WINDOW` | 4 | s: Treffer innerhalb dieser Zeit zählen als aktiver Beschuss (u.lastHitTime > g.time - SMOKE_HIT_WINDOW) |
| `SMOKE_HP` | 0,75 | Anteil der Trefferpunkte, unter dem ein Fahrzeug oder Hubschrauber unter aktivem Beschuss Nebel wirft |
| `SMOKE_CLOSE_R` | 420 | px: Nahkontakt-Radius für schweres gegnerisches Feuer (Nebel sofort, auch über SMOKE_HP) |
| `SMOKE_HEAVY_FOES` | 3 | sichtbare bewaffnete Gegner innerhalb SMOKE_CLOSE_R, ab denen sofort Nebel geworfen wird |
| `ENG_MINE_FOB_R` | 650 | px: Umkreis einer vorderen FOB, in dem ein untätiges Baufahrzeug eine Forschungs-Mine legt |
| `ENG_MINE_ROAD_R` | 120 | px: Abstand zu einer Straßenzufahrt Richtung Zone/Gegner, ab dem ein untätiges Baufahrzeug eine Mine legt |
| `ENG_MINE_HOME_CLEAR` | 360 | px: Mindestabstand zur eigenen Hauptstadt, damit Baufahrzeuge den Basisausgang nicht vermienen |
| `ENG_MINE_SPACE` | 80 | px: Mindestabstand zu eigenen Forschungs-Minen (game.mines), gegen doppeltes Legen an derselben Stelle |
| `ENG_MINE_EVERY` | 15 | s: Drosselung je Baufahrzeug zwischen zwei Minenbefehlen (zusätzlich zur Fähigkeits-Abklingzeit) |

### Truppentransport

> Truppentransport (Paket „KI-Truppentransport“, js/ai/army/transport.js): mechanisierte Infanterie (IFV), Hubschrauber-Luftlandung und Fallschirmjäger (C-130)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `MECH_INF_TYPES` | `flamer`, `at`, `rifleman` | Infanteriearten für mechanisierten Transport, Hubschrauber-Luftlandung und Fallschirmjäger (Prioritätsreihenfolge) |
| `MECH_MIN_DIST` | 1800 | px: Mindestabstand zum Ziel einer Welle oder eines Überfalls, ab dem Infanterie in IFVs aufsitzt |
| `MECH_BOARD_R` | 450 | px: Suchradius um einen freien IFV nach aufzusitzender Infanterie derselben Gruppe |
| `MECH_MIN_RIDERS` | 2 | Mindestzahl Infanteristen je IFV, damit sich das Aufsitzen lohnt |
| `MECH_BOARD_HP` | 0,6 | Anteil maxHp, ab dem ein IFV neue Passagiere aufnimmt |
| `MECH_DISMOUNT_DIST` | 400 | px: sicherer Absitzabstand vor dem Ziel oder einem vom Gegner besetzten Haus |
| `MECH_HOUSE_R` | 450 | px: Umkreis um das Ziel zur Prüfung auf sichtbare feindlich besetzte Häuser für den Absitzpunkt |
| `MECH_DISMOUNT_TRIGGER` | 450 | px: Abstand zum Ziel, ab dem ein beladener IFV spätestens absitzt |
| `MECH_ARRIVE_R` | 80 | px: Abstand zum Absitzpunkt, ab dem ein beladener IFV absitzt |
| `MECH_CONTACT_DISMOUNT` | 350 | px: sichtbare bewaffnete Bodengegner so nah an einem beladenen IFV lösen sofortiges Absitzen aus |
| `MECH_EMERGENCY_HP` | 0,45 | Anteil maxHp, unter dem ein beladener IFV sofort absitzt (schützt Passagiere vor Verlust) |
| `HELI_ASSAULT_EVERY` | 90 | s Pause zwischen zwei Hubschrauber-Luftlandungen (Schwer) |
| `HELI_ASSAULT_EVERY_NORMAL` | 150 | s Pause zwischen zwei Hubschrauber-Luftlandungen (Normal) |
| `HELI_ASSAULT_ARMY` | 8 | Mindestzahl eigener Kampfeinheiten für eine Hubschrauber-Luftlandung |
| `HELI_ASSAULT_HP` | 0,7 | Anteil maxHp, ab dem ein Transporthubschrauber für Luftlandungen startet |
| `HELI_ASSAULT_FUEL` | 0,65 | Treibstoffanteil, ab dem ein Transporthubschrauber für Luftlandungen startet |
| `HELI_ASSAULT_REACH` | 0,42 | Anteil der Flugreichweite als maximaler Einsatzradius für Hubschrauber-Luftlandungen |
| `HELI_BOARD_R` | 900 | px: Suchradius um Transporthubschrauber bzw. Hauptstadt für die Luftlandegruppe |
| `HELI_MIN_SQUAD` | 3 | Mindestzahl Infanteristen für eine Hubschrauber-Luftlandung |
| `HELI_MAX_SQUAD` | 5 | Höchstzahl Infanteristen je Hubschrauber-Luftlandung (begrenzt auf seats) |
| `HELI_AA_MARGIN` | 150 | px über die Reichweite gesehener Flugabwehr hinaus: dort landet der Transporthubschrauber nicht |
| `HELI_LZ_SAFE_R` | 350 | px: Umkreis um die Hubschrauber-Landezone ohne sichtbare bewaffnete Bodengegner |
| `HELI_MAX_GUARDS` | 1 | höchstens so viele gegnerische Einheiten an einer Flagge für eine Hubschrauber-Luftlandung |
| `HELI_FLANK_OFFSET` | 700 | px: seitlicher Abstand einer Flankenkuppe von der Zonenmitte für klassische Luftlandungen |
| `HELI_FLANK_HIGH_R` | 240 | px: Suchradius nach einer Kuppe am klassischen Luftlandepunkt |
| `HELI_EMERGENCY_HP` | 0,4 | Anteil maxHp, unter dem ein beladener Transporthubschrauber sofort absetzt |
| `PARA_MIN_ARMY` | 14 | Mindestzahl eigener Kampfeinheiten für C-130-Fallschirmjäger (Schwer Spätspiel) |
| `PARA_MIN_SQUAD` | 4 | Mindestzahl Infanteristen für einen Fallschirmabsprung aus der C-130 |
| `PARA_MAX_SQUAD` | 8 | Höchstzahl Infanteristen je Fallschirmabsprung (begrenzt auf seats) |
| `PARA_BOARD_R` | 1400 | px: Suchradius um die abgestellte C-130 am Fliegerhorst für Fallschirmjäger |
| `PARA_AA_MARGIN` | 220 | px über die Reichweite gesehener Flugabwehr hinaus: dort springen Fallschirmjäger nicht ab |
| `PARA_LZ_SAFE_R` | 400 | px: Umkreis um den Absprungpunkt ohne sichtbare bewaffnete Bodengegner |
| `PARA_FOB_FLANK` | 500 | px: Flankenabstand hinter/neben einer gemerkten gegnerischen FOB für den Absprung |
| `PARA_ZONE_BEHIND` | 0,75 | Anteil des Zonenradius hinter der Konfliktzone Richtung Gegner für klassische Absprünge |
| `BOARD_TIMEOUT` | 25 | s: Höchstzeit im Befehl „board“, bevor Einsteiger abgebrochen bzw. beladene Transporter losgeschickt werden |
| `TRANSPORT_MAX_HOLD` | 90 | s: Höchstzeit, die Passagiere in einem Transporter sitzen, bevor zwangsweise abgesetzt wird |

### Hot Zone und Bohrer

> Hot Zone und Bohrer (Paket „KI-Hot-Zone“, Klassisch, combat.js army / build.js buildDrill & manageDrills / logistics.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `HOT_HIGH_SHARE` | 0,5 | Anteil von game.hot.r: Suchradius für eine Kuppe in der Hot Zone (bleibt sicher im Bonus-Kreis) |
| `HOT_HOLD_SHARE` | 0,4 | Anteil der freien Zonenverteidiger, die bei gegnerfreier/verstreuter Zone in die Hot Zone rücken |
| `HOT_HOLD_MIN` | 2 | Mindestzahl eigener Kampfeinheiten, die die Hot Zone halten sollen (sofern genug frei sind) |
| `HOT_HOLD_EVERY` | 6 | s zwischen zwei Verschiebebefehlen freier Zonenverteidiger in die wandernde Hot Zone |
| `HOT_INSIDE_SHARE` | 0,85 | Anteil von game.hot.r: Einheiten weiter außen rücken der wandernden Hot Zone nach |
| `HOT_SCATTER_FOES` | 3 | sichtbare Gegner in der Zone (außerhalb der Hot Zone), bis zu denen sie als verstreut gelten und ein Teil die Hot Zone besetzt |
| `HOT_SCATTER_DIST` | 450 | px: mittlere Gegner-Streuung in der Zone, ab der Gegner als verstreut gelten |
| `DRILL_MAX` | 1 | höchstens so viele Bohrer baut die KI (an der Zonen-FOB, Normal und Schwer, Klassisch) |
| `DRILL_BM_MIN` | 250 | Baumaterial im Lager der Zonen-FOB, ab dem die KI einen Bohrer baut (150 Preis + Puffer) |
| `DRILL_FUEL_MIN` | 80 | Treibstoff im Lager der Zonen-FOB, ab dem die KI einen Bohrer baut |
| `DRILL_ACTIVATE_FUEL` | 90 | Treibstoff-Puffer der versorgenden FOB, ab dem ein bereiter Bohrer gestartet wird |
| `DRILL_WANT_FUEL` | 100 | zusätzlicher Treibstoff-Sollbestand einer FOB mit Bohrer (Pendler liefern nach) |
| `DRILL_GUARD_R` | 600 | px: Umkreis der versorgenden FOB für eigene/gegnerische Bodentruppen bei der Bohrer-Aktivierung |
| `DRILL_MIN_GUARDS` | 2 | Mindestzahl eigener Bodeneinheiten nahe der Zonen-FOB, um den Bohrer bei umkämpfter Zone zu starten |
| `DRILL_CONTEST_RATIO` | 0,5 | Mindestverhältnis eigene zu sichtbaren gegnerischen Bodeneinheiten nahe der FOB für die Aktivierung |

### Phalanx CIWS

> Phalanx CIWS (Paket „KI-Phalanx und Feldstellungen“, build.js buildDefense / logistics.js, Normal und Schwer)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `PHALANX_MAX` | 1 | höchstens so viele Phalanx-Geschütze je Team (hohe Munitions- und Geld-Betriebskosten) |
| `PHALANX_THREAT_UNITS` | `pzh`, `mlrs`, `mortarteam`, `gunship` | gegnerische indirekte Artillerie und Kampfhubschrauber als Phalanx-Auslöser |
| `PHALANX_THREAT_BLDGS` | `mortar` | gegnerische indirekte Verteidigungsgebäude als Phalanx-Auslöser |
| `PHALANX_HIT_WINDOW` | 60 | s: Granaten- oder Lufttreffer an einer FOB innerhalb dieser Zeit lösen Phalanx aus |
| `PHALANX_MONEY_RESERVE` | 1000 | Geld, das nach dem Bau einer Phalanx übrig bleiben muss (schützt Wirtschaft und Feuerstoß-Unterhalt) |
| `PHALANX_BM_RESERVE` | 100 | Baumaterial-Reserve, die nach dem Bau im zahlenden FOB-Lager verbleiben muss |
| `PHALANX_MUN_RESERVE` | 100 | Munitions-Reserve, die nach dem Bau im zahlenden FOB-Lager verbleiben muss (sofort feuerbereit) |
| `PHALANX_WANT_MUN` | 150 | zusätzlicher Munitions-Sollbestand einer FOB mit Phalanx (Pendler halten Vorrat hoch) |

### Baufahrzeug-Barrieren und Sandsacklinien

> Baufahrzeug-Barrieren und Sandsacklinien (Paket „KI-Phalanx und Feldstellungen“, cover.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `ENG_FIELD_EVERY` | 15 | s zwischen zwei Bauaufträgen für Baufahrzeug-Barrieren (hesco / jersey) |
| `ENG_FIELD_MAX` | 12 | höchstens so viele eigene Hesco-/Jersey-Kacheln insgesamt je Team |
| `ENG_FIELD_LEN` | 3 | Kacheln je Baufahrzeug-Barriere (kurze Sperre quer zur Feindrichtung) |
| `ENG_FIELD_BM_MIN` | 450 | Baumaterial-Überschuss einer vorderen FOB, ab dem untätige Baufahrzeuge Barrieren bauen |
| `ENG_FIELD_FOB_DIST` | 260 | px Abstand einer FOB-Barriere vor der vorderen FOB Richtung Feind (außerhalb FORT_CLEAR, im Bauradius) |
| `ENG_FIELD_CHOKE_DIST` | 180 | px Abstand einer Sperre vor einem umkämpften Engpass bzw. einer Flagge Richtung Feind |
| `ENG_FIELD_SPACE` | 160 | px Mindestabstand zu bestehenden eigenen Barrieren (hesco / jersey) |
| `ENG_FIELD_HOME_CLEAR` | 360 | px Mindestabstand zur eigenen Hauptstadt (Basisausgang bleibt frei) |
| `ENG_FIELD_ROAD_CLEAR` | 48 | px Abstand zu eigenen Stadtstraßen, damit Versorgungswege frei bleiben |
| `ENG_FIELD_SUPPLY_CLEAR` | 110 | px Abstand zur direkten Nachschublinie zwischen Hauptstadt und eigenen FOBs |
| `ENG_FIELD_ROAD_SCAN` | 420 | px Suchradius ab einer vorderen FOB nach einer gegnerseitigen Straßenzufahrt als Engpass |
| `SANDBAG_LINE_INF` | 2 | untätige Infanteristen im Kampfgebiet, ab denen Schützen kurze Sandsacklinien anlegen |
| `SANDBAG_LINE_LEN` | 3 | Kacheln je kurze Sandsacklinie der Infanterie |
| `SANDBAG_LINE_MAX` | 12 | höchstens so viele eigene Sandsackwall-Kacheln (sandbag) je Team |

### Pioniertechnik und Straßenkrieg

> Pioniertechnik und Straßenkrieg (Paket „KI-Pioniertechnik und Straßenkrieg“, build.js / combat.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `BRIDGELAYER_EVERY` | 12 | s zwischen zwei Prüfungen für Brückenleger-Ausbildung und Behelfsbrücken (Flusskarten, Normal & Schwer) |
| `BRIDGELAYER_MAX` | 1 | höchstens so viele Brückenleger gleichzeitig (Fabrikhalle) |
| `BRIDGELAYER_RESERVE` | 250 | Geld, das nach dem Kauf eines Brückenlegers übrig bleiben soll |
| `BRIDGELAYER_AXIS_R` | 900 | px: Höchstabstand einer zerstörten Brücke zur Angriffsachse (Hauptstadt → Zone/Gegner) |
| `BRIDGELAYER_ZONE_PAD` | 600 | px über den Zonenradius hinaus: zerstörte Brücken so nah an der Zone gelten als Schlüsselbrücken |
| `BRIDGELAYER_CONTEST_R` | 550 | px: sichtbare bewaffnete Gegner so nah an einer zerstörten Brücke machen den Wiederaufbau unsicher |
| `BRIDGELAYER_FAR_DIST` | 1800 | px: ab diesem Abstand von der Hauptstadt gilt eine zerstörte Brücke als fern (Umgehungsbrücke sinnvoll) |
| `BRIDGELAYER_SEARCH_R` | 640 | px: Suchradius um eine zerstörte Schlüsselbrücke nach einer freien Flusszelle am Ufer |
| `BRIDGELAYER_FLANK_MIN` | 128 | px: Mindestversatz einer Flanken-Behelfsbrücke abseits einer umkämpften zerstörten Brücke |
| `BRIDGELAYER_FLANK_PEN` | 400 | px: Malus für Flusszellen näher als BRIDGELAYER_FLANK_MIN an einer zerstörten Brücke |
| `BRIDGELAYER_SAFE_R` | 360 | px: kein Brückenlegen, solange sichtbare bewaffnete Gegner so nah an der Flusszelle stehen |
| `ROAD_SHELL_EVERY` | 12 | s zwischen zwei Prüfungen auf gegnerische Stadtstraßen für Artillerie-Beschuss (Schwer) |
| `ROAD_SHELL_ARTY_TYPES` | `pzh`, `mlrs` | Artillerie-Einheiten, die ohne dringende Kampfziele gegnerische Stadtstraßen beschießen |
| `ROAD_SHELL_HQ_R` | 1400 | px: Umkreis um die gegnerische Hauptstadt, in dem Straßen als wichtige Versorgungsadern gelten |
| `ROAD_SHELL_WORK_BONUS` | 40 | Punkte: Bonus für eine gegnerische Straßenzelle direkt neben einem Werk, Bahnhof, Lagerhalle oder Ausbilder |
| `ROAD_SHELL_HUB_BONUS` | 15 | Punkte: Bonus für eine gegnerische Straßenzelle mit mindestens 2 Straßen-Nachbarn (Knotenpunkt) |
| `ROAD_SHELL_HQ_BONUS` | 30 | Punkte: Höchstbonus für Nähe zur gegnerischen Hauptstadt (nimmt linear bis ROAD_SHELL_HQ_R ab) |
| `ROAD_SHELL_SAFE_R` | 500 | px: Umkreis um eine gegnerische Straßenzelle ohne sichtbare Kampfeinheiten für einen Straßen-Überfall |
| `PROP_FIRE_EVERY` | 6 | s zwischen zwei Prüfungen auf gegnerische Feldstellungen (attackProp, Normal & Schwer) |
| `PROP_FIRE_KINDS` | `sandbag_nest`, `hesco`, `jersey` | gegnerische Feldstellungen, die Panzer und Artillerie gezielt räumen |
| `PROP_FIRE_UNITS` | `tank`, `tank2`, `pzh`, `mlrs` | Einheitenarten, die gegnerische Feldstellungen gezielt beschießen |
| `PROP_FIRE_INF_R` | 96 | px: sichtbare gegnerische Infanterie so nah an einer Feldstellung gilt als gedeckt |
| `PROP_FIRE_VEH_R` | 380 | px: eigene Bodenfahrzeuge so nah an einer blockierenden gegnerischen Barriere lösen Räumbeschuss aus |
| `PROP_FIRE_RANGE` | 420 | px: Suchradius für nahe Panzer um eine gesichtete gegnerische Feldstellung |
| `PROP_FIRE_MAX` | 2 | höchstens so viele Einheiten erhalten gleichzeitig attackProp auf dieselbe Feldstellung |
| `EXCAV_EVERY` | 15 | s zwischen zwei Prüfungen für Bagger-Ausbildung und Räumaufträge (dig, Normal & Schwer) |
| `EXCAV_MAX` | 1 | höchstens so viele Bagger gleichzeitig (Fabrikhalle) |
| `EXCAV_RESERVE` | 300 | Geld, das nach dem Kauf eines Baggers übrig bleiben soll |
| `EXCAV_SAFE_R` | 450 | px: kein Baggern, solange sichtbare bewaffnete Gegner so nah an der zu räumenden Zelle stehen |

### ---- Strategieebene

> ---- Strategieebene (Paket AISTR, js/ai/strategy.js, docs/superpowers/specs/frontline6-aistr.md) -------------------------
> Die KI wählt ein Strategieziel (ausbauen, Wirtschaft, Forschung, Luft, Angriff, verteidigen); es setzt Prioritäten (Faktoren),
> die die Fachmodule an ihren Schwellen lesen. Leicht und Schwer nutzen die Strategie nicht (alle Faktoren 1, Verhalten wie vor AISTR).

| Konstante | Wert | Bedeutung |
|---|---|---|
| `STRAT_DIFFS` | `normal` | Schwierigkeiten mit Strategieebene und Persönlichkeit (Schwer ohne: in KI-gegen-KI-Duellen schwächer bzw. nicht nachweisbar stärker, Prüfnachweise AISTR und STYLE) |
| `STRAT_EVERY` | 20 | s Spielzeit zwischen zwei Neubewertungen (je Team versetzt um den Bruchteil team / Teamzahl) |
| `STRAT_HOLD` | 45 | s: so lange gilt ein Ziel mindestens (Verteidigen darf es früher ablösen) |
| `STRAT_MARGIN` | 0,15 | ein neues Ziel braucht so viel mehr Punkte als das aktuelle (Hysterese) |
| `STRAT_JITTER` | 0,02 | höchstens so viel Zufall (this.rng) auf jede Punktzahl: Gleichstände lösen sich je Seed verschieden |
| `STRAT_START` | `expand` | Startziel und Standard für Spielstände vor AISTR |
| `STRAT_PRIO_MIN` | 0,5 | Faktoren werden auf STRAT_PRIO_MIN … STRAT_PRIO_MAX begrenzt |
| `STRAT_PRIO_MAX` | 2 | obere Grenze der Faktoren |

### Merkmale

> Merkmale (0 … 1) der Lage, nur aus eigener Sicht und öffentlichen Daten (Zone, Flaggen, Spielzeit):

| Konstante | Wert | Bedeutung |
|---|---|---|
| `STRAT_EARLY` | 300 | s: bis dahin zählt „früh“ (fällt linear von 1 auf 0) |
| `STRAT_RICH` | 1500 | Geld, ab dem die Kasse als voll gilt (Merkmal rich = 1) |
| `STRAT_TECH_EVERY` | 120 | s Spielzeit je Forschung, die die KI „im Plan“ hält (Merkmal techGap) |
| `STRAT_CITY_PER_S` | 0,5 | Stadtzellen je s Spielzeit, die die KI „im Plan“ hält (Merkmal cityGap) |
| `STRAT_AIR_ARMOR` | 3000 | Wert gesehener gegnerischer Fahrzeuge, ab dem sich die Luftwaffe voll lohnt (Merkmal airUse) |
| `STRAT_AIR_AA` | 4 | so viele gesichtete gegnerische Flugabwehrstellungen heben airUse ganz auf |
| `STRAT_STRONG` | 2,5 | eigene Stärke ÷ (Wellenstärke + Gegnerstärke), ab der die KI als „stark“ gilt (strong = 1; ab 0,5 über 0) |

### Je Ziel

> Je Ziel (Profil default): w = Gewichte der Merkmale (Punkte = base + Summe Gewicht × Merkmal), p = Faktoren der Prioritäten.
> Fehlt ein Faktor, gilt 1 (Verhalten vor AISTR). Es lesen: attack waveNeed/conquestArmy (Wellenstärke ÷ f), reserve army (Reserve × f),
> fob expand (> 1: eine FOB mehr; < 1: nicht auf das FOB-Fahrzeug sparen), defense fortify (Festung ab fort.from ÷ f),
> research research (Start und Reserve ÷ f), air gunships/jets (Sparbeginn ÷ f, Sparzeit × f), city Stadt-KI-Takt (÷ f),
> train produce (lange Warteschlange ab QUEUE_RICH ÷ f). STYLE liefert weitere Profile als solche Sätze.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `STRAT_EXPAND` | w (base 0,2, fobGap 1, early 0,4, alarm -1), p (fob 1,5) | ausbauen: FOBs zuerst |
| `STRAT_ECONOMY` | w (base 0,2, cityGap 0,8, strong 0,3, alarm -1), p (city 1,5, train 0,8, attack 0,85) | Wirtschaft: Stadt zuerst |
| `STRAT_TECH` | w (base 0, techGap 0,4, rich 0,8, alarm -1), p (research 1,15) | Forschung früher, vor allem mit voller Kasse |
| `STRAT_AIR` | w (base 0, airUse 1, rich 0,2, alarm -0,5), p (air 1,5, train 0,9) | Luft: länger auf Jets sparen |
| `STRAT_ATTACK` | w (base 0,1, strong 1, lostZone 0,2, early -0,3), p (attack 1,1) | Angriff: Wellen früher |
| `STRAT_DEFEND` | w (base 0, alarm 1,5, weak 0,4, lostZone 0,2), p (reserve 1,5, defense 1,5) | verteidigen |

### ---- KI-Persönlichkeiten

> ---- KI-Persönlichkeiten (Paket STYLE, js/ai/strategy.js) --------------------------------------------------------------
> Jede KI mit Strategieebene (STRAT_DIFFS) bekommt zu Partiebeginn eine Persönlichkeit, gezogen mit game.rng (je Seed gleich), getrennt
> von der Schwierigkeit und dem Spieler nicht angezeigt (Daniel, AISTR). Eine Persönlichkeit ist ein Gewichtssatz über dem Profil default:
> je Ziel ersetzt sie einzelne Gewichte (w) und Faktoren (p); `all` sind Faktoren, die in jedem Ziel zusätzlich gelten (multipliziert,
> danach auf STRAT_PRIO_MIN … STRAT_PRIO_MAX begrenzt). Faktor `fleet` (nur hier): Zahl der Jets und Kampfhubschrauber × f (gerundet).
> `first`: Einheiten, die die Forschung vor UNLOCK_ORDER freischaltet (in dieser Reihenfolge).

| Konstante | Wert | Bedeutung |
|---|---|---|
| `STYLE_KEYS` | `aggressor`, `defender`, `economist`, `technologist`, `airforce`, `opportunist` | Reihenfolge der Ziehung (nie umsortieren: ändert die Partien) |
| `STYLE_AGGRESSOR` | attack (w (base 0,5, strong 1,3, early 0)), defend (w (weak 0)), all (attack 1,4, reserve 0,6, train 1,3) | Aggressor: greift früh und oft an, kleine Reserve |
| `STYLE_DEFENDER` | defend (w (base 0,3, alarm 2, weak 0,8)), attack (w (base 0, strong 0,7)), all (attack 0,7, reserve 1,6, defense 2), first `manpads`, `mortarteam`, `gepard` | Verteidiger: hohe Wellenschwelle, große Reserve, Festung früh |
| `STYLE_ECONOMIST` | economy (w (base 0,6, cityGap 1,2, strong 0,5)), all (city 1,8, train 0,7, attack 0,85) | Ökonom: Stadt zuerst, bildet weniger aus |
| `STYLE_TECHNOLOGIST` | tech (w (base 0,2, techGap 0,4, rich 1,4), p (research 1,6, city 1,2)) | Technologe: forscht früh und mit kleiner Reserve (im Ziel Forschung ×2; mehr in jedem Ziel kostet die Stadt Werke) |
| `STYLE_AIRFORCE` | air (w (base 0,4, airUse 1,5, rich 0,4)), all (air 1,4, fleet 2, research 1,4), first `littlebird`, `gunship`, `f16` | Luftwaffe: doppelt so viele Jets und Kampfhubschrauber |
| `STYLE_OPPORTUNIST` | attack (w (base 0, strong 2, lostZone 0,6, early 0)), defend (w (alarm 2, weak 0)), expand (w (fobGap 1,4)), all (fob 1,3) | Opportunist: folgt der Lage, schlägt bei Überlegenheit zu |

### Wellenziel gegnerische FOB

> Wellenziel gegnerische FOB (Klassisch, Stufen STRAT_FOB_DIFFS; Daniel 2026-12-13: Normal und Schwer erlaubt): nur im Ziel Angriff, wenn die KI die Zone mit Überzahl hält
> und eine gesehene gegnerische FOB (nie die Hauptstadt) nahe der Zone steht.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `STRAT_FOB_DIFFS` | `normal` | Schwierigkeiten, deren Wellen eine FOB als Ziel nehmen dürfen |
| `STRAT_FOB_ZONE_ODDS` | 3 | Überzahl in der Zone (eigene ÷ stärkstes anderes Team), ab der eine Welle auf eine FOB gehen darf |
| `STRAT_FOB_RANGE` | 2200 | px: höchstens so weit von der Zone steht eine FOB, die Wellenziel werden kann |
| `STRAT_FOB_GUARD_R` | 600 | px: gesehene Gegner so nah an der FOB zählen als ihre Besatzung |
| `STRAT_FOB_ODDS` | 1,5 | Welle auf die FOB mindestens so viel × Wert ihrer gesehenen Besatzung |
| `STRAT_FOB_NEED` | 0,6 | und mindestens so viel × attackStrength |
| `STRAT_FOB_SHARE` | 0,4 | Anteil aller freien Einheiten (auch in der Zone), der auf die FOB geht (nächste zuerst); er allein muss die Stärke bringen |
| `STRAT_FOB_EVERY` | 360 | s zwischen zwei Wellen auf eine FOB; sie setzen die Geduld der Zonenwellen (lastWave) nicht zurück |
<!-- auto:aiconst:end -->

## Stadt-KI (`CITY.ai` in `js/data/city.js`)

<!-- auto:aicity:start -->
### Grundwerte

| Konstante | Wert | Bedeutung |
|---|---|---|
| `interval` | easy 12, normal 8, hard 5 | Takt (s) |
| `reserve` | easy 500, normal 300, hard 200 | Geld, das sie für die Armee übrig lässt |
| `perStep` | 4 | so viele Zellen je Takt |
| `growRing` | 4 | Ausbau-Umkreis an der Hauptstadt: territory.main + growRing × territory.building Zellen |
| `ringWeight` | 100 | Reihenfolge der Ausbauzellen: Ring (Abstand in Zellen) × ringWeight + Summe der Abstände; muss größer sein als jede Summe, damit der Ring zuerst zählt |
| `bigTries` | 8 | Großbau ohne Platz: so viele Arten probiert sie je Zelle nacheinander (aiNeed ohne die schon gescheiterten) |
| `roadEvery` | 3 | jede so vielte Zeile (vom Anker aus) wird Straße, dazu eine Straßenspalte durch den Anker |
| `quarter` | 3 | Radius (Zellen) der kleinen Viertel an vorderen FOBs |
| `quarterEvery` | 3 | jeder so vielte Takt baut an einer vorderen FOB statt an der Hauptstadt |
| `mix` | com 2, bm 2, mun 3, fuel 3, kero 1, steel 2, market 0,3 | Verhältnis der Arbeitsstätten (Kraftwerk, Uni, Rechenzentrum nach Bedarf); Paket „KI-Munition“: BM 3 → 2, MUN und TS 2 → 3 (BM lag im Überfluss, MUN und TS an keep) |
| `powerMargin` | 1,15 | baut ein Kraftwerk, wenn das Stromangebot unter Bedarf × powerMargin + powerSpare fällt |
| `powerSpare` | 10 | fester Strompuffer dazu |

### Wohnen

> Wohnen: weist Wohnzellen aus, solange es weniger als resPerWork je Arbeitsstätte gibt, oder (bis höchstens resMax je Arbeitsstätte),
> wenn Wohnplätze für die eingezogenen Soldaten + draftSpare fehlen oder freie Einwohner knapp sind (lowFree, lowFill)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `resPerWork` | 1,5 | Paket „KI-Munition“ 1.2 → 1.5: die Werke liefen mit zu wenig Arbeitern nur zu 50 bis 70 % |
| `resMax` | 2 | – |
| `draftSpare` | 20 | – |
| `uniFrom` | 6 | Arbeitsstätten, ab denen sie eine Universität baut |
| `dcFrom` | 16 | … ein Rechenzentrum (nach der Uni) |
| `sellAbove` | 2700 | verkauft am Markt, wenn eine Sorte im Hauptlager darüber liegt |

### Stahl am Markt

> Stahl am Markt (Paket „Knappes Geld“): nur, wenn eine Ausbildung in den letzten steelWait s am fehlenden Stahl scheiterte
> (cityMem.steelWant, produce.js trainOrWant), bis der Stahl dafür reicht, und nur, solange der Lospreis höchstens metalMaxPrice × Grundpreis beträgt

| Konstante | Wert | Bedeutung |
|---|---|---|
| `steelWait` | 40 | s, so lange gilt ein Stahlbedarf als offen |
| `metalMaxPrice` | 1,3 | höchstes Vielfache des Grundpreises (CITY.market.buy.metal), zu dem sie Stahl kauft (jedes Los hebt den Preis) |
| `metalMaxPriceHeli` | 2 | dasselbe, wenn der Stahl für den Transporthubschrauber der Festung fehlt (sonst bleibt die Festung ohne Hubschrauber) |
| `buyBmBelow` | 120 | kauft Baumaterial am Markt, wenn das Lager der Hauptstadt darunter liegt und genug Geld (reserve + Preis) bleibt |
| `raidEvery` | easy 0, normal 240, hard 150 | s zwischen Angriffen auf die gegnerische Stadt (0 = nie) |
| `raidSize` | 4 | so viele Fahrzeuge greifen an |

### Freie Planung

> Freie Planung: Engpässe heben das Gewicht einer Zone im Mix

| Konstante | Wert | Bedeutung |
|---|---|---|
| `lowStock` | 800 | BM, MUN, TS im Hauptlager darunter = knapp |
| `highStock` | 2500 | BM, MUN, TS (Lager der Hauptstadt), Stahl, Kerosin (Stadtlager) darüber = Überschuss: kein weiteres Werk für diese Ware (es kostete nur Einfuhrgeld und Straßenkapazität; Paket „Straßennetz der KI“) |
| `lowMetal` | 700 | Stahl darunter = knapp (Paket „KI-Panzer und Stahl“, vorher 300: höherer Puffer für Panzer, Artillerie und Jets) |
| `lowKero` | 200 | Kerosin im Stadtlager darunter = knapp |
| `keroMax` | 3 | höchstens so viele Kerosin-Raffinerien baut die KI (Paket „KI-Luftschläge und Kerosin“: verhindert Wildwuchs bei leerem Stadtlager) |
| `lowFree` | 8 | freie Einwohner darunter = Wohnen knapp |
| `lowFill` | 0,8 | Anteil besetzter Arbeitsplätze darunter = Wohnen zuerst (auch, wenn eine Arbeitsstätte keine Wohnung über die Straße erreicht) |
| `lowMoney` | 400 | Geld darunter = Gewerbe knapp |
| `boost` | 4 | so viel stärker zählt eine knappe Zone |
| `dangerTime` | 90 | s, so lange meidet sie Zellen nahe einem Treffer auf ihre Stadt |
| `dangerRadius` | 3 | Zellen um den Treffer |
| `hitLog` | 20 | so viele Treffer auf die eigene Stadt merkt sie sich (auch für die Zufriedenheit, CITY.happy.hitWindow) |
| `hitRecent` | 4 | s: ein Stadtgebäude, das so kurz vorher getroffen wurde, gilt als angegriffen (Verteidigung) |
| `defendSize` | 6 | so viele Einheiten schickt sie zu einem angegriffenen Stadtgebäude |
| `defendRange` | 2500 | px, nur Einheiten in diesem Abstand |
| `defendCooldown` | 12 | s zwischen zwei Verteidigungsbefehlen |

### Angriffsziele

> Angriffsziele: Wert je Zellenart geteilt durch (1 + Entfernung / raidDist); Werke und Güterbahnhof zuerst

| Konstante | Wert | Bedeutung |
|---|---|---|
| `raidDist` | 1000 | – |
| `targetValue` | res 0,5, com 1, market 2, bm 2, steel 3, mun 3, fuel 3, kero 3, power 3, station 3, depot 1, barracks 2,5, factory 3, heliport 3, uni 2, dc 2,5, hospital 2, stand 3, atc 3, ktank 2,5, mdepot 2,5 | je Zellenart (Feld target in js/data/citykinds.js) |

### Ausbildungsgebäude

> Ausbildungsgebäude: so viele will sie haben; ab moreFrom Arbeitsstätten je eins mehr (Heliport erst, wenn Hubschrauber freigeschaltet sind)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `producers` | barracks 1, factory 1, heliport 2 | zwei Heliports (Späher, Transporter); skaliert ab heliMoreFrom bis heliMax[Schwierigkeit] |
| `moreFrom` | 14 | – |
| `heliMoreFrom` | 12 | Arbeitsstätten, ab denen die Stadt weitere Heliports baut (Paket „KI-Heliports und Kampfhubschrauber“, vorher 20) |
| `heliStep` | 4 | je so viele zusätzliche Arbeitsstätten ab heliMoreFrom ein weiterer Heliport bis heliMax[Schwierigkeit] |
| `heliMax` | easy 2, normal 5, hard 6 | Höchstzahl Heliports je Schwierigkeit: Späher, Transporter, Drohne, GUNSHIPS[Schwierigkeit] und FPV-Platz |
| `heliDepotBm` | 100 | Baumaterial-Polster nach dem Bau eines Kerosintanks oder Munitionslagers für Heliports (aiHeliDepots) |
| `heliDepotTries` | 12 | höchstens so viele 2 × 2-Plätze prüft aiHeliDepots je Versuch |
| `heliDepotRetry` | 60 | s Pause nach erfolgloser Platzsuche für ein Heliport-Lager (ktank / mdepot) |
| `hospitalFrom` | 10 | Arbeitsstätten, ab denen sie ein Krankenhaus baut (eins reicht) |
| `airportFrom` | 14 | Arbeitsstätten, ab denen sie einen Fliegerhorst baut (aus Bahn, Stellplätzen, Tower, Kerosintank, Munitionslager; einer reicht) |
| `airportReach` | 60 | so viele Zellen um die Hauptstadt sucht sie Platz für die Bahn mit ihren Bauten (runwayLen × 4 Zellen plus Rand) |
| `airportReachMax` | 80 | erweiterter Suchradius (Zellen) für die kürzere Ausweichbahn (CITY.air.runwayMin), wenn im Standardradius kein Platz frei ist |
| `airportMoney` | 900 | Geld über der Reserve, ab dem sie den Fliegerhorst anlegt |
| `airportBm` | 450 | … und Baumaterial im Lager der Hauptstadt (seit Paket „Kampfhubschrauber an der Front“, vorher 800: unter warehouse.keep, sonst baute eine KI mit Lagerhalle nie einen Fliegerhorst; die Bahn kostet 300, Stellplätze und Lager prüfen ihr Baumaterial selbst) |

### Sparen auf den Fliegerhorst

> Sparen auf den Fliegerhorst (Paket „KI-Fliegerhorst“): hat sie genug Arbeitsstätten und Baumaterial, aber zu wenig Geld für die Bahn,
> bildet die Armee keine Kampfeinheiten aus, bis airportMoney über der Reserve liegt (sonst gab sie alles laufend aus und baute nie eine
> Bahn). Findet die Suche danach keinen Platz, spart sie airportWait s lang nicht.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `airportSave` | easy nein, normal ja, hard ja | – |
| `airportSaveMax` | 90 | s: längste Sparphase je Versuch auf die Bahn des Fliegerhorsts; danach Pause wie airportWait (Paket „KI-Sparlogik“) |
| `saveAllow` | `power` | Zellenarten, die growCells auch während einer Sparphase (jetSave, airportSave) noch ausweist (Strommangel beheben) |
| `airportWait` | 120 | – |
| `airportMax` | 2 | höchstens so viele Bahnen: einen zweiten Fliegerhorst nur, wenn am ersten nie ein Stellplatz entstehen kann (Notausgang, aiAirport) |
| `runwayLen` | 10 | Länge (Zellen) der Bahn, die sie anlegt |
| `airportRow` | `stand`, `stand`, `atc` | Bauten in der Reihe neben der neuen Bahn, von ihrem Anfang an (je size.stand Zellen breit) |
| `standBuffer` | 100 | Baumaterial, das nach einem weiteren Stellplatz im Lager der Hauptstadt bleiben muss |
| `factoryReserve` | 1500 | Geld, das nach dem Ausbau der Fabrikhalle bleiben muss |
| `factoryBmBuffer` | 1500 | Baumaterial, das danach im Lager der Hauptstadt bleiben muss (sonst fehlt es dem Ausbau der Stadt) |
| `upgradeBuffer` | bm 200, steel 200 | Baumaterial und Stahl, die nach dem Ausbau eines Stellplatzes bleiben müssen (Geld: CITY.air.upgradeAiReserve) |
| `jets` | easy 2, normal 4, hard 6 | so viele F-16 hält sie (je Stellplatz so viele wie CITY.air.standJets, die KI baut so viele Stellplätze) |
| `jetReserve` | 400 | Geld, das nach dem Kauf einer F-16 übrig bleiben muss |

### Sparen auf Kampfflugzeuge

> Sparen auf Kampfflugzeuge (Paket „Luftwaffe der KI“): hat sie weniger als jetSave Jets und einen freien versorgten Stellplatz,
> bildet sie keine Bodentruppen aus, bis der nächste bezahlt ist (die Stadt baut weiter); weitere Jets nur aus Überschuss

| Konstante | Wert | Bedeutung |
|---|---|---|
| `jetSave` | easy 0, normal 2, hard 3 | seit Paket „Jets und Späher“ (vorher 0 / 1 / 2): mit nur einem Jet flog sie kaum |

### F-22

> F-22: Anteil der F-22 an ihren Kampfflugzeugen (Zahl nach CITY.ai.jets). Ist der Anteil darunter und das Geld für
> eine F-22 mit jetReserve da, bestellt die KI eine F-22, sonst eine F-16. F-22 greifen nur Luftziele an (Hubschrauber, Flugzeuge, U-2).
> Seit Paket „Jets und Späher“ nur, wenn sie gegnerische Luftfahrzeuge gesehen hat (sonst F-16 bzw. Su-27).

| Konstante | Wert | Bedeutung |
|---|---|---|
| `f22Share` | 0,4 | – |

### U-2 zur Aufklärung

> U-2 zur Aufklärung (Logik js/ai/army/combat.js recon): höchstens reconMax gleichzeitig (ganzer Stellplatz, nur mit
> jetReserve Geld danach), ab reconFrom[Schwierigkeit] s Spielzeit (null = nie), höchstens alle reconEvery s ein Flug, abwechselnd
> über die Konfliktzone und die gegnerische Hauptstadt, dort kreisend.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `reconMax` | 1 | – |
| `reconFrom` | easy –, normal 600, hard 480 | – |
| `reconEvery` | 30 | seit Paket „Aufklären und Luftschlag“ (vorher 300): die U-2 stand meist am Boden; jetzt startet sie nach dem Tanken bald wieder |

### A-10

> A-10 (Paket K3, angepasst in „KI-Luftschläge und Kerosin“): statt eines Teils der F-16, wenn die KI schwere gegnerische Fahrzeuge sieht (gemerkt AIR_MEMORY s, Anzahl ab a10Heavy);
> Anteil an den Kampfflugzeugen a10Share (Zahl nach CITY.ai.jets), nur mit a10Reserve Geld nach dem Kauf

| Konstante | Wert | Bedeutung |
|---|---|---|
| `a10Heavy` | 2 | gleichzeitig gesehene gegnerische schwere Fahrzeuge, ab denen die KI A-10 bestellt (vorher 4: in 25-min-Partien fast nie erreicht) |
| `a10Share` | 0,25 | Anteil der A-10 an den Kampfflugzeugen |
| `a10Reserve` | 400 | Geld, das nach dem Kauf einer A-10 übrig bleiben muss (wie jetReserve; vorher 1000) |

### C-130 Fallschirmjäger

> C-130 Fallschirmjäger (Paket „KI-Truppentransport“, Logik js/ai/army/transport.js paratroops): im Spätspiel auf Schwer optional
> 1 C-130 bei freiem Stellplatz (aiAirport baut ab c130From 1 Zusatz-Stellplatz) und hohem Geld-/Stahlüberschuss

| Konstante | Wert | Bedeutung |
|---|---|---|
| `c130Max` | 1 | – |
| `c130From` | easy –, normal –, hard 720 | – |
| `c130Reserve` | 1500 | Geld, das nach dem Kauf der C-130 übrig bleiben muss |
| `c130SteelReserve` | 400 | Stahl, der nach dem Kauf der C-130 im Stadtlager übrig bleiben muss |
| `c130Every` | 90 | s Pause zwischen zwei Fallschirmjäger-Einsätzen der C-130 |
| `roadTries` | 4 | so viele Gebäude ohne Lieferweg oder Pendlerweg prüft die KI je Takt auf einen Straßenanschluss |
| `connectNear` | 5 | Werke ohne Straße zum Lager nur an Straßen höchstens so viele Zellen vom Lagernetz entfernt (sonst wird der Anschluss zu weit) |
| `connectRing` | 1 | Zellen neben einer Straße zum Lager zählen so viele Ringe näher (Großbauten und Werke bevorzugt dort) |

### Anschlusspflicht

> Anschlusspflicht (Paket „Straßen“, nur mit Baugebiet): hat die KI im Ausbau-Umkreis weniger freie Zellen an einer Straße zum Lager
> als linkSpare, zieht sie je Takt eine Straße zur nächsten freien Zelle ohne Anschluss (höchstens linkTries Versuche, je bis
> transport.connectMax Zellen); so wächst ihr Netz auch dort, wo ihr Straßenraster nicht ans Lager grenzt.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `linkSpare` | 6 | – |
| `linkTries` | 4 | – |
| `linkRetry` | 120 | s: eine Startzelle, von der aus kein Weg ging (eingeschlossene Lücke), so lange nicht erneut versuchen |
| `linkBm` | 200 | Baumaterial, das im Lager der Hauptstadt bleiben muss, bevor die KI ihr Netz verlängert (Anschlüsse der Werke gehen vor) |
| `passReach` | 24 | Zellen: eine freie Fläche, die ein neues Gebäude abtrennen würde und die innerhalb dieses Umkreises endet, ist eine Tasche; die KI baut dort nicht (Paket „Stadt ohne Taschen“: Einheiten aus Kasernen saßen sonst fest) |
| `linkOutlets` | 2 | so viele Ausgänge (freie Zelle am Netz mit freiem Nachbarn außerhalb) lässt die KI beim Bauen offen, damit ihr Netz nicht eingeschlossen wird; seit Paket „Offenes Netz“ gilt das auch ohne Baugebiet (gemessen: 4 oder 6 Ausgänge bremsen die Werke, 2 hält das Netz offen) |

### Güterbahnhof der KI

> Güterbahnhof der KI (Paket „Import“, seit Paket „Industriepark“ als Park, Logik aiStation in js/ai/city/station.js, parkSite in js/ai/city/park.js). Den ersten
> Park legt sie voraus an (später ist das Netz am Lager rundum bebaut und es fehlt der Platz), einen zweiten (stationMax) nur bei
> anhaltendem Einfuhrmangel (Stau, nicht Geld) und wenn der erste voll umbaut oder ausgelastet ist. Ein Güterbahnhof wächst mit den
> Einwohnern selbst. Gemessen (Paket „Industriepark“, Seeds 3, 7, 11, 25 min, normal, Straße 24 je Spur): angekommene Rohwaren
> 39 → 44 je s, 22 → 35 Werke, Ausbildung und Abschüsse gleich. Vorher (Bahnhof allein am Rand) kein messbarer Gewinn, deshalb war er aus.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `stationFrom` | easy –, normal 300, hard 240 | Spielsekunde, ab der sie den Industriepark anlegt (null = nie; leicht baut keinen) |
| `stationWorks` | 2 | so viele Werke mit Leistung braucht sie zuerst (vorher lohnt der Güterbahnhof nicht) |
| `importLow` | 0,7 | Einfuhr-Anteil (tatsächlich ÷ Leistung der Werke, ohne volle Lager) darunter gilt die Einfuhr als knapp |
| `importScaleMin` | 0,9 | Einfuhrskala (1 = Geld reicht) darüber: der Mangel liegt an Straßen und Stau, nicht am Geld |
| `importWait` | 60 | s, so lange knapp, bis sie einen Güterbahnhof baut |
| `stationMax` | 2 | höchstens so viele Güterbahnhöfe |
| `stationMoney` | 100 | Geld, das nach dem Bau über der Reserve (CITY.ai.reserve) bleibt (die Armee geht vor) |
| `stationBm` | 200 | Baumaterial, das im Lager der Hauptstadt nach dem Bau bleibt |
| `railMax` | 40 | längste Gleiskette (Zellen) bis zum Kartenrand |
| `stationNear` | 1 | Gewicht der Entfernung zum nächsten Werk gegen die Gleislänge bei der Wahl des Platzes (je Zelle; Paket „Industriepark“ 1, vorher 3) |

### Lagerhalle

> Lagerhalle (Paket „Lagerhalle 3“, Logik js/ai/city/warehouse.js): ab hallFrom s (null = nie) baut sie eine Lagerhalle in Reichweite
> (CITY.warehouse.feed.reach) ihrer zur Zone nächsten vorderen FOB, deren Lager bei einer Sorte unter hallLow liegt und die noch keine
> Halle in Reichweite hat; Geld hallMoney über Preis und Reserve, Baumaterial hallBm über dem Preis; höchstens hallTries Plätze je Versuch

| Konstante | Wert | Bedeutung |
|---|---|---|
| `hallFrom` | easy –, normal 360, hard 300 | – |
| `hallLow` | 1000 | – |
| `hallMoney` | 100 | – |
| `hallBm` | 300 | – |
| `hallTries` | 6 | – |
| `hallConnect` | 80 | so viele neue Straßenzellen legt sie höchstens bis zur Lagerhalle (die FOB-Viertel liegen weit vom Straßennetz; sonst connectMax) |
| `hallRetry` | 60 | s bis zum nächsten Versuch nach einem Fehlschlag (kein Platz, kein Weg) |

### Ausbildung an der Lagerhalle

> Ausbildung an der Lagerhalle (Paket „Ausbildung an der Lagerhalle“, aiHallTrainer in js/ai/city/warehouse.js): ab hallTrainFrom s
> (null = nie) baut sie neben jede angeschlossene Lagerhalle ohne Ausbildungsgebäude im Umkreis von hallTrainNear Zellen eine Kaserne
> (hallTrainer), höchstens hallTrainReach Zellen von der Halle; Geld und Baumaterial wie bei der Halle (hallMoney, hallBm) über dem Preis

| Konstante | Wert | Bedeutung |
|---|---|---|
| `hallTrainFrom` | easy –, normal 600, hard 480 | – |
| `hallTrainer` | `barracks` | – |
| `hallTrainNear` | 12 | – |
| `hallTrainReach` | 8 | – |
| `stationRetry` | 120 | s: eine Stelle, an der der Bau scheiterte, und eine Suche ohne Platz werden so lange nicht wiederholt |
| `stationWait` | 20 | s: Platz gefunden, aber Geld oder Baumaterial reichen noch nicht für Park, Zufahrt und Gleis: so lange keine neue Suche |

### Industriepark

> Industriepark (Paket „Industriepark“, Logik aiStation in js/ai/city/station.js, parkSite in js/ai/city/park.js): statt eines einzelnen Bahnhofs legt die KI einen
> Park an: Güterbahnhof (3 × 3) mit Straße an drei Seiten, vier 2 × 2-Werksplätze daneben (grenzen an den Bahnhof, Direktlieferung
> ohne Straße, und an die Parkstraße, über die das Produkt zum Lager fährt), Zufahrt zum Netz des Lagers und Gleis zum Kartenrand.
> Die Werksplätze hält sie frei; neue Werke kommen zuerst dorthin, erst dann anderswo hin.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `parkLink` | 12 | längste bezahlte Zufahrt (Zellen) vom Straßennetz des Lagers bis zur Straße des Parks |
| `parkLinkCost` | 2 | Gewicht je Zelle Zufahrt gegen die Gleislänge (Zellen) bei der Wahl des Platzes |

### Spuren

> Spuren (Paket „Straßennetz der KI“, Logik aiLanes in js/ai/city/roads.js): die KI legt neben dauerhaft überlastete Straßenzellen eine
> zweite (dritte, vierte) Straße; Straßen nebeneinander zählen als Spuren (CITY.transport.maxLanes). Straßen kosten nur Baumaterial.

| Konstante | Wert | Bedeutung |
|---|---|---|
| `laneLoad` | 1 | Last ÷ Kapazität einer Straßenzelle, ab der sie als überlastet gilt |
| `laneKeep` | 0,6 | Last ÷ Kapazität, ab der die freien Zellen neben der Straße für eine Spur frei bleiben (kein Gebäude dorthin) |
| `laneTurns` | 2 | so viele Ausbautakte in Folge überlastet, bevor die KI verbreitert |
| `laneStep` | 2 | höchstens so viele neue Spurzellen je Ausbautakt (0 = die KI baut keine Spuren) |
| `laneTries` | 12 | so viele überlastete Zellen prüft sie je Takt (die am stärksten überlasteten zuerst) |
| `laneBm` | 300 | Baumaterial im Lager der Hauptstadt, ab dem sie Spuren baut (Gebäude und Anschlüsse gehen vor) |
| `laneRetry` | 60 | s: eine überlastete Zelle ohne Platz für eine Spur so lange nicht erneut prüfen |

### Wachstum vom Netz

> Wachstum vom Netz (Paket „Straßennetz der KI“): an der Hauptstadt legt die KI Straßen ihres Musters nur, wo sie an das Netz des
> Lagers anschließen, und Gebäude nur an diesem Netz (keine Straßen-Inseln, keine Werke ohne Weg zum Lager)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `netRoads` | ja | – |
| `roadLink` | 12 | eine Musterstraße ohne Anschluss baut sie nur mit einer Zufahrt vom Netz aus höchstens so vielen neuen Zellen (im selben Takt) |
| `stationBusy` | 0,9 | Anteil des Durchsatzes (CITY.import.station je Stufe), ab dem ein Bahnhof als ausgelastet gilt (dann darf ein zweiter kommen) |

### Bagger bei blockiertem Stadtwachstum

> Bagger bei blockiertem Stadtwachstum (Paket „KI-Pioniertechnik und Straßenkrieg“, grow.js + build.js)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `excavMinFree` | 4 | weniger als so viele freie Bauzellen um die Hauptstadt zählen als Platzmangel |
| `excavFails` | 3 | so viele Ausbautakte in Folge ohne genug freie Bauzellen, bevor räumbare Hindernisse (Bäume/leere Häuser) für den Bagger vorgemerkt werden |
| `excavBatch` | 4 | höchstens so viele räumbare blockierende Zellen nahe der Hauptstadt merkt sich die Stadt-KI für den Bagger |
| `raidRoadEvery` | 3 | jeder so vielte Stadt-Überfall auf Schwer beschießt eine hochwertige gegnerische Versorgungsstraße (shellRoad), wenn keine dringenden Kampfziele nah sind |
<!-- auto:aicity:end -->

## Je Schwierigkeit (`BALANCE.difficulty` in `js/data/balance.js`)

<!-- auto:aidiff:start -->
| Schlüssel | Leicht | Normal | Schwer | Bedeutung |
|---|---|---|---|---|
| `think` | 3 | 2 | 1 | Takt des Denkschritts (s) |
| `incomeMult` | 0,8 | 1 | 1 | Einkommensfaktor (einziges Sonderrecht der KI) |
| `attackStrength` | 2500 | 2000 | 1600 | Wert der angreifenden Einheiten in Geld, ab dem eine Welle losgeht |
| `scout` | nein | ja | ja | Späher, Aufklärungsdrohne und weitere Luft- und Sondereinheiten (alles „nicht auf Leicht“) |
| `mines` | nein | ja | ja | Pioniere legen und räumen Minen |
| `counter` | nein | ja | ja | Konter-Mix gegen die gesehene Gegnerarmee |
| `raid` | nein | nein | ja | Flanken-Überfälle mit den Werten für Schwer (RAID_*), sonst *_NORMAL |
| `fallback` | nein | nein | ja | Gruppen-Rückzug bei Übermacht (FALLBACK_*) |
| `weather` | nein | ja | ja | nutzt das Wetter (bei schlechter Sicht früher ein Späher) |
| `research` | 240, 720 | 150, 540 | 90, 420 | [Spielzeit (s), ab der die KI forscht, (frei)] |
| `upgrades` | nein | ja | ja | false = Forschung nur mit doppelter Reserve (Leicht) |
| `fobCap` | 3 | 5 | 7 | FOBs mit Hauptstadt (höchstens fob.max) |
| `cratePickers` | 1 | 2 | 3 | so viele Soldaten holen oder tragen gleichzeitig Versorgungskisten |
| `fort` | from ∞, fobs 0, towers 0 | from 600, fobs 1, towers 1 | from 420, fobs 2, towers 2 | baut ab Spielzeit `from` (s) bis zu `fobs` FOBs zur Festung aus (Mauerring, Tore, `towers` Türme mit Besatzung und Dachaufbau) |
| `houseStorm` | nein | ja | ja | stürmt vom Gegner besetzte Häuser in der Konfliktzone, wenn genug freie Infanterie daneben steht |
| `houseWorks` | nein | ja | ja | baut eigene Besatzungshäuser aus (Sandsäcke, MG-Nest, Stacheldraht) |
| `scramble` | nein | ja | ja | lässt ihre Jets mit Luft-Luft-Waffe in Alarmbereitschaft (Alarmrotte, CITY.air.scramble); false = schaltet sie ab |
<!-- auto:aidiff:end -->
