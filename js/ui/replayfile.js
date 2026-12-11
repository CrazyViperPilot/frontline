// Replay-Dateien (Paket „Replays“, PRD §16a): Name, Download (Link mit Blob; in der installierten App auf Android, wenn möglich,
// die Teilen-Funktion mit Datei), Auswahl und Lesen einer Datei (gzip-gepacktes JSON wie die Spielstände, core/snapshot.js).
// DOM. Exporte: replayFileName, describeReplay, offerReplay, pickReplayFile, readReplayFile.
import { BALANCE } from '../data/balance.js';
import { pack, unpack } from '../core/snapshot.js';
import { DIFFS, fmtTime } from './menu/common.js';

const two = (n) => String(n).padStart(2, '0');

/** frontline-replay-JJJJ-MM-TT-HHMM-v<Version>.flreplay (Ortszeit des Aufnahmebeginns). */
export function replayFileName(date, version) {
  const d = new Date(date);
  return `frontline-replay-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}-${version}${BALANCE.replay.ext}`;
}

/** Kopf einer Replay-Datei als Text (Meldung beim Öffnen): Datum, Dauer, Teams mit Schwierigkeit, Ergebnis, Version. */
export function describeReplay(head) {
  if (!head || typeof head !== 'object') return '';
  const diff = (d) => DIFFS.find(([k]) => k === d)?.[1] ?? d;
  const teams = Array.isArray(head.teams) ? head.teams.map((t) => `${BALANCE.teamNames[t.team] ?? '?'} (${t.human ? 'Spieler' : `KI ${diff(t.difficulty)}`})`).join(', ') : '?';
  const date = Number.isFinite(head.date) && head.date > 0 ? new Date(head.date).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : '?';
  const res = head.result ? `${BALANCE.teamNames[head.result.winner] ?? '?'} gewinnt` : 'Partie lief noch';
  return `Aufgenommen ${date} mit Version ${head.version ?? '?'} · Dauer ${fmtTime(head.duration ?? 0)} · ${teams} · ${res}`;
}

/** Läuft das Spiel als installierte App (PWA ohne Browserleiste)? */
function standalone() {
  try {
    return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  } catch {
    return false;
  }
}

/**
 * Inhalt packen und als Datei anbieten. In der installierten App mit Teilen-Funktion für Dateien (Android) über das Teilen-Menü
 * (dort „In Dateien speichern“, Drive …), sonst als Download über einen Link. Liefert einen Text für die Anzeige.
 */
export async function offerReplay(body, name) {
  const bytes = await pack(body);
  const kb = Math.max(1, Math.round(bytes.length / 1024));
  const file = new File([bytes], name, { type: 'application/octet-stream' });
  if (standalone() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return `Replay geteilt (${kb} KB)`;
    } catch (err) {
      if (err?.name === 'AbortError') return 'Teilen abgebrochen';
      // sonst unten als Download
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return `Replay gespeichert: ${name} (${kb} KB)`;
}

/** Dateiauswahl öffnen; liefert die gewählte Datei oder null (abgebrochen). */
export function pickReplayFile() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = `${BALANCE.replay.ext},application/gzip,application/octet-stream`;
    input.hidden = true;
    input.addEventListener('change', () => {
      resolve(input.files?.[0] ?? null);
      input.remove();
    });
    input.addEventListener('cancel', () => {
      resolve(null);
      input.remove();
    });
    document.body.append(input);
    input.click();
  });
}

/** Datei lesen und auspacken; wirft eine verständliche Meldung, wenn sie kein gepacktes JSON ist. */
export async function readReplayFile(file) {
  let body;
  try {
    body = await unpack(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new Error('Die Datei ist keine Replay-Datei von Frontline (nicht lesbar).');
  }
  if (!body || typeof body !== 'object') throw new Error('Die Datei ist keine Replay-Datei von Frontline.');
  return body;
}
