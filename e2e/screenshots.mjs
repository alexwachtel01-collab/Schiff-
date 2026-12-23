// Sechs Bilder je Gerät nach /screenshots. Aufruf: npm run screenshots [-- pc|handy] [-- Name]
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const nur = process.argv.slice(2), basis = process.env.BASIS ?? 'http://localhost:4173';
mkdirSync('screenshots', { recursive: true });
const HANDY = devices['iPhone 13 landscape'];
const geraete = {
  pc: { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 },
  handy: { viewport: HANDY.viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: HANDY.userAgent },
};
// Stellt die Spielfigur an einen Platz und schaut auf einen Punkt.
const platz = (x, z, h, zx, zy, zz) => `(() => { const s = __schiff.spieler; s.x=${x}; s.z=${z}; s.h=${h}; const dx=${zx}-s.x, dy=${zy}-(s.h+1.65), dz=${zz}-s.z; s.gier=Math.atan2(-dx,-dz); s.nick=Math.atan2(dy,Math.hypot(dx,dz)); })()`;
const bilder = [
  { name: '1-start', q: 'tag=0.5', tun: [] },
  { name: '2-dreissig', q: 'stand=0.3&tag=0.42', tun: [platz(-2.2, 6.4, 2.9, -1.2, 5.6, 4.2)], kratzen: true },
  { name: '3-siebzig', q: 'stand=0.7&tag=0.55', tun: [platz(-20.2, 8.4, 0, -2, 4.9, 0)] },
  { name: '4-menue', q: 'stand=0.45&tag=0.5', tun: [], menue: true },
  { name: '5-automatisierung', q: 'stand=0.86&tag=0.6', tun: [platz(12.6, 10.4, 3.6, -3, 5.4, 1.5)] },
  { name: '6-finale', q: 'stand=1&tag=0.6', finale: 28 },
];
const b = await chromium.launch();
for (const [g, opt] of Object.entries(geraete)) {
  if (nur.some((n) => n in geraete) && !nur.includes(g)) continue;
  for (const f of bilder) {
    if (nur.some((n) => !(n in geraete)) && !nur.includes(f.name)) continue;
    const c = await b.newContext(opt), p = await c.newPage();
    p.on('pageerror', (e) => console.log('FEHLER', e.message));
    await p.goto(`${basis}/?test&grafik=hoch&${f.q}`);
    await p.waitForFunction(() => window.__schiff);
    await p.evaluate(() => document.getElementById('los').click());
    for (const t of f.tun ?? []) { await p.evaluate(t); await p.waitForTimeout(2500); await p.evaluate(t); }
    if (f.kratzen) await p.evaluate(() => { __schiff.eingabe.touchKratzt = true; });
    if (f.menue) await p.evaluate(() => document.getElementById('menueknopf').click());
    if (f.finale) await p.waitForFunction((t) => __schiff.finale.t > t, f.finale, { timeout: 200000 });
    else await p.waitForTimeout(f.kratzen ? 6000 : 4500);
    await p.screenshot({ path: `screenshots/${g}-${f.name}.png`, timeout: 120000 });
    console.log(`${g}-${f.name}`);
    await c.close();
  }
}
await b.close();
