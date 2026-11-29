// Ohne WebGL2 kein Spiel (Paket „Alte Maler entfernen“): Frontline zeichnet nur noch in 3D mit three.js, das WebGL2 braucht. Fehlt es
// (sehr alte Geräte, iOS vor 15, abgeschaltete Grafikbeschleunigung, gesperrter Grafiktreiber, strenger Datenschutzmodus), zeigt das
// Spiel bzw. der Editor statt des Menüs diese Meldung. Reines DOM. Exporte: hasWebGL2, showNoWebGL2.
import { show } from './common.js';

/** Kann der Browser WebGL2 anlegen? (Eigene Prüfleinwand, wird sofort wieder freigegeben.) */
export function hasWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** Meldung „3D-Grafik nicht verfügbar“ im Overlay root; why = kurzer technischer Grund (optional). */
export function showNoWebGL2(root, why = '') {
  show(
    root,
    'nowebgl',
    `<section class="menu nowebgl" role="alert">
      <h2>3D-Grafik nicht verfügbar</h2>
      <p>Frontline braucht <b>WebGL2</b> (3D-Grafik im Browser). Dieses Gerät oder dieser Browser stellt es gerade nicht bereit.</p>
      <ul>
        <li>Browser auf den neuesten Stand bringen (iPhone und iPad: ab iOS 15).</li>
        <li>In den Browser-Einstellungen die Hardwarebeschleunigung einschalten und den Browser neu starten.</li>
        <li>Strenge Schutzmodi (z. B. Tor Browser „Sicherste“ Stufe, Blockierungsmodus auf iPhone/iPad) lassen WebGL nicht zu.</li>
        <li>Am Firmenrechner kann eine Richtlinie WebGL sperren; ein anderes Gerät hilft dann.</li>
      </ul>
      ${why ? `<p class="small">Grund: ${why.replace(/[<>&]/g, '')}</p>` : ''}
    </section>`,
  );
}
