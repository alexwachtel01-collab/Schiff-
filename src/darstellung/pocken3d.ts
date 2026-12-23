import * as THREE from 'three';
import type { Pockenfeld } from '../logik/pocken';
import { jetzt, mitSparfassung } from './knet';
import { zufall } from '../logik/zufall';

const TEILE_U = 14, TEILE_V = 3;

/** Kleiner gerippter Krater: außen Kalkplatten, innen dunkel. */
export function pockenGeometrie(guete: 0 | 1 | 2): THREE.BufferGeometry {
  const fein = guete === 2, n = fein ? 14 : guete ? 6 : 5;
  const ringe = fein
    ? [[1, -0.08, 0.42], [0.86, 0.3, 0.72], [0.62, 0.66, 0.95], [0.46, 0.74, 1.08], [0.3, 0.5, 0.3], [0, 0.4, 0.16]]
    : guete ? [[1, -0.08, 0.45], [0.52, 0.72, 1.02], [0, 0.42, 0.16]] : [[0.98, 0.0, 1.0], [0, 0.62, 0.42]];
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  ringe.forEach(([r, y, h], k) => {
    for (let i = 0; i < n; i++) {
      const w = (i / n) * Math.PI * 2, rippe = fein && k < 4 ? (i % 2 ? 0.94 : 1.05) : 1;
      pos.push(Math.cos(w) * r * rippe, y * (fein && k === 3 ? (i % 2 ? 0.95 : 1.06) : 1), Math.sin(w) * r * rippe);
      const f = h * (i % 2 && k < 4 ? 0.92 : 1);
      col.push(f, f * (k >= ringe.length - 2 && fein ? 0.85 : 0.97), f * (k >= ringe.length - 2 && fein ? 0.8 : 0.92));
    }
    if (k) for (let i = 0; i < n; i++) {
      const a = (k - 1) * n + i, b = (k - 1) * n + ((i + 1) % n), c = k * n + i, d = k * n + ((i + 1) % n);
      idx.push(a, c, b);
      if (r > 0) idx.push(b, c, d);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const TOENE = [0xf3e6cd, 0xe9d3ae, 0xdcc6a4, 0xe8c4ae, 0xcfcab2, 0xf0dcb8, 0xc9b594, 0xd9d2c2];

interface Teil { netz: THREE.InstancedMesh; ids: number[]; mitte: THREE.Vector3; guete: number; proben: number[] }

/** Alle 12.000 Pocken als InstancedMesh, in Abschnitte geteilt, damit Unsichtbares nicht gezeichnet wird. */
export class Pocken3D {
  gruppe = new THREE.Group();
  private teile: Teil[] = [];
  private teilVon = new Int16Array(12000);
  private platz = new Int16Array(12000);
  readonly nahGeo = pockenGeometrie(2);
  readonly fernGeo = pockenGeometrie(1);
  private geos = [pockenGeometrie(0), this.fernGeo, this.nahGeo];
  readonly farbe: THREE.Color[] = [];
  private basis: Float32Array;
  private gewackelt: number[] = [];

  constructor(private f: Pockenfeld, entfernt: Uint8Array) {
    const r = zufall(7);
    const mat = mitSparfassung(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }));
    mat.envMapIntensity = 0.45;
    const eimer: number[][] = Array.from({ length: TEILE_U * TEILE_V * 2 }, () => []);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), dreh = new THREE.Quaternion(), oben = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
    this.basis = new Float32Array(f.anzahl * 16);
    for (let i = 0; i < f.anzahl; i++) {
      this.farbe.push(new THREE.Color(TOENE[Math.floor(r() * TOENE.length)]).multiplyScalar(0.82 + r() * 0.24));
      n.set(f.nx[i], f.ny[i], f.nz[i]);
      q.setFromUnitVectors(oben, n).multiply(dreh.setFromAxisAngle(oben, r() * 6.28));
      const g = 0.108 * f.groesse[i];
      m.compose(new THREE.Vector3(f.x[i], f.y[i], f.z[i]), q, new THREE.Vector3(g, g * (0.95 + r() * 0.6), g));
      m.toArray(this.basis, i * 16);
      const t = Math.min(TEILE_U - 1, Math.floor(f.u[i] * TEILE_U)) * TEILE_V * 2 + Math.min(TEILE_V - 1, Math.floor((i / f.anzahl) * TEILE_V)) * 2 + (f.seite[i] > 0 ? 1 : 0);
      this.teilVon[i] = t;
      if (!entfernt[i]) eimer[t].push(i);
    }
    for (const ids of eimer) {
      const netz = new THREE.InstancedMesh(this.fernGeo, jetzt(mat), Math.max(1, ids.length));
      netz.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const kiste = new THREE.Box3(), p = new THREE.Vector3();
      ids.forEach((id, k) => {
        netz.instanceMatrix.array.set(this.basis.subarray(id * 16, id * 16 + 16), k * 16);
        netz.setColorAt(k, this.farbe[id]);
        this.platz[id] = k;
        kiste.expandByPoint(p.set(f.x[id], f.y[id], f.z[id]));
      });
      if (!ids.length) netz.setColorAt(0, new THREE.Color());
      netz.count = ids.length;
      netz.boundingSphere = kiste.isEmpty() ? new THREE.Sphere(new THREE.Vector3(), 0.1) : kiste.getBoundingSphere(new THREE.Sphere());
      netz.boundingSphere.radius += 0.3;
      netz.receiveShadow = true;
      netz.visible = ids.length > 0;
      this.gruppe.add(netz);
      this.teile.push({ netz, ids, mitte: netz.boundingSphere.center, guete: 1, proben: ids.filter((_, k) => k % 7 === 0) });
    }
  }

  entfernen(id: number) {
    const t = this.teile[this.teilVon[id]], k = this.platz[id], letzte = t.ids.length - 1;
    if (t.ids[k] !== id) return;
    const a = t.netz.instanceMatrix.array, c = t.netz.instanceColor!.array;
    if (k !== letzte) {
      a.copyWithin(k * 16, letzte * 16, letzte * 16 + 16);
      c.copyWithin(k * 3, letzte * 3, letzte * 3 + 3);
      t.ids[k] = t.ids[letzte];
      this.platz[t.ids[k]] = k;
    }
    t.ids.pop();
    t.netz.count = t.ids.length;
    t.netz.visible = t.ids.length > 0;
    t.netz.instanceMatrix.needsUpdate = true;
    t.netz.instanceColor!.needsUpdate = true;
  }

  /** Lässt die angekratzten Pocken wackeln und zurückspringen. */
  wackeln(ids: number[], staerke: number, zeit: number) {
    for (const id of this.gewackelt) if (!ids.includes(id)) this.setzen(id, 0, 0);
    for (const id of ids) this.setzen(id, staerke, zeit);
    this.gewackelt = ids.slice();
  }
  private setzen(id: number, s: number, zeit: number) {
    const t = this.teile[this.teilVon[id]], k = this.platz[id];
    if (t.ids[k] !== id) return;
    const a = t.netz.instanceMatrix.array, b = this.basis, o = id * 16;
    for (let i = 0; i < 16; i++) a[k * 16 + i] = b[o + i];
    if (s) {
      const f = this.f, w = Math.sin(zeit * 47 + id) * s, h = Math.cos(zeit * 39 + id * 2) * s;
      // Quer zur Rumpfnormale rütteln und leicht abheben
      a[k * 16 + 12] += f.nz[id] * w * 0.03 + f.nx[id] * s * 0.03;
      a[k * 16 + 13] += h * 0.03;
      a[k * 16 + 14] += -f.nx[id] * w * 0.03 + f.nz[id] * s * 0.03;
      for (let i = 0; i < 3; i++) a[k * 16 + 4 + i] += (a[k * 16 + i] * w + a[k * 16 + 8 + i] * h) * 0.45;
    }
    t.netz.instanceMatrix.needsUpdate = true;
  }

  /** Nahe Abschnitte fein, ferne grob, abgewandte gar nicht. */
  schritt(auge: THREE.Vector3, naheGrenze: number) {
    const f = this.f, v = this.gruppe.parent!.position;
    for (const t of this.teile) {
      if (!t.ids.length) continue;
      const d = t.mitte.distanceTo(auge) - t.netz.boundingSphere!.radius;
      const g = d < naheGrenze - 2.5 && naheGrenze ? 2 : d < (naheGrenze ? 24 : 5) ? 1 : 0;
      if (g !== t.guete) { t.guete = g; t.netz.geometry = this.geos[g]; }
      t.netz.visible = t.proben.some((i) => (auge.x - v.x - f.x[i]) * f.nx[i] + (auge.y - v.y - f.y[i]) * f.ny[i] + (auge.z - v.z - f.z[i]) * f.nz[i] > -0.35);
    }
  }
}
