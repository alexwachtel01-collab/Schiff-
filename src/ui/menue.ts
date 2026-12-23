import { AESTE, BEREICHE, FUNDE, HELFER, HOEHEN, TEMPI, WERKZEUGE, WERTE, type Ast } from '../logik/balance';
import type { Angebot, Spiel } from '../logik/spiel';
import { $, geld, zahl } from './hud';

export interface Einstellungen { laut: number; radio: boolean; sender: number; grafik: 'auto' | 'niedrig' | 'mittel' | 'hoch'; empfindlich: number; einrasten: boolean }
export interface MenueHaken {
  bild: (id: string) => string;
  kauf: (id: string) => boolean;
  einst: Einstellungen;
  einstGeaendert: () => void;
  zu: () => void; neu: () => void; tipp: () => void; pfiff: () => void;
  senderName: () => string;
}

const ASTNAMEN: Record<Ast, string> = { tempo: 'Einsatz-leitung', hoehe: 'Höhe', helfer: 'Helfer', wert: 'Verwertung', hand: 'Werkzeug' };
/** Punkte auf der Blaupause (Anteile), an denen die Äste ansetzen. */
const ANSATZ: Record<Ast, [number, number]> = { tempo: [0.525, 0.15], hoehe: [0.44, 0.33], helfer: [0.36, 0.46], wert: [0.38, 0.66], hand: [0.3, 0.8] };

const PLAN = `<svg id="schiffplan" viewBox="0 0 620 420" fill="none" stroke="#a9d3ea" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
<path id="planrumpf" d="M44 238 Q300 262 520 232 Q560 222 600 196 Q584 292 548 344 Q300 366 84 344 Q50 320 44 238Z" fill="#a9d3ea14"/>
<path d="M54 300 Q300 316 574 288M50 262 Q300 284 590 246" stroke-dasharray="7 6"/><path d="M112 246v-58h270v60M96 188h302M280 188v-52h90v52M268 136h114"/>
<path d="M148 188l5-74h44l3 74M154 122h42M326 136V34M296 62h60M326 40L596 190M326 40L48 234"/>
<path d="M128 206h26v20h-26zM172 206h26v20h-26zM216 206h26v20h-26zM260 206h26v20h-26zM304 206h26v20h-26zM292 150h18v20h-18zM317 150h18v20h-18zM342 150h18v20h-18z"/>
<path d="M44 392h556M44 386v12M600 386v12M20 238v106M14 238h12M14 344h12" stroke-width="1.4"/><circle cx="66" cy="326" r="14"/><path d="M66 312v28M52 326h28"/>
<g fill="#a9d3ea" stroke="none" font-size="15" font-weight="600"><text x="284" y="410">30,0 m</text><text x="440" y="222">BERTA</text></g></svg>`;

const SPRUECHE = [
  'Moin. Erst gucken, dann kratzen.', 'Berta hat schon Schlimmeres gehabt. Einen Kegelverein zum Beispiel.', 'Der Kaffee ist von heute früh. Ich trink ihn trotzdem.',
  'Zwölftausend klingt viel. Ich hab nachgezählt. Ist es auch.', 'Unterm Bewuchs ist der Lack noch wie neu.', 'Hetz dich nicht. Die Flut wartet, bis wir so weit sind.',
];
const KAUFSPRUCH: Record<Ast, string[]> = {
  hand: ['Liegt gut in der Hand, oder?', 'Den hab ich extra geölt.', 'Jetzt kriegen die Pocken Respekt.'],
  hoehe: ['Nicht runtergucken. Oder doch, ist schön.', 'Von da oben siehst du mein Haus.'],
  wert: ['Aus Schiet wird Geld. Alte Hafenregel.', 'Steht schon im Dock. Guck mal rüber.'],
  helfer: ['Die Neuen sind fleißig. Bezahlt wird in Keksen.', 'Einer mehr, der mit anpackt.'],
  tempo: ['So läuft der Laden.', 'Hör mal, wie sie rennen.'],
};

