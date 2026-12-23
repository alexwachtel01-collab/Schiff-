import {
  BEREICH_GRENZEN, FUNDE, HELFER, HELFER_FREISCHALTUNG, HOEHEN, POCKEN_GESAMT, TEMPI, WERKZEUGE, WERTE,
  type Ast, type Bereich, type HelferArt,
} from './balance';
import { pockenfeld, type Pockenfeld } from './pocken';
import { zufall } from './zufall';

export type Quelle = 'hand' | HelferArt;

export interface Statistik {
  spielzeit: number; kaeufe: number;
  proQuelle: Record<Quelle, number>;
  /** Längste Serie von Handtreffern ohne loszulassen. */
  laengsteSerie: number;
}

export interface Zustand {
  version: 1;
  geld: number;
  verdient: number;
  entfernt: Uint8Array;
  anzahlEntfernt: number;
  hand: number; hoehe: number; wert: number; tempo: number;
  helfer: Record<HelferArt, number>;
  bereich: Record<HelferArt, Bereich>;
  gefunden: boolean[];
  ziel: string | null;
  statistik: Statistik;
  finaleGesehen: boolean;
}

export type Ereignis =
  | { typ: 'ab'; id: number; quelle: Quelle; wert: number }
  | { typ: 'treffer'; ids: number[]; ziel: number; werkzeug: number }
  | { typ: 'fund'; nummer: number; id: number; quelle: Quelle }
  | { typ: 'kauf'; id: string; ast: Ast }
  | { typ: 'finale' };

export interface Angebot {
  id: string; ast: Ast; stufe: number; name: string; effekt: string; text: string;
  preis: number;
  status: 'gekauft' | 'kaufbar' | 'schatten' | 'unbekannt';
  /** Nur Helfer: gekauft / maximal. */
  anzahl?: number; maximal?: number;
  art?: HelferArt;
}

/** Ein einzelner Helfer am Rumpf. Seine Position treibt nur die Zielwahl, nicht das Tempo. */
export interface Arbeiter {
  art: HelferArt; nummer: number; ziel: number; fortschritt: number;
  x: number; y: number; z: number; richtung: 1 | -1;
}

const arten = HELFER.map((h) => h.art);
const jeHelfer = <T,>(f: () => T) => Object.fromEntries(arten.map((a) => [a, f()])) as Record<HelferArt, T>;

export function neuerZustand(): Zustand {
  return {
    version: 1, geld: 0, verdient: 0,
    entfernt: new Uint8Array(POCKEN_GESAMT), anzahlEntfernt: 0,
    hand: 0, hoehe: 0, wert: 0, tempo: 0,
    helfer: jeHelfer(() => 0), bereich: jeHelfer<Bereich>(() => 'auto'),
    gefunden: FUNDE.map(() => false), ziel: null,
    statistik: {
      spielzeit: 0, kaeufe: 0, laengsteSerie: 0,
      proQuelle: { hand: 0, ...jeHelfer(() => 0) },
    },
    finaleGesehen: false,
  };
}

export interface HandEingabe { aktiv: boolean; ziel: number }
const KEINE_HAND: HandEingabe = { aktiv: false, ziel: -1 };

export class Spiel {
  readonly feld: Pockenfeld = pockenfeld();
  z: Zustand;
  ereignisse: Ereignis[] = [];
  arbeiter: Arbeiter[] = [];
  /** Angesammelte Handarbeit in Pocken. */
  handArbeit = 0;
  /** Vergrößert den Trefferkreis, nur im Testmodus. */
  umkreisFaktor = 1;
  private serie = 0;
  private r = zufall(42);

  constructor(z: Zustand = neuerZustand()) {
    this.z = z;
    this.arbeiterAngleichen();
  }

