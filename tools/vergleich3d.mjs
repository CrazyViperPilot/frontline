// Reproduzierbare Vergleichsbilder. Aufruf aus dem zu fotografierenden Checkout:
// node /pfad/zum/werkzeug/vergleich3d.mjs [Ausgabeordner] [summer|winter] [day|night]
// Das Werkzeug nutzt den Spielserver des jeweiligen Checkouts. Auch ältere Stände lassen sich so vergleichen.
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';

const { openGame } = await import(pathToFileURL(resolve('tools/smoke.mjs')).href);
const [out = '.smoke/vergleich', season = 'summer', mood = 'day'] = process.argv.slice(2);
const views = [
  { scene: 'stadt', x: 5536, y: 5536, zoom: 1.55 },
  { scene: 'landschaft', x: 6080, y: 2240, zoom: 0.76 },
  { scene: 'effekte', x: 688, y: 10384, zoom: 1.55 },
];
const g = await openGame({
  start: false, seed: 3, width: 1280, height: 800, scale: 1, out,
  query: `river=1&device=desktop&detail=high&shadows=mid&mood=${mood}&wx=clear&weather=${season}`,
  beforeGoto: (page) => page.addInitScript(() => {
    // Noch vor dem ersten Simulationstick anhalten. Die Aufnahmen zeichnen von Hand.
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => raf((t) => {
      const session = window.__frontline?.session();
      if (session?.loop.running) session.loop.stop();
      else fn(t);
    });
  }),
});
try {
  g.page.setDefaultTimeout(120000); // Software-WebGL kann beim ersten Bild die Shader synchron übersetzen.
  await g.page.locator('button.primary').evaluate((button) => button.click());
  await g.page.waitForFunction(() => window.__frontline?.session()?.renderer.three);
  await g.page.waitForLoadState('networkidle');
  await g.page.waitForFunction(() => window.__frontline.session().renderer.towns3d.material.uniforms.uTexOn.value === 1);
  await g.page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important }' });
  const metadata = [];
  for (const view of views) {
    const state = await g.run(({ scene, x, y, zoom }) => {
      const { camera, game, renderer, controller } = window.__frontline.session();
      camera.rot = camera.turn = 0;
      camera.tilt = Math.PI / 6;
      camera.zoom = zoom;
      camera.insetTop = camera.insetBottom = 0;
      camera.centerOn(x, y);
      if (scene === 'effekte') {
        game.effects.push({ type: 'explosion', x: x + 85, y: y + 95, t: 0.29, life: 1, snd: 'building' });
        const sources = renderer.isoSmokes.bind(renderer);
        renderer.isoSmokes = (frame) => [...sources(frame), { x: x + 115, y: y - 55, lift: 0, s: 18, k: 1, seed: 3, dust: true }];
      }
      // Gemeinsame Animationsphase. Das Zeitbudget für Bodenkacheln erlaubt hier den kompletten Aufbau.
      const clock = performance.now;
      performance.now = () => 2400;
      try {
        renderer.render(controller.view);
        renderer.render(controller.view);
      } finally {
        performance.now = clock;
      }
      const gl = renderer.gl.getContext();
      gl.finish();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return { scene, seed: game.seed, time: game.time, x: camera.x, y: camera.y, zoom, yaw: camera.yaw(),
        tilt: camera.tilt, fov: camera.fov, width: innerWidth, height: innerHeight, dpr: devicePixelRatio,
        webgl: gl.getParameter(gl.VERSION), renderer: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL) };
    }, view);
    if (state.time !== 0 || state.x !== view.x || state.y !== view.y) throw new Error('Spielzustand oder Kamera abweichend');
    metadata.push(state);
    await g.shot(view.scene);
    console.log(`${view.scene}: (${state.x}, ${state.y}), Zoom ${view.zoom}`);
  }
  if (g.errors.length) throw new Error(g.errors.join('\n'));
  await writeFile(join(out, 'aufnahme.json'), JSON.stringify({ season, mood, views: metadata }, null, 2) + '\n');
} finally {
  await g.close();
}
