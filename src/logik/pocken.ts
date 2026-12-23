import { FUNDE, HOEHEN, POCKEN_GESAMT } from './balance';
import { rumpfNormale, rumpfPunkt } from './rumpf';
import { zufall } from './zufall';

/** Feste Lage aller Pocken. Die Nummer ist zugleich der Rang von unten nach oben. */
export interface Pockenfeld {
  anzahl: number;
  x: Float32Array; y: Float32Array; z: Float32Array;
  nx: Float32Array; ny: Float32Array; nz: Float32Array;
  u: Float32Array; v: Float32Array; seite: Int8Array;
  groesse: Float32Array;
  /** Pocken-Nummer, unter der Fund i steckt. */
  funde: number[];
  /** Höhe in Metern, bis zu der jede Höhenstufe reicht. */
  stufenHoehe: number[];
}

const V_MIN = 0.17, V_MAX = 0.985;

let zwischenspeicher: Pockenfeld | null = null;

export function pockenfeld(): Pockenfeld {
  if (zwischenspeicher) return zwischenspeicher;
  const r = zufall(1957);
  // Flächengewicht je Rasterzelle, unten am Bauch etwas dünner besetzt.
  const NU = 200, NV = 80;
  const spalte = new Float64Array(NU + 1);
  const zelle: Float64Array[] = [];
  for (let i = 0; i < NU; i++) {
    const c = new Float64Array(NV + 1);
    for (let j = 0; j < NV; j++) {
      const u0 = 0.004 + (i / NU) * 0.992, u1 = 0.004 + ((i + 1) / NU) * 0.992;
      const v0 = V_MIN + (j / NV) * (V_MAX - V_MIN), v1 = V_MIN + ((j + 1) / NV) * (V_MAX - V_MIN);
      const a = rumpfPunkt(u0, v0, 1), b = rumpfPunkt(u1, v0, 1), d = rumpfPunkt(u0, v1, 1);
      const fl = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * Math.hypot(d.x - a.x, d.y - a.y, d.z - a.z);
      const gewicht = 0.42 + 0.58 * Math.min(1, Math.max(0, (a.y - 1.8) / 1.6));
      c[j + 1] = c[j] + fl * gewicht;
    }
    zelle.push(c);
    spalte[i + 1] = spalte[i] + c[NV];
  }
  const suche = (c: Float64Array, t: number) => {
    const ziel = t * c[c.length - 1];
    let lo = 0, hi = c.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= ziel) lo = m; else hi = m; }
    return (lo + (ziel - c[lo]) / Math.max(1e-12, c[hi] - c[lo])) / (c.length - 1);
  };
  const n = POCKEN_GESAMT;
  const liste: { u: number; v: number; s: number; y: number; g: number }[] = [];
  const A1 = 0.7548776662466927, A2 = 0.5698402909980532;
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, k = i >> 1;
    const a = (0.5 + A1 * (k + (s > 0 ? 0 : 7919)) + (r() - 0.5) * 0.006) % 1;
    const b = (0.5 + A2 * (k + (s > 0 ? 0 : 7919)) + (r() - 0.5) * 0.012) % 1;
    const tu = suche(spalte, Math.abs(a));
    const u = 0.004 + tu * 0.992;
    const c = zelle[Math.min(NU - 1, Math.floor(tu * NU))];
    const v = V_MIN + suche(c, Math.abs(b)) * (V_MAX - V_MIN);
    liste.push({ u, v, s, y: rumpfPunkt(u, v, s).y, g: 0.72 + Math.pow(r(), 1.7) * 0.62 });
  }
  liste.sort((p, q) => p.y - q.y);
  const f: Pockenfeld = {
    anzahl: n,
    x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n),
    nx: new Float32Array(n), ny: new Float32Array(n), nz: new Float32Array(n),
    u: new Float32Array(n), v: new Float32Array(n), seite: new Int8Array(n), groesse: new Float32Array(n),
    funde: [], stufenHoehe: [],
  };
  liste.forEach((p, i) => {
    const o = rumpfPunkt(p.u, p.v, p.s), m = rumpfNormale(p.u, p.v, p.s);
    f.x[i] = o.x; f.y[i] = o.y; f.z[i] = o.z;
    f.nx[i] = m.x; f.ny[i] = m.y; f.nz[i] = m.z;
    f.u[i] = p.u; f.v[i] = p.v; f.seite[i] = p.s; f.groesse[i] = p.g;
  });
  for (const fund of FUNDE) {
    let best = -1, bd = Infinity;
    const mitte = fund.hoehe * n;
    for (let i = Math.max(0, Math.floor(mitte - 220)); i < Math.min(n, mitte + 220); i++) {
      if (f.seite[i] !== fund.seite || f.funde.includes(i)) continue;
      const d = Math.abs(f.u[i] - fund.laenge) + Math.abs(i - mitte) / 4000;
      if (d < bd) { bd = d; best = i; }
    }
    f.funde.push(best);
    f.groesse[best] = 1.45;
  }
  f.stufenHoehe = HOEHEN.map((h) => f.y[Math.min(n - 1, Math.round(h.anteil * n) - 1)]);
  return (zwischenspeicher = f);
}
