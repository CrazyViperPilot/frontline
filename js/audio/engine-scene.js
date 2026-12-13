// Umgebung für Fahrzeugklänge (§14), aus Karte und laufender Partie gelesen.
import { KIND_ID } from '../data/citykinds.js';
import { jetAlt, jetGrounded } from '../game/aircraft.js';
import { cellAt } from '../game/city/cells.js';
import { mapRoadAt } from '../game/movement.js';
import { segDist } from '../game/roads.js';

const CITY_REACH = 500; // Weltpixel um das Flugzeug für kurze Fassadenreflexionen
const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));

function onPlaza(p, x, y) {
  const dx = x - p.x;
  const dy = y - p.y;
  const c = Math.cos(p.angle || 0);
  const s = Math.sin(p.angle || 0);
  return Math.abs(dx * c + dy * s) <= p.w / 2 && Math.abs(dy * c - dx * s) <= p.h / 2;
}

function onCityRoad(game, x, y) {
  for (const c of game.city ?? []) {
    const [col, row] = cellAt(c, x, y);
    if (col < 0 || row < 0 || col >= c.cols || row >= c.rows) continue;
    if (c.kind[row * c.cols + col] === KIND_ID.road) return true;
  }
  return false;
}

/** Hörbarer Untergrund am Kontaktpunkt. Straßen und Pflaster überdecken den natürlichen Boden. */
export function surfaceAt(game, x, y) {
  const town = game.map.town;
  if (town?.plazas?.some((p) => onPlaza(p, x, y)) ||
      town?.walks?.some((r) => segDist(x, y, r.x1, r.y1, r.x2, r.y2) <= r.w / 2)) return 'paving';

  const roads = game.roads;
  const col = Math.floor(x / roads?.cell);
  const row = Math.floor(y / roads?.cell);
  const inside = roads && col >= 0 && row >= 0 && col < roads.cols && row < roads.rows;
  const i = inside ? row * roads.cols + col : -1;
  if (!roads?.dug?.[i] && (roads?.kind?.[i] || onCityRoad(game, x, y))) return 'asphalt';
  const road = mapRoadAt(game, x, y);
  if (road && !road.dirt) return 'asphalt';

  const w = game.weather;
  const mix = w?.mix ?? 1;
  const rain = w?.on ? (w.kind === 'rain' ? mix : 0) + (w.prev === 'rain' ? 1 - mix : 0) : 0;
  const grid = game.grid;
  if (rain >= 0.45 || (grid?.ford && grid.isFord(grid.toCell(x), grid.toCell(y)))) return 'mud';
  return road?.dirt ? 'gravel' : 'earth';
}

function buildingWeight(b, x, y, size) {
  const dx = b.x - x;
  const dy = b.y - y;
  if (Math.abs(dx) >= CITY_REACH || Math.abs(dy) >= CITY_REACH) return 0;
  return Math.max(0, 1 - Math.hypot(dx, dy) / CITY_REACH) * clamp(size / 180, 0.45, 1.65);
}

function cityDensity(game, x, y, cities = game.city) {
  let density = 0;
  for (const h of game.houses ?? []) {
    if (h.alive && !h.ruined) density += buildingWeight(h, x, y, h.pw + h.ph);
  }
  for (const city of cities ?? []) {
    for (const e of city.ents.values()) {
      if (e.alive) density += buildingWeight(e, x, y, (e.w + e.h) * game.grid.tile);
    }
  }
  return density;
}

/** Tonhöhenfaktor aus der Bewegung zum Kamerafokus und Reflexionsanteil über bebautem Gebiet. */
export function jetAcoustics(game, camera, u) {
  if (jetGrounded(u)) return { pitch: 1, echo: 0 };
  const high = !!u.def.highAlt;
  const lift = jetAlt(u);
  const altitude = 85 + (high ? 410 : 110) * lift;
  const dx = (camera?.x ?? u.x) - u.x;
  const dy = (camera?.y ?? u.y) - u.y;
  const radial = (u.speedNow ?? 0) * (Math.cos(u.angle ?? 0) * dx + Math.sin(u.angle ?? 0) * dy) / Math.hypot(dx, dy, altitude);
  const pitch = clamp(1 / (1 - radial / 1550), 0.79, 1.27);
  const echo = cityDensity(game, u.x, u.y) * (high ? 0.035 : 0.31 - 0.09 * lift);
  return { pitch, echo };
}

/** Verkehr bei eigenen Stadtgebäuden und neutralen Häusern. Keine Hinweise auf verdeckte Gegner. */
export function cityPresence(game, camera, team) {
  if (!Number.isFinite(camera?.x) || !Number.isFinite(camera?.y)) return 0;
  const { x, y } = camera;
  const own = game.city?.[team];
  return clamp(cityDensity(game, x, y, own ? [own] : []) / 3) * clamp(camera.zoom ?? 1);
}
