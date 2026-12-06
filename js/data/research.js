// Forschungsbaum (seit v5.04, PRD §7 „Forschung“; Paket „Forschungsbaum nach Einheiten“, Daniels Wunsch 2026-12-04):
// 10 Stufen, 11 Stränge. Jeder Strang gehört zu einer Einheitenfamilie und beginnt mit der Freischaltung ihrer ersten Einheit;
// danach folgen Verbesserungen dieser Familie, dann die nächste Einheit oder Ausbaustufe (Kampfpanzer A1 → A2, F-16 → F-22).
// Inspiration: die Freischaltungen der Fahrzeuge in Battlefield 4 / Battlefield 6 (Optik, Munition, Panzerung, Gegenmaßnahmen,
// Wartung) und die Ausbaustufen aus Wardogs, als Baum wie in Civilization (Stufen als Spalten, Stränge als Zeilen, Linien zum Vorgänger).
// Regeln: Auf jeder Stufe müssen perTier Forschungen fertig sein, bevor Stufe + 1 offen ist. Jede Forschung braucht ihren Vorgänger
// im selben Strang. Ein Strang darf später als Stufe 1 beginnen (`from`, z. B. Kampfjets ab Stufe 3), danach folgt je Stufe eine Forschung.
// Alle Zahlen hier einstellbar; nach Änderungen `npm run docs` und PRD §7 prüfen.
//
// Wirkung fx: { Gruppe: { Wert: Faktor } }. Faktoren mehrerer Forschungen multiplizieren sich (regen addiert sich).
//   Gruppen: inf Infanterie · tank Kampfpanzer A1 und A2 · ifv Schützenpanzer · aa Flugabwehr (Flak, SAM, MANPADS, Gepard, Störsender) ·
//   spaa Flakpanzer Gepard · art Artillerie (Mörsertrupp, Panzerhaubitze, Raketenwerfer) · log LKW, Baufahrzeug, Bergepanzer ·
//   heli Hubschrauber und Drohnen · jet Kampfflugzeuge (F-16, F-22, Su-27, U-2, C-130) · cas Erdkampfflugzeug A-10 ·
//   veh alle Bodenfahrzeuge · air Hubschrauber und Flugzeuge · all alle Einheiten · bld Militärgebäude (FOB, Mörser,
//   Flugabwehr, Phalanx, Gefechtsturm, Mauern, Bohrer); Stadtgebäude zählen nicht.
//   Werte: range Waffenreichweite · sight Sicht · dmg Schaden · dmgInf / dmgVeh / dmgAir Schaden gegen Infanterie / Fahrzeuge
//   (und Gebäude) / Luftziele · rof Nachladezeit (kleiner = schneller) · armor erlittener Schaden (kleiner = besser; ein Schuss, der das
//   unverletzte Ziel sofort tötet, bleibt tödlich) · speed Tempo · fuel Treibstoffverbrauch (kleiner = größere Reichweite) · acc
//   Trefferchance gelenkter Waffen (Flak, SAM, Gepard, Raketen der F-16, Abfangen; bei der Artillerie: Streuung ÷ acc) · evade Trefferchance gegnerischer gelenkter Waffen ·
//   regen Selbstheilung (Anteil der HP je s, nach 6 s ohne Treffer) · rearm Bodenzeit der Jets · build Bautempo · repair Reparatur ·
//   abilityCd Abklingzeit von Nebel und Minen.
//   unlock: schaltet eine Fähigkeit frei (smoke Nebelwand, mines Minen, autoturret Dachwaffen ohne Besatzung).
//   Freischalt-Knoten tragen keine Wirkung (fx: {}); welche Einheit sie freischalten, steht in unitReq.

