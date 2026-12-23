import type { CDPSession, Page } from '@playwright/test';

/** Was der automatische Spieler sieht. Nur lesend, gespielt wird über echte Tasten, Maus und Finger. */
export interface Lage {
  phase: string; rest: number; geld: number; menue: boolean;
  x: number; z: number; h: number; gier: number; nick: number; maxH: number; trifft: boolean;
  ziel: { x: number; y: number; z: number; nx: number; nz: number; ny: number } | null;
  kauf: string | null; fps: number;
  /** Was im Spiel gerade als gedrückt gilt. */
  kratzt: boolean; laeuft: boolean; hebt: boolean;
}

export function lesen(page: Page): Promise<Lage> {
  return page.evaluate(() => {
    const s = (window as any).__schiff, g = s.spiel, p = s.spieler, f = g.feld, a = p.auge;
    let best = -1, bw = Infinity;
    for (let i = 0; i < g.erreichbarBis; i++) {
      if (g.z.entfernt[i]) continue;
      // Entfernung entlang der Laufwege: andere Schiffsseite kostet extra
      const w = Math.abs(f.x[i] - p.x) + Math.abs(f.y[i] - a.y) * 0.8 + (f.seite[i] * p.z < 0 && Math.abs(p.x) < 15 ? 25 : 0) + Math.abs(f.z[i] - p.z) * 0.3;
      if (w < bw) { bw = w; best = i; }
    }
    const offen = g.alleKaufbaren().sort((q: any, r: any) => q.preis - r.preis);
    const hoehe = offen.find((q: any) => q.ast === 'hoehe');
    const wahl = hoehe && g.erreichbarUebrig() < g.handProMinute * 3 ? hoehe : offen[0];
    return {
      phase: s.phase, rest: g.rest, geld: g.z.geld, menue: !document.getElementById('menue')!.classList.contains('weg'),
      x: p.x, z: p.z, h: p.h, gier: p.gier, nick: p.nick, maxH: p.maxHoehe, trifft: p.ziel >= 0,
      ziel: best < 0 ? null : { x: f.x[best], y: f.y[best], z: f.z[best], nx: f.nx[best], ny: f.ny[best], nz: f.nz[best] },
      kauf: wahl && wahl.preis <= g.z.geld ? wahl.id : null, fps: s.messung.fps,
      kratzt: s.eingabe.kratzen, laeuft: Math.hypot(s.eingabe.laufX, s.eingabe.laufZ) > 0.1, hebt: s.eingabe.hoch !== 0,
    };
  });
}

export interface Steuerung {
  /** Hat das Spiel losgelassen (Menü, Fokus), greift der Spieler neu zu. */
  abgleich(l: Lage): Promise<void>;
  laufen(vor: number, seit: number): Promise<void>;
  schauen(dGier: number, dNick: number): Promise<void>;
  hoch(r: -1 | 0 | 1): Promise<void>;
  kratzen(an: boolean): Promise<void>;
  menueAuf(): Promise<void>;
  /** false, wenn es den Knopf gerade nicht zu sehen gibt. */
  tippen(sel: string): Promise<boolean>;
}

/**
 * Headless-Chromium meldet unter Pointer Lock absolute statt relative Mauswege.
 * Darum testen wir am PC den Weg ohne Zeigerfang, den das Spiel als Ausweichlösung mitbringt.
 */
export const ohneZeigerfang = (page: Page) => page.addInitScript(() => { delete (Element.prototype as any).requestPointerLock; });

