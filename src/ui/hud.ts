import { FUNDE, POCKEN_GESAMT, WERKZEUGE } from '../logik/balance';
import type { Angebot, Spiel, Statistik } from '../logik/spiel';

export const zahl = (n: number, stellen = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
export const geld = (n: number) => zahl(n < 100 && n % 1 ? Math.floor(n * 10) / 10 : Math.floor(n), n < 100 && n % 1 ? 1 : 0);
export const dauer = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} Std. ${m} Min.` : `${m} Min. ${Math.floor(s % 60)} Sek.`; };
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const PFEIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16l8-8 8 8"/></svg>';

export const GERUEST = `
<div id="hud" class="weg">
  <div id="links">
    <div id="geld" class="tafel"><i class="taler"></i><span class="zahl" id="geldzahl">0</span><small id="rate"></small></div>
    <button id="ziel" class="tafel"><span class="t"><span id="zielname"></span><span class="zahl" id="zielpreis"></span></span><div class="balken"><i id="zielbalken"></i></div></button>
  </div>
  <div id="zaehler" class="tafel"><b class="zahl" id="rest">12.000</b><span>Pocken übrig</span><div class="balken"><i id="restbalken"></i></div></div>
  <button id="menueknopf" class="tafel" aria-label="Menü öffnen"><svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17h24l-4 8H8z"/><path d="M8 17v-6h11v6M12 11V5h4v6"/></svg></button>
  <svg id="kreuz" viewBox="0 0 54 54"><circle class="bahn" cx="27" cy="27" r="19" fill="none" stroke-width="3"/><circle id="ring" cx="27" cy="27" r="19" fill="none" stroke="#f6be2c" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 200" transform="rotate(-90 27 27)"/><circle class="punkt" cx="27" cy="27" r="3.4" fill="#fff"/></svg>
  <div id="wegweiser" class="weg"><i></i></div>
  <div id="hinweis" class="tafel aus" role="status"></div>
  <div id="meldungen"></div>
  <div id="touch">
    <div id="stock"><div class="ring"></div><div id="knauf"></div></div>
    <button id="kratz" class="rund">Kratzen</button>
    <div id="hochrunter"><button id="hoch" class="rund" aria-label="Hoch">${PFEIL}</button><button id="runter" class="rund" aria-label="Runter">${PFEIL.replace('<svg', '<svg style="transform:rotate(180deg)"')}</button></div>
  </div>
</div>
<div id="menue" class="weg"></div>
<div id="start" class="schirm">
  <h1>Schiff</h1>
  <p id="starttext">Berta liegt im Trockendock und ist zugewachsen. 12.000 Seepocken, ein Löffel und du.</p>
  <button class="gross" id="los">Ran an die Pocken</button>
  <p class="steuerung nurmaus"><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> laufen, Maus umsehen, linke Taste halten zum Kratzen, <kbd>Tab</kbd> Menü</p>
  <p class="steuerung nurtouch">Links laufen, rechts wischen zum Umsehen, Knopf halten zum Kratzen</p>
</div>
<div id="ende" class="schirm weg"><div class="karte tafel" data-rollbar></div></div>
<div id="blende"></div>
<div id="drehen" class="schirm"><svg viewBox="0 0 60 60" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"><rect x="18" y="6" width="24" height="48" rx="5"/><path d="M28 47h4" stroke-linecap="round"/></svg><div>Bitte dreh dein Handy quer.<br>Berta ist ein langes Schiff.</div></div>`;

export class Hud {
  private letzte: Record<string, string> = {};
  private hinweisBis = 0;
  constructor(private spiel: Spiel) {}

  private text(id: string, t: string) { if (this.letzte[id] !== t) { this.letzte[id] = t; $(id).textContent = t; } }
  private stil(id: string, k: string, v: string) { const s = id + k; if (this.letzte[s] !== v) { this.letzte[s] = v; $(id).style.setProperty(k, v); } }

  /** Angeheftetes Ziel, sonst der günstigste Kauf als Vorschlag. */
  ziel(): { a: Angebot; geheftet: boolean } | null {
    const z = this.spiel.z.ziel ? this.spiel.angebot(this.spiel.z.ziel) : undefined;
    if (z?.status === 'kaufbar') return { a: z, geheftet: true };
    const k = this.spiel.alleKaufbaren();
    if (!k.length) return null;
    return { a: k.reduce((a, b) => (b.preis < a.preis ? b : a)), geheftet: false };
  }

