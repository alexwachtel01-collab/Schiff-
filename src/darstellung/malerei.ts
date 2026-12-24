import * as THREE from 'three';
import { zufall } from '../logik/zufall';

/** Gemalte Flächen fürs Dock: Kacheln, Torbild, Bodenmarkierungen. Alles entsteht beim Start auf Leinwänden. */
const leinwand = (b: number, h: number) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return [c, c.getContext('2d')!] as const; };
const textur = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const C = { creme: '#f7ead2', weiss: '#fff8ea', petrol: '#2f8f98', tief: '#1f5f70', mint: '#8fd0c6', rot: '#d5432f', koralle: '#f09a80', gold: '#e8b04a', navy: '#2b3d57' };

function stern(g: CanvasRenderingContext2D, r: number, spitzen: number, innen: number, farbe: string) {
  g.fillStyle = farbe; g.beginPath();
  for (let i = 0; i < spitzen * 2; i++) { const w = (i * Math.PI) / spitzen - Math.PI / 2, q = i % 2 ? r * innen : r; g.lineTo(Math.cos(w) * q, Math.sin(w) * q); }
  g.fill();
}

/** Fries aus acht glasierten Kacheln, wiederholt sich. */
export function kachelfries(): THREE.CanvasTexture {
  const n = 8, k = 160, [c, g] = leinwand(n * k, k + 48), r = zufall(5);
  g.fillStyle = '#b9a184'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < n; i++) {
    g.save(); g.translate(i * k, 24);
    const grund = [C.weiss, C.petrol, C.creme, C.mint, C.weiss, C.koralle, C.creme, C.tief][i];
    g.fillStyle = grund; g.beginPath(); g.roundRect(4, 4, k - 8, k - 8, 12); g.fill(); g.clip();
    g.translate(k / 2, k / 2);
    const art = i % 8;
    if (art === 0 || art === 4) { // Wellen
      for (let z = 0; z < 4; z++) { g.fillStyle = [C.mint, C.petrol, C.tief, C.navy][z]; g.beginPath(); g.moveTo(-90, 90); for (let x = -90; x <= 90; x += 3) g.lineTo(x, -26 + z * 25 - Math.abs(Math.sin((x + z * 20) * 0.0393)) * 20); g.lineTo(90, 90); g.fill(); }
      g.fillStyle = C.gold; g.beginPath(); g.arc(art ? -28 : 28, -44, 16, 0, 7); g.fill();
    } else if (art === 1 || art === 5) { // Fisch
      const f = art === 1 ? C.koralle : C.navy, b = art === 1 ? C.creme : C.mint;
      g.fillStyle = f; g.beginPath(); g.ellipse(6, 0, 46, 25, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-32, 0); g.lineTo(-62, 24); g.lineTo(-54, 0); g.lineTo(-62, -24); g.fill();
      g.strokeStyle = b; g.lineWidth = 5; for (const x of [-14, 2, 18]) { g.beginPath(); g.arc(x - 12, 0, 20, -0.8, 0.8); g.stroke(); }
      g.fillStyle = C.weiss; g.beginPath(); g.arc(36, -6, 6, 0, 7); g.fill(); g.fillStyle = C.navy; g.beginPath(); g.arc(37, -6, 3, 0, 7); g.fill();
    } else if (art === 2) { stern(g, 62, 8, 0.42, C.petrol); stern(g, 40, 8, 0.4, C.rot); g.fillStyle = C.gold; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); }
    else if (art === 6) { // Anker
      g.strokeStyle = C.rot; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -34); g.lineTo(0, 46); g.moveTo(-24, -18); g.lineTo(24, -18); g.stroke();
      g.beginPath(); g.arc(0, 6, 42, 0.25, Math.PI - 0.25); g.stroke(); g.lineWidth = 8; g.beginPath(); g.arc(0, -46, 11, 0, 7); g.stroke();
    } else { // Muschel
      const f = art === 3 ? C.weiss : C.gold; g.translate(0, 34);
      for (let q = -3; q <= 3; q++) { g.save(); g.rotate(q * 0.36); g.fillStyle = f; g.beginPath(); g.ellipse(0, -42, 12, 42, 0, 0, 7); g.fill(); g.strokeStyle = art === 3 ? C.petrol : C.rot; g.lineWidth = 3; g.stroke(); g.restore(); }
    }
    g.restore();
    // Glasursprünge und abgestoßene Ecken
    if (r() < 0.5) { g.strokeStyle = '#6b5a4a55'; g.lineWidth = 1.5; g.beginPath(); let x = i * k + 20 + r() * 100, y = 28; g.moveTo(x, y); for (let q = 0; q < 5; q++) { x += (r() - 0.5) * 34; y += 30; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = '#b9a184'; g.beginPath(); g.arc(i * k + (r() < 0.5 ? 6 : k - 6), 24 + (r() < 0.5 ? 6 : k - 6), 5 + r() * 9, 0, 7); g.fill();
  }
  g.fillStyle = C.gold; g.fillRect(0, 6, c.width, 9); g.fillRect(0, c.height - 15, c.width, 9);
  const t = textur(c); t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Wandbild auf dem Docktor: Morgensonne über gerollten Wellen. */
export function torbild(): THREE.CanvasTexture {
  const [c, g] = leinwand(2048, 432), B = c.width, H = c.height, mx = B / 2, my = 300;
  const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, '#f3a37a'); v.addColorStop(0.7, '#ffdca0'); g.fillStyle = v; g.fillRect(0, 0, B, H);
  for (let i = 0; i < 40; i++) { const w = -Math.PI + (i / 40) * Math.PI; g.fillStyle = i % 2 ? '#f7ead2' : '#ee8452'; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(w) * 1500, my + Math.sin(w) * 1500); g.lineTo(mx + Math.cos(w + 0.04) * 1500, my + Math.sin(w + 0.04) * 1500); g.fill(); }
  g.fillStyle = C.rot; g.beginPath(); g.arc(mx, my, 176, 0, 7); g.fill();
  g.fillStyle = C.gold; g.beginPath(); g.arc(mx, my, 156, 0, 7); g.fill();
  g.fillStyle = '#fff0c4'; g.beginPath(); g.arc(mx, my, 118, 0, 7); g.fill();
  // Gesicht der Sonne
  g.fillStyle = C.navy; for (const x of [-42, 42]) { g.beginPath(); g.ellipse(mx + x, my - 42, 9, 13, 0, 0, 7); g.fill(); }
  g.fillStyle = C.koralle; for (const x of [-72, 72]) { g.beginPath(); g.ellipse(mx + x, my - 20, 17, 11, 0, 0, 7); g.fill(); }
  g.strokeStyle = C.navy; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(mx, my - 36, 32, 0.5, Math.PI - 0.5); g.stroke();
  // Wolken und Möwen
  for (const [x, y, s] of [[250, 92, 1.1], [620, 64, 0.7], [1430, 78, 0.8], [1800, 104, 1.15]]) { g.fillStyle = '#fff8ea'; for (const [a, b, r] of [[-60, 8, 30], [-22, -10, 40], [28, -4, 36], [66, 10, 26]]) { g.beginPath(); g.arc(x + a * s, y + b * s, r * s, 0, 7); g.fill(); } }
  g.strokeStyle = C.navy; g.lineWidth = 6; for (const [x, y] of [[470, 160], [540, 130], [1560, 170]]) { g.beginPath(); g.arc(x - 18, y + 10, 20, -2.6, -0.5); g.stroke(); g.beginPath(); g.arc(x + 18, y + 10, 20, -2.6, -0.5); g.stroke(); }
  // Drei Reihen Wellen, jede mit Schaumkante
  const welle = (y: number, l: number, h: number, p: number, farbe: string) => {
    g.fillStyle = farbe; g.strokeStyle = '#fff8ea'; g.lineWidth = 8; g.beginPath(); g.moveTo(-20, H + 20);
    for (let x = -20; x <= B + 20; x += 4) g.lineTo(x, y - h * Math.pow(Math.abs(Math.sin(((x / l + p) * Math.PI))), 0.7));
    g.lineTo(B + 20, H + 20); g.closePath(); g.fill(); g.stroke();
  };
  welle(318, 170, 52, 0.4, C.mint); welle(364, 170, 54, 0, C.petrol); welle(412, 170, 52, 0.55, C.tief);
  // Papierboot
  g.save(); g.translate(1770, 296); g.rotate(-0.07); g.fillStyle = '#fff8ea'; g.beginPath(); g.moveTo(-84, 0); g.lineTo(84, 0); g.lineTo(52, 46); g.lineTo(-52, 46); g.fill(); g.fillStyle = C.rot; g.beginPath(); g.moveTo(-34, -4); g.lineTo(0, -72); g.lineTo(34, -4); g.fill(); g.restore();
  // Schrift in einem Band
  g.fillStyle = C.navy; g.beginPath(); g.roundRect(80, 190, 350, 78, 39); g.fill(); g.strokeStyle = C.gold; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#fff8ea'; g.font = '900 44px "Arial Rounded MT Bold", Nunito, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Trockendock 3', 255, 231);
  // Plankenfugen
  g.fillStyle = '#4a302022'; for (let x = 0; x < B; x += 64) g.fillRect(x, 0, 4, H);
  return textur(c);
}

