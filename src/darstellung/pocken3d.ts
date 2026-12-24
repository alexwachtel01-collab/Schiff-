import * as THREE from 'three';
import type { Pockenfeld } from '../logik/pocken';
import { jetzt, mitSparfassung } from './knet';
import { zufall } from '../logik/zufall';

const TEILE_U = 12, TEILE_V = 3, ARTEN = 4;

/** Eine Pockenart: Umriss als Ringe [Radius, Höhe], Zahl der Kalkplatten, Tiefe der Fugen, Farbe innen. */
interface Art { ringe: [number, number][]; platten: number; fuge: number; bauch: number; innen: number; streifen: number }
const FORMEN: Art[] = [
  // Sternpocke: der klassische Vulkan
  { ringe: [[1.02, -0.1], [0.94, 0.2], [0.76, 0.54], [0.56, 0.88], [0.43, 0.84], [0.35, 0.5], [0, 0.66]], platten: 6, fuge: 0.1, bauch: 0.03, innen: 0x6b2f45, streifen: 0.0 },
  // Tulpenpocke: hoch, oben ausgestellt, gestreift
  { ringe: [[0.74, -0.1], [0.66, 0.36], [0.68, 0.82], [0.8, 1.24], [0.66, 1.2], [0.42, 0.74], [0, 0.9]], platten: 6, fuge: 0.09, bauch: 0.05, innen: 0x7d2348, streifen: 0.6 },
  // Napfpocke: breit und flach mit großer Öffnung
  { ringe: [[1.16, -0.1], [1.12, 0.16], [0.96, 0.4], [0.76, 0.52], [0.63, 0.47], [0.52, 0.2], [0, 0.34]], platten: 8, fuge: 0.06, bauch: 0.02, innen: 0x1d5c60, streifen: 0.25 },
  // Rosettenpocke: Platten wie Blütenblätter
  { ringe: [[1.2, -0.06], [1.14, 0.17], [0.84, 0.44], [0.52, 0.68], [0.38, 0.62], [0.27, 0.36], [0, 0.5]], platten: 7, fuge: 0.24, bauch: 0.08, innen: 0x8a3d22, streifen: 0.0 },
];
const RAND = new THREE.Color(0xfff3df);

/**
 * Pocke in drei Feinheiten. `color` ist die Eigenfarbe (Rand, Öffnung), `maske` sagt dem Material:
 * x = wie viel Farbe der einzelnen Pocke, y = Schattierung, z = gehört zum Fächer.
 */
