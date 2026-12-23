import * as THREE from 'three';
import { Bauer, F, kasten, kugel, zyl } from './knet';

/** Rendert kleine Bilder der echten 3D-Modelle für die Blaupause. */
export class Bildchen {
  private szene = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(24, 1, 0.01, 200);
  private lager = new Map<string, string>();
  constructor(private r: THREE.WebGLRenderer, private quelle: (id: string) => THREE.Object3D | null, umgebung: THREE.Texture | null) {
    this.szene.environment = umgebung; this.szene.environmentIntensity = 0.5;
    const s = new THREE.DirectionalLight(0xffeed2, 3.4); s.position.set(-1, 2, 2);
    const g = new THREE.DirectionalLight(0xffa060, 2); g.position.set(2, 1, -2);
    this.szene.add(s, g, new THREE.HemisphereLight(0xffffff, 0x9a7a60, 1.5));
  }
  holen(id: string): string {
    const da = this.lager.get(id);
    if (da) return da;
    const o = this.quelle(id) ?? Bildchen.ersatz(id);
    this.szene.add(o);
    const k = new THREE.Box3().setFromObject(o), m = k.getCenter(new THREE.Vector3()), g = k.getBoundingSphere(new THREE.Sphere()).radius;
    const [ast] = id.split(':');
    const blick = ast === 'hand' ? new THREE.Vector3(-1.5, 0.95, 0.45) : id === 'helfer:krabbe' || id === 'helfer:roboter' ? new THREE.Vector3(0.7, 0.8, 1.3) : ast === 'helfer' ? new THREE.Vector3(1.1, 0.5, 1.1) : new THREE.Vector3(-0.55, 0.45, -1.4);
    if (id === 'tempo:2' || id === 'tempo:3') blick.set(1.4, 0.35, -0.35);
    this.kamera.position.copy(m).addScaledVector(blick.normalize(), g * 4.4); this.kamera.lookAt(m); this.kamera.near = g * 0.5; this.kamera.far = g * 12; this.kamera.updateProjectionMatrix();
    const N = 128, ziel = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const alt = this.r.getClearAlpha(), farbe = this.r.getClearColor(new THREE.Color()), schatten = this.r.shadowMap.needsUpdate;
    this.r.shadowMap.needsUpdate = false;
    this.r.setRenderTarget(ziel); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(this.szene, this.kamera);
    const px = new Uint8Array(N * N * 4); this.r.readRenderTargetPixels(ziel, 0, 0, N, N, px);
    this.r.setRenderTarget(null); this.r.setClearColor(farbe, alt); this.r.shadowMap.needsUpdate = schatten; ziel.dispose();
    this.szene.remove(o);
    const c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d')!, b = x.createImageData(N, N);
    // Renderziele liefern lineare Werte: Tonkurve und sRGB hier nachholen, Zeilen umdrehen
    for (let y = 0; y < N; y++) for (let i = 0; i < N; i++) {
      const q = ((N - 1 - y) * N + i) * 4, z = (y * N + i) * 4;
      for (let k2 = 0; k2 < 3; k2++) b.data[z + k2] = 255 * Math.pow(Math.min(1, px[q + k2] / 255), 1 / 2.2);
      b.data[z + 3] = px[q + 3];
    }
    x.putImageData(b, 0, 0);
    const url = c.toDataURL();
    this.lager.set(id, url);
    return url;
  }
  private static ersatz(id: string) {
    const b = new Bauer(0.01);
    if (id === 'hoehe:0') for (const s of [1, -1]) { b.dazu(zyl(0.2, 0.2, 0.55, 0.08), F.navy, { p: [s * 0.27, 0.45, 0] }); b.dazu(kugel(0.24), F.navy, { p: [s * 0.27, 0.14, -0.14], s: [0.95, 0.6, 1.5] }); b.dazu(zyl(0.22, 0.22, 0.1, 0.04), F.gelb, { p: [s * 0.27, 0.72, 0] }); }
    else { b.dazu(kasten(0.9, 0.9, 0.2, 0.1), F.blau, {}); b.dazu(kasten(1.0, 0.16, 0.24, 0.08), F.navy, { p: [0, 0.42, 0] }); for (let i = 0; i < 4; i++) b.dazu(kugel(0.14), F.creme, { p: [-0.3 + i * 0.2, 0.52 + (i % 2) * 0.08, 0.02] }); }
    return b.netz(undefined, false);
  }
}
