import * as THREE from 'three';
import { Bauer, F, kugel, ring, rohr, wurst, zyl } from './knet';

const GELB = 0xf6be2c, DUNKELGELB = 0xdb9f1c, BART = 0xefe6d6, HAUT = 0xe8a67e;

/** Hinnerk, der kleine Dockmeister. Steht im Menü und kommentiert die Käufe. */
export class Dockmeister {
  private szene = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
  private koerper: THREE.Group; private kopf = new THREE.Group(); private armR = new THREE.Group(); private armL = new THREE.Group();
  private lider: THREE.Object3D[] = [];
  private uhr = 0; private freude = 0;

  constructor(umgebung: THREE.Texture | null) {
    this.szene.background = new THREE.Color(0x1d4a6b);
    this.szene.environment = umgebung; this.szene.environmentIntensity = 0.45;
    const s = new THREE.DirectionalLight(0xffe2b8, 3.2); s.position.set(2, 3, 3);
    const r = new THREE.DirectionalLight(0xff9c5c, 3); r.position.set(-3, 2, -3);
    this.szene.add(s, r, new THREE.HemisphereLight(0xcfe6ff, 0x7a5a48, 1.1));
    this.kamera.position.set(0, 1.25, 5.6); this.kamera.lookAt(0, 1.02, 0);
    const g = (this.koerper = new THREE.Group());
    const n = (f: (b: Bauer) => void) => { const b = new Bauer(0.006); f(b); const m = b.netz(undefined, false); m.receiveShadow = false; return m; };
    // Stiefel, Mantel
    g.add(n((b) => {
      for (const s of [1, -1]) { b.dazu(zyl(0.17, 0.17, 0.35, 0.05), F.navy, { p: [s * 0.22, 0.2, 0] }); b.dazu(kugel(0.2, 14), F.navy, { p: [s * 0.23, 0.11, 0.1], s: [0.95, 0.6, 1.35] }); b.dazu(ring(0.17, 0.035, undefined, 16), F.creme, { p: [s * 0.22, 0.37, 0], r: [Math.PI / 2, 0, 0] }); }
      b.dazu(zyl(0.3, 0.6, 0.95, 0.12, 24), GELB, { p: [0, 0.82, 0] });
      b.dazu(ring(0.57, 0.05, undefined, 26), DUNKELGELB, { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 3; i++) b.dazu(kugel(0.045, 10), F.holz, { p: [0.0, 0.62 + i * 0.2, 0.56 - i * 0.095], s: [1, 1, 0.6] });
      for (const s of [1, -1]) b.dazu(wurst(0.035, 0.18), DUNKELGELB, { p: [s * 0.3, 0.62, 0.45], r: [0, 0, Math.PI / 2 + s * 0.15] });
    }));
    // Kopf mit Bart und Südwester
    this.kopf.position.set(0, 1.42, 0);
    this.kopf.add(n((b) => {
      b.dazu(kugel(0.35, 20), HAUT, { s: [1, 0.95, 0.95] });
      b.dazu(kugel(0.105, 14), 0xe08a68, { p: [0, 0.0, 0.36], s: [1.05, 0.9, 1] });
      for (const s of [1, -1]) {
        b.dazu(kugel(0.07, 10), 0xe58f70, { p: [s * 0.2, -0.03, 0.27], s: [1, 0.8, 0.5] });
        b.dazu(kugel(0.045, 12), F.weiss, { p: [s * 0.125, 0.1, 0.305] });
        b.dazu(kugel(0.028, 10), F.dunkel, { p: [s * 0.122, 0.1, 0.34] });
        b.dazu(wurst(0.027, 0.09), BART, { p: [s * 0.13, 0.19, 0.31], r: [0, 0, Math.PI / 2 - s * 0.22] });
      }
      // Bart aus vielen Knetlocken
      for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - r; i++) {
        const w = ((i - (8 - r) / 2) / (9 - r)) * (2.5 - r * 0.35), R = 0.33 - r * 0.015;
        b.dazu(kugel(0.1 - r * 0.004, 10), (i + r) % 3 ? BART : 0xdfd3bf, { p: [Math.sin(w) * R, -0.13 - r * 0.115 - Math.cos(w) * 0.06, Math.cos(w) * R * 0.86 + 0.05] });
      }
      for (const s of [1, -1]) b.dazu(kugel(0.1, 12), BART, { p: [s * 0.09, -0.09, 0.36], s: [1.25, 0.6, 0.7], r: [0, 0, -s * 0.35] });
      b.dazu(kugel(0.37, 20), GELB, { p: [0, 0.2, -0.02], s: [1, 0.72, 1] });
      b.dazu(zyl(0.42, 0.56, 0.09, 0.04, 26), GELB, { p: [0, 0.2, -0.06], r: [-0.17, 0, 0] });
      b.dazu(ring(0.39, 0.03, undefined, 24), DUNKELGELB, { p: [0, 0.27, -0.05], r: [Math.PI / 2 - 0.17, 0, 0] });
    }));
    for (const s of [1, -1]) { const l = n((b) => b.dazu(kugel(0.05, 10), HAUT, { p: [s * 0.125, 0.1, 0.308] })); this.lider.push(l); this.kopf.add(l); }
    g.add(this.kopf);
    // Arme: rechts winkt, links hält den Kaffeebecher
    for (const [arm, s] of [[this.armR, 1], [this.armL, -1]] as const) {
      arm.position.set(s * 0.33, 1.12, 0);
      arm.add(n((b) => {
        b.dazu(rohr([[0, 0, 0], [s * 0.16, -0.17, 0.03], [s * 0.2, -0.34, 0.14]], 0.11, 10, 12), GELB);
        b.dazu(ring(0.11, 0.03, undefined, 14), DUNKELGELB, { p: [s * 0.2, -0.35, 0.15], r: [1.0, 0, 0] });
        b.dazu(kugel(0.1, 12), F.orange, { p: [s * 0.2, -0.42, 0.2] }); b.dazu(wurst(0.035, 0.05), F.orange, { p: [s * 0.12, -0.38, 0.24], r: [0.5, 0, s * 0.6] });
        if (s < 0) { b.dazu(zyl(0.09, 0.08, 0.17, 0.02), F.rot, { p: [-0.2, -0.36, 0.33] }); b.dazu(ring(0.05, 0.018, undefined, 12), F.rot, { p: [-0.1, -0.36, 0.33] }); b.dazu(zyl(0.075, 0.075, 0.02, 0.008), F.dunkelholz, { p: [-0.2, -0.275, 0.33] }); }
      }));
      g.add(arm);
    }
    this.szene.add(g);
    const boden = n((b) => b.dazu(zyl(0.95, 1.0, 0.12, 0.05, 30), F.stein, { p: [0, -0.06, 0] }));
    this.szene.add(boden);
  }

