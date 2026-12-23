import * as THREE from 'three';
import type { Pockenfeld } from '../logik/pocken';
import { zufall } from '../logik/zufall';
import { Bauer, jetzt, knet, kugel, wurst } from './knet';

interface Sorte { netz: THREE.InstancedMesh; ids: number[] }
interface Fall { netz: THREE.InstancedMesh; k: number; m: THREE.Matrix4; t: number; vx: number; vz: number }

/** Beiwerk am Rumpf: Tang, Miesmuscheln, Seesterne. Zählt nicht mit und fällt, sobald seine Pocke geht. */
export class Bewuchs {
  gruppe = new THREE.Group();
  private sorten: Sorte[] = [];
  private anId = new Map<number, [number, number][]>();
  private fallend: Fall[] = [];

  constructor(f: Pockenfeld, entfernt: Uint8Array, zeit: { value: number }) {
    const r = zufall(4242);
    const waehlen = (n: number, bis: number, von = 0) => {
      const w = new Set<number>();
      while (w.size < n) { const i = Math.floor((von + r() * (bis - von)) * f.anzahl); if (!f.funde.includes(i)) w.add(i); }
      return [...w];
    };
    const tang = knet({ side: THREE.DoubleSide, roughness: 0.55 });
    for (const m of [tang, tang.userData.spar as THREE.Material]) {
      const vor = m.onBeforeCompile, key = m === tang ? 'tang-voll' : 'tang-spar';
      m.onBeforeCompile = (s, re) => {
        vor.call(m, s, re);
        s.uniforms.zeit = zeit;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float zeit;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            { float tief = max(0., -position.y); float ph = instanceMatrix[3].x*1.3 + instanceMatrix[3].y;
              transformed.x += sin(zeit*1.3 + ph + tief*4.)*tief*.13; transformed.z += sin(zeit*.9 + ph)*tief*.06; }`);
      };
      m.customProgramCacheKey = () => key;
    }
    const stoff = knet({ roughness: 0.38 });
    this.sorte(f, entfernt, waehlen(170, 1, 0.12), this.tang(), tang, [0x5f9a4a, 0x3f8a68, 0x8aa63c, 0xb4506a, 0x4b7a3a], r, true);
    this.sorte(f, entfernt, waehlen(170, 0.8), this.muscheln(), stoff, [0x4d5f9a, 0x5d4f8e, 0x3f6f96, 0x6c5a9c], r, false);
    this.sorte(f, entfernt, waehlen(46, 0.95), this.seestern(), stoff, [0xf0703f, 0xf2a03a, 0xd9486a, 0xee8a6a], r, false);
  }

  private sorte(f: Pockenfeld, entfernt: Uint8Array, ids: number[], geo: THREE.BufferGeometry, mat: THREE.Material, farben: number[], r: () => number, haengt: boolean) {
    const netz = new THREE.InstancedMesh(geo, jetzt(mat), ids.length), nr = this.sorten.length;
    const o = new THREE.Object3D(), n = new THREE.Vector3(), blick = new THREE.Vector3(), c = new THREE.Color();
    ids.forEach((id, k) => {
      n.set(f.nx[id], f.ny[id], f.nz[id]);
      o.position.set(f.x[id], f.y[id], f.z[id]).addScaledVector(n, haengt ? 0.1 : 0.07);
      // z zeigt von der Bordwand weg; Tang hängt immer lotrecht
      if (haengt) blick.set(n.x, 0, n.z).normalize(); else blick.copy(n);
      o.lookAt(blick.add(o.position));
      if (!haengt) o.rotateZ(r() * 6.28);
      o.scale.setScalar(entfernt[id] ? 0 : haengt ? 0.45 + r() * r() * 1.0 : 0.75 + r() * 0.6);
      o.updateMatrix();
      netz.setMatrixAt(k, o.matrix);
      netz.setColorAt(k, c.setHex(farben[Math.floor(r() * farben.length)]).multiplyScalar(0.9 + r() * 0.25));
      if (!entfernt[id]) { const l = this.anId.get(id) ?? []; l.push([nr, k]); this.anId.set(id, l); }
    });
    netz.receiveShadow = true;
    netz.frustumCulled = false;
    this.sorten.push({ netz, ids });
    this.gruppe.add(netz);
  }

  /** Büschel aus fünf gewellten Bändern, hängt nach -y. */
  private tang() {
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    for (let b = 0; b < 5; b++) {
      const w = (b - 2) * 0.26, lang = 0.62 + ((b * 7) % 5) * 0.09, breit = 0.05 + (b % 2) * 0.018, N = 6, a = pos.length / 3;
      for (let i = 0; i <= N; i++) {
        const t = i / N, x = Math.sin(w) * lang * t + Math.sin(t * 7 + b * 2) * 0.03, y = -Math.cos(w) * lang * t, z = 0.05 + Math.sin(t * 2.6) * 0.09 + b * 0.008;
        const br = breit * Math.sin(Math.min(1, t * 1.15 + 0.12) * 2.9 + 0.1) + 0.006, h = 0.5 + t * 0.65;
        pos.push(x - br, y, z + 0.015, x, y, z + 0.04, x + br, y, z);
        for (const q of [0.9, 0.7, 1]) col.push(h * q, h * q, h * q);
        if (i) { const k = a + i * 3; for (const d of [0, 1]) idx.push(k - 3 + d, k + d, k - 2 + d, k - 2 + d, k + d, k + 1 + d); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  private muscheln() {
    const b = new Bauer(0);
    ([[0, 0, 0.2, 1], [0.13, 0.05, 1.3, 0.8], [-0.12, 0.07, -0.9, 0.85], [0.03, -0.13, 2.4, 0.7]] as const).forEach(([x, y, w, s], i) => {
      b.dazu(kugel(0.11 * s, 10), i % 2 ? 0xdedede : 0xffffff, { p: [x, y, 0.05], r: [0.5, 0, w], s: [0.62, 1.35, 0.6] });
      b.dazu(wurst(0.012, 0.16 * s, 5), 0xffffff, { p: [x, y, 0.1], r: [0.5, 0, w] });
    });
    return b.geometrie();
  }
  private seestern() {
    const b = new Bauer(0);
    b.dazu(kugel(0.085, 10), 0xffffff, { p: [0, 0, 0.07], s: [1, 1, 0.55] });
    for (let i = 0; i < 5; i++) {
      const w = (i / 5) * Math.PI * 2;
      b.dazu(wurst(0.05, 0.15, 7), 0xf2f2f2, { p: [-Math.sin(w) * 0.12, Math.cos(w) * 0.12, 0.05], r: [0, 0, w], s: [1, 1, 0.65] });
      for (let k = 1; k < 4; k++) b.dazu(kugel(0.014, 5), 0xffffff, { p: [-Math.sin(w) * 0.055 * k, Math.cos(w) * 0.055 * k, 0.095 - k * 0.004] });
    }
    return b.geometrie();
  }

  entfernen(id: number) {
    const l = this.anId.get(id);
    if (!l) return;
    this.anId.delete(id);
    for (const [s, k] of l) {
      const m = new THREE.Matrix4(), netz = this.sorten[s].netz;
      netz.getMatrixAt(k, m);
      this.fallend.push({ netz, k, m, t: 0, vx: (Math.random() - 0.5) * 0.8, vz: Math.sign(m.elements[14]) * (0.7 + Math.random() * 0.6) });
    }
  }

  schritt(dt: number) {
    for (const f of this.fallend) {
      f.t += dt;
      const e = f.m.elements, vy = 1.2 - 9 * f.t;
      e[12] += f.vx * dt; e[13] = Math.max(0.05, e[13] + vy * dt); e[14] += f.vz * dt;
      if (e[13] <= 0.051) for (let i = 0; i < 12; i++) e[i] *= Math.max(0, 1 - dt * 3);
      if (f.t > 3.5) for (let i = 0; i < 12; i++) e[i] = 0;
      f.netz.setMatrixAt(f.k, f.m);
      f.netz.instanceMatrix.needsUpdate = true;
    }
    if (this.fallend.length) this.fallend = this.fallend.filter((f) => f.t <= 3.5);
  }
}
