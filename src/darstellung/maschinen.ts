import * as THREE from 'three';
import { Bauer, F, kasten, kugel, lampenMaterial, ring, rohr, wurst, zyl, jetzt, mitSparfassung } from './knet';

interface Maschine { gruppe: THREE.Group; r: number; an: boolean; erschienen: number; laufen: (t: number, dt: number) => void }

/** Jede Wertstufe und jede Tempostufe steht als eigenes Ding im Dock. */
export class Maschinen {
  gruppe = new THREE.Group();
  private wert: Maschine[] = [];
  private tempo: Maschine[] = [];
  private uhr = 0;

  constructor(pocke: THREE.BufferGeometry) {
    const Z = 11.5;
    this.wert.push(this.eimer(-11.5, Z, pocke), this.band(-5.6, Z, pocke), this.muehle(2.2, Z), this.stand(9.2, Z, pocke), this.fabrik(16.2, Z - 0.3));
    this.tempo.push(this.pfeife(-22.4, 9.6), this.dienstplan(-20.8, 6.6), this.leitstand(-21, -3));
  }

  private fertig(g: THREE.Group, r: number, laufen: Maschine['laufen'] = () => {}): Maschine {
    g.visible = false;
    this.gruppe.add(g);
    return { gruppe: g, r, an: false, erschienen: 0, laufen };
  }
  private muschelhaufen(b: Bauer, geo: THREE.BufferGeometry, x: number, y: number, z: number, r: number, n: number) {
    for (let i = 0; i < n; i++) {
      const w = i * 2.4, d = r * Math.sqrt(i / n), s = 0.11 + (i % 5) * 0.012;
      b.dazu(geo.clone(), [0xf3e6cd, 0xe9d3ae, 0xe8c4ae, 0xdcc6a4][i % 4], { p: [x + Math.cos(w) * d, y + (1 - (d / r) ** 2) * r * 0.45, z + Math.sin(w) * d], r: [i, i * 2, i * 3], s });
    }
  }

  private eimer(x: number, z: number, p: THREE.BufferGeometry) {
    const g = new THREE.Group(), b = new Bauer(0.01);
    b.dazu(zyl(0.95, 0.72, 1.3, 0.1, 22), F.blau, { p: [0, 0.65, 0] });
    b.dazu(ring(0.95, 0.09), F.weiss, { p: [0, 1.28, 0], r: [Math.PI / 2, 0, 0] });
    b.dazu(ring(0.84, 0.06), F.weiss, { p: [0, 0.6, 0], r: [Math.PI / 2, 0, 0] });
    b.dazu(rohr([[-0.95, 1.2, 0], [-0.8, 1.9, 0.3], [0, 2.15, 0.45], [0.8, 1.9, 0.3], [0.95, 1.2, 0]], 0.05), F.stahl);
    b.dazu(wurst(0.09, 0.4), F.holz, { p: [0, 2.15, 0.45], r: [0, 0, Math.PI / 2] });
    this.muschelhaufen(b, p, 0, 1.22, 0, 0.85, 60);
    g.add(b.netz());
    g.position.set(x, 0, z);
    return this.fertig(g, 1.2, (t) => { g.rotation.z = Math.sin(t * 1.3) * 0.008; });
  }

