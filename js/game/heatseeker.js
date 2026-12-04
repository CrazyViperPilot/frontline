// Wärmesuchraketen und Flares (Paket „Wärmesuchraketen“, PRD docs/prd/einheiten.md „Wärmesuchraketen und Flares“). Kein DOM.
// Eine Waffe mit heat (Luft-Luft-Raketen von F-16, F-22, Su-27, SAM-Startrampe, MANPADS, SAM auf dem Festungsturm) trifft nicht sofort: beim Abschuss entsteht eine Rakete in
// game.missiles, die mit BALANCE.airFire.heat.speed px/s dem Ziel folgt (reine Verfolgung, jeden Schritt auf die aktuelle Position).
// Flugzeuge mit def.flares werfen einen Täuschkörper (Vorrat u.flares, am Stellplatz aufgefüllt: aircraft.js stepParked), sobald eine gegnerische Rakete
// näher als flareRange ist; mit Chance decoy fliegt die Rakete dann zum Täuschkörper und zerlegt sich dort.
// Den Schaden macht combat.js (stepMissiles gibt die Treffer zurück), damit hier kein Import von combat.js nötig ist (kein Zyklus).
import { BALANCE } from '../data/balance.js';
import { jetGrounded } from './aircraft.js';

const H = BALANCE.airFire.heat;

/**
 * Rakete der Waffe spec von u (Einheit oder Gebäude) auf t starten. dmg = Schaden beim Einschlag (beim Abschuss berechnet, Forschung des Schützen inklusive),
 * hits = Ergebnis des Trefferwurfs beim Abschuss (false: sie fliegt vorbei, Störsender, Entfernung, Forschung „Flares“).
 */
export function launchMissile(game, u, spec, t, dmg, hits) {
  const dx = t.x - u.x;
  const dy = t.y - u.y;
  const d = Math.hypot(dx, dy) || 1;
  game.missiles.push({
    id: game.newId(),
    team: u.team,
    weapon: spec.id,
    fromAir: !!u.def?.air, // vom Flugzeug (Start in Flughöhe) oder vom Boden (steigt zum Ziel auf), fürs Bild
    x: u.x,
    y: u.y,
    vx: dx / d, // Flugrichtung (Einheitsvektor), fürs Bild
    vy: dy / d,
    targetId: t.id,
    tx: t.x, // zuletzt bekannte Position des Ziels
    ty: t.y,
    run: 0, // geflogene Strecke (px), fürs Bild (Höhe zwischen Schütze und Ziel)
    age: 0,
    dmg,
    hits,
    flareTried: false, // hat das Ziel schon einen Täuschkörper gegen diese Rakete geworfen?
    decoy: false, // folgt einem Täuschkörper (tx, ty) statt dem Ziel
    alive: true,
  });
}

/** Wirft das Flugzeug t einen Täuschkörper gegen Rakete m? Nur in der Luft und mit Vorrat. */
function dropFlare(game, t, m) {
  if (!(t.flares > 0) || t.parked || jetGrounded(t)) return;
  t.flares -= 1;
  game.addEffect('flare', t.x, t.y, t.team);
  if (game.rng.next() < H.decoy) {
    m.decoy = true;
    m.tx = t.x;
    m.ty = t.y;
  }
}

/**
 * Raketen einen Schritt weiter: Ziel verfolgen, Täuschkörper auslösen, Einschlag prüfen. Gibt die Raketen zurück, die ihr Ziel in
 * diesem Schritt erreicht haben, als { m, t } (t = Ziel, lebend); den Schaden macht der Aufrufer. Verirrte Raketen zerlegen sich.
 */
export function stepMissiles(game, dt) {
  const arrived = [];
  if (!game.missiles.length) return arrived;
  for (const m of game.missiles) {
    if (!m.alive) continue;
    m.age += dt;
    let t = null;
    if (!m.decoy) {
      t = game.getEntity(m.targetId);
      if (t && t.alive && !t.house) {
        m.tx = t.x;
        m.ty = t.y;
      } else t = null;
    }
    const dx = m.tx - m.x;
    const dy = m.ty - m.y;
    const d = Math.hypot(dx, dy);
    if (t && !m.flareTried && d <= H.flareRange && t.def?.flares) {
      m.flareTried = true;
      dropFlare(game, t, m);
      if (m.decoy) t = null;
    }
    const step = H.speed * dt;
    const reach = H.hitRadius + (t ? t.def.radius ?? 0 : 0);
    if (d <= step + reach) {
      m.x = m.tx;
      m.y = m.ty;
      m.alive = false;
      if (t && m.hits) arrived.push({ m, t });
      else game.addEffect('intercept', m.x, m.y, m.team); // verfehlt oder abgelenkt: Selbstzerlegung in der Luft
      continue;
    }
    m.vx = dx / d;
    m.vy = dy / d;
    m.x += m.vx * step;
    m.y += m.vy * step;
    m.run += step;
    if (m.age >= H.life) {
      m.alive = false;
      game.addEffect('intercept', m.x, m.y, m.team);
    }
  }
  game.missiles = game.missiles.filter((m) => m.alive);
  return arrived;
}

