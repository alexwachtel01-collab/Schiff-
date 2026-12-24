import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Farben der Knetwelt. Alles leicht warm, nichts ganz schwarz oder weiß. */
export const F = {
  rot: 0xd8432f, dunkelrot: 0x9c2c25, weiss: 0xf6ecd9, creme: 0xead7b4, gelb: 0xf5b82e, orange: 0xee7d33,
  holz: 0xb0703f, dunkelholz: 0x7a4a2e, stein: 0xb7a48c, stein2: 0xa8937c, stein3: 0xc6b498, blau: 0x3f7d9b, petrol: 0x2f6a70,
  tuerkis: 0x58a8a0, navy: 0x2b3d57, grau: 0x8c8f92, stahl: 0xa9b3b8, dunkel: 0x3b3436, gruen: 0x7c9a4e, tanne: 0x4d7350,
  rosa: 0xe79a8c, lila: 0x8f7aa8, sand: 0xe0c48d, licht: 0xffe2a0, haut: 0xe9ac84,
} as const;

export const KNET = { fein: true };
/** 0 volle Rundung, 1 sparsamer, 2 grob. Gilt für alle Formen, die gerade entstehen. */
let sparen = 0;
/** Baut Dinge, die klein oder weit weg sind, aus weniger Dreiecken. Auf der Stufe niedrig noch einmal weniger. */
export function sparsam<T>(bauen: () => T): T { const alt = sparen; sparen = KNET.fein ? 1 : 2; try { return bauen(); } finally { sparen = alt; } }
const weniger = (n: number, mindestens: number) => (sparen ? Math.max(mindestens, Math.round(n * (sparen === 1 ? 0.8 : 0.55))) : n);

/** Zu jedem aufwendigen Material gehört ein schlichtes für schwache Geräte. Getauscht wird im ganzen Baum. */
export function mitSparfassung<T extends THREE.MeshStandardMaterial>(m: T): T {
  const l = new THREE.MeshLambertMaterial({ color: m.color, map: m.map, alphaTest: m.alphaTest, depthWrite: m.depthWrite, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, vertexColors: m.vertexColors, transparent: m.transparent, opacity: m.opacity, side: m.side });
  l.emissive.copy(m.emissive); l.emissiveIntensity = m.emissiveIntensity;
  // Der warme Saum bleibt, er macht das Gegenlicht aus.
  l.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ float saum = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); saum*=saum*saum;
      outgoingLight += diffuseColor.rgb*(vec3(1.,.72,.46)*saum*.42+.05); }
      #include <opaque_fragment>`);
  };
  m.userData.spar = l; l.userData.voll = m;
  return m;
}
export function materialStufe(wurzel: THREE.Object3D, voll: boolean) {
  wurzel.traverse((o) => {
    const n = o as THREE.Mesh, m = n.material as THREE.Material | undefined;
    if (!m) return;
    const neu = voll ? m.userData.voll : m.userData.spar;
    if (neu) n.material = neu;
    m.needsUpdate = true; if (neu) neu.needsUpdate = true;
  });
}

