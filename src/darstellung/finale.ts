import * as THREE from 'three';
import { DOCK, type Dock } from './dock';
import type { Berta } from './berta';
import type { Welt } from './welt';
import type { Ton } from '../ton/ton';
import type { Helfer3D } from './helfer3d';
import type { Maschinen } from './maschinen';
import type { Partikel } from './partikel';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const glatt = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b);

/** Die Ausfahrt: Flut, Aufschwimmen, Horn, Kurs Sonnenuntergang. */
export class Finale {
  laeuft = false;
  t = 0;
  readonly dauer = 40;
  private vonP = V(0, 0, 0); private vonQ = new THREE.Quaternion();
  private gehupt = 0; private geflutet = false;
  onEnde: () => void = () => {};

  constructor(private w: Welt, private berta: Berta, private dock: Dock, private ton: Ton, private helfer: Helfer3D, private maschinen: Maschinen, private partikel: Partikel) {}

  start() {
    this.laeuft = true; this.t = 0; this.gehupt = 0; this.geflutet = false;
    this.vonP.copy(this.w.kamera.position); this.vonQ.copy(this.w.kamera.quaternion);
    this.berta.allesFrei();
    this.berta.gruppe.position.set(0, 0, 0); this.berta.gruppe.rotation.set(0, 0, 0);
    this.dock.becken.visible = true;
    this.helfer.abschied = true;
    this.ton.finale();
  }

  schritt(dt: number) {
    if (!this.laeuft) return;
    const vorher = this.t;
    this.t += dt;
    const t = this.t, g = this.berta.gruppe, k = this.w.kamera;
    this.w.abendrot = glatt(t, 0, 9);
    if (!this.geflutet && t > 1.5) { this.geflutet = true; this.ton.flut(); }
    // Wasser
    const wasser = -0.1 + (DOCK.meer + 0.1) * glatt(t, 1.5, 11.5);
    this.dock.becken.position.y = wasser;
    if (t < 11 && t > 1.5) for (let i = 0; i < 3; i++) this.partikel.staub(21.5 + Math.random(), wasser + 0.2, -9 + Math.random() * 18, 0xe8f6f4, 1, 0.5, 1.6);
    const auf = glatt(t, 8.6, 12);
    // Maschinen ziehen rechtzeitig auf den Kai um
    const um = glatt(t, 0.5, 5);
    this.maschinen.gruppe.position.set(0, 5.6 * um + Math.sin(um * Math.PI) * 2.5, 9.6 * um);
    // Fahrt
    const f = Math.max(0, t - 15.5), x = f < 9 ? 0.27 * f * f : 0.27 * 81 + 4.86 * (f - 9);
    g.position.set(x, 0.42 * auf + Math.sin(t * 1.1) * 0.13 * auf, Math.sin(Math.max(0, f - 9) * 0.1) * -2.2);
    g.rotation.set(Math.sin(t * 0.9) * 0.022 * auf, 0, Math.sin(t * 0.7) * 0.01 * auf + glatt(f, 0, 4) * 0.012);
    this.berta.schraubeAn = glatt(t, 14, 17); this.berta.dampf = 0.4 + glatt(t, 12, 16) * 0.8;
    this.dock.tor.position.y = -6.6 * glatt(t, 11.5, 14.5);
    const huepen = [12.4, 16.2, 27];
    if (this.gehupt < 3 && t >= huepen[this.gehupt]) { this.gehupt++; this.ton.horn(); for (let i = 0; i < 9; i++) this.partikel.staub(g.position.x + 4.4, 14.6, 0.9, 0xfffaf0, 1, 0.45, 1.3); }
    if (f > 0 && Math.random() < dt * 40) { this.partikel.staub(g.position.x - 14.5, DOCK.meer + 0.15, (Math.random() - 0.5) * 4, 0xf2faf6, 1, 0.5, 1.2); this.partikel.staub(g.position.x + 12, DOCK.meer + 0.15, (Math.random() < 0.5 ? 1 : -1) * 2.6, 0xf2faf6, 1, 0.35, 1); }
    if (t > 12 && t < 24 && Math.random() < dt * 14) this.partikel.glitzern(-14 + Math.random() * 30, 13 + Math.random() * 4, (Math.random() - 0.5) * 24, [0xf6be2c, 0xd8432f, 0x58a8a0, 0xfff0d0][Math.floor(Math.random() * 4)], 3, 2.4);

    // Kamerafahrten
    const setz = (p: THREE.Vector3, ziel: THREE.Vector3) => { k.position.copy(p); k.lookAt(ziel); };
    if (t < 11.8) {
      const s = t / 11.8;
      setz(V(-21 + s * 3, 8.4 + s * 1.4, 13.4 - s * 1.2), V(2, 5.2, -0.5));
      const m = glatt(t, 0, 3.2);
      if (m < 1) { k.position.lerpVectors(this.vonP, k.position.clone(), m); const q = k.quaternion.clone(); k.quaternion.copy(this.vonQ).slerp(q, m); }
    } else if (t < 17.5) {
      const s = (t - 11.8) / 5.7;
      setz(V(20.5 - s * 1.5, 7.1 + s * 0.8, 14.8), V(4 + s * 2, 7.6, -1));
    } else {
      const s = Math.min(1, (t - 17.5) / 20), e = s * s * (3 - 2 * s);
      setz(V(-19 + e * 21, 9.2 + e * 3.4, 10.5 - e * 5), V(Math.max(6, x * 0.72), 7 + e * 1.4, -1 - e * 2));
    }
    if (vorher < this.dauer && t >= this.dauer) this.onEnde();
  }
}
