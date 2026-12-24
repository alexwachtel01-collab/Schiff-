import * as THREE from 'three';
import './ui/stil.css';
import { HELFER, SPIEL, WERKZEUGE } from './logik/balance';
import { laden, loeschen, speichern } from './logik/speicher';
import { probestand } from './logik/simulation';
import { Spiel } from './logik/spiel';
import { Dockmeister } from './darstellung/baertiger';
import { Berta } from './darstellung/berta';
import { Bildchen } from './darstellung/bildchen';
import { Dock } from './darstellung/dock';
import { Finale } from './darstellung/finale';
import { Haende } from './darstellung/haende';
import { Helfer3D } from './darstellung/helfer3d';
import { Hoehengeraet } from './darstellung/hoehe3d';
import { Maschinen } from './darstellung/maschinen';
import { Partikel } from './darstellung/partikel';
import { Pocken3D } from './darstellung/pocken3d';
import { Bewuchs } from './darstellung/bewuchs';
import { Spieler } from './darstellung/spieler';
import { STUFEN, Welt, type Stufe } from './darstellung/welt';
import { Eingabe } from './eingabe/eingabe';
import { SENDER, Ton } from './ton/ton';
import { $, endeKarte, GERUEST, Hud } from './ui/hud';
import { Menue, type Einstellungen } from './ui/menue';

const url = new URLSearchParams(location.search);
const TEMPO = Math.max(1, Math.min(240, Number(url.get('speed')) || 1));
const TEST = url.has('speed') || url.has('test');

$('ui').innerHTML = GERUEST;

// ---------- Einstellungen ----------
const EINST = 'schiff.einstellungen.v1';
const einst: Einstellungen = { laut: 0.8, radio: true, sender: 0, grafik: 'auto', empfindlich: 1, einrasten: false };
try { Object.assign(einst, JSON.parse(localStorage.getItem(EINST) ?? '{}')); } catch { /* Standard behalten */ }

const coarse = matchMedia('(pointer: coarse)').matches;
const geraetStufe = (): Stufe => {
  const kerne = navigator.hardwareConcurrency || 4, ram = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  if (coarse) return kerne >= 6 && ram >= 4 ? 'mittel' : 'niedrig';
  return kerne >= 8 ? 'hoch' : kerne >= 4 ? 'mittel' : 'niedrig';
};
const wunsch = url.get('grafik') as Stufe | null;
let stufe: Stufe = wunsch && wunsch in STUFEN ? wunsch : einst.grafik === 'auto' ? geraetStufe() : einst.grafik;
let autoGrafik = !wunsch && einst.grafik === 'auto';

// ---------- Spiel und Welt ----------
const geladen = laden();
const stand = TEST && url.has('stand') ? probestand(Math.min(1, Number(url.get('stand')))).z : null;
const spiel = new Spiel(stand ?? geladen ?? undefined);
if (TEMPO > 1) spiel.umkreisFaktor = Math.min(2.4, Math.sqrt(TEMPO) / 3);

const leinwand = $<HTMLCanvasElement>('welt');
const welt = new Welt(leinwand, stufe);
if (url.has('tag')) welt.tageszeit = Number(url.get('tag')) % 1;
const pocken = new Pocken3D(spiel.feld, spiel.z.entfernt);
const berta = new Berta();
for (let i = 0; i < spiel.feld.anzahl; i++) if (spiel.z.entfernt[i]) berta.freilegen(spiel.feld, i);
const bewuchs = new Bewuchs(spiel.feld, spiel.z.entfernt, pocken.zeit);
berta.gruppe.add(pocken.gruppe); pocken.gruppe.add(bewuchs.gruppe);
const dock = new Dock(pocken.fernGeo), maschinen = new Maschinen(pocken.fernGeo);
const partikel = new Partikel(pocken.fernGeo, stufe === 'niedrig');
const helfer = new Helfer3D(spiel, partikel), geraet = new Hoehengeraet();
welt.szene.add(berta.gruppe, dock.gruppe, maschinen.gruppe, partikel.gruppe, helfer.gruppe, geraet.gruppe, geraet.kran);
const haende = new Haende(welt.handSzene, welt.handKamera);
maschinen.schritt(0, spiel.z.wert, spiel.z.tempo, true);
const spieler = new Spieler(spiel);
const FEST = [{ x: -17.2, z: 11.6, r: 0.75 }, { x: -15.8, z: 12.1, r: 0.6 }, { x: 20.3, z: 10.6, r: 1 },
  // Werkbank, Fischkisten, Hummerkörbe
  { x: -13.4, z: 12.9, r: 0.6 }, { x: -12.6, z: 12.9, r: 0.6 }, { x: -11.8, z: 12.9, r: 0.6 }, { x: 1.7, z: 13, r: 0.95 }, { x: -3.5, z: -12.9, r: 1 }, { x: 8, z: -12.9, r: 0.7 }, { x: 9.3, z: -13.1, r: 0.7 }];
