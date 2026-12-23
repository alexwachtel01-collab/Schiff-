import { describe, expect, it } from 'vitest';
import { FUNDE, HELFER, HOEHEN, POCKEN_GESAMT, TEMPI, WERKZEUGE, WERTE } from '../src/logik/balance';
import { pockenfeld } from '../src/logik/pocken';
import { herausschieben, umriss } from '../src/logik/rumpf';
import { entpacken, packen } from '../src/logik/speicher';
import { neuerZustand, Spiel } from '../src/logik/spiel';
import { zufall } from '../src/logik/zufall';

const reich = (s: Spiel) => { s.z.geld = 1e9; return s; };

describe('Vorgaben', () => {
  it('Zahlen stimmen mit dem Auftrag überein', () => {
    expect(WERKZEUGE.map((w) => [w.preis, w.proMinute])).toEqual([[0, 14], [5, 24], [35, 34], [160, 46], [500, 64], [1300, 86], [2800, 115], [5500, 160]]);
    expect(HOEHEN.map((h) => [h.preis, h.anteil])).toEqual([[0, 0.12], [50, 0.3], [350, 0.52], [1300, 0.76], [3200, 1]]);
    expect(WERTE.map((w) => [w.preis, w.wert])).toEqual([[0, 1], [20, 1.5], [120, 2.2], [450, 3.2], [1100, 4.5], [2500, 6.5]]);
    expect(HELFER.map((h) => [h.startpreis, h.faktor, h.maximal, h.proMinute])).toEqual([
      [70, 1.35, 5, 1.5], [220, 1.35, 5, 2], [550, 1.25, 5, 3], [1100, 1.25, 4, 5], [1900, 1.25, 4, 7], [3600, 1.3, 3, 14]]);
    expect(TEMPI.slice(1).map((t) => [t.preis, t.faktor])).toEqual([[400, 1.2], [1600, 1.4], [4200, 1.7]]);
    expect(POCKEN_GESAMT).toBe(12000);
    expect(FUNDE).toHaveLength(10);
  });
});

describe('Pockenfeld', () => {
  const f = pockenfeld();
  it('hat genau 12.000 Pocken, nach Höhe sortiert, auf beiden Seiten', () => {
    expect(f.x.length).toBe(12000);
    for (let i = 1; i < f.anzahl; i++) expect(f.y[i]).toBeGreaterThanOrEqual(f.y[i - 1]);
    expect(f.seite.reduce((s, x) => s + x, 0)).toBe(0);
    expect(new Set(Array.from(f.x, (x, i) => `${x.toFixed(3)},${f.y[i].toFixed(3)},${f.z[i].toFixed(3)}`)).size).toBe(12000);
  });
  it('versteckt 10 Funde unter verschiedenen Pocken', () => {
    expect(new Set(f.funde).size).toBe(10);
    expect(f.funde.every((i) => i >= 0)).toBe(true);
  });
  it('jede Pocke ist aus Stehhöhe von außen erreichbar', () => {
    // Stand: 0,8 m neben dem Rumpf in Kopfhöhe, Plattform bis zur Stufenhöhe.
    let maxAbstand = 0;
    for (let i = 0; i < f.anzahl; i += 5) {
      const auge = Math.max(1.65, Math.min(f.y[i] + 0.4, f.stufenHoehe[4]));
      const p = herausschieben(umriss(Math.min(8.6, auge)), f.x[i] + f.nx[i] * 0.4, f.z[i] + f.nz[i] * 0.4, 0.9);
      maxAbstand = Math.max(maxAbstand, Math.hypot(p.x - f.x[i], auge - f.y[i], p.z - f.z[i]));
    }
    expect(maxAbstand).toBeLessThan(3.6);
  });
});

