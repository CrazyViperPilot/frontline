// KI-Werte (Computergegner, js/ai/ai.js). Bedeutung und Wirkung: Kommentar je Zeile; Tabelle in docs/prd/ki-konstanten.md
// (erzeugt mit `npm run docs`: jeder Kopfkommentar wie „// Suche nach Bauplätzen …“ beginnt dort einen Abschnitt, die erste Zeile ist die Überschrift).
// Werte je Schwierigkeit (Denktakt, Angriffsschwelle, FOB-Grenze, Kistenholer …): BALANCE.difficulty in balance.js.
// Aus BALANCE oder UNITS abgeleitete KI-Werte stehen am Anfang von js/ai/ai.js.

// Grundwerte: Platzsuche, Bedrohung, Sammelpunkte, Verteilen an der Zone, Relais- und Flanken-FOBs, FOB-Fahrzeug (ai.js, build.js, combat.js)
export const MAX_PLACE = 100; // canPlace-Aufrufe je Denkschritt (Budget für die Platzsuche)
export const THREAT_RANGE = 900; // Kampfeinheiten in dieser Nähe zur Bedrohung reagieren
export const THREAT_DANGER = 600; // Gegner in dieser Nähe machen ein FOB-Ziel unattraktiver
export const DEFEND_NEAR = 120; // px: ein Angriffsbefehl auf Gegner im FOB-Umkreis wird nicht neu gegeben, wenn der Zielpunkt schon so nah am Gegner liegt
export const LONE_CONTACT = 300; // px: Einheit in der Zone ohne sichtbaren Gegner in diesem Umkreis rückt auf die Gegner zu
export const GATHER_DIST = 300; // Sammelpunkt Richtung Zone, vom Zentrum der Hauptstadt
export const FIELD_MUL = 2; // Vielfaches von GATHER_DIST: Einheiten weiter von der Hauptstadt gelten als draußen (Schwerpunkt für den Kommandeur)
export const ZONE_GATHER_DIST = 150; // Sammelpunkt an der Zonen-FOB, Richtung eigener Basis
export const GATHER_HIGH_R = 120; // px: Suchradius für eine Kuppe am Sammelpunkt an der Zonen-FOB (Höhenvorteil)
export const RALLY_MOVE = 150; // Sammelpunkt-Befehl nur neu setzen, wenn sich der Punkt so weit verschiebt
export const RELAY_STEP = 1000; // Abstand der Relais-FOBs auf dem Weg zur Zone (Bauradien dürfen sich nicht überlappen)
export const FLANK_R = 1000; // Flanken-FOBs: Abstand zur Zonen-FOB
export const RESERVE = 0.2; // Anteil der Angriffsgruppe, der als Reserve an der Hauptstadt bleibt (ab RESERVE_FROM Einheiten)
export const RESERVE_FROM = 5; // erst ab so vielen Einheiten in der Welle bleibt eine Reserve zurück
export const CLUMP_DIST = 200; // px: stehende Einheiten näher als so weit an der Zonenmitte verteilen sich auf Kreispunkte
export const CLUMP_GROUPS = 4; // Gruppen, auf die sich die stehenden Einheiten an der Zone verteilen (je Gruppe ein Kreispunkt)
export const CLUMP_RING = 400; // px: Radius des Kreises um die Zonenmitte, auf dem die Gruppen Stellung beziehen
export const CLUMP_MIN = 2; // stehende Einheiten an der Zonenmitte, ab denen sie sich auf die Kreispunkte verteilen
export const CLUMP_HIGH_R = 220; // px: Suchradius um den Kreispunkt nach einer Kuppe (Höhenvorteil)
export const FOBV_MAX = 1; // FOB-Fahrzeuge gleichzeitig (unterwegs und in der Warteschlange)
export const DEPLOY_REACH = 64; // px: so nah am Ziel baut das FOB-Fahrzeug auf
export const FOBV_RETRY = 3; // so oft wird ein angehaltenes FOB-Fahrzeug neu losgeschickt, dann gilt das Ziel als gesperrt
export const BAD_TIME = 240; // s, Sperre eines fehlgeschlagenen FOB-Ziels
export const ZONE_BAN = 150; // s ohne neue Zonen-FOB nach dem Verlust der alten (gegen Nachschub in den Tod)
export const ZONE_REACH = 900; // px über den Zonenradius hinaus: so weit von der Zone sucht sie Plätze für die Zonen-FOB
export const ZONE_FOB_SLACK = 16; // px über ZONE_FOB_R hinaus: eine eigene FOB so nah an der Zonenmitte gilt noch als Zonen-FOB
export const ZONE_FOB_SHARE = 0.6; // Zonen-FOB: Anteil des Zonenradius, den ihr Mittelpunkt höchstens von der Zonenmitte entfernt ist (util.js: ZONE_FOB_R)
// Suche nach Bauplätzen (js/ai/army/build.js)
export const ZONE_CAND_STEP = 110; // px: Abstand der Ringe, auf denen die Zonen-FOB gesucht wird (von der Zonenmitte aus)
export const ZONE_CAND_MARGIN = 20; // px: die Suche nach der Zonen-FOB endet so viel vor ZONE_FOB_R
export const ZONE_CAND_RING_N = 12; // Stellen je Ring bei der Suche nach der Zonen-FOB (gleichmäßig verteilt)
export const ZONE_HELD_MIN = 4; // Besatzung eines Gegners in der Zone, ab der sie als gehalten gilt: dann plant die KI keine Zonen-FOB
export const RELAY_STOP = 700; // px: Relais-FOBs bleiben so weit vor dem Ziel der Front (Zonen-FOB oder Zonenmitte) stehen
export const FRONT_SITE_R = [0, 120, 240]; // px: Ausweichstellen um einen Relais- oder Flankenanker, der Reihe nach (0 = der Anker selbst)
export const FRONT_SITE_ANGLES = [0, 60, -60, 120, -120, 180]; // Grad: Richtungen der Ausweichstellen um einen Anker
export const FLANK_ANGLES = [90, -90, 135, -135, 180]; // Grad: Flanken-FOBs um die Zonen-FOB, von der Richtung zur eigenen Front aus gezählt
export const SITE_ANGLES_DEG = [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]; // Grad: Richtungen bei der Ringsuche nach einer freien Stelle (in dieser Reihenfolge)
export const SITE_RING_STEP = 32; // px: Schrittweite der Ringe bei der Suche nach einer freien Stelle (findSite)
export const FREE_SEARCH_CELLS = 8; // Zellen: so weit reicht die Ringsuche nach einer begehbaren Stelle (freeNear)
export const BAD_SITE_R = 120; // px: in diesem Umkreis um einen gesperrten Bauplatz sucht die KI nicht neu
export const CORRIDOR_FROM = 60; // px: Gasse vor der Hauptstadt (beim Bauen meiden), längs der Richtung zur Zone: ab hier ...
export const CORRIDOR_TO = 300; // px: ... bis hier
export const CORRIDOR_HALF = 130; // px: halbe Breite der Gasse
export const HIGH_CENTER_BONUS = 4; // Höhenpunkte: Bonus für die Mitte bei der Suche nach dem höchsten Punkt (bei Gleichstand gewinnt die Mitte)
export const HIGH_SAMPLES = 8; // Punkte auf dem Kreis, die die Suche nach dem höchsten Punkt prüft (gleichmäßig verteilt, dazu die Mitte)
// Alarm an der Basis und Rückzug zum Nachfüllen (combat.js / logistics.js)
export const ALARM_TIME = 30; // s, Treffer an der Basis gelten als Angriff auf die Basis
export const DRY = 0.2; // Einheiten mit weniger Munition/Treibstoff (Anteil) ziehen sich zurück
export const RETREAT_MIN = 2; // Einheiten: so viel Vorrat braucht eine FOB oder ein LKW, damit er als Nachfüllquelle für einen Rückzug zählt
export const RETREAT_AMPLE = 20; // Einheiten: ab so viel Vorrat ist eine FOB (oder ein LKW) ein gutes Rückzugsziel; darunter gilt RETREAT_EMPTY_PEN
export const RETREAT_EMPTY_PEN = 1500; // px: Malus für eine FOB unter RETREAT_AMPLE bei der Wahl des Rückzugsziels
export const RETREAT_SPREAD = 200; // px: seitliche Streuung der Rückzugspunkte an einer FOB (zufällig)
export const RETREAT_OFFSET = 120; // px: Versatz der Rückzugspunkte von der FOB
// Mauerlinie vor der Hauptstadt (build.js)
export const WALL_OFFSET = 4; // Mauer im Abstand (Zellen) vom Zentrum der Hauptstadt
export const WALL_HALF = 3; // Mauerlinie: 2 × WALL_HALF + 1 Zellen, Tor in der Mitte
export const WALL_RETRY = 110; // s Pause, wenn die Mauerlinie schon steht oder nichts baubar war
export const WALL_EVERY = 10; // s zwischen zwei Versuchen, die Mauerlinie vor der Hauptstadt zu bauen
export const WALL_BUILDERS_R = 700; // px: nur Schützen in diesem Umkreis der Mauerlinie bauen sie
export const WALL_BUILDERS = 3; // höchstens so viele Schützen bauen die Mauer
// Armeemischung, Sparen und Angriffswellen (produce.js / combat.js)
export const MIX = { rifleman: 0.5, at: 0.2, ifv: 0.2, tank: 0.1 }; // Zielanteile der Kampfeinheiten
export const SAVE_DEFICIT = 0.5; // Defizit einer Sorte (Anteil am Auftrag), ab dem die KI auf sie spart, statt die nächste Sorte auszubilden
export const SAVE_STEEL_DEFICIT = 0.5; // Defizit einer stahlpflichtigen Sorte, ab dem die KI Stahl für sie zurückhält (Infanterie ohne Stahlkosten bildet weiter aus)
export const THREAT_PER_UNIT = 150; // mittlerer Geldwert einer Kampfeinheit (Mix) für die Schätzung einer Besatzung
export const WAVE_ODDS = 1.2; // Welle greift nur an, wenn ihr Wert mindestens so viel Mal die geschätzte Zonenbesatzung beträgt
export const WAVE_PATIENCE = 600; // s ohne Welle, bis die geforderte Stärke auf WAVE_MIN fällt
export const WAVE_MIN = 0.6; // Untergrenze des Geduld-Faktors
export const WAVE_NEUTRAL = 0.6; // gehört die Zone niemandem, geht die Welle schon mit diesem Anteil der geforderten Stärke los
export const WAVE_SEEN_SHARE = 0.7; // Anteil der Besatzung einer gegnerischen Zone, den die KI sehen muss, damit der echte Wert statt der Schätzung zählt
// Späher und Aufklärungsdrohne (Normal und Schwer, combat.js); bei schlechtem Wetter früher (WX_*)
export const SCOUT_MIN_ARMY = 10; // Kampfeinheiten, ab denen sich die KI einen Späher leistet
export const SCOUT_FROM = 180; // s Spielzeit, ab der ein Späher gebaut wird
export const SCOUT_FUEL = 0.35; // Späher kehrt unter diesem Treibstoffanteil zur Hauptstadt zurück
export const SCOUT_REFILL = 0.9; // und fliegt erst wieder aus, wenn der Tank so voll ist
export const SCOUT_EVERY = 8; // s zwischen zwei Flugbefehlen an den Späher
export const SCOUT_MOVE = 120; // px: neuer Flugbefehl nur, wenn der Späher so weit von seinem Beobachtungspunkt ist
export const SCOUT_EDGE = 0.8; // Anteil des Zonenradius: Späher und Aufklärungsdrohne fliegen so weit von der Zonenmitte zur Gegnerseite
export const SCOUT_HP = 0.6; // Paket „Jets und Späher“: unter diesem Anteil der Trefferpunkte landen Späher und Drohne am Heliport (Reparatur)
export const SCOUT_HP_BACK = 0.95; // und starten erst ab diesem Anteil wieder
export const SCOUT_MARGIN = 80; // px über die Reichweite gesehener Waffen gegen Luftziele hinaus halten Späher und Drohne Abstand
export const SCOUT_STEP = 100; // px: so weit je Schritt zieht sich der Beobachtungspunkt Richtung Hauptstadt zurück, bis er außer Reichweite ist
export const SCOUT_FLEE_EVERY = 2; // s zwischen zwei Ausweichbefehlen
export const SCOUT_HOME_EVERY = 10; // s zwischen zwei Heimflug-Befehlen an den Späher (Treibstoff fast leer)
export const DRONE_HOME_EVERY = 10; // s zwischen zwei Heimflug-Befehlen an die Aufklärungsdrohne (Treibstoff fast leer)
export const WX_SCOUT_SIGHT = 0.9; // Sichtfaktor (Wetter), unter dem der Späher früher kommt:
export const WX_SCOUT_ARMY = 5; // schon ab so vielen Kampfeinheiten
export const WX_SCOUT_FROM = 90; // und ab dieser Spielzeit (s)
// Konter-Mix (Normal und Schwer, produce.js counterBase): Mischung gegen die gesehene Gegnerarmee
export const COUNTER_MIN = 8; // sichtbare gegnerische Kampfeinheiten, ab denen die Mischung angepasst wird (Gegner nach Geldwert gewichtet)
export const COUNTER_WEIGHT = 0.8; // Stärke der Anpassung (0 = Grundmischung)
export const COUNTER_FLOOR = 0.05; // Mindestanteil jeder Einheitenart nach der Anpassung
export const COUNTER_ARMOR_W = 2; // Gewicht der Anpassung an gepanzerte Gegner für PAK und Panzer (Schützen und Schützenpanzer gehen dagegen mit −1)
export const TANK_MIN_SHARE = 0.1; // Mindestanteil Kampfpanzer an der Gesamtmischung (Paket „KI-Panzer und Stahl“: schützt den Panzerkern vor Sonderzielen und Infanterie-Übergewicht)
// Flanken-Überfälle (RAID_*: Schwer, *_NORMAL: Normal, combat.js startRaid)
export const RAID_MIN = 6; // Besatzung/Reserven ab so vielen freien Einheiten schicken auf Schwer einen Flanken-Überfall
export const RAID_MIN_NORMAL = 8; // freie Einheiten auf Normal für einen verkleinerten Flanken-Überfall
export const RAID_SHARE = 0.3; // Anteil der Gruppe für den Überfall (Schwer)
export const RAID_SHARE_NORMAL = 0.25; // Anteil der Gruppe für den Überfall (Normal)
export const RAID_SIZE_MIN = 2; // Mindestzahl Einheiten in einem Überfall-Trupp
export const RAID_KEEP_MIN = 2; // Mindestzahl Einheiten, die nach dem Abzweigen eines Überfalls zurückbleiben
export const RAID_FAR = 300; // px: klassisch liegt ein Überfallziel mindestens so weit über ZONE_FOB_R hinaus von der Zone entfernt
export const RAID_EVERY = 45; // s Pause zwischen zwei Flanken-Überfällen (Schwer)
export const RAID_EVERY_NORMAL = 75; // s Pause zwischen zwei Flanken-Überfällen (Normal)
export const RAID_GUARD_R = 450; // px: Umkreis um ein Überfallziel zur Prüfung auf sichtbare Verteidiger
export const RAID_MAX_GUARDS = 4; // sichtbare gegnerische Kampfeinheiten ab dieser Zahl machen ein Ziel zu stark gedeckt für einen Überfall
// Flankenmanöver und kontextabhängige Formationen (Paket „KI-Manöver und Flanken“, combat.js / conquest.js)
export const FLANK_TYPES = ['scout', 'ifv', 'tank', 'tank2']; // schnelle mobile Einheiten, bevorzugt für Flankengruppen und Überfälle
export const FLANK_WAVE_MIN = 6; // Mindestgröße einer Welle, ab der eine Flankengruppe abgespalten wird
export const FLANK_MOBILE_MIN = 2; // Mindestzahl schneller mobiler Einheiten in der Welle für ein Zangenmanöver
export const FLANK_MAIN_MIN = 3; // Mindestzahl Einheiten, die im Hauptangriff bleiben
export const FLANK_SHARE = 0.28; // Anteil der Welle für die Flankengruppe (~25–30 %)
export const FLANK_MIN_DIST = 600; // px: Mindestabstand zum Ziel für eine 2-Wegpunkt-Flanke
export const FLANK_OFFSET = 550; // px: seitlicher Versatz des Flanken-Wegpunkts quer zur Angriffsachse
export const FLANK_OFFSET_SHARE = 0.45; // höchster seitlicher Versatz als Anteil der Angriffsdistanz
export const FLANK_FORWARD = 0.65; // Anteil entlang der Angriffsachse, auf dem der seitliche Flanken-Wegpunkt liegt
export const FLANK_REAR_PUSH = 180; // px: Einbruchstiefe hinter das Ziel in Flanke/Rücken des Gegners (ohne sichtbare Artillerie)
export const FLANK_ARTY_R = 900; // px: Suchradius um das Ziel nach sichtbarer gegnerischer Artillerie als Flankenziel
export const FLANK_DEF_R = 450; // px: Prüfradius um einen Flanken-Wegpunkt auf bekannte gegnerische Verteidigungsbauten
export const FLANK_DEF_BLDGS = ['mortar', 'aa', 'phalanx', 'tower', 'fob']; // gegnerische Verteidigungsbauten, die Flanken meiden
export const FLANK_MARGIN = 160; // px: Mindestabstand eines Flanken-Wegpunkts vom Kartenrand
export const FORM_COLUMN_DIST = 1400; // px: ab dieser Marschdistanz nutzt ein unbedrängter Marsch die Kolonne
export const FORM_LINE_FOES = 4; // sichtbare Gegner am Ziel, ab denen im offenen Feld die Linie statt Keil gewählt wird
export const FORM_LINE_SPREAD = 220; // px: mittlere Gegner-Streuung am Ziel, ab der die Linie die breitere Feuerfront bietet
// Gruppen-Rückzug (Schwer, combat.js)
export const FALLBACK_ODDS = 1.8; // Gruppe zieht ab, wenn die Gegner im Feuer so viel Mal ihren Wert übertreffen
export const FALLBACK_MIN_FOES = 4; // und mindestens so viele Gegner sichtbar sind
export const FALLBACK_DIST = 1400; // Rückzugsstrecke Richtung Basis
export const FALLBACK_GROUP_EXTRA = 200; // px: eigene Einheiten zählen zur Rückzugsgruppe bis THREAT_RANGE + so viel um den Schwerpunkt der Gegner
export const FALLBACK_HOLD = 30; // s, in denen nach einem Rückzug keine Angriffsbefehle kommen
// Baufahrzeuge (build.js / produce.js)
export const ENG_NEAR = 250; // Baufahrzeug näher an einer Baustelle: die automatische Zuweisung übernimmt
export const ENG_BASE = 1; // Baufahrzeuge, die die KI hält, solange sie weniger fertige FOBs als ENG_MORE_FOBS hat
export const ENG_MORE = 2; // Baufahrzeuge, die die KI ab ENG_MORE_FOBS fertigen FOBs hält
export const ENG_MORE_FOBS = 3; // fertige FOBs, ab denen die KI ENG_MORE Baufahrzeuge hält
export const ENG_EVERY = 8; // s zwischen zwei Anfahrtbefehlen an ein Baufahrzeug je Baustelle
export const ENG_GAP = 40; // px: der Anfahrtspunkt liegt so weit unter dem Rand der Baustelle
export const ENG_TAKEN_PEN = 1000; // px: Malus für eine Baustelle, die schon ein anderes Baufahrzeug anfährt
// LKW-Versorger der Armee und Pendler (logistics.js)
export const SUPPLY_BEHIND = 150; // Versorger steht so weit hinter dem Schwerpunkt der Armee
export const SUPPLY_FROM = 15; // Kampfeinheiten, ab denen ein LKW als Versorger der Armee fährt
export const PEND_PER = 2; // ein Pendler-LKW je so vielen Außen-FOBs (aufgerundet)
export const PEND_MAX = 3; // höchstens so viele Pendler-LKW
// Warteschlangen der Ausbildung und Aufträge je Denkschritt (produce.js)
export const QUEUE_RICH = 900; // Geld, ab dem die Warteschlange eines Ausbildungsgebäudes länger sein darf:
export const QUEUE_LONG = 4; // so viele Aufträge mit genug Geld
export const QUEUE_SHORT = 2; // sonst so viele
export const TRUCK_QUEUE_MAX = 2; // LKW: ein Auftrag kommt nur in ein Gebäude, dessen Warteschlange kürzer als so viele ist
export const TRAIN_PER_THINK = 4; // Ausbildungsaufträge je Denkschritt (produce)
export const FOB_WANT = { zone: { bm: 400, mun: 300, fuel: 150 }, home: { bm: 300, mun: 200, fuel: 200 }, other: { bm: 300, mun: 150, fuel: 80 } }; // Soll-Lagerstand je FOB (Zonen-FOB, Hauptstadt, übrige FOBs); Pendler füllen darauf auf, Versorger laden dort (dazu FORT_WANT)
// Luftabwehr (nicht auf Leicht): nach gesehenen gegnerischen Hubschraubern und Flugzeugen (je Art gemerkt AIR_MEMORY s)
// baut die KI Gepard, Flak (gegen Hubschrauber) und SAM (gegen Flugzeuge). Gesamtanteil = min(AIR_MAX, Luftziele × AIR_PER)
// der Kampfeinheiten, aufgeteilt nach AIR_SPLIT und gewichtet mit dem Anteil der Luftart an den gesehenen Luftzielen.
export const AIR_PER = 0.04; // Zielanteil Luftabwehr je gesehenem gegnerischen Hubschrauber oder Flugzeug
export const AIR_MAX = 0.25; // höchstens dieser Anteil Luftabwehr an den Kampfeinheiten
export const AIR_SPLIT = { heli: { gepard: 0.6, flak: 0.4 }, jet: { sam: 0.7, gepard: 0.3 } }; // Verteilung je Luftart (je Art Summe 1): Hubschrauber → Gepard und Flak, Flugzeuge → SAM und Gepard
export const AIR_MEMORY = 120; // s, so lange merkt sich die KI gesehene Luftziele je Art (für die Luftabwehr)
// Scharfschützen (Normal und Schwer): gegen viele gesehene gegnerische Soldaten, wenn die KI selbst eine Armee hat
export const SNIPER_FROM = 10; // sichtbare gegnerische Soldaten, ab denen Scharfschützen in die Mischung kommen
export const SNIPER_ARMY = 12; // und die KI selbst mindestens so viele Kampfeinheiten hat
export const SNIPER_SHARE = 0.04; // Zielanteil Scharfschützen an den Kampfeinheiten (laufen mit der Armee)
// Unterstützer (Paket K1): Anzahlen (1, je 8 Infanterie, höchstens …) werden als Anteil an den Kampfeinheiten gerechnet
export const SHARE_CAP = 0.6; // höchstens dieser Anteil der Kampfeinheiten für Sonderziele zusammen (Luftabwehr, Scharfschützen, Haubitzen, Unterstützer)
export const MEDIC_EVERY = 8; // eigene Infanterie, je Sanitäter (ab so viel Infanterie kommt der erste)
export const MEDIC_MAX = 3; // höchstens so viele Sanitäter
export const MANPADS_SPLIT = 0.4; // MANPADS-Soldaten bekommen diesen Anteil des Luftabwehr-Gesamtanteils (wie die Flak)
export const MANPADS_MAX = 4; // höchstens so viele MANPADS-Soldaten
export const FLAMER_MAX = 3; // Flammenwerfer, solange gesehene Gegner Häuser besetzen (Häuserkampf)
export const RECON_ARMY = 10; // Kampfeinheiten, ab denen ein Aufklärungsfahrzeug mitfährt (ein Stück)
export const RECOVERY_VEH = 5; // eigene Fahrzeuge, ab denen ein Bergepanzer mitfährt (ein Stück)
export const JAM_TARGETS = ['sam', 'gepard', 'manpads']; // gegnerische Flugabwehr: gesehen → die KI baut einen Störsender
export const ESCORT_TYPES = ['medic', 'jammer', 'recovery']; // Sanitäter, Störsender und Bergepanzer folgen der Armee (sie kämpfen nicht)
export const ESCORT_EVERY = 10; // s zwischen zwei Prüfungen, ob ein Begleiter zurückbleibt
export const ESCORT_DIST = 250; // px: ein untätiger Begleiter, der weiter als das vom Schwerpunkt der Armee steht, rückt nach
// Panzerhaubitze (nicht auf Leicht): Haubitze ab einer Armee von ART_FROM Kampfeinheiten; sie fährt nicht in den Wellen mit,
// sondern steht ART_BEHIND px hinter der Armee
export const ART_SHARE = 0.06; // Zielanteil Panzerhaubitzen an den Kampfeinheiten
export const ART_FROM = 15; // eigene Kampfeinheiten, ab denen sie Panzerhaubitzen ausbildet
// Kampfhubschrauber (Paket „KI-Einheiten“): hält GUNSHIPS[Schwierigkeit] am Heliport ab GUN_FROM eigenen Kampfeinheiten (Geld danach
// GUN_RESERVE), nur aus Überschuss (Sparen ließ die Armee minutenlang ohne Nachschub). Er fliegt mit den Wellen
// und tankt wie die Bodentruppen an FOB und LKW.
export const GUNSHIPS = { easy: 0, normal: 1, hard: 2 }; // so viele Kampfhubschrauber hält sie je Schwierigkeit am Heliport
export const GUN_FROM = 12; // eigene Kampfeinheiten, ab denen sie Kampfhubschrauber ausbildet
export const GUN_RESERVE = 200; // Geld, das nach dem Kauf eines Kampfhubschraubers übrig bleiben muss
export const GUN_SAVE_FROM = 600; // s Spielzeit, ab der die KI begrenzt auf einen Kampfhubschrauber spart (davor nur aus Überschuss, damit Bahn und erster Jet nicht verzögern)
export const GUN_SAVE_MAX = 90; // s: längste Sparphase je Versuch auf einen Kampfhubschrauber (Paket „KI-Heliports und Kampfhubschrauber“); danach Pause
export const GUN_SAVE_PAUSE = 150; // s Pause nach einem abgebrochenen Sparversuch auf einen Kampfhubschrauber
export const GUN_SAVE_COOLDOWN = 60; // s Pause nach einer Kampfhubschrauber-Bestellung, bevor auf den nächsten gespart wird
// Stellung der Panzerhaubitzen hinter der Armee (combat.js)
export const ART_BEHIND = 450; // px hinter dem Schwerpunkt der Armee (Fallback ohne Feldtruppen)
export const ART_EVERY = 5; // s zwischen zwei Stellungswechseln einer Artillerie-Einheit
export const ART_SPACING = 40; // px: Abstand der Stellplätze der Artillerie (Raster, je Reihe ART_COLS)
export const ART_COLS = 3; // Stellplätze der Artillerie je Reihe (Raster quer zur Armee, mittig um den Zielpunkt)
export const ART_NEAR = 200; // px: eine Artillerie-Einheit, die so nah an ihrem Stellplatz steht, bleibt dort (kein neuer Stellungswechsel)
// Frontstellung und Ausweichen der Artillerie (Paket „KI-Artillerie an der Front“)
export const ART_RANGE_SHARE = 0.75; // Anteil der eigenen Waffenreichweite hinter dem Frontanker (70–80 % der Max-Reichweite)
export const ART_MIN_MARGIN = 120; // px über minRange hinaus (und unter maxRange): Sicherheitsabstand der Artillerie-Stellung
export const ART_DANGER_PAD = 80; // px über minRange hinaus: gegnerische Bodeneinheiten so nah lösen Rückzug aus
export const ART_DANGER_MIN = 260; // px: Mindest-Gefahrenabstand für Artillerie gegen nahe gegnerische Bodeneinheiten
export const ART_RETREAT_STEP = 420; // px: Rückzugsstrecke einer gefährdeten Artillerie-Einheit
export const ART_FLEE_EVERY = 2; // s zwischen zwei Ausweichbefehlen einer gefährdeten Artillerie-Einheit
export const ART_ZONE_PAD = 400; // px über den Zonenradius hinaus: Gegner/Truppen so nah an der Zone zählen als Front in der Zone
export const ART_ENGAGE_R = 1600; // px: sichtbare gegnerische Bodeneinheiten so nah an eigenen Feldtruppen gelten als Frontkontakt
export const ART_FOB_MIN = 120; // px: eine eigene FOB näher am Frontanker zählt nicht als Rückzugsrichtung (sonst Richtung Hauptstadt)
// Mörsertrupp und Raketenwerfer (Paket K2, angepasst in „KI-Artillerie an der Front“, nicht auf Leicht): ab ARTY_ARMY Kampfeinheiten
export const ARTY_ARMY = 12; // eigene Kampfeinheiten, ab denen die KI Mörsertrupps und einen Raketenwerfer ausbildet
export const MORTAR_MAX = 2; // höchstens so viele Mörsertrupps (Infanterie, Kaserne)
export const MLRS_MAX = 1; // höchstens so viele Raketenwerfer (Fabrikhalle)
export const ARTY_MONEY = 200; // Geldreserve für Artillerie (Mörsertrupp: Preis + Reserve; Raketenwerfer: ab Reserve, damit produce() auf ihn spart)
export const ARTY_FIRE_TYPES = ['mortarteam', 'pzh', 'mlrs']; // Einheiten, die die KI auf Ziele schießen lässt (Befehl mortarTarget, alle indirekten)
export const ARTY_FIRE_EVERY = 4; // s zwischen zwei Zielwahlen je Artillerie-Einheit (sie wählt neu oder schweigt)
export const ARTY_GROUP = 3; // sichtbare gegnerische Einheiten innerhalb ARTY_GROUP_R, ab denen die Gruppe ein Ziel ist
export const ARTY_VEH_GROUP = 2; // sichtbare gegnerische Fahrzeuge innerhalb ARTY_GROUP_R, ab denen die Gruppe ein Ziel ist
export const ARTY_GROUP_R = 140; // px Umkreis, in dem Gegner als eine Gruppe zählen
export const ARTY_HV_TYPES = ['mortarteam', 'pzh', 'mlrs', 'sam', 'gepard', 'flak']; // gesehene gegnerische Artillerie und Flugabwehr: auch einzeln ein Ziel
export const ARTY_DEF_BLDGS = ['mortar', 'aa', 'phalanx', 'tower', 'fob']; // vorrangige gegnerische Gebäude (Verteidigung und FOBs) vor Mauern/sonstigen
// Luft (Paket K3, nicht auf Leicht): Aufklärungsdrohne am Heliport, Kamikazedrohnen gegen gegnerische Panzer nahe der Konfliktzone
export const DRONE_ARMY = 10; // eigene Kampfeinheiten, ab denen die KI eine Aufklärungsdrohne ausbildet (ein Stück, Heliport)
export const DRONE_FROM = 240; // s Spielzeit, ab der die Aufklärungsdrohne kommt (nach dem Späher)
export const DRONE_MONEY = 800; // Geld, das nach dem Kauf einer Aufklärungsdrohne übrig bleiben muss (Festung und Gebäude gehen vor)
export const FPV_ARMY = 12; // eigene Kampfeinheiten, ab denen die KI Kamikazedrohnen ausbildet
export const FPV_MAX = 2; // höchstens so viele Kamikazedrohnen gleichzeitig (Heliport)
export const FPV_MONEY = 600; // Geld, das nach dem Kauf einer Kamikazedrohne übrig bleiben muss
export const FPV_EVERY = 6; // s zwischen zwei Zielbefehlen an die Kamikazedrohnen (wer bereit ist, bekommt ein Ziel)
export const FPV_TARGET_PRIO = { pzh: 1, mlrs: 1, sam: 2, gepard: 2, tank: 3, tank2: 3, commander: 4, ifv: 5 }; // Zielrangfolge der Kamikazedrohnen (Paket „KI-Aufklärung und SEAD“; kleinere Zahl = höhere Priorität)
export const FPV_RANGE_SHARE = 0.85; // Anteil der Einweg-Flugreichweite einer Kamikazedrohne als Einsatzradius
// Aktive Luftaufklärung und SEAD (Paket „KI-Aufklärung und SEAD“, combat.js / produce.js)
export const PATROL_FLANK_FWD = 0.35; // Anteil des Zonenradius Richtung Gegner für die Flanken-Wegpunkte der Luftaufklärung (Klassisch)
export const PATROL_FLANK_LAT = 0.55; // Anteil des Zonenradius seitlich der Zonenachse für die Flanken-Wegpunkte (Klassisch)
export const PATROL_PEEK_FWD = 0.92; // Anteil des Zonenradius Richtung gegnerischer Anmarsch-/FOB-Korridor (Klassisch, ohne Überflug der feindlichen Basis)
export const PATROL_PEEK_LAT = 0.25; // Anteil des Zonenradius seitlicher Versatz beim Korridor-Blick, damit Späher und Drohne sich nicht überlappen
export const PATROL_FOB_STANDOFF = 320; // px Abstand auf der eigenen Seite einer gemerkten gegnerischen FOB (in Sichtweite, ohne Überflug ihrer Abwehr)
export const PATROL_ARRIVE = 180; // px: ab diesem Abstand zum aktuellen Patrouillenpunkt schaltet die Luftaufklärung auf den nächsten Wegpunkt weiter
export const PATROL_HOLD = 25; // s: Höchstzeit je Patrouillenpunkt, bevor weitergeschaltet wird (verhindert Hängenbleiben bei Ausweichmanövern)
export const PATROL_MARGIN = 160; // px: Mindestabstand eines Patrouillenpunkts vom Kartenrand
export const SEAD_UNIT_TYPES = ['sam', 'gepard', 'flak', 'manpads']; // gegnerische Flugabwehr-Einheiten für die SEAD-Priorisierung
export const SEAD_BLDG_TYPES = ['aa']; // gegnerische Flugabwehr-Gebäude für die SEAD-Priorisierung
export const SEAD_ROOFS = ['sam', 'flak']; // Dachaufbauten auf Gefechtstürmen, die als gegnerische Flugabwehr zählen
export const SEAD_MEMORY = 45; // s: so lange bleibt eine gesichtete gegnerische Flugabwehr-Position für SEAD gemerkt
export const SEAD_STALE_R = 120; // px: sichtbare gemerkte Flugabwehr, die weiter als das von ihrer letzten Stelle weg ist, wird gelöscht
export const SEAD_ZONE_PAD = 450; // px über den Zonenradius hinaus: gegnerische Flugabwehr so nah an der Zone gilt als luftblockierend
export const SEAD_PRIO = { sam: 1, gepard: 2, tower: 2, aa: 3, flak: 4, manpads: 5 }; // SEAD-Zielrangfolge für Artillerie (kleinere Zahl = höhere Priorität)
export const JAM_PUSH_AHEAD = 120; // px: Störsender rückt bei gegnerischer Lenk-Flugabwehr so weit vor den Front-Schwerpunkt Richtung Flugabwehr/Zone
// Pioniere (Paket K4, repariert in „KI-Pioniere reparieren“, nicht auf Leicht): legen Minen im Bauradius der vordersten FOB
// Richtung Zone/Gegner (Befehl layMine) und räumen sichtbare gegnerische Minen
export const SAPPER_ARMY = 12; // eigene Kampfeinheiten, ab denen die KI Pioniere ausbildet (Kaserne)
export const SAPPER_MAX = 2; // höchstens so viele Pioniere (Kaserne)
export const SAPPER_MONEY = 800; // Geld, das nach dem Kauf eines Pioniers übrig bleiben muss (Festung und Drohnen gehen vor)
export const MINE_EVERY = 15; // s zwischen zwei Minenbefehlen je Pionier (ein Befehl = eine Mine)
export const MINE_FROM = 0.3; // Anteil des Bauradius der vordersten FOB (Richtung Zone/Gegner), ab dem Minen liegen (die FOB selbst bleibt frei)
export const MINE_TO = 0.85; // Anteil des Bauradius der vordersten FOB, bis zu dem Minen liegen (sicher innerhalb des FOB-Lagers)
export const MINE_SPREAD = 60; // px: seitliche Streuung der Zufallspunkte um die Zufahrtsrichtung
export const MINE_ROAD = 60; // px: liegt eine Straße oder ein Feldweg so nah, legt der Pionier die Mine darauf
export const MINE_BLDG = 50; // px: eigene Gebäude so nah – dort keine Mine
export const MINE_TRIES = 6; // Zufallspunkte je Minenbefehl
export const MINE_SWEEP_EVERY = 4; // s zwischen zwei Minenräum-Befehlen je Pionier
export const MINE_SWEEP_SAFE = 300; // px: kein Minenräumen, solange sichtbare gegnerische Kampfeinheiten so nah an der Mine stehen
// Versorger, Pendler und Werk als Quelle (logistics.js)
export const SUPPLY_MIN = 0.25; // Versorger lädt nach, wenn die Ladung unter diesem Anteil liegt
export const VERS_STOCK_MIN = 100; // Lagerstand einer FOB, ab dem der Versorger dort Munition oder Treibstoff lädt
export const VERS_LOAD_EVERY = 6; // s zwischen zwei Ladebefehlen an einen Versorger
export const VERS_MOVE_DIST = 120; // px: der Versorger fährt erst neu, wenn sein Wunschplatz so weit vom letzten Ziel entfernt liegt
export const VERS_MOVE_EVERY = 4; // s zwischen zwei Fahrbefehlen an einen Versorger
export const SURPLUS_MIN = 120; // Pendler fährt nur, wenn die Quelle so viel Überschuss hat
export const ROUTE_HOLD = 20; // s, früheste Neuplanung einer Pendler-Route
export const PEND_NEED_MIN = 0.3; // Anteil des Sollbestands, der einer FOB fehlen muss, bevor ein Pendler für sie fährt
export const PEND_ZONE_BOOST = 1.5; // Gewicht des Bedarfs der Zonen-FOB bei der Wahl des Pendlerziels (Faktor)
export const PEND_HOME_BOOST = 1.2; // Gewicht des Bedarfs der Hauptstadt bei der Wahl des Pendlerziels (Faktor)
export const SURPLUS_KEEP = 0.5; // Anteil des Sollbestands, den eine FOB als eigenen Vorrat behält, bevor sie Überschuss abgibt
export const ROUTE_LOAD = 50; // Ladung eines LKW (Einheiten): ab ihr gilt die Route als beladen, sie lohnt die Abgabe
export const ROUTE_STOCK = 60; // Lagerstand einer Quell-FOB, ab dem eine Pendler-Route weiterläuft
export const ROUTE_NEED_MIN = 0.1; // Anteil des Bedarfs, unter dem eine Pendler-Route endet (Ziel ist fast voll)
export const WORK_SOURCE_NEAR = 0.5; // Pendler holt am eigenen Werk (Ausgangslager), wenn es höchstens so weit von der Bedarfs-FOB liegt wie die beste FOB-Quelle mal diesen Faktor (oder keine FOB Überschuss hat)
export const WORK_SOURCE_TRUCKS = 1; // so viele KI-LKW pendeln höchstens gleichzeitig ab demselben Werk
export const WORK_SOURCE_MIN_RATE = 0.2; // Ware je s: ein Werk taugt als Quelle für Pendler nur, wenn es gerade mindestens so viel erzeugt (sonst zählt nur sein Ausgangslager ab SURPLUS_MIN)
// Häuserkampf: Häuser besetzen, stürmen und ausbauen (combat.js)
export const GARRISON_SHARE = 0.4; // Anteil der Infanterie in der Zone, der Stadthäuser besetzt (Häuserkampf)
export const GARRISON_RANGE = 500; // ein Soldat geht nur in ein Haus in diesem Umkreis
export const GARRISON_EVERY = 8; // s zwischen zwei Besetzungsrunden
export const STORM_EVERY = 8; // s zwischen zwei Prüfungen, ob die KI ein vom Gegner besetztes Haus stürmt (Häuserkampf II)
export const STORM_RANGE = 450; // px: freie Infanterie in diesem Umkreis um das Haus zählt als Sturmtruppe
export const STORM_RATIO = 2; // so viele Stürmer je Besatzer braucht die KI mindestens
export const STORM_WIRE = 1.5; // hat das Haus Stacheldraht, steigt dieses Verhältnis um diesen Faktor
export const STORM_MIN = 3; // und mindestens so viele Stürmer insgesamt
export const STORM_MAX = 8; // höchstens so viele Stürmer gehen los (die nächsten zuerst)
export const STORM_MARCH = true; // auch Infanterie im Angriffsmarsch mit Ziel in der Konfliktzone darf stürmen (seit „KI stürmt Häuser wirklich“; sonst nur freie)
export const HOUSE_WORK_EVERY = 10; // s zwischen zwei Ausbau-Runden für die eigenen Besatzungshäuser
export const HOUSE_WORK_ORDER = ['sandbags', 'wire', 'mgnest']; // Reihenfolge, in der die KI ein Haus ausbaut (Schlüssel aus BALANCE.garrison.works)
export const HOUSE_WORK_RESERVE = 400; // Geld, das nach dem Preis eines Ausbaus übrig bleiben soll
// Versorgungskisten (logistics.js)
export const CRATE_EVERY = 6; // s zwischen zwei Runden der Kistensuche
export const CRATE_RANGE = 5500; // ein Soldat holt nur Kisten in diesem Umkreis 
export const CRATE_ZONE_PEN = 800; // px: Malus für Soldaten in der Konfliktzone bei der Wahl des Kistenholers (sie verdienen dort Geld)
// Kommandeur (combat.js / produce.js)
export const CMD_BEHIND = 220; // Kommandeur steht so weit hinter dem Schwerpunkt der Armee (seine Aura reicht 300 px)
export const CMD_FRONT = 120; // px: bei nahen Gegnern weicht der Kommandeur auf einen Punkt so weit vor der Hauptstadt (Richtung Zone) aus
export const CMD_FIELD_MIN = 3; // Kampfeinheiten draußen, ab denen der Kommandeur dem Schwerpunkt folgt (sonst wartet er am Sammelpunkt)
export const CMD_DANGER = 450; // sichtbare Gegner so nah: der Kommandeur weicht zur Hauptstadt aus
export const CMD_MOVE = 200; // neuer Marschbefehl erst, wenn der Wunschplatz so weit vom alten Ziel liegt
export const CMD_ARRIVED = 0.5; // Anteil von CMD_MOVE: steht der Kommandeur so nah am Wunschplatz, bekommt er keinen Befehl
export const CMD_RESERVE = 300; // Geld, das nach der Ausbildung eines neuen Kommandeurs übrig bleiben soll
export const CMD_FROM = 90; // s Spielzeit, ab der ein gefallener Kommandeur ersetzt wird
// Forschung (produce.js)
export const UPGRADES = ['tank', 'inf', 'ifv', 'aa', 'elec', 'def', 'heli', 'jet', 'cas', 'log', 'art']; // Forschung: Stränge nach Vorliebe (Schlüssel aus RESEARCH.lanes); die KI forscht Stufe für Stufe, in jeder Stufe in dieser Reihenfolge
export const UNLOCK_ORDER = ['ifv', 'tank', 'mortarteam', 'manpads', 'littlebird', 'drone', 'sniper', 'recovery', 'transporter', 'jammer', 'f16', 'fpv', 'gunship', 'pzh', 'gepard', 'tank2', 'a10', 'mlrs', 'c130', 'u2', 'f22']; // Forschung: Reihenfolge, in der die KI Einheiten freischaltet
export const UPGRADE_RESERVE = 400; // Geld, das nach einer Verbesserung übrig bleiben soll (sie kommt nur aus Überschuss)
export const UPGRADE_QUEUE = 1; // wartende Forschungen hinter der laufenden (mehr nimmt die KI nicht an)
export const UPGRADE_LEAN_MUL = 2; // Faktor auf UPGRADE_RESERVE, wenn der Schwierigkeitsgrad Leicht keine Forschung hat (cfg.upgrades aus)
// Brücken und Straßen räumen (build.js)
export const BRIDGE_EVERY = 10; // s zwischen zwei Prüfungen der eigenen Brücken
export const BRIDGE_RESERVE = 150; // Geld, das nach dem Wiederaufbau einer Brücke übrig bleiben soll
export const ROAD_REPAIR_EVERY = 10; // s zwischen zwei Prüfungen auf Schutt eigener Straßen (Paket „Straßen“): je Prüfung höchstens ein Baufahrzeug zum Räumen
export const ROAD_REPAIR_SAFE = 400; // px: kein Räumen, solange sichtbare gegnerische Kampfeinheiten so nah am Schutt stehen
// Festung und Verteidigung an den FOBs (build.js)
export const FORT_EVERY = 15; // s zwischen zwei Ausbau-Runden der Festung (der Befehl ergänzt nur, was fehlt)
export const FORT_BM_MIN = 250; // Baumaterial im Lager der FOB, ab dem der Ausbau beginnt (damit Mauern nicht alles aufbrauchen)
export const FORT_CREW_RANGE = 800; // ein freier Schütze geht nur in einen Turm in diesem Umkreis
export const FORT_CREW_GIVEUP = 60; // s: wer so lange mit Befehl „in den Turm“ nicht drin ist, kommt nicht hin (eingeschlossen) und zählt nicht mehr
export const FORT_CREW_EVERY = 90; // s: fehlt Turmbesatzung in der Nähe, bildet die KI höchstens so oft Schützen dafür aus (Paket „Turmbesatzung“)
export const FORT_CLEAR = 224; // px ab Mitte einer FOB: Mörser und Flak bauen die KI außerhalb des Mauerrings (sonst belegen sie die Ringzellen)
export const FORT_ROOFS = ['mortar', 'sam', 'flak']; // Reihenfolge der Dachaufbauten je Festung (mit gegnerischen Luftzielen zuerst SAM)
export const DEF_FULL_FOBS = 2; // fertige FOBs, ab denen die KI die volle Verteidigung baut (sonst nur bei Alarm an der Hauptstadt)
export const DEF_BUSY_MAX = 2; // unfertige Baustellen (ohne FOB), ab denen kein weiterer Verteidigungsbau beginnt (Baufahrzeug ausgelastet)
export const DEF_PER_FOB = 1; // Mörser bzw. Flugabwehr je FOB
export const DEF_ZONE_MORTARS = 2; // Mörser an der Zonen-FOB (Brennpunkt)
export const DEF_RING_MIN = 130; // px: Verteidigungsgebäude stehen mindestens so weit vom FOB-Mittelpunkt (bei Festungen gilt FORT_CLEAR)
export const DEF_RING_MAX = 330; // px: ... und höchstens so weit
export const FORT_WANT = { bm: 150, mun: 150 }; // zusätzlicher Soll-Lagerstand einer ausgebauten FOB (Nachschub für Mörser, Flak, Reparatur)
// Transporthubschrauber und Kampfflugzeuge (produce.js / combat.js jets)
export const HELI_MIN_MONEY = 300; // so viel über seinem Preis spart die KI auf den Transporthubschrauber (erst bei einer Festung), keine Kampfeinheiten bis dahin; gekauft wird ab seinem Preis
export const JET_GROUP = 2; // so viele startbereite F-16 fliegen zusammen los (Zahl der Jets und Reserve: CITY.ai.jets/jetReserve)
export const JET_EVERY = 6; // s zwischen zwei Startbefehlen an die Jets
export const JET_STEEL_LOTS = 10; // fehlt Stahl für ein Flugzeug, kauft sie davor höchstens so viele Lose am Markt (combat.js steelFor)
// Sparlogik für Kampfflugzeuge (Paket „KI-Sparlogik“, combat.js jets): begrenzt die Sparphase und schützt die Bodentruppen
export const JET_SAVE_MIN_ARMY = 10; // eigene Kampfeinheiten, unter denen die KI nicht auf einen Jet spart (Bodentruppen zuerst)
export const JET_SAVE_MAX = 120; // s: längste Sparphase je Versuch auf einen Jet; danach bricht sie ab und bildet wieder Bodentruppen aus
export const JET_SAVE_PAUSE = 180; // s Pause nach einem abgebrochenen Sparversuch, bevor die KI erneut auf einen Jet spart
export const JET_SAVE_COOLDOWN = 60; // s Pause nach einer Jet-Bestellung, bevor die KI wieder für den nächsten Jet spart (Bodentruppen nachziehen)
// Kampfhubschrauber im Einsatz (Paket „Hubschrauber im Gefecht“, combat.js gunshipOps): Luftnahunterstützung vom Heliport aus
export const GUN_EVERY = 4; // s zwischen zwei Einsatzentscheidungen
export const GUN_HP = 0.5; // unter diesem Anteil der Trefferpunkte landet er am Heliport (Reparatur)
export const GUN_HP_BACK = 0.9; // und startet erst ab diesem Anteil wieder
export const GUN_FUEL = 0.9; // startet erst mit so viel Treibstoff (Anteil)
export const GUN_AMMO = 0.25; // startet erst ab diesem Munitionsanteil (verhindert Leer-Start-Schleife nach leer geschossenen Waffen)
export const GUN_MIN = 200; // Geldwert der gegnerischen Gruppe mit Kontakt zu eigenen Truppen, ab dem er startet (Paket „KI-Heliports und Kampfhubschrauber“, vorher 300)
export const GUN_REACH = 0.45; // Einsatzradius vom Heliport: Anteil seiner Reichweite (Tempo × Flugzeit = Treibstoff ÷ Verbrauch), deckt auch ferne Eroberungsflaggen (vorher 0,4)
export const GUN_AA_MARGIN = 100; // px über die Reichweite gesehener reiner Flugabwehr (Flak, SAM, Gepard, Fliegerfaust) hinaus: Ziele darin greift er nicht an
export const GUN_HOME_R = 600; // px: Gegner so nah an eigenen Gebäuden (FOB, Stadt) gelten als Kontakt, auch ohne eigene Truppen daneben
export const GUN_CHASE = 800; // px: in der Luft ohne Ziel greift er die nächste Gruppe so nah an, sonst landet er
// Luftschlag der KI (Paket „Aufklären und Luftschlag“, combat.js strikeTarget): Jets mit Bodenwaffen greifen gesehene Gruppen an und landen danach
export const STRIKE_EVERY = 20; // s zwischen zwei Luftschlägen
export const STRIKE_MIN = 450; // Geldwert der Gegner um das Ziel, ab dem sich ein Luftschlag lohnt (Paket „KI-Luftschläge und Kerosin“, vorher 800)
export const STRIKE_CLUSTER_R = 320; // px: gesehene Gegner so nah am Ziel zählen zu seinem Wert (Gruppe; vorher 180)
export const STRIKE_CONTACT_R = 500; // px: stehen eigene Bodeneinheiten so nah am Ziel, gilt es als Feindkontakt
export const STRIKE_CONTACT_MUL = 1.5; // Wert eines Ziels mit Feindkontakt mal so viel (eigene Truppen entlasten)
export const STRIKE_AA_MARGIN = 150; // px über die Reichweite gesehener Flugabwehr hinaus: Ziele darin greift sie nicht aus der Luft an
export const STRIKE_AIR_MIN = 1000; // Geldwert eines feindlichen Luftziels, ab dem Mehrzweckjets einen verfügbaren Boden-Luftschlag dafür zurückstellen (Drohne/Späher/FPV lenken nicht ab)
export const RECON_FOBS = 2; // so viele gesehene gegnerische FOBs überfliegt die U-2 reihum mit Zone und Hauptstadt
export const STRIKE_AA_DMG = 20; // Schaden je Treffer gegen Flugzeuge, ab dem eine Waffe als Flugabwehr gilt (MG zählt nicht)
export const JET_QUEUE = 2; // so viele F-16 höchstens in der Warteschlange eines Fliegerhorsts
// Eroberung (js/ai/army/conquest.js, PRD §7 „Eroberung“): Flaggen als Angriffsziele, jeder gegen jeden
export const CQ_HOLD = 2; // so viele Einheiten bleiben als Wache an einer eingenommenen Flagge, der Rest zieht zur nächsten
export const CQ_EVERY = 6; // s zwischen zwei Marschbefehlen an dieselbe Flaggengruppe
export const CQ_LEADER = 1500; // px, um die eine Flagge des führenden Gegners näher wirkt (der Führende wird gezielt angegriffen)
export const CQ_NEUTRAL = 1000; // px, um die eine neutrale Flagge näher wirkt (leichte Beute zuerst)
export const CQ_GUARD = 220; // px Zuschlag je gegnerischer Einheit im Gebiet (stark besetzte Flaggen später)
export const CQ_SPAWN_EVERY = 15; // s, so oft wählt die KI die Flagge, an der neue Einheiten erscheinen (nicht auf Leicht)
export const CQ_TAKEN_MALUS = 2; // Vielfaches der Zonengröße: eine Flagge, die eine andere Gruppe schon anfliegt, wirkt so viel weiter weg (verteilen)
export const CQ_CONTACT = 300; // px: Kontaktradius; wer im Gebiet ohne Gegner in diesem Umkreis steht, rückt auf sie zu
export const CQ_MAST_SHARE = 0.35; // Anteil der Zonengröße: wer weiter als das vom Fahnenmast der Flagge steht, rückt zum Einnehmen heran
export const CQ_DEFEND = 3000; // px, um die eine umkämpfte oder verlierende eigene Flagge näher wirkt (höchste Dringlichkeit)
export const CQ_DEFEND_LOSS = 1500; // px Zusatz-Bonus je verlorenem Anteil am eigenen Flaggenbalken (1 − f.p)
export const CQ_DEFEND_R = 2.5; // Vielfaches der Zonengröße: Reserven in diesem Umkreis rücken zur Verteidigung einer bedrohten eigenen Flagge aus
export const CQ_DEFEND_MIN = 2; // Mindestzahl freier Reserven für einen Entsatzangriff auf eine umkämpfte eigene Flagge
export const CQ_DEFEND_URGENT = 0.7; // Balkenstand einer eigenen Flagge, unter dem auch einzelne nahe Reserven sofort zum Entsatz ausrücken
export const CQ_STAGE_R = 1.15; // Vielfaches der Zonengröße: Reserven so nah am Sammelpunkt zählen zur gemeinsamen Einsatzgruppe
export const CQ_RALLY_EVERY = 8; // s zwischen zwei Sammelbefehlen an ferne Reserven Richtung Sammelpunkt
export const CQ_GROUP_MIN = 5; // Mindestzahl Einheiten einer gebündelten Einsatzgruppe gegen eine besetzte oder feindliche Flagge
export const CQ_TIMEOUT_MIN = 3; // Mindestzahl Einheiten nach Ablauf der Geduld (CQ_PATIENCE), damit kleine Reste nicht ewig warten
export const CQ_WAVE_SHARE = 0.65; // Anteil von attackStrength als Mindestwert einer Einsatzgruppe in der Eroberung
export const CQ_ODDS = 1.2; // Verhältnis zur geschätzten Gegnerstärke im Zielgebiet (wie WAVE_ODDS)
export const CQ_PATIENCE = 90; // s ohne gebündelten Angriff, bis die geforderte Stärke auf CQ_PATIENCE_MIN sinkt
export const CQ_PATIENCE_MIN = 0.45; // Untergrenze des Geduld-Faktors in der Eroberung
export const CQ_SNATCH_MIN = 3; // Mindestzahl Einheiten für einen schnellen Vorstoß auf eine unverteidigte neutrale Flagge
export const CQ_SNATCH_MAX = 4; // Höchstzahl Einheiten eines schnellen Vorstoßes auf eine unverteidigte neutrale Flagge (sofern genug Reserven bleiben)
export const CQ_FOB_ENEMY_R = 900; // px: lokaler Prüfkreis für sichtbare Gegner um einen Zonen-FOB-Bauplatz in der Eroberung
export const CLUSTER_R = 650; // px: Umkreis für die größte Kampfgruppe (mainCluster: Kommandeur, Begleiter und Versorger folgen dem Hauptgefecht)
// Deckung (Paket „Deckung“, js/ai/army/cover.js, PRD §10): Infanterie gräbt sich in der Zone mit Sandsack-Stellungen ein und besetzt sie
export const FIELD_EVERY = 8; // s zwischen zwei Bauaufträgen für Sandsack-Stellungen
export const FIELD_MAX = 12; // so viele eigene Sandsack-Stellungen hält die KI höchstens (alle Teile der Karte zusammen)
export const FIELD_R = 220; // px: steht im Umkreis einer untätigen Infanterie in der Zone keine eigene Stellung, baut sie eine
export const FIELD_AHEAD = 48; // px: so weit vor dem Bauer, Richtung Feind, entsteht die Stellung
export const FIELD_TRIES = 5; // so viele Plätze (gefächert um die Feindrichtung) probiert sie, wenn der erste belegt ist
export const FIELD_FAN = 0.6; // Bogenmaß zwischen zwei probierten Richtungen
export const FIELD_FOE_R = 1500; // px: der nächste gesehene Gegner bestimmt die Feindrichtung, sonst die Richtung weg von der Hauptstadt
export const COVER_EVERY = 4; // s zwischen zwei Befehlen „in die Stellung“
export const COVER_R = 180; // px: untätige Infanterie so nah an einer freien eigenen Stellung geht hinein
export const COVER_SEATS = 2; // so viele Soldaten passen in eine Sandsack-Stellung
export const COVER_SEAT_R = 16; // px um die Mitte: wer so nah steht, sitzt schon in der Stellung
export const COVER_SEAT_OFF = 10; // px: zwei Plätze links und rechts der Mitte, entlang der Längsseite
// Einheiten-Mikro (Paket „KI-Einheiten-Mikro“, js/ai/army/combat.js / produce.js): Scharfschützen, HP-Rückzug, Räumen, Fokusfeuer
export const SNIPER_BEHIND = 160; // px: Scharfschützen halten so weit hinter der Frontlinie (überwachen aus sicherer Entfernung)
export const SNIPER_HIGH_R = 140; // px: Suchradius für eine Kuppe (Höhenvorteil) an der Scharfschützen-Stellung
export const SNIPER_NEAR = 120; // px: steht der Scharfschütze so nah an seiner Stellung, legt er sich hin statt neu zu laufen
export const SNIPER_DANGER = 220; // px: sichtbare gegnerische Bodeneinheiten so nah lösen ein Ausweichen des Scharfschützen aus
export const SNIPER_RETREAT_STEP = 240; // px: Ausweichstrecke eines bedrängten Scharfschützen Richtung eigene Basis
export const SNIPER_EVERY = 5; // s zwischen zwei Stellungswechseln eines Scharfschützen
export const SNIPER_FLEE_EVERY = 2; // s zwischen zwei Ausweichbefehlen eines bedrängten Scharfschützen
export const RETREAT_HP_VEH = ['tank', 'tank2', 'pzh', 'mlrs', 'gepard', 'ifv']; // teure Fahrzeuge, die bei schwerem Schaden zur Reparatur abziehen
export const RETREAT_HP = 0.35; // Anteil maxHp, unter dem teure Fahrzeuge zur Reparatur (Bergepanzer / Fabrikhalle / FOB) abziehen
export const RETREAT_INF_HP = 0.35; // Anteil maxHp, unter dem verwundete Infanterie zu Sanitäter oder Krankenhaus abzieht
export const RETREAT_HP_BACK = 0.75; // Anteil maxHp, ab dem reparierte Fahrzeuge bzw. geheilte Infanterie wieder ins Gefecht zurückkehren
export const RETREAT_REPAIR_NEAR = 120; // px: Abstand zu Bergepanzer, Fabrikhalle, Sanitäter oder Krankenhaus, ab dem kein neuer Rückzugsbefehl nötig ist
export const UNGARRISON_HP = 0.25; // Anteil maxHp, unter dem beschossene eigene Häuser und Türme geräumt werden (schützt vor Einsturzschaden)
export const UNGARRISON_HIT_RECENT = 6; // s: ein Treffer innerhalb dieser Zeit gilt als aktiver Beschuss für die Räumung
export const UNGARRISON_SAFE_R = 1200; // px: Mindestabstand zu sichtbaren Gegnern, ab dem ein eigenes Haus im Hinterland der Eroberung als sicher gilt
export const UNGARRISON_REAR_DIST = 1.4; // Vielfaches der Flaggengröße: Mindestabstand zu fremden/umkämpften Flaggen, damit eine Flagge als Hinterland zählt
export const FOCUS_TYPES = ['commander', 'fobTruck', 'pzh', 'mlrs']; // Hochwertziele für gezieltes Fokusfeuer in Prioritätsreihenfolge
export const FOCUS_EVERY = 4; // s zwischen zwei Fokusfeuer-Prüfungen
export const FOCUS_RANGE = 450; // px: Umkreis um ein Hochwertziel, in dem nahe freie/vorrückende Einheiten zum Fokusfeuer herangezogen werden
export const FOCUS_MAX = 4; // höchstens so viele Einheiten erhalten gleichzeitig einen gezielten Angriffsbefehl auf dasselbe Hochwertziel
export const FOCUS_HOUSE_RANGE = 450; // px: Umkreis um ein vom Gegner besetztes Haus für Flammenwerfer und schwere Anti-Gebäude-Einheiten
export const FOCUS_HOUSE_MAX = 3; // höchstens so viele Spezialisten greifen gleichzeitig dasselbe besetzte Haus gezielt an
export const FOCUS_STRUCT_DMG = 60; // Mindest-Gebäudeschaden einer Waffe (damage.struct), ab dem eine Einheit als schwere Anti-Gebäude-Einheit zählt
// Forschungs-Fähigkeiten (Paket „KI-Fähigkeiten“, combat.js useAbilities / popSmoke, Normal und Schwer): Nebelwerfer (log5) und Minenleger (log7)
export const SMOKE_VEH_TYPES = ['tank', 'tank2', 'ifv', 'pzh', 'gepard', 'sam']; // Bodenfahrzeuge, die bei Beschuss oder Rückzug Nebelwerfer zünden
export const SMOKE_HIT_WINDOW = 4; // s: Treffer innerhalb dieser Zeit zählen als aktiver Beschuss (u.lastHitTime > g.time - SMOKE_HIT_WINDOW)
export const SMOKE_HP = 0.75; // Anteil der Trefferpunkte, unter dem ein Fahrzeug oder Hubschrauber unter aktivem Beschuss Nebel wirft
export const SMOKE_CLOSE_R = 420; // px: Nahkontakt-Radius für schweres gegnerisches Feuer (Nebel sofort, auch über SMOKE_HP)
export const SMOKE_HEAVY_FOES = 3; // sichtbare bewaffnete Gegner innerhalb SMOKE_CLOSE_R, ab denen sofort Nebel geworfen wird
export const ENG_MINE_FOB_R = 650; // px: Umkreis einer vorderen FOB, in dem ein untätiges Baufahrzeug eine Forschungs-Mine legt
export const ENG_MINE_ROAD_R = 120; // px: Abstand zu einer Straßenzufahrt Richtung Zone/Gegner, ab dem ein untätiges Baufahrzeug eine Mine legt
export const ENG_MINE_HOME_CLEAR = 360; // px: Mindestabstand zur eigenen Hauptstadt, damit Baufahrzeuge den Basisausgang nicht vermienen
export const ENG_MINE_SPACE = 80; // px: Mindestabstand zu eigenen Forschungs-Minen (game.mines), gegen doppeltes Legen an derselben Stelle
export const ENG_MINE_EVERY = 15; // s: Drosselung je Baufahrzeug zwischen zwei Minenbefehlen (zusätzlich zur Fähigkeits-Abklingzeit)
// Truppentransport (Paket „KI-Truppentransport“, js/ai/army/transport.js): mechanisierte Infanterie (IFV), Hubschrauber-Luftlandung und Fallschirmjäger (C-130)
export const MECH_INF_TYPES = ['flamer', 'at', 'rifleman']; // Infanteriearten für mechanisierten Transport, Hubschrauber-Luftlandung und Fallschirmjäger (Prioritätsreihenfolge)
export const MECH_MIN_DIST = 1800; // px: Mindestabstand zum Ziel einer Welle oder eines Überfalls, ab dem Infanterie in IFVs aufsitzt
export const MECH_BOARD_R = 450; // px: Suchradius um einen freien IFV nach aufzusitzender Infanterie derselben Gruppe
export const MECH_MIN_RIDERS = 2; // Mindestzahl Infanteristen je IFV, damit sich das Aufsitzen lohnt
export const MECH_BOARD_HP = 0.6; // Anteil maxHp, ab dem ein IFV neue Passagiere aufnimmt
export const MECH_DISMOUNT_DIST = 400; // px: sicherer Absitzabstand vor dem Ziel oder einem vom Gegner besetzten Haus
export const MECH_HOUSE_R = 450; // px: Umkreis um das Ziel zur Prüfung auf sichtbare feindlich besetzte Häuser für den Absitzpunkt
export const MECH_DISMOUNT_TRIGGER = 450; // px: Abstand zum Ziel, ab dem ein beladener IFV spätestens absitzt
export const MECH_ARRIVE_R = 80; // px: Abstand zum Absitzpunkt, ab dem ein beladener IFV absitzt
export const MECH_CONTACT_DISMOUNT = 350; // px: sichtbare bewaffnete Bodengegner so nah an einem beladenen IFV lösen sofortiges Absitzen aus
export const MECH_EMERGENCY_HP = 0.45; // Anteil maxHp, unter dem ein beladener IFV sofort absitzt (schützt Passagiere vor Verlust)
export const HELI_ASSAULT_EVERY = 90; // s Pause zwischen zwei Hubschrauber-Luftlandungen (Schwer)
export const HELI_ASSAULT_EVERY_NORMAL = 150; // s Pause zwischen zwei Hubschrauber-Luftlandungen (Normal)
export const HELI_ASSAULT_ARMY = 8; // Mindestzahl eigener Kampfeinheiten für eine Hubschrauber-Luftlandung
export const HELI_ASSAULT_HP = 0.7; // Anteil maxHp, ab dem ein Transporthubschrauber für Luftlandungen startet
export const HELI_ASSAULT_FUEL = 0.65; // Treibstoffanteil, ab dem ein Transporthubschrauber für Luftlandungen startet
export const HELI_ASSAULT_REACH = 0.42; // Anteil der Flugreichweite als maximaler Einsatzradius für Hubschrauber-Luftlandungen
export const HELI_BOARD_R = 900; // px: Suchradius um Transporthubschrauber bzw. Hauptstadt für die Luftlandegruppe
export const HELI_MIN_SQUAD = 3; // Mindestzahl Infanteristen für eine Hubschrauber-Luftlandung
export const HELI_MAX_SQUAD = 5; // Höchstzahl Infanteristen je Hubschrauber-Luftlandung (begrenzt auf seats)
export const HELI_AA_MARGIN = 150; // px über die Reichweite gesehener Flugabwehr hinaus: dort landet der Transporthubschrauber nicht
export const HELI_LZ_SAFE_R = 350; // px: Umkreis um die Hubschrauber-Landezone ohne sichtbare bewaffnete Bodengegner
export const HELI_MAX_GUARDS = 1; // höchstens so viele gegnerische Einheiten an einer Flagge für eine Hubschrauber-Luftlandung
export const HELI_FLANK_OFFSET = 700; // px: seitlicher Abstand einer Flankenkuppe von der Zonenmitte für klassische Luftlandungen
export const HELI_FLANK_HIGH_R = 240; // px: Suchradius nach einer Kuppe am klassischen Luftlandepunkt
export const HELI_EMERGENCY_HP = 0.4; // Anteil maxHp, unter dem ein beladener Transporthubschrauber sofort absetzt
export const PARA_MIN_ARMY = 14; // Mindestzahl eigener Kampfeinheiten für C-130-Fallschirmjäger (Schwer Spätspiel)
export const PARA_MIN_SQUAD = 4; // Mindestzahl Infanteristen für einen Fallschirmabsprung aus der C-130
export const PARA_MAX_SQUAD = 8; // Höchstzahl Infanteristen je Fallschirmabsprung (begrenzt auf seats)
export const PARA_BOARD_R = 1400; // px: Suchradius um die abgestellte C-130 am Fliegerhorst für Fallschirmjäger
export const PARA_AA_MARGIN = 220; // px über die Reichweite gesehener Flugabwehr hinaus: dort springen Fallschirmjäger nicht ab
export const PARA_LZ_SAFE_R = 400; // px: Umkreis um den Absprungpunkt ohne sichtbare bewaffnete Bodengegner
export const PARA_FOB_FLANK = 500; // px: Flankenabstand hinter/neben einer gemerkten gegnerischen FOB für den Absprung
export const PARA_ZONE_BEHIND = 0.75; // Anteil des Zonenradius hinter der Konfliktzone Richtung Gegner für klassische Absprünge
export const BOARD_TIMEOUT = 25; // s: Höchstzeit im Befehl „board“, bevor Einsteiger abgebrochen bzw. beladene Transporter losgeschickt werden
export const TRANSPORT_MAX_HOLD = 90; // s: Höchstzeit, die Passagiere in einem Transporter sitzen, bevor zwangsweise abgesetzt wird
// Hot Zone und Bohrer (Paket „KI-Hot-Zone“, Klassisch, combat.js army / build.js buildDrill & manageDrills / logistics.js)
export const HOT_HIGH_SHARE = 0.5; // Anteil von game.hot.r: Suchradius für eine Kuppe in der Hot Zone (bleibt sicher im Bonus-Kreis)
export const HOT_HOLD_SHARE = 0.4; // Anteil der freien Zonenverteidiger, die bei gegnerfreier/verstreuter Zone in die Hot Zone rücken
export const HOT_HOLD_MIN = 2; // Mindestzahl eigener Kampfeinheiten, die die Hot Zone halten sollen (sofern genug frei sind)
export const HOT_HOLD_EVERY = 6; // s zwischen zwei Verschiebebefehlen freier Zonenverteidiger in die wandernde Hot Zone
export const HOT_INSIDE_SHARE = 0.85; // Anteil von game.hot.r: Einheiten weiter außen rücken der wandernden Hot Zone nach
export const HOT_SCATTER_FOES = 3; // sichtbare Gegner in der Zone (außerhalb der Hot Zone), bis zu denen sie als verstreut gelten und ein Teil die Hot Zone besetzt
export const HOT_SCATTER_DIST = 450; // px: mittlere Gegner-Streuung in der Zone, ab der Gegner als verstreut gelten
export const DRILL_MAX = 1; // höchstens so viele Bohrer baut die KI (an der Zonen-FOB, Normal und Schwer, Klassisch)
export const DRILL_BM_MIN = 250; // Baumaterial im Lager der Zonen-FOB, ab dem die KI einen Bohrer baut (150 Preis + Puffer)
export const DRILL_FUEL_MIN = 80; // Treibstoff im Lager der Zonen-FOB, ab dem die KI einen Bohrer baut
export const DRILL_ACTIVATE_FUEL = 90; // Treibstoff-Puffer der versorgenden FOB, ab dem ein bereiter Bohrer gestartet wird
export const DRILL_WANT_FUEL = 100; // zusätzlicher Treibstoff-Sollbestand einer FOB mit Bohrer (Pendler liefern nach)
export const DRILL_GUARD_R = 600; // px: Umkreis der versorgenden FOB für eigene/gegnerische Bodentruppen bei der Bohrer-Aktivierung
export const DRILL_MIN_GUARDS = 2; // Mindestzahl eigener Bodeneinheiten nahe der Zonen-FOB, um den Bohrer bei umkämpfter Zone zu starten
export const DRILL_CONTEST_RATIO = 0.5; // Mindestverhältnis eigene zu sichtbaren gegnerischen Bodeneinheiten nahe der FOB für die Aktivierung
// Phalanx CIWS (Paket „KI-Phalanx und Feldstellungen“, build.js buildDefense / logistics.js, Normal und Schwer)
export const PHALANX_MAX = 1; // höchstens so viele Phalanx-Geschütze je Team (hohe Munitions- und Geld-Betriebskosten)
export const PHALANX_THREAT_UNITS = ['pzh', 'mlrs', 'mortarteam', 'gunship']; // gegnerische indirekte Artillerie und Kampfhubschrauber als Phalanx-Auslöser
export const PHALANX_THREAT_BLDGS = ['mortar']; // gegnerische indirekte Verteidigungsgebäude als Phalanx-Auslöser
export const PHALANX_HIT_WINDOW = 60; // s: Granaten- oder Lufttreffer an einer FOB innerhalb dieser Zeit lösen Phalanx aus
export const PHALANX_MONEY_RESERVE = 1000; // Geld, das nach dem Bau einer Phalanx übrig bleiben muss (schützt Wirtschaft und Feuerstoß-Unterhalt)
export const PHALANX_BM_RESERVE = 100; // Baumaterial-Reserve, die nach dem Bau im zahlenden FOB-Lager verbleiben muss
export const PHALANX_MUN_RESERVE = 100; // Munitions-Reserve, die nach dem Bau im zahlenden FOB-Lager verbleiben muss (sofort feuerbereit)
export const PHALANX_WANT_MUN = 150; // zusätzlicher Munitions-Sollbestand einer FOB mit Phalanx (Pendler halten Vorrat hoch)
// Baufahrzeug-Barrieren und Sandsacklinien (Paket „KI-Phalanx und Feldstellungen“, cover.js)
export const ENG_FIELD_EVERY = 15; // s zwischen zwei Bauaufträgen für Baufahrzeug-Barrieren (hesco / jersey)
export const ENG_FIELD_MAX = 12; // höchstens so viele eigene Hesco-/Jersey-Kacheln insgesamt je Team
export const ENG_FIELD_LEN = 3; // Kacheln je Baufahrzeug-Barriere (kurze Sperre quer zur Feindrichtung)
export const ENG_FIELD_BM_MIN = 450; // Baumaterial-Überschuss einer vorderen FOB, ab dem untätige Baufahrzeuge Barrieren bauen
export const ENG_FIELD_FOB_DIST = 260; // px Abstand einer FOB-Barriere vor der vorderen FOB Richtung Feind (außerhalb FORT_CLEAR, im Bauradius)
export const ENG_FIELD_CHOKE_DIST = 180; // px Abstand einer Sperre vor einem umkämpften Engpass bzw. einer Flagge Richtung Feind
export const ENG_FIELD_SPACE = 160; // px Mindestabstand zu bestehenden eigenen Barrieren (hesco / jersey)
export const ENG_FIELD_HOME_CLEAR = 360; // px Mindestabstand zur eigenen Hauptstadt (Basisausgang bleibt frei)
export const ENG_FIELD_ROAD_CLEAR = 48; // px Abstand zu eigenen Stadtstraßen, damit Versorgungswege frei bleiben
export const ENG_FIELD_SUPPLY_CLEAR = 110; // px Abstand zur direkten Nachschublinie zwischen Hauptstadt und eigenen FOBs
export const ENG_FIELD_ROAD_SCAN = 420; // px Suchradius ab einer vorderen FOB nach einer gegnerseitigen Straßenzufahrt als Engpass
export const SANDBAG_LINE_INF = 2; // untätige Infanteristen im Kampfgebiet, ab denen Schützen kurze Sandsacklinien anlegen
export const SANDBAG_LINE_LEN = 3; // Kacheln je kurze Sandsacklinie der Infanterie
export const SANDBAG_LINE_MAX = 12; // höchstens so viele eigene Sandsackwall-Kacheln (sandbag) je Team
// Pioniertechnik und Straßenkrieg (Paket „KI-Pioniertechnik und Straßenkrieg“, build.js / combat.js)
export const BRIDGELAYER_EVERY = 12; // s zwischen zwei Prüfungen für Brückenleger-Ausbildung und Behelfsbrücken (Flusskarten, Normal & Schwer)
export const BRIDGELAYER_MAX = 1; // höchstens so viele Brückenleger gleichzeitig (Fabrikhalle)
export const BRIDGELAYER_RESERVE = 250; // Geld, das nach dem Kauf eines Brückenlegers übrig bleiben soll
export const BRIDGELAYER_AXIS_R = 900; // px: Höchstabstand einer zerstörten Brücke zur Angriffsachse (Hauptstadt → Zone/Gegner)
export const BRIDGELAYER_ZONE_PAD = 600; // px über den Zonenradius hinaus: zerstörte Brücken so nah an der Zone gelten als Schlüsselbrücken
export const BRIDGELAYER_CONTEST_R = 550; // px: sichtbare bewaffnete Gegner so nah an einer zerstörten Brücke machen den Wiederaufbau unsicher
export const BRIDGELAYER_FAR_DIST = 1800; // px: ab diesem Abstand von der Hauptstadt gilt eine zerstörte Brücke als fern (Umgehungsbrücke sinnvoll)
export const BRIDGELAYER_SEARCH_R = 640; // px: Suchradius um eine zerstörte Schlüsselbrücke nach einer freien Flusszelle am Ufer
export const BRIDGELAYER_FLANK_MIN = 128; // px: Mindestversatz einer Flanken-Behelfsbrücke abseits einer umkämpften zerstörten Brücke
export const BRIDGELAYER_FLANK_PEN = 400; // px: Malus für Flusszellen näher als BRIDGELAYER_FLANK_MIN an einer zerstörten Brücke
export const BRIDGELAYER_SAFE_R = 360; // px: kein Brückenlegen, solange sichtbare bewaffnete Gegner so nah an der Flusszelle stehen
export const ROAD_SHELL_EVERY = 12; // s zwischen zwei Prüfungen auf gegnerische Stadtstraßen für Artillerie-Beschuss (Schwer)
export const ROAD_SHELL_ARTY_TYPES = ['pzh', 'mlrs']; // Artillerie-Einheiten, die ohne dringende Kampfziele gegnerische Stadtstraßen beschießen
export const ROAD_SHELL_HQ_R = 1400; // px: Umkreis um die gegnerische Hauptstadt, in dem Straßen als wichtige Versorgungsadern gelten
export const ROAD_SHELL_WORK_BONUS = 40; // Punkte: Bonus für eine gegnerische Straßenzelle direkt neben einem Werk, Bahnhof, Lagerhalle oder Ausbilder
export const ROAD_SHELL_HUB_BONUS = 15; // Punkte: Bonus für eine gegnerische Straßenzelle mit mindestens 2 Straßen-Nachbarn (Knotenpunkt)
export const ROAD_SHELL_HQ_BONUS = 30; // Punkte: Höchstbonus für Nähe zur gegnerischen Hauptstadt (nimmt linear bis ROAD_SHELL_HQ_R ab)
export const ROAD_SHELL_SAFE_R = 500; // px: Umkreis um eine gegnerische Straßenzelle ohne sichtbare Kampfeinheiten für einen Straßen-Überfall
export const PROP_FIRE_EVERY = 6; // s zwischen zwei Prüfungen auf gegnerische Feldstellungen (attackProp, Normal & Schwer)
export const PROP_FIRE_KINDS = ['sandbag_nest', 'hesco', 'jersey']; // gegnerische Feldstellungen, die Panzer und Artillerie gezielt räumen
export const PROP_FIRE_UNITS = ['tank', 'tank2', 'pzh', 'mlrs']; // Einheitenarten, die gegnerische Feldstellungen gezielt beschießen
export const PROP_FIRE_INF_R = 96; // px: sichtbare gegnerische Infanterie so nah an einer Feldstellung gilt als gedeckt
export const PROP_FIRE_VEH_R = 380; // px: eigene Bodenfahrzeuge so nah an einer blockierenden gegnerischen Barriere lösen Räumbeschuss aus
export const PROP_FIRE_RANGE = 420; // px: Suchradius für nahe Panzer um eine gesichtete gegnerische Feldstellung
export const PROP_FIRE_MAX = 2; // höchstens so viele Einheiten erhalten gleichzeitig attackProp auf dieselbe Feldstellung
export const EXCAV_EVERY = 15; // s zwischen zwei Prüfungen für Bagger-Ausbildung und Räumaufträge (dig, Normal & Schwer)
export const EXCAV_MAX = 1; // höchstens so viele Bagger gleichzeitig (Fabrikhalle)
export const EXCAV_RESERVE = 300; // Geld, das nach dem Kauf eines Baggers übrig bleiben soll
export const EXCAV_SAFE_R = 450; // px: kein Baggern, solange sichtbare bewaffnete Gegner so nah an der zu räumenden Zelle stehen


