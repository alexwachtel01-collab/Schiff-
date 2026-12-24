/** Alle Klänge entstehen im Browser: Werkzeuge, Pocken, Hafen, Radio und Finalmusik. */

const HZ = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

interface Sender { name: string; bpm: number; akkorde: number[][]; leiter: number[]; welle: OscillatorType; dichte: number }
export const SENDER: Sender[] = [
  { name: 'Welle Nordlicht', bpm: 84, akkorde: [[48, 55, 64], [45, 52, 60], [41, 53, 57], [43, 50, 59]], leiter: [72, 74, 76, 79, 81, 84], welle: 'triangle', dichte: 0.62 },
  { name: 'Kaffeefahrt', bpm: 108, akkorde: [[43, 55, 59], [43, 55, 59], [48, 55, 64], [50, 54, 57]], leiter: [67, 71, 74, 76, 79, 83], welle: 'square', dichte: 0.7 },
  { name: 'Nachtfunk', bpm: 62, akkorde: [[45, 52, 60], [41, 48, 57], [48, 55, 64], [43, 50, 58]], leiter: [69, 72, 74, 76, 79], welle: 'sine', dichte: 0.45 },
];

export class Ton {
  private c: AudioContext | null = null;
  private haupt!: GainNode; private fx!: GainNode; private radioG!: GainNode; private musikG!: GainNode;
  private rauschen!: AudioBuffer;
  private schleife: { w: number; g: GainNode; stop: () => void } | null = null;
  laut = 0.8; radioAn = true; sender = 0;
  private naechste = 0; private schlag = 0; private finaleAb = -1; private fz = 0; private fs = 0;
  private letztesPlopp = 0; private kette = 0; private letzteMuenze = 0; private letzterAufprall = 0; private naechsteMoewe = 6;
  /** 1 kurz nach jedem Radio-Takt, fällt auf 0. */
  takt = 0;

  get bereit() { return this.c?.state === 'running'; }

  /** Darf erst nach der ersten Berührung laufen, sonst sperrt der Browser den Ton. */
  wecken() {
    if (!this.c) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const c = (this.c = new AC());
      const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 5; k.connect(c.destination);
      this.haupt = c.createGain(); this.haupt.gain.value = this.laut; this.haupt.connect(k);
      this.fx = this.bus(0.9); this.musikG = this.bus(0);
      // Radioklang: schmales Band
      const hp = c.createBiquadFilter(), tp = c.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 320; tp.type = 'lowpass'; tp.frequency.value = 3400;
      this.radioG = c.createGain(); this.radioG.gain.value = 0; this.radioG.connect(hp).connect(tp).connect(this.haupt);
      const n = c.sampleRate * 2, b = (this.rauschen = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.meer();
      this.naechste = c.currentTime + 0.3;
    }
    if (this.c.state !== 'running') void this.c.resume();
  }
  schlafen() { if (this.c?.state === 'running') void this.c.suspend(); }
  private bus(v: number) { const g = this.c!.createGain(); g.gain.value = v; g.connect(this.haupt); return g; }
  lautstaerke(v: number) { this.laut = v; if (this.c) this.haupt.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }

  private meer() {
    const c = this.c!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    s.buffer = this.rauschen; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0.05;
    l.frequency.value = 0.11; lg.gain.value = 0.028; l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(this.haupt); s.start(); l.start();
  }