describe('Handarbeit', () => {
  it.each(WERKZEUGE.map((w, i) => [w.name, i, w.proMinute] as const))('%s schafft das vorgegebene Tempo', (_n, i, soll) => {
    const s = new Spiel();
    s.z.hand = i; s.z.hoehe = 4;
    let ziel = 3000;
    for (let t = 0; t < 120; t += 1 / 30) {
      while (s.z.entfernt[ziel]) ziel++;
      s.schritt(1 / 30, { aktiv: true, ziel });
    }
    expect(Math.abs(s.z.statistik.proQuelle.hand - soll * 2)).toBeLessThanOrEqual(WERKZEUGE[i].proTreffer + 1);
  });
  it('greift nicht über die Höhe hinaus und nicht ins Leere', () => {
    const s = new Spiel();
    for (let t = 0; t < 60; t++) s.schritt(1, { aktiv: true, ziel: 1440 });
    s.schritt(60, { aktiv: true, ziel: -1 });
    expect(s.z.anzahlEntfernt).toBe(0);
    s.schritt(60, { aktiv: true, ziel: 1439 });
    expect(s.z.anzahlEntfernt).toBeGreaterThan(0);
    expect(s.z.entfernt.slice(1440).some(Boolean)).toBe(false);
  });
  it('Geld folgt der Wertstufe', () => {
    const s = new Spiel(); s.z.wert = 5;
    for (let i = 0; i < 40; i++) s.schritt(5, { aktiv: true, ziel: s.z.entfernt.indexOf(0) });
    expect(s.z.anzahlEntfernt).toBeGreaterThan(20);
    expect(s.z.geld).toBeCloseTo(s.z.anzahlEntfernt * 6.5);
  });
});

describe('Käufe', () => {
  it('ohne Geld kein Kauf, mit Geld genau eine Stufe', () => {
    const s = new Spiel();
    expect(s.kaufen('hand:1')).toBe(false);
    s.z.geld = 6;
    expect(s.kaufen('hand:2')).toBe(false);
    expect(s.kaufen('hand:1')).toBe(true);
    expect(s.z.geld).toBeCloseTo(1);
  });
  it('nächste Helferart erst ab 2 Stück der vorigen', () => {
    const s = reich(new Spiel());
    expect(s.kaufen('helfer:moewe')).toBe(false);
    s.kaufen('helfer:krabbe');
    expect(s.kaufen('helfer:moewe')).toBe(false);
    s.kaufen('helfer:krabbe');
    expect(s.kaufen('helfer:moewe')).toBe(true);
  });
  it('Helferpreise steigen je Stück und enden am Maximum', () => {
    const s = reich(new Spiel());
    const preise: number[] = [];
    while (s.angebot('helfer:krabbe')!.status === 'kaufbar') { preise.push(s.angebot('helfer:krabbe')!.preis); s.kaufen('helfer:krabbe'); }
    expect(preise).toEqual([70, 95, 128, 172, 233]);
    expect(s.kaufen('helfer:krabbe')).toBe(false);
  });
  it('zeigt gekauft, kaufbar, zwei Schatten, dann unbekannt', () => {
    const s = new Spiel(); s.z.hand = 1;
    expect(s.angebote('hand').map((a) => a.status)).toEqual(['gekauft', 'gekauft', 'kaufbar', 'schatten', 'schatten', 'unbekannt', 'unbekannt', 'unbekannt']);
    expect(s.angebote('helfer').map((a) => a.status)).toEqual(['kaufbar', 'schatten', 'schatten', 'unbekannt', 'unbekannt', 'unbekannt']);
  });
  it('Ziel lässt sich anheften und löst sich beim Kauf', () => {
    const s = new Spiel();
    s.anheften('hand:5'); expect(s.z.ziel).toBeNull();
    s.anheften('hand:1'); expect(s.z.ziel).toBe('hand:1');
    s.z.geld = 5; s.kaufen('hand:1');
    expect(s.z.ziel).toBeNull();
  });
});