// ---- Strategieebene (Paket AISTR, js/ai/strategy.js, docs/superpowers/specs/frontline6-aistr.md) -------------------------
// Die KI wählt ein Strategieziel (ausbauen, Wirtschaft, Forschung, Luft, Angriff, verteidigen); es setzt Prioritäten (Faktoren),
// die die Fachmodule an ihren Schwellen lesen. Leicht und Schwer nutzen die Strategie nicht (alle Faktoren 1, Verhalten wie vor AISTR).
export const STRAT_DIFFS = ['normal']; // Schwierigkeiten mit Strategieebene und Persönlichkeit (Schwer ohne: in KI-gegen-KI-Duellen schwächer bzw. nicht nachweisbar stärker, Prüfnachweise AISTR und STYLE)
export const STRAT_EVERY = 20; // s Spielzeit zwischen zwei Neubewertungen (je Team versetzt um den Bruchteil team / Teamzahl)
export const STRAT_HOLD = 45; // s: so lange gilt ein Ziel mindestens (Verteidigen darf es früher ablösen)
export const STRAT_MARGIN = 0.15; // ein neues Ziel braucht so viel mehr Punkte als das aktuelle (Hysterese)
export const STRAT_JITTER = 0.02; // höchstens so viel Zufall (this.rng) auf jede Punktzahl: Gleichstände lösen sich je Seed verschieden
export const STRAT_START = 'expand'; // Startziel und Standard für Spielstände vor AISTR
export const STRAT_PRIO_MIN = 0.5; // Faktoren werden auf STRAT_PRIO_MIN … STRAT_PRIO_MAX begrenzt
export const STRAT_PRIO_MAX = 2; // obere Grenze der Faktoren
// Merkmale (0 … 1) der Lage, nur aus eigener Sicht und öffentlichen Daten (Zone, Flaggen, Spielzeit):
export const STRAT_EARLY = 300; // s: bis dahin zählt „früh“ (fällt linear von 1 auf 0)
export const STRAT_RICH = 1500; // Geld, ab dem die Kasse als voll gilt (Merkmal rich = 1)
export const STRAT_TECH_EVERY = 120; // s Spielzeit je Forschung, die die KI „im Plan“ hält (Merkmal techGap)
export const STRAT_CITY_PER_S = 0.5; // Stadtzellen je s Spielzeit, die die KI „im Plan“ hält (Merkmal cityGap)
export const STRAT_AIR_ARMOR = 3000; // Wert gesehener gegnerischer Fahrzeuge, ab dem sich die Luftwaffe voll lohnt (Merkmal airUse)
export const STRAT_AIR_AA = 4; // so viele gesichtete gegnerische Flugabwehrstellungen heben airUse ganz auf
export const STRAT_STRONG = 2.5; // eigene Stärke ÷ (Wellenstärke + Gegnerstärke), ab der die KI als „stark“ gilt (strong = 1; ab 0,5 über 0)
// Je Ziel (Profil default): w = Gewichte der Merkmale (Punkte = base + Summe Gewicht × Merkmal), p = Faktoren der Prioritäten.
// Fehlt ein Faktor, gilt 1 (Verhalten vor AISTR). Es lesen: attack waveNeed/conquestArmy (Wellenstärke ÷ f), reserve army (Reserve × f),
// fob expand (> 1: eine FOB mehr; < 1: nicht auf das FOB-Fahrzeug sparen), defense fortify (Festung ab fort.from ÷ f),
// research research (Start und Reserve ÷ f), air gunships/jets (Sparbeginn ÷ f, Sparzeit × f), city Stadt-KI-Takt (÷ f),
// train produce (lange Warteschlange ab QUEUE_RICH ÷ f). STYLE liefert weitere Profile als solche Sätze.
export const STRAT_EXPAND = { w: { base: 0.2, fobGap: 1.0, early: 0.4, alarm: -1 }, p: { fob: 1.5 } }; // ausbauen: FOBs zuerst
export const STRAT_ECONOMY = { w: { base: 0.2, cityGap: 0.8, strong: 0.3, alarm: -1 }, p: { city: 1.5, train: 0.8, attack: 0.85 } }; // Wirtschaft: Stadt zuerst
export const STRAT_TECH = { w: { base: 0, techGap: 0.4, rich: 0.8, alarm: -1 }, p: { research: 1.15 } }; // Forschung früher, vor allem mit voller Kasse
export const STRAT_AIR = { w: { base: 0, airUse: 1.0, rich: 0.2, alarm: -0.5 }, p: { air: 1.5, train: 0.9 } }; // Luft: länger auf Jets sparen
export const STRAT_ATTACK = { w: { base: 0.1, strong: 1.0, lostZone: 0.2, early: -0.3 }, p: { attack: 1.1 } }; // Angriff: Wellen früher
export const STRAT_DEFEND = { w: { base: 0, alarm: 1.5, weak: 0.4, lostZone: 0.2 }, p: { reserve: 1.5, defense: 1.5 } }; // verteidigen
// ---- KI-Persönlichkeiten (Paket STYLE, js/ai/strategy.js) --------------------------------------------------------------
// Jede KI mit Strategieebene (STRAT_DIFFS) bekommt zu Partiebeginn eine Persönlichkeit, gezogen mit game.rng (je Seed gleich), getrennt
// von der Schwierigkeit und dem Spieler nicht angezeigt (Daniel, AISTR). Eine Persönlichkeit ist ein Gewichtssatz über dem Profil default:
// je Ziel ersetzt sie einzelne Gewichte (w) und Faktoren (p); `all` sind Faktoren, die in jedem Ziel zusätzlich gelten (multipliziert,
// danach auf STRAT_PRIO_MIN … STRAT_PRIO_MAX begrenzt). Faktor `fleet` (nur hier): Zahl der Jets und Kampfhubschrauber × f (gerundet).
// `first`: Einheiten, die die Forschung vor UNLOCK_ORDER freischaltet (in dieser Reihenfolge).
export const STYLE_KEYS = ['aggressor', 'defender', 'economist', 'technologist', 'airforce', 'opportunist']; // Reihenfolge der Ziehung (nie umsortieren: ändert die Partien)
export const STYLE_AGGRESSOR = { attack: { w: { base: 0.5, strong: 1.3, early: 0 } }, defend: { w: { weak: 0 } }, all: { attack: 1.4, reserve: 0.6, train: 1.3 } }; // Aggressor: greift früh und oft an, kleine Reserve
export const STYLE_DEFENDER = { defend: { w: { base: 0.3, alarm: 2, weak: 0.8 } }, attack: { w: { base: 0, strong: 0.7 } }, all: { attack: 0.7, reserve: 1.6, defense: 2 }, first: ['manpads', 'mortarteam', 'gepard'] }; // Verteidiger: hohe Wellenschwelle, große Reserve, Festung früh
export const STYLE_ECONOMIST = { economy: { w: { base: 0.6, cityGap: 1.2, strong: 0.5 } }, all: { city: 1.8, train: 0.7, attack: 0.85 } }; // Ökonom: Stadt zuerst, bildet weniger aus
export const STYLE_TECHNOLOGIST = { tech: { w: { base: 0.2, techGap: 0.4, rich: 1.4 }, p: { research: 1.6, city: 1.2 } } }; // Technologe: forscht früh und mit kleiner Reserve (im Ziel Forschung ×2; mehr in jedem Ziel kostet die Stadt Werke)
export const STYLE_AIRFORCE = { air: { w: { base: 0.4, airUse: 1.5, rich: 0.4 } }, all: { air: 1.4, fleet: 2, research: 1.4 }, first: ['littlebird', 'gunship', 'f16'] }; // Luftwaffe: doppelt so viele Jets und Kampfhubschrauber
export const STYLE_OPPORTUNIST = { attack: { w: { base: 0, strong: 2, lostZone: 0.6, early: 0 } }, defend: { w: { alarm: 2, weak: 0 } }, expand: { w: { fobGap: 1.4 } }, all: { fob: 1.3 } }; // Opportunist: folgt der Lage, schlägt bei Überlegenheit zu
// Wellenziel gegnerische FOB (Klassisch, Stufen STRAT_FOB_DIFFS; Daniel 2026-12-13: Normal und Schwer erlaubt): nur im Ziel Angriff, wenn die KI die Zone mit Überzahl hält
// und eine gesehene gegnerische FOB (nie die Hauptstadt) nahe der Zone steht.
export const STRAT_FOB_DIFFS = ['normal']; // Schwierigkeiten, deren Wellen eine FOB als Ziel nehmen dürfen
export const STRAT_FOB_ZONE_ODDS = 3; // Überzahl in der Zone (eigene ÷ stärkstes anderes Team), ab der eine Welle auf eine FOB gehen darf
export const STRAT_FOB_RANGE = 2200; // px: höchstens so weit von der Zone steht eine FOB, die Wellenziel werden kann
export const STRAT_FOB_GUARD_R = 600; // px: gesehene Gegner so nah an der FOB zählen als ihre Besatzung
export const STRAT_FOB_ODDS = 1.5; // Welle auf die FOB mindestens so viel × Wert ihrer gesehenen Besatzung
export const STRAT_FOB_NEED = 0.6; // und mindestens so viel × attackStrength
export const STRAT_FOB_SHARE = 0.4; // Anteil aller freien Einheiten (auch in der Zone), der auf die FOB geht (nächste zuerst); er allein muss die Stärke bringen
export const STRAT_FOB_EVERY = 360; // s zwischen zwei Wellen auf eine FOB; sie setzen die Geduld der Zonenwellen (lastWave) nicht zurück
