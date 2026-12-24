import * as THREE from 'three';
import { SPIEL } from '../logik/balance';
import { herausschieben, umriss } from '../logik/rumpf';
import type { Spiel } from '../logik/spiel';
import { DOCK } from './dock';

const umrisse = new Map<number, { x: number; z: number }[]>();
const umrissBei = (y: number) => { const k = Math.round(Math.min(8.6, Math.max(1.2, y)) * 4); let u = umrisse.get(k); if (!u) umrisse.set(k, (u = umriss(k / 4))); return u; };

/** Ich-Figur: Laufen, Umsehen, Höhe, Zielwahl. */
export class Spieler {
  x = -21.6; z = 12.2; h = 0;
  gier = -Math.PI / 2 + 0.42; nick = 0.17;
  nx = 0; nz = 1; lauf = 0;
  readonly auge = new THREE.Vector3();
  readonly blick = new THREE.Vector3();
  ziel = -1; zuHoch = false;
  private vx = 0; private vz = 0; private vh = 0;

  /** Runde Hindernisse im Dock, z. B. Maschinen. */
  hindernisse: { x: number; z: number; r: number }[] = [];

  constructor(private spiel: Spiel) {}

  /** Höchste Plattform, bei der die oberste erreichbare Reihe bequem vor den Augen liegt. */
  get maxHoehe() { return this.spiel.z.hoehe === 0 ? 0 : Math.max(0, this.spiel.feld.stufenHoehe[this.spiel.z.hoehe] - SPIEL.augenhoehe + 0.35); }

  schritt(dt: number, e: { laufX: number; laufZ: number; hoch: number; kratzen: boolean }, dx: number, dy: number, touch: boolean, kegel: number) {
    this.gier -= dx; this.nick = Math.max(-1.35, Math.min(1.35, this.nick - dy));
    const s = Math.sin(this.gier), c = Math.cos(this.gier), v = SPIEL.laufTempo * (this.h > 0.3 ? 0.72 : 1);
    const zx = (e.laufX * c + e.laufZ * s) * v, zz = (-e.laufX * s + e.laufZ * c) * v, f = 1 - Math.exp(-dt * 11);
    this.vx += (zx - this.vx) * f; this.vz += (zz - this.vz) * f;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.lauf = Math.hypot(this.vx, this.vz) / SPIEL.laufTempo;
    for (const o of this.hindernisse) {
      const ox = this.x - o.x, oz = this.z - o.z, d = Math.hypot(ox, oz), r = o.r + 0.35;
      if (d < r && d > 0.001) { this.x = o.x + (ox / d) * r; this.z = o.z + (oz / d) * r; }
    }
    const L = DOCK.lauf;
    this.x = Math.max(L.x0, Math.min(L.x1, this.x)); this.z = Math.max(-L.z, Math.min(L.z, this.z));
    this.vh += (e.hoch * SPIEL.hoehenTempo - this.vh) * (1 - Math.exp(-dt * 8));
    const max = this.maxHoehe;
    this.h = Math.max(0, Math.min(max, this.h + this.vh * dt));
    if ((this.h === 0 && this.vh < 0) || (this.h === max && this.vh > 0)) this.vh = 0;
    const p = herausschieben(umrissBei(this.h + 1.9), this.x, this.z, 0.85);
    this.x = p.x; this.z = p.z; this.nx = p.nx; this.nz = p.nz;
    this.auge.set(this.x, this.h + SPIEL.augenhoehe + (this.h > 0.05 ? 0 : Math.abs(Math.sin(performance.now() * 0.0052)) * 0.035 * this.lauf), this.z);
    this.richtung();
    this.zielSuchen(kegel);
    if (touch && (e.kratzen || this.ziel >= 0)) this.zielhilfe(dt, e.kratzen, Math.hypot(dx, dy));
  }

  private richtung() {
    const cn = Math.cos(this.nick);
    this.blick.set(-Math.sin(this.gier) * cn, Math.sin(this.nick), -Math.cos(this.gier) * cn);
  }

  /** Nächste Pocke zur Blickachse. Merkt sich auch, ob dort nur zu hohe hängen. */
  private zielSuchen(kegel: number) {
    const f = this.spiel.feld, weg = this.spiel.z.entfernt, a = this.auge, b = this.blick, bis = this.spiel.erreichbarBis, R = SPIEL.reichweite, k2 = kegel * kegel;
    const vorher = this.ziel;
    let best = -1, bw = k2, hoch = false;
    for (let i = 0; i < f.anzahl; i++) {
      if (weg[i]) continue;
      const dy = f.y[i] - a.y;
      if (dy > R) break;
      if (dy < -R) continue;
      const dx = f.x[i] - a.x, dz = f.z[i] - a.z, t = dx * b.x + dy * b.y + dz * b.z;
      if (t < 0.15 || t > R) continue;
      if (dx * f.nx[i] + dy * f.ny[i] + dz * f.nz[i] > 0) continue;
      const q = dx * dx + dy * dy + dz * dz - t * t + t * 0.004;
      // Einmal gefasst bleibt gefasst, solange nichts deutlich näher liegt
      if ((i === vorher ? q * 0.45 : q) >= bw) continue;
      if (i >= bis) { if (q < 0.08) hoch = true; continue; }
      bw = i === vorher ? q * 0.45 : q; best = i;
    }
    this.ziel = best; this.zuHoch = best < 0 && hoch;
  }

  /** Touch: Blick gleitet sanft zur nächsten Pocke, ohne gegen den Finger zu arbeiten. */
  private zielhilfe(dt: number, kratzt: boolean, finger: number) {
    let id = this.ziel;
    if (kratzt && id < 0) { this.zielSuchen(2.1); id = this.ziel; if (id >= 0) this.ziel = -1; }
    if (id < 0) return;
    const f = this.spiel.feld, dx = f.x[id] - this.auge.x, dy = f.y[id] - this.auge.y, dz = f.z[id] - this.auge.z;
    let dg = Math.atan2(-dx, -dz) - this.gier; dg = Math.atan2(Math.sin(dg), Math.cos(dg));
    const dn = Math.atan2(dy, Math.hypot(dx, dz)) - this.nick;
    const kraft = (kratzt ? 3.6 : 0.7) * (finger > 0.004 ? 0.2 : 1), s = 1 - Math.exp(-dt * kraft);
    this.gier += dg * s; this.nick += dn * s;
  }
}
