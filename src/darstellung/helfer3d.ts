import * as THREE from 'three';
import { deckHoehe, rumpfPunkt } from '../logik/rumpf';
import type { Pockenfeld } from '../logik/pocken';
import { HELFER, type HelferArt } from '../logik/balance';
import type { Arbeiter, Spiel } from '../logik/spiel';
import { Bauer, F, kasten, kugel, lampenMaterial, ring, rohr, wurst, zyl } from './knet';
import type { Partikel } from './partikel';

interface Figur {
  art: HelferArt; gruppe: THREE.Group; ort: THREE.Vector3; blick: THREE.Quaternion;
  bewegt: Record<string, THREE.Object3D>; phase: number; neu: number; winken: number;
}
const netz = (f: (b: Bauer) => void, u = 0.004) => { const b = new Bauer(u); f(b); return b.netz(); };
const licht = (r: number, farbe: number) => new Bauer(0).dazu(kugel(r, 10), farbe).netz(lampenMaterial, false);

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const t1 = V(0, 0, 0), t2 = V(0, 0, 0), t3 = V(0, 0, 0), OBEN = V(0, 1, 0), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion();

/** Sichtbare Helfer. Sie folgen den Zielen aus der Spiellogik, jede Art auf ihre Weise. */
export class Helfer3D {
  gruppe = new THREE.Group();
  private figuren = new Map<string, Figur>();
  private uhr = 0;
  /** Im Finale: alle an den Kai, winken. */
  abschied = false;

  constructor(private spiel: Spiel, private partikel: Partikel) {}
  get anzahl() { return this.figuren.size; }