/** Durchsichtige Bemalung des Dockbodens: Linien, Kreidebilder, Farbkleckse, Moos in den Fugen. 47 x 28 m. */
export function bodenbild(gross: boolean): THREE.CanvasTexture {
  const [c, g] = leinwand(gross ? 4096 : 2048, gross ? 2440 : 1220), r = zufall(77), m = c.width / 47;
  g.scale(m, m); // ab hier in Metern, x vom Heck zum Tor, y von Backbord nach Steuerbord
  const moos = ['#6f8f4a', '#86a457', '#5c8058', '#9ab268'];
  for (let i = 0; i < 620; i++) { // Moos folgt den Plattenfugen
    const quer = r() < 0.5, x = quer ? Math.round(r() * 12) * 3.9 - 0.05 : r() * 47, y = quer ? r() * 28 : (Math.round(r() * 7) * 3.7) - 0.85 + 0;
    g.globalAlpha = 0.35 + r() * 0.5; g.fillStyle = moos[Math.floor(r() * 4)];
    g.beginPath(); g.ellipse(x + (r() - 0.5) * 0.12, y + (r() - 0.5) * 0.12, 0.05 + r() * (quer ? 0.09 : 0.32), 0.05 + r() * (quer ? 0.32 : 0.09), 0, 0, 7); g.fill();
  }
  // Nasse, dunklere Stellen
  for (let i = 0; i < 26; i++) { g.globalAlpha = 0.1; g.fillStyle = '#3a4a50'; g.beginPath(); g.ellipse(r() * 47, r() * 28, 0.6 + r() * 2, 0.4 + r() * 1.2, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 0.85;
  // Sicherheitsstreifen entlang der Schienen
  for (const y of [14 - 7.35, 14 + 7.35]) for (let x = 2; x < 45; x += 0.9) { if (r() < 0.08) continue; g.fillStyle = Math.round(x / 0.9) % 2 ? '#e8b04a' : '#f7ead2'; g.beginPath(); g.moveTo(x, y - 0.13); g.lineTo(x + 0.55, y - 0.13); g.lineTo(x + 0.8, y + 0.13); g.lineTo(x + 0.25, y + 0.13); g.fill(); }
  // Kompass am Heck, Laufkreis am Bug
  const kompass = (x: number, y: number, s: number) => { g.save(); g.translate(x, y); g.strokeStyle = C.petrol; g.lineWidth = 0.09; g.beginPath(); g.arc(0, 0, s, 0, 7); g.stroke(); g.lineWidth = 0.05; g.beginPath(); g.arc(0, 0, s * 0.86, 0, 7); g.stroke(); stern(g, s * 0.8, 8, 0.36, C.petrol); stern(g, s * 0.62, 4, 0.3, C.rot); g.fillStyle = C.gold; g.beginPath(); g.arc(0, 0, s * 0.12, 0, 7); g.fill(); g.restore(); };
  kompass(4.4, 21.6, 1.55); kompass(42.2, 5.4, 1.3);
  // Himmel und Hölle aus Kreide
  g.globalAlpha = 0.8; g.lineWidth = 0.05; g.lineCap = 'round';
  g.save(); g.translate(31.5, 24.3); g.rotate(0.04); g.font = '900 0.5px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [[0, 0], [0.85, 0], [1.7, -0.43], [1.7, 0.43], [2.55, 0], [3.4, -0.43], [3.4, 0.43]].forEach(([x, y], i) => { const f = ['#ffd2c0', '#fff6c8', '#c9f0e2', '#d9d0f5'][i % 4]; g.strokeStyle = g.fillStyle = f; g.strokeRect(x, y - 0.4, 0.82, 0.8); g.save(); g.translate(x + 0.41, y); g.rotate(-Math.PI / 2); g.fillText(String(i + 1), 0, 0); g.restore(); });
  g.restore();
  // Kreidewal und Schiffchen
  g.strokeStyle = '#d8f2ef'; g.lineWidth = 0.07; g.save(); g.translate(15, 24.4); g.beginPath(); g.moveTo(1.3, 0.1); g.bezierCurveTo(1.2, -0.8, -0.3, -0.7, -0.8, -0.1); g.quadraticCurveTo(-1.1, 0.1, -1.4, -0.35); g.moveTo(-1.2, 0); g.quadraticCurveTo(-1.5, 0.15, -1.6, -0.05); g.moveTo(-0.9, 0.05); g.bezierCurveTo(-0.5, 0.6, 1, 0.7, 1.3, 0.1); g.stroke(); g.beginPath(); g.arc(0.8, -0.05, 0.05, 0, 7); g.stroke(); g.strokeStyle = '#ffe2a8'; g.beginPath(); g.arc(0.3, -1, 0.24, 3.4, 6.1); g.moveTo(0.3, -0.7); g.lineTo(0.3, -1); g.stroke(); g.restore();
  // Farbkleckse und Stiefelabdrücke
  for (let i = 0; i < 46; i++) { g.globalAlpha = 0.75; g.fillStyle = [C.rot, C.petrol, C.creme, C.gold, C.mint][i % 5]; const x = r() * 47, y = r() < 0.5 ? 2 + r() * 5 : 21 + r() * 5, s = 0.05 + r() * 0.17; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + (r() - 0.5) * s * 6, y + (r() - 0.5) * s * 6, s * (0.1 + r() * 0.3), 0, 7); g.fill(); } }
  g.globalAlpha = 0.4; g.fillStyle = C.petrol;
  for (let i = 0; i < 16; i++) { const x = 7 + i * 0.62, y = 22.6 + Math.sin(i * 0.4) * 0.5 + (i % 2 ? 0.16 : -0.16); g.beginPath(); g.ellipse(x, y, 0.15, 0.065, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x - 0.2, y, 0.06, 0.055, 0, 0, 7); g.fill(); }
  return textur(c);
}