  private band(x: number, z: number, p: THREE.BufferGeometry) {
    const g = new THREE.Group(), b = new Bauer(0.012);
    const L = 5.2, neig = 0.42;
    const oben = (s: number): [number, number] => [(s - 0.5) * L * Math.cos(neig), 0.75 + s * L * Math.sin(neig)];
    for (const s of [1, -1]) {
      b.dazu(kasten(L + 0.4, 0.34, 0.14, 0.06), F.gelb, { p: [0, 0.75 + (L / 2) * Math.sin(neig), s * 0.55], r: [0, 0, neig] });
      for (const t of [0.15, 0.85]) { const [px, py] = oben(t); b.dazu(wurst(0.08, Math.max(0.1, py - 0.2)), F.navy, { p: [px, py / 2, s * 0.6], r: [s * 0.08, 0, 0] }); }
    }
    b.dazu(kasten(L + 0.2, 0.12, 1.0, 0.05), F.dunkel, { p: [0, 0.8 + (L / 2) * Math.sin(neig), 0], r: [0, 0, neig] });
    b.dazu(zyl(1.0, 0.55, 0.7, 0.08), F.orange, { p: [-L / 2 - 0.1, 0.8, 0] });
    b.dazu(kasten(1.5, 1.1, 1.5, 0.12), F.holz, { p: [L / 2 + 0.45, 0.55, 0] });
    this.muschelhaufen(b, p, L / 2 + 0.45, 1.1, 0, 0.65, 40);
    b.dazu(kasten(0.6, 0.7, 0.4, 0.12), F.tuerkis, { p: [0.4, 0.7, -0.75] });
    g.add(b.netz());
    const roll = new THREE.Group();
    const walzen: THREE.Mesh[] = [];
    for (const t of [0.02, 0.98]) {
      const w = new Bauer(0); w.dazu(zyl(0.2, 0.2, 1.05), F.stahl, { r: [Math.PI / 2, 0, 0] }); w.dazu(wurst(0.06, 0.2), F.rot, { p: [0.12, 0, 0.55] });
      const m = w.netz(); const [px, py] = oben(t); m.position.set(px, py, 0); walzen.push(m); roll.add(m);
    }
    const last: THREE.Mesh[] = [];
    const mat = jetzt(mitSparfassung(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: 0xf0dfc4 })));
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(p, mat); m.scale.setScalar(0.13); m.castShadow = true; last.push(m); roll.add(m); }
    g.add(roll);
    g.position.set(x, 0, z);
    return this.fertig(g, 2.3, (t, dt) => {
      walzen.forEach((w) => { w.rotation.z -= dt * 3; });
      last.forEach((m, i) => { const s = (t * 0.14 + i / 14) % 1, [px, py] = oben(s); m.position.set(px, py + 0.2, Math.sin(i * 9) * 0.33); m.rotation.set(i, i * 2, 0); });
    });
  }

  private muehle(x: number, z: number) {
    const g = new THREE.Group(), b = new Bauer(0.02);
    b.dazu(zyl(0.95, 1.5, 3.6, 0.2, 12), F.creme, { p: [0, 1.8, 0] });
    b.dazu(zyl(0.12, 1.25, 1.2, 0.1, 12), F.rot, { p: [0, 4.15, 0] });
    b.dazu(kugel(0.18), F.gelb, { p: [0, 4.8, 0] });
    b.dazu(kasten(0.8, 1.4, 0.2, 0.09), F.dunkelholz, { p: [0, 0.75, -1.38], r: [0.15, 0, 0] });
    b.dazu(ring(0.3, 0.07), F.dunkelholz, { p: [0, 2.4, -1.2] });
    b.dazu(zyl(0.32, 0.32, 0.5, 0.05), F.holz, { p: [0, 3.35, -1.05], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 3; i++) { b.dazu(kugel(0.45, 12), F.weiss, { p: [-1.7 + i * 0.35, 0.36 + (i === 1 ? 0.5 : 0), -0.9 + (i % 2) * 0.3], s: [1, 0.85, 0.8] }); b.dazu(wurst(0.07, 0.1), F.rot, { p: [-1.7 + i * 0.35, 0.75 + (i === 1 ? 0.5 : 0), -0.9 + (i % 2) * 0.3] }); }
    g.add(b.netz());
    const f = new Bauer(0.01);
    f.dazu(kugel(0.24), F.gelb, {});
    for (let i = 0; i < 4; i++) {
      const w = i * Math.PI / 2, c = Math.cos(w), s = Math.sin(w);
      f.dazu(wurst(0.06, 1.9), F.holz, { p: [-s * 1.05, c * 1.05, 0], r: [0, 0, w] });
      f.dazu(kasten(0.6, 1.5, 0.08, 0.035), i % 2 ? F.weiss : F.rosa, { p: [-s * 1.2 + c * 0.3, c * 1.2 + s * 0.3, 0], r: [0, 0.12, w] });
    }
    const fl = f.netz(); fl.position.set(0, 3.35, -1.42); g.add(fl);
    g.position.set(x, 0, z);
    return this.fertig(g, 1.8, (_t, dt) => { fl.rotation.z += dt * 1.3; });
  }

  private stand(x: number, z: number, p: THREE.BufferGeometry) {
    const g = new THREE.Group(), b = new Bauer(0.012), l = new Bauer(0);
    b.dazu(kasten(3.6, 1.05, 1.1, 0.12), F.tuerkis, { p: [0, 0.52, -0.5] });
    b.dazu(kasten(3.9, 0.16, 1.4, 0.07), F.holz, { p: [0, 1.12, -0.5] });
    for (const a of [-1.75, 1.75]) for (const c of [-1.0, 0.9]) b.dazu(wurst(0.07, 2.6), F.weiss, { p: [a, 1.4, c] });
    for (let i = 0; i < 8; i++) {
      const px = -1.75 + i * 0.5, f = i % 2 ? F.weiss : F.rot;
      b.dazu(kasten(0.5, 0.12, 2.6, 0.05), f, { p: [px, 2.95, -0.1], r: [-0.22, 0, 0] });
      b.dazu(kugel(0.25, 10), f, { p: [px, 2.64, -1.38], s: [1, 1, 0.35] });
    }
    for (let i = 0; i < 7; i++) {
      const px = -1.5 + i * 0.5;
      if (i % 3 === 0) { b.dazu(zyl(0.13, 0.16, 0.34, 0.05), F.gelb, { p: [px, 1.36, -0.6] }); b.dazu(p.clone(), 0xf3e6cd, { p: [px, 1.55, -0.6], s: 0.15 }); }
      else if (i % 3 === 1) { b.dazu(kasten(0.34, 0.4, 0.08, 0.035), F.weiss, { p: [px, 1.4, -0.6], r: [0.2, 0, 0] }); b.dazu(kugel(0.1, 8), F.blau, { p: [px, 1.4, -0.65], s: [1, 0.6, 0.3] }); }
      else b.dazu(p.clone(), 0xe8c4ae, { p: [px, 1.22, -0.6], s: 0.24 });
    }
    // Verkäufer: ein Pinguin aus Knete
    b.dazu(kugel(0.42, 14), F.navy, { p: [0.4, 1.5, 0.35], s: [1, 1.35, 0.9] });
    b.dazu(kugel(0.33, 12), F.weiss, { p: [0.4, 1.45, 0.12], s: [1, 1.3, 0.6] });
    b.dazu(kugel(0.3, 12), F.navy, { p: [0.4, 2.12, 0.3] });
    b.dazu(kugel(0.1, 8), F.orange, { p: [0.4, 2.08, 0.0], s: [0.9, 0.6, 1.6] });
    for (const s of [1, -1]) { b.dazu(kugel(0.06, 8), F.weiss, { p: [0.4 + s * 0.12, 2.2, 0.05] }); b.dazu(kugel(0.035, 6), F.dunkel, { p: [0.4 + s * 0.12, 2.2, 0.0] }); }
    b.dazu(zyl(0.3, 0.32, 0.12), F.rot, { p: [0.4, 2.4, 0.3] });
    for (let i = 0; i < 8; i++) l.dazu(kugel(0.07, 8), [0xffd070, 0xff9a70, 0xa8e0c8][i % 3], { p: [-1.75 + i * 0.5, 2.42, -1.42] });
    g.add(b.netz(), l.netz(lampenMaterial, false));
    g.position.set(x, 0, z);
    return this.fertig(g, 2.1);
  }

  private fabrik(x: number, z: number) {
    const g = new THREE.Group(), b = new Bauer(0.02), l = new Bauer(0);
    b.dazu(kasten(4.6, 2.6, 2.9, 0.3), F.dunkelrot, { p: [0, 1.3, 0.2] });
    for (let i = 0; i < 3; i++) b.dazu(zyl(0.85, 0.85, 2.9, 0.1, 3), F.weiss, { p: [-1.5 + i * 1.5, 2.95, 0.2], r: [Math.PI / 2, Math.PI, 0], s: [0.9, 1, 0.7] });
    b.dazu(zyl(0.5, 0.75, 5.2, 0.12), F.weiss, { p: [2.0, 3.6, 0.9] });
    b.dazu(zyl(0.62, 0.62, 0.5, 0.1), F.rot, { p: [2.0, 6.1, 0.9] });
    b.dazu(zyl(0.4, 0.52, 4, 0.12), F.weiss, { p: [0.7, 3.4, 1.2] });
    b.dazu(zyl(0.95, 0.95, 1.7, 0.25), F.gelb, { p: [-2.6, 0.95, -1.0] });
    b.dazu(rohr([[-2.6, 1.9, -1], [-2.6, 2.6, -1], [-1.8, 2.7, -0.7], [-1.4, 2.3, -0.4]], 0.17), F.stahl);
    b.dazu(ring(0.5, 0.1), F.stahl, { p: [0.2, 1.25, -1.3] });
    l.dazu(kugel(0.46, 14), 0xff8a3a, { p: [0.2, 1.25, -1.22], s: [1, 1, 0.3] });
    for (let i = 0; i < 4; i++) b.dazu(kasten(0.8, 0.55, 0.55, 0.14), F.weiss, { p: [2.0 + (i % 2) * 0.35 - (i > 1 ? 0 : 0.4), 0.28 + Math.floor(i / 2) * 0.55, -1.7 + (i % 2) * 0.1], r: [0, i * 0.3, 0] });
    g.add(b.netz(), l.netz(lampenMaterial, false));
    const mat = new THREE.MeshLambertMaterial({ color: 0xfff6e6, transparent: true, opacity: 0.85 });
    const puff = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(kugel(0.5, 10), mat); g.add(m); return m; });
    g.position.set(x, 0, z);
    return this.fertig(g, 2.6, (t) => puff.forEach((m, i) => {
      const s = (t * 0.25 + i / 6) % 1;
      m.position.set(2.0 - s * 1.6, 6.3 + s * 3.6, 0.9 + Math.sin(s * 5 + i) * 0.3);
      m.scale.setScalar((0.5 + s * 1.5) * Math.sin(Math.min(1, s * 5) * 1.57) * (1 - s ** 3));
    }));
  }

  private pfeife(x: number, z: number) {
    const g = new THREE.Group(), b = new Bauer(0.006);
    b.dazu(wurst(0.07, 1.7), F.holz, { p: [0, 0.9, 0] });
    b.dazu(kasten(0.9, 0.6, 0.1, 0.045), F.weiss, { p: [0, 1.9, 0] });
    b.dazu(zyl(0.17, 0.17, 0.14), F.gelb, { p: [-0.08, 1.88, -0.12], r: [Math.PI / 2, 0, 0] });
    b.dazu(kasten(0.3, 0.12, 0.12, 0.05), F.gelb, { p: [0.14, 1.96, -0.12] });
    b.dazu(ring(0.24, 0.025), F.rot, { p: [-0.12, 1.62, -0.1] });
    g.add(b.netz()); g.position.set(x, 0, z); g.rotation.y = 0.6;
    return this.fertig(g, 0.5);
  }
  private dienstplan(x: number, z: number) {
    const g = new THREE.Group(), b = new Bauer(0.008);
    for (const s of [1, -1]) b.dazu(wurst(0.07, 2), F.holz, { p: [0, 1.05, s * 1.0], r: [0, 0, 0.12] });
    b.dazu(kasten(0.14, 1.5, 2.3, 0.06), F.tanne, { p: [0.05, 1.65, 0], r: [0, 0, 0.12] });
    const farben = [F.orange, F.weiss, F.tuerkis, F.gelb, F.navy, F.rot];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if ((r * 5 + c) % 4) b.dazu(kasten(0.06, 0.3, 0.32, 0.02), farben[(r * 2 + c) % 6], { p: [0.16 - r * 0.045, 2.1 - r * 0.42 + 0.02, -0.82 + c * 0.41], r: [0, 0, 0.12] });
    g.add(b.netz()); g.position.set(x, 0, z);
    return this.fertig(g, 1.1);
  }
  private leitstand(x: number, z: number) {
    const g = new THREE.Group(), b = new Bauer(0.012), l = new Bauer(0);
    for (const a of [-0.9, 0.9]) for (const c of [-1.2, 1.2]) b.dazu(wurst(0.11, 1.9), F.navy, { p: [a, 1.05, c] });
    b.dazu(kasten(2.5, 1.9, 3.2, 0.3), F.gelb, { p: [0, 3.0, 0] });
    b.dazu(kasten(2.9, 0.26, 3.6, 0.12), F.navy, { p: [0, 4.05, 0] });
    b.dazu(wurst(0.04, 1.3), F.stahl, { p: [-0.6, 4.8, 0.8] }); b.dazu(kugel(0.14), F.rot, { p: [-0.6, 5.5, 0.8] });
    b.dazu(kugel(0.5, 14), F.stahl, { p: [0.3, 4.5, -0.6], s: [1, 0.35, 1], r: [0.7, 0, 0.4] });
    for (const c of [-0.95, 0, 0.95]) l.dazu(kasten(0.1, 0.95, 0.75, 0.045), 0xffd890, { p: [1.24, 3.15, c] });
    for (let i = 0; i < 5; i++) l.dazu(kugel(0.07, 8), [0xff7050, 0x90e0a0, 0xffd060][i % 3], { p: [1.27, 2.35, -1.1 + i * 0.55] });
    for (let i = 0; i < 7; i++) b.dazu(wurst(0.04, 0.6), F.stahl, { p: [1.2, 0.2 + i * 0.3, 1.75], r: [Math.PI / 2, 0, 0] });
    g.add(b.netz(), l.netz(lampenMaterial, false)); g.position.set(x, 0, z);
    return this.fertig(g, 2.0);
  }

  /** Kreise, durch die man nicht laufen kann. */
  hindernisse(): { x: number; z: number; r: number }[] {
    return [...this.wert, ...this.tempo].filter((m) => m.an).map((m) => ({ x: m.gruppe.position.x, z: m.gruppe.position.z, r: m.r }));
  }

  schritt(dt: number, wert: number, tempo: number, sofort = false) {
    this.uhr += dt;
    const eins = (m: Maschine, an: boolean) => {
      if (an && !m.an) { m.an = true; m.erschienen = sofort ? 9 : 0; m.gruppe.visible = true; }
      if (!an && m.an) { m.an = false; m.gruppe.visible = false; }
      if (!m.an) return;
      m.erschienen += dt;
      const t = Math.min(1, m.erschienen / 0.9);
      // Plumpst mit Knautschen auf den Boden
      const fall = Math.max(0, 1 - t / 0.4), nach = t > 0.4 ? Math.sin((t - 0.4) * 18) * Math.exp(-(t - 0.4) * 7) * 0.28 : 0;
      m.gruppe.position.y = fall * fall * 9;
      m.gruppe.scale.set(1 + nach, 1 - nach, 1 + nach);
      m.laufen(this.uhr, dt);
    };
    this.wert.forEach((m, i) => eins(m, wert > i));
    this.tempo.forEach((m, i) => eins(m, tempo > i));
  }
  muster(ast: 'wert' | 'tempo', i: number) { const g = this[ast][i - 1].gruppe.clone(); g.visible = true; g.position.set(0, 0, 0); g.scale.setScalar(1); return g; }
  weg(an: boolean) { this.gruppe.visible = !an; }
}