  private bauen(a: Arbeiter): Figur {
    const g = new THREE.Group(), bew: Record<string, THREE.Object3D> = {};
    const f: Figur = { art: a.art, gruppe: g, ort: V(a.x, a.y, a.z), blick: new THREE.Quaternion(), bewegt: bew, phase: a.nummer * 1.7, neu: 0, winken: 0 };
    // Rumpfläufer sind so gebaut, dass +Y vom Rumpf wegzeigt und +Z ihre Laufrichtung ist.
    switch (a.art) {
      case 'krabbe': {
        const ton = [F.orange, F.rot, 0xf08a4a, F.rosa, 0xd9603a][a.nummer % 5];
        g.add(netz((b) => {
          b.dazu(kugel(0.27, 16), ton, { p: [0, 0.2, 0], s: [1.25, 0.62, 0.95] });
          for (let i = 0; i < 4; i++) b.dazu(kugel(0.035, 6), F.creme, { p: [-0.14 + i * 0.09, 0.355, -0.06 + (i % 2) * 0.1], s: [1, 0.5, 1] });
          for (const s of [1, -1]) {
            b.dazu(wurst(0.03, 0.12), ton, { p: [s * 0.1, 0.4, 0.17] });
            b.dazu(kugel(0.07, 10), F.weiss, { p: [s * 0.1, 0.5, 0.18] });
            b.dazu(kugel(0.038, 8), F.dunkel, { p: [s * 0.1, 0.51, 0.235] });
          }
          b.dazu(zyl(0.15, 0.19, 0.12, 0.04), F.gelb, { p: [0, 0.4, -0.05] });
          b.dazu(zyl(0.23, 0.23, 0.035, 0.015), F.gelb, { p: [0, 0.35, -0.05] });
        }));
        for (const s of [1, -1]) {
          bew['b' + s] = netz((b) => { for (let i = 0; i < 3; i++) b.dazu(rohr([[s * 0.25, 0.18, -0.12 + i * 0.12], [s * 0.42, 0.24, -0.15 + i * 0.15], [s * 0.5, 0.02, -0.18 + i * 0.18]], 0.032, 8, 6), ton); });
          bew['s' + s] = netz((b) => { b.dazu(wurst(0.045, 0.16), ton, { p: [s * 0.3, 0.2, 0.26], r: [1.2, 0, s * 0.5] }); b.dazu(kugel(0.11, 10), ton, { p: [s * 0.32, 0.22, 0.42], s: [0.8, 0.7, 1.1] }); b.dazu(kugel(0.06, 8), F.creme, { p: [s * 0.27, 0.22, 0.52], s: [0.5, 0.6, 1.3] }); b.dazu(kugel(0.06, 8), F.creme, { p: [s * 0.38, 0.22, 0.52], s: [0.5, 0.6, 1.3] }); });
          g.add(bew['b' + s], bew['s' + s]);
        }
        g.scale.setScalar(1.15);
        break;
      }
      case 'moewe': {
        g.add(netz((b) => {
          b.dazu(kugel(0.24, 16), F.weiss, { p: [0, 0, 0], s: [0.85, 0.85, 1.45] });
          b.dazu(kugel(0.16, 14), F.weiss, { p: [0, 0.2, 0.3] });
          b.dazu(zyl(0.012, 0.055, 0.2, 0.01), F.orange, { p: [0, 0.18, 0.5], r: [Math.PI / 2, 0, 0] });
          for (const s of [1, -1]) { b.dazu(kugel(0.03, 8), F.dunkel, { p: [s * 0.115, 0.24, 0.38] }); b.dazu(wurst(0.018, 0.12), F.orange, { p: [s * 0.08, -0.24, 0] }); }
          b.dazu(kugel(0.14, 10), 0xb8bcbc, { p: [0, 0.02, -0.38], s: [0.8, 0.3, 1.2] });
          b.dazu(ring(0.13, 0.035, undefined, 14), [F.rot, F.blau, F.gelb, F.tuerkis, F.lila][a.nummer % 5], { p: [0, 0.1, 0.24], r: [1.1, 0, 0] });
        }));
        for (const s of [1, -1]) {
          const w = netz((b) => { b.dazu(kugel(0.3, 12), 0xc6cac9, { p: [s * 0.32, 0, 0], s: [1.15, 0.13, 0.62] }); b.dazu(kugel(0.18, 10), F.dunkel, { p: [s * 0.66, 0, -0.04], s: [0.8, 0.14, 0.5] }); });
          w.position.set(s * 0.12, 0.1, 0); bew['f' + s] = w; g.add(w);
        }
        g.scale.setScalar(1.25);
        break;
      }
      case 'roboter': {
        g.add(netz((b) => {
          b.dazu(kasten(0.62, 0.3, 0.8, 0.13), [F.tuerkis, F.gelb, F.rosa, F.weiss, F.lila][a.nummer % 5], { p: [0, 0.3, 0] });
          b.dazu(kugel(0.2, 14), F.navy, { p: [0, 0.46, 0.14], s: [1.1, 0.7, 1] });
          b.dazu(kugel(0.07, 8), F.weiss, { p: [0.09, 0.55, 0.28] }); b.dazu(kugel(0.07, 8), F.weiss, { p: [-0.09, 0.55, 0.28] });
          b.dazu(kugel(0.035, 6), F.dunkel, { p: [0.09, 0.57, 0.34] }); b.dazu(kugel(0.035, 6), F.dunkel, { p: [-0.09, 0.57, 0.34] });
          for (const s of [1, -1]) { b.dazu(wurst(0.13, 0.62), F.dunkel, { p: [s * 0.36, 0.14, 0], r: [Math.PI / 2, 0, 0] }); for (let i = -1; i <= 1; i++) b.dazu(zyl(0.09, 0.09, 0.06, 0.02), F.stahl, { p: [s * 0.48, 0.14, i * 0.27], r: [0, 0, Math.PI / 2] }); }
          // Hufeisenmagnet auf dem Rücken
          b.dazu(ring(0.2, 0.075, Math.PI, 14), F.rot, { p: [0, 0.62, -0.26], r: [-0.3, 0, 0] });
          for (const s of [1, -1]) b.dazu(zyl(0.078, 0.078, 0.12, 0.02), F.weiss, { p: [s * 0.2, 0.56, -0.245], r: [-0.3, 0, 0] });
        }));
        bew.buerste = netz((b) => { b.dazu(zyl(0.13, 0.13, 0.66, 0.03), F.creme, { r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) b.dazu(kugel(0.035, 5), F.sand, { p: [-0.3 + i * 0.075, Math.cos(k * 1.047 + i) * 0.14, Math.sin(k * 1.047 + i) * 0.14] }); });
        bew.buerste.position.set(0, 0.15, 0.5); g.add(bew.buerste);
        bew.lampe = licht(0.05, 0xff6a40); bew.lampe.position.set(0, 0.86, -0.3); g.add(bew.lampe);
        break;
      }
      case 'seilbuerste': {
        bew.walze = netz((b) => { b.dazu(zyl(0.3, 0.3, 1.5, 0.08), F.tuerkis, { r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 13; i++) for (let k = 0; k < 9; k++) b.dazu(wurst(0.03, 0.1, 5), k % 3 ? F.creme : F.orange, { p: [-0.68 + i * 0.113, Math.cos(k * 0.698 + i * 0.3) * 0.33, Math.sin(k * 0.698 + i * 0.3) * 0.33], r: [k * 0.698 + i * 0.3, 0, 0] }); }, 0);
        g.add(bew.walze, netz((b) => { for (const s of [1, -1]) { b.dazu(kasten(0.1, 0.6, 0.24, 0.045), F.navy, { p: [s * 0.86, 0.12, 0] }); b.dazu(ring(0.09, 0.03, undefined, 12), F.stahl, { p: [s * 0.86, 0.5, 0] }); } b.dazu(kasten(1.8, 0.14, 0.24, 0.06), F.navy, { p: [0, 0.42, 0.28] }); }));
        for (const s of [1, -1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), new THREE.MeshStandardMaterial({ color: F.sand, roughness: 1 })); r.castShadow = true; bew['r' + s] = r; this.gruppe.add(r); }
        break;
      }
      case 'drohne': {
        g.add(netz((b) => {
          b.dazu(kugel(0.3, 16), [F.weiss, F.gelb, F.rosa, F.tuerkis][a.nummer % 4], { s: [1.1, 0.72, 1.2] });
          b.dazu(kugel(0.14, 12), F.navy, { p: [0, 0.02, 0.28], s: [1.3, 0.9, 0.7] });
          b.dazu(kugel(0.045, 8), F.weiss, { p: [0.05, 0.07, 0.36] });
          for (const x of [1, -1]) for (const z of [1, -1]) { b.dazu(wurst(0.035, 0.34), F.navy, { p: [x * 0.3, 0.06, z * 0.28], r: [Math.PI / 2, 0, -x * z * 0.8] }); b.dazu(zyl(0.06, 0.07, 0.16), F.navy, { p: [x * 0.46, 0.12, z * 0.42] }); b.dazu(ring(0.24, 0.03, undefined, 16), F.orange, { p: [x * 0.46, 0.16, z * 0.42], r: [Math.PI / 2, 0, 0] }); }
          b.dazu(wurst(0.045, 0.2), F.stahl, { p: [0, -0.2, 0.22], r: [1.0, 0, 0] });
          b.dazu(kugel(0.16, 10), F.blau, { p: [0, -0.24, -0.06], s: [1, 0.8, 1.2] });
        }));
        let k = 0;
        for (const x of [1, -1]) for (const z of [1, -1]) { const p = netz((b) => { b.dazu(kugel(0.2, 8), F.creme, { s: [1, 0.07, 0.17] }); }, 0); p.position.set(x * 0.46, 0.22, z * 0.42); bew['p' + k++] = p; g.add(p); }
        bew.lampe = licht(0.045, 0x80f0a0); bew.lampe.position.set(0, -0.02, -0.38); g.add(bew.lampe);
        break;
      }
      case 'portal': {
        const ton = [F.gelb, F.tuerkis, F.rosa][a.nummer % 3];
        g.add(netz((b) => {
          for (const s of [1, -1]) {
            for (const x of [-0.8, 0.8]) b.dazu(wurst(0.17, 14.6), ton, { p: [x, 7.8, s * 6.7] });
            for (let y = 2; y < 15; y += 3.1) { b.dazu(wurst(0.09, 1.5), F.weiss, { p: [0, y, s * 6.7], r: [0, 0, Math.PI / 2] }); b.dazu(wurst(0.07, 2.9), F.weiss, { p: [0, y + 1.5, s * 6.7], r: [0, 0, 0.48] }); }
            b.dazu(kasten(2.7, 0.7, 0.7, 0.25), F.navy, { p: [0, 0.55, s * 6.7] });
            for (const x of [-0.85, 0.85]) b.dazu(zyl(0.24, 0.24, 0.3, 0.07), F.dunkel, { p: [x, 0.26, s * 6.7], r: [Math.PI / 2, 0, 0] });
          }
          for (const x of [-0.8, 0.8]) b.dazu(wurst(0.17, 13), ton, { p: [x, 15.5, 0], r: [Math.PI / 2, 0, 0] });
          b.dazu(kasten(2.5, 0.8, 4.2, 0.3), F.weiss, { p: [0, 16.1, 0] });
          for (let i = -1; i <= 1; i++) b.dazu(kugel(0.32, 10), [F.rot, F.gelb, F.tuerkis][i + 1], { p: [0, 16.7, i * 1.2] });
        }, 0.015));
        for (const s of [1, -1]) {
          const w = netz((b) => {
            b.dazu(zyl(0.1, 0.1, 8.6), F.stahl);
            for (let i = 0; i < 15; i++) b.dazu(zyl(0.52, 0.52, 0.5, 0.22, 11), i % 2 ? F.weiss : i % 4 ? F.rot : F.tuerkis, { p: [0, -3.9 + i * 0.56, 0], r: [0, i * 0.5, 0], s: [1, 1.08, 0.86] });
          }, 0);
          w.position.set(0, 5.4, s * 5.4); bew['w' + s] = w; g.add(w);
        }
        break;
      }
    }
    this.gruppe.add(g);
    return f;
  }

  muster(art: HelferArt) {
    const f = this.bauen({ art, nummer: 0, ziel: -1, fortschritt: 0, x: 0, y: 0, z: 0, richtung: 1 });
    this.gruppe.remove(f.gruppe); for (const k of ['r1', 'r-1']) if (f.bewegt[k]) this.gruppe.remove(f.bewegt[k]);
    return f.gruppe;
  }

  /** Kurzer Hüpfer, wenn ein Helfer eine Pocke löst. */
  geschafft(art: HelferArt, x: number, y: number, z: number) {
    if (art === 'drohne' || art === 'portal') this.partikel.staub(x, y, z, 0xcfeaf0, 2, 0.13);
  }

  schritt(dt: number, tempo: number, auge: THREE.Vector3) {
    this.uhr += dt;
    const f = this.spiel.feld;
    for (const a of this.spiel.arbeiter) {
      const k = a.art + a.nummer;
      let g = this.figuren.get(k);
      if (!g) { g = this.bauen(a); this.figuren.set(k, g); }
      g.neu = Math.min(1, g.neu + dt * 1.6);
      if (this.abschied) this.verabschieden(g, a, dt);
      else if (a.ziel >= 0) this.arbeiten(g, a, dt, f, tempo, auge);
      const s = Math.sin(Math.min(1, g.neu) * Math.PI * 0.5);
      const basis = a.art === 'krabbe' ? 1.15 : a.art === 'moewe' ? 1.25 : 1;
      g.gruppe.scale.setScalar(Math.max(0.001, basis * s * (1 + Math.sin(g.neu * Math.PI) * 0.25)));
    }
  }

  private arbeiten(g: Figur, a: Arbeiter, dt: number, f: Pockenfeld, tempo: number, auge: THREE.Vector3) {
    const id = a.ziel, z = this.uhr + g.phase, b = g.bewegt;
    const n = t1.set(f.nx[id], f.ny[id], f.nz[id]);
    const ziel = t2.set(f.x[id], f.y[id], f.z[id]);
    const rate = (HELFER.find((h) => h.art === a.art)!.proMinute * this.spiel.helferFaktor * tempo) / 60;
    // Restzeit bis zur nächsten Pocke; die Figur kommt rechtzeitig an.
    const rest = Math.max(0.12, (1 - a.fortschritt) / rate);
    const nahe = auge.distanceToSquared(g.ort) < 260;
    const gehen = (abstand: number, mindest: number) => {
      ziel.addScaledVector(n, abstand);
      const d = g.ort.distanceTo(ziel);
      const v = Math.max(mindest, d / rest * 1.6);
      if (d > 0.001) g.ort.lerp(ziel, Math.min(1, (v * dt) / d));
      return d;
    };
    const amRumpf = (vor: THREE.Vector3) => {
      const rechts = t3.crossVectors(n, vor).normalize();
      vor.crossVectors(rechts, n).normalize();
      m4.makeBasis(rechts, n, vor); q1.setFromRotationMatrix(m4);
      g.blick.slerp(q1, 1 - Math.exp(-dt * 6));
    };
    // Gegen Durchschneiden: beim Weg über die Rundung außen herum halten
    const aussen = (r: number) => {
      const u = Math.min(0.995, Math.max(0.005, g.ort.x / 30 + 0.5)), h = Math.min(0.99, Math.max(0.1, (g.ort.y - 1) / (deckHoehe(u) - 1)));
      const p = rumpfPunkt(u, 0.32 + 0.68 * h, 1);
      if (Math.abs(g.ort.z) < Math.abs(p.z) * 0.8 && Math.abs(g.ort.x) < 14) g.ort.z += Math.sign(ziel.z || 1) * dt * r;
    };
    switch (a.art) {
      case 'krabbe': {
        const d = gehen(0.04, 0.35);
        const laeuft = d > 0.25;
        // Seitwärts: Blick quer zur Laufrichtung, am Ziel nach oben
        amRumpf(laeuft ? V(Math.sign(ziel.x - g.ort.x) * 0.2, 1, 0) : V(Math.sin(z * 0.7) * 0.3, 1, 0));
        const t = laeuft ? Math.sin(z * 22) : 0, hau = laeuft ? 0 : Math.max(0, Math.sin(z * 9));
        b['b1'].rotation.y = t * 0.3; b['b-1'].rotation.y = -t * 0.3;
        b['s1'].rotation.x = -hau * 0.5; b['s-1'].rotation.x = -Math.max(0, Math.sin(z * 9 + 3)) * (laeuft ? 0 : 0.5);
        g.gruppe.position.copy(g.ort).addScaledVector(n, Math.abs(t) * 0.05);
        if (!laeuft && nahe && Math.random() < dt * 3) this.partikel.staub(f.x[id] + n.x * 0.1, f.y[id], f.z[id] + n.z * 0.1, 0xe9d9bb, 1, 0.05, 0.3);
        break;
      }
      case 'moewe': {
        // Fliegt im Bogen an, flattert davor und pickt
        const d = gehen(0.62, 1.4);
        const flug = d > 0.4;
        const bogen = Math.min(1.6, d * 0.25);
        const pick = flug ? 0 : Math.max(0, Math.sin(z * 4.2)) ** 3;
        const s = Math.sin(z * (flug ? 11 : 15));
        b['f1'].rotation.z = 0.15 + s * 0.65; b['f-1'].rotation.z = -0.15 - s * 0.65;
        const vor = flug ? V(ziel.x - g.ort.x, (ziel.y - g.ort.y) * 0.4, ziel.z - g.ort.z).normalize() : V(-n.x, -0.15, -n.z).normalize();
        m4.lookAt(vor, V(0, 0, 0), OBEN); q1.setFromRotationMatrix(m4);
        g.blick.slerp(q1, 1 - Math.exp(-dt * 7));
        g.gruppe.position.copy(g.ort).addScaledVector(n, bogen - pick * 0.24);
        g.gruppe.position.y += s * -0.04 + bogen * 0.7;
        aussen(6);
        break;
      }
      case 'roboter': {
        gehen(0.02, 0.5);
        amRumpf(V(a.richtung, 0, 0));
        b.buerste.rotation.x += dt * 14;
        b.lampe.visible = Math.sin(z * 6) > 0;
        g.gruppe.position.copy(g.ort).addScaledVector(n, Math.sin(z * 30) * 0.006);
        break;
      }
      case 'seilbuerste': {
        gehen(0.36, 0.7);
        b.walze.rotation.x += dt * 9 * -a.richtung;
        const w = Math.atan2(n.x, n.z);
        q1.setFromAxisAngle(OBEN, w); g.blick.slerp(q1, 1 - Math.exp(-dt * 5));
        g.gruppe.position.copy(g.ort); g.gruppe.position.y += Math.sin(z * 11) * 0.02;
        const u = Math.min(0.99, Math.max(0.01, g.ort.x / 30 + 0.5)), rh = deckHoehe(u), rp = rumpfPunkt(u, 1, n.z >= 0 ? 1 : -1);
        for (const s of [1, -1]) {
          const r = b['r' + s] as THREE.Mesh;
          const p0 = t3.set(s * 0.86, 0.55, 0).applyQuaternion(g.blick).add(g.gruppe.position);
          const oben = V(p0.x * 0.98, rh + 0.1, rp.z + Math.sign(rp.z) * 0.12);
          const l = oben.distanceTo(p0);
          r.position.copy(p0).lerp(oben, 0.5); r.scale.y = Math.max(0.01, l);
          r.quaternion.setFromUnitVectors(OBEN, oben.sub(p0).normalize());
          r.visible = g.neu > 0.9;
        }
        if (nahe && Math.random() < dt * 5) this.partikel.staub(g.ort.x, g.ort.y, g.ort.z, 0xf4f1e2, 1, 0.09, 0.5);
        break;
      }
      case 'drohne': {
        const d = gehen(1.25, 2.2);
        for (let i = 0; i < 4; i++) b['p' + i].rotation.y += dt * 40;
        b.lampe.visible = Math.sin(z * 5) > -0.3;
        q1.setFromAxisAngle(OBEN, Math.atan2(-n.x, -n.z)); g.blick.slerp(q1, 1 - Math.exp(-dt * 4));
        g.gruppe.position.copy(g.ort); g.gruppe.position.y += Math.sin(z * 2.3) * 0.12 + 0.15;
        g.gruppe.position.x += Math.sin(z * 1.4) * 0.1;
        aussen(8);
        if (d < 0.6 && nahe && Math.random() < dt * 14) { const p = V(f.x[id], f.y[id], f.z[id]).lerp(g.gruppe.position, Math.random() * 0.6); this.partikel.staub(p.x, p.y, p.z, 0xbfe4ee, 1, 0.06, 0.25); }
        break;
      }
      case 'portal': {
        const v = Math.max(0.35, Math.abs(ziel.x - g.ort.x) / rest * 1.3);
        const dx = ziel.x - g.ort.x;
        g.ort.x += Math.sign(dx) * Math.min(Math.abs(dx), v * dt);
        g.gruppe.position.set(g.ort.x, 0, 0);
        const u = Math.min(0.97, Math.max(0.03, g.ort.x / 30 + 0.5)), breit = rumpfPunkt(u, 0.85, 1).z;
        for (const s of [1, -1]) {
          const w = b['w' + s];
          w.rotation.y += dt * 5 * s;
          w.position.z += (s * Math.min(5.7, breit + 0.62) - w.position.z) * Math.min(1, dt * 2);
          if (Math.random() < dt * 9) this.partikel.staub(g.ort.x + 0.3, 1.5 + Math.random() * 7.5, w.position.z - s * 0.3, 0xe6f5f4, 1, 0.16, 0.7);
        }
        break;
      }
    }
    if (a.art !== 'portal') g.gruppe.quaternion.copy(g.blick);
  }

  private verabschieden(g: Figur, a: Arbeiter, dt: number) {
    const i = this.spiel.arbeiter.indexOf(a), z = this.uhr * 6 + g.phase, b = g.bewegt;
    const reihe = -14 + (i % 14) * 2.3, seite = i % 2 ? -1 : 1, kai = 5.75;
    if (a.art === 'portal') {
      g.ort.x += (-19 - a.nummer * 2.2 - g.ort.x) * Math.min(1, dt * 0.9);
      g.gruppe.position.set(g.ort.x, 5 * Math.min(1, (g.winken += dt * 0.12)), 0);
      b['w1'].rotation.y += dt * 4; b['w-1'].rotation.y -= dt * 4;
      b['w1'].rotation.x = Math.sin(z * 0.6) * 0.12; b['w-1'].rotation.x = -Math.sin(z * 0.6) * 0.12;
      return;
    }
    const fliegt = a.art === 'drohne' || a.art === 'moewe';
    t2.set(reihe, fliegt ? kai + 3.2 + (i % 3) : kai, seite * 16.9);
    if (a.art === 'seilbuerste') { t2.y = kai + 0.6; b['r1'].visible = b['r-1'].visible = false; b.walze.rotation.x += dt * 8; }
    g.ort.lerp(t2, Math.min(1, dt * 1.5));
    g.gruppe.position.copy(g.ort);
    g.gruppe.position.y += fliegt ? Math.sin(z) * 0.4 : Math.abs(Math.sin(z)) * 0.35;
    q1.setFromAxisAngle(OBEN, seite > 0 ? Math.PI * 0.75 : Math.PI * 0.25); g.blick.slerp(q1, Math.min(1, dt * 3));
    g.gruppe.quaternion.copy(g.blick);
    if (a.art === 'krabbe') { b['s1'].rotation.x = -1.2 + Math.sin(z * 1.5) * 0.5; b['s-1'].rotation.x = -1.2 - Math.sin(z * 1.5) * 0.5; }
    if (a.art === 'moewe') { b['f1'].rotation.z = 0.5 + Math.sin(z * 1.6) * 0.7; b['f-1'].rotation.z = -0.5 - Math.sin(z * 1.6) * 0.7; }
    if (a.art === 'drohne') for (let k = 0; k < 4; k++) b['p' + k].rotation.y += dt * 40;
    if (a.art === 'roboter') { g.gruppe.rotateZ(Math.sin(z) * 0.2); b.lampe.visible = Math.sin(z) > 0; }
  }
}