describe('Helfer', () => {
  it('arbeiten im vorgegebenen Tempo samt Faktor', () => {
    const s = new Spiel(neuerZustand());
    reich(s); for (let i = 0; i < 5; i++) s.kaufen('helfer:krabbe');
    s.kaufen('tempo:1');
    for (let i = 0; i < 600; i++) s.schritt(1);
    expect(s.z.anzahlEntfernt).toBeGreaterThanOrEqual(85);
    expect(s.z.anzahlEntfernt).toBeLessThanOrEqual(90);
  });
  it('Krabben unten, Möwen oben', () => {
    const s = new Spiel(); reich(s);
    for (const a of ['krabbe', 'krabbe', 'moewe', 'moewe']) s.kaufen('helfer:' + a);
    const ab: Record<string, number[]> = { krabbe: [], moewe: [] };
    for (let i = 0; i < 1200; i++) { s.schritt(1); for (const e of s.ereignisse.splice(0)) if (e.typ === 'ab') ab[e.quelle].push(e.id); }
    expect(Math.max(...ab.krabbe)).toBeLessThan(3000);
    expect(Math.min(...ab.moewe)).toBeGreaterThan(9000);
  });
  it('Bereiche gelten erst ab der Pfeife und werden befolgt', () => {
    const s = new Spiel(); reich(s);
    s.kaufen('helfer:krabbe');
    expect(s.bereichSetzen('krabbe', 'bug')).toBe(false);
    s.kaufen('tempo:1');
    expect(s.bereichSetzen('krabbe', 'bug')).toBe(true);
    for (let i = 0; i < 1200; i++) s.schritt(1);
    expect(s.z.anzahlEntfernt).toBeGreaterThan(20);
    for (let i = 0; i < 12000; i++) if (s.z.entfernt[i]) expect(s.imBereich(i, 'bug')).toBe(true);
  });
  it('leerer Bereich legt niemanden lahm', () => {
    const s = new Spiel(); reich(s);
    s.kaufen('helfer:krabbe'); s.kaufen('tempo:1'); s.bereichSetzen('krabbe', 'bug');
    for (let i = 0; i < 12000; i++) if (s.imBereich(i, 'bug')) { s.z.entfernt[i] = 1; s.z.anzahlEntfernt++; }
    const vorher = s.z.anzahlEntfernt;
    s.schritt(300);
    for (let i = 0; i < 300; i++) s.schritt(1);
    expect(s.z.anzahlEntfernt).toBeGreaterThan(vorher);
  });
});

describe('Nie festgefahren', () => {
  it('wer ungeschickt kauft, bekommt die Höhe angeschrieben', () => {
    const s = new Spiel();
    for (let i = 0; i < 1440; i++) s.z.entfernt[i] = 1;
    s.z.anzahlEntfernt = 1440; s.z.geld = 3;
    expect(s.angebot('hoehe:1')!.preis).toBe(3);
    expect(s.kaufen('hoehe:1')).toBe(true);
    expect(s.z.geld).toBe(0);
  });
  it('zufällige Käufer kommen immer ans Ziel', () => {
    for (let saat = 1; saat <= 4; saat++) {
      const s = new Spiel(), r = zufall(saat);
      let zeiger = 0, t = 0;
      for (; t < 90000 && !s.fertig; t += 2) {
        while (zeiger < s.erreichbarBis && s.z.entfernt[zeiger]) zeiger++;
        s.schritt(2, { aktiv: true, ziel: s.kannGreifen(zeiger) ? zeiger : -1 });
        s.ereignisse.length = 0;
        const k = s.alleKaufbaren().filter((a) => a.preis <= s.z.geld);
        if (k.length && r() < 0.2) s.kaufen(k[Math.floor(r() * k.length)].id);
      }
      expect(s.fertig).toBe(true);
      expect(s.z.gefunden.every(Boolean)).toBe(true);
    }
  }, 60000);
});

describe('Spielstand', () => {
  it('übersteht Speichern und Laden', () => {
    const s = new Spiel(); reich(s);
    for (const id of ['hand:1', 'helfer:krabbe', 'tempo:1', 'wert:1']) s.kaufen(id);
    s.bereichSetzen('krabbe', 'heck'); s.anheften('hand:2');
    for (let i = 0; i < 300; i++) s.schritt(1, { aktiv: true, ziel: s.z.entfernt.indexOf(0) });
    const z = entpacken(packen(s.z))!;
    expect(z).toEqual(s.z);
  });
  it('weist Unsinn ab', () => {
    for (const t of [null, '', '{', '{}', '{"version":1}', '{"version":2,"entfernt":""}', '{"version":1,"entfernt":"!!"}']) expect(entpacken(t)).toBeNull();
    const roh = JSON.parse(packen(neuerZustand()));
    const z = entpacken(JSON.stringify({ ...roh, hand: 99, geld: -5, helfer: { krabbe: 77 }, bereich: { krabbe: 'mond' } }))!;
    expect(z.hand).toBe(7); expect(z.geld).toBe(0); expect(z.helfer.krabbe).toBe(5); expect(z.bereich.krabbe).toBe('auto');
  });
});
