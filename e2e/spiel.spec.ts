import { expect, test, type Page } from '@playwright/test';
import { finger, lesen, maus, ohneZeigerfang, spielen, type Steuerung } from './bot';

function fehlerSammeln(page: Page) {
  const f: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') f.push(m.text()); });
  page.on('pageerror', (e) => f.push(String(e.stack ?? e)));
  return f;
}

test('spielt vom Start bis zum Finale', async ({ page, context }, info) => {
  const handy = info.project.name === 'handy';
  const fehler = fehlerSammeln(page);
  const log = (t: string) => console.log(`[${info.project.name}] ${((Date.now() - t0) / 1000).toFixed(0)}s ${t}`);
  const t0 = Date.now();
  await ohneZeigerfang(page);
  await page.goto('/?speed=60&grafik=niedrig');
  await page.waitForFunction(() => (window as any).__schiff);
  expect(await page.evaluate(() => (window as any).__schiff.spiel.rest)).toBe(12000);

  let s: Steuerung;
  if (handy) {
    const v = page.viewportSize()!;
    s = finger(page, await context.newCDPSession(page), v.width, v.height);
    await page.tap('#los');
    await expect(page.locator('#kratz')).toBeVisible();
    // Knöpfe groß genug und im Bild
    for (const sel of ['#kratz', '#menueknopf', '#ziel']) {
      const b = (await page.locator(sel).boundingBox())!;
      expect(b.width).toBeGreaterThanOrEqual(48); expect(b.height).toBeGreaterThanOrEqual(48);
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(v.width); expect(b.y + b.height).toBeLessThanOrEqual(v.height);
    }
  } else {
    s = maus(page);
    await page.click('#los');
    await expect(page.locator('#kratz')).toBeHidden();
  }
  const kaeufe = await spielen(page, s, 0, log);
  log(`Finale erreicht, ${kaeufe.length} Käufe`);
  await expect.poll(async () => (await lesen(page)).phase).toMatch(/finale|ende/);
  expect(kaeufe.length).toBeGreaterThan(25);
  await expect(page.locator('#ende')).toBeVisible({ timeout: 300_000 });
  await expect(page.locator('#ende')).toContainText('Berta fährt wieder');
  await expect(page.locator('#ende')).toContainText('12.000');
  await expect(page.locator('#ende')).toContainText('10 von 10');
  const st = await page.evaluate(() => { const z = (window as any).__schiff.spiel.z; return { n: z.anzahlEntfernt, summe: Object.values(z.statistik.proQuelle as Record<string, number>).reduce((a, b) => a + b, 0), min: z.statistik.spielzeit / 60, hand: z.statistik.proQuelle.hand }; });
  expect(st.n).toBe(12000); expect(st.summe).toBe(12000);
  log(`Statistik: ${st.min.toFixed(0)} Spielminuten, ${st.hand} von Hand`);
  expect(fehler).toEqual([]);
});

test('lädt einen Spielstand', async ({ page, context }, info) => {
  const handy = info.project.name === 'handy';
  const fehler = fehlerSammeln(page);
  await ohneZeigerfang(page);
  await page.goto('/?speed=60&grafik=niedrig');
  await page.waitForFunction(() => (window as any).__schiff);
  const v = page.viewportSize()!;
  const s = handy ? finger(page, await context.newCDPSession(page), v.width, v.height) : maus(page);
  await (handy ? page.tap('#los') : page.click('#los'));
  await spielen(page, s, 11850);
  // Autosave abwarten
  await page.waitForFunction(() => { const r = localStorage.getItem('schiff.spielstand.v1'); return r && JSON.parse(r).hand >= 1; }, undefined, { timeout: 60_000 });
  await page.waitForTimeout(6500);
  const vorher = await page.evaluate(() => JSON.parse(localStorage.getItem('schiff.spielstand.v1')!));
  await page.goto('/?test&grafik=niedrig');
  await page.waitForFunction(() => (window as any).__schiff);
  await expect(page.locator('#los')).toHaveText('Weiterkratzen');
  const nachher = await page.evaluate(() => { const z = (window as any).__schiff.spiel.z; return { hand: z.hand, wert: z.wert, hoehe: z.hoehe, weg: z.anzahlEntfernt, helfer: z.helfer, geld: z.geld }; });
  expect(nachher.weg).toBeGreaterThanOrEqual(vorher.anzahlEntfernt);
  expect(nachher.weg).toBeGreaterThan(100);
  expect([nachher.hand, nachher.wert, nachher.hoehe]).toEqual([vorher.hand, vorher.wert, vorher.hoehe]);
  expect(nachher.helfer).toEqual(vorher.helfer);
  await (handy ? page.tap('#los') : page.click('#los'));
  await expect(page.locator('#rest')).not.toHaveText('12.000');
  expect(fehler).toEqual([]);
});
