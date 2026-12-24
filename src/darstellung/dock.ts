import * as THREE from 'three';
import { zufall } from '../logik/zufall';
import { bodenbild, kachelfries, torbild } from './malerei';
import { Hafenleben } from './hafenleben';
import { Bauer, F, GLSL_RAUSCH, kasten, knetStandard, kugel, lampenMaterial, ring, rohr, wurst, zyl, jetzt, mitSparfassung, KNET, sparsam } from './knet';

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
  private leben = sparsam(() => new Hafenleben());

  constructor(pockenGeo: THREE.BufferGeometry) {
    const g = this.gruppe;
    g.add(this.boden(), this.waende(), sparsam(() => this.stadt()), this.leuchtturm(), this.leben.gruppe, this.gemaltes());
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
    for (const i of [-6.4, -3.2, 3.2, 6.4]) { t.dazu(kasten(0.4, 5.5, 0.4, 0.14), F.tuerkis, { p: [-0.62, 2.7, i * 2.15] }); for (let k = 0; k < 7; k++) t.dazu(kugel(0.075, 7), 0xf0c868, { p: [-0.83, 0.5 + k * 0.76, i * 2.15] }); }
    for (const y of [0.2, 5.3]) t.dazu(kasten(0.45, 0.34, 28, 0.13), F.tuerkis, { p: [-0.62, y, 0] });
    t.dazu(kasten(1.5, 0.3, 28.4, 0.12), F.holz, { p: [0, 5.75, 0] });
    for (let i = -6; i <= 6; i++) t.dazu(wurst(0.06, 0.8), F.gelb, { p: [0.5, 6.3, i * 2.15] });
    t.dazu(wurst(0.06, 25.8), F.gelb, { p: [0.5, 6.8, 0], r: [Math.PI / 2, 0, 0] });
    this.tor = t.netz();
    const bild = this.fernbild(torbild(), 0.45), tafel = new THREE.Mesh(new THREE.PlaneGeometry(27.6, 5.1).rotateY(-Math.PI / 2), bild);
    tafel.position.set(-0.56, 2.74, 0); tafel.receiveShadow = true; this.tor.add(tafel);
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
      this.haufen.setColorAt(i, c.setHex([0xf3e6cd, 0xf0b468, 0xe88a70, 0x92d0b4, 0xab72ad, 0xf0a9b4, 0xf5d3a4][i % 7]));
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

  private fernbild(map: THREE.Texture, rauh: number, klar = false) {
    const m = new THREE.MeshStandardMaterial({ map, roughness: rauh, transparent: klar, depthWrite: !klar, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.envMapIntensity = 0.8;
    return jetzt(mitSparfassung(m));
  }

  /** Bemalter Boden, Kachelfriese an den Mauern und Pfützen, in denen sich der Himmel spiegelt. */
  private gemaltes() {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.PlaneGeometry(47, 28).rotateX(-Math.PI / 2), this.fernbild(bodenbild(KNET.fein), 0.9, true));
    b.position.set(-0.5, 0.034, 0); b.receiveShadow = true; b.renderOrder = 1; g.add(b);
    const fries = kachelfries(), glasur = this.fernbild(fries, 0.22);
    const band = (lang: number, x: number, y: number, z: number, dreh: number) => {
      const p = new THREE.PlaneGeometry(lang, 1.0), uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (lang / 6.15));
      const m = new THREE.Mesh(p, glasur); m.position.set(x, y, z); m.rotation.y = dreh; m.receiveShadow = true; g.add(m);
    };
    for (const s of [1, -1]) band(48, -0.5, 4.75, s * 16.13, s > 0 ? Math.PI : 0);
    band(29, DOCK.x0 - 2.13, 4.75, 0, Math.PI / 2);
    const nass = new THREE.MeshStandardMaterial({ color: 0x8fc3cf, roughness: 0.08, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    nass.envMapIntensity = 2.2;
    const r = zufall(15), pm = jetzt(mitSparfassung(nass));
    for (const [x, z, s] of [[-17, 8.6, 1.5], [-8.5, -9.4, 1.8], [2.5, 9.2, 1.3], [12.5, -8.4, 1.6], [15.5, 7.8, 1.2], [-1, -11.4, 1.1]]) {
      const f = new THREE.Shape();
      const n = 11, pk: THREE.Vector2[] = []; for (let i = 0; i < n; i++) { const w = (i / n) * 6.283, q = s * (0.7 + r() * 0.45); pk.push(new THREE.Vector2(Math.cos(w) * q * 1.4, Math.sin(w) * q * 0.75)); }
      f.setFromPoints(new THREE.CatmullRomCurve3(pk.map((p) => new THREE.Vector3(p.x, p.y, 0)), true).getPoints(44).map((p) => new THREE.Vector2(p.x, p.y)));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2), pm); m.position.set(x, 0.042, z); m.renderOrder = 2; g.add(m);
    }
    return g;
  }

  private boden() {
    const b = new Bauer(0.02), r = zufall(3);
    const toene = [0xcdb596, 0xbba48a, 0xd9c4a4, 0xc4a58c, 0xb3ab96, 0xd2b08e];
    for (let x = DOCK.x0 + 1.9; x < DOCK.x1; x += 3.9) for (let z = -13; z <= 13.1; z += 3.7) {
      b.dazu(kasten(3.84, 0.5, 3.64, 0.16), toene[Math.floor(r() * 6)], { p: [x, -0.25 + (r() - 0.5) * 0.025, z], r: [0, (r() - 0.5) * 0.015, 0] });
    }
    // Kielblöcke und Stützen
    for (let x = -12.5; x <= 12.6; x += 2.5) {
      b.dazu(kasten(1.05, 0.5, 2.4, 0.13), F.petrol, { p: [x, 0.25, 0], r: [0, (r() - 0.5) * 0.1, 0] });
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
    const warm = [0xd2b08c, 0xc39a78, 0xdcc3a0, 0xcaa58a, 0xb99c80, 0xd8ab86], nass = [0x7d9384, 0x6b8a84, 0x93a08a, 0x86907c, 0x779a90, 0xa39f86];
    const reihe = (y: number, h: number, abstand: number, tief: number, toene = warm) => {
      for (const s of [1, -1]) for (let x = DOCK.x0 - 1; x < DOCK.x1 + 1; x += 3.4) {
        b.dazu(kasten(3.36, h, tief, 0.24), toene[Math.floor(r() * 4)], { p: [x + 1.7, y, s * (abstand + tief / 2)], r: [0, (r() - 0.5) * 0.012, 0] });
      }
      for (let z = -14; z < 14; z += 3.5) b.dazu(kasten(tief, h, 3.46, 0.24), toene[Math.floor(r() * 4)], { p: [DOCK.x0 - (abstand - 14) - tief / 2, y, z + 1.75] });
    };
    reihe(0.93, 1.86, 14, 3, nass); reihe(2.8, 1.86, 15.1, 3); reihe(4.66, 1.86, 16.2, 3);
    // Algenstreifen als Knetwurst auf halber Höhe
    for (const s of [1, -1]) b.dazu(wurst(0.09, 45), 0xe8b04a, { p: [-0.5, 1.9, s * 14.02], r: [0, 0, Math.PI / 2] });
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
    const waende = [0xf2a598, 0xfbeeda, 0xf7d08a, 0x9fd0c0, 0xee9a72, 0xd3dfc4, 0xf5c04a, 0xa9c8dc];
    const daecher = [0xc4452f, 0xd9703f, F.navy, F.petrol], laeden = [F.petrol, F.rot, F.tanne, F.blau];
    const haus = (x: number, z: number, w: number, h: number, dreh: number, i: number) => {
      const dir = dreh, cx = Math.cos(dir), sx = Math.sin(dir);
      const o = (a: number, y: number, c: number): [number, number, number] => [x + a * cx + c * sx, 5.6 + y, z - a * sx + c * cx];
      b.dazu(kasten(w, h, w * 0.9, 0.35), waende[i % 8], { p: o(0, h / 2, 0), r: [0, dir, 0] });
      b.dazu(zyl(0.12, w * 0.82, w * 0.62, 0.12, 4), daecher[i % 4], { p: o(0, h + w * 0.28, 0), r: [0, dir + Math.PI / 4, 0] });
      b.dazu(kasten(0.6, 1.5, 0.6, 0.12), F.dunkelrot, { p: o(w * 0.25, h + w * 0.38, 0.4), r: [0, dir, 0] });
      b.dazu(kasten(1, 1.8, 0.2, 0.09), F.dunkelholz, { p: o(-w * 0.2, 0.9, w * 0.45), r: [0, dir, 0] });
      // Dachkante, Sockel und Ladenmarkise
      b.dazu(kasten(w * 1.12, 0.28, w * 1.0, 0.12), F.creme, { p: o(0, h + 0.02, 0), r: [0, dir, 0] });
      b.dazu(kasten(w * 1.03, 0.55, w * 0.93, 0.12), 0xb98f74, { p: o(0, 0.2, 0), r: [0, dir, 0] });
      b.dazu(ring(0.55, 0.09, Math.PI, 14), F.creme, { p: o(-w * 0.2, 1.75, w * 0.46), r: [0, dir, 0] });
      if (i % 2) for (let k = 0; k < 6; k++) b.dazu(kasten(0.4, 0.09, 1.2, 0.03), k % 2 ? F.weiss : laeden[i % 4], { p: o(w * 0.02 + k * 0.4, 2.55, w * 0.45 + 0.5), r: [0.42, dir, 0, ] });
      else { b.dazu(wurst(0.04, 0.6, 6), F.navy, { p: o(w * 0.36, 2.9, w * 0.45 + 0.35), r: [Math.PI / 2, dir, 0] }); b.dazu(zyl(0.42, 0.42, 0.1, 0.03, 16), F.gelb, { p: o(w * 0.36, 2.4, w * 0.45 + 0.55), r: [0, dir, Math.PI / 2] }); }
      for (let e = 0; e < Math.floor(h / 2.4); e++) for (const a of [-0.26, 0.22]) {
        if (e === 0 && a < 0) continue;
        for (const q of [-0.92, 0.92]) b.dazu(kasten(0.5, 1.4, 0.12, 0.05), laeden[i % 4], { p: o(w * a + q, 1.5 + e * 2.3, w * 0.45 + 0.03), r: [0, dir, 0] });
        if (e) { b.dazu(kasten(1.4, 0.26, 0.4, 0.08), F.holz, { p: o(w * a, 0.72 + e * 2.3, w * 0.45 + 0.2), r: [0, dir, 0] }); for (let k = 0; k < 5; k++) { b.dazu(kugel(0.19, 6), k % 2 ? 0x5f9a4a : 0x7fae4c, { p: o(w * a - 0.5 + k * 0.25, 0.93 + e * 2.3, w * 0.45 + 0.22) }); b.dazu(new THREE.SphereGeometry(0.12, 5, 4), [0xf2768a, 0xf7c84a, 0xfff3dc, 0xe9566a][(k + i) % 4], { p: o(w * a - 0.45 + k * 0.24, 1.08 + e * 2.3, w * 0.45 + 0.32) }); } }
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
      b.dazu(kugel(1.3 + r() * 0.5, 10), [0x7fae4c, 0x4d8a5a, 0xf4a6b4, 0xb2cf7c][k % 4], { p: [x, 8.4, z], s: [1, 1.1, 1] });
    }
    for (let k = 0; k < 9; k++) b.dazu(kugel(1, 18), [0x9db86a, 0x7fa878, 0xb7c47a][k % 3], { p: [-120 + k * 26, 2, (k % 2 ? -1 : 1) * (95 + r() * 25)], s: [28 + r() * 12, 13 + r() * 9, 20] });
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
    this.leben.schritt(dt);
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