export function pockenGeometrie(guete: 0 | 1 | 2, art = 0, schlicht = false): THREE.BufferGeometry {
  const a = FORMEN[art], fein = guete === 2;
  const n = fein ? a.platten * 3 : guete ? 8 : 6;
  const wahl = fein ? [0, 1, 2, 3, 4, 5, 6] : guete ? [0, 2, 3, 5, 6] : [0, 3, 6];
  const pos: number[] = [], col: number[] = [], maske: number[] = [], idx: number[] = [];
  const innen = new THREE.Color(a.innen), c = new THREE.Color();
  const ecke = (x: number, y: number, z: number, f: THREE.Color, anteil: number, ton: number, faecher = 0) => {
    pos.push(x, y, z);
    if (schlicht) c.copy(f).lerp(RAND, anteil).multiplyScalar(ton); else c.copy(f);
    col.push(c.r, c.g, c.b); maske.push(anteil, ton, faecher);
    return pos.length / 3 - 1;
  };
  wahl.forEach((k, nr) => {
    const [r, y] = a.ringe[k];
    for (let i = 0; i < n; i++) {
      const w = (i / n) * Math.PI * 2, naht = fein && i % 3 === 0 && k < 5, mitte = 1 - k / 6;
      const f = fein && k < 5 ? (naht ? 1 - a.fuge * (0.5 + mitte) : 1 + a.bauch) : 1;
      const zacke = k === 3 || k === 4 ? (naht ? -0.07 : 0.03) : 0;
      const hell = k === 3 || k === 4 ? (fein ? 0.58 : 0.34) : k === 2 ? 0.16 : 0;
      const streif = fein && k < 4 && i % 3 === 1 ? a.streifen : 0;
      const ton = (k === 0 ? 0.42 : k === 1 ? 0.78 : k === 2 ? 0.98 : k < 5 ? 1.08 : k === 5 ? 0.5 : 0.95) * (naht ? 0.62 : 1);
      if (k < 5) ecke(Math.cos(w) * r * f, y + zacke, Math.sin(w) * r * f, RAND, 1 - Math.max(hell, streif), ton);
      else ecke(Math.cos(w) * r * (fein ? 1 : 1.25), fein ? y : a.ringe[3][1] * 0.72, Math.sin(w) * r * (fein ? 1 : 1.25), innen, 0.12, fein ? ton : 0.55);
    }
    if (nr) for (let i = 0; i < n; i++) {
      const p = (nr - 1) * n + i, q = (nr - 1) * n + ((i + 1) % n), s = nr * n + i, t = nr * n + ((i + 1) % n);
      idx.push(p, s, q);
      if (r > 0) idx.push(q, s, t);
    }
  });
  if (fein && !schlicht) {
    // Fächer: fünf weiche Rispen, die das Material auf- und zugehen lässt
    const h = a.ringe[3][1], zart = new THREE.Color(0xffc2a0), spitze = new THREE.Color(0xfff0d8);
    for (let i = 0; i < 5; i++) {
      const w = (i - 2) * 0.42, x = Math.sin(w), y = Math.cos(w);
      const u1 = ecke(x * 0.08 - 0.05, h * 0.6, 0.02, zart, 0, 0.8, 1), u2 = ecke(x * 0.08 + 0.05, h * 0.6, -0.02, zart, 0, 0.8, 1);
      const m1 = ecke(x * 0.42 - 0.06 * y, h * 0.75 + y * 0.42, 0.1, zart, 0, 1.05, 1), m2 = ecke(x * 0.42 + 0.06 * y, h * 0.75 + y * 0.42, 0.1, zart, 0, 1.05, 1);
      const o = ecke(x * 0.72, h * 0.75 + y * 0.7, 0.3, spitze, 0, 1.1, 1);
      idx.push(u1, u2, m1, u2, m2, m1, m1, m2, o, u1, m1, u2, u2, m1, m2, m1, o, m2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('maske', new THREE.Float32BufferAttribute(maske, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Farbfamilien des Riffs. Jede Zone der Bordwand hat ihre eigene. */
const FAMILIEN = [
  [0x8f5a9c, 0xab72ad, 0x7a5499, 0xc489b2], // Pflaume
  [0xe86f58, 0xf08a6a, 0xd95a54, 0xf4a27e], // Koralle
  [0xf0b468, 0xf4c985, 0xe89f55, 0xf6d9a6], // Aprikose
  [0xf3e4c8, 0xead6b4, 0xf7ecd6, 0xdccbb0], // Creme
  [0x6dbba4, 0x92d0b4, 0x4fa598, 0xb4e0c4], // Minze
  [0xe58aa2, 0xf0a9b4, 0xd66c8c, 0xf6c8c6], // Rosé
].map((f) => f.map((h) => new THREE.Color(h)));

/** Weiche Welle über die Bordwand, etwa -1..1. */
const zone = (x: number, y: number, s: number, k: number) =>
  (Math.sin(x * 0.31 * k + s * 1.7 + y * 0.35) + Math.sin(x * 0.19 * k - y * 0.8 + s * 4.1 + 2) + Math.sin(x * 0.67 * k + y * 1.15 * k + s)) / 2.4;

export function pockenMaterial(zeit: { value: number }): THREE.MeshStandardMaterial {
  const mat = mitSparfassung(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }));
  mat.envMapIntensity = 0.75;
  for (const m of [mat, mat.userData.spar as THREE.Material]) {
    const vorher = m === mat ? null : m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      vorher?.call(m, s, r);
      s.uniforms.zeit = zeit;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 maske; uniform float zeit; varying vec3 vPocke;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 eigen = vec3(1.);
          #ifdef USE_INSTANCING_COLOR
            eigen = instanceColor.rgb;
          #endif
          vPocke = mix(color.rgb, eigen, maske.x) * maske.y;
          #ifdef USE_INSTANCING
          if (maske.z > .5) {
            float ph = dot(instanceMatrix[3].xyz, vec3(3.1, 4.7, 2.3));
            float auf = smoothstep(.1, .8, sin(zeit * .8 + ph)) * step(.45, fract(ph * .37));
            transformed = mix(vec3(0., .3, 0.), transformed + vec3(sin(zeit * 2.1 + ph) * .07, 0., 0.) * position.y, auf);
          }
          #endif`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPocke;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb *= vPocke;')
        .replace('#include <opaque_fragment>', m === mat ? `{ float saum = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5);
            outgoingLight += diffuseColor.rgb*(vec3(1.,.74,.52)*saum*.55 + .06); }
          #include <opaque_fragment>` : '#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => (m === mat ? 'pocke-voll' : 'pocke-spar');
  }
  return mat;
}

interface Teil { netz: THREE.InstancedMesh; ids: number[]; mitte: THREE.Vector3; guete: number; art: number; proben: number[] }

/** Alle 12.000 Pocken als InstancedMesh, in Abschnitte geteilt, damit Unsichtbares nicht gezeichnet wird. */
export class Pocken3D {
  gruppe = new THREE.Group();
  private teile: Teil[] = [];
  private teilVon = new Int16Array(12000);
  private platz = new Int16Array(12000);
  /** Schlichte Form für Haufen, Förderband und Splitter. */
  readonly fernGeo = pockenGeometrie(1, 0, true);
  private geos = FORMEN.map((_, a) => ([0, 1, 2] as const).map((g) => pockenGeometrie(g, a)));
  readonly farbe: THREE.Color[] = [];
  /** Halbmesser je Pocke in Metern, für Splitter und Bewuchs. */
  readonly mass = new Float32Array(12000);
  private basis: Float32Array;
  private gewackelt: number[] = [];
  readonly zeit = { value: 0 };

  constructor(private f: Pockenfeld, entfernt: Uint8Array) {
    const r = zufall(7);
    const mat = pockenMaterial(this.zeit);
    const eimer: number[][] = Array.from({ length: TEILE_U * TEILE_V * 2 * ARTEN }, () => []);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), dreh = new THREE.Quaternion(), oben = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
    this.basis = new Float32Array(f.anzahl * 16);
    for (let i = 0; i < f.anzahl; i++) {
      const x = f.x[i], y = f.y[i], s = f.seite[i];
      // Unten Pflaume und Koralle, oben Aprikose und Creme, dazwischen Inseln in Minze und Rosé.
      const lage = (y - 1.6) / 7.2 + zone(x, y, s, 1) * 0.24 + (r() - 0.5) * 0.16, insel = zone(x + 11, y * 1.3 + 3, -s, 1.6);
      let fam = lage < 0.2 ? 0 : lage < 0.5 ? 1 : lage < 0.98 ? 2 : 3;
      if (insel > 0.48) fam = 4; else if (insel < -0.5) fam = 5;
      const reihe = FAMILIEN[fam];
      this.farbe.push(reihe[Math.floor(r() * reihe.length)].clone().multiplyScalar(0.9 + r() * 0.2));
      const w = zone(x * 1.5 - 7, y * 1.4, s, 2.1) + (r() - 0.5) * 0.7;
      const art = w < -0.42 ? 2 : w < 0.2 ? 0 : w < 0.55 ? 3 : 1;
      n.set(f.nx[i] + (r() - 0.5) * 0.35, f.ny[i] + (r() - 0.5) * 0.35, f.nz[i] + (r() - 0.5) * 0.35).normalize();
      q.setFromUnitVectors(oben, n).multiply(dreh.setFromAxisAngle(oben, r() * 6.28));
      // Dicke Brocken sitzen zwischen vielen kleinen.
      const g = 0.106 * f.groesse[i] * (r() < 0.09 ? 1.55 : 0.92 + r() * 0.22);
      this.mass[i] = g;
      m.compose(new THREE.Vector3(x, y, f.z[i]), q, new THREE.Vector3(g, g * (0.9 + r() * 0.45), g));
      m.toArray(this.basis, i * 16);
      const t = (Math.min(TEILE_U - 1, Math.floor(f.u[i] * TEILE_U)) * TEILE_V * 2 + Math.min(TEILE_V - 1, Math.floor((i / f.anzahl) * TEILE_V)) * 2 + (s > 0 ? 1 : 0)) * ARTEN + art;
      this.teilVon[i] = t;
      if (!entfernt[i]) eimer[t].push(i);
    }
    eimer.forEach((ids, nr) => {
      const art = nr % ARTEN;
      const netz = new THREE.InstancedMesh(this.geos[art][1], jetzt(mat), Math.max(1, ids.length));
      netz.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const kiste = new THREE.Box3(), p = new THREE.Vector3();
      ids.forEach((id, k) => {
        netz.instanceMatrix.array.set(this.basis.subarray(id * 16, id * 16 + 16), k * 16);
        netz.setColorAt(k, this.farbe[id]);
        this.platz[id] = k;
        kiste.expandByPoint(p.set(f.x[id], f.y[id], f.z[id]));
      });
      if (!ids.length) netz.setColorAt(0, new THREE.Color());
      netz.count = ids.length;
      netz.boundingSphere = kiste.isEmpty() ? new THREE.Sphere(new THREE.Vector3(), 0.1) : kiste.getBoundingSphere(new THREE.Sphere());
      netz.boundingSphere.radius += 0.3;
      netz.receiveShadow = true;
      netz.visible = ids.length > 0;
      this.gruppe.add(netz);
      this.teile.push({ netz, ids, mitte: netz.boundingSphere.center, guete: 1, art, proben: ids.filter((_, k) => k % 7 === 0) });
    });
  }

  entfernen(id: number) {
    const t = this.teile[this.teilVon[id]], k = this.platz[id], letzte = t.ids.length - 1;
    if (t.ids[k] !== id) return;
    const a = t.netz.instanceMatrix.array, c = t.netz.instanceColor!.array;
    if (k !== letzte) {
      a.copyWithin(k * 16, letzte * 16, letzte * 16 + 16);
      c.copyWithin(k * 3, letzte * 3, letzte * 3 + 3);
      t.ids[k] = t.ids[letzte];
      this.platz[t.ids[k]] = k;
    }
    t.ids.pop();
    t.netz.count = t.ids.length;
    t.netz.visible = t.ids.length > 0;
    t.netz.instanceMatrix.needsUpdate = true;
    t.netz.instanceColor!.needsUpdate = true;
  }

  /** Lässt die angekratzten Pocken wackeln und zurückspringen. */
  wackeln(ids: number[], staerke: number, zeit: number, farbe?: THREE.Color, anteil = 0) {
    for (const id of this.gewackelt) if (!ids.includes(id)) { this.setzen(id, 0, 0); this.toenen(id); }
    for (const id of ids) { this.setzen(id, staerke, zeit); this.toenen(id, farbe, anteil); }
    this.gewackelt = ids.slice();
  }
  /** Färbt eine einzelne Pocke ein, etwa mit Frost oder Glut. Ohne Farbe kommt ihre eigene zurück. */
  private toenen(id: number, farbe?: THREE.Color, anteil = 0) {
    const t = this.teile[this.teilVon[id]], k = this.platz[id];
    if (t.ids[k] !== id) return;
    const a = t.netz.instanceColor!.array, e = this.farbe[id], f = farbe ?? e;
    a[k * 3] = e.r + (f.r - e.r) * anteil; a[k * 3 + 1] = e.g + (f.g - e.g) * anteil; a[k * 3 + 2] = e.b + (f.b - e.b) * anteil;
    t.netz.instanceColor!.needsUpdate = true;
  }
  private beben: { id: number; ab: number; kraft: number }[] = [];
  private bebenUhr = 0;
  /** Druckwelle: die Pocken ringsum schaukeln, außen später und schwächer. */
  erschuettern(mitte: number, radius: number) {
    const f = this.f;
    this.beben.length = 0; this.bebenUhr = 0;
    for (const t of this.teile) for (const id of t.ids) {
      const d = Math.hypot(f.x[id] - f.x[mitte], f.y[id] - f.y[mitte], f.z[id] - f.z[mitte]);
      if (d < radius) this.beben.push({ id, ab: d * 0.13, kraft: 1 - d / radius });
    }
  }
  private bebenSchritt(dt: number) {
    if (!this.beben.length) return;
    this.bebenUhr += dt;
    let lebt = false;
    for (const b of this.beben) {
      const t = this.bebenUhr - b.ab;
      if (t < 0) { lebt = true; continue; }
      const s = t < 0.45 ? b.kraft * (1 - t / 0.45) * 1.1 : 0;
      if (s) lebt = true;
      if (!this.gewackelt.includes(b.id)) this.setzen(b.id, s, this.bebenUhr);
    }
    if (!lebt) this.beben.length = 0;
  }
  private setzen(id: number, s: number, zeit: number) {
    const t = this.teile[this.teilVon[id]], k = this.platz[id];
    if (t.ids[k] !== id) return;
    const a = t.netz.instanceMatrix.array, b = this.basis, o = id * 16;
    for (let i = 0; i < 16; i++) a[k * 16 + i] = b[o + i];
    if (s) {
      const f = this.f, w = Math.sin(zeit * 47 + id) * s, h = Math.cos(zeit * 39 + id * 2) * s;
      // Quer zur Rumpfnormale rütteln und leicht abheben
      a[k * 16 + 12] += f.nz[id] * w * 0.03 + f.nx[id] * s * 0.03;
      a[k * 16 + 13] += h * 0.03;
      a[k * 16 + 14] += -f.nx[id] * w * 0.03 + f.nz[id] * s * 0.03;
      for (let i = 0; i < 3; i++) a[k * 16 + 4 + i] += (a[k * 16 + i] * w + a[k * 16 + 8 + i] * h) * 0.45;
    }
    t.netz.instanceMatrix.needsUpdate = true;
  }

  /** Nahe Abschnitte fein, ferne grob, abgewandte gar nicht. */
  schritt(auge: THREE.Vector3, naheGrenze: number, dt = 0) {
    this.zeit.value += dt;
    this.bebenSchritt(dt);
    const f = this.f, v = this.gruppe.parent!.position;
    for (const t of this.teile) {
      if (!t.ids.length) continue;
      const d = t.mitte.distanceTo(auge) - t.netz.boundingSphere!.radius;
      const g = d < naheGrenze - 2.5 && naheGrenze ? 2 : d < (naheGrenze ? 24 : 5) ? 1 : 0;
      if (g !== t.guete) { t.guete = g; t.netz.geometry = this.geos[t.art][g]; }
      t.netz.visible = t.proben.some((i) => (auge.x - v.x - f.x[i]) * f.nx[i] + (auge.y - v.y - f.y[i]) * f.ny[i] + (auge.z - v.z - f.z[i]) * f.nz[i] > -0.35);
    }
  }
}
