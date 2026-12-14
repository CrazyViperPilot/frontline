// KI-Abdeckung (Paket „KI-Abnahme“, zu tools/metrics.mjs, geprüft in test/metrics.test.js): was die KI in den Referenzpartien von `npm run metrics`
// (3 Seeds × 15 min, Normal, Schalter des Startmenüs) NICHT nutzt. Jeder Typ aus js/data (Einheit, Gebäude, Stadtzellenart) und jeder
// Befehl steht entweder in der Abdeckung der Referenz (tools/metrics-ref.json) oder hier, mit Grund:
//   selten = die KI hat Code dafür, nutzt es in 15 min Normal aber kaum (darf in der Referenz auftauchen oder fehlen); nie = kein Weg in js/ai (nur der Spieler);
//   ui = Befehl der Oberfläche. Neue Einheit, neues Gebäude, neuer Befehl: KI beibringen oder hier eintragen (der Test verlangt eins).
export const AI_GAPS = {
  units: {
    f16: 'selten', // Paket „Einheiten erforschen“: erst nach der Forschung (RESEARCH.unitReq), in 15 min meist noch nicht erreicht
    transporter: 'selten', // Paket „Einheiten erforschen“: erst nach der Forschung (RESEARCH.unitReq), in 15 min meist noch nicht erreicht
    f22: 'selten',
    tank2: 'selten', // Kampfpanzer A2: erst auf Forschungsstufe 5 (Paket „Forschungsbaum nach Einheiten“), in 15 min meist noch nicht erreicht
    fpv: 'selten',
    drone: 'selten',
    recovery: 'selten',
    scout: 'selten',
    manpads: 'selten',
    u2: 'selten',
    sniper: 'selten',
    jammer: 'selten',
    bridgelayer: 'selten',
    excavator: 'selten',
    gunship: 'selten',
    a10: 'selten',
    b2: 'nie', // Paket „Bomber“: nur der Spieler (Bombenteppich, Angriff); die KI bildet keine B-2 aus
    su27: 'selten',
    c130: 'selten',
    flak: 'selten',
    sam: 'selten',
    gepard: 'selten',
    pzh: 'selten',
    mlrs: 'selten',
  },
  buildings: {
    phalanx: 'selten',
    drill: 'selten',
  },
  kinds: {
    runway: 'selten', // Fliegerhorst erst mit erforschtem Jet (Paket „Einheiten erforschen“)
    stand: 'selten', // ebenso
    atc: 'selten', // ebenso
    station: 'selten',
    rail: 'selten',
    depot: 'selten', // Lager (Pakete „Rathaus und Lager“, „Ein Lagertyp“): Hauptlager ab Start, Außenlager an knappen vorderen FOBs ab hallFrom (aiWarehouse)
    mine: 'nie',
    airport: 'nie',
    smelter: 'nie',
    warehouse: 'nie', // stillgelegt (Paket „Ein Lagertyp“): das Lager übernimmt ihre Rolle
    taxi: 'nie',
  },
  cmds: {
    storm: 'selten',
    cityUpgrade: 'selten', // Ausbau der Stellplätze am Fliegerhorst; seit Paket „KI-Sparlogik“ in 15 min nicht mehr erreicht
    airstrike: 'selten', // braucht Jets, seit Paket „Einheiten erforschen“ erst nach der Forschung
    sniper: 'selten',
    buildFob: 'nie',
    repair: 'nie',
    repairBridge: 'selten',
    setPreset: 'ui',
    mortarTarget: 'selten',
    land: 'selten', // Landen von Hubschraubern; seit Paket AISTR in den 3 Referenz-Seeds nicht erreicht, über 12 Seeds genutzt
    layMine: 'selten',
    board: 'selten',
    ungarrison: 'selten',
    deliver: 'nie',
    dropCrate: 'nie',
    dropoff: 'selten',
    paradrop: 'selten',
    drill: 'selten',
    scramble: 'selten',
    dig: 'selten',
    layBridge: 'selten',
    shellRoad: 'selten',
    attackProp: 'selten',
    clearRubble: 'selten',
    cityConnect: 'nie',
    cancelTrain: 'selten', // KI: nur hängende wartende Aufträge zurücknehmen (dropStuck)
    smoke: 'nie',
    mine: 'nie',
    cancelResearch: 'ui',
    spawnAt: 'selten',
    demolish: 'ui',
    setDifficulty: 'ui',
    debug: 'ui',
    squadForm: 'ui', // Verbände (Paket GRP) sind Spielerbedienung; KI-Verbände erst mit AISTR, falls nötig
    squadMembers: 'ui',
    squadRename: 'ui',
    squadTarget: 'ui',
    squadFormation: 'ui',
    squadRecall: 'ui',
    squadDisband: 'ui',
    squadAuto: 'ui', // AUTO-Schalter sind Spielerbedienung
    armyAuto: 'ui',
  },
};
