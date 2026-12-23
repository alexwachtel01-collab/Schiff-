/** Bertas Rumpfform als reine Mathematik. Grundlage für Pocken, Kollision und 3D-Modell. */

export interface Punkt { x: number; y: number; z: number }

export const RUMPF = {
  laenge: 30, halbeBreite: 4.3, kiel: 1.0, deck: 8.7,
  /** Farbgrenze rot/weiß und zugleich Schwimmlage. */
  wasserlinie: 4.7,
};

const { laenge: L, halbeBreite: B, kiel: K, deck: D } = RUMPF;

/** Querschnitt mittschiffs, normiert: Bogenlänge v → (Breite 0..1, Höhe 0..1). */
const PROFIL: { b: number; h: number }[] = (() => {
  const roh: { b: number; h: number }[] = [];
  const n = 400;
  const bilge = 0.42; // Anteil der Höhe, bis zu dem der Bauch rund ist
  for (let i = 0; i <= n; i++) {
    const w = (i / n) * Math.PI * 0.5;
    roh.push({ b: Math.pow(Math.sin(w), 0.8) * 0.94, h: (1 - Math.pow(Math.cos(w), 0.8)) * bilge });
  }
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    roh.push({ b: 0.94 + 0.06 * Math.sin(t * Math.PI * 0.5), h: bilge + (1 - bilge) * t });
  }
  const s = [0];
  for (let i = 1; i < roh.length; i++) {
    s.push(s[i - 1] + Math.hypot((roh[i].b - roh[i - 1].b) * B, (roh[i].h - roh[i - 1].h) * (D - K)));
  }
  const aus: { b: number; h: number }[] = [];
  let j = 0;
  for (let i = 0; i <= 256; i++) {
    const ziel = (i / 256) * s[s.length - 1];
    while (j < s.length - 2 && s[j + 1] < ziel) j++;
    const t = Math.min(1, (ziel - s[j]) / Math.max(1e-9, s[j + 1] - s[j]));
    aus.push({ b: roh[j].b + (roh[j + 1].b - roh[j].b) * t, h: roh[j].h + (roh[j + 1].h - roh[j].h) * t });
  }
  return aus;
})();

function profil(v: number): { b: number; h: number } {
  const f = Math.min(255.9999, Math.max(0, v * 256));
  const i = Math.floor(f), t = f - i;
  return { b: PROFIL[i].b + (PROFIL[i + 1].b - PROFIL[i].b) * t, h: PROFIL[i].h + (PROFIL[i + 1].h - PROFIL[i].h) * t };
}

/** Deckshöhe: vorn und hinten leicht hochgezogen. */
export function deckHoehe(u: number): number {
  const s = 2 * u - 1;
  return D + (s > 0 ? 1.5 * s * s * s : 0.35 * s * s);
}

function voelligkeit(u: number, h: number): number {
  const s = 2 * u - 1;
  const p = s > 0 ? 1.9 + 1.5 * h : 3.2 + 2.6 * h;
  return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), p)), s > 0 ? 0.8 : 0.6);
}

/** Punkt auf der Außenhaut. u: Heck 0 → Bug 1, v: Kiel 0 → Reling 1. */
export function rumpfPunkt(u: number, v: number, seite: number): Punkt {
  const p = profil(v);
  const s = 2 * u - 1;
  const top = deckHoehe(u);
  const auf = s > 0 ? 0.9 * s * s * s * s : 0.5 * s * s * s * s; // Kiel steigt an den Enden
  const y = K + auf + (top - K - auf) * p.h;
  // Bug fällt nach vorn aus, Heck leicht
  const streck = s > 0 ? 0.9 + 0.1 * p.h : 0.95 + 0.05 * p.h;
  return { x: s * (L / 2) * streck, y, z: seite * B * p.b * voelligkeit(u, p.h) };
}

export function rumpfNormale(u: number, v: number, seite: number): Punkt {
  const e = 0.004;
  // An Heck und Bug krümmt sich die Haut auf wenigen Promille von u: Fenster dort mitschrumpfen.
  const uu = Math.min(1 - 1e-5, Math.max(1e-5, u)), eu = Math.min(e, uu * 0.5, (1 - uu) * 0.5);
  const u0 = uu - eu, u1 = uu + eu;
  const v0 = Math.max(0.0005, v - e), v1 = Math.min(1, v + e);
  const a = rumpfPunkt(u0, v, seite), b = rumpfPunkt(u1, v, seite);
  const c = rumpfPunkt(u, v0, seite), d = rumpfPunkt(u, v1, seite);
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
  const vx = d.x - c.x, vy = d.y - c.y, vz = d.z - c.z;
  let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
  const l = Math.hypot(x, y, z) || 1;
  const f = (z * seite < 0 ? -1 : 1) / l;
  x *= f; y *= f; z *= f;
  return { x, y, z };
}

/** Umriss des Rumpfs auf Höhe y (geschlossen, Steuerbord hin und Backbord zurück). */
export function umriss(y: number, n = 48): { x: number; z: number }[] {
  const seite: { x: number; z: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const u = 0.5 - 0.5 * Math.cos((i / n) * Math.PI);
    let lo = 0, hi = 1;
    for (let k = 0; k < 14; k++) {
      const m = (lo + hi) / 2;
      if (rumpfPunkt(u, m, 1).y < y) lo = m; else hi = m;
    }
    const p = rumpfPunkt(u, lo, 1);
    seite.push({ x: p.x, z: lo <= 1e-4 ? 0.05 : p.z });
  }
  return [...seite, ...seite.slice().reverse().map((p) => ({ x: p.x, z: -p.z }))];
}

/** Schiebt einen Punkt aus dem Umriss heraus, bis der Abstand stimmt. Liefert auch die Richtung nach außen. */
export function herausschieben(poly: { x: number; z: number }[], x: number, z: number, abstand: number) {
  let best = Infinity, bx = 0, bz = 0, innen = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) innen = !innen;
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0;
    const px = a.x + dx * t, pz = a.z + dz * t, d = (x - px) ** 2 + (z - pz) ** 2;
    if (d < best) { best = d; bx = px; bz = pz; }
  }
  const d = Math.sqrt(best);
  let nx = x - bx, nz = z - bz;
  const l = Math.hypot(nx, nz) || 1;
  nx /= l; nz /= l;
  if (innen) { nx = -nx; nz = -nz; }
  const echt = innen ? -d : d;
  if (echt < abstand) return { x: bx + nx * abstand, z: bz + nz * abstand, nx, nz, abstand };
  return { x, z, nx, nz, abstand: echt };
}
