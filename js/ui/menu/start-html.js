// Startmenü: das HTML (reine Textfunktionen, keine Ereignisse). startHtml() liefert den ganzen Dialog mit allen Schaltergruppen,
// howtoHtml() die Spielhinweise darin. Die Knöpfe (data-…) verdrahtet start.js; ihr Zustand kommt aus start-state.js.
// Exporte: startHtml.
import { BALANCE } from '../../data/balance.js';
import { CITY } from '../../data/city.js';
import { BUILDINGS } from '../../data/buildings.js';
import { GAME_VERSION } from '../../version.js';
import { WEATHER_SETTINGS } from '../../game/weather.js';
import { MOOD_SETTINGS } from '../../render/mood.js';
import { loadLevel } from '../../audio/sound.js';
import { DIFFS, MOOD_LABELS, POINTS, WEATHER_LABELS, volRow } from './common.js';

const de = (v) => v.toLocaleString('de-DE'); // Zahl mit Komma (1,5)

/** Die Spielhinweise (nummerierte Liste) am Ende des Startmenüs. */
function howtoHtml() {
  return `<ol class="howto">
        <li>Du startest mit 2 Kampfpanzern, 3 Schützenpanzern, 29 Soldaten (22 Schützen, 7 Panzerabwehrsoldaten), 3 LKW, Baufahrzeug und deinem Kommandeur (goldener Stern: ` +
        `in seiner Nähe schießen deine Einheiten schneller und Verwundete heilen; fällt er, bekommt der Gegner 5 Punkte; in der Eroberung verliert dein Team 5 Tickets). ` +
        `Das Einheitenlimit beträgt klassisch ${BALANCE.slotCap} Plätze, in der Eroberung ${BALANCE.conquest.slotCap[2]} je Team: Soldat 1, Schützenpanzer 3, Kampfpanzer 5, ` +
        `Flakpanzer und SAM-Startrampe 2. Die Hauptstadt bildet keine Einheiten aus: Das machen Kaserne, Fabrikhalle und Heliport der Stadt (Geld, Fahrzeuge auch Stahl, je Einheit Einwohner; bezahlt wird erst beim Start, Warteschlange ${BALANCE.queueMax}; die Fabrikhalle baut auf Stufe 1 ein Fahrzeug nach dem anderen, mehr Linien per Ausbau). Sie heilen bzw. ` +
        `reparieren auch Einheiten in ihrer Nähe (Rechtsklick mit Fahrzeugen auf die Fabrikhalle: auf die Plätze ihrer Werkstatt, dort schneller); ein Krankenhaus heilt Soldaten im Umkreis von ${CITY.care.by.hospital.radius} Feldern. Ist Forschung in den Partieoptionen an, ` +
        `verbessert der Forschungsbaum (U) sie in 10 Stufen (mehr Reichweite, Panzerung, Tempo, Treibstoff-Reichweite und mehr) und schaltet Spezialeinheiten, schwere Fahrzeuge und Flugzeuge erst frei (🔒): jeder Strang beginnt mit seiner Einheit, später folgt die nächste (Kampfpanzer A1 → A2, F-16 → F-22); ohne Forschung ist alles frei (ohne A2).</li>
        <li>LKW (E) bringen Nachschub aus dem Lager zu den vorderen FOBs und versorgen Einheiten in ihrer Nähe. Wähle einen LKW und „Laden“ (L), dann klicke das gewünschte Lager an. Taste V oder der Knopf „🚚 LKW“ springt zu LKW ohne Auftrag.</li>
        <li>FOB-Fahrzeug (B): fahr es an die Front und drück Aufbauen (D), dann steht sofort eine neue FOB mit ${Math.round(BALANCE.fob.startStock * 100)} % Lager (bis zu ${BALANCE.fob.max} FOBs, ohne überlappende Bauradien).</li>
        <li>Baufahrzeug (R): Mörser, Flak, Phalanx (Nahbereichsschutz gegen Hubschrauber und Mörsergranaten, Reichweite halber FOB-Radius, ${de(BUILDINGS.phalanx.buildTime / 60)} min Bauzeit, ` +
        `frisst Munition und Geld) und Bohrer. ` +
        `Soldaten bauen aus wenig getragenem Baumaterial Mauern und Tore (ein Tor ist 2 Felder breit) und überall Sandsack-Stellungen (Deckung, Baumenü G).</li>
        <li>Ist Fluss in den Partieoptionen an, liegt vor den Startecken von Blau und Rot ein Fluss: über drei Brücken oder langsam durch zwei Furten. Brücken lassen sich sprengen (A, ` +
        `dann Brücke anklicken) und von Baufahrzeugen wieder aufbauen.</li>
        <li>Einfuhr: Rohmaterial, Eisen, Öl und Sprengstoff kommen von außerhalb der Karte und kosten Geld je angekommener Einheit; sie werden nicht gelagert. ` +
        `Einfuhrpunkte sind eine eigene Straße am Kartenrand oder ein Güterbahnhof, der über eine Gleiskette bis an den Rand angeschlossen ist. ` +
        `Jedes Werk holt sich seine Rohwaren beim nächsten Einfuhrpunkt über Straßen; ohne Einfuhrpunkt erzeugt es nichts. Der Markt hilft nur bei fertigen Waren.</li>
        <li>Werke, Wohnen und Gewerbe liegen an Straßen. Rohwaren fahren zu den Werken, Produkte ins Lager (2 × 2, steht zum Start neben dem Rathaus; zerstört ist sein Vorrat verloren); ohne Straße keine Lieferung. ` +
        `Straßen können voll werden (Stau: gelb, rot), dann kommen Waren und Pendler langsamer. Fahrzeuge, Reparaturen und Munition brauchen Stahl; ` +
        `Gewerbe braucht Baumaterial vom Lager. F-16 tanken Kerosin am Kerosintank des Fliegerhorsts, Hubschrauber gelandet auf ihrem Heliport (ein Hubschrauber je Heliport, ` +
        `Kerosintank und Munitionslager in der Nähe). Der Bomber B-2 wirft mit „Bombenteppich“ (Taste G) seine Bomben auf einen Punkt, sie fallen aus der Flughöhe. Jets mit Luft-Luft-Waffe stehen in Alarmbereitschaft (Taste Q): Sie starten von selbst gegen feindliche Flugzeuge am Fliegerhorst. F-16, F-22, Su-27, SAM-Startrampe und MANPADS schießen Wärmesuchraketen, die ihr Ziel verfolgen; jedes Flugzeug wirft bis zu 5 Flares, die eine solche Rakete ablenken können.</li>
        <li>Lagekarte mit M oder ⤢ öffnen. Symbol wählen, dann mit Rechtsklick oder Tippen ein Ziel geben. Stadt und Versorgung lassen sich einblenden. M, Esc oder Einzoomen führt zurück.</li>
        <li>Gruppen und Verbände: Strg+Ziffer speichert die Auswahl (auf Touch der ＋-Chip links), die Ziffer wählt sie. Jeder Platz steht als Chip in der Leiste am linken Rand. ` +
        `„Verband führen“ (Rechtsklick bzw. Halten auf dem Chip) macht eine Gruppe dauerhaft: mit Name, Sollstärke, Formation und Status (bereit, im Gefecht, geschwächt, füllt auf); Verbände stehen im Spielstand und im Replay.</li>
        <li>Routineautomatik: Geführte Verbände können auffüllen, beschädigte Fahrzeuge zur Reparatur schicken und sich per LKW versorgen. Das Zahnrad in der Verbandsleiste bündelt die Schalter und kann die Routinen anhalten.</li>
        <li>Spielstände: Die Liste oben zeigt alle Partien (Spielzeit, Punkte, Schwierigkeit, Version); je Zeile laden, umbenennen oder löschen. ` +
        `Beendete Partien bleiben zum Ansehen in der Liste.</li>
        <li>Bei einem Simulationsfehler pausiert die Partie. Im Fehlerdialog kannst du einen Diagnosebericht sichern, einen gültigen Stand laden oder neu starten.</li>
        <li>Replays: Jede Partie wird mitgeschrieben; „Replay speichern“ im Pausenmenü oder auf dem Endbildschirm lädt sie als Datei herunter. ` +
        `„Replay ansehen …“ öffnet eine solche Datei (nur aus derselben Spielversion): Die Partie läuft neu ab, mit Pause, Tempo und dem Blick jedes Teams oder alles sichtbar, ohne Eingriffe.</li>
        <li>Konto (oben, optional): Ohne Konto bleiben Spielstände auf diesem Gerät, und jede Partie startet mit dem Startbetrag und zählt nicht für eine Kasse. ` +
        `Anmelden und Abmelden geht auch im Pausenmenü (P): Die laufende Partie bleibt, wie sie begonnen hat; ` +
        `eine gewertete Partie lässt sich dort erst nach dem Endstand wechseln. Mit Konto (E-Mail und Passwort, ` +
        `Bestätigung per Mail) liegen Spielstände und die Kasse (Geld von Runde zu Runde) auf dem Server und sind nach dem Anmelden auf jedem Gerät da. ` +
        `Für die Kasse zählt eine Endstandsmeldung mit gültigem Start-Token. Der Server gibt bis zu 3 Tokens auf Vorrat aus, auch für Partien ohne Netz. ` +
        `Der Browser meldet Endstand und Ergebnis. Der Server begrenzt die Änderung der Kasse und rechnet die Partie nicht nach. ` +
        `Ohne Token läuft die Partie ungewertet. Ein Token wird erst mit dem Endstand verbraucht: Eine abgebrochene Partie kostet keins. ` +
        `Ein gespeicherter Stand bleibt auf diesem Gerät gewertet, solange sein Token im Vorrat ist.</li>
        <li>Eroberung: 16 Flaggen (A bis P) in der Konfliktzone (feste Karten wie East Europe Railway: eigene Flaggen, Baugebiete an den Kartenseiten). Wer im Gebiet einer Flagge die meisten Einheiten hat, nimmt sie ein. Wer weniger Flaggen hält als der Führende, ` +
        `verliert Tickets. Deine Anzeige nennt Abzug und Grund; die Flaggenbuchstaben springen zum jeweiligen Mast. Ohne Tickets scheidet man aus. ` +
        `Fremde Viertel sind gesperrt. Hält ein Team ${Math.round(BALANCE.conquest.lockGrace / 60)} min lang keine Flagge, ` +
        `während ein anderes eine hält, ist sein Viertel für den Rest der Partie offen. Kein kostenloser Nachschub: Truppen kosten Geld. Kaserne und Fabrikhalle: ` +
        `im Infofeld wählen, ob neue Einheiten am Gebäude oder an einer eigenen Flagge erscheinen.</li>
        <li>Klassisch: Konfliktzone halten: jede deiner Einheiten dort bringt Geld (0,4/s, in der Hot Zone 0,8/s), alle ${BALANCE.pointInterval} s ein Punkt. ` +
        `Fällt deine Hauptstadt, ist die Runde verloren.</li>
      </ol>`;
}

