// Haupt-Schleife (docs/archiv/verlauf.md §5 core/loop.js): feste Schrittweite für update(), render() pro Frame. DOM: requestAnimationFrame.
// Messanzeige (ui/perfmeter.js): setzt jemand loop.onFrame, misst die Schleife Simulations- und Bildzeit je Frame und ruft den Haken
// am Bildende auf. Ohne Haken (null) läuft alles wie vorher, ohne Zeitmessung.
// Bildrate (loop.maxFps, 0 = frei): Auf schnellen Bildschirmen (z. B. 144 Hz) fallen Frames aus, bis das nächste Bild fällig ist; der
// Takt läuft in festen Abständen weiter, so bleibt der Schnitt genau bei maxFps, und die Simulation holt die Zeit wie gewohnt nach.

const MAX_STEPS = 10; // max. Simulationsschritte pro Frame
const CAP_SLACK = 0.2; // Bildrate: so viel eines Abstands darf ein Frame zu früh kommen (Zittern der Zeitstempel bei 60 Hz und Grenze 60)

/**
 * @param {{ update(dt: number): void, render(): void, tickRate?: number, onFrame?: Function | null, onSimError?: Function | null, maxFps?: number }} opts
 * @returns {{ start(): void, stop(): void, speed: number, paused: boolean, running: boolean, inconsistent: boolean, renderErrors: number, resumeAfterSimError(): void, onFrame: Function | null, maxFps: number }}
 */
export function createLoop({ update, render, tickRate = 20, onFrame = null, onSimError = null, maxFps = 0 } = {}) {
  const step = 1 / tickRate;
  let acc = 0;
  let last = null;
  let raf = 0;
  let due = null; // Bildrate: Zeitpunkt (ms) des nächsten fälligen Bildes

  let paused = false;
  let blocked = false;
  let inconsistent = false;
  let renderErrors = 0;

  const loop = {
    speed: 1,
    get paused() { return paused; },
    set paused(value) { paused = blocked || value; },
    get inconsistent() { return inconsistent; },
    get renderErrors() { return renderErrors; },
    running: false,
    onFrame, // ({ now, simMs, steps, renderMs }) je Bild, nur mit Messanzeige; null = keine Messung
    maxFps, // höchstens so viele Bilder je Sekunde, 0 = frei; jederzeit änderbar (Pausenmenü)

    // Nur nach Bestätigung im Debug-Modus aufrufen. Der Lauf bleibt inkonsistent.
    resumeAfterSimError() {
      if (!blocked) return;
      blocked = false;
      paused = false;
    },

    start() {
      if (loop.running) return;
      loop.running = true;
      last = null;
      due = null;
      raf = requestAnimationFrame(frame);
    },

    stop() {
      loop.running = false;
      cancelAnimationFrame(raf);
    },
  };

  // Dieselbe Ausnahme nur einmal melden, auch wenn sie in jedem Bild wiederkehrt.
  const reported = new Set();
  function report(err) {
    const key = String(err?.stack ?? err);
    if (reported.has(key)) return;
    reported.add(key);
    console.error(err);
  }

  function runRender() {
    try {
      render();
    } catch (err) {
      renderErrors++;
      report(err);
    }
  }

  function frame(now) {
    if (!loop.running) return;
    raf = requestAnimationFrame(frame); // vor update/render: ein Fehler darin hält die Schleife nicht an
    if (skipFrame(now)) return;
    // Nach Tab-Wechsel nicht den ganzen Abstand nachholen
    const elapsed = last === null ? 0 : Math.min((now - last) / 1000, 0.25);
    last = now;

    const hook = loop.onFrame; // nur mit Messanzeige werden Zeiten gemessen
    let n = 0;
    let simMs = 0;
    if (!loop.paused) {
      acc += elapsed * loop.speed;
      while (acc >= step && n < MAX_STEPS) {
        const t0 = hook ? performance.now() : 0;
        try {
          update(step);
        } catch (err) {
          blocked = paused = true;
          acc = 0;
          const first = !inconsistent;
          inconsistent = true;
          report(err);
          if (hook) simMs += performance.now() - t0;
          if (first) {
            try {
              onSimError?.(err);
            } catch (callbackError) {
              report(callbackError);
            }
          }
          break;
        }
        if (hook) simMs += performance.now() - t0;
        acc -= step;
        n++;
      }
      // Überschuss verwerfen, damit die Schleife nicht hinterherläuft
      if (acc > step) acc = step;
    }

    if (hook) {
      const t0 = performance.now();
      runRender();
      try {
        hook({ now, simMs, steps: n, renderMs: performance.now() - t0, renderErrors });
      } catch (err) {
        report(err);
      }
    } else runRender();
  }

  /** Bildrate: true, wenn dieser Frame vor dem nächsten fälligen Bild kommt; sonst den Takt um einen Abstand weiterschieben. */
  function skipFrame(now) {
    const cap = loop.maxFps;
    if (!(cap > 0)) {
      due = null;
      return false;
    }
    const gap = 1000 / cap;
    if (due !== null && now < due - gap * CAP_SLACK) return true;
    // Fester Takt; nach einer Pause (Tab im Hintergrund, langsames Bild) neu ansetzen statt Bilder nachzuholen
    due = due === null || now - due > gap ? now + gap : due + gap;
    return false;
  }

  return loop;
}
