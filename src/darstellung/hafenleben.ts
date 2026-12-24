import * as THREE from 'three';
import { zufall } from '../logik/zufall';
import { Bauer, F, KNET, kasten, knetStandard, kugel, lampenMaterial, ring, rohr, wurst, zyl } from './knet';

type V3 = [number, number, number];
const BLUETEN = [0xf2768a, 0xf7c84a, 0xfff3dc, 0xf08a55, 0xb58ad6, 0xe9566a], LAUB = [0x86b552, 0x6aa65c, 0xa8c95e, 0x5b9a72];
const SPITZE = (ro: number, ru: number, h: number, n = 6) => new THREE.CylinderGeometry(ro, ru, h, n, 1);
/** Ein Blatt: spitz zulaufende, leicht gewölbte Raute, wächst vom Ursprung nach +y. */
const BLATT = (b: number, l: number) => (KNET.fein ? new THREE.SphereGeometry(1, 5, 4) : new THREE.SphereGeometry(1, 4, 2)).scale(b, l / 2, b * 0.28).translate(0, l / 2, 0);
/** Fünfblättrige Blüte, schaut nach +z. */
const BLUETE = (r: number) => {
  const p: number[] = [];
  for (let i = 0; i < 10; i++) { const q = (k: number) => { const w = (k * Math.PI) / 5, s = k % 2 ? r : r * 0.5; return [Math.cos(w) * s, Math.sin(w) * s, k % 2 ? r * 0.25 : r * 0.1]; }; p.push(0, 0, 0, ...q(i), ...q(i + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
};
const PERLE = (r: number) => new THREE.SphereGeometry(r, KNET.fein ? 6 : 4, KNET.fein ? 4 : 3);

/** Alles, was den Hafen bewohnt wirken lässt: Pflanzen auf den Simsen, Netze, Markt, Lichterketten, Ballon, Segler. */
export class Hafenleben {
  gruppe = new THREE.Group();
  private ballon: THREE.Mesh; private segler: THREE.Mesh[] = []; private wimpel: THREE.Mesh;
  private uhr = 0;

  constructor() {
    const g = this.gruppe;
    g.add(this.simse(), this.markt());
    const [kette, licht] = this.ketten();
    this.wimpel = kette; g.add(kette, licht);
    this.ballon = this.ballonBauen(); g.add(this.ballon);
    for (let i = 0; i < 4; i++) { const s = this.seglerBauen([0xf6ecd9, 0xf09a80, 0x8fd0c6, 0xf5c65a][i]); s.position.set([66, 88, 112, 74][i], 5.1, [8, -8, 22, -52][i]); this.segler.push(s); g.add(s); }
  }

  /** Bepflanzung und Kram auf den beiden Mauerabsätzen. */
  private simse() {
    const b = new Bauer(0.01), r = zufall(314);
    const strauch = (x: number, y: number, z: number, s: number, bunt: boolean) => {
      const f = LAUB[Math.floor(r() * 4)];
      const vorn = -Math.sign(z), n = 13;
      for (let i = 0; i < n; i++) { const w = i * 2.4 + r() * 0.5, neig = 0.2 + (i / n) * 1.05; b.dazu(BLATT(0.085 * s, (0.44 + r() * 0.2) * s), i % 3 ? f : LAUB[i % 4], { p: [x + Math.sin(w) * 0.05 * s, y, z + Math.cos(w) * 0.05 * s], r: [Math.cos(w) * neig, w * 0.3, -Math.sin(w) * neig] }); }
      if (bunt) { const bl = BLUETEN[Math.floor(r() * 6)]; for (let i = 0; i < 7; i++) { const p: V3 = [x + (((i * 3) % 7) / 6 - 0.5) * 0.78 * s, y + (0.3 + ((i * 2) % 5) * 0.075) * s, z + vorn * (0.2 + r() * 0.1) * s]; b.dazu(BLUETE(0.13 * s), i % 4 ? bl : 0xfff3dc, { p, r: [-0.5 * vorn, vorn > 0 ? 0 : Math.PI, r()] }); b.dazu(PERLE(0.033 * s), 0xf7c84a, { p: [p[0], p[1] + 0.01, p[2] + vorn * 0.03 * s] }); } }
    };
    const topf = (x: number, y: number, z: number, s: number) => {
      const f = [0xcf6a45, F.petrol, F.creme, F.gelb][Math.floor(r() * 4)];
      b.dazu(zyl(0.25 * s, 0.17 * s, 0.36 * s, 0.03, 12), f, { p: [x, y + 0.18 * s, z] }); b.dazu(ring(0.24 * s, 0.035 * s, undefined, 14), f, { p: [x, y + 0.34 * s, z], r: [Math.PI / 2, 0, 0] });
      strauch(x, y + 0.36 * s, z, s, r() < 0.75);
    };
    const gras = (x: number, y: number, z: number, s: number) => { for (let i = 0; i < 6; i++) b.dazu(SPITZE(0.004, 0.028, 0.5 * s, 4), LAUB[i % 4], { p: [x + (i - 2.5) * 0.05, y + 0.22 * s, z + (r() - 0.5) * 0.1], r: [(r() - 0.5) * 0.5, 0, (2.5 - i) * 0.16] }); };
    /** Ranke, die über die Mauerkante hängt. */
    const ranke = (x: number, y: number, z: number, s: number, lang: number) => {
      const bl = BLUETEN[Math.floor(r() * 6)];
      for (let k = 0; k < 5; k++) {
        const xx = x + (k - 2) * 0.3, l = lang * (0.55 + r() * 0.5), n = Math.floor(l / 0.17);
        for (let i = 0; i < n; i++) b.dazu(BLATT(0.075, 0.27 - i * 0.008), LAUB[(k + i) % 4], { p: [xx + Math.sin(i * 1.1 + k) * 0.06, y - i * 0.17 + 0.07, z - s * 0.09], r: [s * 0.35, 0, Math.PI + (i % 2 ? 0.75 : -0.75)] });
        for (let i = 1; i < n; i += 2) { const p: V3 = [xx + Math.sin(i * 1.1 + k) * 0.08, y - i * 0.17 + 0.05, z - s * 0.2]; b.dazu(BLUETE(0.105), bl, { p, r: [0, s > 0 ? Math.PI : 0, i] }); b.dazu(PERLE(0.028), 0xfff3dc, { p: [p[0], p[1], p[2] - s * 0.02] }); }
      }
    };
    for (const s of [1, -1]) {
      for (let x = -22.6; x < 22; x += 1.15 + r() * 0.9) {
        const w = r(), z = s * (14.4 + r() * 0.35);
        if (w < 0.3) topf(x, 1.86, z, 0.75 + r() * 0.5); else if (w < 0.52) strauch(x, 1.84, z, 0.9 + r() * 0.5, r() < 0.6); else if (w < 0.74) gras(x, 1.86, z, 0.8 + r() * 0.8);
        else if (w < 0.8) { for (let i = 0; i < 3; i++) b.dazu(ring(0.34 - i * 0.03, 0.075, undefined, 14), i % 2 ? F.blau : F.creme, { p: [x, 1.95 + i * 0.13, z + s * 0.1], r: [Math.PI / 2, 0, 0] }); }
      }
      for (let x = -22; x < 22; x += 1.5 + r() * 1.6) { const z = s * (15.45 + r() * 0.35); if (r() < 0.55) topf(x, 3.73, z, 0.9 + r() * 0.5); else strauch(x, 3.72, z, 1.1 + r() * 0.5, true); }
      for (let x = -20.5; x < 21; x += 5.6 + r() * 3.4) ranke(x, 1.9, s * 14.0, s, 0.9 + r() * 0.7);
      for (let x = -18; x < 21; x += 6.4 + r() * 4) ranke(x, 5.6, s * 16.15, s, 1.2 + r() * 0.7);
      // Muscheln, Seesterne und Algen an der nassen Mauer
      for (let i = 0; i < 46; i++) { const x = -23 + r() * 45, y = 0.12 + r() * r() * 1.1; b.dazu(zyl(0.03, 0.08 + r() * 0.05, 0.09, 0.015, 7), [0xe8836f, 0xf0b468, 0x92d0b4, 0xab72ad, 0xf4e6cc][i % 5], { p: [x, y, s * 13.97], r: [-s * Math.PI / 2, 0, 0] }); }
      for (let i = 0; i < 5; i++) { const x = -20 + r() * 40, y = 0.5 + r() * 0.8, f = [0xf0703f, 0xf2a03a, 0xd9486a][i % 3]; for (let k = 0; k < 5; k++) b.dazu(SPITZE(0.015, 0.06, 0.2, 5), f, { p: [x - Math.sin(k * 1.257) * 0.09, y + Math.cos(k * 1.257) * 0.09, s * 13.96], r: [0, 0, k * 1.257] }); }
      // Fischernetz mit bunten Schwimmern, schlaff aufgehängt
      for (const nx of s > 0 ? [-6.5, 13] : [-10, 6]) {
        const N = 9, B = 4.6, zug = (i: number, k: number): V3 => { const u = i / N, v = k / 5; return [nx - B / 2 + u * B, 3.62 - v * 1.35 - Math.sin(u * Math.PI) * 0.45 * (1 - v * 0.4), s * (14.98 - Math.sin(v * 3) * 0.12)]; };
        for (let k = 0; k <= 5; k++) b.dazu(rohr(Array.from({ length: N + 1 }, (_, i) => zug(i, k)), 0.018, 14, 3), 0x8a6a4a);
        for (let i = 0; i <= N; i++) b.dazu(rohr([zug(i, 0), zug(i, 2), zug(i, 5)], 0.015, 5, 3), 0x9a7a55);
        for (let i = 0; i <= N; i += 1) b.dazu(kugel(0.12, 8), [F.rot, F.gelb, F.weiss, F.tuerkis][i % 4], { p: zug(i, 5) });
      }
    }
    // Werkbank mit Farbeimern, Pinseln und Tasse neben dem Radio
    const wx = -12.6, wz = 12.9;
    b.dazu(kasten(2.6, 0.12, 0.85, 0.05), 0xc98a4e, { p: [wx, 0.95, wz] }); for (const dx of [-1.15, 1.15]) for (const dz of [-0.3, 0.3]) b.dazu(kasten(0.12, 0.9, 0.12, 0.04), F.petrol, { p: [wx + dx, 0.45, wz + dz] });
    [[-1.0, F.rot], [-0.6, F.petrol], [-0.2, F.gelb]].forEach(([dx, f]) => { b.dazu(zyl(0.15, 0.14, 0.26, 0.02, 14), 0xd7dcdc, { p: [wx + dx, 1.14, wz] }); b.dazu(zyl(0.135, 0.135, 0.02, 0.008, 14), f, { p: [wx + dx, 1.275, wz] }); b.dazu(wurst(0.02, 0.1, 5), f, { p: [wx + dx - 0.05, 1.21, wz - 0.15] }); });
    b.dazu(wurst(0.022, 0.4, 6), 0xc98a4e, { p: [wx + 0.32, 1.06, wz - 0.1], r: [0, 0.5, Math.PI / 2] }); b.dazu(kasten(0.14, 0.05, 0.1, 0.02), F.rot, { p: [wx + 0.56, 1.06, wz + 0.03], r: [0, 0.5, 0] });
    b.dazu(zyl(0.075, 0.065, 0.14, 0.02, 12), F.creme, { p: [wx + 0.95, 1.08, wz - 0.1] }); b.dazu(ring(0.045, 0.014, undefined, 10), F.creme, { p: [wx + 1.04, 1.08, wz - 0.1] }); b.dazu(zyl(0.062, 0.062, 0.01, 0.003, 12), 0x6a4028, { p: [wx + 0.95, 1.145, wz - 0.1] });
    // Hummerkörbe und gestapelte Fischkisten
    for (const [x, y, z, f] of [[1.2, 0.3, 12.9, F.tuerkis], [2.2, 0.3, 13.1, F.gelb], [1.7, 0.86, 13, F.rot], [-4, 0.3, -12.8, F.gelb], [-3, 0.3, -13, F.tuerkis]] as const) { b.dazu(kasten(0.92, 0.5, 0.66, 0.08), f, { p: [x, y, z], r: [0, (r() - 0.5) * 0.3, 0] }); for (const h of [-0.08, 0.1]) b.dazu(kasten(0.95, 0.05, 0.69, 0.02), F.creme, { p: [x, y + h, z] }); for (let i = 0; i < 4; i++) b.dazu(kugel(0.14, 7), i % 2 ? 0x9fb6c4 : 0x7f9db2, { p: [x - 0.28 + i * 0.18, y + 0.25, z], s: [1.4, 0.5, 0.7], r: [0, i, 0] }); }
    for (const [x, z] of [[8, -12.9], [9.3, -13.1]]) { b.dazu(kasten(1.1, 0.08, 0.75, 0.03), F.holz, { p: [x, 0.08, z] }); for (let i = 0; i < 4; i++) b.dazu(ring(0.34, 0.03, Math.PI, 12), F.holz, { p: [x - 0.42 + i * 0.28, 0.12, z], r: [0, Math.PI / 2, 0] }); for (let i = 0; i < 5; i++) b.dazu(wurst(0.014, 0.95, 4), F.blau, { p: [x, 0.12 + Math.sin(0.4 + i * 0.58) * 0.34, z + Math.cos(0.4 + i * 0.58) * 0.34], r: [0, 0, Math.PI / 2] }); }
    return b.netz(knetStandard(), KNET.fein);
  }

  /** Marktstände, Cafétische, blühende Bäume und Leute auf dem Kai. */
  private markt() {
    const b = new Bauer(0.015), r = zufall(99);
    const stand = (x: number, z: number, s: number, f: number, ware: number[]) => {
      for (const dx of [-1.5, 1.5]) for (const dz of [-0.7, 0.7]) b.dazu(wurst(0.06, 2.3, 6), F.creme, { p: [x + dx, 6.9, z + dz] });
      b.dazu(kasten(3.3, 0.85, 1.2, 0.1), F.holz, { p: [x, 6.05, z] }); b.dazu(kasten(3.4, 0.12, 1.4, 0.05), F.creme, { p: [x, 6.52, z] });
      for (let i = 0; i < 7; i++) { b.dazu(kasten(0.52, 0.1, 2.1, 0.04), i % 2 ? F.weiss : f, { p: [x - 1.56 + i * 0.52, 8.2, z], r: [-s * 0.22, 0, 0] }); b.dazu(kugel(0.26, 7), i % 2 ? F.weiss : f, { p: [x - 1.56 + i * 0.52, 7.95, z - s * 1.03], s: [1, 0.8, 0.25] }); }
      for (let i = 0; i < 14; i++) b.dazu(kugel(0.15, 7), ware[i % ware.length], { p: [x - 1.4 + (i % 7) * 0.46, 6.68, z - s * (0.15 + Math.floor(i / 7) * 0.32)] });
    };
    const wer = (x: number, z: number, f: number, hut: number, dreh: number) => {
      b.dazu(zyl(0.17, 0.3, 0.85, 0.12, 12), f, { p: [x, 6.1, z] }); b.dazu(kugel(0.22, 12), F.haut, { p: [x, 6.7, z] });
      b.dazu(zyl(0.16, 0.2, 0.16, 0.04, 12), hut, { p: [x, 6.89, z] }); b.dazu(zyl(0.29, 0.29, 0.04, 0.015, 14), hut, { p: [x, 6.82, z] });
      for (const e of [-1, 1]) b.dazu(wurst(0.06, 0.36, 7), f, { p: [x + Math.cos(dreh) * 0.26 * e, 6.2, z + Math.sin(dreh) * 0.26 * e], r: [0, 0, e * 0.45] });
    };
    const tisch = (x: number, z: number, f: number) => {
      b.dazu(zyl(0.5, 0.5, 0.07, 0.03, 16), F.creme, { p: [x, 6.35, z] }); b.dazu(zyl(0.05, 0.08, 3, 0.02, 8), F.holz, { p: [x, 7.1, z] });
      for (let i = 0; i < 8; i++) b.dazu(new THREE.ConeGeometry(1.35, 0.6, 3, 1, false, (i * Math.PI) / 4, Math.PI / 4), i % 2 ? F.weiss : f, { p: [x, 8.6, z] });
      for (const e of [0, 2.1, 4.2]) b.dazu(zyl(0.2, 0.17, 0.42, 0.05, 10), F.petrol, { p: [x + Math.cos(e) * 0.85, 5.82, z + Math.sin(e) * 0.85] });
    };
    for (const s of [1, -1]) {
      const wo = s > 0 ? [-14, -1, 14] : [-17, -6, 8];
      wo.forEach((x, i) => { stand(x, s * 21, s, [F.rot, F.petrol, F.gelb][(i + (s > 0 ? 0 : 1)) % 3], [[0xe9566a, 0xf08a55, 0xf7c84a], [0x9fb6c4, 0xc9d6da, 0xf09a80], [0x7fae4c, 0xe9566a, 0xb58ad6]][i]); wer(x + 0.4, s * 22.2, [F.blau, F.rosa, F.tanne][i], [F.creme, F.gelb, F.rot][i], 0); });
      for (const x of s > 0 ? [-8, 6.5] : [-11.5, 1.5, 14]) { tisch(x, s * 20.6, x > 0 ? F.rot : F.tuerkis); wer(x + 1.5, s * 20.4, [F.lila, F.gelb, F.petrol][Math.abs(Math.round(x)) % 3], F.weiss, 1); }
      wer(-19.5, s * 18.9, F.gelb, F.navy, 0.3); wer(3.4, s * 18.8, F.dunkelrot, F.creme, 0.2); wer(4.3, s * 18.9, F.tuerkis, F.gelb, -0.2);
      // Blumenkübel zwischen den Pollern, Bäume in Blüte dahinter
      for (let x = -19; x < 22; x += 6.4) { b.dazu(kasten(1.5, 0.55, 0.6, 0.12), F.petrol, { p: [x, 5.9, s * 17.1] }); b.dazu(kasten(1.56, 0.1, 0.66, 0.04), F.gelb, { p: [x, 6.14, s * 17.1] }); const f = BLUETEN[Math.floor(r() * 6)]; for (let i = 0; i < 7; i++) { b.dazu(kugel(0.2, 7), LAUB[i % 4], { p: [x - 0.6 + i * 0.2, 6.3, s * 17.1] }); b.dazu(PERLE(0.1), i % 3 ? f : 0xfff3dc, { p: [x - 0.6 + i * 0.2, 6.5 + (i % 2) * 0.08, s * (17.1 - 0.12)] }); } }
      for (let i = 0; i < 6; i++) {
        const x = -21 + i * 8.2 + r() * 2, z = s * (24.5 + r() * 1.5), f = [[0xf4a6b4, 0xf9c3c8, 0xee8aa0], [0xf5c65a, 0xf7d98a, 0xeaa943], [0x8fbf6a, 0x6fa860, 0xb2cf7c]][i % 3];
        b.dazu(rohr([[x, 5.5, z], [x + 0.2, 7, z], [x - 0.1, 8.4, z]], 0.2, 8, 7), 0x8a5a3c);
        for (let k = 0; k < 9; k++) b.dazu(kugel(0.75 + r() * 0.4, 9), f[k % 3], { p: [x + (r() - 0.5) * 2.4, 8.8 + r() * 1.5, z + (r() - 0.5) * 1.8] });
      }
    }
    return b.netz(knetStandard(), false);
  }

  /** Wimpel und Glühlampen von Laterne zu Laterne und quer übers Dock am Heck. */
  private ketten(): [THREE.Mesh, THREE.Mesh] {
    const b = new Bauer(0), l = new Bauer(0), f = [F.rot, F.gelb, F.tuerkis, F.weiss, F.orange, F.rosa];
    const spannen = (a: V3, e: V3, tief: number, n: number, lichter: boolean) => {
      const o = (t: number): V3 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - Math.sin(t * Math.PI) * tief, a[2] + (e[2] - a[2]) * t];
      b.dazu(rohr(Array.from({ length: 13 }, (_, i) => o(i / 12)), 0.022, 24, 4), F.navy);
      const dreh = Math.atan2(-(e[2] - a[2]), e[0] - a[0]);
      for (let i = 1; i < n; i++) { const p = o(i / n); if (lichter) { l.dazu(kugel(0.12, 8), [0xffe2a0, 0xffb98a, 0xfff2cf, 0xbdf0dc][i % 4], { p: [p[0], p[1] - 0.14, p[2]] }); b.dazu(zyl(0.05, 0.05, 0.1, 0.02, 6), F.navy, { p: [p[0], p[1] - 0.03, p[2]] }); } else b.dazu(SPITZE(0.3, 0.015, 0.55, 3), f[i % 6], { p: [p[0], p[1] - 0.29, p[2]], r: [0, dreh, 0], s: [1, 1, 0.16] }); }
    };
    for (const s of [1, -1]) { spannen([-20, 9.9, s * 18.4], [-5, 9.9, s * 18.4], 1.3, 16, true); spannen([-5, 9.9, s * 18.4], [10, 9.9, s * 18.4], 1.3, 16, true); spannen([10, 9.9, s * 18.4], [22.5, 9.2, s * 18.4], 1.1, 13, true); }
    for (const s of [1, -1]) { spannen([-20, 9.5, s * 18.3], [-5, 9.5, s * 18.3], 1.9, 20, false); spannen([-5, 9.5, s * 18.3], [10, 9.5, s * 18.3], 1.9, 20, false); }
    spannen([-20, 10.2, -18.4], [-20, 10.2, 18.4], 1.6, 34, false); spannen([-20, 10.4, -18.4], [-20, 10.4, 18.4], 1.0, 30, true);
    const m = b.netz(knetStandard(), false);
    return [m, l.netz(lampenMaterial, false)];
  }

  private ballonBauen() {
    const b = new Bauer(0.02), n = 12, R = 4.6;
    for (let i = 0; i < n; i++) { const w = (i / n) * Math.PI * 2; b.dazu(new THREE.SphereGeometry(R, 4, 16, w, (Math.PI * 2) / n, 0, 2.55), [F.rot, 0xfbeeda, F.petrol, 0xfbeeda][i % 4], {}); }
    b.dazu(ring(R * 0.985, 0.13, undefined, 40), F.gelb, { r: [Math.PI / 2, 0, 0] });
    b.dazu(zyl(1.25, 0.9, 0.9, 0.1), F.gelb, { p: [0, -4.4, 0] }); b.dazu(zyl(0.9, 0.7, 1.1, 0.15), 0xb8763f, { p: [0, -6.9, 0] }); b.dazu(ring(0.88, 0.1), F.rot, { p: [0, -6.35, 0], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) { const w = i * 1.571 + 0.78; b.dazu(rohr([[Math.cos(w) * 1.1, -4.6, Math.sin(w) * 1.1], [Math.cos(w) * 0.85, -6.4, Math.sin(w) * 0.85]], 0.04, 2, 4), F.dunkel); }
    b.dazu(kugel(0.34), F.haut, { p: [0, -5.8, 0] }); b.dazu(zyl(0.3, 0.34, 0.24, 0.06), F.navy, { p: [0, -5.52, 0] });
    return b.netz(knetStandard(), false);
  }
  private seglerBauen(f: number) {
    const b = new Bauer(0.02);
    b.dazu(kugel(1, 14), F.weiss, { s: [2.6, 0.8, 0.95] }); b.dazu(kasten(4, 0.2, 1.4, 0.09), F.holz, { p: [0, 0.4, 0] }); b.dazu(zyl(0.06, 0.09, 6.4), F.holz, { p: [0.3, 3.5, 0] });
    const segel = (p: V3[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...p[0], ...p[1], ...p[2], ...p[2], ...p[1], ...p[0]], 3)); g.computeVertexNormals(); return g; };
    b.dazu(segel([[0.1, 0.9, 0.1], [0.1, 6.4, 0.1], [-2.5, 1.0, 0.6]]), f); b.dazu(segel([[0.5, 5.8, 0], [0.5, 1.0, 0], [2.6, 0.9, -0.3]]), 0xfff3dc);
    return b.netz(knetStandard(), false);
  }

  schritt(dt: number) {
    this.uhr += dt; const t = this.uhr;
    this.ballon.position.set(-34 + Math.sin(t * 0.021) * 26, 33 + Math.sin(t * 0.23) * 1.6, -46 + Math.cos(t * 0.017) * 9); this.ballon.rotation.y = t * 0.05;
    this.segler.forEach((s, i) => { s.position.z += dt * [0.5, -0.4, 0.35, 0.45][i]; if (Math.abs(s.position.z) > 75) s.position.z *= -0.98; s.position.y = 5.15 + Math.sin(t * 0.8 + i) * 0.12; s.rotation.set(Math.sin(t * 0.6 + i) * 0.05, i % 2 ? 1.5 : -1.6, Math.sin(t * 0.5 + i * 2) * 0.06); });
    this.wimpel.position.y = Math.sin(t * 1.1) * 0.03;
  }
}