export class Menue {
  offen = false;
  private reiter: 'plan' | 'buch' | 'einst' = 'plan';
  wahl: string | null = null;
  private spruch = SPRUECHE[0];
  private bauform = '';
  private el = $('menue');

  constructor(private spiel: Spiel, private h: MenueHaken) {
    addEventListener('resize', () => { if (this.offen) requestAnimationFrame(() => this.faeden()); });
  }

  oeffnen(wahl?: string) {
    this.offen = true;
    this.el.classList.remove('weg');
    this.reiter = 'plan';
    if (wahl) this.wahl = wahl;
    else {
      const k = this.spiel.alleKaufbaren().sort((a, b) => a.preis - b.preis);
      this.wahl = (k.filter((a) => a.preis <= this.spiel.z.geld).pop() ?? k[0])?.id ?? 'hand:7';
    }
    this.spruch = SPRUECHE[Math.floor(Math.random() * SPRUECHE.length)];
    this.bauen();
  }
  schliessen() { this.offen = false; this.el.classList.add('weg'); }
  get figur(): HTMLCanvasElement | null { return this.reiter === 'plan' ? ($<HTMLCanvasElement>('figur') ?? null) : null; }

  private form() {
    const s = this.spiel, z = s.z;
    return [z.hand, z.hoehe, z.wert, z.tempo, z.ziel, this.wahl, this.reiter, ...Object.values(z.helfer), ...Object.values(z.bereich), ...s.alleKaufbaren().map((a) => +(a.preis <= z.geld))].join();
  }

  schritt() {
    if (!this.offen) return;
    const g = $('mgeld'); if (g) g.textContent = geld(this.spiel.z.geld);
    if (this.reiter === 'plan' && this.form() !== this.bauform) this.bauen();
    const b = $<HTMLButtonElement>('kaufknopf');
    const a = this.wahl ? this.spiel.angebot(this.wahl) : undefined;
    if (b && a?.status === 'kaufbar') { const t = this.kaufText(a); if (b.textContent !== t) b.textContent = t; }
  }
  private kaufText(a: Angebot) { const f = a.preis - this.spiel.z.geld; return f <= 0 ? `Kaufen für ${geld(a.preis)}` : `Noch ${geld(Math.ceil(f))} sparen`; }

  private bauen() {
    this.bauform = this.form();
    const rollen = new Map([...this.el.querySelectorAll<HTMLElement>('.reihe')].map((r) => [r.dataset.ast!, r.scrollLeft]));
    const s = this.spiel;
    this.el.innerHTML = `<header><div class="mgeld"><i class="taler"></i><span class="zahl" id="mgeld">${geld(s.z.geld)}</span><small>${zahl(s.wertProPocke, s.wertProPocke % 1 ? 1 : 0)} je Pocke</small></div>
      ${([['plan', 'Blaupause'], ['buch', `Logbuch ${s.z.gefunden.filter(Boolean).length}/10`], ['einst', 'Einstellungen']] as const).map(([k, n]) => `<button class="reiter ${this.reiter === k ? 'an' : ''}" data-reiter="${k}">${n}</button>`).join('')}
      <button class="zu" id="zu">Zurück</button></header>` + (this.reiter === 'plan' ? this.plan() : this.reiter === 'buch' ? this.buch() : this.einst());
    $('zu').onclick = () => this.h.zu();
    this.el.querySelectorAll<HTMLElement>('[data-reiter]').forEach((b) => { b.onclick = () => { this.reiter = b.dataset.reiter as 'plan'; this.h.tipp(); this.bauen(); }; });
    if (this.reiter === 'plan') this.planBinden(rollen);
    if (this.reiter === 'einst') this.einstBinden();
  }

