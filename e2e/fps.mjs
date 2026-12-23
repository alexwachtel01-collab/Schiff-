// Misst die Bildrate mit allen 12.000 Pocken. Aufruf: npm run fps (vorher npm run build && npm run preview)
import { chromium, devices } from '@playwright/test';
const basis = process.env.BASIS ?? 'http://localhost:4173', H = devices['iPhone 13 landscape'];
const geraete = {
  PC: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  Handy: { viewport: H.viewport, deviceScaleFactor: H.deviceScaleFactor, hasTouch: true, isMobile: true, userAgent: H.userAgent },
};
const b = await chromium.launch();
let kopf = false;
for (const [g, opt] of Object.entries(geraete)) for (const stufe of ['niedrig', 'mittel', 'hoch']) {
  const c = await b.newContext(opt), p = await c.newPage();
  await p.goto(`${basis}/?test&grafik=${stufe}`);
  await p.waitForFunction(() => window.__schiff);
  if (!kopf) {
    kopf = true;
    const gpu = await p.evaluate(() => { const gl = __schiff.welt.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); });
    console.log(`Grafik: ${gpu}\n`);
    console.log('Gerät  Stufe     Bildpunkte   FPS Start  FPS am Rumpf  Rechenzeit JS  Dreiecke  Zeichenaufrufe  Pocken');
  }
  await p.evaluate(() => document.getElementById('los').click());
  await p.waitForTimeout(2500);
  const messen = () => p.evaluate(() => new Promise((fertig) => {
    let n = 0; const t0 = performance.now();
    const f = () => { n++; const t = performance.now() - t0; if (t > 8000) fertig((n * 1000) / t); else requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }));
  const start = await messen();
  await p.evaluate(() => { const s = __schiff.spieler; s.x = -2; s.z = 6; s.gier = 0; s.nick = 0.05; });
  await p.waitForTimeout(800);
  const nah = await messen();
  const d = await p.evaluate(() => ({ dr: __schiff.dreiecke(), ru: __schiff.aufrufe(), po: __schiff.spiel.rest, w: __schiff.welt.renderer.domElement.width, h: __schiff.welt.renderer.domElement.height, js: __schiff.messung.js }));
  console.log(`${g.padEnd(6)} ${stufe.padEnd(8)}  ${`${d.w}x${d.h}`.padStart(10)}  ${start.toFixed(1).padStart(9)}  ${nah.toFixed(1).padStart(12)}  ${(d.js.toFixed(1) + ' ms').padStart(13)}  ${String(d.dr).padStart(8)}  ${String(d.ru).padStart(14)}  ${d.po}`);
  await c.close();
}
await b.close();