  private ton(f0: number, f1: number, dauer: number, laut: number, welle: OscillatorType = 'sine', ziel?: AudioNode, wann?: number) {
    if (laut < 0.0005) return;
    const c = this.c!; const t = wann ?? c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = welle; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dauer * 0.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    o.connect(g).connect(ziel ?? this.fx); o.start(t); o.stop(t + dauer + 0.03);
  }
  private zisch(freq: number, guete: number, dauer: number, laut: number, art: BiquadFilterType = 'bandpass', ende = freq, wann?: number, ziel?: AudioNode) {
    if (laut < 0.0005) return;
    const c = this.c!; const t = wann ?? c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.rauschen; f.type = art; f.Q.value = guete; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, ende), t + dauer);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + Math.min(0.012, dauer * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    s.connect(f).connect(g).connect(ziel ?? this.fx); s.start(t, Math.random() * 1.5); s.stop(t + dauer + 0.03);
  }

  /** Eine Pocke knackt und ploppt. Bei Serien wandert der Ton nach oben. */
  plopp(laut = 1, w = 0) {
    if (!this.bereit || laut < 0.01) return;
    const t = this.c!.currentTime;
    if (t - this.letztesPlopp < 0.028) return;
    this.kette = t - this.letztesPlopp < 1.6 ? Math.min(this.kette + 1, 14) : 0;
    this.letztesPlopp = t;
    const stufe = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33][this.kette], f = 210 * Math.pow(2, stufe / 24) * (0.95 + Math.random() * 0.1);
    this.zisch(2600 + w * 180, 1.4, 0.03, 0.34 * laut, 'highpass');
    this.zisch(900, 5, 0.05, 0.4 * laut, 'bandpass', 500);
    this.ton(f, f * 2.3, 0.085 + w * 0.006, 0.34 * laut, 'sine', undefined, t + 0.022);
    if (w >= 5) this.ton(f * 0.5, f * 0.4, 0.14, 0.2 * laut, 'triangle', undefined, t + 0.02);
  }
  /** Ein Zug mit dem Handwerkzeug. */
  kratz(w: number) {
    if (!this.bereit) return;
    const z = 0.9 + Math.random() * 0.2;
    if (w === 0) { this.zisch(3400 * z, 7, 0.13, 0.13, 'bandpass', 2500); this.ton(1900 * z, 1700, 0.05, 0.025, 'triangle'); }
    if (w === 1) { this.zisch(2300 * z, 4, 0.17, 0.2, 'bandpass', 1300); this.ton(330 * z, 190, 0.06, 0.12, 'triangle'); this.ton(2750 * z, 2600, 0.12, 0.018); }
    if (w === 2) { this.zisch(1500 * z, 2.2, 0.26, 0.27, 'bandpass', 700); this.zisch(4200, 2, 0.2, 0.05, 'highpass'); this.ton(210 * z, 95, 0.16, 0.2, 'triangle'); }
    if (w === 3) { this.zisch(4300 * z, 1.4, 0.085, 0.17, 'bandpass', 5600); this.ton(5200 * z, 5600, 0.03, 0.012, 'triangle'); }
    if (w === 6) this.zisch(260, 1.2, 0.2, 0.5, 'bandpass', 1500); // Sausen vor dem Einschlag
  }
  hammer() {
    if (!this.bereit) return;
    this.ton(150, 34, 0.55, 0.95); this.ton(620, 300, 0.22, 0.16, 'triangle'); this.ton(934, 610, 0.5, 0.08);
    this.zisch(500, 0.8, 0.4, 0.5, 'lowpass', 80);
    // Danach rasseln die Pocken ringsum nach
    const t = this.c!.currentTime;
    for (let i = 0; i < 7; i++) this.ton(1500 + Math.random() * 1400, 1100, 0.035, 0.05 * (1 - i / 8), 'triangle', undefined, t + 0.09 + i * 0.045 + Math.random() * 0.02);
  }
  stoss(w: number) {
    if (!this.bereit) return;
    if (w === 4) this.zisch(1800, 0.8, 0.12, 0.28, 'bandpass', 700);
    if (w === 5) { this.zisch(5200, 0.7, 0.22, 0.3, 'highpass', 2500); this.ton(1500, 2600, 0.09, 0.04, 'triangle'); this.ton(110, 60, 0.12, 0.3); }
    if (w === 7) { this.zisch(7200, 2, 0.16, 0.16, 'bandpass', 2600); this.ton(1900, 420, 0.1, 0.07, 'sawtooth'); }
  }
  /** Dauergeräusch von Strahl, Eis, Schallladung und Laser. */
  dauer(w: number, an: boolean) {
    if (!this.bereit) return;
    const c = this.c!;
    if (this.schleife && (!an || this.schleife.w !== w)) {
      const s = this.schleife; this.schleife = null;
      s.g.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(s.stop, 350);
    }
    if (!an || this.schleife || w < 4) return;
    const g = c.createGain(); g.gain.value = 0; g.connect(this.fx);
    const quellen: AudioScheduledSourceNode[] = [];
    const rausch = (art: BiquadFilterType, f: number, q: number, v: number) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), k = c.createGain(); s.buffer = this.rauschen; s.loop = true; b.type = art; b.frequency.value = f; b.Q.value = q; k.gain.value = v; s.connect(b).connect(k).connect(g); s.start(); quellen.push(s); };
    const summ = (art: OscillatorType, f: number, v: number, wackel = 0) => { const o = c.createOscillator(), k = c.createGain(); o.type = art; o.frequency.value = f; k.gain.value = v; o.connect(k).connect(g); o.start(); quellen.push(o); if (wackel) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = wackel; lg.gain.value = f * 0.03; l.connect(lg).connect(o.frequency); l.start(); quellen.push(l); } };
    let v = 0.2;
    if (w === 4) { rausch('bandpass', 1500, 0.6, 0.7); rausch('highpass', 5000, 0.5, 0.25); summ('sawtooth', 58, 0.12); }
    if (w === 5) { rausch('highpass', 3800, 0.7, 0.8); rausch('bandpass', 700, 1, 0.5); summ('triangle', 82, 0.3); v = 0.22; }
    if (w === 6) { summ('sine', 74, 0.8, 7); summ('triangle', 148.5, 0.25, 7); v = 0.17; }
    if (w === 7) { summ('sawtooth', 110, 0.16, 5); summ('sawtooth', 165.6, 0.12); summ('sine', 880, 0.13, 11); rausch('highpass', 6500, 1, 0.14); v = 0.24; }
    g.gain.setTargetAtTime(v, c.currentTime, 0.06);
    this.schleife = { w, g, stop: () => { quellen.forEach((q) => q.stop()); g.disconnect(); } };
  }
  aufprall(laut: number) {
    if (!this.bereit) return; const t = this.c!.currentTime;
    if (t - this.letzterAufprall < 0.06) return; this.letzterAufprall = t;
    this.ton(1300 + Math.random() * 900, 900, 0.035, 0.07 * laut, 'triangle'); this.zisch(3000, 3, 0.03, 0.08 * laut);
    if (t - this.letzteMuenze > 0.16) { this.letzteMuenze = t; const n = 88 + [0, 3, 5, 7][Math.floor(Math.random() * 4)]; this.ton(HZ(n), HZ(n), 0.16, 0.028 * laut, 'sine', undefined, t + 0.05); }
  }
  kauf() {
    if (!this.bereit) return; const t = this.c!.currentTime;
    [60, 64, 67, 72, 76].forEach((n, i) => { this.ton(HZ(n), HZ(n), 0.35, 0.16, 'triangle', undefined, t + i * 0.075); this.ton(HZ(n + 12), HZ(n + 12), 0.2, 0.05, 'sine', undefined, t + i * 0.075); });
    this.ton(120, 45, 0.3, 0.5, 'sine', undefined, t + 0.36); this.zisch(300, 1, 0.2, 0.3, 'lowpass', 90, t + 0.36);
  }
  nein() { if (!this.bereit) return; this.ton(190, 150, 0.12, 0.14, 'triangle'); this.ton(150, 120, 0.16, 0.12, 'triangle', undefined, this.c!.currentTime + 0.1); }
  tipp() { if (this.bereit) this.ton(620, 780, 0.05, 0.07, 'triangle'); }
  pfiff() { if (!this.bereit) return; const t = this.c!.currentTime; this.ton(1900, 2500, 0.16, 0.08, 'sine', undefined, t); this.ton(2100, 2900, 0.26, 0.09, 'sine', undefined, t + 0.2); }
  fund() {
    if (!this.bereit) return; const t = this.c!.currentTime;
    [79, 83, 86, 91, 86, 95].forEach((n, i) => { this.ton(HZ(n), HZ(n), 0.9, 0.1, 'sine', undefined, t + i * 0.15); this.ton(HZ(n + 12), HZ(n + 12), 0.4, 0.03, 'sine', undefined, t + i * 0.15); });
  }
  horn() {
    if (!this.bereit) return; const c = this.c!, t = c.currentTime, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(900, t + 0.4); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.18); g.gain.setValueAtTime(0.5, t + 1.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    f.connect(g).connect(this.fx);
    for (const h of [87, 87.8, 110, 130.8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; const k = c.createGain(); k.gain.value = 0.25; o.connect(k).connect(f); o.start(t); o.stop(t + 2.9); }
  }
  flut() { if (this.bereit) { this.zisch(300, 0.7, 7, 0.5, 'lowpass', 900); this.zisch(1400, 0.6, 6, 0.12, 'bandpass', 700); } }
  private moewe(laut: number) {
    const t = this.c!.currentTime;
    for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) this.ton(1150 + Math.random() * 200, 720, 0.24, laut, 'sawtooth', this.radioG.gain.value > 1 ? undefined : this.leise(), t + i * 0.3);
  }
  private leiseG: GainNode | null = null;
  private leise() { if (!this.leiseG) { const c = this.c!, f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 1.2; this.leiseG = c.createGain(); this.leiseG.gain.value = 0.5; this.leiseG.connect(f).connect(this.haupt); } return this.leiseG; }

  finale() { if (this.c) { this.finaleAb = this.fz = this.c.currentTime + 0.4; this.fs = 0; this.musikG.gain.setTargetAtTime(0.85, this.c.currentTime, 0.5); } }
  finaleEnde() { if (this.c && this.finaleAb >= 0) { this.finaleAb = -1; this.musikG.gain.setTargetAtTime(0, this.c.currentTime, 2); } }

  /** Plant Radio und Musik ein Stück voraus. */
  schritt(dt: number, abstandRadio: number) {
    this.takt = Math.max(0, this.takt - dt * 5);
    if (!this.bereit) return;
    const c = this.c!, t = c.currentTime;
    const laut = this.radioAn && this.finaleAb < 0 ? 0.34 * Math.max(0.16, 1 / (1 + (abstandRadio / 7) ** 1.5)) : 0;
    this.radioG.gain.setTargetAtTime(laut, t, 0.2);
    if ((this.naechsteMoewe -= dt) < 0) { this.naechsteMoewe = 9 + Math.random() * 20; this.moewe(0.018 + Math.random() * 0.02); }
    const s = SENDER[this.sender % SENDER.length], achtel = 60 / s.bpm / 2;
    if (this.naechste < t - 0.5) this.naechste = t + 0.05;
    while (this.naechste < t + 0.25) {
      const i = this.schlag++, takt8 = i % 8, ak = s.akkorde[Math.floor(i / 8) % 4], w = this.naechste + (i % 2 ? achtel * 0.12 : 0);
      if (this.radioAn && this.finaleAb < 0) {
        if (takt8 === 0 || takt8 === 4) { this.ton(HZ(ak[0]), HZ(ak[0]), achtel * 3, 0.55, 'triangle', this.radioG, w); this.takt = 1; }
        else if (takt8 % 2 === 0 || s.bpm > 100) for (const n of ak.slice(1)) this.ton(HZ(n + 12), HZ(n + 12), achtel * 1.3, 0.13, 'triangle', this.radioG, w);
        const phrase = Math.sin(i * 12.9898 + Math.floor(i / 32) * 0.5) * 43758.5453, z = phrase - Math.floor(phrase);
        if (z < s.dichte && Math.floor(i / 16) % 4 !== 3) { const n = s.leiter[Math.floor(z * 97) % s.leiter.length]; this.ton(HZ(n), HZ(n), achtel * 2.2, s.welle === 'square' ? 0.07 : 0.2, s.welle, this.radioG, w); }
        if (takt8 % 2) this.zisch(6000, 1, 0.04, 0.09, 'highpass', 6000, w, this.radioG);
      }
      this.naechste += achtel;
    }
    if (this.finaleAb >= 0) {
      const a2 = 60 / 92 / 2, M = this.musikG;
      const ak = [[48, 55, 64, 67], [53, 57, 65, 69], [45, 57, 64, 69], [43, 55, 62, 67], [48, 55, 64, 72], [41, 57, 65, 72], [43, 55, 62, 71], [48, 55, 64, 72]];
      const lied = [76, 0, 79, 76, 74, 72, 0, 74, 77, 0, 76, 74, 72, 69, 0, 0, 72, 0, 76, 79, 81, 79, 0, 76, 74, 0, 72, 71, 74, 0, 0, 0, 76, 0, 79, 84, 83, 79, 0, 81, 81, 0, 79, 77, 76, 72, 0, 0, 74, 0, 76, 77, 79, 81, 83, 86, 84, 0, 0, 79, 84, 0, 0, 0];
      while (this.fz < t + 0.3) {
        const i = this.fs++, a = ak[Math.floor(i / 8) % 8], w = this.fz, st = Math.min(1, 0.45 + i / 80);
        if (i % 8 === 0) for (const n of a) { this.ton(HZ(n), HZ(n), a2 * 9, 0.13 * st, 'triangle', M, w); this.ton(HZ(n) * 1.004, HZ(n) * 1.004, a2 * 9, 0.035 * st, 'sawtooth', M, w); }
        if (i % 4 === 0) this.ton(HZ(a[0] - 12), HZ(a[0] - 12), a2 * 3.4, 0.34 * st, 'triangle', M, w);
        if (i % 2 === 1) for (const n of a.slice(1)) this.ton(HZ(n + 12), HZ(n + 12), a2, 0.05 * st, 'triangle', M, w);
        const n = lied[i % 64];
        if (n) { this.ton(HZ(n), HZ(n), a2 * 2.6, 0.2 * st, 'triangle', M, w); this.ton(HZ(n + 12), HZ(n + 12), a2 * 1.6, 0.06 * st, 'sine', M, w); if (i > 64) this.ton(HZ(n - 5), HZ(n - 5), a2 * 2, 0.06, 'triangle', M, w); }
        if (i > 32) { if (i % 4 === 2) this.zisch(1800, 0.8, 0.12, 0.12, 'bandpass', 1500, w, M); if (i % 4 === 0) this.ton(110, 45, 0.18, 0.4, 'sine', M, w); this.zisch(7000, 1, 0.035, 0.05, 'highpass', 7000, w, M); }
        this.fz += a2;
      }
    }
  }
}
