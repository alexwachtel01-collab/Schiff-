import * as THREE from 'three';
import { deckHoehe, rumpfNormale, rumpfPunkt, RUMPF } from '../logik/rumpf';
import type { Pockenfeld } from '../logik/pocken';
import { Bauer, F, GLSL_RAUSCH, kasten, knetStandard, KNET, kugel, lampenMaterial, ring, rohr, wurst, zyl } from './knet';

const MB = 1024, MH = 256;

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

  constructor() {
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
      s.uniforms.maske = { value: this.textur };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKp; varying vec2 vMu;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKp=position; vMu=uv;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vKp; varying vec2 vMu; uniform sampler2D maske; float gSauber; float gRau;\n${GLSL_RAUSCH}`)
        .replace('#include <color_fragment>', `
          float gr = kn(vKp*3.1), gf = kn(vKp*11.);
          float vv = fract(vMu.y*2.)/.98; 
          gSauber = smoothstep(.36,.6, texture2D(maske, vMu).r + (gf-.5)*.28);
          float wl = vKp.y + (gr-.5)*.05;
          vec3 rot = vec3(.68,.055,.035), weiss = vec3(.93,.85,.71), dunkel = vec3(.035,.09,.15);
          vec3 lackf = wl < ${RUMPF.wasserlinie.toFixed(2)} ? rot : weiss;
          lackf = (wl > ${(RUMPF.wasserlinie).toFixed(2)} && wl < ${(RUMPF.wasserlinie + 0.24).toFixed(2)}) ? dunkel : lackf;
          float band = smoothstep(.862,.866,vv)*(1.-smoothstep(.915,.919,vv));
          lackf = mix(lackf, rot, band);
          vec3 dreck = mix(vec3(.13,.14,.075), vec3(.25,.2,.11), gr);
          dreck = mix(dreck, vec3(.09,.12,.09), smoothstep(.55,.8,gf));
          diffuseColor.rgb = mix(dreck, lackf*(.95+.1*gr), gSauber);
          gRau = gr*.7+gf*.3;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.96, .2+.1*gr, gSauber);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float hh = gRau*mix(.12,.012,gSauber) + gSauber*-.03;
            vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx);
            float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2);
            normal=normalize(abs(det)*normal-g); }`)
        .replace('#include <opaque_fragment>', `{ float saum=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            outgoingLight += diffuseColor.rgb*vec3(1.,.75,.5)*saum*.5; }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'lack' + KNET.fein;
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
          b.dazu(rohr(pts, 0.095, pts.length * 3, 7), F.navy);
          for (const e of [pts[0], pts[pts.length - 1]]) b.dazu(kugel(0.095, 8), F.navy, { p: e });
        }
        lauf += 0.76;
      }
    }
  }

  private fenster() {
    const b = new Bauer(0), r = new Bauer(0);
    const g = 0x8a6a35, glas = 0xffd98c;
    for (const s of [1, -1]) {
      for (let i = 0; i < 6; i++) {
        const x = -6.6 + i * 2.3 + (i > 1 ? 0.4 : 0) - (i > 3 ? 0.2 : 0);
        if (Math.abs(x + 1.4) < 0.8) continue;
        r.dazu(kasten(1.3, 1.1, 0.14, 0.07), F.navy, { p: [x, 9.9, s * 2.8] });
        b.dazu(kasten(1.02, 0.82, 0.14, 0.06), glas, { p: [x, 9.9, s * 2.83] });
      }
      for (const x of [0.2, 1.6, 3.0]) {
        r.dazu(kasten(1.2, 1.15, 0.14, 0.07), F.navy, { p: [x, 12.65, s * 2.25] });
        b.dazu(kasten(0.95, 0.9, 0.14, 0.06), glas, { p: [x, 12.65, s * 2.28] });
      }
    }
    for (const z of [-1.4, 0, 1.4]) {
      r.dazu(kasten(0.14, 1.2, 1.2, 0.07), F.navy, { p: [3.9, 12.65, z] });
      b.dazu(kasten(0.14, 0.95, 0.95, 0.06), glas, { p: [3.93, 12.65, z] });
    }
    void g;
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