const RAUSCH = /* glsl */ `
float kh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float kn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
export const GLSL_RAUSCH = RAUSCH;

/** Matte Knete: Fingerabdrücke, leichte Dellen und ein warmer Saum im Gegenlicht. */
export function knet(opt: THREE.MeshStandardMaterialParameters & { koernung?: number; delle?: number } = {}): THREE.MeshStandardMaterial {
  const { koernung = 1, delle = 1, ...rest } = opt;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, vertexColors: true, ...rest });
  m.envMapIntensity = 0.5;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKp = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vKp;\n${RAUSCH}`)
      .replace('#include <normal_fragment_maps>', KNET.fein ? `#include <normal_fragment_maps>
        { float nah = clamp(1.-length(vViewPosition)/26.,0.,1.);
          vec3 kp = vKp*${(3.2 * koernung).toFixed(2)};
          float gr = kn(kp);
          float ab = sin((gr*7.+kn(vKp*${(9 * koernung).toFixed(2)})*3.)*6.283)*.5+.5;
          float hh = gr*.055*${delle.toFixed(2)} + ab*.0022*nah;
          vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
          vec3 r1=cross(sy,normal), r2=cross(normal,sx);
          float det=dot(sx,r1);
          vec3 g=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2);
          normal=normalize(abs(det)*normal-g*.8);
          diffuseColor.rgb*=.93+.13*gr; }` : '#include <normal_fragment_maps>')
      .replace('#include <opaque_fragment>', `
        { float saum = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          outgoingLight += diffuseColor.rgb*vec3(1.,.72,.46)*saum*.42; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `knet${KNET.fein}${koernung}${delle}`;
  return mitSparfassung(m);
}

type V3 = [number, number, number];
export interface Lage { p?: V3; r?: V3; s?: V3 | number }

export const kasten = (w: number, h: number, d: number, r = 0.12) =>
  sparen === 2 && Math.min(w, h, d) < 0.16 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, KNET.fein && !sparen && Math.max(w, h, d) > 0.3 ? 2 : 1, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
export const kugel = (r: number, fein = 14) => new THREE.SphereGeometry(r, weniger(fein, 6), sparen ? weniger(Math.round(fein * 0.7), 4) : Math.max(6, Math.round(fein * 0.7)));
export const wurst = (r: number, l: number, fein = 10) => new THREE.CapsuleGeometry(r, l, sparen ? 2 : 4, weniger(fein, 5));
export const ring = (R: number, r: number, bogen = Math.PI * 2, fein = 24) => new THREE.TorusGeometry(R, r, weniger(8, 5), weniger(fein, 9), bogen);
/** Zylinder mit weichen Kanten. */
export function zyl(ro: number, ru: number, h: number, kante = 0.05, fein = 18) {
  const stufen = sparen ? 1 : 3;
  const k = Math.min(kante, h / 2.1, Math.max(ro, ru) / 1.5);
  const p: THREE.Vector2[] = [new THREE.Vector2(0, -h / 2)];
  for (let i = 0; i <= stufen; i++) { const w = (i / stufen) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(0.001, ru - k + Math.sin(w) * k), -h / 2 + k - Math.cos(w) * k)); }
  for (let i = 0; i <= stufen; i++) { const w = (i / stufen) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(0.001, ro - k + Math.cos(w) * k), h / 2 - k + Math.sin(w) * k)); }
  p.push(new THREE.Vector2(0, h / 2));
  return new THREE.LatheGeometry(p, weniger(fein, 7));
}
export const rohr = (punkte: V3[], r: number, teile = 24, fein = 8, zu = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte.map((p) => new THREE.Vector3(...p)), zu), weniger(teile, 3), r, weniger(fein, 3), zu);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();

/** Sammelt viele Formen und backt sie zu einem einzigen Netz mit Farben je Ecke. */
export class Bauer {
  private teile: THREE.BufferGeometry[] = [];
  constructor(private unruhe = 0.012) {}

  dazu(geo: THREE.BufferGeometry, farbe: number, lage: Lage = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    const s = lage.s ?? 1;
    _m.compose(new THREE.Vector3(...(lage.p ?? [0, 0, 0])), _q.setFromEuler(_e.set(...(lage.r ?? [0, 0, 0]))),
      typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
    g.applyMatrix4(_m);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const u = this.unruhe;
    if (u) for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      pos.setXYZ(i, x + Math.sin(y * 3.1 + z * 2.3) * u, y + Math.sin(x * 2.7 + z * 3.7) * u, z + Math.sin(x * 3.3 + y * 2.9) * u);
    }
    _c.setHex(farbe);
    const c = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.teile.push(g);
    geo.dispose();
    return this;
  }

  get leer() { return !this.teile.length; }

  geometrie(): THREE.BufferGeometry {
    const g = mergeGeometries(this.teile, false)!;
    this.teile.forEach((t) => t.dispose());
    this.teile = [];
    return g;
  }

  netz(mat: THREE.Material = knetStandard(), schatten = true): THREE.Mesh {
    const m = new THREE.Mesh(this.geometrie(), jetzt(mat));
    m.castShadow = schatten; m.receiveShadow = true;
    return m;
  }
}

/** Material passend zur laufenden Grafikstufe. */
export const jetzt = (m: THREE.Material): THREE.Material => (KNET.fein ? m : (m.userData.spar ?? m));

let standard: THREE.MeshStandardMaterial | null = null;
export const knetStandard = () => (standard ??= knet());
/** Selbstleuchtendes für Lampen und Fenster; Helligkeit steuert der Tagesverlauf. */
export const lampenMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