export const RESEARCH = {
  version: 2, // Fassung des Baums (2: Stränge nach Einheiten); ältere Spielstände bekommen beim Laden ihre Forschung erstattet (migrateResearch)
  tiers: 10,
  perTier: 3, // so viele fertige Forschungen einer Stufe öffnen die nächste
  queueMax: 3, // so viele Forschungen dürfen hinter der laufenden warten (bezahlt beim Einreihen, Abbruch erstattet)
  money: [250, 350, 450, 550, 700, 850, 1000, 1200, 1400, 1600], // Preis je Stufe (Geld)
  time: [30, 38, 46, 54, 62, 70, 78, 86, 94, 102], // Forschungszeit je Stufe (s, ohne Rechenzentrum)
  // Einheit → Gruppe oder Liste von Gruppen (fehlt = keine eigene Gruppe, dann gelten nur all, veh und air); der Gepard zählt auch zu aa,
  // der Mörsertrupp auch zur Artillerie
  groups: {
    rifleman: 'inf', medic: 'inf', at: 'inf', manpads: ['inf', 'aa'], flamer: 'inf', mortarteam: ['inf', 'art'], sniper: 'inf', sapper: 'inf', commander: 'inf',
    tank: 'tank', tank2: 'tank', ifv: 'ifv', flak: 'aa', sam: 'aa', gepard: ['spaa', 'aa'], pzh: 'art', mlrs: 'art', truck: 'log', engineer: 'log', recovery: 'log', jammer: 'aa',
    littlebird: 'heli', drone: 'heli', fpv: 'heli', transporter: 'heli', gunship: 'heli', f16: 'jet', f22: 'jet', u2: 'jet', su27: 'jet', a10: 'cas', b2: 'cas', c130: 'jet',
  },
  // Stränge in Reihenfolge der Zeilen im Menü; je Strang eine Forschung je Stufe ab Stufe `from` (fehlt = 1)
  lanes: {
    inf: {
      name: 'Infanterie',
      icon: '🪖',
      items: [
        { name: 'Scharfschütze', short: 'Scharfsch.', fx: {} },
        { name: 'Gefechtsausbildung', short: 'Ausbildung', fx: { inf: { dmg: 1.08 } } },
        { name: 'Schutzwesten', short: 'Westen', fx: { inf: { armor: 0.9 } } },
        { name: 'Zielfernrohre', short: 'Zielfernr.', fx: { inf: { range: 1.08, sight: 1.05 } } },
        { name: 'Erweiterte Magazine', short: 'Magazine', fx: { inf: { rof: 0.92 } } },
        { name: 'Feldsanitäter', short: 'Sanitäter', fx: { inf: { regen: 0.012 } } },
        { name: 'Keramikplatten', short: 'Platten', fx: { inf: { armor: 0.88 } } },
        { name: 'Tandem-Gefechtskopf', short: 'Tandem', fx: { inf: { dmgVeh: 1.18 } } },
        { name: 'Wärmebildvisier', short: 'Wärmebild', fx: { inf: { sight: 1.12, range: 1.06 } } },
        { name: 'Spezialkräfte', short: 'Spezialkr.', fx: { inf: { dmg: 1.1, rof: 0.9, armor: 0.9 } } },
      ],
    },
    tank: {
      name: 'Kampfpanzer',
      icon: '🛡',
      items: [
        { name: 'Kampfpanzer A1', short: 'KPz A1', fx: {} },
        { name: 'Richtoptik', short: 'Optik', fx: { tank: { range: 1.06, sight: 1.05 } } },
        { name: 'Wuchtgeschosse (APFSDS)', short: 'APFSDS', fx: { tank: { dmg: 1.1 } } },
        { name: 'Verbundpanzerung', short: 'Verbund', fx: { tank: { armor: 0.9 } } },
        { name: 'Kampfpanzer A2', short: 'KPz A2', fx: {} }, // ersetzt A1 im Baumenü (UNITS.tank2.replaces)
        { name: 'Ladeautomat', short: 'Ladeaut.', fx: { tank: { rof: 0.88 } } },
        { name: 'Feuerleitrechner', short: 'Feuerleit.', fx: { tank: { range: 1.1 } } },
        { name: 'Reaktivpanzerung', short: 'Reaktiv', fx: { tank: { armor: 0.88 } } },
        { name: 'Bordwerkstatt', short: 'Werkstatt', fx: { tank: { regen: 0.008, fuel: 0.9 } } },
        { name: 'Kampfwertsteigerung', short: 'KWS', fx: { tank: { dmg: 1.1, range: 1.06, armor: 0.92 } } },
      ],
    },
    ifv: {
      name: 'Schützenpanzer',
      icon: '⚙',
      items: [
        { name: 'Schützenpanzer', short: 'SPz', fx: {} },
        { name: 'Maschinenkanone', short: 'MK', fx: { ifv: { dmg: 1.1 } } },
        { name: 'Leichtbaupanzerung', short: 'Leichtbau', fx: { ifv: { armor: 0.9 } } },
        { name: 'Programmierbare Munition', short: 'Prog.-Mun.', fx: { ifv: { rof: 0.88, dmgInf: 1.1 } } },
        { name: 'Zusatztanks', short: 'Tanks', fx: { ifv: { fuel: 0.85 } } },
        { name: 'Wärmebildkamera', short: 'Wärmebild', fx: { ifv: { sight: 1.1, range: 1.05 } } },
        { name: 'Panzerabwehrlenkwaffe', short: 'PAL', fx: { ifv: { dmgVeh: 1.2, range: 1.06 } } },
        { name: 'Allradantrieb', short: 'Allrad', fx: { ifv: { speed: 1.1 } } },
        { name: 'Zusatzpanzerung', short: 'Zusatzpz.', fx: { ifv: { armor: 0.92 } } },
        { name: 'Kampfwertsteigerung', short: 'KWS', fx: { ifv: { dmg: 1.1, armor: 0.92 } } },
      ],
    },
    art: {
      name: 'Artillerie',
      icon: '🎯',
      items: [
        { name: 'Mörsertrupp', short: 'Mörser', fx: {} },
        { name: 'Ballistikrechner', short: 'Ballistik', fx: { art: { range: 1.08 } } },
        { name: 'Panzerhaubitze', short: 'PzH', fx: {} },
        { name: 'Wetter- und Vermessungsdaten', short: 'Vermessung', fx: { art: { acc: 1.25 } } },
        { name: 'Automatischer Lader', short: 'Lader', fx: { art: { rof: 0.85 } } },
        { name: 'Raketenwerfer', short: 'Raketenw.', fx: {} },
        { name: 'Reichweitengesteigerte Munition', short: 'Reichw.', fx: { art: { range: 1.12 } } },
        { name: 'Minenschutz und Zusatzpanzerung', short: 'Schutz', fx: { art: { armor: 0.9 } } },
        { name: 'Zusatztanks', short: 'Tanks', fx: { art: { fuel: 0.85 } } },
        { name: 'GPS-gelenkte Granaten', short: 'GPS', fx: { art: { acc: 1.4, dmg: 1.1 } } },
      ],
    },
    aa: {
      name: 'Flugabwehr',
      icon: '📡',
      items: [
        { name: 'Flugabwehrraketen', short: 'FlaRak', fx: {} },
        { name: 'Suchradar', short: 'Radar I', fx: { aa: { range: 1.08, sight: 1.1 } } },
        { name: 'Annäherungszünder', short: 'Zünder', fx: { aa: { acc: 1.1 } } },
        { name: 'Flakpanzer Gepard', short: 'Gepard', fx: {} },
        { name: 'Programmierbare Zerlegemunition', short: 'Zerlegem.', fx: { spaa: { acc: 1.12, dmg: 1.1 } } },
        { name: 'Feuerleitradar', short: 'Radar II', fx: { aa: { range: 1.1 } } },
        { name: 'Leichtbaupanzerung', short: 'Leichtbau', fx: { aa: { armor: 0.9 } } },
        { name: 'Feuerleitrechner mit Laser', short: 'Feuerleit.', fx: { spaa: { rof: 0.88, range: 1.06 } } },
        { name: 'Allradantrieb', short: 'Allrad', fx: { aa: { speed: 1.1 } } },
        { name: 'Vernetzte Flugabwehr', short: 'Vernetzt', fx: { aa: { dmg: 1.15, acc: 1.1 } } },
      ],
    },
    heli: {
      name: 'Hubschrauber',
      icon: '🚁',
      items: [
        { name: 'Little Bird', short: 'Little Bird', fx: {} },
        { name: 'Rotorwartung', short: 'Rotor', fx: { heli: { fuel: 0.85 } } },
        { name: 'Stabilisierte Bordkanone', short: 'Kanone', fx: { heli: { dmg: 1.08 } } },
        { name: 'Kampfhubschrauber', short: 'Kampfhubschr.', fx: {} },
        { name: 'Panzerabwehrraketen (Hellfire)', short: 'Hellfire', fx: { heli: { dmgVeh: 1.15, range: 1.08 } } },
        { name: 'Panzerglaskanzel', short: 'Kanzel', fx: { heli: { armor: 0.9 } } },
        { name: 'Täuschkörper (Flares)', short: 'Flares', fx: { heli: { evade: 0.85 } } },
        { name: 'Zusatztanks', short: 'Tanks', fx: { heli: { fuel: 0.9 } } },
        { name: 'Schnellwartung', short: 'Wartung', fx: { heli: { regen: 0.008 } } },
        { name: 'Kampfwertsteigerung', short: 'KWS', fx: { heli: { dmg: 1.1, armor: 0.92 } } },
      ],
    },
    jet: {
      name: 'Kampfjets',
      icon: '✈',
      from: 3,
      items: [
        { name: 'F-16', short: 'F-16', fx: {} }, // mit ihr die Su-27
        { name: 'Konforme Tanks', short: 'Tanks', fx: { jet: { fuel: 0.8 } } },
        { name: 'Nachbrenner', short: 'Nachbr.', fx: { jet: { speed: 1.08 } } },
        { name: 'Mittelstrecken-Lenkwaffen', short: 'Lenkwaffe', fx: { jet: { range: 1.12, acc: 1.06 } } },
        { name: 'F-22', short: 'F-22', fx: {} },
        { name: 'Täuschkörper (Flares)', short: 'Flares', fx: { jet: { evade: 0.85 } } },
        { name: 'Schnellwartung', short: 'Wartung', fx: { jet: { rearm: 0.7 } } },
        { name: 'Luftüberlegenheit', short: 'Überleg.', fx: { jet: { dmg: 1.1, armor: 0.92 } } },
      ],
    },
    cas: {
      name: 'Erdkampf',
      icon: '🛩',
      from: 4,
      items: [
        { name: 'A-10', short: 'A-10', fx: {} },
        { name: 'Titanwanne', short: 'Titan', fx: { cas: { armor: 0.85 } } },
        { name: 'Uranmunition', short: 'Uran', fx: { cas: { dmgVeh: 1.15 } } },
        { name: 'Zusatztanks', short: 'Tanks', fx: { cas: { fuel: 0.85 } } },
        { name: 'Täuschkörper (Flares)', short: 'Flares', fx: { cas: { evade: 0.85 } } },
        { name: 'Schnellwartung', short: 'Wartung', fx: { cas: { rearm: 0.7 } } },
        { name: 'Kampfwertsteigerung A-10C', short: 'A-10C', fx: { cas: { dmg: 1.1, range: 1.06 } } },
      ],
    },
    log: {
      name: 'Logistik und Transport',
      icon: '🔧',
      items: [
        { name: 'Bergepanzer', short: 'Berge-Pz', fx: {} },
        { name: 'Geländereifen', short: 'Reifen', fx: { log: { speed: 1.1 } } },
        { name: 'Transporthubschrauber', short: 'Transp.-Hubschr.', fx: {} },
        { name: 'Schnellbau', short: 'Schnellbau', fx: { all: { build: 1.2 } } },
        { name: 'Nebelwerfer', short: 'Nebel', unlock: 'smoke', fx: {} },
        { name: 'Reparaturset', short: 'Rep.-Set', fx: { all: { repair: 1.5 } } },
        { name: 'Minenleger', short: 'Minen', unlock: 'mines', fx: {} },
        { name: 'C-130', short: 'C-130', fx: {} },
        { name: 'Feldwerkstatt', short: 'Werkstatt', fx: { veh: { regen: 0.005 }, all: { repair: 1.3 } } },
        { name: 'Pionierbataillon', short: 'Pioniere', fx: { all: { build: 1.25, abilityCd: 0.6 } } },
      ],
    },
    elec: {
      name: 'Elektronik und Aufklärung',
      icon: '🖥',
      items: [
        { name: 'Aufklärungsdrohne', short: 'Drohne', fx: {} },
        { name: 'Gefechtsfunk', short: 'Funk', fx: { all: { sight: 1.05 } } },
        { name: 'Störsender', short: 'Störsender', fx: {} },
        { name: 'Datenlink', short: 'Datenlink', fx: { all: { rof: 0.95 } } },
        { name: 'Kamikazedrohne', short: 'FPV', fx: {} },
        { name: 'KI-Zielerfassung', short: 'KI-Ziel', fx: { all: { dmg: 1.08 } } },
        { name: 'Elektronische Gegenmaßnahmen', short: 'Gegenm.', fx: { all: { armor: 0.95 } } },
        { name: 'U-2', short: 'U-2', fx: {} },
        { name: 'Satellitenaufklärung', short: 'Satellit', fx: { all: { sight: 1.1, range: 1.04 } } },
        { name: 'Vernetzte Operationsführung', short: 'Vernetzt', fx: { all: { dmg: 1.08, rof: 0.95 } } },
      ],
    },
    def: {
      name: 'Stellungen',
      icon: '🏰',
      items: [
        { name: 'Sandsäcke', short: 'Sandsäcke', fx: { bld: { armor: 0.9 } } },
        { name: 'Schwere MG', short: 'Schw. MG', fx: { bld: { dmg: 1.1 } } },
        { name: 'Mörser-Feuerleitung', short: 'Feuerleit.', fx: { bld: { range: 1.08 } } },
        { name: 'Stahlbeton', short: 'Beton', fx: { bld: { armor: 0.88 } } },
        { name: 'Autonome Türme', short: 'Auto-Turm', unlock: 'autoturret', fx: {} },
        { name: 'Schnellladung', short: 'Laden', fx: { bld: { rof: 0.88 } } },
        { name: 'Radarstellung', short: 'Radar', fx: { bld: { sight: 1.15 } } },
        { name: 'Abfangsystem (C-RAM)', short: 'C-RAM', fx: { bld: { acc: 1.12 } } },
        { name: 'Bunkerbau', short: 'Bunker', fx: { bld: { armor: 0.9, range: 1.05 } } },
        { name: 'Festungsartillerie', short: 'Festung', fx: { bld: { dmg: 1.12, rof: 0.9 } } },
      ],
    },
  },
  // Freischaltung von Einheiten: Einheit → Forschung (Schlüssel `<Strang><Stufe>`). Nur mit eingeschalteter Forschung; ohne Eintrag ist
  // die Einheit von Anfang an frei (Schütze, Sanitäter, Panzerabwehr, Pionier, Flammenwerfer, LKW, Aufklärer, Baufahrzeug, FOB-Fahrzeug,
  // Bagger, Brückenleger, Flakpanzer, Kommandeur). Einheiten auf der Karte (Startarmee) bleiben; gesperrt ist nur die Ausbildung.
  // Staffelung (Paket „Forschungsbaum nach Einheiten“): Stufe 1 die erste Einheit jedes Strangs, Stufe 3–4 Panzerhaubitze, F-16,
  // Gepard, Kampfhubschrauber, A-10, Stufe 5–6 Kampfpanzer A2, Kamikazedrohne, Raketenwerfer, Stufe 7–8 F-22, C-130, U-2.
  unitReq: {
    sniper: 'inf1', // Scharfschütze
    tank: 'tank1', // Kampfpanzer A1
    tank2: 'tank5', // Kampfpanzer A2 (ersetzt A1 im Baumenü)
    ifv: 'ifv1', // Schützenpanzer
    mortarteam: 'art1', // Mörsertrupp
    pzh: 'art3', // Panzerhaubitze
    mlrs: 'art6', // Raketenwerfer
    manpads: 'aa1', // MANPADS-Soldat
    sam: 'aa1', // SAM-Startrampe
    gepard: 'aa4', // Flakpanzer Gepard
    littlebird: 'heli1', // Little Bird
    gunship: 'heli4', // Kampfhubschrauber
    f16: 'jet3', // F-16
    su27: 'jet3', // Su-27 mit der F-16 (Daniels Entscheidung 2026-12-04)
    f22: 'jet7', // F-22
    a10: 'cas4', // A-10
    b2: 'cas9', // B-2 (Paket „Bomber“): mit der Schnellwartung auf Stufe 9
    recovery: 'log1', // Bergepanzer
    transporter: 'log3', // Transporthubschrauber
    c130: 'log8', // C-130
    drone: 'elec1', // Aufklärungsdrohne
    jammer: 'elec3', // Störsender
    fpv: 'elec5', // Kamikazedrohne
    u2: 'elec8', // U-2
  },
  // Einsatzfähigkeiten (Tasten V und M): Rauch senkt den Schaden eigener Einheiten darin, Minen treffen Bodeneinheiten des Gegners
  smoke: { r: 110, life: 14, cd: 45, taken: 0.5 },
  mine: { trigger: 30, blast: 55, damage: 150, cd: 12, max: 8 },
  regenDelay: 6, // s ohne Treffer, bevor die Selbstheilung (regen) wirkt
};

// Abgeleitet: alle Forschungen mit Schlüssel `<Strang><Stufe>` (z. B. tank5), Stufe, Strang, Preis, Zeit und Vorgänger im Strang
RESEARCH.items = {};
for (const [lane, L] of Object.entries(RESEARCH.lanes)) {
  const from = L.from ?? 1;
  L.items.forEach((it, i) => {
    const tier = from + i;
    RESEARCH.items[`${lane}${tier}`] = {
      ...it,
      lane,
      tier,
      money: it.money ?? RESEARCH.money[tier - 1],
      time: it.time ?? RESEARCH.time[tier - 1],
      req: i > 0 ? `${lane}${tier - 1}` : null,
      units: [], // Einheiten, die diese Forschung freischaltet (aus unitReq)
    };
  });
}
for (const [unit, key] of Object.entries(RESEARCH.unitReq)) RESEARCH.items[key].units.push(unit);