/** Aufklappbare Partieoptionen mit Kartenwahl. */
function optionsHtml() {
  const TIX = BALANCE.conquest.ticketChoices;
  return `<details class="start-details">
      <summary>Partieoptionen</summary>
      <div class="field">
        <span class="flabel" title="Eroberung: 16 Flaggen in der Konfliktzone, Tickets, bis zu 4 Spieler, jeder gegen jeden. Klassisch: Punktebalken, ein Gegner">Modus</span>
        <div class="seg"><button type="button" data-cq="1">Eroberung</button><button type="button" data-cq="0">Klassisch</button></div>
      </div>
      <div class="field" data-oppfield>
        <span class="flabel">Computergegner</span>
        <div class="seg">${[1, 2, 3].map((n) => `<button type="button" data-opp="${n}">${n}</button>`).join('')}</div>
      </div>
      ${[1, 2, 3]
        .map(
          (i) => `<div class="field" data-opprow="${i}">
        <span class="flabel" style="color:${BALANCE.teamColors[i]}">${BALANCE.teamNames[i]}</span>
        <div class="seg">${DIFFS.map(([k, l]) => `<button type="button" data-od="${i}:${k}">${l}</button>`).join('')}</div>
      </div>`,
        )
        .join('')}
      <div class="field" data-tixfield>
        <span class="flabel" title="Eroberung: wer weniger Flaggen hält als der Führende, verliert Tickets; ${TIX[TIX.length - 1]} für lange Partien">Tickets</span>
        <div class="seg">${TIX.map((n) => `<button type="button" data-tix="${n}">${n}</button>`).join('')}</div>
      </div>
      <div class="field" data-ptsfield>
        <span class="flabel">Siegpunkte</span>
        <div class="seg">${POINTS.map((p) => `<button type="button" data-pts="${p}">${p}</button>`).join('')}</div>
      </div>
      <div class="field">
        <span class="flabel" title="Jahreszeit und wechselndes Wetter: Regen und Schnee senken die Sicht, Schnee bremst Fahrzeuge. Weihnachten: Winter mit Weihnachtsdeko und Weihnachtsmusik">Wetter</span>
        <div class="seg">${WEATHER_SETTINGS.map((k) => `<button type="button" data-weather="${k}">${WEATHER_LABELS[k]}</button>`).join('')}</div>
      </div>
      <div class="field">
        <span class="flabel" title="Lichtstimmung über der Karte: Morgen, Tag, Abend oder Nacht (nur Optik, ändert nichts am Spiel). Zufall wählt passend zur Jahreszeit">Licht</span>
        <div class="seg">${MOOD_SETTINGS.map((k) => `<button type="button" data-mood="${k}">${MOOD_LABELS[k]}</button>`).join('')}</div>
      </div>
      <div class="field">
        <span class="flabel" title="Forschungsbaum in der Hauptstadt: 10 Stufen mit Verbesserungen je Einheit (Reichweite, Panzerung, Tempo, Treibstoff …); ` +
        `alle Einheiten sind auch ohne Forschung frei">Forschung</span>
        <div class="seg"><button type="button" data-research="1">An</button><button type="button" data-research="0">Aus</button></div>
      </div>
      <div class="field">
        <span class="flabel" title="Baugebiet der Stadt: Stadtgebäude nur im eigenen Gebiet (um die Hauptstadt, FOBs und Gebäude; Kaserne und Fabrikhalle: ein Feld im Gebiet genügt), nur auf erkundetem Gelände, ` +
        `nicht nahe sichtbaren Feinden und nicht in der Konfliktzone; Straßen dürfen auch außerhalb liegen. ` +
        `Aus: überall bauen wie bisher (Eroberung: immer nur im eigenen Viertel)">Baugebiet</span>
        <div class="seg"><button type="button" data-build="1">An</button><button type="button" data-build="0">Aus</button></div>
      </div>
      <div class="field">
        <span class="flabel" title="Zufallskarten: je ein Fluss vor den Startecken von Blau und Rot (mit 3 oder 4 Spielern in der Eroberung nur diese beiden) mit drei zerstörbaren ` +
        `Brücken und zwei Furten">Fluss</span>
        <div class="seg"><button type="button" data-river="1">An</button><button type="button" data-river="0">Aus</button></div>
      </div>
      <div class="field">
        <span class="flabel" title="Scharf: Bild mit der vollen Pixeldichte des Geräts (höchstens 2×, in 3D höchstens 1,6 Mio. Pixel). Leistung: 1× Pixel, schont schwache Geräte; Schärfe nimmt ab. Im Spiel: ` +
        `Pausenmenü">Bildauflösung</span>
        <div class="seg"><button type="button" data-lowres="0">Scharf</button><button type="button" data-lowres="1">Leistung</button></div>
      </div>
      <div class="field">
        <span class="flabel" title="Alle Töne entstehen im Browser. F2 oder der Lautsprecher oben schaltet im Spiel alles ein oder aus.">Ton</span>
        <div class="seg"><button type="button" data-sound="1">An</button><button type="button" data-sound="0">Aus</button></div>
      </div>
      <div class="field">
        <span class="flabel" title="Lautstärke für Schüsse, Explosionen, Motoren und Meldungen. Gewehr, Bord-MG, Maschinenkanone, Panzerkanone, Panzerhaubitze und Raketenwerfer haben eigene Abschuss- und Einschlagsklänge. ` +
        `Entfernte Gefechte klingen dumpfer. Wetter, Vögel, Grillen und Stadtverkehr begleiten die Partie. Kurze Funkzeichen melden Lagewechsel. Bis zu acht Motoren wandern durchs Stereobild. Fahrwerke reagieren auf den Untergrund und Jets hallen über Städten.">Geräusche</span>
        ${volRow('sfx', loadLevel('sfx'))}
      </div>
      <div class="field">
        <span class="flabel" title="Die Musik blendet Trommeln und Bass im Gefecht sanft ein und danach langsam aus. Der Regler wirkt sofort.">Musik</span>
        ${volRow('music', loadLevel('music'))}
      </div>
      <div class="field" data-fsbox hidden>
        <span class="flabel" title="Ohne Status- und Navigationsleiste spielen. Installiert startet Frontline von selbst im Vollbild">Vollbild</span>
        <div class="seg"><button type="button" data-fs="1">An</button><button type="button" data-fs="0">Aus</button></div>
      </div>
      <div class="field">
        <span class="flabel">Karte</span>
        <div class="seg">
          <button type="button" data-mapmode="random">Zufall</button>
          <button type="button" data-mapmode="fixed">Feste Karten</button>
          <button type="button" data-mapmode="saved">Gespeichert</button>
          <button type="button" data-mapmode="new">Neue Karte</button>
        </div>
        <div class="mapbox" data-mapbox></div>
      </div>
    </details>`;
}