  // ---------- Kennzahlen ----------
  get rest() { return POCKEN_GESAMT - this.z.anzahlEntfernt; }
  get fertig() { return this.rest === 0; }
  get handProMinute() { return WERKZEUGE[this.z.hand].proMinute; }
  get wertProPocke() { return WERTE[this.z.wert].wert; }
  get helferFaktor() { return TEMPI[this.z.tempo].faktor; }
  get helferProMinute() {
    return HELFER.reduce((s, h) => s + h.proMinute * this.z.helfer[h.art], 0) * this.helferFaktor;
  }
  /** Pocken mit kleinerer Nummer sind von Hand erreichbar. */
  get erreichbarBis() { return Math.round(HOEHEN[this.z.hoehe].anteil * POCKEN_GESAMT); }
  erreichbarUebrig() {
    let n = 0;
    for (let i = 0, e = this.erreichbarBis; i < e; i++) if (!this.z.entfernt[i]) n++;
    return n;
  }

  // ---------- Käufe ----------
  helferPreis(art: HelferArt, anzahl = this.z.helfer[art]) {
    const h = HELFER.find((x) => x.art === art)!;
    return Math.round(h.startpreis * Math.pow(h.faktor, anzahl));
  }

  angebote(ast: Ast): Angebot[] {
    const z = this.z;
    if (ast === 'helfer') {
      let nachErstemGesperrten = 0;
      return HELFER.map((h, i) => {
        const frei = i === 0 || z.helfer[HELFER[i - 1].art] >= HELFER_FREISCHALTUNG;
        const anzahl = z.helfer[h.art];
        let status: Angebot['status'];
        if (anzahl >= h.maximal) status = 'gekauft';
        else if (frei) status = 'kaufbar';
        else status = nachErstemGesperrten++ < 2 ? 'schatten' : 'unbekannt';
        return {
          id: `helfer:${h.art}`, ast, stufe: i, name: h.name, effekt: h.effekt, text: h.text,
          preis: this.helferPreis(h.art), status, anzahl, maximal: h.maximal, art: h.art,
        };
      });
    }
    const listen = { hand: WERKZEUGE, hoehe: HOEHEN, wert: WERTE, tempo: TEMPI };
    const stand = z[ast];
    return listen[ast].map((e, i) => ({
      id: `${ast}:${i}`, ast, stufe: i, name: e.name, effekt: e.effekt, text: e.text,
      preis: this.stufenPreis(ast, i),
      status: i <= stand ? 'gekauft' : i === stand + 1 ? 'kaufbar' : i <= stand + 3 ? 'schatten' : 'unbekannt',
    }));
  }

  private stufenPreis(ast: Exclude<Ast, 'helfer'>, i: number) {
    const p = { hand: WERKZEUGE, hoehe: HOEHEN, wert: WERTE, tempo: TEMPI }[ast][i].preis;
    // Anschreiben: Wer unten alles abgekratzt hat, ohne Helfer dasteht und zu wenig Geld hat,
    // bekommt die nächste Höhe für das, was in der Tasche ist. So bleibt niemand stecken.
    if (ast === 'hoehe' && i === this.z.hoehe + 1 && this.z.geld < p && this.helferProMinute === 0
      && this.z.anzahlEntfernt >= this.erreichbarBis && this.erreichbarUebrig() === 0) return this.z.geld;
    return p;
  }

  angebot(id: string): Angebot | undefined {
    return this.angebote(id.split(':')[0] as Ast).find((a) => a.id === id);
  }
  alleKaufbaren(): Angebot[] {
    return (['hand', 'hoehe', 'wert', 'helfer', 'tempo'] as Ast[]).flatMap((a) => this.angebote(a)).filter((a) => a.status === 'kaufbar');
  }

  kaufen(id: string): boolean {
    const a = this.angebot(id);
    if (!a || a.status !== 'kaufbar' || this.z.geld + 1e-6 < a.preis) return false;
    this.z.geld = Math.max(0, this.z.geld - a.preis);
    if (a.art) this.z.helfer[a.art]++;
    else (this.z as unknown as Record<string, number>)[a.ast] = a.stufe;
    this.z.statistik.kaeufe++;
    if (this.z.ziel === id) this.z.ziel = null;
    if (a.ast === 'hand') this.handArbeit = 0;
    this.arbeiterAngleichen();
    this.ereignisse.push({ typ: 'kauf', id, ast: a.ast });
    return true;
  }

