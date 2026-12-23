import * as THREE from 'three';
import { zufall } from '../logik/zufall';
import { Bauer, F, GLSL_RAUSCH, kasten, knetStandard, kugel, lampenMaterial, ring, rohr, wurst, zyl, jetzt, mitSparfassung } from './knet';

export const DOCK = { x0: -24, x1: 23, z: 14, kai: 5.6, meer: 4.9, lauf: { x0: -22.6, x1: 21.4, z: 12.7 } };

function wasserMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x2f8f97, roughness: 0.28, transparent: false });
  m.envMapIntensity = 0.9;
  const zeit = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.zeit = zeit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float zeit; varying vec3 vWp; varying float vH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wq = modelMatrix*vec4(position,1.);
        vH = sin(wq.x*.32+zeit*.9)*.5+sin(wq.z*.41-zeit*.7+wq.x*.13)*.5;
        transformed.y += vH*.13; vWp = wq.xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float zeit; varying vec3 vWp; varying float vH;\n${GLSL_RAUSCH}`)
      .replace('#include <color_fragment>', `
        float w1 = kn(vec3(vWp.xz*.42, zeit*.22)), w2 = kn(vec3(vWp.zx*.95+4., zeit*.35));
        float hh = w1*.8+w2*.35;
        float schaum = smoothstep(.84,.9,hh);
        diffuseColor.rgb = mix(vec3(.045,.21,.27), vec3(.13,.42,.44), hh);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.85,.86,.76), schaum*.55);`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx);
          float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2);
          normal=normalize(abs(det)*normal-g*.42); }`);
  };
  return { m, zeit };
}

export class Dock {
  gruppe = new THREE.Group();
  meer: THREE.Mesh; becken: THREE.Mesh; tor: THREE.Mesh;
  private wasserZeit: { value: number };
  private lichtkegel: THREE.Mesh;
  private boote: THREE.Object3D[] = [];
  private moewenKreis: THREE.Group[] = [];
  private haufen: THREE.InstancedMesh;
  readonly radioOrt = new THREE.Vector3(-17.2, 1.0, 11.6);
  private radio: THREE.Object3D;
  private laternen: THREE.PointLight[] = [];
  private uhr = 0;