  private knoten(a: Angebot) {
    const reicht = a.status === 'kaufbar' && this.spiel.z.geld >= a.preis;
    const kl = `knoten ${a.status} ${reicht ? 'reicht' : ''} ${this.wahl === a.id ? 'gewaehlt' : ''}`;
    if (a.status === 'unbekannt') return `<div class="${kl}" aria-label="Unbekannt">???</div>`;
    if (a.status === 'schatten') return `<div class="${kl}"><img src="${this.h.bild(a.id)}" alt=""><span>${a.name}</span></div>`;
    const zahlSchild = a.anzahl ? `<span class="anzahl zahl">${a.anzahl}/${a.maximal}</span>` : '';
    const nadel = this.spiel.z.ziel === a.id ? '<i class="nadel"></i>' : '';
    if (a.status === 'gekauft') return `<button class="${kl}" data-id="${a.id}" aria-label="${a.name}"><img src="${this.h.bild(a.id)}" alt="">${zahlSchild}</button>`;
    return `<button class="${kl}" data-id="${a.id}"><img src="${this.h.bild(a.id)}" alt=""><span><b>${a.name}</b><em>${a.effekt}</em><span class="preis zahl">${geld(a.preis)}</span></span>${zahlSchild}${nadel}</button>`;
  }

  private plan() {
    const s = this.spiel, a = this.wahl ? s.angebot(this.wahl) : undefined;
    const reihen = AESTE.map((ast) => `<section class="ast" data-ast="${ast}"><h3>${ASTNAMEN[ast].replace('-', '\u00AD')}</h3><div class="reihe" data-rollbar data-ast="${ast}">${s.angebote(ast).filter((x) => !(ast === 'tempo' && x.stufe === 0)).map((x) => this.knoten(x)).join('')}</div></section>`).join('');
    let info = '';
    if (a) {
      const pfeife = a.art && s.z.tempo >= 1 && a.anzahl;
      info = `<div id="info"><h2>${a.name}</h2><p class="wirkung">${this.wirkung(a)}</p><p class="text">${a.text}</p></div>
        ${pfeife ? `<div id="bereiche">${BEREICHE.map((b) => `<button data-bereich="${b.id}" class="${s.z.bereich[a.art!] === b.id ? 'an' : ''}">${b.name}</button>`).join('')}</div>` : ''}
        ${a.status === 'kaufbar' ? `<div class="knopfreihe"><button class="kaufen" id="kaufknopf" ${s.z.geld < a.preis ? 'disabled' : ''}>${this.kaufText(a)}</button><button class="heften ${s.z.ziel === a.id ? 'an' : ''}" id="heften">${s.z.ziel === a.id ? 'Angeheftet' : 'Als Ziel'}</button></div>` : ''}`;
    }
    return `<div id="blatt"><div id="plan">${PLAN}<svg id="faeden"></svg>${reihen}</div><aside id="seite"><div id="wart"><canvas id="figur" width="256" height="320"></canvas><div id="spruch">${this.spruch}</div></div>${info}</aside></div>`;
  }

  /** Was der Kauf in Zahlen bewirkt. */
  private wirkung(a: Angebot) {
    const s = this.spiel, i = a.stufe, neu = a.status === 'kaufbar';
    if (a.art) {
      const je = HELFER[i].proMinute * s.helferFaktor;
      return `${HELFER[i].einzahl}: ${zahl(je, 1)} Pocken/min, ${a.effekt}`;
    }
    if (a.ast === 'hand') return `${a.effekt}. ${neu ? `${WERKZEUGE[i - 1].proMinute} auf ` : ''}${WERKZEUGE[i].proMinute} Pocken/min`;
    if (a.ast === 'hoehe') return `${a.effekt}. ${neu ? `${HOEHEN[i - 1].anteil * 100} auf ` : ''}${Math.round(HOEHEN[i].anteil * 100)} % erreichbar`;
    if (a.ast === 'wert') return `${a.effekt}. ${neu ? `${zahl(WERTE[i - 1].wert, 1)} auf ` : ''}${zahl(WERTE[i].wert, 1)} je Pocke`;
    return `${a.effekt}. Zusammen ${zahl((s.helferProMinute / s.helferFaktor) * TEMPI[i].faktor, 1)}/min`;
  }