export function maus(page: Page): Steuerung {
  let vor = 0, r = 0, kratzt = false, mx = 480, my = 270;
  const taste = async (alt: number, neu: number, plus: string, minus: string) => {
    if (alt === neu) return;
    if (alt) await page.keyboard.up(alt > 0 ? plus : minus);
    if (neu) await page.keyboard.down(neu > 0 ? plus : minus);
  };
  return {
    async abgleich(l) {
      if (vor && !l.laeuft) { await taste(vor, 0, 'KeyW', 'KeyS'); vor = 0; }
      if (r && !l.hebt) { await taste(r, 0, 'Space', 'ShiftLeft'); r = 0; }
      if (kratzt && !l.kratzt) { await page.mouse.up(); kratzt = false; }
    },
    async laufen(v) { const n = v > 0.1 ? 1 : v < -0.1 ? -1 : 0; await taste(vor, n, 'KeyW', 'KeyS'); vor = n; },
    async schauen(g, n) {
      // Ohne Zeigerfang liegen oben die Knöpfe unter der Maus, also bleibt sie in der Bildmitte.
      const dx = Math.max(-230, Math.min(230, -g / 0.0021)), dy = Math.max(-170, Math.min(170, -n / 0.0021));
      if (mx + dx < 240 || mx + dx > 860 || my + dy < 95 || my + dy > 460) {
        // Mauspad zu Ende: Menü auf, Maus zur Mitte, Menü zu. So wie man eine echte Maus anhebt.
        // Das Menü lässt alle Tasten los, also vorher selbst loslassen.
        const v = vor, h = r;
        await taste(vor, 0, 'KeyW', 'KeyS'); await taste(r, 0, 'Space', 'ShiftLeft');
        if (kratzt) await page.mouse.up();
        await page.keyboard.press('Tab');
        await page.mouse.move((mx = 480), (my = 270));
        await page.keyboard.press('Tab');
        if (kratzt) await page.mouse.down();
        await taste(0, v, 'KeyW', 'KeyS'); await taste(0, h, 'Space', 'ShiftLeft');
      }
      mx += dx; my += dy;
      await page.mouse.move(mx, my, { steps: 2 });
    },
    async hoch(n) { await taste(r, n, 'Space', 'ShiftLeft'); r = n; },
    async kratzen(an) { if (an === kratzt) return; kratzt = an; if (an) await page.mouse.down(); else await page.mouse.up(); },
    async menueAuf() { await page.keyboard.press('Tab'); },
    async tippen(sel) {
      kratzt = false;
      const b = await page.locator(sel).boundingBox();
      if (!b) return false;
      mx = Math.min(950, b.x + b.width / 2); my = b.y + b.height / 2;
      await page.click(sel);
      return true;
    },
  };
}