  constructor(pockenGeo: THREE.BufferGeometry) {
    const g = this.gruppe;
    g.add(this.boden(), this.waende(), this.stadt(), this.leuchtturm());
    const w = wasserMaterial();
    this.wasserZeit = w.zeit;
    this.meer = new THREE.Mesh(new THREE.PlaneGeometry(340, 420, 90, 90).rotateX(-Math.PI / 2), w.m);
    this.meer.position.set(23.8 + 170, DOCK.meer, 0);
    this.meer.receiveShadow = true;
    this.becken = new THREE.Mesh(new THREE.PlaneGeometry(DOCK.x1 - DOCK.x0 + 1.4, 34, 40, 26).rotateX(-Math.PI / 2), w.m);
    this.becken.position.set((DOCK.x0 + DOCK.x1) / 2 + 0.3, -1, 0);
    this.becken.visible = false;
    this.becken.receiveShadow = true;
    g.add(this.meer, this.becken);

    // Docktor
    const t = new Bauer(0.02);
    t.dazu(kasten(1.0, 5.9, 28.4, 0.3), F.petrol, { p: [0, 2.7, 0] });
    for (let i = -6; i <= 6; i++) t.dazu(kasten(0.5, 5.3, 0.45, 0.16), F.tuerkis, { p: [-0.6, 2.6, i * 2.15] });
    for (const y of [1.1, 3.1, 5.0]) t.dazu(kasten(0.55, 0.4, 28, 0.15), F.tuerkis, { p: [-0.6, y, 0] });
    t.dazu(kasten(1.5, 0.3, 28.4, 0.12), F.holz, { p: [0, 5.75, 0] });
    for (let i = -6; i <= 6; i++) t.dazu(wurst(0.06, 0.8), F.gelb, { p: [0.5, 6.3, i * 2.15] });
    t.dazu(wurst(0.06, 25.8), F.gelb, { p: [0.5, 6.8, 0], r: [Math.PI / 2, 0, 0] });
    this.tor = t.netz();
    this.tor.position.x = DOCK.x1 + 0.4;
    g.add(this.tor);

    // Lichtkegel des Leuchtturms
    const kegel = new THREE.CylinderGeometry(0.6, 7, 70, 20, 12, true).translate(0, -35, 0).rotateZ(Math.PI / 2);
    const kp = kegel.attributes.position, kf = new Float32Array(kp.count * 3);
    for (let i = 0; i < kp.count; i++) kf.fill((1 - Math.min(1, Math.abs(kp.getX(i)) / 70)) ** 1.6, i * 3, i * 3 + 3);
    kegel.setAttribute('color', new THREE.BufferAttribute(kf, 3));
    this.lichtkegel = new THREE.Mesh(kegel, new THREE.MeshBasicMaterial({ color: 0xffe3a0, vertexColors: true, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.lichtkegel.position.set(78, 24.6, -30);
    g.add(this.lichtkegel);

    for (let i = 0; i < 4; i++) {
      const b = new Bauer(0.02), farbe = [F.blau, F.gelb, F.tanne, F.dunkelrot][i];
      b.dazu(kugel(1, 16), farbe, { s: [3, 1, 1.1] });
      b.dazu(kasten(4.6, 0.3, 1.7, 0.12), F.creme, { p: [0, 0.55, 0] });
      b.dazu(kasten(1.5, 1.4, 1.2, 0.25), F.weiss, { p: [-0.7, 1.3, 0] });
      b.dazu(kasten(1.8, 0.2, 1.5, 0.09), farbe, { p: [-0.7, 2.05, 0] });
      b.dazu(zyl(0.05, 0.07, 3), F.holz, { p: [0.7, 2.1, 0] });
      const m = b.netz(knetStandard(), false);
      m.position.set([44, 60, 38, 92][i], DOCK.meer + 0.2, [26, -12, -34, 30][i]);
      m.rotation.y = i * 1.7;
      this.boote.push(m);
      g.add(m);
    }
    // Hafenmöwen am Himmel (nur Kulisse)
    for (let i = 0; i < 5; i++) {
      const v = new THREE.Group();
      const k = new Bauer(0); k.dazu(kugel(0.22, 8), F.weiss, { s: [1.9, 0.8, 0.8] });
      v.add(k.netz(knetStandard(), false));
      for (const s of [1, -1]) {
        const f = new Bauer(0); f.dazu(kugel(0.5, 8), 0xdfe0dc, { p: [0, 0, s * 0.55], s: [0.35, 0.09, 1.15] });
        const m = f.netz(knetStandard(), false); m.name = s > 0 ? 'l' : 'r'; v.add(m);
      }
      this.moewenKreis.push(v);
      g.add(v);
    }

    // Liegende Muscheln am Boden, wachsen mit dem Fortschritt
    const n = 900;
    this.haufen = new THREE.InstancedMesh(pockenGeo, jetzt(mitSparfassung(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }))), n);
    const r = zufall(11), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = -15.5 + r() * 30, breit = 4.4 * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.abs(x) / 16.2, 3)));
      const z = (r() < 0.5 ? 1 : -1) * (breit * (0.5 + r() * 0.35) + Math.pow(r(), 2) * 1.8);
      const s = 0.07 + r() * 0.07;
      q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
      m4.compose(new THREE.Vector3(x, 0.03 + r() * 0.05, z), q, new THREE.Vector3(s, s * 1.2, s));
      this.haufen.setMatrixAt(i, m4);
      this.haufen.setColorAt(i, c.setHex([0xf3e6cd, 0xe9d3ae, 0xdcc6a4, 0xe8c4ae][i % 4]));
    }
    this.haufen.receiveShadow = true;
    this.haufen.count = 0;
    this.haufen.frustumCulled = false;
    g.add(this.haufen);

    this.radio = this.radioBauen();
    this.radio.position.copy(this.radioOrt);
    g.add(this.radio);
    for (const [x, z] of [[-12, 12], [10, 12]]) {
      const l = new THREE.PointLight(0xffb868, 0, 26, 1.6);
      l.position.set(x, 7.6, z);
      this.laternen.push(l);
      g.add(l);
    }
  }

  private boden() {
    const b = new Bauer(0.02), r = zufall(3);
    const toene = [F.stein, F.stein2, F.stein3, 0xb09b83, 0xbda98f];
    for (let x = DOCK.x0 + 1.9; x < DOCK.x1; x += 3.9) for (let z = -13; z <= 13.1; z += 3.7) {
      b.dazu(kasten(3.84, 0.5, 3.64, 0.16), toene[Math.floor(r() * 5)], { p: [x, -0.25 + (r() - 0.5) * 0.025, z], r: [0, (r() - 0.5) * 0.015, 0] });
    }
    // Kielblöcke und Stützen
    for (let x = -12.5; x <= 12.6; x += 2.5) {
      b.dazu(kasten(1.05, 0.5, 2.4, 0.13), F.dunkelholz, { p: [x, 0.25, 0], r: [0, (r() - 0.5) * 0.1, 0] });
      b.dazu(kasten(0.95, 0.42, 1.7, 0.13), F.holz, { p: [x, 0.68, 0], r: [0, (r() - 0.5) * 0.1, 0] });
    }
    // Schienen fürs Portal
    for (const z of [6.7, -6.7]) b.dazu(kasten(44, 0.09, 0.22, 0.04), F.grau, { p: [-0.5, 0.03, z] });
    // Abflussrinnen, Kisten, Taurollen, Fässer
    for (const z of [9.6, -9.6]) b.dazu(kasten(42, 0.05, 0.34, 0.02), 0x7d6c5b, { p: [-0.5, 0.012, z] });
    const taurolle = (x: number, y: number, z: number, f: number) => { for (let i = 0; i < 3; i++) b.dazu(ring(0.5 - i * 0.05, 0.12, undefined, 18), f, { p: [x, y + 0.12 + i * 0.2, z], r: [Math.PI / 2, 0, i] }); };
    taurolle(-20.5, 0, 10.6, F.creme); taurolle(16.5, 0, -11.5, F.sand); taurolle(-6, 0, -12, F.creme);
    const fass = (x: number, z: number, f: number) => { b.dazu(zyl(0.42, 0.42, 1.15, 0.12), f, { p: [x, 0.58, z] }); for (const y of [0.3, 0.86]) b.dazu(ring(0.43, 0.045, undefined, 18), F.grau, { p: [x, y, z], r: [Math.PI / 2, 0, 0] }); };
    fass(19.8, 10.9, F.blau); fass(20.8, 10.2, F.orange); fass(20.2, -11.2, F.tanne); fass(-21.4, -10.8, F.rot);
    const kiste = (x: number, z: number, s: number, d: number) => {
      b.dazu(kasten(s, s * 0.8, s, 0.08), F.holz, { p: [x, s * 0.4, z], r: [0, d, 0] });
      for (const y of [0.12, 0.68]) b.dazu(kasten(s * 1.06, s * 0.14, s * 1.06, 0.04), F.dunkelholz, { p: [x, s * y, z], r: [0, d, 0] });
    };
    kiste(-17.2, 11.6, 1.05, 0.2); kiste(-15.8, 12.1, 0.8, -0.3); kiste(18.5, -11.8, 1.1, 0.4); kiste(-14, -12, 0.9, 0.1); kiste(-12.9, -12.1, 0.9, 0.6);
    return b.netz();
  }

  private waende() {
    const b = new Bauer(0.03), r = zufall(9);
    const toene = [0xb39e86, 0xa7917a, 0xbfab91, 0x9f8b76];
    const reihe = (y: number, h: number, abstand: number, tief: number) => {
      for (const s of [1, -1]) for (let x = DOCK.x0 - 1; x < DOCK.x1 + 1; x += 3.4) {
        b.dazu(kasten(3.36, h, tief, 0.24), toene[Math.floor(r() * 4)], { p: [x + 1.7, y, s * (abstand + tief / 2)], r: [0, (r() - 0.5) * 0.012, 0] });
      }
      for (let z = -14; z < 14; z += 3.5) b.dazu(kasten(tief, h, 3.46, 0.24), toene[Math.floor(r() * 4)], { p: [DOCK.x0 - (abstand - 14) - tief / 2, y, z + 1.75] });
    };
    reihe(0.93, 1.86, 14, 3); reihe(2.8, 1.86, 15.1, 3); reihe(4.66, 1.86, 16.2, 3);
    // Algenstreifen als Knetwurst auf halber Höhe
    for (const s of [1, -1]) b.dazu(wurst(0.09, 45), 0x7f8a5a, { p: [-0.5, 3.76, s * 15.14], r: [0, 0, Math.PI / 2] });
    // Treppe an der Heckwand
    for (let i = 0; i < 12; i++) b.dazu(kasten(1.0, 0.5, 2.0, 0.1), F.stein3, { p: [DOCK.x0 + 0.9 - i * 0.4 + 0.6, 0.22 + i * 0.47, -8 ], });
    // Kai
    for (const s of [1, -1]) b.dazu(kasten(120, 1.2, 70, 0.3), 0xb29a7e, { p: [-35, 5.0, s * (19 + 35)] });
    b.dazu(kasten(70, 1.2, 40, 0.3), 0xb29a7e, { p: [-62, 5.0, 0] });
    for (const s of [1, -1]) for (let x = -22; x < 23; x += 6.4) {
      b.dazu(zyl(0.3, 0.24, 0.8, 0.12), F.dunkel, { p: [x, 5.95, s * 17.6] });
      b.dazu(zyl(0.42, 0.36, 0.22, 0.1), F.dunkel, { p: [x, 6.35, s * 17.6] });
    }
    // Leitersprossen und Laternen
    for (const [x, s] of [[4, 1], [-16, -1], [14, -1]] as const) for (let i = 0; i < 4; i++) b.dazu(wurst(0.05, 0.6), F.gelb, { p: [x, 0.4 + i * 0.4, s * 13.93], r: [0, 0, Math.PI / 2] });
    const lampen = new Bauer(0);
    for (const s of [1, -1]) for (const x of [-20, -5, 10]) {
      b.dazu(zyl(0.09, 0.14, 4.4), F.navy, { p: [x, 7.8, s * 18.4] });
      b.dazu(rohr([[x, 9.9, s * 18.4], [x, 10.5, s * 18.1], [x, 10.4, s * 17.4], [x, 10.0, s * 17.2]], 0.07), F.navy);
      b.dazu(zyl(0.12, 0.42, 0.34), F.navy, { p: [x, 9.95, s * 17.2] });
      lampen.dazu(kugel(0.24, 10), 0xffdf9c, { p: [x, 9.72, s * 17.2] });
    }
    // Poller-Boje, Rettungsring an der Wand
    b.dazu(ring(0.55, 0.16), F.orange, { p: [-9, 2.7, 14.98] });
    b.dazu(ring(0.55, 0.16), F.orange, { p: [9, 2.7, -14.98] });
    const g = new THREE.Group();
    g.add(b.netz(), lampen.netz(lampenMaterial, false));
    return g;
  }

  private stadt() {
    const b = new Bauer(0.04), l = new Bauer(0), r = zufall(21);
    const waende = [F.rosa, F.creme, F.sand, 0x9dbab0, 0xd98d6a, 0xc7d0c4, F.gelb, 0xb9c6d2];
    const daecher = [F.dunkelrot, 0x8c4a35, F.navy, F.petrol];
    const haus = (x: number, z: number, w: number, h: number, dreh: number, i: number) => {
      const dir = dreh, cx = Math.cos(dir), sx = Math.sin(dir);
      const o = (a: number, y: number, c: number): [number, number, number] => [x + a * cx + c * sx, 5.6 + y, z - a * sx + c * cx];
      b.dazu(kasten(w, h, w * 0.9, 0.35), waende[i % 8], { p: o(0, h / 2, 0), r: [0, dir, 0] });
      b.dazu(zyl(0.12, w * 0.82, w * 0.62, 0.12, 4), daecher[i % 4], { p: o(0, h + w * 0.28, 0), r: [0, dir + Math.PI / 4, 0] });
      b.dazu(kasten(0.6, 1.5, 0.6, 0.12), F.dunkelrot, { p: o(w * 0.25, h + w * 0.38, 0.4), r: [0, dir, 0] });
      b.dazu(kasten(1, 1.8, 0.2, 0.09), F.dunkelholz, { p: o(-w * 0.2, 0.9, w * 0.45), r: [0, dir, 0] });
      for (let e = 0; e < Math.floor(h / 2.4); e++) for (const a of [-0.26, 0.22]) {
        if (e === 0 && a < 0) continue;
        b.dazu(kasten(1.25, 1.35, 0.16, 0.07), F.weiss, { p: o(w * a, 1.5 + e * 2.3, w * 0.45), r: [0, dir, 0] });
        if (r() < 0.75) l.dazu(kasten(0.95, 1.05, 0.2, 0.06), 0xffcf80, { p: o(w * a, 1.5 + e * 2.3, w * 0.45 + 0.02), r: [0, dir, 0] });
      }
    };
    let i = 0;
    for (let x = -44; x < 22; x += 7.2 + r() * 1.6) haus(x, -31 - r() * 4, 5.4 + r() * 1.4, 5 + r() * 4, 0, i++);
    for (let x = -40; x < 14; x += 8.6 + r() * 2) haus(x, 33 + r() * 4, 5.4 + r() * 1.6, 4.6 + r() * 3.4, Math.PI, i++);
    for (let z = -20; z < 22; z += 8.4) haus(-42 - r() * 4, z, 5.6 + r(), 5 + r() * 4, Math.PI / 2, i++);
    // Kirchturm
    b.dazu(kasten(4, 15, 4, 0.4), F.weiss, { p: [-50, 13, -42] });
    b.dazu(zyl(0.1, 3.3, 9, 0.1, 6), F.petrol, { p: [-50, 25, -42] });
    b.dazu(kugel(0.5), F.gelb, { p: [-50, 29.8, -42] });
    // Hafenkran in der Ferne
    for (const [x, z, f] of [[18, -38, F.gelb], [-8, 46, F.orange]] as const) {
      for (const [a, c] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) b.dazu(wurst(0.28, 9), f, { p: [x + a, 10.5, z + c] });
      b.dazu(kasten(5.4, 1.2, 5.4, 0.3), f, { p: [x, 15.6, z] });
      b.dazu(kasten(3, 3, 3, 0.5), F.weiss, { p: [x, 17.6, z] });
      b.dazu(wurst(0.35, 17), f, { p: [x + 6, 24, z], r: [0, 0, -0.75] });
      b.dazu(wurst(0.05, 12), F.dunkel, { p: [x + 12, 24, z] });
    }
    // Bäume, Hügel
    for (let k = 0; k < 16; k++) {
      const x = -60 + r() * 74, z = (r() < 0.5 ? -1 : 1) * (24 + r() * 4);
      b.dazu(zyl(0.18, 0.26, 2.2), F.dunkelholz, { p: [x, 6.6, z] });
      b.dazu(kugel(1.3 + r() * 0.5, 10), k % 2 ? F.gruen : F.tanne, { p: [x, 8.4, z], s: [1, 1.1, 1] });
    }
    for (let k = 0; k < 9; k++) b.dazu(kugel(1, 18), k % 2 ? 0x8c9c6b : 0x7f9576, { p: [-120 + k * 26, 2, (k % 2 ? -1 : 1) * (95 + r() * 25)], s: [28 + r() * 12, 13 + r() * 9, 20] });
    for (let k = 0; k < 4; k++) b.dazu(kugel(1, 18), 0x86987e, { p: [150, 3, -120 + k * 34], s: [18, 8 + r() * 6, 20] });
    const g = new THREE.Group();
    const m = b.netz(knetStandard(), false), n = l.netz(lampenMaterial, false);
    g.add(m, n);
    return g;
  }

  private leuchtturm() {
    const b = new Bauer(0.05), l = new Bauer(0), x = 78, z = -30;
    b.dazu(kugel(1, 18), 0x9c8c78, { p: [x, 3, z], s: [11, 4.4, 9] });
    for (let i = 0; i < 14; i++) b.dazu(kugel(1, 10), i % 2 ? 0x8f8272 : 0xa79883, { p: [x + Math.cos(i * 0.45) * 10, 4.6, z + Math.sin(i * 0.45) * 8.5], s: [1.8, 1.2, 1.5] });
    const r = (y: number) => 3 - y * 0.075;
    for (let i = 0; i < 5; i++) b.dazu(zyl(r(i * 3.4 + 3.4), r(i * 3.4), 3.45, 0.12, 22), i % 2 ? F.weiss : F.rot, { p: [x, 7 + 1.7 + i * 3.4, z] });
    b.dazu(zyl(2.5, 2.3, 0.6, 0.2), F.navy, { p: [x, 23.4, z] });
    b.dazu(ring(2.35, 0.09), F.weiss, { p: [x, 24.5, z], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 8; i++) b.dazu(wurst(0.07, 0.9), F.weiss, { p: [x + Math.cos(i * 0.785) * 2.35, 24, z + Math.sin(i * 0.785) * 2.35] });
    l.dazu(zyl(1.15, 1.15, 2.1, 0.2), 0xffe7a8, { p: [x, 24.7, z] });
    for (let i = 0; i < 6; i++) b.dazu(wurst(0.08, 1.9), F.navy, { p: [x + Math.cos(i * 1.047) * 1.25, 24.7, z + Math.sin(i * 1.047) * 1.25] });
    b.dazu(zyl(0.3, 1.8, 1.4, 0.15), F.rot, { p: [x, 26.4, z] });
    b.dazu(kugel(0.35), F.gelb, { p: [x, 27.3, z] });
    b.dazu(kasten(4, 3, 3.4, 0.4), F.weiss, { p: [x - 4.6, 7.6, z + 1.6] });
    b.dazu(zyl(0.15, 3.2, 2, 0.1, 4), F.dunkelrot, { p: [x - 4.6, 10, z + 1.6], r: [0, 0.785, 0] });
    const g = new THREE.Group();
    g.add(b.netz(knetStandard(), false), l.netz(lampenMaterial, false));
    return g;
  }

  private radioBauen() {
    const b = new Bauer(0.004), l = new Bauer(0);
    b.dazu(kasten(0.72, 0.46, 0.28, 0.12), F.tuerkis, { p: [0, 0.1, 0] });
    b.dazu(zyl(0.15, 0.15, 0.06, 0.02), F.creme, { p: [-0.17, 0.1, -0.14], r: [Math.PI / 2, 0, 0] });
    for (let i = -2; i <= 2; i++) b.dazu(wurst(0.012, 0.2), F.navy, { p: [-0.17 + i * 0.045, 0.1, -0.175] });
    b.dazu(zyl(0.05, 0.05, 0.06, 0.015), F.rot, { p: [0.12, 0.0, -0.15], r: [Math.PI / 2, 0, 0] });
    b.dazu(zyl(0.05, 0.05, 0.06, 0.015), F.gelb, { p: [0.25, 0.0, -0.15], r: [Math.PI / 2, 0, 0] });
    l.dazu(kasten(0.27, 0.1, 0.03, 0.014), 0xffc870, { p: [0.18, 0.18, -0.145] });
    b.dazu(rohr([[-0.25, 0.3, 0], [-0.2, 0.46, 0], [0.2, 0.46, 0], [0.25, 0.3, 0]], 0.03), F.creme);
    b.dazu(wurst(0.012, 0.6), F.stahl, { p: [0.36, 0.6, 0.05], r: [0, 0, -0.35] });
    const g = new THREE.Group();
    g.add(b.netz(), l.netz(lampenMaterial, false));
    return g;
  }

  schritt(dt: number, nacht: number, fortschritt: number, takt: number) {
    this.uhr += dt;
    this.wasserZeit.value = this.uhr;
    this.lichtkegel.rotation.y = this.uhr * 0.5;
    (this.lichtkegel.material as THREE.MeshBasicMaterial).opacity = 0.02 + nacht * 0.17;
    this.boote.forEach((b, i) => { b.position.y = DOCK.meer + 0.25 + Math.sin(this.uhr * 0.9 + i * 2) * 0.14; b.rotation.z = Math.sin(this.uhr * 0.7 + i) * 0.05; });
    this.moewenKreis.forEach((v, i) => {
      const w = this.uhr * (0.12 + i * 0.013) + i * 1.9, R = 24 + i * 6;
      v.position.set(Math.cos(w) * R + i * 5, 20 + i * 2.6 + Math.sin(this.uhr * 0.4 + i) * 1.5, Math.sin(w) * R);
      v.rotation.y = -w - Math.PI / 2;
      const f = Math.sin(this.uhr * 6 + i) * (Math.sin(this.uhr * 0.6 + i * 2) > 0 ? 0.5 : 0.08);
      v.children[1].rotation.x = -f; v.children[2].rotation.x = f;
    });
    for (const l of this.laternen) l.intensity = nacht * 90;
    this.haufen.count = Math.floor(Math.min(1, fortschritt * 1.4) * 900);
    this.radio.scale.set(1 + takt * 0.05, 1 - takt * 0.06, 1 + takt * 0.05);
  }
  haufenZeigen(an: boolean) { this.haufen.visible = an; }
}
