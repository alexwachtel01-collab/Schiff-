import * as THREE from 'three';
import { kugel, jetzt, mitSparfassung } from './knet';

/** Ein Vorrat gleicher Teilchen in einem InstancedMesh. */
class Schwarm {
  netz: THREE.InstancedMesh;
  private n = 0;
  private d: Float32Array; // x y z vx vy vz groesse leben dauer dreh warten
  private farbe = new THREE.Color();
  private static B = 11;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private max: number, private schwere: number, private wachsen: number, private boden: boolean, private aufprall?: (x: number, y: number, z: number) => void) {
    this.netz = new THREE.InstancedMesh(geo, mat, max);
    this.netz.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.netz.setColorAt(0, this.farbe);
    this.netz.frustumCulled = false;
    this.netz.count = 0;
    this.d = new Float32Array(max * Schwarm.B);
  }
  neu(x: number, y: number, z: number, vx: number, vy: number, vz: number, groesse: number, dauer: number, farbe: THREE.Color | number, warten = 0) {
    const i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
    this.d.set([x, y, z, vx, vy, vz, groesse, 0, dauer, Math.random() * 6, warten], i * Schwarm.B);
    this.netz.setColorAt(i, typeof farbe === 'number' ? this.farbe.setHex(farbe) : farbe);
    this.netz.instanceColor!.needsUpdate = true;
  }
  schritt(dt: number) {
    const B = Schwarm.B, d = this.d, a = this.netz.instanceMatrix.array, c = this.netz.instanceColor!.array;
    for (let i = 0; i < this.n; i++) {
      const o = i * B;
      if (d[o + 10] > 0) { d[o + 10] -= dt; a.fill(0, i * 16, i * 16 + 15); a[i * 16 + 15] = 1; continue; }
      d[o + 7] += dt;
      if (d[o + 7] >= d[o + 8]) {
        const l = --this.n;
        if (l !== i) { d.copyWithin(o, l * B, l * B + B); c.copyWithin(i * 3, l * 3, l * 3 + 3); this.netz.instanceColor!.needsUpdate = true; }
        i--; continue;
      }
      d[o + 4] -= this.schwere * dt;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      if (this.boden && d[o + 1] < 0.07 && d[o + 4] < 0) {
        d[o + 1] = 0.07;
        if (d[o + 4] < -2.5) this.aufprall?.(d[o], d[o + 1], d[o + 2]);
        d[o + 4] = d[o + 4] < -1 ? -d[o + 4] * 0.34 : 0;
        d[o + 3] *= 0.55; d[o + 5] *= 0.55;
      }
      const t = d[o + 7] / d[o + 8], sp = Math.abs(d[o + 3]) + Math.abs(d[o + 4]) + Math.abs(d[o + 5]);
      d[o + 9] += dt * Math.min(9, sp * 2.2);
      const s = d[o + 6] * (this.wachsen ? (0.35 + t * this.wachsen) * (1 - t * t) : t > 0.82 ? (1 - t) / 0.18 : 1);
      const w = d[o + 9], cw = Math.cos(w) * s, sw = Math.sin(w) * s, k = i * 16;
      a[k] = cw; a[k + 1] = sw; a[k + 2] = 0; a[k + 4] = -sw * 0.8; a[k + 5] = cw * 0.8; a[k + 6] = s * 0.6;
      a[k + 8] = sw * 0.6; a[k + 9] = -cw * 0.6; a[k + 10] = s * 0.8;
      a[k + 12] = d[o]; a[k + 13] = d[o + 1]; a[k + 14] = d[o + 2]; a[k + 15] = 1;
    }
    this.netz.count = this.n;
    this.netz.visible = this.n > 0;
    if (this.n) this.netz.instanceMatrix.needsUpdate = true;
  }
}

const WEISS = new THREE.Color();
const zz = (s: number) => (Math.random() - 0.5) * s;

export class Partikel {
  gruppe = new THREE.Group();
  private muscheln: Schwarm; private splitter: Schwarm; private wolke: Schwarm; private funken: Schwarm;
  private wellen: { m: THREE.Mesh; t: number }[] = [];
  /** Wird bei jedem hörbaren Aufprall gerufen. */
  onAufprall: (x: number, y: number, z: number) => void = () => {};

