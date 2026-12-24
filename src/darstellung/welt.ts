import * as THREE from 'three';
import { SPIEL } from '../logik/balance';
import { knet, KNET, kugel, Bauer, lampenMaterial, materialStufe } from './knet';

export type Stufe = 'niedrig' | 'mittel' | 'hoch';
export const STUFEN: Record<Stufe, { pixel: number; schatten: number; schattenTakt: number; fein: boolean; naheGrenze: number }> = {
  niedrig: { pixel: 1, schatten: 1024, schattenTakt: 1.2, fein: false, naheGrenze: 0 },
  mittel: { pixel: 1.5, schatten: 1536, schattenTakt: 0.5, fein: true, naheGrenze: 6 },
  hoch: { pixel: 2, schatten: 2048, schattenTakt: 0.2, fein: true, naheGrenze: 14 },
};

interface Licht { t: number; oben: number; unten: number; dunst: number; sonne: number; staerke: number; hemi: number; hoehe: number; seite: number; nacht: number }
const TAG: Licht[] = [
  { t: 0.0, oben: 0x8fb8d0, unten: 0xffd9a8, dunst: 0xf3cfa6, sonne: 0xffc58a, staerke: 2.7, hemi: 0.95, hoehe: 0.42, seite: -0.75, nacht: 0 },
  { t: 0.25, oben: 0x7cb9dc, unten: 0xffeccb, dunst: 0xf0dcc0, sonne: 0xffe6bd, staerke: 3.1, hemi: 1.1, hoehe: 0.85, seite: -0.3, nacht: 0 },
  { t: 0.5, oben: 0x7db2cf, unten: 0xffdfae, dunst: 0xf4d3a8, sonne: 0xffcf8f, staerke: 3.2, hemi: 1.0, hoehe: 0.5, seite: 0.5, nacht: 0 },
  { t: 0.68, oben: 0x6d86b4, unten: 0xff9f62, dunst: 0xf0a878, sonne: 0xff9650, staerke: 3.0, hemi: 0.85, hoehe: 0.24, seite: 0.3, nacht: 0.35 },
  { t: 0.8, oben: 0x39507e, unten: 0xb98aa0, dunst: 0x9b84a0, sonne: 0xc9a9d8, staerke: 1.5, hemi: 0.85, hoehe: 0.5, seite: 0.7, nacht: 1 },
  { t: 0.92, oben: 0x4a6a9c, unten: 0xe6a9a0, dunst: 0xc6a0a4, sonne: 0xffb9a0, staerke: 1.7, hemi: 0.85, hoehe: 0.35, seite: -0.9, nacht: 0.8 },
  { t: 1.0, oben: 0x8fb8d0, unten: 0xffd9a8, dunst: 0xf3cfa6, sonne: 0xffc58a, staerke: 2.7, hemi: 0.95, hoehe: 0.42, seite: -0.75, nacht: 0 },
];

export class Welt {
  renderer: THREE.WebGLRenderer;
  szene = new THREE.Scene();
  kamera = new THREE.PerspectiveCamera(68, 1, 0.08, 420);
  /** Hände und Werkzeug, liegen immer über der Welt. */
  handSzene = new THREE.Scene();
  handKamera = new THREE.PerspectiveCamera(52, 1, 0.02, 10);
  sonne = new THREE.DirectionalLight(0xffffff, 3);
  hemi = new THREE.HemisphereLight(0xffffff, 0x8a6a50, 1);
  private handSonne = new THREE.DirectionalLight(0xffffff, 2.4);
  private handFuell = new THREE.DirectionalLight(0xffd9b0, 1.3);
  private handHemi = new THREE.HemisphereLight(0xffffff, 0x9a7458, 1.2);
  private himmel: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private wolken: THREE.Mesh[] = [];
  private wolkenStoff: (THREE.MeshStandardMaterial | THREE.MeshLambertMaterial)[] = [];
  sonnenRichtung = new THREE.Vector3(1, 0.5, 0.3).normalize();
  nacht = 0;
  tageszeit = 0.5;
  /** Zieht im Finale alles zum Sonnenuntergang. */
  abendrot = 0;
  private schattenUhr = 9;
  stufe: Stufe;
  private umgebung: THREE.WebGLRenderTarget | null = null;