  freuen() { this.freude = 1; }

  /** Zeichnet die Figur in eine Ecke der Hauptleinwand und kopiert sie ins Menü. */
  zeichnen(r: THREE.WebGLRenderer, ziel: HTMLCanvasElement, dt: number) {
    this.uhr += dt; this.freude = Math.max(0, this.freude - dt * 0.6);
    const t = this.uhr, f = this.freude;
    this.koerper.scale.set(1 - Math.sin(t * 1.8) * 0.008, 1 + Math.sin(t * 1.8) * 0.012, 1);
    this.koerper.position.y = f > 0 ? Math.abs(Math.sin(f * 9)) * 0.12 : 0;
    this.koerper.rotation.y = Math.sin(t * 0.5) * 0.14;
    this.kopf.rotation.set(Math.sin(t * 0.9) * 0.04, Math.sin(t * 0.37) * 0.2, Math.sin(t * 0.7) * 0.04);
    this.armR.rotation.set(0, 0, 0.15 + Math.sin(t * 0.9) * 0.05 + f * (2.1 + Math.sin(t * 13) * 0.35));
    this.armL.rotation.x = -0.25 - Math.max(0, Math.sin(t * 0.4) - 0.85) * 3;
    const blinzelt = t % 3.7 < 0.14;
    this.lider.forEach((l) => { l.visible = blinzelt; });
    const b = Math.min(ziel.width, r.domElement.width), h = Math.min(ziel.height, r.domElement.height), pr = r.getPixelRatio();
    if (!b || !h) return;
    this.kamera.aspect = b / h; this.kamera.updateProjectionMatrix();
    const sch = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    r.setViewport(0, 0, b / pr, h / pr); r.setScissor(0, 0, b / pr, h / pr); r.setScissorTest(true);
    r.clear(); r.render(this.szene, this.kamera);
    r.setScissorTest(false);
    ziel.getContext('2d')!.drawImage(r.domElement, 0, r.domElement.height - h, b, h, 0, 0, ziel.width, ziel.height);
    r.setViewport(0, 0, r.domElement.width / pr, r.domElement.height / pr);
    r.shadowMap.needsUpdate = sch;
  }
}
