import * as THREE from 'three';
import { WERKZEUGE } from '../logik/balance';
import { Bauer, F, kasten, kugel, lampenMaterial, ring, rohr, wurst, zyl } from './knet';

interface Geraet { gruppe: THREE.Group; spitze: number; beidhaendig: number | null; dreh?: THREE.Object3D; leucht?: THREE.Object3D }

const HAND = 0xf07f3c, HAND2 = 0xe06c2c, BUND = F.creme, AERMEL = 0xf3bd2f;

/** Handschuhe und Werkzeug vor der Kamera, mit Schwung, Zug und Rückstoß. */
export class Haende {
  gruppe = new THREE.Group();
  private rechts = new THREE.Group();
  private linksFrei: THREE.Object3D;
  private linksGriff: THREE.Object3D;
  private geraete: Geraet[] = [];
  private strahl: THREE.Mesh; private strahlKern: THREE.Mesh; private glut: THREE.Mesh;
  private mStrahl = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.5 });
  private mKern = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  private werkzeug = -1;
  private uhr = 0; private an = 0; private stoss = 0; private stossV = 0; private wechsel = 1;
  private schwungX = 0; private schwungY = 0; private vx = 0; private vy = 0;
  /** Zugnummer, damit der Ton zu jedem Zug genau einmal kratzt. */
  zug = 0;

  constructor(szene: THREE.Scene, private kamera: THREE.PerspectiveCamera) {
    szene.add(this.gruppe);
    this.gruppe.add(this.rechts);
    const faust = this.faust(1);
    this.rechts.add(faust);
    this.linksGriff = this.faust(-1);
    this.rechts.add(this.linksGriff);
    this.linksFrei = this.offeneHand();
    this.gruppe.add(this.linksFrei);
    this.geraeteBauen();
    const zylinder = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
    this.strahl = new THREE.Mesh(zylinder, this.mStrahl);
    this.strahlKern = new THREE.Mesh(zylinder, this.mKern);
    this.glut = new THREE.Mesh(kugel(1, 12), this.mKern);
    this.gruppe.add(this.strahl, this.strahlKern, this.glut);
  }

  /** Faust um einen Griff entlang der Z-Achse. */
  private faust(s: number) {
    const b = new Bauer(0.0015);
    b.dazu(kugel(0.085, 18), HAND, { p: [s * 0.045, -0.012, 0.0], s: [0.8, 0.95, 1.12] });
    for (let i = 0; i < 4; i++) b.dazu(ring(0.053, 0.027 - (i === 3 ? 0.004 : 0), Math.PI * 1.25, 14), i % 2 ? HAND : HAND2, { p: [0, 0, -0.068 + i * 0.044], r: [0, 0, s > 0 ? 0.5 : Math.PI * 1.25 - 0.0] });
    b.dazu(wurst(0.028, 0.07), HAND2, { p: [-s * 0.015, 0.058, -0.045], r: [Math.PI / 2, 0, s * 0.35] });
    // Bündchen und Ärmel laufen nach unten außen aus dem Bild
    const r: [number, number, number] = [0.95, s * 0.55, 0];
    const o = (d: number): [number, number, number] => [s * (0.055 + d * 0.42), -0.035 - d * 0.62, 0.045 + d * 0.66];
    b.dazu(ring(0.066, 0.026, undefined, 18), BUND, { p: o(0.06), r: [-0.72, s * 0.35, 0] });
    b.dazu(ring(0.07, 0.026, undefined, 18), BUND, { p: o(0.1), r: [-0.72, s * 0.35, 0] });
    b.dazu(rohr([o(0.12), o(0.3), o(0.6), o(1)], 0.088, 12, 16), AERMEL);
    b.dazu(ring(0.09, 0.02, undefined, 18), 0xd99e1e, { p: o(0.15), r: [-0.72, s * 0.35, 0] });
    void r;
    const m = b.netz(undefined, false);
    m.receiveShadow = false;
    return m;
  }

  private offeneHand() {
    const b = new Bauer(0.0015);
    b.dazu(kugel(0.09, 18), HAND, { s: [0.95, 0.55, 1.05] });
    for (let i = 0; i < 4; i++) {
      const x = -0.062 + i * 0.041, l = [0.055, 0.075, 0.07, 0.05][i];
      b.dazu(wurst(0.026, l), i % 2 ? HAND : HAND2, { p: [x * 1.15, 0.012, -0.115 - l * 0.3], r: [Math.PI / 2 - 0.25, 0, -x * 2.2] });
    }
    b.dazu(wurst(0.027, 0.055), HAND2, { p: [0.095, 0.01, -0.03], r: [Math.PI / 2, 0, -0.85] });
    for (const d of [0.095, 0.135]) b.dazu(ring(0.064, 0.026, undefined, 18), BUND, { p: [-d * 0.2, -d * 0.35, d], r: [-0.3, -0.2, 0] });
    b.dazu(rohr([[-0.03, -0.055, 0.15], [-0.07, -0.13, 0.3], [-0.16, -0.3, 0.55]], 0.086, 10, 16), AERMEL);
    b.dazu(ring(0.088, 0.02, undefined, 18), 0xd99e1e, { p: [-0.035, -0.06, 0.17], r: [-0.4, -0.2, 0] });
    const m = b.netz(undefined, false);
    m.receiveShadow = false;
    return m;
  }

  private geraeteBauen() {
    const neu = (spitze: number, beid: number | null, f: (b: Bauer, l: Bauer) => void, dreh?: THREE.Object3D, leuchtet = false): void => {
      const g = new THREE.Group(), b = new Bauer(0.001), l = new Bauer(0);
      f(b, l);
      const m = b.netz(undefined, false); m.receiveShadow = false;
      g.add(m);
      let leucht: THREE.Object3D | undefined;
      if (leuchtet) { leucht = l.netz(lampenMaterial, false); g.add(leucht); }
      if (dreh) g.add(dreh);
      g.visible = false;
      this.rechts.add(g);
      this.geraete.push({ gruppe: g, spitze, beidhaendig: beid, dreh, leucht });
    };
    const R: [number, number, number] = [Math.PI / 2, 0, 0];
    // Löffel
    neu(0.5, null, (b) => {
      b.dazu(wurst(0.018, 0.46), F.stahl, { p: [0, 0, -0.14], r: R });
      b.dazu(kugel(0.026, 10), F.stahl, { p: [0, 0, 0.12], s: [1.2, 0.6, 1.6] });
      b.dazu(kugel(0.07, 18), F.stahl, { p: [0, 0.0, -0.45], s: [0.85, 0.3, 1.3] });
      b.dazu(kugel(0.056, 16), 0x7d878d, { p: [0, 0.013, -0.45], s: [0.85, 0.24, 1.3] });
    });
    // Spachtel
    neu(0.5, null, (b) => {
      b.dazu(wurst(0.034, 0.2), F.holz, { p: [0, 0, 0.0], r: R });
      b.dazu(ring(0.034, 0.01, undefined, 14), F.gelb, { p: [0, 0, -0.12] });
      b.dazu(wurst(0.018, 0.1), F.stahl, { p: [0, 0, -0.19], r: R });
      b.dazu(zyl(0.13, 0.05, 0.2, 0.012, 4), F.stahl, { p: [0, 0, -0.35], r: [-Math.PI / 2, Math.PI / 4, 0], s: [1, 1, 1] });
    });
    // flacher Kopf für Spachtel: das Prisma wird zum Blatt gedrückt
    this.geraete[1].gruppe.children[0].scale.y = 0.6;
    // Breitschaber
    neu(0.56, 0.14, (b) => {
      b.dazu(wurst(0.032, 0.46), F.holz, { p: [0, 0, 0.0], r: R });
      b.dazu(kugel(0.045, 12), F.rot, { p: [0, 0, 0.25] });
      b.dazu(wurst(0.045, 0.2), F.dunkel, { p: [0, 0, -0.32], r: [0, 0, Math.PI / 2] });
      b.dazu(kasten(0.46, 0.022, 0.2, 0.01), F.stahl, { p: [0, -0.005, -0.44] });
      b.dazu(kasten(0.47, 0.014, 0.05, 0.006), F.weiss, { p: [0, -0.006, -0.54] });
    });
    // Drahtbürste
    neu(0.46, null, (b) => {
      b.dazu(kasten(0.085, 0.05, 0.3, 0.024), F.rot, { p: [0, 0, 0.0] });
      b.dazu(kasten(0.13, 0.06, 0.3, 0.028), F.rot, { p: [0, 0, -0.29] });
      for (let i = 0; i < 9; i++) for (let k = 0; k < 5; k++) b.dazu(wurst(0.0075, 0.065, 5), k % 2 ? F.gelb : 0xd8a13a, { p: [-0.045 + k * 0.0225, -0.062, -0.42 + i * 0.032], r: [Math.sin(i * 3 + k) * 0.22, 0, Math.cos(i * 2 + k * 3) * 0.22] });
    });
    // Hochdrucklanze
    neu(0.78, 0.27, (b) => {
      b.dazu(kasten(0.075, 0.13, 0.26, 0.034), F.blau, { p: [0, 0.03, -0.02] });
      b.dazu(wurst(0.034, 0.12), F.dunkel, { p: [0, 0, 0.05], r: R });
      b.dazu(wurst(0.02, 0.56), F.stahl, { p: [0, 0.04, -0.4], r: R });
      b.dazu(wurst(0.034, 0.15), F.dunkel, { p: [0, 0.035, -0.28], r: R });
      b.dazu(zyl(0.03, 0.045, 0.1, 0.015), F.gelb, { p: [0, 0.04, -0.72], r: [-Math.PI / 2, 0, 0] });
      b.dazu(kugel(0.042, 12), F.creme, { p: [0, 0.115, 0.02], s: [1, 0.7, 1] });
      b.dazu(rohr([[0, 0, 0.12], [0.03, -0.12, 0.24], [0.02, -0.4, 0.26], [0.1, -0.7, 0.3]], 0.022), F.dunkel);
    });
    // Trockeneis
    neu(0.62, 0.2, (b) => {
      b.dazu(kugel(0.13, 18), F.weiss, { p: [0, 0.09, 0.02], s: [0.95, 0.9, 1.3] });
      for (let i = 0; i < 3; i++) b.dazu(ring(0.125 - Math.abs(i - 1) * 0.012, 0.014, undefined, 18), F.tuerkis, { p: [0, 0.09, -0.07 + i * 0.09] });
      b.dazu(wurst(0.042, 0.26), F.navy, { p: [0, 0.03, -0.24], r: R });
      b.dazu(zyl(0.105, 0.045, 0.22, 0.02), F.tuerkis, { p: [0, 0.03, -0.49], r: [-Math.PI / 2, 0, 0] });
      b.dazu(ring(0.1, 0.02, undefined, 18), F.weiss, { p: [0, 0.03, -0.6] });
      for (let i = 0; i < 9; i++) b.dazu(kugel(0.018 + (i % 3) * 0.006, 8), 0xe9fbff, { p: [Math.cos(i * 0.7) * 0.1, 0.03 + Math.sin(i * 0.7) * 0.1, -0.6 - (i % 2) * 0.012] });
      b.dazu(rohr([[0, 0.1, 0.18], [0.06, -0.1, 0.3], [0.1, -0.6, 0.35]], 0.032), F.gelb);
    });
    // Schallhammer
    neu(0.62, 0.24, (b, l) => {
      b.dazu(wurst(0.036, 0.62), F.holz, { p: [0, 0, -0.12], r: R });
      b.dazu(kugel(0.05, 12), F.gelb, { p: [0, 0, 0.23] });
      b.dazu(zyl(0.15, 0.15, 0.24, 0.05, 22), F.lila, { p: [0, 0.02, -0.5], r: R });
      b.dazu(ring(0.15, 0.028, undefined, 22), F.navy, { p: [0, 0.02, -0.42] });
      b.dazu(ring(0.15, 0.028, undefined, 22), F.navy, { p: [0, 0.02, -0.57] });
      b.dazu(zyl(0.14, 0.09, 0.09, 0.03, 22), F.gelb, { p: [0, 0.02, -0.65], r: [-Math.PI / 2, 0, 0] });
      for (let i = 0; i < 3; i++) l.dazu(ring(0.115 - i * 0.034, 0.011, undefined, 20), 0xffe08a, { p: [0, 0.02, -0.702] });
      for (let i = 0; i < 4; i++) l.dazu(kugel(0.018, 8), 0x9ff0d8, { p: [Math.cos(i * 0.5 + 0.8) * 0.155, 0.02 + Math.sin(i * 0.5 + 0.8) * 0.155, -0.495] });
    }, undefined, true);
    // Laser
    neu(0.66, 0.2, (b, l) => {
      b.dazu(kugel(0.12, 18), F.rot, { p: [0, 0.075, -0.02], s: [0.85, 0.85, 1.6] });
      b.dazu(wurst(0.036, 0.1), F.dunkel, { p: [0, 0, 0.05], r: R });
      b.dazu(kugel(0.05, 12), F.weiss, { p: [0, 0.19, -0.04], s: [0.5, 0.8, 1.7] });
      b.dazu(wurst(0.045, 0.3), F.weiss, { p: [0, 0.06, -0.34], r: R });
      for (let i = 0; i < 4; i++) l.dazu(ring(0.066 - i * 0.004, 0.017, undefined, 18), 0xff8a5a, { p: [0, 0.06, -0.26 - i * 0.075] });
      b.dazu(zyl(0.075, 0.05, 0.08, 0.02), F.navy, { p: [0, 0.06, -0.58], r: [-Math.PI / 2, 0, 0] });
      l.dazu(kugel(0.046, 12), 0xffd0b0, { p: [0, 0.06, -0.62], s: [1, 1, 0.5] });
      l.dazu(kugel(0.02, 8), 0x9ff0a0, { p: [0.1, 0.1, 0.02] });
    }, undefined, true);
  }

  muster(i: number) { const g = this.geraete[i].gruppe.clone(); g.visible = true; return g; }

  /** Rückstoß nach einem Treffer. */
  treffer() { this.stossV += [1.1, 1.4, 2.0, 0.7, 2.4, 3.4, 7.5, 0.5][this.werkzeug] ?? 1; }

  /**
   * fortschritt: 0..1 bis zum nächsten Treffer; abstand: Meter zum Ziel oder -1.
   * Liefert true, wenn gerade ein neuer Zug begonnen hat.
   */
  schritt(dt: number, w: number, kratzt: boolean, trifft: boolean, fortschritt: number, abstand: number, lauf: number, dx: number, dy: number): boolean {
    this.uhr += dt;
    if (w !== this.werkzeug) {
      this.wechsel = 0; this.werkzeug = w;
      this.geraete.forEach((g, i) => { g.gruppe.visible = i === w; });
      const g = this.geraete[w];
      this.linksGriff.visible = g.beidhaendig !== null;
      this.linksFrei.visible = g.beidhaendig === null;
      if (g.beidhaendig !== null) this.linksGriff.position.set(0, [0, 0, 0, 0, 0.035, 0.03, 0, 0.06][w], -g.beidhaendig);
    }
    this.wechsel = Math.min(1, this.wechsel + dt * 2.6);
    this.an += ((kratzt ? 1 : 0) - this.an) * (1 - Math.exp(-dt * 12));
    // Federn für Schwung und Rückstoß
    const d2 = Math.min(dt, 0.033);
    this.vx += (-dx * 5 - this.schwungX * 90 - this.vx * 13) * d2; this.schwungX += this.vx * d2;
    this.vy += (dy * 5 - this.schwungY * 90 - this.vy * 13) * d2; this.schwungY += this.vy * d2;
    this.schwungX = Math.max(-0.12, Math.min(0.12, this.schwungX)); this.schwungY = Math.max(-0.1, Math.min(0.1, this.schwungY));
    this.stossV += (-this.stoss * 260 - this.stossV * 20) * d2; this.stoss = Math.min(0.3, this.stoss + this.stossV * d2);

    const t = this.uhr, a = this.an, breit = this.kamera.aspect;
    const gehen = Math.min(1, lauf), wippX = Math.cos(t * 5.2) * 0.012 * gehen, wippY = -Math.abs(Math.sin(t * 5.2)) * 0.02 * gehen + Math.sin(t * 1.5) * 0.004;
    const zuege = WERKZEUGE[w].zuege, zz = fortschritt * zuege, zp = zz % 1, zugJetzt = Math.floor(zz);
    let px = 0, py = 0, pz = 0, rx = 0, rz = 0;
    const eile = Math.sin(zp * Math.PI * 2);
    let neuerZug = false;
    if (kratzt) {
      if (w <= 2) {
        // Schaben: ausholen, vorschieben, abziehen
        const schub = zp < 0.45 ? zp / 0.45 : 1 - (zp - 0.45) / 0.55, e = schub * schub * (3 - 2 * schub);
        pz = -0.17 * e; px = -0.05 * e + (zugJetzt % 2 ? 0.03 : -0.02); py = 0.055 * e; rx = -0.2 * e + 0.08; rz = (zugJetzt % 2 ? 1 : -1) * 0.12 * e;
      } else if (w === 3) {
        px = Math.sin(t * 26) * 0.075; py = Math.cos(t * 26) * 0.03; pz = -0.08; rx = -0.12; rz = Math.sin(t * 26 + 1) * 0.12;
      } else if (w === 6) {
        const hol = Math.min(1, fortschritt / 0.8), hau = Math.max(0, (fortschritt - 0.86) / 0.14);
        rx = 0.75 * hol * hol - 1.15 * hau * hau; py = 0.12 * hol - 0.1 * hau; pz = 0.12 * hol - 0.42 * hau; rz = -0.15 * hol;
        px = Math.sin(t * 60) * 0.004 * hol;
      } else {
        const r = w === 7 ? 0.0016 : 0.005;
        px = Math.sin(t * 71) * r; py = Math.cos(t * 83) * r; pz = 0.03 + Math.sin(t * 57) * r;
      }
      if (w <= 3) { const takt = w === 3 ? Math.floor(t * 8.3) : zugJetzt; if (takt !== this.zug) { this.zug = takt; neuerZug = true; } }
    }
    void eile;
    const rein = 1 - (1 - this.wechsel) ** 2;
    const seite = 0.27 + Math.max(0, breit - 1.4) * 0.075;
    this.rechts.position.set(seite - a * 0.07 + px * a + wippX + this.schwungX, -0.275 + a * 0.045 + py * a + wippY + this.schwungY - (1 - rein) * 0.5, -0.74 + pz * a + this.stoss * 0.55);
    // Werkzeug zeigt zur Bildmitte
    const zielX = 0, zielY = 0.0, zielZ = -2.1;
    const p = this.rechts.position;
    const gier = Math.atan2(-(zielX - p.x), -(zielZ - p.z)), nick = Math.atan2(zielY - p.y, Math.hypot(zielX - p.x, zielZ - p.z));
    this.rechts.rotation.set(nick * (0.85 + a * 0.35) + rx * a + this.stoss * 0.9 + (1 - rein) * 0.8, gier * (0.8 + a * 0.3), rz * a - this.schwungX * 1.5, 'YXZ');

    const lx = -seite - 0.03 + this.schwungX, ruhig = Math.sin(t * 1.3) * 0.006;
    this.linksFrei.position.set(lx + a * 0.07 - wippX, -0.3 + a * 0.09 + ruhig + wippY * 0.8 + this.schwungY, -0.7 - a * 0.1 + this.stoss * 0.15);
    this.linksFrei.rotation.set(0.35 + a * 0.55, -0.35 + a * 0.1, 0.25 - a * 0.2 - this.schwungX);

    // Strahl
    const strahlt = kratzt && w >= 4 && w !== 6;
    this.strahl.visible = this.strahlKern.visible = strahlt;
    this.glut.visible = strahlt && w === 7;
    if (strahlt) {
      const g = this.geraete[w];
      const duese = new THREE.Vector3(0, w === 4 ? 0.04 : w === 5 ? 0.03 : 0.06, -g.spitze).applyQuaternion(this.rechts.quaternion).add(p);
      // Sichtfeld der Handkamera ist enger: Ziel auf die Bildmitte legen
      const ende = new THREE.Vector3(0, 0, -(abstand > 0 ? Math.max(1.6, abstand) : 4.5));
      const l = duese.distanceTo(ende), flack = 1 + Math.sin(t * 90) * 0.12;
      for (const [m, r] of [[this.strahl, w === 4 ? 0.03 : w === 5 ? 0.075 : 0.022], [this.strahlKern, w === 4 ? 0.013 : w === 5 ? 0.03 : 0.007]] as const) {
        m.position.copy(duese); m.lookAt(ende); m.rotateY(Math.PI); m.scale.set(r * flack, r * flack, l);
      }
      this.mStrahl.color.setHex([0, 0, 0, 0, 0x9fdcf0, 0xe4f8ff, 0, 0xff5a30][w]);
      this.mStrahl.opacity = [0, 0, 0, 0, 0.42, 0.3 + Math.sin(t * 40) * 0.1, 0, 0.45][w];
      this.mKern.color.setHex(w === 7 ? 0xfff0d8 : 0xffffff);
      this.mKern.opacity = w === 7 ? 1 : 0.6;
      this.glut.position.copy(ende); this.glut.scale.setScalar((trifft ? 0.035 : 0.012) * flack);
    }
    const lt = this.geraete[w].leucht;
    if (lt) lt.scale.setScalar(1);
    return neuerZug;
  }
}