/** Das ganze Startmenü (Abschnitt „menu start“). */
export function startHtml() {
  return `<section class="menu start">
      <h1 class="logo">FRONTLINE</h1>
      <div class="start-action">
        <button type="button" class="primary" data-act="start" aria-describedby="start-summary">Starten</button>
        <p id="start-summary" data-start-summary role="status"></p>
      </div>
      <div class="resume" data-resume hidden></div>
      ${optionsHtml()}
      <section class="saves" data-saves hidden>
        <h3>Spielstände</h3>
        <ul class="save-list" data-savelist></ul>
      </section>
      <div class="stack"><button type="button" data-act="replay" title="Eine gespeicherte Replay-Datei (.flreplay) öffnen und die Partie ansehen; nur aus derselben Spielversion">Replay ansehen …</button></div>
      <section class="account" data-account aria-label="Konto"></section>
      <p class="muted small center" data-wallet></p>
      <details class="start-details">
        <summary>Spielhinweise</summary>
        <p class="tag">Echtzeit-Strategie · Einheiten an die Front bringen, versorgen und die Konfliktzone halten</p>
        ${howtoHtml()}
      </details>
      <p class="muted small center">Alle Tasten zeigt F1 im Spiel.</p>
      <p class="muted small center menu-version" title="Ausgelieferte Version (steigt mit jedem Release; so sieht man, ob ein Deploy durch ist)">Version ${GAME_VERSION}</p>
    </section>`;
}
