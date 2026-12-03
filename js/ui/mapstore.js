// Eigene Karten des Karteneditors im Browser speichern (localStorage, Schlüssel `frontline-karten`). Liegt außerhalb der Simulation
// (CLAUDE.md Regeln 1 und 4): Kartenformat und feste Karten in js/game/mapdata.js. Ohne Speicher (voll, gesperrt, Node) gilt eine leere Liste.
import { normalizeMap, loadFixedMap } from '../game/mapdata.js';

const KEY = 'frontline-karten';

function readAll() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function writeAll(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false; // voll oder gesperrt
  }
}

/** Gespeicherte Karten: [{ id, name, saved, map }] (neueste zuerst). */
export function listMaps() {
  return readAll()
    .filter((e) => e && e.id && e.map)
    .sort((a, b) => (b.saved || 0) - (a.saved || 0));
}

/** Karte laden: feste Karte (mapdata.js), sonst aus dem Browser-Speicher. null, wenn nicht vorhanden oder unbrauchbar. */
export function loadMap(id) {
  const fixed = loadFixedMap(id);
  if (fixed) return fixed;
  const e = readAll().find((x) => x.id === id);
  if (!e) return null;
  try {
    return normalizeMap({ ...e.map, name: e.name });
  } catch {
    return null;
  }
}

/** Speichert eine Karte (neue ID, wenn keine angegeben). Liefert die ID oder null bei Speicherfehler. */
export function saveMap(map, id = null) {
  const list = readAll();
  const key = id || `k${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  const entry = { id: key, name: map.name || 'Karte', saved: Date.now(), map };
  const i = list.findIndex((x) => x.id === key);
  if (i >= 0) list[i] = entry;
  else list.push(entry);
  return writeAll(list) ? key : null;
}

export function deleteMap(id) {
  return writeAll(readAll().filter((x) => x.id !== id));
}
