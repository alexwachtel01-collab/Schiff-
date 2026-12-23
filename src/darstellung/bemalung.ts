import * as THREE from 'three';
import { deckHoehe, rumpfPunkt, RUMPF } from '../logik/rumpf';

/** Verteilung der beiden Bordseiten auf der Textur, wie in den UV des Rumpfs. */
const ANTEIL = 0.49, OBEN = 0.505, UNTEN = 0.005;

/** Bertas Bemalung: liegt unter den Pocken und kommt beim Kratzen Stück für Stück hervor. */
export function bemalung(breite: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = breite; c.height = breite / 2;
  const g = c.getContext('2d')!, W = c.width, H = c.height;
  // Hier wird in Metern gemalt: x vom Heck zum Bug, y als echte Höhe über dem Dockboden.
  const vZuHoehe = (u: number, y: number) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (rumpfPunkt(u, m, 1).y < y) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };
  const uVon = (x: number) => Math.min(0.999, Math.max(0.001, x / RUMPF.laenge));
  for (const s of [1, -1]) {
    const px = (x: number, y: number): [number, number] => {
      const u = uVon(x);
      return [u * W, (1 - (vZuHoehe(u, y) * ANTEIL + (s > 0 ? OBEN : UNTEN))) * H];
    };
    const linie = (y: (x: number) => number, a: number, e: number, farbe: string, dick: number) => {
      g.beginPath();
      for (let x = a; x <= e; x += 0.05) { const [X, Y] = px(x, y(x)); if (x === a) g.moveTo(X, Y); else g.lineTo(X, Y); }
      g.strokeStyle = farbe; g.lineWidth = (dick * W) / RUMPF.laenge; g.lineCap = 'round'; g.stroke();
    };
    const flaeche = (oben: (x: number) => number, unten: (x: number) => number, farbe: string) => {
      g.beginPath();
      for (let x = 0; x <= 30; x += 0.05) { const [X, Y] = px(x, oben(x)); if (x) g.lineTo(X, Y); else g.moveTo(X, Y); }
      for (let x = 30; x >= 0; x -= 0.05) { const [X, Y] = px(x, unten(x)); g.lineTo(X, Y); }
      g.fillStyle = farbe; g.fill();
    };
    /** Örtliches Achsenkreuz in Metern an einem Punkt der Bordwand, y nach oben, x in Leserichtung. */
    const ort = (x: number, y: number, tun: () => void, lesen = true) => {
      const [X, Y] = px(x, y), [X2] = px(x + 0.5, y), [, Y2] = px(x, y + 0.4);
      g.save(); g.translate(X, Y); g.scale(((X2 - X) / 0.5) * (lesen && s < 0 ? -1 : 1), (Y2 - Y) / 0.4); tun(); g.restore();
    };
    const text = (t: string, x: number, y: number, gr: number, farbe: string) => ort(x, y, () => {
      g.scale(1, -1); g.font = `900 ${gr}px "Arial Rounded MT Bold", Nunito, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = farbe; g.fillText(t, 0, 0);
    });
    const wl = RUMPF.wasserlinie + 0.24;

    // Wellenfries über dem Wasserpass: hinten hell, vorn dunkel, mit Schaumkante
    const welle = (h: number, l: number, p: number) => (x: number) => { const t = ((x / l + p) % 1 + 1) % 1; return wl + h * (0.45 + 0.55 * Math.pow(Math.sin(t * Math.PI), 0.7)); };
    flaeche(welle(0.86, 1.5, 0.5), () => wl - 0.02, '#8fd0c6');
    linie(welle(0.86, 1.5, 0.5), 0, 30, '#fff8ea', 0.055);
    flaeche(welle(0.56, 1.5, 0), () => wl - 0.02, '#2f8f98');
    linie(welle(0.56, 1.5, 0), 0, 30, '#fff8ea', 0.055);
    // Goldlinien
    linie(() => wl - 0.01, 0, 30, '#e8b04a', 0.07);
    linie((x) => rumpfPunkt(uVon(x), 0.852, 1).y, 0, 30, '#e8b04a', 0.05);
    linie((x) => rumpfPunkt(uVon(x), 0.93, 1).y, 0, 30, '#e8b04a', 0.05);

    // Fischschwarm zwischen den Bullaugen
    const fisch = (x: number, y: number, l: number, farbe: string, bauch: string) => ort(x, y, () => {
      g.scale(s < 0 ? -1 : 1, 1);
      g.fillStyle = farbe;
      g.beginPath(); g.ellipse(0, 0, l * 0.5, l * 0.24, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-l * 0.36, 0); g.lineTo(-l * 0.72, l * 0.24); g.quadraticCurveTo(-l * 0.6, 0, -l * 0.72, -l * 0.24); g.fill();
      g.fillStyle = bauch; g.beginPath(); g.ellipse(l * 0.05, -l * 0.09, l * 0.36, l * 0.11, 0, 0, 7); g.fill();
      g.fillStyle = '#fff8ea'; g.beginPath(); g.arc(l * 0.28, l * 0.05, l * 0.07, 0, 7); g.fill();
      g.fillStyle = '#22304a'; g.beginPath(); g.arc(l * 0.3, l * 0.05, l * 0.035, 0, 7); g.fill();
    });
    const bunt = [['#ee8452', '#ffd0a0'], ['#e2574c', '#ffb9a0'], ['#e8b04a', '#fff0c0'], ['#4aa3a2', '#c9efe2']];
    for (let i = 0; i < 9; i++) fisch(9.6 + i * 1.2, 6.15 + Math.sin(i * 1.9) * 0.18, 0.6 + (i % 3) * 0.13, ...(bunt[i % 4] as [string, string]));

    // Der Wal am Heck, mit Fontäne
    ort(5.1, 6.45, () => {
      g.scale(s < 0 ? -1 : 1, 1);
      g.fillStyle = '#3b6f97';
      g.beginPath(); g.moveTo(1.75, 0.05); g.bezierCurveTo(1.7, 0.95, 0.2, 1.05, -0.7, 0.45); g.bezierCurveTo(-1.2, 0.15, -1.5, 0.2, -1.75, 0.62);
      g.bezierCurveTo(-1.95, 0.95, -2.35, 0.85, -2.4, 0.95); g.bezierCurveTo(-2.35, 0.45, -2.15, 0.35, -1.9, 0.3); g.bezierCurveTo(-2.1, 0.12, -2.3, 0.1, -2.35, -0.1);
      g.bezierCurveTo(-1.9, -0.1, -1.7, 0, -1.55, 0.05); g.bezierCurveTo(-1, -0.75, 1.6, -0.95, 1.75, 0.05); g.fill();
      g.fillStyle = '#f7ead2'; g.beginPath(); g.moveTo(1.74, -0.02); g.bezierCurveTo(1.55, -0.9, -0.5, -0.75, -1.0, -0.2); g.bezierCurveTo(0, -0.42, 1, -0.3, 1.74, -0.02); g.fill();
      g.strokeStyle = '#c9b48e'; g.lineWidth = 0.035; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(1.3 - i * 0.1, -0.24 - i * 0.09); g.quadraticCurveTo(0.4, -0.42 - i * 0.08, -0.5 + i * 0.18, -0.36 - i * 0.07); g.stroke(); }
      g.fillStyle = '#22304a'; g.beginPath(); g.arc(1.12, 0.16, 0.085, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(1.15, 0.19, 0.03, 0, 7); g.fill();
      g.fillStyle = '#f09a80'; g.beginPath(); g.ellipse(0.86, 0.0, 0.13, 0.08, 0, 0, 7); g.fill();
      g.fillStyle = '#2d587b'; g.beginPath(); g.ellipse(0.25, -0.35, 0.42, 0.15, -0.5, 0, 7); g.fill();
      g.strokeStyle = '#6fbfc4'; g.lineWidth = 0.09; g.lineCap = 'round';
      for (const [dx, h] of [[-0.42, 0.18], [-0.18, 0.32], [0.18, 0.32], [0.42, 0.18]]) { g.beginPath(); g.moveTo(0.62, 0.78); g.quadraticCurveTo(0.62 + dx * 0.4, 0.95 + h, 0.62 + dx, 0.86 + h * 0.4); g.stroke(); }
    });

    // Kompassrose hinter dem Namen
    ort(20.15, 6.35, () => {
      g.strokeStyle = '#e8b04a'; g.lineWidth = 0.05; g.beginPath(); g.arc(0, 0, 0.55, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); const l = i % 2 ? 0.5 : 0.82;
        g.fillStyle = i % 2 ? '#2f8f98' : '#d5432f'; g.beginPath(); g.moveTo(0, l); g.lineTo(-0.13, 0.13); g.lineTo(0, 0); g.fill();
        g.fillStyle = i % 2 ? '#8fd0c6' : '#f3a48c'; g.beginPath(); g.moveTo(0, l); g.lineTo(0.13, 0.13); g.lineTo(0, 0); g.fill(); g.restore(); }
      g.fillStyle = '#e8b04a'; g.beginPath(); g.arc(0, 0, 0.1, 0, 7); g.fill();
    });

    // Tiefgangsmarken an Heck und Bug
    for (const x of [1.5, 28.35]) for (let i = 0; i < 6; i++) {
      const y = 2.35 + i * 0.4;
      text(String(12 + i * 2), x, y, 0.3, '#f7ead2');
      ort(x + 0.36, y, () => { g.fillStyle = '#f7ead2'; g.fillRect(0, -0.02, 0.2, 0.045); }, false);
    }
    // Baujahr am Heck
    text('1957', 1.75, deckHoehe(0.06) - 2.0, 0.55, '#2b3d57');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