  constructor(pocke: THREE.BufferGeometry, niedrig: boolean) {
    const f = niedrig ? 0.5 : 1;
    const mat = jetzt(mitSparfassung(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })));
    this.muscheln = new Schwarm(pocke, mat, 320 * f, 11, 0, true, (x, y, z) => this.onAufprall(x, y, z));
    this.splitter = new Schwarm(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), 420 * f, 12, 0, true);
    const weich = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.62, depthWrite: false });
    weich.emissive.setHex(0x443c38);
    this.wolke = new Schwarm(kugel(1, 8), weich, 260 * f, -0.5, 1.8, false);
    this.funken = new Schwarm(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), 220 * f, 4, 0, true);
    this.gruppe.add(this.muscheln.netz, this.splitter.netz, this.wolke.netz, this.funken.netz);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 36), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, depthWrite: false }));
      m.visible = false; this.gruppe.add(m); this.wellen.push({ m, t: 9 });
    }
  }

  /** Eine Pocke löst sich: Ruck nach außen, dann fällt sie. */
  ab(x: number, y: number, z: number, nx: number, ny: number, nz: number, groesse: number, farbe: THREE.Color, wucht: number, splitter: number) {
    this.muscheln.neu(x + nx * 0.12, y + ny * 0.1, z + nz * 0.12, nx * (1 + wucht) + zz(0.8), 1.1 + wucht * 0.8 + Math.random(), nz * (1 + wucht) + zz(0.8), groesse * 1.05, 2.6 + Math.random() * 1.6, farbe);
    for (let i = 0; i < splitter; i++) {
      this.splitter.neu(x + nx * 0.08, y, z + nz * 0.08, nx * (1.2 + wucht) + zz(2.2), Math.random() * 2.4 + ny, nz * (1.2 + wucht) + zz(2.2), 0.012 + Math.random() * 0.026, 0.6 + Math.random() * 0.7, farbe);
    }
  }
  staub(x: number, y: number, z: number, farbe: number, n: number, groesse: number, tempo = 0.8) {
    for (let i = 0; i < n; i++) this.wolke.neu(x + zz(0.15), y + zz(0.15), z + zz(0.15), zz(tempo * 2), zz(tempo), zz(tempo * 2), groesse * (0.6 + Math.random() * 0.8), 0.45 + Math.random() * 0.5, farbe);
  }
  glitzern(x: number, y: number, z: number, farbe: number, n: number, tempo = 1.6) {
    for (let i = 0; i < n; i++) this.funken.neu(x, y, z, zz(tempo * 2), Math.random() * tempo, zz(tempo * 2), 0.014 + Math.random() * 0.02, 0.4 + Math.random() * 0.6, farbe);
  }
  /** Nasse oder eisige Tropfen, die vom Rumpf wegspritzen und fallen. */
  spritzer(x: number, y: number, z: number, nx: number, nz: number, farbe: number, n: number, tempo: number, groesse = 0.018) {
    for (let i = 0; i < n; i++) this.splitter.neu(x, y, z, nx * tempo * (0.4 + Math.random()) + zz(tempo * 1.6), Math.random() * tempo + 0.3, nz * tempo * (0.4 + Math.random()) + zz(tempo * 1.6), groesse * (0.5 + Math.random()), 0.5 + Math.random() * 0.6, WEISS.setHex(farbe));
  }
  druckwelle(p: THREE.Vector3, n: THREE.Vector3) {
    const w = this.wellen.reduce((a, b) => (a.t > b.t ? a : b));
    w.t = 0; w.m.position.copy(p).addScaledVector(n, 0.12);
    w.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    w.m.visible = true;
  }
  schritt(dt: number) {
    this.muscheln.schritt(dt); this.splitter.schritt(dt); this.wolke.schritt(dt); this.funken.schritt(dt);
    for (const w of this.wellen) {
      if (!w.m.visible) continue;
      w.t += dt;
      const t = w.t / 0.5;
      w.m.scale.setScalar(0.2 + (1 - (1 - t) ** 2) * 2.1);
      (w.m.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - t);
      if (t >= 1) w.m.visible = false;
    }
  }
}