export function finger(page: Page, cdp: CDPSession, breite: number, hoehe: number): Steuerung {
  const punkte = new Map<number, { x: number; y: number }>();
  const senden = (type: 'touchStart' | 'touchMove' | 'touchEnd') => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...punkte].map(([id, p]) => ({ id, x: p.x, y: p.y })) });
  let kratzOrt: { x: number; y: number } | null = null;
  const S = { x: 130, y: hoehe - 110 };
  const ort = async (sel: string) => { const b = (await page.locator(sel).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  let r = 0;
  const alleLos = async () => { if (punkte.size) { punkte.clear(); await senden('touchEnd'); } r = 0; };
  return {
    async abgleich(l) { if ((punkte.has(1) && !l.laeuft) || (punkte.has(2) && !l.kratzt) || (punkte.has(4) && !l.hebt)) await alleLos(); },
    async laufen(v, s) {
      if (Math.hypot(v, s) < 0.1) { if (punkte.delete(1)) await senden('touchEnd'); return; }
      if (!punkte.has(1)) { punkte.set(1, { ...S }); await senden('touchStart'); }
      punkte.set(1, { x: S.x + s * 55, y: S.y - v * 55 }); await senden('touchMove');
    },
    async schauen(g, n) {
      const dx = Math.max(-220, Math.min(220, -g / 0.0055)), dy = Math.max(-120, Math.min(120, -n / 0.0046));
      if (Math.hypot(dx, dy) < 2) return;
      const p = { x: breite * 0.62, y: hoehe * 0.42 };
      punkte.set(3, p); await senden('touchStart');
      for (const t of [0.5, 1]) { punkte.set(3, { x: p.x + dx * t, y: p.y + dy * t }); await senden('touchMove'); }
      punkte.delete(3); await senden('touchEnd');
    },
    async hoch(n) {
      if (n === r) return;
      if (punkte.delete(4)) await senden('touchEnd');
      r = n;
      if (n) { punkte.set(4, await ort(n > 0 ? '#hoch' : '#runter')); await senden('touchStart'); }
    },
    async kratzen(an) {
      if (an === punkte.has(2)) return;
      if (an) { kratzOrt ??= await ort('#kratz'); punkte.set(2, { ...kratzOrt }); await senden('touchStart'); } else { punkte.delete(2); await senden('touchEnd'); }
    },
    async menueAuf() { await alleLos(); await page.tap('#menueknopf', { timeout: 4000 }).catch(() => {}); },
    async tippen(sel) { await alleLos(); if (!(await page.locator(sel).isVisible())) return false; return page.tap(sel, { timeout: 4000 }).then(() => true, () => false); },
  };
}

const winkel = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Spielt, bis das Finale beginnt oder nur noch `bisRest` Pocken übrig sind. */
export async function spielen(page: Page, s: Steuerung, bisRest = 0, melden: (t: string) => void = () => {}) {
  let naechsteMeldung = 11000, ohne = 0;
  const kaeufe: string[] = [];
  let stand = -1, seit = Date.now();
  for (;;) {
    const l = await lesen(page);
    // Ohne Fortschritt nicht still weiterlaufen, sondern mit Zustand abbrechen.
    if (l.rest !== stand) { stand = l.rest; seit = Date.now(); } else if (Date.now() - seit > 120_000) throw new Error(`Seit 2 min kein Fortschritt: ${JSON.stringify(l)}`);
    if (l.phase !== 'spiel' || l.rest <= bisRest) break;
    if (l.rest <= naechsteMeldung) { melden(`noch ${l.rest} Pocken, ${kaeufe.length} Käufe, ${l.fps.toFixed(1)} FPS`); naechsteMeldung = Math.floor(l.rest / 1000) * 1000; }
    await s.abgleich(l);
    if (l.menue) { await s.tippen('#zu'); continue; }
    if (l.kauf) {
      await s.kratzen(false); await s.laufen(0, 0); await s.hoch(0);
      await s.menueAuf();
      for (let k: string | null = l.kauf, n = 0; k && n < 6; n++) {
        if (!(await s.tippen(`[data-id="${k}"]`)) || !(await s.tippen('#kaufknopf'))) break;
        kaeufe.push(k);
        const m = await lesen(page);
        if (m.phase !== 'spiel') return kaeufe;
        k = m.kauf;
      }
      if ((await lesen(page)).phase !== 'spiel') break;
      await s.tippen('#zu');
      continue;
    }
    if (!l.ziel) { await s.kratzen(false); await s.laufen(0, 0); await s.hoch(-1); await page.waitForTimeout(150); continue; }
    const z = l.ziel;
    // Standplatz vor der Pocke; auf der anderen Seite geht es außen um Bug oder Heck.
    let sx = z.x + z.nx * 1.5, sz = z.z + z.nz * 1.5;
    if (z.z * l.z < 0 && Math.abs(l.x) < 16.5 && Math.abs(l.x - z.x) + Math.abs(l.z - z.z) > 3.5) { sx = (l.x + z.x > 0 ? 1 : -1) * 18; sz = l.z; }
    const dx = sx - l.x, dz = sz - l.z, weg = Math.hypot(dx, dz);
    const hSoll = Math.max(0, Math.min(l.maxH, z.y - 1.6));
    await s.hoch(hSoll - l.h > 0.35 ? 1 : hSoll - l.h < -0.35 ? -1 : 0);
    if (weg > 1.3) {
      await s.kratzen(l.trifft);
      const g = winkel(Math.atan2(-dx, -dz) - l.gier);
      if (Math.abs(g) > 0.12) await s.schauen(g, -l.nick * 0.5);
      await s.laufen(Math.abs(g) < 0.9 ? 1 : 0, 0);
      await page.waitForTimeout(Math.min(260, weg * 120));
      continue;
    }
    await s.laufen(0, 0);
    const ax = z.x - l.x, ay = z.y - (l.h + 1.65), az = z.z - l.z;
    const g = winkel(Math.atan2(-ax, -az) - l.gier), n = Math.atan2(ay, Math.hypot(ax, az)) - l.nick;
    await s.kratzen(true);
    if (!l.trifft || Math.hypot(g, n) > 0.35) { await s.schauen(g, n); ohne++; } else ohne = 0;
    if (ohne > 25) { await s.laufen(-1, 0); await page.waitForTimeout(250); await s.laufen(0, 0); ohne = 0; }
    await page.waitForTimeout(110);
  }
  if ((await lesen(page)).phase === 'spiel') { await s.kratzen(false); await s.laufen(0, 0); await s.hoch(0); }
  return kaeufe;
}