  anheften(id: string | null) {
    this.z.ziel = id && this.angebot(id)?.status === 'kaufbar' ? id : null;
  }
  bereichSetzen(art: HelferArt, b: Bereich) {
    if (this.z.tempo < 1) return false;
    this.z.bereich[art] = b;
    for (const w of this.arbeiter) if (w.art === art) w.ziel = -1;
    return true;
  }

  // ---------- Ablauf ----------
  schritt(dt: number, hand: HandEingabe = KEINE_HAND) {
    if (this.fertig) return;
    this.z.statistik.spielzeit += dt;
    this.handSchritt(dt, hand);
    const f = this.helferFaktor / 60;
    for (const w of this.arbeiter) {
      if (this.fertig) break;
      w.fortschritt += dt * f * HELFER[arten.indexOf(w.art)].proMinute;
      if (w.ziel < 0 || this.z.entfernt[w.ziel]) this.zielSuchen(w);
      while (w.fortschritt >= 1 && w.ziel >= 0) {
        w.fortschritt -= 1;
        const id = w.ziel;
        w.x = this.feld.x[id]; w.y = this.feld.y[id]; w.z = this.feld.z[id];
        this.entfernen(id, w.art);
        this.zielSuchen(w);
      }
    }
  }

  private handSchritt(dt: number, hand: HandEingabe) {
    const w = WERKZEUGE[this.z.hand];
    if (!hand.aktiv) { this.serie = 0; return; }
    if (!this.kannGreifen(hand.ziel)) return;
    this.handArbeit += (dt * w.proMinute) / 60;
    let ziel = hand.ziel;
    while (this.handArbeit >= w.proTreffer) {
      if (!this.kannGreifen(ziel)) { this.handArbeit = Math.min(this.handArbeit, w.proTreffer); break; }
      const ids = this.umgebung(ziel, w.proTreffer, w.umkreis * this.umkreisFaktor);
      this.handArbeit -= ids.length;
      this.ereignisse.push({ typ: 'treffer', ids, ziel, werkzeug: this.z.hand });
      for (const id of ids) this.entfernen(id, 'hand');
      this.serie += ids.length;
      this.z.statistik.laengsteSerie = Math.max(this.z.statistik.laengsteSerie, this.serie);
      if (this.handArbeit >= w.proTreffer) ziel = this.umgebung(ziel, 1, w.umkreis * this.umkreisFaktor)[0] ?? -1;
    }
  }

  kannGreifen(id: number) { return id >= 0 && id < this.erreichbarBis && !this.z.entfernt[id]; }

  /** Die n nächsten greifbaren Pocken um eine Pocke herum (sie selbst zuerst, falls noch da). */
  umgebung(id: number, n: number, umkreis: number): number[] {
    const f = this.feld, r2 = umkreis * umkreis, e = this.erreichbarBis;
    const px = f.x[id], py = f.y[id], pz = f.z[id];
    const treffer: { i: number; d: number }[] = [];
    for (let i = 0; i < e; i++) {
      if (this.z.entfernt[i]) continue;
      const dy = f.y[i] - py;
      if (dy > umkreis) break; // nach Höhe sortiert
      if (dy < -umkreis) continue;
      const d = dy * dy + (f.x[i] - px) ** 2 + (f.z[i] - pz) ** 2;
      if (d <= r2 && f.seite[i] === f.seite[id]) treffer.push({ i, d });
    }
    return treffer.sort((a, b) => a.d - b.d).slice(0, n).map((t) => t.i);
  }

  private entfernen(id: number, quelle: Quelle) {
    const z = this.z;
    if (z.entfernt[id]) return;
    z.entfernt[id] = 1;
    z.anzahlEntfernt++;
    z.statistik.proQuelle[quelle]++;
    const wert = this.wertProPocke;
    z.geld += wert; z.verdient += wert;
    this.ereignisse.push({ typ: 'ab', id, quelle, wert });
    const nummer = this.feld.funde.indexOf(id);
    if (nummer >= 0 && !z.gefunden[nummer]) {
      z.gefunden[nummer] = true;
      this.ereignisse.push({ typ: 'fund', nummer, id, quelle });
    }
    if (this.fertig) this.ereignisse.push({ typ: 'finale' });
  }