  private planBinden(rollen: Map<string, number>) {
    this.el.querySelectorAll<HTMLElement>('.reihe').forEach((r) => {
      const alt = rollen.get(r.dataset.ast!);
      if (alt !== undefined) r.scrollLeft = alt;
      const k = r.querySelector<HTMLElement>('.kaufbar');
      if (k && (alt === undefined || k.offsetLeft + k.offsetWidth > r.offsetLeft + r.scrollLeft + r.clientWidth)) r.scrollLeft = Math.max(0, k.offsetLeft - r.offsetLeft - 60);
      r.addEventListener('wheel', (e) => { r.scrollLeft += e.deltaY; }, { passive: true });
      r.addEventListener('scroll', () => this.faeden(), { passive: true });
    });
    this.el.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => { b.onclick = () => { this.wahl = b.dataset.id!; this.h.tipp(); this.bauen(); }; b.ondblclick = () => this.kaufen(); });
    const kn = $('kaufknopf'); if (kn) kn.onclick = () => this.kaufen();
    const he = $('heften'); if (he) he.onclick = () => { this.spiel.anheften(this.spiel.z.ziel === this.wahl ? null : this.wahl); this.h.tipp(); this.bauen(); };
    this.el.querySelectorAll<HTMLElement>('[data-bereich]').forEach((b) => { b.onclick = () => { const a = this.spiel.angebot(this.wahl!); if (a?.art) { this.spiel.bereichSetzen(a.art, b.dataset.bereich as 'auto'); this.h.pfiff(); this.bauen(); } }; });
    this.faeden();
  }

  private kaufen() {
    const id = this.wahl;
    if (!id) return;
    const a = this.spiel.angebot(id);
    if (!a || a.status !== 'kaufbar' || !this.h.kauf(id)) return;
    const sp = KAUFSPRUCH[a.ast];
    this.spruch = sp[Math.floor(Math.random() * sp.length)];
    // Nach dem Kauf gleich die nächste Stufe zeigen
    const n = a.art ? this.spiel.angebot(id) : this.spiel.angebot(`${a.ast}:${a.stufe + 1}`);
    if (n) this.wahl = n.status === 'kaufbar' ? n.id : id;
    this.bauen();
  }

  /** Verbindungslinien von der Blaupause zu den Ästen. */
  private faeden() {
    const svg = document.getElementById('faeden'), plan = $('plan'), schiff = document.getElementById('schiffplan');
    if (!svg || !plan || !schiff) return;
    const p = plan.getBoundingClientRect(), s = schiff.getBoundingClientRect();
    // viewBox behält ihr Seitenverhältnis: wirkliche Lage der Zeichnung bestimmen
    const f = Math.min(s.width / 620, s.height / 420), bx = s.left - p.left + (s.width - 620 * f) / 2, by = s.top - p.top + (s.height - 420 * f) / 2;
    let d = '';
    const breit = innerWidth >= 1180 && innerHeight >= 620;
    this.el.querySelectorAll<HTMLElement>('.ast').forEach((e) => {
      const ast = e.dataset.ast as Ast, r = e.getBoundingClientRect(), h = e.querySelector('h3')!.getBoundingClientRect();
      const x1 = h.right - p.left + 2, y1 = r.top - p.top + r.height / 2, [ax, ay] = ANSATZ[ast];
      const ende = Math.max(...[...e.querySelectorAll('.knoten')].map((k) => k.getBoundingClientRect().left - p.left + 10));
      d += `<path d="M${x1} ${y1}H${Math.max(x1, ende)}" stroke="#a9d3ea" stroke-width="3"/>`;
      if (!breit) return;
      const x0 = bx + ax * 620 * f, y0 = by + ay * 420 * f, xl = h.left - p.left + 4;
      d += `<path d="M${x0} ${y0}C${(x0 + xl) / 2} ${y0} ${(x0 + xl) / 2} ${y1} ${xl} ${y1}" stroke="#f6be2c" stroke-width="3"/><circle cx="${x0}" cy="${y0}" r="7" fill="#f6be2c"/>`;
    });
    svg.innerHTML = `<g fill="none">${d}</g>`;
  }

  private buch() {
    return `<div id="buch" data-rollbar>${FUNDE.map((f, i) => (this.spiel.z.gefunden[i] ? `<div class="fund"><b>${f.name}</b>${f.text}</div>` : `<div class="fund offen"><b>Noch verdeckt</b>Irgendwo ${f.hoehe < 0.3 ? 'unten' : f.hoehe < 0.65 ? 'auf halber Höhe' : 'weit oben'}, ${f.laenge < 0.34 ? 'zum Heck hin' : f.laenge < 0.67 ? 'mittschiffs' : 'zum Bug hin'}.</div>`)).join('')}</div>`;
  }

  private einst() {
    const e = this.h.einst;
    const w = (k: string, werte: [string, string][], ist: string) => `<div class="wahl">${werte.map(([v, n]) => `<button data-w="${k}:${v}" class="${v === ist ? 'an' : ''}">${n}</button>`).join('')}</div>`;
    return `<div id="einst" data-rollbar>
      <div class="zeile"><span>Lautstärke</span><input type="range" id="e-laut" min="0" max="1" step="0.05" value="${e.laut}" aria-label="Lautstärke"></div>
      <div class="zeile"><span>Radio<small>${this.h.senderName()}</small></span><div class="wahl"><button data-w="radio:um" class="${e.radio ? 'an' : ''}">${e.radio ? 'An' : 'Aus'}</button><button data-w="sender:weiter">Sender</button></div></div>
      <div class="zeile"><span>Blickgeschwindigkeit</span><input type="range" id="e-empf" min="0.4" max="2" step="0.1" value="${e.empfindlich}" aria-label="Blickgeschwindigkeit"></div>
      <div class="zeile"><span>Dauerkratzen<small>Einmal tippen statt halten</small></span>${w('einrasten', [['0', 'Aus'], ['1', 'An']], e.einrasten ? '1' : '0')}</div>
      <div class="zeile"><span>Grafik</span>${w('grafik', [['auto', 'Auto'], ['niedrig', 'Niedrig'], ['mittel', 'Mittel'], ['hoch', 'Hoch']], e.grafik)}</div>
      <div class="zeile"><span>Spielstand<small>Speichert von selbst</small></span><button class="knopf" id="e-neu">Neu anfangen</button></div></div>`;
  }
  private einstBinden() {
    const e = this.h.einst, um = () => { this.h.einstGeaendert(); this.bauen(); };
    $('e-laut').oninput = (x) => { e.laut = +(x.target as HTMLInputElement).value; this.h.einstGeaendert(); };
    $('e-empf').oninput = (x) => { e.empfindlich = +(x.target as HTMLInputElement).value; this.h.einstGeaendert(); };
    this.el.querySelectorAll<HTMLElement>('[data-w]').forEach((b) => {
      b.onclick = () => {
        const [k, v] = b.dataset.w!.split(':');
        if (k === 'radio') e.radio = !e.radio;
        if (k === 'sender') { e.sender++; e.radio = true; }
        if (k === 'einrasten') e.einrasten = v === '1';
        if (k === 'grafik') e.grafik = v as 'auto';
        this.h.tipp(); um();
      };
    });
    const n = $('e-neu'); let sicher = false;
    n.onclick = () => { if (sicher) this.h.neu(); else { sicher = true; n.textContent = 'Wirklich? Alles weg'; } };
  }
}
