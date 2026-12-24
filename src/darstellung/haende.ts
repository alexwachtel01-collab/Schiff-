import * as THREE from 'three';
import { WERKZEUGE } from '../logik/balance';
import { Bauer, F, kasten, knet, kugel, lampenMaterial, ring, rohr, wurst, zyl } from './knet';

type V3 = [number, number, number];
/**
 * Ein Werkzeug zeigt im Modell nach -z. `punkt` ist die Stelle, die die Pocke berührt (oder die Düse),
 * `haltung` sind Drehung zur Mitte, Neigung und Rolle, `tiefe` der Abstand des Berührpunkts vor der Kamera,
 * `luft` der Versatz der Düse vom Ziel bei Geräten, die sprühen statt berühren.
 */
interface Geraet { gruppe: THREE.Group; punkt: THREE.Vector3; links: V3 | null; haltung: V3; tiefe: number; luft: V3; leucht?: THREE.Object3D; dreht?: THREE.Object3D }

const HAND = 0xf2813d, HAND_HELL = 0xf8965a, HAND_TIEF = 0xdb6829, BUND = 0xfbeeda, AERMEL = 0xf6bd35, MESSING = 0xe0a83c, BLECH = 0xc3ccd0;
const sanft = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const ZIELTIEFE = 1;