  // ---------- Helfer ----------
  private arbeiterAngleichen() {
    for (const h of HELFER) {
      const da = this.arbeiter.filter((w) => w.art === h.art).length;
      for (let i = da; i < this.z.helfer[h.art]; i++) {
        const seite = i % 2 ? -1 : 1;
        this.arbeiter.push({
          art: h.art, nummer: i, ziel: -1, fortschritt: 0, richtung: seite as 1 | -1,
          x: h.art === 'portal' ? [-15, 0, 15][i] : -11 + ((i * 7.3) % 22),
          y: h.art === 'krabbe' ? 1.2 : 8, z: seite * 4,
        });
      }
    }
  }

  imBereich(id: number, b: Bereich) {
    const u = this.feld.u[id];
    switch (b) {
      case 'auto': return true;
      case 'heck': return u < BEREICH_GRENZEN.heck;
      case 'mitte': return u >= BEREICH_GRENZEN.heck && u <= BEREICH_GRENZEN.bug;
      case 'bug': return u > BEREICH_GRENZEN.bug;
      case 'unten': return id < BEREICH_GRENZEN.oben * POCKEN_GESAMT;
      case 'oben': return id >= BEREICH_GRENZEN.oben * POCKEN_GESAMT;
    }
  }

  private zielSuchen(w: Arbeiter) {
    const besetzt = new Set<number>();
    for (const a of this.arbeiter) if (a !== w && a.ziel >= 0) besetzt.add(a.ziel);
    let b = this.z.bereich[w.art];
    let best = this.zielIm(w, b, besetzt);
    if (best < 0 && b !== 'auto') best = this.zielIm(w, (b = 'auto'), besetzt);
    if (best < 0) best = this.zielIm(w, 'auto', new Set());
    w.ziel = best;
  }

  /** Jede Art wählt anders: Krabben tief, Möwen hoch, Roboter in Bahnen, Bürsten senkrecht, Portal längs. */
  private zielIm(w: Arbeiter, b: Bereich, besetzt: Set<number>): number {
    const f = this.feld, weg = this.z.entfernt;
    let best = -1, bw = Infinity;
    const wuerfelX = this.r() * 30 - 15, wuerfelS = this.r() < 0.5 ? 1 : -1;
    for (let i = 0; i < f.anzahl; i++) {
      if (weg[i]) continue;
      if (b !== 'auto' && !this.imBereich(i, b)) continue;
      const dx = f.x[i] - w.x, dy = f.y[i] - w.y, dz = f.z[i] - w.z;
      const seite = f.seite[i] * w.z < 0 ? 1 : 0;
      let wert: number;
      switch (w.art) {
        case 'krabbe': wert = Math.abs(dx) + Math.abs(dz) + f.y[i] * 3 + seite * 4; break;
        case 'moewe': wert = -f.y[i] * 6 + Math.abs(f.x[i] - wuerfelX) + (f.seite[i] === wuerfelS ? 0 : 5); break;
        case 'roboter': wert = Math.abs(dy) * 9 + (dx * w.richtung < -0.05 ? 12 : 0) + Math.abs(dx) + seite * 40; break;
        case 'seilbuerste': wert = Math.abs(dx) * 9 + Math.abs(dy) + (dy * w.richtung < -0.05 ? 3 : 0) + seite * 40; break;
        case 'drohne': wert = Math.hypot(dx, dy, dz) + (f.y[i] < 3.5 ? 3 : 0); break;
        case 'portal': { const vor = dx * w.richtung; wert = vor < -0.02 ? 100 - vor : vor; break; }
      }
      if (wert < bw && !besetzt.has(i)) { bw = wert; best = i; }
    }
    if (best >= 0) {
      if (w.art === 'roboter' && (f.x[best] - w.x) * w.richtung < -0.05) w.richtung = -w.richtung as 1 | -1;
      if (w.art === 'seilbuerste' && (f.y[best] - w.y) * w.richtung < -0.05) w.richtung = -w.richtung as 1 | -1;
      if (w.art === 'portal' && bw >= 100) w.richtung = -w.richtung as 1 | -1;
    }
    return best;
  }
}