const hindernisse = () => { spieler.hindernisse = [...FEST, ...maschinen.hindernisse()]; };
hindernisse();
const ton = new Ton();
const hud = new Hud(spiel);
const finale = new Finale(welt, berta, dock, ton, helfer, maschinen, partikel);
const meister = new Dockmeister(welt.szene.environment);
const bildchen = new Bildchen(welt.renderer, (id) => {
  const [ast, n] = id.split(':'), i = Number(n);
  if (ast === 'hand') return haende.muster(i);
  if (ast === 'helfer') return helfer.muster(n as 'krabbe');
  if (i === 0) return null;
  if (ast === 'hoehe') return Hoehengeraet.muster(i);
  return maschinen.muster(ast as 'wert' | 'tempo', i);
}, welt.szene.environment);

const eingabe = new Eingabe(leinwand, { stock: $('stock'), knauf: $('knauf'), kratz: $('kratz'), hoch: $('hoch'), runter: $('runter') });
const zeigeArt = () => { document.body.classList.toggle('touch', eingabe.art === 'touch'); $('stock').style.transform = `translate(${98 + safe('left')}px, ${innerHeight - 92}px)`; };
function safe(_s: string) { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sl')) || 0; }
eingabe.onArt = zeigeArt; zeigeArt(); addEventListener('resize', zeigeArt);
eingabe.onErste = () => ton.wecken();
eingabe.onRadio = () => { einst.radio = !einst.radio; anwenden(); hud.hinweis(einst.radio ? `Radio: ${SENDER[einst.sender % SENDER.length].name}` : 'Radio aus', 2); };

function anwenden() {
  ton.laut !== einst.laut && ton.lautstaerke(einst.laut);
  ton.radioAn = einst.radio; ton.sender = einst.sender;
  eingabe.einrasten = einst.einrasten; eingabe.empfindlich = einst.empfindlich;
  if (!wunsch) {
    autoGrafik = einst.grafik === 'auto';
    const s = einst.grafik === 'auto' ? stufe : einst.grafik;
    if (s !== stufe) { stufe = s; welt.stufeSetzen(s); }
  }
  try { localStorage.setItem(EINST, JSON.stringify(einst)); } catch { /* privater Modus */ }
}

let phase: 'start' | 'spiel' | 'finale' | 'ende' = 'start';
let geloescht = false;
const sichern = () => { if (!geloescht && phase !== 'start') speichern(spiel.z); };
const neuAnfangen = () => { geloescht = true; loeschen(); location.href = location.pathname + (TEMPO > 1 ? `?speed=${TEMPO}` : ''); };

const menue = new Menue(spiel, {
  bild: (id) => bildchen.holen(id),
  kauf: (id) => { const ok = spiel.kaufen(id); if (!ok) ton.nein(); return ok; },
  einst, einstGeaendert: anwenden,
  zu: () => menueZu(), neu: neuAnfangen, tipp: () => ton.tipp(), pfiff: () => ton.pfiff(),
  senderName: () => SENDER[einst.sender % SENDER.length].name,
});
let zuletztZu = 0;
const menueAuf = (wahl?: string) => { if (phase !== 'spiel') return; eingabe.sperren(true); menue.oeffnen(wahl); $('hud').classList.add('weg'); ton.tipp(); };
const menueZu = () => { menue.schliessen(); zuletztZu = performance.now(); if (phase === 'spiel') { eingabe.sperren(false); eingabe.fangen(); $('hud').classList.remove('weg'); } ton.tipp(); sichern(); };
eingabe.onMenue = () => (menue.offen ? menueZu() : menueAuf());
// „Zurück“ und Menüknopf liegen übereinander: ein Doppeltipp soll nicht gleich wieder öffnen.
$('menueknopf').onclick = () => { if (performance.now() - zuletztZu > 350) menueAuf(); };
$('ziel').onclick = () => menueAuf(hud.ziel()?.a.id);
addEventListener('keydown', (e) => { if (e.code === 'Escape' && menue.offen) menueZu(); });
anwenden();

// ---------- Start ----------
if (spiel.fertig) { $('starttext').textContent = 'Berta ist frei und will raus. Du kannst die Ausfahrt noch einmal ansehen.'; $('los').textContent = 'Leinen los'; pocken.gruppe.visible = false; }
else if (spiel.z.anzahlEntfernt) { $('starttext').textContent = `Willkommen zurück. Noch ${spiel.rest.toLocaleString('de-DE')} Pocken, dann ist Berta frei.`; $('los').textContent = 'Weiterkratzen'; }

$('los').onclick = () => {
  ton.wecken();
  $('start').classList.add('weg');
  if (eingabe.art === 'touch') {
    const d = document.documentElement;
    d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
  }
  if (spiel.fertig) { finaleStarten(); return; }
  phase = 'spiel';
  $('hud').classList.remove('weg');
  eingabe.sperren(false); eingabe.fangen();
};

function finaleStarten() {
  phase = 'finale';
  menue.schliessen(); eingabe.sperren(true); ton.dauer(0, false);
  $('hud').classList.add('weg'); $('ende').classList.add('weg');
  geraet.gruppe.visible = geraet.kran.visible = false; pocken.gruppe.visible = false; dock.haufenZeigen(false);
  finale.start();
}
finale.onEnde = () => {
  phase = 'ende';
  spiel.z.finaleGesehen = true; speichern(spiel.z);
  const namen = Object.fromEntries(HELFER.map((h) => [h.art, h.name]));
  $('ende').firstElementChild!.innerHTML = endeKarte(spiel.z.statistik, spiel.z.verdient, spiel.z.gefunden.filter(Boolean).length, namen);
  $('ende').classList.remove('weg');
  $('nochmal').onclick = () => finaleStarten();
  $('neustart').onclick = neuAnfangen;
};

// ---------- Ereignisse ----------
partikel.onAufprall = (x, y, z) => { void y; const d = Math.hypot(x - spieler.x, z - spieler.z); if (d < 14) ton.aufprall(1 - d / 14); };
const n3 = new THREE.Vector3(), p3 = new THREE.Vector3();
const o3 = new THREE.Vector3();
/** Farbe, die eine Pocke unter dem Werkzeug annimmt: nass, gefroren, schwingend, glühend. */
const HELL = new THREE.Color(1.5, 1.4, 1.15);
const TOENUNG = [HELL, HELL, HELL, HELL, new THREE.Color(0.35, 0.75, 0.95), new THREE.Color(1.15, 1.55, 1.75), new THREE.Color(1.1, 0.8, 1.7), new THREE.Color(2.6, 0.75, 0.18)];
let groll = 0; // Bildwackeln

function ereignisse() {
  const f = spiel.feld;
  let ab = 0;
  for (const e of spiel.ereignisse.splice(0)) {
    if (e.typ === 'ab') {
      const i = e.id;
      pocken.entfernen(i); bewuchs.entfernen(i); berta.freilegen(f, i);
      if (++ab > 40) continue; // im Zeitraffer nicht jede einzeln animieren
      const hand = e.quelle === 'hand', w = spiel.z.hand, d = Math.hypot(f.x[i] - spieler.auge.x, f.y[i] - spieler.auge.y, f.z[i] - spieler.auge.z);
      if (d < 26) partikel.ab(f.x[i], f.y[i], f.z[i], f.nx[i], f.ny[i], f.nz[i], pocken.mass[i], pocken.farbe[i], hand ? [0.2, 0.4, 0.6, 0.5, 1.4, 1.8, 3, 0.8][w] : 0.2, d < 7 ? (hand ? 3 + Math.min(5, w) : 2) : 0);
      if (hand) ton.plopp(1, w); else { ton.plopp(Math.max(0, 0.42 - d / 40), 1); helfer.geschafft(e.quelle as 'krabbe', f.x[i], f.y[i], f.z[i]); }
    } else if (e.typ === 'treffer') {
      haende.treffer();
      if (eingabe.art === 'touch' && navigator.userActivation?.hasBeenActive) navigator.vibrate?.([8, 10, 14, 6, 14, 20, 45, 6][e.werkzeug]);
      const i = e.ziel, w = e.werkzeug;
      p3.set(f.x[i], f.y[i], f.z[i]); n3.set(f.nx[i], f.ny[i], f.nz[i]);
      const o = p3.clone().addScaledVector(n3, 0.12);
      if (w === 4) { partikel.staub(o.x, o.y, o.z, 0xc4e8f2, 6, 0.12, 1.4); partikel.spritzer(o.x, o.y, o.z, n3.x, n3.z, 0xa8e2f2, 14, 2.2); ton.stoss(4); }
      else if (w === 5) { partikel.staub(o.x, o.y, o.z, 0xf0fbff, 11, 0.22, 1.7); partikel.glitzern(o.x, o.y, o.z, 0xdff6ff, 7, 2); partikel.spritzer(o.x, o.y, o.z, n3.x, n3.z, 0xe4faff, 12, 2, 0.026); ton.stoss(5); groll = Math.max(groll, 0.25); }
      else if (w === 6) { partikel.druckwelle(p3, n3); pocken.erschuettern(i, 2.6); partikel.glitzern(o.x, o.y, o.z, 0xd9b8ff, 12, 3); partikel.staub(o.x, o.y, o.z, 0xeed9b4, 12, 0.24, 2.4); ton.hammer(); groll = 1; }
      else if (w === 7) { partikel.glitzern(o.x, o.y, o.z, 0xffb070, 5, 1.8); partikel.staub(o.x, o.y, o.z, 0x6b5a50, 1, 0.09, 0.4); ton.stoss(7); }
      else if (w === 3) { partikel.glitzern(o.x, o.y, o.z, 0xffc860, 5, 2.2); partikel.staub(o.x, o.y, o.z, 0xe9d9bb, 3, 0.08, 0.9); }
      else { if (w === 2) groll = Math.max(groll, 0.2); partikel.staub(o.x, o.y, o.z, 0xe9d9bb, 2 + w, 0.07 + w * 0.015, 0.7); }
      partikel.glitzern(o.x, o.y, o.z, 0xffe9b8, 2, 1.1);
    } else if (e.typ === 'fund') {
      hud.fund(e.nummer); ton.fund();
      partikel.glitzern(f.x[e.id], f.y[e.id], f.z[e.id] + f.nz[e.id] * 0.2, 0xffd860, 26, 2.2);
    } else if (e.typ === 'kauf') {
      ton.kauf(); meister.freuen(); maschinen.schritt(0, spiel.z.wert, spiel.z.tempo); hindernisse();
      if (e.id === 'tempo:1') ton.pfiff();
      if (e.ast === 'hoehe') hud.hinweis(eingabe.art === 'touch' ? 'Mit den Pfeilknöpfen fährst du hoch und runter' : '<kbd>Leertaste</kbd> hoch, <kbd>Umschalt</kbd> runter', 9);
      sichern();
    } else if (e.typ === 'finale') { sichern(); finaleStarten(); }
  }
}

// ---------- Hinweise und Wegweiser ----------
let ohneZiel = 0, wegziel = -1, wegpruefung = 0;
function wegweiser(dt: number): number | null {
  if (spieler.ziel >= 0) ohneZiel = 0; else ohneZiel += dt;
  if (ohneZiel < 5 && !(spiel.rest < SPIEL.restHinweis && ohneZiel > 0.8)) { wegziel = -1; return null; }
  if ((wegpruefung -= dt) < 0 || (wegziel >= 0 && spiel.z.entfernt[wegziel])) {
    wegpruefung = 0.7; wegziel = -1;
    let bw = Infinity;
    const f = spiel.feld, a = spieler.auge;
    for (let i = 0; i < spiel.erreichbarBis; i++) { if (spiel.z.entfernt[i]) continue; const d = (f.x[i] - a.x) ** 2 + (f.y[i] - a.y) ** 2 + (f.z[i] - a.z) ** 2; if (d < bw) { bw = d; wegziel = i; } }
  }
  if (wegziel < 0) return null;
  const f = spiel.feld;
  p3.set(f.x[wegziel], f.y[wegziel], f.z[wegziel]).applyMatrix4(welt.kamera.matrixWorldInverse);
  return Math.atan2(p3.x, p3.z < 0 ? p3.y : p3.y * 0.2 - 0.6);
}
function hinweise() {
  const z = spiel.z, t = eingabe.art === 'touch';
  if (z.anzahlEntfernt < 3) hud.hinweis(spieler.ziel >= 0 ? (t ? 'Knopf gedrückt halten, bis sie knackt' : 'Linke Maustaste halten, bis sie knackt') : 'Geh zu Berta und such dir eine Pocke aus', 1);
  else if (z.statistik.kaeufe === 0 && z.geld >= 5) hud.hinweis(t ? 'Tipp oben auf „Spachtel kaufen“' : 'Genug Geld für den Spachtel: <kbd>Tab</kbd>', 1);
  else if (spieler.zuHoch) hud.hinweis(z.hoehe < 4 ? `Zu hoch. ${['Eine Leiter', 'Ein Rollgerüst', 'Eine Hebebühne', 'Eine Krangondel'][z.hoehe]} hilft` : 'Fahr ein Stück höher', 0.6);
  else if (spiel.erreichbarUebrig() === 0 && z.hoehe < 4) hud.hinweis('Hier unten ist alles blank. Spar auf die nächste Höhe', 1);
}

// ---------- Bildschleife ----------
let letzte = performance.now(), sicherUhr = 0, hudUhr = 0, hinweisUhr = 0, figurUhr = 0;
const messung = { bilder: 0, seit: performance.now(), fps: 0, ruhe: 0, js: 0 };
const blickM = new THREE.Euler(0, 0, 0, 'YXZ');

function bild(jetzt: number) {
  requestAnimationFrame(bild);
  const roh = (jetzt - letzte) / 1000; letzte = jetzt;
  if (document.hidden) return;
  const beginn = performance.now();
  const dt = Math.min(TEST ? 0.3 : 0.1, Math.max(0, roh));
  messung.bilder++;
  if (jetzt - messung.seit > 1000) {
    messung.fps = (messung.bilder * 1000) / (jetzt - messung.seit); messung.bilder = 0; messung.seit = jetzt;
    // Grafikstufe von selbst senken, wenn es ruckelt
    if (autoGrafik && phase === 'spiel' && jetzt > 6000) {
      messung.ruhe = messung.fps < 34 ? messung.ruhe + 1 : 0;
      if (messung.ruhe >= 3 && stufe !== 'niedrig') { stufe = stufe === 'hoch' ? 'mittel' : 'niedrig'; welt.stufeSetzen(stufe); messung.ruhe = 0; }
    }
  }
  const b = eingabe.lesen();
  let trifft = false;
  if (phase === 'spiel') {
    const touch = eingabe.art === 'touch', kegel = Math.max(touch ? SPIEL.zielkegelTouch : SPIEL.zielkegelMaus, eingabe.kratzen ? WERKZEUGE[spiel.z.hand].umkreis * SPIEL.griffweite : 0) * (TEMPO > 1 ? 1.4 : 1);
    if (!menue.offen) spieler.schritt(dt, eingabe, b.dx, b.dy, touch, kegel);
    trifft = eingabe.kratzen && spieler.ziel >= 0;
    const id = spieler.ziel;
    spiel.schritt(dt * TEMPO, { aktiv: eingabe.kratzen, ziel: id });
    const w = WERKZEUGE[spiel.z.hand], fort = Math.min(1, spiel.handArbeit / w.proTreffer);
    if (trifft && !spiel.z.entfernt[id]) pocken.wackeln(w.proTreffer > 1 ? spiel.umgebung(id, w.proTreffer, w.umkreis) : [id], 0.35 + fort * 0.9, jetzt / 1000, TOENUNG[spiel.z.hand], [0.12, 0.12, 0.12, 0.15, 0.5, 0.9, 0.5, 0.85][spiel.z.hand] * (0.25 + fort * 0.75));
    // Vor dem Kratzen leuchtet auf, was das Werkzeug gleich mitnimmt
    else if (id >= 0 && !spiel.z.entfernt[id]) pocken.wackeln(w.proTreffer > 1 ? spiel.umgebung(id, w.proTreffer, w.umkreis) : [id], 0, 0, HELL, 0.2 + Math.sin(jetzt * 0.005) * 0.1);
    else pocken.wackeln([], 0, 0);
    ton.dauer(spiel.z.hand, eingabe.kratzen && !menue.offen);
    const ort = id >= 0 ? o3.set(spiel.feld.x[id] + spiel.feld.nx[id] * 0.08, spiel.feld.y[id], spiel.feld.z[id] + spiel.feld.nz[id] * 0.08).project(welt.kamera) : null;
    if (haende.schritt(dt, spiel.z.hand, eingabe.kratzen, trifft, trifft || spiel.z.hand !== 6 ? fort : 0, ort, spieler.lauf, b.dx, b.dy) && trifft) {
      ton.kratz(spiel.z.hand);
      if (id >= 0) partikel.staub(spiel.feld.x[id] + spiel.feld.nx[id] * 0.1, spiel.feld.y[id], spiel.feld.z[id] + spiel.feld.nz[id] * 0.1, 0xdccba8, 1, 0.045, 0.4);
    }
    groll = Math.max(0, groll - dt * 4);
    welt.kamera.position.copy(spieler.auge);
    const g2 = groll * groll * 0.02;
    welt.kamera.quaternion.setFromEuler(blickM.set(spieler.nick + Math.sin(jetzt * 0.09) * g2, spieler.gier + Math.cos(jetzt * 0.11) * g2, 0));
    geraet.schritt(dt, spiel.z.hoehe, spieler.h, spieler.x, spieler.z, spieler.nx, spieler.nz);
    ereignisse();
    if ((sicherUhr += dt) > SPIEL.autosaveSekunden) { sicherUhr = 0; sichern(); }
    if ((hudUhr += dt) > 0.05 && phase === 'spiel') { hud.auffrischen(eingabe.kratzen, spieler.ziel >= 0, spieler.zuHoch, wegweiser(hudUhr)); menue.schritt(); hudUhr = 0; }
    if ((hinweisUhr += dt) > 0.3 && !menue.offen) { hinweisUhr = 0; hinweise(); }
  } else if (phase === 'start') {
    // Ruhige Kamerafahrt hinter dem Startbild
    const t = jetzt / 1000;
    welt.kamera.position.set(-20.5 + Math.sin(t * 0.05) * 1.2, 2.1 + Math.sin(t * 0.08) * 0.4, 9.8);
    welt.kamera.lookAt(-1.5, 5.4, -0.5);
    geraet.schritt(dt, spiel.z.hoehe, 0, -13, 6.6, 0, 1);
    if (spiel.fertig) pocken.gruppe.visible = false;
  } else finale.schritt(dt);

  welt.schrittZeit(phase === 'finale' || phase === 'ende' ? 0.001 : dt);
  berta.schritt(dt);
  dock.schritt(dt, welt.nacht, spiel.z.anzahlEntfernt / 12000, ton.takt);
  maschinen.schritt(dt, spiel.z.wert, spiel.z.tempo);
  helfer.schritt(dt, phase === 'spiel' ? TEMPO : 1, welt.kamera.position);
  partikel.schritt(dt);
  pocken.schritt(welt.kamera.position, STUFEN[stufe].naheGrenze, dt);
  bewuchs.schritt(dt);
  ton.schritt(dt, Math.hypot(dock.radioOrt.x - spieler.x, dock.radioOrt.z - spieler.z));

  if (menue.offen) {
    // Im Menü reicht hinten ein Standbild. Der Dockmeister bewegt sich in Knetfilm-Schritten.
    if ((figurUhr += dt) > 1 / 14) { const c = menue.figur; if (c) meister.zeichnen(welt.renderer, c, figurUhr); figurUhr = 0; }
  } else {
    // Rechenzeit ohne das Zeichnen, gleitend gemittelt
    messung.js += (performance.now() - beginn - messung.js) * 0.1;
    welt.zeichnen(phase === 'spiel');
  }
}
requestAnimationFrame(bild);

const ruhe = () => { if (document.hidden) { sichern(); ton.schlafen(); } else { letzte = performance.now(); if (phase !== 'start') ton.wecken(); } };
document.addEventListener('visibilitychange', ruhe);
addEventListener('pagehide', sichern);

// Nur im Testmodus: Einblick für die automatischen Spieler. Gesteuert wird über echte Eingaben.
if (TEST) {
  (window as unknown as Record<string, unknown>).__schiff = {
    spiel, spieler, welt, messung, finale, eingabe,
    get phase() { return phase; }, get stufe() { return stufe; },
    setStufe: (s: Stufe) => { stufe = s; autoGrafik = false; welt.stufeSetzen(s); },
    dreiecke: () => welt.renderer.info.render.triangles, aufrufe: () => welt.renderer.info.render.calls,
  };
}
