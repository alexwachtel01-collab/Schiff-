export type Art = 'maus' | 'touch';

/** Sammelt Tastatur, Maus und Touch zu einem gemeinsamen Zustand. */
export class Eingabe {
  art: Art;
  laufX = 0; laufZ = 0; hoch = 0;
  kratzen = false;
  /** Dauerkratzen: Tippen schaltet um, statt zu halten. */
  einrasten = false;
  empfindlich = 1;
  private dx = 0; private dy = 0;
  private tasten = new Set<string>();
  private finger = new Map<number, { rolle: 'stock' | 'blick' | 'kratz' | 'hoch' | 'runter'; x: number; y: number; sx: number; sy: number }>();
  private stock = { x: 0, z: 0 };
  private hochKnopf = 0;
  private mausKratzt = false; private touchKratzt = false;
  gesperrt = true;
  onMenue: () => void = () => {}; onRadio: () => void = () => {}; onArt: (a: Art) => void = () => {}; onErste: () => void = () => {};

  constructor(private flaeche: HTMLElement, private el: { stock: HTMLElement; knauf: HTMLElement; kratz: HTMLElement; hoch: HTMLElement; runter: HTMLElement }) {
    this.art = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches) ? 'touch' : 'maus';
    addEventListener('keydown', (e) => this.taste(e, true));
    addEventListener('keyup', (e) => this.taste(e, false));
    addEventListener('blur', () => this.loslassen());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.loslassen(); });
    for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, () => this.onErste(), { capture: true });
    flaeche.addEventListener('pointerdown', (e) => this.runter(e, null));
    el.kratz.addEventListener('pointerdown', (e) => this.runter(e, 'kratz'));
    el.hoch.addEventListener('pointerdown', (e) => this.runter(e, 'hoch'));
    el.runter.addEventListener('pointerdown', (e) => this.runter(e, 'runter'));
    addEventListener('pointermove', (e) => this.bewegt(e));
    addEventListener('pointerup', (e) => this.weg(e));
    addEventListener('pointercancel', (e) => this.weg(e));
    // Kein Zoomen, Scrollen, Lupenmenü
    for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    document.addEventListener('touchmove', (e) => { if (!(e.target as HTMLElement).closest?.('[data-rollbar]') || e.touches.length > 1) e.preventDefault(); }, { passive: false });
    addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  }

  /** Fängt den Mauszeiger ein. Klappt das nicht, dreht auch die freie Maus den Blick. */
  fangen() {
    if (this.art !== 'maus' || document.pointerLockElement === this.flaeche) return;
    const frei = () => { this.freieMaus = true; };
    try {
      if (!this.flaeche.requestPointerLock) return frei();
      const p = this.flaeche.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.then?.(() => { this.freieMaus = false; }, frei);
    } catch { frei(); }
  }
  private freieMaus = false;

  private setzeArt(a: Art) { if (a !== this.art) { this.art = a; this.onArt(a); } }

  private taste(e: KeyboardEvent, an: boolean) {
    if (e.code === 'Tab') { e.preventDefault(); if (an && !e.repeat) this.onMenue(); return; }
    if (an && !e.repeat && e.code === 'KeyR') this.onRadio();
    if (e.code === 'Space' || e.code.startsWith('Arrow')) { if (!this.gesperrt) e.preventDefault(); }
    if (an) { if (/^(Key[WASDQE]|Arrow|Space|Shift)/.test(e.code)) this.setzeArt('maus'); this.tasten.add(e.code); } else this.tasten.delete(e.code);
  }

  private runter(e: PointerEvent, rolle: 'kratz' | 'hoch' | 'runter' | null) {
    if (this.gesperrt) return;
    e.preventDefault();
    if (e.pointerType === 'mouse' && !rolle) {
      this.setzeArt('maus');
      this.fangen();
      if (e.button === 0) this.mausKratzt = this.einrasten ? !this.mausKratzt : true;
      return;
    }
    if (e.pointerType !== 'mouse') this.setzeArt('touch');
    let r: 'stock' | 'blick' | 'kratz' | 'hoch' | 'runter' = rolle ?? 'blick';
    if (!rolle && e.clientX < innerWidth * 0.42 && ![...this.finger.values()].some((f) => f.rolle === 'stock')) r = 'stock';
    this.finger.set(e.pointerId, { rolle: r, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (r === 'stock') {
      const g = 62, x = Math.max(g + 8, e.clientX), y = Math.min(innerHeight - g - 8, Math.max(g + 8, e.clientY));
      const f = this.finger.get(e.pointerId)!; f.sx = x; f.sy = y;
      this.el.stock.style.transform = `translate(${x}px, ${y}px)`; this.el.stock.classList.add('an');
      this.stockSetzen(e.clientX - x, e.clientY - y);
    }
    if (r === 'kratz') { this.touchKratzt = this.einrasten ? !this.touchKratzt : true; this.el.kratz.classList.toggle('an', this.touchKratzt); }
    if (r === 'hoch') this.hochKnopf = 1;
    if (r === 'runter') this.hochKnopf = -1;
  }

  private stockSetzen(x: number, y: number) {
    const l = Math.hypot(x, y), m = 52, k = l > m ? m / l : 1;
    this.el.knauf.style.transform = `translate(${x * k}px, ${y * k}px)`;
    const s = Math.min(1, Math.max(0, (l - 7) / (m - 7))), n = l || 1;
    this.stock.x = (x / n) * s; this.stock.z = (y / n) * s;
  }

  private bewegt(e: PointerEvent) {
    if (e.pointerType === 'mouse' && !this.finger.has(e.pointerId)) {
      if (this.gesperrt) return;
      // Manche Browser melden beim Einfangen einzelne riesige Sprünge
      if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return;
      if (document.pointerLockElement === this.flaeche || this.freieMaus || this.mausKratzt || e.buttons) { this.dx += e.movementX * 0.0021 * this.empfindlich; this.dy += e.movementY * 0.0021 * this.empfindlich; }
      return;
    }
    const f = this.finger.get(e.pointerId);
    if (!f) return;
    const x = e.clientX, y = e.clientY;
    if (f.rolle === 'stock') this.stockSetzen(x - f.sx, y - f.sy);
    else if (f.rolle === 'blick' || f.rolle === 'kratz') { this.dx += (x - f.x) * 0.0055 * this.empfindlich; this.dy += (y - f.y) * 0.0046 * this.empfindlich; }
    f.x = x; f.y = y;
  }

  private weg(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button === 0 && !this.einrasten) this.mausKratzt = false;
    const f = this.finger.get(e.pointerId);
    if (!f) return;
    this.finger.delete(e.pointerId);
    if (f.rolle === 'stock') { this.stock.x = this.stock.z = 0; this.el.stock.classList.remove('an'); this.el.knauf.style.transform = ''; }
    if (f.rolle === 'kratz' && !this.einrasten) { this.touchKratzt = false; this.el.kratz.classList.remove('an'); }
    if (f.rolle === 'hoch' || f.rolle === 'runter') this.hochKnopf = 0;
  }

  loslassen() {
    this.tasten.clear(); this.finger.clear(); this.stock.x = this.stock.z = 0; this.hochKnopf = 0;
    this.mausKratzt = this.touchKratzt = false;
    this.el.stock.classList.remove('an'); this.el.kratz.classList.remove('an'); this.el.knauf.style.transform = '';
  }

  sperren(an: boolean) {
    this.gesperrt = an;
    if (an) { this.loslassen(); this.dx = this.dy = 0; if (document.pointerLockElement) document.exitPointerLock?.(); }
  }

  /** Holt die Blickbewegung seit dem letzten Bild und frischt den Zustand auf. */
  lesen() {
    const t = (...c: string[]) => c.some((k) => this.tasten.has(k));
    let x = this.stock.x + (t('KeyD', 'ArrowRight') ? 1 : 0) - (t('KeyA', 'ArrowLeft') ? 1 : 0);
    let z = this.stock.z + (t('KeyS', 'ArrowDown') ? 1 : 0) - (t('KeyW', 'ArrowUp') ? 1 : 0);
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    this.laufX = this.gesperrt ? 0 : x; this.laufZ = this.gesperrt ? 0 : z;
    this.hoch = this.gesperrt ? 0 : Math.max(-1, Math.min(1, this.hochKnopf + (t('Space', 'KeyE') ? 1 : 0) - (t('ShiftLeft', 'ShiftRight', 'KeyQ') ? 1 : 0)));
    this.kratzen = !this.gesperrt && (this.mausKratzt || this.touchKratzt);
    const b = { dx: this.dx, dy: this.dy };
    this.dx = this.dy = 0;
    return b;
  }
}