  constructor(leinwand: HTMLCanvasElement, stufe: Stufe) {
    this.stufe = stufe;
    KNET.fein = STUFEN[stufe].fein;
    this.renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: stufe !== 'niedrig', powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    this.szene.fog = new THREE.Fog(0xf4d3a8, 38, 175);

    this.himmel = new THREE.Mesh(new THREE.SphereGeometry(360, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { oben: { value: new THREE.Color() }, unten: { value: new THREE.Color() }, dunst: { value: new THREE.Color() }, sonne: { value: new THREE.Color() }, richtung: { value: this.sonnenRichtung }, glut: { value: 1 } },
      vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position.z=gl_Position.w*.9999; }',
      fragmentShader: `varying vec3 v; uniform vec3 oben,unten,dunst,sonne,richtung; uniform float glut;
        void main(){ vec3 d=normalize(v); float h=max(d.y,0.);
          vec3 c=mix(unten,oben,smoothstep(.04,.62,h)); c=mix(dunst,c,smoothstep(-.02,.16,h));
          float s=max(dot(d,richtung),0.);
          c+=sonne*(pow(s,7.)*.28+pow(s,60.)*.45)*glut; 
          // Zwei Lagen Schleierwolken, breit gezogen, zur Sonne hin heller
          vec2 q=d.xz/(h+.16); float z1=sin(q.x*1.7+sin(q.y*2.3)*1.3)*sin(q.y*3.1+q.x*.6), z2=sin(q.x*4.3-q.y*1.1+z1)*sin(q.y*7.3+z1*2.);
          float schleier=smoothstep(.12,.95,z1*.7+z2*.38+.12)*smoothstep(.05,.2,h);
          c=mix(c,mix(dunst,sonne,.35)*1.12,schleier*.42);
          // Sonne mit zwei weichen Höfen
          c+=sonne*(smoothstep(.984,.9925,s)*.1+smoothstep(.9925,.9965,s)*.14)*glut;
          c=mix(c,mix(sonne,vec3(1.,.96,.84),.7)*1.45,smoothstep(.9966,.998,s)*glut);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.himmel.frustumCulled = false;
    this.himmel.renderOrder = -10;
    this.szene.add(this.himmel);
    this.wolkenBauen();

    const s = this.sonne;
    s.castShadow = true;
    const k = s.shadow.camera;
    k.left = -30; k.right = 30; k.top = 26; k.bottom = -22; k.near = 5; k.far = 130;
    s.shadow.bias = -0.0006; s.shadow.normalBias = 0.06; s.shadow.radius = 4;
    this.szene.add(s, s.target, this.hemi);
    this.handSonne.position.set(-0.6, 1.2, 0.5);
    this.handFuell.position.set(1.5, 0.6, -1.4);
    this.handSzene.add(this.handSonne, this.handFuell, this.handHemi);
    this.stufeSetzen(stufe);
    this.lichtSetzen();
    this.umgebungBacken();
    addEventListener('resize', () => this.groesse());
    this.groesse();
  }

  /** Bauschige Haufenwolken mit flachem Bauch. Ohne Dunst, sonst verlieren sie auf die Entfernung jede Form. */
  private wolkenBauen() {
    const mat = knet({ roughness: 1, delle: 0.4 }), spar = mat.userData.spar as THREE.MeshLambertMaterial;
    for (const m of [mat, spar]) { m.fog = false; m.emissiveIntensity = 0.42; }
    this.wolkenStoff = [mat, spar];
    const toene = [0xfff6e6, 0xffeedd, 0xffe2d2];
    for (let i = 0; i < 11; i++) {
      const b = new Bauer(0);
      const n = 5 + (i % 3);
      for (let j = 0; j < n; j++) {
        const mitte = 1 - Math.abs((j + 0.5) / n - 0.5) * 2, g = 3.6 + mitte * 4.6 + ((i * 7 + j * 5) % 3) * 0.7, x = (j - (n - 1) / 2) * 6.2;
        b.dazu(kugel(g, 14), toene[(i + j) % 3], { p: [x, g * 0.55, Math.cos(j * 3 + i) * 2.4], s: [1.05, 0.95, 0.9] });
        b.dazu(kugel(g * 0.55, 10), toene[0], { p: [x + g * 0.55, g * 1.05, 2.6 + Math.sin(j * 2 + i) * 2] });
      }
      b.dazu(kugel(1, 16), 0xf3cfc4, { p: [0, 0.4, 0], s: [n * 3.9, 2.3, 6.5] });
      const m = b.netz(mat, false);
      m.receiveShadow = false;
      const w = (i / 11) * Math.PI * 2 + 0.3;
      m.position.set(Math.cos(w) * 165, 48 + ((i * 13) % 34), Math.sin(w) * 165);
      m.lookAt(0, m.position.y, 0);
      this.wolken.push(m);
      this.szene.add(m);
    }
  }

  /** Weiche Spiegelung für den nassen Lack, einmal aus dem Himmel gebacken. */
  private umgebungBacken() {
    const p = new THREE.PMREMGenerator(this.renderer);
    const s = new THREE.Scene();
    const h = this.himmel.clone();
    s.add(h);
    const boden = new THREE.Mesh(new THREE.CircleGeometry(200, 24), new THREE.MeshBasicMaterial({ color: 0x9a7f66 }));
    boden.rotation.x = -Math.PI / 2; boden.position.y = -3;
    s.add(boden);
    this.umgebung?.dispose();
    this.umgebung = p.fromScene(s, 0.03, 0.1, 500);
    this.szene.environment = this.umgebung.texture;
    this.handSzene.environment = this.umgebung.texture;
    this.szene.environmentIntensity = 0.55;
    this.handSzene.environmentIntensity = 0.5;
    p.dispose();
  }

  stufeSetzen(stufe: Stufe) {
    this.stufe = stufe;
    const q = STUFEN[stufe];
    if (this.sonne.shadow.mapSize.x !== q.schatten) {
      this.sonne.shadow.mapSize.set(q.schatten, q.schatten);
      this.sonne.shadow.map?.dispose();
      this.sonne.shadow.map = null;
    }
    if (KNET.fein !== q.fein) {
      KNET.fein = q.fein;
      materialStufe(this.szene, q.fein); materialStufe(this.handSzene, q.fein);
    }
    this.groesse();
    this.schattenUhr = 9;
  }

  groesse() {
    const b = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, STUFEN[this.stufe].pixel));
    this.renderer.setSize(b, h, false);
    const a = b / h;
    this.kamera.aspect = this.handKamera.aspect = a;
    // Breite Handys bekommen senkrecht etwas weniger, damit nichts verzerrt.
    this.kamera.fov = a > 1.9 ? 60 : a > 1.5 ? 66 : 72;
    this.kamera.updateProjectionMatrix();
    this.handKamera.updateProjectionMatrix();
  }

  private lichtSetzen() {
    const t = this.tageszeit % 1;
    let i = 0;
    while (i < TAG.length - 2 && TAG[i + 1].t <= t) i++;
    const a = TAG[i], b = TAG[i + 1], f = THREE.MathUtils.smoothstep((t - a.t) / (b.t - a.t), 0, 1), ab = TAG[3], w = this.abendrot;
    const u = this.himmel.material.uniforms;
    const misch = (z: THREE.Color, k: 'oben' | 'unten' | 'dunst' | 'sonne') => {
      z.setHex(a[k]).lerp(tmp.setHex(b[k]), f);
      if (w) z.lerp(tmp.setHex(ab[k]), w);
    };
    const wert = (k: 'staerke' | 'hemi' | 'hoehe' | 'seite' | 'nacht') => THREE.MathUtils.lerp(THREE.MathUtils.lerp(a[k], b[k], f), ab[k], w);
    misch(u.oben.value, 'oben'); misch(u.unten.value, 'unten'); misch(u.dunst.value, 'dunst'); misch(u.sonne.value, 'sonne');
    this.nacht = wert('nacht');
    u.glut.value = 1 - this.nacht * 0.75 * (1 - w);
    this.sonne.color.copy(u.sonne.value);
    this.sonne.intensity = wert('staerke');
    this.hemi.intensity = wert('hemi');
    this.hemi.color.copy(u.oben.value).lerp(tmp.set(0xffffff), 0.45);
    this.hemi.groundColor.copy(u.dunst.value).multiplyScalar(0.62);
    (this.szene.fog as THREE.Fog).color.copy(u.dunst.value);
    const hoehe = THREE.MathUtils.lerp(wert('hoehe'), 0.13, w), seite = THREE.MathUtils.lerp(wert('seite'), 0.05, w);
    this.sonnenRichtung.set(1, hoehe, seite).normalize();
    this.sonne.position.copy(this.sonnenRichtung).multiplyScalar(60);
    if (w < 0.01 && hoehe < 0.35) this.sonne.position.y = Math.max(this.sonne.position.y, 18);
    this.sonne.target.position.set(0, 3, 0);
    this.handSonne.color.copy(this.sonne.color); this.handSonne.intensity = 1.3 + this.sonne.intensity * 0.35;
    this.handHemi.intensity = this.hemi.intensity * 0.85;
    this.szene.environmentIntensity = 0.3 + 0.3 * (1 - this.nacht);
    // Wolken nehmen die Farbe der Luft an
    for (const m of this.wolkenStoff) m.emissive.copy(u.dunst.value).lerp(u.oben.value, 0.25);
    lampenMaterial.color.setScalar(0.75 + this.nacht * 0.9);
  }

  schrittZeit(dt: number) {
    this.tageszeit = (this.tageszeit + dt / SPIEL.tagSekunden) % 1;
    this.lichtSetzen();
    for (const w of this.wolken) { w.position.applyAxisAngle(OBEN, dt * 0.0012); w.lookAt(0, w.position.y, 0); }
    this.schattenUhr += dt;
    if (this.schattenUhr > STUFEN[this.stufe].schattenTakt) { this.schattenUhr = 0; this.renderer.shadowMap.needsUpdate = true; }
  }

  zeichnen(mitHand: boolean) {
    const r = this.renderer;
    r.info.reset();
    r.clear();
    r.render(this.szene, this.kamera);
    if (mitHand) {
      r.clearDepth();
      r.render(this.handSzene, this.handKamera);
    }
  }
}
const tmp = new THREE.Color();
const OBEN = new THREE.Vector3(0, 1, 0);
