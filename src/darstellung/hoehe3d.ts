import * as THREE from 'three';
import { Bauer, F, kasten, kugel, ring, wurst, zyl } from './knet';

/** Leiter, Rollgerüst, Hebebühne und Krangondel. Das Gerät steht immer unter den Stiefeln. */
export class Hoehengeraet {
  gruppe = new THREE.Group();
  private stufe = -1;
  private teile: { o: THREE.Object3D; mach: (h: number) => void }[] = [];
  private ort = new THREE.Vector3(-16, 0, 6.8);
  private winkel = 0;
  private ausleger: THREE.Group;
  private seil: THREE.Mesh;

  constructor() {
    // Dockkran für die Gondel: Mast am Kai, Ausleger folgt dem Korb.
    const k = new Bauer(0.02);
    k.dazu(wurst(0.42, 21), F.gelb, { p: [0, 0, 0], r: [0, 0, Math.PI / 2] });
    for (let i = -4; i <= 4; i++) k.dazu(ring(0.62, 0.09, undefined, 12), F.orange, { p: [i * 2.3, 0, 0], r: [0, Math.PI / 2, 0] });
    k.dazu(kasten(3, 2, 2.2, 0.4), F.navy, { p: [-11.4, 0.2, 0] });
    const arm = k.netz(); arm.position.x = 10.5;
    this.ausleger = new THREE.Group(); this.ausleger.add(arm);
    this.ausleger.position.set(0, 19.5, 21);
    const mast = new Bauer(0.03);
    mast.dazu(zyl(0.6, 0.85, 14, 0.2), F.gelb, { p: [0, 12.4, 21] });
    mast.dazu(kasten(3.4, 1.4, 3.4, 0.3), F.navy, { p: [0, 6.2, 21] });
    mast.dazu(kasten(1.8, 1.7, 1.8, 0.35), F.weiss, { p: [1.3, 17.6, 21] });
    this.mast = mast.netz();
    this.seil = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), new THREE.MeshStandardMaterial({ color: F.dunkel, roughness: 0.8 }));
    this.kran.add(this.ausleger, this.mast, this.seil);
    this.kran.visible = false;
  }
  readonly kran = new THREE.Group();
  private mast: THREE.Mesh;

  private bauen(stufe: number) {
    this.gruppe.clear(); this.teile = [];
    const add = (o: THREE.Object3D, mach: (h: number) => void) => { this.gruppe.add(o); this.teile.push({ o, mach }); };
    // Örtlich: -z zeigt zum Rumpf.
    if (stufe === 1) {
      const b = new Bauer(0.008);
      for (const s of [1, -1]) b.dazu(wurst(0.055, 3.9), F.holz, { p: [s * 0.27, 2, 0] });
      for (let i = 0; i < 11; i++) b.dazu(wurst(0.035, 0.5), i % 2 ? F.gelb : F.creme, { p: [0, 0.28 + i * 0.35, 0], r: [0, 0, Math.PI / 2] });
      for (const s of [1, -1]) b.dazu(kugel(0.09, 8), F.rot, { p: [s * 0.27, 4, 0] });
      const l = b.netz(); l.position.z = -0.1; l.rotation.x = -0.14;
      add(l, () => {});
    } else if (stufe === 2) {
      const b = new Bauer(0.01);
      for (const x of [-1.05, 1.05]) for (const z of [-0.5, 0.75]) {
        b.dazu(zyl(0.17, 0.17, 0.12), F.dunkel, { p: [x, 0.17, z], r: [Math.PI / 2, 0, 0] });
      }
      for (let y = 0.6; y < 4.5; y += 1.5) {
        for (const z of [0.75]) b.dazu(wurst(0.035, 1.9), F.creme, { p: [0, y, z], r: [0, 0, Math.PI / 2] });
        for (const x of [-1.05, 1.05]) b.dazu(wurst(0.035, 1.2), F.creme, { p: [x, y, 0.12], r: [Math.PI / 2, 0, 0] });
        b.dazu(wurst(0.03, 2.3), F.creme, { p: [0, y + 0.75, 0.75], r: [0, 0, 0.92] });
      }
      const streben = b.netz();
      add(streben, (h) => { streben.scale.y = Math.max(0.35, (h + 0.1) / 5.1); });
      for (const x of [-1.05, 1.05]) for (const z of [-0.5, 0.75]) {
        const m = new Bauer(0).dazu(zyl(0.05, 0.05, 1, 0.03, 10), F.orange, { p: [0, 0.5, 0] }).netz();
        m.position.set(x, 0.2, z);
        add(m, (h) => { m.scale.y = Math.max(0.3, h - 0.2 + (z > 0 ? 1.05 : 0)); });
      }
      const griff = new Bauer(0).dazu(wurst(0.035, 2.1), F.creme, { p: [0, 0, 0.75], r: [0, 0, Math.PI / 2] }).netz();
      add(griff, (h) => { griff.position.y = h + 1.0; });
      const p = new Bauer(0.01);
      for (let i = 0; i < 4; i++) p.dazu(kasten(2.0, 0.08, 0.32, 0.035), i % 2 ? F.holz : 0xa06436, { p: [0, -0.05, -0.36 + i * 0.33] });
      const bretter = p.netz();
      add(bretter, (h) => { bretter.position.y = Math.max(0.3, h); });
    } else if (stufe === 3) {
      const f = new Bauer(0.012);
      f.dazu(kasten(2.3, 0.5, 1.5, 0.16), F.gelb, { p: [0, 0.42, 0.2] });
      for (const x of [-0.8, 0.8]) for (const z of [-0.5, 0.9]) f.dazu(zyl(0.27, 0.27, 0.2, 0.06), F.dunkel, { p: [x, 0.27, z], r: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 5; i++) f.dazu(kasten(0.2, 0.36, 0.05, 0.02), F.dunkel, { p: [-0.9 + i * 0.45, 0.42, -0.57], r: [0, 0, 0.5] });
      add(f.netz(), () => {});
      const n = 5;
      for (let i = 0; i < n; i++) for (const s of [1, -1]) for (const z of [-0.35, 0.75]) {
        const a = new Bauer(0); a.dazu(wurst(0.05, 1.9), s > 0 ? F.stahl : F.navy, { r: [0, 0, Math.PI / 2] });
        const m = a.netz();
        add(m, (h) => { const e = Math.max(0.05, (h - 0.75) / n); const w = Math.asin(Math.min(0.95, e / 2)); m.rotation.z = s * w; m.position.set(0, 0.68 + e * (i + 0.5), z + s * 0.03); });
      }
      const k = new Bauer(0.01);
      k.dazu(kasten(2.2, 0.14, 1.6, 0.06), F.gelb, { p: [0, -0.07, 0.2] });
      for (const x of [-1.03, 1.03]) for (const z of [-0.5, 0.92]) k.dazu(wurst(0.035, 0.95), F.gelb, { p: [x, 0.5, z] });
      for (const y of [0.5, 0.98]) { for (const z of [0.92]) k.dazu(wurst(0.035, 2), F.gelb, { p: [0, y, z], r: [0, 0, Math.PI / 2] }); for (const x of [-1.03, 1.03]) k.dazu(wurst(0.035, 1.4), F.gelb, { p: [x, y, 0.2], r: [Math.PI / 2, 0, 0] }); }
      k.dazu(kasten(0.3, 0.36, 0.2, 0.06), F.navy, { p: [0.85, 0.95, 0.84] }); k.dazu(kugel(0.045, 8), F.rot, { p: [0.78, 1.15, 0.84] }); k.dazu(kugel(0.045, 8), F.gruen, { p: [0.92, 1.15, 0.84] });
      const korb = k.netz(); add(korb, (h) => { korb.position.y = Math.max(0.8, h); });
    } else if (stufe === 4) {
      const k = new Bauer(0.012);
      k.dazu(kasten(2.3, 0.16, 1.7, 0.07), F.holz, { p: [0, -0.08, 0.25] });
      k.dazu(kasten(2.4, 0.5, 0.1, 0.045), F.rot, { p: [0, 0.22, 1.1] });
      for (const x of [-1.14, 1.14]) k.dazu(kasten(0.1, 0.5, 1.7, 0.045), F.rot, { p: [x, 0.22, 0.25] });
      for (const x of [-1.12, 1.12]) for (const z of [-0.55, 1.08]) k.dazu(wurst(0.035, 0.9), F.weiss, { p: [x, 0.5, z] });
      k.dazu(wurst(0.045, 2.2), F.weiss, { p: [0, 1.0, 1.08], r: [0, 0, Math.PI / 2] });
      for (const x of [-1.12, 1.12]) k.dazu(wurst(0.045, 1.6), F.weiss, { p: [x, 1.0, 0.25], r: [Math.PI / 2, 0, 0] });
      for (const x of [-1.12, 1.12]) { const l = Math.hypot(1.12, 2.4); k.dazu(wurst(0.025, l), F.dunkel, { p: [x / 2, 2.2, 1.08 - 0.4], r: [0.3, 0, Math.atan2(x, 2.4)] }); }
      k.dazu(kugel(0.16), F.gelb, { p: [0, 3.45, 0.3] });
      const korb = k.netz(); add(korb, (h) => { korb.position.y = Math.max(0.18, h); korb.rotation.z = Math.sin(performance.now() * 0.0011) * 0.01; });
    }
    this.kran.visible = stufe === 4;
  }

  static muster(stufe: number) {
    const h = new Hoehengeraet(); h.bauen(stufe); for (const t of h.teile) t.mach(2.6);
    return h.gruppe;
  }

  /** nx, nz: Richtung vom Rumpf weg. */
  schritt(dt: number, stufe: number, h: number, x: number, z: number, nx: number, nz: number) {
    if (stufe !== this.stufe) { this.stufe = stufe; this.bauen(stufe); this.ort.set(x + nx * 0.2, 0, z + nz * 0.2); }
    if (stufe === 0) return;
    if (h > 0.05) {
      const f = 1 - Math.exp(-dt * 16);
      const vor = stufe === 1 ? -0.42 : 0.05; // Leiter vor dem Bauch, Plattformen unter den Füßen
      this.ort.x += (x + nx * vor - this.ort.x) * f; this.ort.z += (z + nz * vor - this.ort.z) * f;
      const ziel = Math.atan2(nx, nz);
      let d = ziel - this.winkel; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.winkel += d * f;
    }
    this.gruppe.position.copy(this.ort);
    this.gruppe.rotation.y = this.winkel;
    for (const t of this.teile) t.mach(h);
    if (stufe === 4) {
      const kx = this.ort.x + Math.sin(this.winkel) * 0.3, kz = this.ort.z + Math.cos(this.winkel) * 0.3;
      const dx = kx, dz = kz - 21, l = Math.hypot(dx, dz);
      this.ausleger.rotation.y = Math.atan2(-dz, dx);
      this.ausleger.scale.x = Math.max(0.6, (l + 0.6) / 21);
      const u = Math.max(0.18, h) + 3.4, oben = 19.2;
      this.seil.position.set(kx, (u + oben) / 2, kz); this.seil.scale.y = oben - u;
    }
  }
}
