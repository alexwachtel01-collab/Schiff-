import * as THREE from 'three';
import { deckHoehe, rumpfNormale, rumpfPunkt, RUMPF } from '../logik/rumpf';
import type { Pockenfeld } from '../logik/pocken';
import { bemalung } from './bemalung';
import { Bauer, F, GLSL_RAUSCH, kasten, knetStandard, KNET, kugel, lampenMaterial, ring, rohr, wurst, zyl } from './knet';

const MB = 1024, MH = 256;
const BULLAUGEN = [0.3, 0.38, 0.46, 0.54, 0.62];

/** Berta: Rumpf mit freikratzbarem Lack, dazu Deck, Haus, Schornstein und Kleinkram. */
export class Berta {
  gruppe = new THREE.Group();
  private daten = new Uint8Array(MB * MH);
  private textur = new THREE.DataTexture(this.daten, MB, MH, THREE.RedFormat);
  private schmutzig = false;
  private rauch: THREE.Mesh[] = [];
  private schraube: THREE.Mesh;
  private wimpel: THREE.Mesh;
  private uhr = 0;
  dampf = 0.4;
  schraubeAn = 0;
  lackMaterial: THREE.MeshStandardMaterial;
  private bild: THREE.CanvasTexture;

  constructor() {
    this.bild = bemalung(KNET.fein ? 4096 : 2048);
    this.textur.minFilter = this.textur.magFilter = THREE.LinearFilter;
    this.textur.needsUpdate = true;
    this.lackMaterial = this.lack();
    for (const s of [1, -1]) {
      const m = new THREE.Mesh(this.rumpfNetz(s), this.lackMaterial);
      m.castShadow = m.receiveShadow = true;
      this.gruppe.add(m);
    }
    this.gruppe.add(this.aufbauten());
    this.gruppe.add(this.fenster());
    // Schraube
    const b = new Bauer(0);
    b.dazu(kugel(0.28), F.gelb, { s: [1.3, 1, 1] });
    for (let i = 0; i < 4; i++) {
      const w = (i / 4) * Math.PI * 2;
      b.dazu(kugel(0.5), F.gelb, { p: [0, Math.cos(w) * 0.6, Math.sin(w) * 0.6], r: [w, 0.5, 0], s: [0.18, 1, 0.6] });
    }
    this.schraube = b.netz();
    this.schraube.position.set(-14.5, 2.5, 0);
    this.gruppe.add(this.schraube);
    this.wimpel = this.wimpelkette();
    this.gruppe.add(this.wimpel);
    const mat = new THREE.MeshLambertMaterial({ color: 0xfff1de, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 7; i++) {
      const p = new THREE.Mesh(kugel(0.5, 10), mat);
      p.visible = false;
      this.rauch.push(p);
      this.gruppe.add(p);
    }
  }

  private rumpfNetz(seite: number) {
    const NU = 128, NV = 44;
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      const u = 0.5 - 0.5 * Math.cos((i / NU) * Math.PI) * 1, v = j / NV;
      const p = rumpfPunkt(u, v, seite), n = rumpfNormale(u, v, seite);
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v * 0.49 + (seite > 0 ? 0.505 : 0.005));
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j, b = a + NV + 1;
      if (seite > 0) idx.push(a, b, b + 1, a, b + 1, a + 1); else idx.push(a, b + 1, b, a, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  private lack() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0, side: THREE.DoubleSide });
    m.envMapIntensity = 1.6;
    m.onBeforeCompile = (s) => {
      s.uniforms.maske = { value: this.textur }; s.uniforms.bild = { value: this.bild };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKp; varying vec2 vMu;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKp=position; vMu=uv;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vKp; varying vec2 vMu; uniform sampler2D maske, bild; float gSauber; float gRau; float gFuge;\n${GLSL_RAUSCH}`)
        .replace('#include <color_fragment>', `
          float gr = kn(vKp*3.1), gf = kn(vKp*11.);
          float vv = fract(vMu.y*2.)/.98; 
          gSauber = smoothstep(.36,.6, texture2D(maske, vMu).r + (gf-.5)*.28);
          float wl = vKp.y + (gr-.5)*.03;
          vec3 rot = vec3(.74,.06,.04), weiss = vec3(.95,.86,.70), dunkel = vec3(.03,.085,.16);
          vec3 lackf = wl < ${RUMPF.wasserlinie.toFixed(2)} ? mix(rot*.72, rot, smoothstep(1.,4.4,vKp.y)) : weiss;
          lackf = (wl > ${(RUMPF.wasserlinie).toFixed(2)} && wl < ${(RUMPF.wasserlinie + 0.24).toFixed(2)}) ? dunkel : lackf;
          float band = smoothstep(.862,.866,vv)*(1.-smoothstep(.915,.919,vv));
          lackf = mix(lackf, rot, band);
          vec4 mal = texture2D(bild, vMu);
          lackf = mix(lackf, mal.rgb, mal.a);
          // Planken: leicht verschiedene Töne, Fugen und versetzte Stöße
          float nah = clamp(1.-length(vViewPosition)/34.,0.,1.);
          float pl = vv*24., reihe = floor(pl), st = vMu.x*2.6 + fract(reihe*.618+.17);
          float ton = kh(vec3(reihe*1.7+3., floor(st)*2.3+1., floor(vMu.y*2.)+.5));
          float br = fwidth(pl)*1.2+.035, bs = fwidth(st)*1.2+.004;
          float fu = min(fract(pl), 1.-fract(pl)), fs = min(fract(st), 1.-fract(st));
          gFuge = max(1.-smoothstep(0.,br,fu), (1.-smoothstep(0.,bs,fs))*.6)*mix(.35,1.,nah)*min(1.,.05/br+.25);
          lackf *= (.95+.09*ton)*(1.-gFuge*.3);
          // Unter den Pocken: Algenteppich mit Moos und rosa Kalkkruste
          float gg = ${KNET.fein ? 'kn(vKp*1.1+7.)' : 'gr'};
          vec3 dreck = mix(vec3(.022,.085,.075), vec3(.10,.17,.045), smoothstep(.3,.75,gr));
          dreck = mix(dreck, vec3(.30,.10,.12), smoothstep(.62,.8,gg)*.7);
          dreck = mix(dreck, vec3(.24,.30,.09), smoothstep(.6,.85,gf)*.55);
          float kante = 1.-abs(gSauber*2.-1.);
          diffuseColor.rgb = mix(dreck, lackf*(.96+.08*gr), gSauber) * (1.-kante*.35);
          gRau = gr*.7+gf*.3;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.85, .17+.1*gr+gFuge*.6, gSauber);')
        .replace('#include <normal_fragment_maps>', !KNET.fein ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
          { float hh = gRau*mix(.13,.006,gSauber) + gSauber*-.035 - gFuge*gSauber*.006;
            vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx);
            float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2);
            normal=normalize(abs(det)*normal-g); }`)
        .replace('#include <opaque_fragment>', `{ float saum=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            outgoingLight += diffuseColor.rgb*vec3(1.,.75,.5)*saum*.5; }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'lack3' + KNET.fein;
    return m;
  }

  /** Legt rund um eine Pocke den Lack frei. */
  freilegen(f: Pockenfeld, id: number) {
    const u = f.u[id], v = f.v[id];
    const cx = u * MB, cy = (v * 0.49 + (f.seite[id] > 0 ? 0.505 : 0.005)) * MH;
    // Nahe Bug und Heck ist der Rumpf in u gestaucht, der Fleck wird dort breiter.
    const rx = (0.21 / RUMPF.laenge) * MB * (1 + 1.6 * Math.pow(Math.abs(2 * u - 1), 10)), ry = 0.021 * 0.49 * MH;
    const lo = f.seite[id] > 0 ? MH / 2 : 0, hi = lo + MH / 2 - 1;
    // Unterste und oberste Reihe räumen bis zum Rand mit auf.
    const y0 = v < 0.21 ? lo : Math.max(lo, Math.floor(cy - ry * 1.6)), y1 = v > 0.955 ? hi : Math.min(hi, Math.ceil(cy + ry * 1.6));
    for (let y = y0; y <= y1; y++) for (let x = Math.max(0, Math.floor(cx - rx * 1.6)); x <= Math.min(MB - 1, cx + rx * 1.6); x++) {
      let dy = (y + 0.5 - cy) / ry;
      if ((v < 0.21 && y < cy) || (v > 0.955 && y > cy)) dy *= 0.1;
      const d = Math.hypot((x + 0.5 - cx) / rx, dy);
      const w = Math.max(0, Math.min(255, (1.75 - d) * 255));
      const i = y * MB + x;
      if (w > this.daten[i]) this.daten[i] = w;
    }
    this.schmutzig = true;
  }
  allesFrei() { this.daten.fill(255); this.schmutzig = true; }

  private aufbauten() {
    const b = new Bauer(0.018);
    const reling: [number, number, number][] = [];
    const N = 40;
    for (let i = 0; i <= N; i++) { const u = 0.5 - 0.5 * Math.cos((i / N) * Math.PI); const p = rumpfPunkt(u, 1, 1); reling.push([p.x, p.y + 0.02, p.z]); }
    const rund = [...reling, ...reling.slice(1, -1).reverse().map(([x, y, z]) => [x, y, -z] as [number, number, number])];
    b.dazu(rohr(rund, 0.2, 160, 8, true), F.navy);
    // Scheuerleiste
    for (const s of [1, -1]) {
      const l: [number, number, number][] = [];
      for (let i = 1; i < N; i++) { const u = i / N; const p = rumpfPunkt(u, 1, s), n = rumpfNormale(u, 1, s); l.push([p.x + n.x * 0.05, p.y - 0.36, p.z + n.z * 0.05]); }
      b.dazu(rohr(l, 0.1, 90, 6), F.holz);
    }
    // Deck
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= 60; i++) { const u = i / 60, p = rumpfPunkt(u, 0.985, 1); const y = deckHoehe(u) - 0.35; pos.push(p.x, y, p.z, p.x, y, -p.z); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } }
    const deck = new THREE.BufferGeometry();
    deck.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); deck.setIndex(idx); deck.computeVertexNormals();
    const na = deck.attributes.normal as THREE.BufferAttribute;
    if (na.getY(30) < 0) { deck.setIndex(idx.reverse()); deck.computeVertexNormals(); }
    b.dazu(deck, F.holz);
    // Deckshaus
    b.dazu(kasten(15, 2.7, 5.6, 0.5), F.weiss, { p: [-2.6, 9.6, 0] });
    b.dazu(kasten(15.8, 0.42, 6.5, 0.2), F.rot, { p: [-2.6, 11.05, 0] });
    b.dazu(kasten(15.1, 0.35, 5.72, 0.12), F.rot, { p: [-2.6, 8.62, 0] });
    // Brücke
    b.dazu(kasten(4.6, 2.5, 4.5, 0.5), F.weiss, { p: [1.6, 12.4, 0] });
    b.dazu(kasten(5.5, 0.42, 5.5, 0.2), F.rot, { p: [1.6, 13.8, 0] });
    b.dazu(kugel(0.35), F.gelb, { p: [1.6, 14.15, 0], s: [1, 0.8, 1] });
    // Schornstein
    b.dazu(zyl(1.0, 1.15, 3.4, 0.2), F.rot, { p: [-4.6, 12.8, 0], r: [0, 0, 0.08] });
    b.dazu(zyl(1.07, 1.1, 0.7, 0.15), F.weiss, { p: [-4.66, 13.5, 0], r: [0, 0, 0.08] });
    b.dazu(zyl(1.12, 1.05, 0.5, 0.15), F.navy, { p: [-4.75, 14.55, 0], r: [0, 0, 0.08] });
    b.dazu(zyl(0.75, 0.75, 0.1, 0.04), F.dunkel, { p: [-4.77, 14.82, 0], r: [0, 0, 0.08] });
    // Mast mit Rah
    b.dazu(zyl(0.1, 0.16, 5.2, 0.05), F.holz, { p: [0.4, 16.4, 0] });
    b.dazu(wurst(0.07, 2.4), F.holz, { p: [0.4, 17.4, 0], r: [Math.PI / 2, 0, 0] });
    b.dazu(kugel(0.2), F.gelb, { p: [0.4, 19.05, 0] });
    // Rettungsringe, Bänke, Boot, Poller
    for (const s of [1, -1]) {
      for (const x of [-8.4, -1.4]) {
        b.dazu(ring(0.42, 0.13), F.orange, { p: [x, 9.7, s * 2.92] });
        for (let i = 0; i < 4; i++) b.dazu(kasten(0.14, 0.32, 0.3, 0.05), F.weiss, { p: [x + Math.cos(i * 1.571 + 0.78) * 0.42, 9.7 + Math.sin(i * 1.571 + 0.78) * 0.42, s * 2.92], r: [0, 0, i * 1.571 + 0.78 + 1.571] });
      }
      b.dazu(kugel(1, 16), F.orange, { p: [-7.6, 11.95, s * 1.9], s: [1.9, 0.62, 0.7] });
      b.dazu(kasten(3.4, 0.16, 0.9, 0.07), F.creme, { p: [-7.6, 12.25, s * 1.9] });
      b.dazu(kasten(0.2, 0.7, 0.2, 0.05), F.stahl, { p: [-8.7, 11.5, s * 1.9] });
      b.dazu(kasten(0.2, 0.7, 0.2, 0.05), F.stahl, { p: [-6.5, 11.5, s * 1.9] });
      b.dazu(zyl(0.22, 0.17, 0.6, 0.08), F.dunkel, { p: [9.6, 9.05, s * 1.9] });
      b.dazu(zyl(0.22, 0.17, 0.6, 0.08), F.dunkel, { p: [-12.4, 8.9, s * 2.2] });
    }
    b.dazu(kasten(2.4, 0.22, 0.6, 0.08), F.holz, { p: [7.2, 9.0, 1.2] });
    b.dazu(kasten(2.4, 0.22, 0.6, 0.08), F.holz, { p: [7.2, 9.0, -1.2] });
    b.dazu(kasten(1.8, 0.8, 1.8, 0.2), F.tuerkis, { p: [10.2, 9.1, 0] });
    b.dazu(zyl(0.12, 0.12, 0.7), F.gelb, { p: [3.6, 14.2, 0.9], r: [0, 0, Math.PI / 2] });
    b.dazu(zyl(0.34, 0.12, 0.3), F.gelb, { p: [4.05, 14.2, 0.9], r: [0, 0, -Math.PI / 2] });
    // Ruder und Wellenbock
    b.dazu(kasten(1.0, 2.7, 0.24, 0.11), F.dunkelrot, { p: [-15.35, 2.7, 0] });
    b.dazu(zyl(0.13, 0.13, 3.4), F.dunkel, { p: [-14.95, 3.6, 0] });
    b.dazu(wurst(0.2, 1.6), F.dunkelrot, { p: [-13.7, 2.5, 0], r: [0, 0, Math.PI / 2] });
    // Kielbalken
    const kl: [number, number, number][] = [];
    for (let i = 0; i <= 20; i++) { const p = rumpfPunkt(i / 20, 0, 1); kl.push([p.x, p.y, 0]); }
    b.dazu(rohr(kl, 0.17, 60, 6), F.dunkelrot);
    const vs: [number, number, number][] = [];
    for (let i = 0; i <= 12; i++) { const p = rumpfPunkt(1, i / 12, 1); vs.push([p.x + 0.02, p.y, 0]); }
    b.dazu(rohr(vs, 0.17, 30, 6), F.dunkelrot);
    this.schriftzug(b);
    this.schmuck(b);
    // Anker
    for (const s of [1, -1]) {
      const p = rumpfPunkt(0.945, 0.68, s), n = rumpfNormale(0.945, 0.68, s);
      const w = Math.atan2(n.x, n.z);
      const o = (d: number): [number, number, number] => [p.x + n.x * 0.16, p.y + d, p.z + n.z * 0.16];
      b.dazu(wurst(0.07, 0.8), F.dunkel, { p: o(0) });
      b.dazu(ring(0.4, 0.08, Math.PI), F.dunkel, { p: o(-0.12), r: [0, w, Math.PI], });
      b.dazu(ring(0.13, 0.05), F.dunkel, { p: o(0.58), r: [0, w, 0] });
    }
    return b.netz();
  }

  /** Bullaugen, Messing, Blumenkästen, Bänke, Katze: alles, was man beim Näherkommen entdeckt. */
  private schmuck(b: Bauer) {
    const messing = 0xe0a83c, blatt = 0x5f9a4a;
    for (const s of [1, -1]) {
      // Bullaugen mit Messingring; das Glas sitzt in fenster()
      for (const u of BULLAUGEN) {
        const p = rumpfPunkt(u, 0.775, s), n = rumpfNormale(u, 0.775, s), w = Math.atan2(n.x, n.z), o = (d: number): [number, number, number] => [p.x + n.x * d, p.y + n.y * d, p.z + n.z * d];
        b.dazu(ring(0.3, 0.075, Math.PI * 2, 20), messing, { p: o(0.02), r: [0, w, 0] });
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.dazu(kugel(0.032, 4), 0xf6d58a, { p: [p.x + n.x * 0.09 + Math.cos(a) * 0.3 * Math.cos(w), p.y + Math.sin(a) * 0.3, p.z + n.z * 0.09 - Math.cos(a) * 0.3 * Math.sin(w)] }); }
      }
      // Zierleisten und Ecksäulen am Deckshaus
      b.dazu(kasten(15.3, 0.1, 0.12, 0.04), messing, { p: [-2.6, 10.78, s * 2.82] });
      b.dazu(kasten(4.8, 0.09, 0.1, 0.04), messing, { p: [1.6, 13.5, s * 2.28] });
      for (let i = 0; i < 30; i++) b.dazu(kugel(0.17, 6), i % 2 ? F.weiss : F.rot, { p: [-10.1 + i * 0.517, 10.86, s * 3.18], s: [1.3, 0.9, 0.5] });
      // Blumenkästen unter jedem zweiten Fenster
      for (const [i, x] of [-6.6, -4.3, 0.7, 2.8].entries()) {
        b.dazu(kasten(1.35, 0.3, 0.36, 0.1), i % 2 ? F.petrol : F.holz, { p: [x, 9.16, s * 3.0] });
        for (let k = 0; k < 6; k++) {
          const xx = x - 0.52 + k * 0.21, h = 9.4 + ((k * 7 + i) % 3) * 0.07;
          b.dazu(kugel(0.14, 5), k % 2 ? blatt : F.tanne, { p: [xx, h - 0.06, s * 3.02] });
          b.dazu(kugel(0.085, 5), [F.rosa, F.gelb, F.rot, 0xfff6e6][(k + i) % 4], { p: [xx + 0.04, h + 0.09, s * 3.1] });
        }
        for (let k = 0; k < 3; k++) b.dazu(new THREE.CapsuleGeometry(0.035, 0.22 + k * 0.05, 1, 5), blatt, { p: [x - 0.4 + k * 0.38, 9.0, s * 3.2], r: [0.15 * s, 0, 0.1 * k] });
      }
      // Messingreling auf dem Hausdach
      for (let i = 0; i <= 6; i++) { const x = -10 + i * 1.5; b.dazu(zyl(0.045, 0.045, 0.8, 0.02, 7), messing, { p: [x, 11.6, s * 3.0] }); b.dazu(kugel(0.08, 7), 0xf6d58a, { p: [x, 12.03, s * 3.0] }); }
      for (const y of [11.65, 11.95]) b.dazu(rohr([[-10, y, s * 3.0], [-5.5, y, s * 3.0], [-1, y, s * 3.0]], 0.035, 12, 6), messing);
      // Lüfter
      b.dazu(zyl(0.24, 0.28, 1.1, 0.08), F.gelb, { p: [-2.2, 11.7, s * 1.7] });
      b.dazu(kugel(0.42, 12), F.gelb, { p: [-2.1, 12.4, s * 1.7], s: [0.85, 1, 1] });
      b.dazu(kugel(0.33, 12), F.rot, { p: [-1.86, 12.42, s * 1.7], s: [0.6, 1, 1] });
      // Fender aus Tauwerk über der Bordwand
      for (const u of [0.24, 0.5, 0.66]) {
        const p = rumpfPunkt(u, 0.95, s), n = rumpfNormale(u, 0.95, s);
        b.dazu(rohr([[p.x, p.y + 0.55, p.z], [p.x + n.x * 0.2, p.y + 0.35, p.z + n.z * 0.26], [p.x + n.x * 0.24, p.y - 0.1, p.z + n.z * 0.24]], 0.035, 8, 5), F.creme);
        b.dazu(wurst(0.2, 0.42, 10), 0xe9e0c8, { p: [p.x + n.x * 0.24, p.y - 0.42, p.z + n.z * 0.24] });
        for (const d of [-0.2, 0, 0.2]) b.dazu(ring(0.2, 0.035, Math.PI * 2, 12), F.blau, { p: [p.x + n.x * 0.24, p.y - 0.42 + d, p.z + n.z * 0.24], r: [Math.PI / 2, 0, 0] });
      }
    }
    // Deckplanken
    for (let i = -3; i <= 3; i++) b.dazu(kasten(20, 0.05, 0.05, 0.02), F.dunkelholz, { p: [-1, 8.56, i * 0.95] });
    // Tür zur Back mit rundem Fenster, davor ein Fußabtreter
    b.dazu(kasten(0.14, 1.9, 1.05, 0.06), F.petrol, { p: [4.95, 9.65, 0] });
    b.dazu(ring(0.24, 0.06, Math.PI * 2, 16), messing, { p: [5.03, 10.05, 0], r: [0, Math.PI / 2, 0] });
    b.dazu(kugel(0.07, 8), messing, { p: [5.08, 9.5, 0.36] });
    // Glocke unter der Brücke
    b.dazu(zyl(0.1, 0.24, 0.32, 0.06), messing, { p: [4.35, 13.25, 0] });
    b.dazu(kugel(0.06, 7), F.dunkel, { p: [4.35, 13.05, 0] });
    // Katze auf dem Brückendach, schaut zum Bug
    const k = 0xe58a3c;
    b.dazu(kugel(0.36, 12), k, { p: [3.1, 14.35, -1.2], s: [1.15, 1, 0.9] });
    b.dazu(kugel(0.26, 12), k, { p: [3.5, 14.8, -1.2] });
    b.dazu(kugel(0.14, 9), 0xfff2de, { p: [3.7, 14.72, -1.2] });
    for (const z of [-0.14, 0.14]) { b.dazu(zyl(0.01, 0.1, 0.18, 0.01, 6), k, { p: [3.48, 15.06, -1.2 + z] }); b.dazu(kugel(0.035, 6), F.dunkel, { p: [3.74, 14.86, -1.2 + z * 0.75] }); }
    b.dazu(rohr([[2.75, 14.2, -1.2], [2.4, 14.25, -1.0], [2.3, 14.65, -0.9], [2.45, 14.9, -0.9]], 0.075, 12, 6), k);
  }

  /** B E R T A als aufgelegte Knetwürste. */
  private schriftzug(b: Bauer) {
    const Z: Record<string, [number, number][][]> = {
      B: [[[0, 0], [0, 1], [0.42, 0.98], [0.52, 0.76], [0.38, 0.54], [0.05, 0.52]], [[0.3, 0.53], [0.6, 0.42], [0.6, 0.12], [0.36, 0], [0, 0]]],
      E: [[[0.55, 1], [0, 1], [0, 0], [0.55, 0]], [[0, 0.52], [0.44, 0.52]]],
      R: [[[0, 0], [0, 1], [0.42, 0.98], [0.54, 0.75], [0.4, 0.52], [0.03, 0.5]], [[0.28, 0.5], [0.58, 0]]],
      T: [[[0, 1], [0.66, 1]], [[0.33, 1], [0.33, 0]]],
      A: [[[0, 0], [0.32, 1], [0.64, 0]], [[0.12, 0.36], [0.52, 0.36]]],
    };
    for (const s of [1, -1]) {
      let lauf = 0;
      for (const ch of 'BERTA') {
        for (const zug of Z[ch]) {
          const pts: [number, number, number][] = [];
          for (let k = 0; k < zug.length; k++) {
            const [ax, ay] = zug[k], [bx, by] = zug[Math.min(zug.length - 1, k + 1)];
            const teile = k === zug.length - 1 ? 1 : 3;
            for (let q = 0; q < teile; q++) {
              const x = ax + ((bx - ax) * q) / teile, y = ay + ((by - ay) * q) / teile;
              // Steuerbord liest man zum Bug hin, Backbord zum Heck hin.
              const meter = (lauf + x) * 1.15, u = s > 0 ? 0.705 + meter / 33 : 0.705 + (4.3 - meter) / 33;
              const v = 0.735 + y * 0.095;
              const p = rumpfPunkt(u, v, s), n = rumpfNormale(u, v, s);
              pts.push([p.x + n.x * 0.05, p.y + n.y * 0.05, p.z + n.z * 0.05]);
            }
          }
          b.dazu(rohr(pts.map(([x, y, z]) => [x, y - 0.03, z - s * 0.045]), 0.135, pts.length * 2, 5), 0xe0a83c);
          b.dazu(rohr(pts, 0.1, pts.length * 2, 6), F.navy);
          for (const e of [pts[0], pts[pts.length - 1]]) b.dazu(kugel(0.095, 8), F.navy, { p: e });
        }
        lauf += 0.76;
      }
    }
  }

  private fenster() {
    const b = new Bauer(0), r = new Bauer(0), glas = 0xffd98c, stoffe = [0xf2b09a, 0xfff1dc, 0x9fd0c0];
    /** Holzrahmen, Sprossen, warmes Glas und geraffte Vorhänge. `quer` dreht das Fenster zum Bug. */
    const bauen = (x: number, y: number, z: number, w: number, h: number, s: number, quer: boolean, i: number) => {
      const o = (dx: number, dy: number, dz: number): [number, number, number] => (quer ? [x + dz, y + dy, z - dx] : [x + dx, y + dy, z + s * dz]);
      const m = (a: number, c: number, d: number): [number, number, number] => (quer ? [d, c, a] : [a, c, d]);
      r.dazu(kasten(...m(w + 0.3, h + 0.3, 0.14), 0.07), F.holz, { p: o(0, 0, 0) });
      b.dazu(kasten(...m(w, h, 0.14), 0.05), glas, { p: o(0, 0, 0.03) });
      r.dazu(kasten(...m(0.055, h, 0.05), 0.02), F.creme, { p: o(0, 0, 0.12) });
      r.dazu(kasten(...m(w, 0.055, 0.05), 0.02), F.creme, { p: o(0, h * 0.12, 0.12) });
      r.dazu(kasten(...m(w + 0.42, 0.1, 0.22), 0.04), F.creme, { p: o(0, -h / 2 - 0.13, 0.06) });
      for (const e of [-1, 1]) for (let k = 0; k < 3; k++) r.dazu(kugel(0.1, 7), stoffe[i % 3], { p: o(e * (w / 2 - 0.08 - k * 0.09), h * 0.3 + k * 0.05, 0.09), s: m(1, 2.6 - k * 0.7, 0.35) });
    };
    for (const s of [1, -1]) {
      [-6.6, -4.3, 0.7, 2.8].forEach((x, i) => bauen(x, 9.95, s * 2.8, 1.05, 0.95, s, false, i));
      [0.2, 1.6, 3.0].forEach((x, i) => bauen(x, 12.65, s * 2.25, 0.88, 0.9, s, false, i + 1));
      for (const u of BULLAUGEN) {
        const p = rumpfPunkt(u, 0.775, s), n = rumpfNormale(u, 0.775, s);
        b.dazu(kugel(0.27, 14), glas, { p: [p.x, p.y, p.z], r: [0, Math.atan2(n.x, n.z), 0], s: [1, 1, 0.14] });
      }
      // Lichterkette unter dem Brückendach und am Hausdach
      for (let i = 0; i < 8; i++) b.dazu(kugel(0.085, 8), [0xffe2a0, 0xffb98a, 0xfff2cf][i % 3], { p: [-0.9 + i * 0.72, 13.5 - Math.sin((i % 2) * 3.14) * 0.1 - (i % 2) * 0.09, s * 2.72] });
    }
    for (const [i, z] of [-1.4, 0, 1.4].entries()) bauen(3.9, 12.65, z, 0.92, 0.95, 1, true, i);
    b.dazu(kugel(0.22, 12), glas, { p: [5.02, 10.05, 0], s: [0.2, 1, 1] });
    const gr = new THREE.Group();
    gr.add(r.netz(), b.netz(lampenMaterial, false));
    return gr;
  }

  private wimpelkette() {
    const b = new Bauer(0), farben = [F.rot, F.gelb, F.tuerkis, F.weiss, F.orange, F.blau];
    const faden = (a: THREE.Vector3, e: THREE.Vector3, n: number) => {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(e, t); p.y -= Math.sin(t * Math.PI) * 1.1; pts.push([p.x, p.y, p.z]); }
      b.dazu(rohr(pts, 0.025, n * 2, 4), F.dunkel);
      for (let i = 1; i < n; i++) b.dazu(zyl(0.24, 0.02, 0.5, 0.02, 3), farben[i % farben.length], { p: [pts[i][0], pts[i][1] - 0.28, 0], s: [1, 1, 0.22] });
    };
    faden(new THREE.Vector3(0.4, 18.6, 0), new THREE.Vector3(14.6, 10.5, 0), 14);
    faden(new THREE.Vector3(0.4, 18.6, 0), new THREE.Vector3(-14.4, 9.3, 0), 16);
    return b.netz(knetStandard(), false);
  }

  schritt(dt: number) {
    this.uhr += dt;
    if (this.schmutzig) { this.textur.needsUpdate = true; this.schmutzig = false; }
    this.schraube.rotation.x += dt * this.schraubeAn * 9;
    this.wimpel.rotation.x = Math.sin(this.uhr * 1.7) * 0.025;
    this.rauch.forEach((p, i) => {
      const t = (this.uhr * 0.22 + i / this.rauch.length) % 1;
      p.visible = this.dampf > 0;
      p.position.set(-4.8 - t * t * 5, 15 + t * 5.5, Math.sin(t * 5 + i) * 0.4);
      p.scale.setScalar((0.4 + t * 1.8) * this.dampf * Math.sin(Math.min(1, t * 6) * 1.57) * (1 - t * t * t));
    });
  }
}