  auffrischen(kratzt: boolean, trifft: boolean, zuHoch: boolean, zielrichtung: number | null) {
    const s = this.spiel;
    this.text('rest', zahl(s.rest));
    this.stil('restbalken', 'transform', `scaleX(${(s.z.anzahlEntfernt / POCKEN_GESAMT).toFixed(4)})`);
    this.text('geldzahl', geld(s.z.geld));
    const h = s.helferProMinute;
    this.text('rate', h ? `Helfer ${zahl(h, 1)}/min` : '');
    const z = this.ziel();
    $('ziel').classList.toggle('weg', !z);
    if (z) {
      const reicht = s.z.geld >= z.a.preis;
      this.text('zielname', (z.geheftet ? '' : reicht ? '' : 'Tipp: ') + (z.a.art && z.a.name ? z.a.name : z.a.name));
      this.text('zielpreis', reicht ? 'kaufen' : `${geld(s.z.geld)}/${geld(z.a.preis)}`);
      this.stil('zielbalken', 'transform', `scaleX(${Math.min(1, z.a.preis ? s.z.geld / z.a.preis : 1).toFixed(3)})`);
      $('ziel').classList.toggle('reicht', reicht);
      $('menueknopf').classList.toggle('neu', reicht);
    }
    const w = WERKZEUGE[s.z.hand], f = Math.min(1, s.handArbeit / w.proTreffer);
    this.letzte.ring !== f.toFixed(2) && ((this.letzte.ring = f.toFixed(2)), $('ring').setAttribute('stroke-dasharray', `${(f * 119.4).toFixed(1)} 200`));
    const k = $('kreuz'); k.classList.toggle('trifft', trifft); k.classList.toggle('hoch', zuHoch);
    void kratzt;
    $('hochrunter').classList.toggle('da', s.z.hoehe > 0);
    const ww = $('wegweiser'); ww.classList.toggle('weg', zielrichtung === null);
    if (zielrichtung !== null) ww.style.transform = `rotate(${zielrichtung.toFixed(2)}rad)`;
    if (this.hinweisBis && performance.now() > this.hinweisBis) { this.hinweisBis = 0; $('hinweis').classList.add('aus'); }
  }

  hinweis(html: string, sekunden = 4) {
    if (this.letzte.hinweis !== html) { this.letzte.hinweis = html; $('hinweis').innerHTML = html; }
    $('hinweis').classList.remove('aus');
    this.hinweisBis = performance.now() + sekunden * 1000;
  }

  meldung(titel: string, text: string, sekunden = 7) {
    const d = document.createElement('div');
    d.className = 'meldung tafel';
    const b = document.createElement('b'); b.textContent = titel;
    d.append(b, text);
    const k = $('meldungen');
    while (k.children.length > 2) k.firstElementChild!.remove();
    k.append(d);
    setTimeout(() => { d.classList.add('geht'); setTimeout(() => d.remove(), 450); }, sekunden * 1000);
  }
  fund(i: number) { this.meldung(`Fund: ${FUNDE[i].name}`, FUNDE[i].text, 11); }
}

export function endeKarte(st: Statistik, verdient: number, funde: number, namen: Record<string, string>) {
  const gesamt = Object.values(st.proQuelle).reduce((a, b) => a + b, 0);
  const helfer = Object.entries(st.proQuelle).filter(([k, v]) => k !== 'hand' && v > 0).sort((a, b) => b[1] - a[1]);
  const z = (a: string, b: string) => `<dt>${a}</dt><dd class="zahl">${b}</dd>`;
  return `<h2>Berta fährt wieder</h2><p>Kein Kratzer, keine Pocke. Am Bug steht ein Zinnmatrose und hält Ausschau.</p><dl>
    ${z('Pocken entfernt', zahl(gesamt))}${z('Davon von Hand', zahl(st.proQuelle.hand))}
    ${helfer.map(([k, v]) => z(namen[k], zahl(v))).join('')}
    ${z('Spielzeit', dauer(st.spielzeit))}${z('Geld verdient', zahl(verdient))}${z('Käufe', zahl(st.kaeufe))}${z('Längste Serie', zahl(st.laengsteSerie))}${z('Funde', `${funde} von ${FUNDE.length}`)}
  </dl><div class="knopfreihe"><button class="zweit" id="nochmal">Ausfahrt nochmal ansehen</button><button class="gross" id="neustart">Neu anfangen</button></div>`;
}