/** Hände und Werkzeug vor der Kamera. Die Spitze folgt der anvisierten Pocke, der Arm hängt an der Schulter. */
export class Haende {
  gruppe = new THREE.Group();
  private rechts = new THREE.Group();
  private faustL: THREE.Object3D; private offenL: THREE.Object3D;
  private armR: THREE.Object3D; private armL: THREE.Object3D;
  private geraete: Geraet[] = [];
  private glanz = knet({ roughness: 0.3, koernung: 0.6, delle: 0.35 });
  private strahl: THREE.Mesh; private strahlKern: THREE.Mesh; private glut: THREE.Mesh; private wendel: THREE.Mesh;
  private mStrahl = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.5 });
  private mKern = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  private mWendel = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.8 });
  private werkzeug = -1;
  private uhr = 0; private an = 0; private stoss = 0; private stossV = 0; private wechsel = 1;
  private schwungX = 0; private schwungY = 0; private vx = 0; private vy = 0;
  private ziel = new THREE.Vector3(0.14, -0.16, -ZIELTIEFE);
  /** Zugnummer, damit der Ton zu jedem Zug genau einmal kratzt. */
  private zug = 0;
  private vorher = 0; private saust = false;

  constructor(szene: THREE.Scene, private kamera: THREE.PerspectiveCamera) {
    this.glanz.envMapIntensity = 1.3;
    szene.add(this.gruppe);
    this.faustL = this.faust(-1);
    this.offenL = this.offeneHand();
    this.armR = this.arm(); this.armL = this.arm();
    this.rechts.add(this.faust(1), this.faustL);
    this.gruppe.add(this.rechts, this.offenL, this.armR, this.armL);
    this.geraeteBauen();
    const zylinder = new THREE.CylinderGeometry(1, 0.55, 1, 14, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    this.strahl = new THREE.Mesh(zylinder, this.mStrahl);
    this.strahlKern = new THREE.Mesh(zylinder, this.mKern);
    this.glut = new THREE.Mesh(kugel(1, 12), this.mKern);
    const w: V3[] = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60; w.push([Math.cos(t * 31) * (0.6 + t * 0.4), Math.sin(t * 31) * (0.6 + t * 0.4), t]); }
    this.wendel = new THREE.Mesh(rohr(w, 0.09, 120, 4), this.mWendel);
    this.gruppe.add(this.strahl, this.strahlKern, this.glut, this.wendel);
  }

  /** Geschlossene Hand um einen Griff entlang der Z-Achse, Knöchel oben. */
  private faust(s: number) {
    const b = new Bauer(0.0008), bogen = 3.5, dreh = s > 0 ? -0.55 : Math.PI + 0.55 - bogen;
    // Handrücken und Ballen
    b.dazu(kugel(1, 20), HAND, { p: [s * 0.043, 0.004, 0.012], s: [0.034, 0.05, 0.088] });
    b.dazu(kugel(1, 18), HAND, { p: [s * 0.022, -0.012, 0.075], s: [0.05, 0.048, 0.05] });
    for (let i = 0; i < 4; i++) {
      const z = -0.058 + i * 0.039, r = [0.0185, 0.0205, 0.02, 0.017][i], R = 0.045;
      b.dazu(ring(R, r, bogen, 16), i % 2 ? HAND : HAND_HELL, { p: [0, 0, z], r: [0, 0, dreh] });
      const e = s > 0 ? dreh + bogen : dreh, a = s > 0 ? dreh + 1.0 : dreh + bogen - 1.0;
      b.dazu(kugel(r, 10), HAND_TIEF, { p: [Math.cos(e) * R, Math.sin(e) * R, z] });
      b.dazu(kugel(r * 1.12, 10), HAND, { p: [Math.cos(a) * R * 1.06, Math.sin(a) * R * 1.06, z] });
    }
    b.dazu(rohr([[s * 0.01, 0.03, 0.088], [-s * 0.034, 0.042, 0.05], [-s * 0.046, 0.04, 0.0], [-s * 0.04, 0.047, -0.04]], 0.0205, 14, 10), HAND_HELL);
    b.dazu(kugel(0.022, 10), HAND_TIEF, { p: [-s * 0.04, 0.047, -0.042] });
    return b.netz(undefined, false);
  }

  /** Offene linke Hand, stützt sich beim Arbeiten an der Bordwand ab. Finger zeigen nach -z. */
  private offeneHand() {
    const b = new Bauer(0.0008);
    b.dazu(kugel(1, 20), HAND, { p: [0, 0, 0.01], s: [0.066, 0.034, 0.07] });
    b.dazu(kugel(1, 16), HAND, { p: [0.004, 0, 0.065], s: [0.046, 0.034, 0.045] });
    for (let i = 0; i < 4; i++) {
      const x = -0.05 + i * 0.034, l = [0.075, 0.1, 0.105, 0.085][i], f = (x + 0.004) * 1.1;
      b.dazu(rohr([[x, 0.004, -0.03], [x + f * 0.35, 0.02, -0.06 - l * 0.35], [x + f * 0.9, 0.004, -0.06 - l]], 0.0185, 12, 10), i % 2 ? HAND_HELL : HAND);
      b.dazu(kugel(0.0188, 10), HAND_TIEF, { p: [x + f * 0.9, 0.004, -0.06 - l] });
      b.dazu(kugel(0.021, 10), HAND, { p: [x, 0.014, -0.035] });
    }
    b.dazu(rohr([[0.045, -0.004, 0.05], [0.085, 0.006, 0.02], [0.108, 0.002, -0.028]], 0.021, 10, 10), HAND_HELL);
    b.dazu(kugel(0.0212, 10), HAND_TIEF, { p: [0.108, 0.002, -0.028] });
    return b.netz(undefined, false);
  }

  /** Bündchen und Ärmel, laufen vom Handgelenk (Ursprung) nach +z zur Schulter. */
  private arm() {
    const b = new Bauer(0.001);
    b.dazu(ring(0.04, 0.02, undefined, 20), BUND, { p: [0, 0, 0.0] });
    b.dazu(ring(0.046, 0.022, undefined, 20), F.petrol, { p: [0, 0, 0.03] });
    b.dazu(ring(0.05, 0.022, undefined, 20), BUND, { p: [0, 0, 0.06] });
    b.dazu(ring(0.06, 0.017, undefined, 20), 0xdc9c22, { p: [0, 0, 0.092] });
    b.dazu(zyl(0.1, 0.064, 0.85, 0.01, 20), AERMEL, { p: [0, 0, 0.52], r: [Math.PI / 2, 0, 0] });
    // Falten und ein Knopf
    for (const [z, r] of [[0.19, 0.069], [0.31, 0.075], [0.46, 0.082]]) b.dazu(ring(r, 0.008, undefined, 20), 0xe9ab28, { p: [0, 0, z], r: [0.12, 0.1, 0] });
    b.dazu(zyl(0.014, 0.014, 0.01, 0.003, 10), BUND, { p: [0, 0.069, 0.135] });
    return b.netz(undefined, false);
  }

  private geraeteBauen() {
    const neu = (o: Omit<Geraet, 'gruppe' | 'leucht' | 'dreht' | 'punkt'> & { punkt: V3 }, f: (b: Bauer, m: Bauer, l: Bauer, d: Bauer, schlauch: Bauer) => void) => {
      const g = new THREE.Group(), b = new Bauer(0.0006), m = new Bauer(0), l = new Bauer(0), d = new Bauer(0), sl = new Bauer(0);
      f(b, m, l, d, sl);
      const e: Geraet = { ...o, punkt: new THREE.Vector3(...o.punkt), gruppe: g };
      if (!b.leer) g.add(b.netz(undefined, false));
      if (!m.leer) g.add(m.netz(this.glanz, false));
      if (!l.leer) g.add((e.leucht = l.netz(lampenMaterial, false)));
      if (!d.leer) g.add((e.dreht = d.netz(this.glanz, false)));
      if (!sl.leer) { const n = sl.netz(undefined, false); n.name = 'schlauch'; g.add(n); }
      g.visible = false;
      this.rechts.add(g);
      this.geraete.push(e);
    };
    const R: V3 = [Math.PI / 2, 0, 0], VOR: V3 = [-Math.PI / 2, 0, 0];
    const kurz: V3 = [0.62, 0.6, 0], null3: V3 = [0, 0, 0];
    /** Trapezblatt: hinten schmal, vorn breit, zur Schneide hin dünn. */
    const blatt = (hinten: number, vorn: number, lang: number, dick: number) => {
      const g = kasten(1, 1, 1, 0.06), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getZ(i); p.setXYZ(i, p.getX(i) * (hinten + (vorn - hinten) * t), p.getY(i) * dick * (1 - t * 0.75), p.getZ(i) * lang); }
      g.computeVertexNormals();
      return g;
    };

    // 0 Löffel aus der Bordküche, mit Emaillegriff
    neu({ punkt: [0, -0.012, -0.44], links: null, haltung: kurz, tiefe: 1, luft: null3 }, (b, m) => {
      b.dazu(wurst(0.021, 0.2), 0xf7ecd6, { p: [0, 0, 0.0], r: R });
      for (const z of [-0.075, 0.075]) b.dazu(ring(0.0215, 0.006, undefined, 14), F.rot, { p: [0, 0, z] });
      m.dazu(ring(0.022, 0.007, undefined, 14), BLECH, { p: [0, 0, 0.145], r: [0, Math.PI / 2, 0] });
      m.dazu(rohr([[0, 0, -0.1], [0, 0.012, -0.2], [0, 0.004, -0.29], [0, -0.008, -0.34]], 0.0125, 18, 9), BLECH);
      m.dazu(kugel(0.062, 20), BLECH, { p: [0, -0.008, -0.385], s: [0.86, 0.3, 1.2] });
      m.dazu(kugel(0.052, 18), 0x8d989e, { p: [0, 0.004, -0.387], s: [0.84, 0.22, 1.16] });
      m.dazu(kugel(0.014, 8), 0xffffff, { p: [-0.018, 0.013, -0.41], s: [1, 0.3, 1.8] });
    });
    // 1 Spachtel mit Birnenholzgriff und Messingzwinge
    neu({ punkt: [0, 0, -0.42], links: null, haltung: kurz, tiefe: 1, luft: null3 }, (b, m) => {
      b.dazu(wurst(0.027, 0.15), 0xb8683a, { p: [0, 0, 0.0], r: R });
      b.dazu(kugel(0.036, 14), 0xb8683a, { p: [0, 0, 0.1], s: [1, 1, 1.15] });
      b.dazu(kugel(0.012, 8), 0x7a4226, { p: [0, 0, 0.141] });
      for (const z of [0.045, 0.06]) b.dazu(ring(0.029, 0.004, undefined, 16), F.petrol, { p: [0, 0, z] });
      m.dazu(zyl(0.024, 0.031, 0.06, 0.008), MESSING, { p: [0, 0, -0.105], r: VOR });
      m.dazu(wurst(0.0135, 0.07), BLECH, { p: [0, 0, -0.165], r: R });
      m.dazu(blatt(0.05, 0.17, 0.2, 0.018), BLECH, { p: [0, 0, -0.31] });
      m.dazu(kasten(0.166, 0.006, 0.014, 0.003), 0xffffff, { p: [0, 0.001, -0.405] });
      for (const x of [-0.022, 0.022]) m.dazu(kugel(0.007, 8), MESSING, { p: [x, 0.011, -0.24] });
    });
    // 2 Breitschaber am langen Stiel, beidhändig
    neu({ punkt: [0, 0, -0.62], links: [0, 0, -0.21], haltung: [0.5, 0.52, 0], tiefe: 1.12, luft: null3 }, (b, m) => {
      b.dazu(wurst(0.024, 0.6), 0xc98a4e, { p: [0, 0, -0.14], r: R });
      b.dazu(kugel(0.034, 12), F.rot, { p: [0, 0, 0.175] });
      for (let i = 0; i < 4; i++) b.dazu(ring(0.0255, 0.0075, undefined, 14), i % 2 ? BUND : F.petrol, { p: [0, 0, -0.33 - i * 0.014] });
      m.dazu(zyl(0.03, 0.034, 0.07, 0.01), MESSING, { p: [0, 0, -0.43], r: VOR });
      b.dazu(wurst(0.028, 0.34), F.rot, { p: [0, 0, -0.475], r: [0, 0, Math.PI / 2] });
      for (const x of [-0.15, -0.05, 0.05, 0.15]) { b.dazu(ring(0.0285, 0.009, undefined, 14), BUND, { p: [x, 0, -0.475], r: [0, Math.PI / 2, 0] }); m.dazu(kugel(0.011, 8), MESSING, { p: [x + 0.04, 0.024, -0.49] }); }
      m.dazu(blatt(0.37, 0.42, 0.13, 0.024), BLECH, { p: [0, 0, -0.55] });
      m.dazu(kasten(0.412, 0.007, 0.016, 0.003), 0xffffff, { p: [0, 0.001, -0.61] });
    });
    // 3 Runde Drahtbürste, Borsten nach vorn
    neu({ punkt: [0, 0, -0.42], links: null, haltung: [0.55, 0.52, 0], tiefe: 1, luft: null3 }, (b, m) => {
      b.dazu(wurst(0.025, 0.25), 0xb8683a, { p: [0, 0, -0.03], r: R });
      b.dazu(rohr([[0, 0.02, 0.1], [0.03, 0.0, 0.15], [0.0, -0.035, 0.16], [-0.02, -0.01, 0.12]], 0.007, 16, 6), F.blau);
      m.dazu(zyl(0.03, 0.034, 0.05, 0.008), MESSING, { p: [0, 0, -0.18], r: VOR });
      b.dazu(kugel(0.05, 16), F.petrol, { p: [0, 0, -0.225], s: [1, 1, 0.8] });
      b.dazu(zyl(0.112, 0.1, 0.055, 0.02, 24), F.petrol, { p: [0, 0, -0.27], r: VOR });
      b.dazu(ring(0.108, 0.012, undefined, 26), BUND, { p: [0, 0, -0.283] });
      for (let k = 0; k < 4; k++) { const n = [1, 6, 11, 16][k], r = k * 0.029; for (let i = 0; i < n; i++) { const w = (i / n) * 6.283 + k; m.dazu(zyl(0.0125, 0.0085, 0.12, 0.004, 6), (i + k) % 3 ? 0xe5ab45 : 0xf6cf7c, { p: [Math.cos(w) * r * 1.08, Math.sin(w) * r * 1.08, -0.345], r: [-Math.PI / 2 + Math.sin(w) * k * 0.05, 0, -Math.cos(w) * k * 0.05] }); } }
    });
    // 4 Hochdrucklanze mit Druckuhr und Wassertank
    neu({ punkt: [0, 0.03, -0.62], links: [0, 0.03, -0.27], haltung: [0.42, 0.27, 0], tiefe: 1.42, luft: [0.1, -0.12, 0.26] }, (b, m, _l, d, sl) => {
      b.dazu(kasten(0.07, 0.085, 0.2, 0.03), F.petrol, { p: [0, 0.035, -0.015] });
      b.dazu(kasten(0.074, 0.02, 0.202, 0.009), BUND, { p: [0, 0.035, -0.015] });
      b.dazu(wurst(0.024, 0.12), F.navy, { p: [0, -0.006, 0.04], r: R });
      m.dazu(kugel(0.052, 18), 0x7fd0e6, { p: [0, 0.112, 0.02], s: [0.95, 1, 1.15] });
      for (const z of [-0.03, 0.07]) m.dazu(ring(0.04, 0.008, undefined, 18), MESSING, { p: [0, 0.112, z] });
      m.dazu(kugel(0.015, 8), 0xffffff, { p: [-0.028, 0.145, 0.01], s: [0.7, 0.7, 1.5] });
      m.dazu(wurst(0.0155, 0.44), MESSING, { p: [0, 0.03, -0.35], r: R });
      b.dazu(wurst(0.027, 0.1), F.navy, { p: [0, 0.03, -0.27], r: R });
      for (let i = 0; i < 3; i++) m.dazu(ring(0.017, 0.006, undefined, 14), 0xf6d58a, { p: [0, 0.03, -0.44 - i * 0.03] });
      b.dazu(zyl(0.026, 0.038, 0.075, 0.012), F.rot, { p: [0, 0.03, -0.58], r: VOR });
      b.dazu(ring(0.034, 0.008, undefined, 18), BUND, { p: [0, 0.03, -0.612] });
      // Druckuhr, Zeiger zittert beim Sprühen
      m.dazu(zyl(0.031, 0.031, 0.02, 0.006), MESSING, { p: [-0.05, 0.075, -0.05], r: [0.5, 0, 0.5] });
      b.dazu(zyl(0.025, 0.025, 0.006, 0.002), 0xfff8ea, { p: [-0.0555, 0.0855, -0.044], r: [0.5, 0, 0.5] });
      d.dazu(kasten(0.004, 0.004, 0.03, 0.001), F.rot, { p: [0, 0.03, -0.1] });
      sl.dazu(rohr([[0, 0.0, 0.12], [0.02, -0.07, 0.2], [0.09, -0.2, 0.22], [0.1, -0.5, 0.2]], 0.018), F.navy);
    });
    // 5 Trockeneis: Thermosflasche mit Frosttrichter
    neu({ punkt: [0, 0.02, -0.5], links: [0, 0.02, -0.2], haltung: [0.44, 0.27, 0], tiefe: 1.36, luft: [0.1, -0.12, 0.28] }, (b, m, _l, _d, sl) => {
      m.dazu(wurst(0.056, 0.12), 0xfbf6ea, { p: [0, 0.092, 0.0], r: R });
      for (const z of [-0.06, 0.06]) m.dazu(ring(0.057, 0.009, undefined, 20), F.tuerkis, { p: [0, 0.092, z] });
      // Schneestern auf der Flasche
      for (let i = 0; i < 3; i++) b.dazu(wurst(0.0045, 0.05, 6), F.blau, { p: [0, 0.149, 0], r: [Math.PI / 2, 0, (i * Math.PI) / 3] });
      b.dazu(kugel(0.009, 8), F.blau, { p: [0, 0.15, 0] });
      b.dazu(wurst(0.028, 0.16), F.navy, { p: [0, 0, 0.0], r: R });
      m.dazu(wurst(0.022, 0.2), 0xd8e4e6, { p: [0, 0.02, -0.22], r: R });
      m.dazu(rohr([[0, 0.092, -0.09], [0, 0.085, -0.14], [0, 0.04, -0.17]], 0.014, 12, 8), MESSING);
      m.dazu(zyl(0.082, 0.026, 0.15, 0.012, 22), F.tuerkis, { p: [0, 0.02, -0.4], r: VOR });
      m.dazu(ring(0.08, 0.012, undefined, 24), 0xfbf6ea, { p: [0, 0.02, -0.472] });
      m.dazu(zyl(0.066, 0.066, 0.006, 0.002, 20), 0xbfeaf6, { p: [0, 0.02, -0.468], r: VOR });
      for (let i = 0; i < 11; i++) { const w = i * 0.571, l = 0.03 + ((i * 7) % 4) * 0.011; m.dazu(zyl(0.002, 0.011, l, 0.001, 5), 0xe9fbff, { p: [Math.cos(w) * 0.084, 0.02 + Math.sin(w) * 0.084 - 0.008, -0.465], r: [Math.PI + 0.25, 0, Math.sin(i) * 0.3] }); }
      sl.dazu(rohr([[0, 0.08, 0.13], [0.05, 0.0, 0.2], [0.1, -0.2, 0.2], [0.1, -0.5, 0.2]], 0.021), F.gelb);
    });
    // 6 Schallhammer: Stiel mit quer sitzender Trommel, Schlagfläche nach vorn (-y)
    neu({ punkt: [0, -0.15, -0.5], links: [0, 0, -0.17], haltung: [0.34, 0.7, 0], tiefe: 1.34, luft: null3 }, (b, m, l) => {
      b.dazu(wurst(0.026, 0.56), 0xc98a4e, { p: [0, 0, -0.17], r: R });
      b.dazu(kugel(0.036, 12), F.gelb, { p: [0, 0, 0.13] });
      for (let i = 0; i < 6; i++) b.dazu(ring(0.0275, 0.0065, undefined, 14), i % 2 ? BUND : F.rot, { p: [0, 0, -0.3 - i * 0.012] });
      b.dazu(zyl(0.092, 0.092, 0.17, 0.03, 26), 0x9a7fc0, { p: [0, 0, -0.5] });
      for (const y of [-0.06, 0.06]) m.dazu(ring(0.094, 0.014, undefined, 28), MESSING, { p: [0, y, -0.5], r: R });
      b.dazu(zyl(0.082, 0.12, 0.075, 0.018, 28), F.petrol, { p: [0, -0.112, -0.5] });
      m.dazu(ring(0.117, 0.013, undefined, 30), 0xfbf6ea, { p: [0, -0.142, -0.5], r: R });
      b.dazu(zyl(0.06, 0.075, 0.03, 0.012, 22), F.rot, { p: [0, 0.095, -0.5] });
      for (let i = 0; i < 3; i++) l.dazu(ring(0.052 - i * 0.017, 0.006, undefined, 22), 0xffe08a, { p: [0, 0.113, -0.5], r: R });
      for (let i = 0; i < 8; i++) l.dazu(kugel(0.0135, 8), i % 2 ? 0x9ff0d8 : 0xffd98c, { p: [Math.cos(i * 0.785) * 0.094, 0, -0.5 + Math.sin(i * 0.785) * 0.094] });
    });
    // 7 Laser: Leuchtturm im Kleinformat
    neu({ punkt: [0, 0.045, -0.5], links: [0, 0.03, -0.2], haltung: [0.44, 0.27, 0], tiefe: 1.34, luft: [0.1, -0.12, 0.3] }, (b, m, l, d) => {
      m.dazu(kugel(0.066, 20), F.rot, { p: [0, 0.052, 0.015], s: [0.9, 0.95, 1.5] });
      m.dazu(ring(0.06, 0.008, undefined, 22), 0xfbf6ea, { p: [0, 0.052, 0.015] });
      b.dazu(wurst(0.026, 0.14), F.navy, { p: [0, -0.004, 0.02], r: R });
      m.dazu(kasten(0.014, 0.05, 0.11, 0.007), 0xfbf6ea, { p: [0, 0.118, 0.03], r: [0.25, 0, 0] });
      for (let i = 0; i < 4; i++) m.dazu(zyl(0.041 - i * 0.003, 0.044 - i * 0.003, 0.06, 0.008, 20), i % 2 ? F.rot : 0xfbf6ea, { p: [0, 0.045, -0.11 - i * 0.058], r: VOR });
      m.dazu(ring(0.042, 0.009, undefined, 22), F.navy, { p: [0, 0.045, -0.335] });
      l.dazu(zyl(0.031, 0.031, 0.075, 0.01, 18), 0xffd98c, { p: [0, 0.045, -0.375], r: VOR });
      for (let i = 0; i < 5; i++) d.dazu(wurst(0.0055, 0.07, 6), F.navy, { p: [Math.cos(i * 1.257) * 0.037, Math.sin(i * 1.257) * 0.037, -0.375], r: R });
      m.dazu(zyl(0.012, 0.047, 0.055, 0.008, 20), F.rot, { p: [0, 0.045, -0.44], r: VOR });
      l.dazu(kugel(0.017, 12), 0xfff0d0, { p: [0, 0.045, -0.482] });
      for (let i = 0; i < 3; i++) l.dazu(kugel(0.0085, 8), [0x9ff0a0, 0xffd860, 0xff8a5a][i], { p: [-0.052, 0.075, 0.045 - i * 0.03] });
    });
    // Drehteile um ihre eigene Achse setzen
    for (const [i, y, z] of [[7, 0.045, 0]] as const) { const d = this.geraete[i].dreht as THREE.Mesh; d.geometry.translate(0, -y, -z); d.position.set(0, y, z); }
    const zeiger = this.geraete[4].dreht as THREE.Mesh;
    zeiger.geometry.translate(0, -0.03, 0.088); zeiger.position.set(-0.058, 0.0905, -0.0415); zeiger.rotation.set(0.5, 0, 0.5);
  }

  /** Modell fürs Menü, ohne Schlauch, der es nur klein machen würde. */
  muster(i: number) { const g = this.geraete[i].gruppe.clone(); g.visible = true; g.getObjectByName('schlauch')?.removeFromParent(); return g; }

  /** Rückstoß nach einem Treffer. */
  treffer() { this.stossV += [0.9, 1.1, 1.5, 0.5, 1.9, 2.6, 3.6, 0.5][this.werkzeug] ?? 1; }

  /**
   * fortschritt: 0..1 bis zum nächsten Treffer; ort: Ziel im Bild (-1..1) oder null.
   * Liefert true, wenn gerade ein neuer Zug aufsetzt.
   */
  schritt(dt: number, w: number, kratzt: boolean, trifft: boolean, fortschritt: number, ort: THREE.Vector3 | null, lauf: number, dx: number, dy: number): boolean {
    this.uhr += dt;
    const g = this.geraete[w];
    if (w !== this.werkzeug) {
      this.wechsel = 0; this.werkzeug = w;
      this.geraete.forEach((q, i) => { q.gruppe.visible = i === w; });
      this.faustL.visible = !!g.links; this.offenL.visible = !g.links;
      if (g.links) this.faustL.position.set(...g.links);
    }
    this.wechsel = Math.min(1, this.wechsel + dt * 2.4);
    this.an += ((kratzt ? 1 : 0) - this.an) * (1 - Math.exp(-dt * 13));
    // Federn für Schwung und Rückstoß, in festen Teilschritten stabil
    let rest = Math.min(dt, 0.12);
    this.vx -= Math.max(-0.2, Math.min(0.2, dx)) * 5; this.vy += Math.max(-0.2, Math.min(0.2, dy)) * 5;
    while (rest > 0) {
      const d = Math.min(0.016, rest); rest -= d;
      this.vx += (-this.schwungX * 110 - this.vx * 14) * d; this.schwungX += this.vx * d;
      this.vy += (-this.schwungY * 110 - this.vy * 14) * d; this.schwungY += this.vy * d;
      this.stossV += (-this.stoss * 300 - this.stossV * 19) * d; this.stoss += this.stossV * d;
    }
    this.schwungX = Math.max(-0.1, Math.min(0.1, this.schwungX)); this.schwungY = Math.max(-0.08, Math.min(0.08, this.schwungY));
    this.stoss = Math.max(-0.05, Math.min(0.2, this.stoss));

    const t = this.uhr, a = this.an, a1 = 1 - a;
    // Wo die Spitze hin soll: im Leerlauf rechts unten, beim Arbeiten genau auf die Pocke
    const hoehe = Math.tan((this.kamera.fov * Math.PI) / 360) * g.tiefe, breite = hoehe * this.kamera.aspect;
    const zx = kratzt && ort ? Math.max(-0.6, Math.min(0.6, ort.x)) * breite : kratzt ? 0 : w === 6 ? Math.min(0.5, breite * 0.52) : 0.17, zy = kratzt && ort ? Math.max(-0.7, Math.min(0.7, ort.y)) * hoehe : kratzt ? 0 : w === 6 ? -0.2 : -0.13;
    this.ziel.lerp(H1.set(zx, zy, -g.tiefe), 1 - Math.exp(-dt * (kratzt ? 17 : 8)));

    const zuege = WERKZEUGE[w].zuege, zz = trifft ? fortschritt * zuege : t * 2.4, zp = zz % 1, nr = Math.floor(zz), seite = nr % 2 ? 1 : -1;
    // o: Versatz der Spitze; sr: Drehung um die Spitze; hr: Drehung um die Hand
    let ox = 0, oy = 0, oz = 0, srx = 0, sry = 0, srz = 0, hrx = 0, takt = nr, neuerZug = false;
    if (w === 0) { // unterhaken, dann hebeln
      const rein = sanft(zp / 0.35), heb = sanft((zp - 0.35) / 0.4) - sanft((zp - 0.8) / 0.2);
      oy = -0.05 + rein * 0.04; oz = 0.05 * (1 - rein); ox = 0.015 * seite;
      srx = -0.42 * heb; srz = 0.22 * heb * seite; takt = Math.floor(zz + 0.6);
    } else if (w === 1) { // langsam zurück, kurz und hart vor
      const vor = zp < 0.62 ? 1 - sanft(zp / 0.62) : ((zp - 0.62) / 0.38) ** 2;
      ox = 0.075 * (1 - vor); oy = -0.075 * (1 - vor); oz = 0.1 * (1 - vor);
      srz = 0.2 * seite; srx = 0.14 * vor; takt = Math.floor(zz + 0.25);
    } else if (w === 2) { // breiter Zug von Seite zu Seite
      const e = sanft(zp); ox = seite * (0.15 - 0.3 * e); oy = -0.05 + Math.sin(e * Math.PI) * 0.055;
      oz = 0.06 * (1 - Math.sin(e * Math.PI)); srz = seite * (0.32 - 0.64 * e); srx = -0.12;
    } else if (w === 3) { // schrubben in Kreisen
      const q = t * 19; ox = Math.cos(q) * 0.062; oy = Math.sin(q) * 0.045; srz = Math.cos(q) * 0.13; srx = Math.sin(q) * 0.07; takt = Math.floor(q / Math.PI);
    } else if (w === 6) { // ausholen, stehen lassen, niedersausen
      if (fortschritt < this.vorher) this.saust = false;
      if (kratzt && trifft && fortschritt > 0.8 && !this.saust) { this.saust = true; neuerZug = true; }
      this.vorher = fortschritt;
      hrx = 0.72 * sanft(fortschritt / 0.68) * (1 - (Math.max(0, fortschritt - 0.84) / 0.16) ** 2.4);
      oz = 0.05 * sanft(fortschritt / 0.5) * (fortschritt < 0.84 ? 1 : 0); ox = fortschritt > 0.5 ? Math.sin(t * 70) * 0.004 : 0;
    } else { // Sprühgeräte: ruhiges Führen, feines Zittern
      const z = [0, 0, 0, 0, 0.004, 0.0025 + fortschritt * 0.006, 0, 0.0012][w];
      ox = Math.sin(t * 2.3) * 0.02 + Math.sin(t * 71) * z; oy = Math.cos(t * 3.1) * 0.014 + Math.cos(t * 83) * z;
      oz = w === 5 ? fortschritt * 0.05 : 0;
    }
    if (kratzt && w <= 3 && takt !== this.zug) { this.zug = takt; neuerZug = true; }

    const gehen = Math.min(1, lauf), wippX = Math.cos(t * 5.2) * 0.012 * gehen, wippY = -Math.abs(Math.sin(t * 5.2)) * 0.02 * gehen + Math.sin(t * 1.5) * 0.004;
    const rein = 1 - (1 - this.wechsel) ** 3, [gier, nick, roll] = g.haltung;
    // Haltung ohne Schlag bestimmt den Platz der Hand, der Schlag dreht dann um sie
    Q1.setFromEuler(E1.set(nick - a1 * 0.12 + srx * a, gier + sry * a - this.schwungX * 1.2, roll + srz * a - this.schwungX * 1.6, 'YXZ'));
    const p = this.rechts.position;
    p.copy(this.ziel).sub(H1.copy(g.punkt).applyQuaternion(Q1));
    p.x += (ox + g.luft[0]) * a + wippX + this.schwungX + this.stoss * 0.22;
    p.y += (oy + g.luft[1]) * a + wippY + this.schwungY - this.stoss * 0.18 - (1 - rein) * 0.55;
    p.z += (oz + g.luft[2]) * a + this.stoss * 0.6;
    this.rechts.quaternion.copy(Q1).multiply(Q2.setFromEuler(E1.set(hrx * a + this.stoss * (w === 6 ? 1.6 : 0.8) + (1 - rein) * 1.1, 0, (1 - rein) * -0.9)));

    // Linke Hand: stützt sich beim Arbeiten neben der Stelle ab
    const wackel = Math.sin(t * 1.3) * 0.006;
    if (!g.links) {
      const breit = Math.min(1.25, this.kamera.aspect / 1.6);
      this.offenL.position.set((-0.3 - 0.03 * a) * breit + this.schwungX - wippX + this.ziel.x * a * 0.5, -0.27 + 0.11 * a + wackel + wippY * 0.8 + this.schwungY + this.ziel.y * a * 0.4, -0.72 - 0.1 * a + this.stoss * 0.1);
      this.offenL.rotation.set(0.5 + 0.55 * a, -0.3 - 0.1 * a, 0.12 - this.schwungX, 'YXZ');
    }
    this.gruppe.updateMatrixWorld(true);
    this.armSetzen(this.armR, this.rechts, H1.set(0.022, -0.014, 0.112), H2.set(0.66, -0.95, 0.12));
    this.armSetzen(this.armL, g.links ? this.faustL : this.offenL, g.links ? H1.set(-0.022, -0.014, 0.112) : H1.set(0.004, 0, 0.1), H2.set(g.links ? -0.42 : -0.62, -0.95, 0.12));

    // Drehteile und Leuchten
    if (g.dreht) { if (w === 7) g.dreht.rotation.z = t * (kratzt ? 9 : 1.2); else g.dreht.rotation.y = 0.9 - a * 1.7 + Math.sin(t * 43) * 0.12 * a; }

    // Strahl von der Düse zur Pocke
    const strahlt = kratzt && (w === 4 || w === 5 || w === 7);
    this.strahl.visible = this.strahlKern.visible = strahlt;
    this.glut.visible = this.wendel.visible = strahlt && w === 7;
    if (strahlt) {
      const duese = H1.copy(g.punkt).applyMatrix4(this.rechts.matrixWorld), ende = H2.copy(this.ziel).multiplyScalar(1.12);
      const l = duese.distanceTo(ende), flack = 1 + Math.sin(t * 90) * 0.12;
      for (const [m, r] of [[this.strahl, w === 4 ? 0.042 : w === 5 ? 0.12 : 0.017], [this.strahlKern, w === 4 ? 0.018 : w === 5 ? 0.06 : 0.0062]] as const) {
        m.position.copy(duese); m.lookAt(ende); m.scale.set(r * flack, r * flack, l);
      }
      this.mStrahl.color.setHex(w === 4 ? 0x9fdcf0 : w === 5 ? 0xdcf5ff : 0xff5a30);
      this.mStrahl.opacity = w === 4 ? 0.4 : w === 5 ? 0.26 + Math.sin(t * 40) * 0.08 : 0.5;
      this.mKern.color.setHex(w === 7 ? 0xfff0d8 : 0xffffff);
      this.mKern.opacity = w === 7 ? 1 : w === 5 ? 0.35 : 0.65;
      if (w === 7) {
        this.glut.position.copy(ende); this.glut.scale.setScalar((trifft ? 0.026 + fortschritt * 0.012 : 0.01) * flack);
        this.wendel.position.copy(duese); this.wendel.lookAt(ende); this.wendel.rotateZ(-t * 22); this.wendel.scale.set(0.024, 0.024, l); this.mWendel.color.setHex(0xffb070);
      }
    }
    return neuerZug;
  }

  /** Setzt den Ärmel ans Handgelenk und richtet ihn zur Schulter aus. */
  private armSetzen(arm: THREE.Object3D, hand: THREE.Object3D, gelenk: THREE.Vector3, schulter: THREE.Vector3) {
    arm.position.copy(gelenk).applyMatrix4(hand.matrixWorld);
    arm.lookAt(schulter);
  }
}
const H1 = new THREE.Vector3(), H2 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E1 = new THREE.Euler();
