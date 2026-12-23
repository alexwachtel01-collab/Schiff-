import { BEREICHE, FUNDE, HELFER, HOEHEN, POCKEN_GESAMT, TEMPI, WERKZEUGE, WERTE, type Bereich } from './balance';
import { neuerZustand, type Zustand } from './spiel';

export const SCHLUESSEL = 'schiff.spielstand.v1';

export function packen(z: Zustand): string {
  const bytes = new Uint8Array(Math.ceil(POCKEN_GESAMT / 8));
  for (let i = 0; i < POCKEN_GESAMT; i++) if (z.entfernt[i]) bytes[i >> 3] |= 1 << (i & 7);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return JSON.stringify({ ...z, entfernt: btoa(s) });
}

const zahl = (x: unknown, max = Infinity) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(0, x)) : 0);
const stufe = (x: unknown, laenge: number) => Math.floor(zahl(x, laenge - 1));

/** Liest einen Spielstand. Kaputte oder fremde Daten ergeben null statt eines Absturzes. */
export function entpacken(text: string | null): Zustand | null {
  if (!text) return null;
  try {
    const roh = JSON.parse(text);
    if (roh?.version !== 1 || typeof roh.entfernt !== 'string') return null;
    const s = atob(roh.entfernt);
    if (s.length !== Math.ceil(POCKEN_GESAMT / 8)) return null;
    const z = neuerZustand();
    for (let i = 0; i < POCKEN_GESAMT; i++) {
      if ((s.charCodeAt(i >> 3) >> (i & 7)) & 1) { z.entfernt[i] = 1; z.anzahlEntfernt++; }
    }
    z.geld = zahl(roh.geld); z.verdient = zahl(roh.verdient);
    z.hand = stufe(roh.hand, WERKZEUGE.length); z.hoehe = stufe(roh.hoehe, HOEHEN.length);
    z.wert = stufe(roh.wert, WERTE.length); z.tempo = stufe(roh.tempo, TEMPI.length);
    for (const h of HELFER) {
      z.helfer[h.art] = stufe(roh.helfer?.[h.art], h.maximal + 1);
      const b = roh.bereich?.[h.art] as Bereich;
      if (BEREICHE.some((x) => x.id === b)) z.bereich[h.art] = b;
      z.statistik.proQuelle[h.art] = zahl(roh.statistik?.proQuelle?.[h.art]);
    }
    z.statistik.proQuelle.hand = zahl(roh.statistik?.proQuelle?.hand);
    z.statistik.spielzeit = zahl(roh.statistik?.spielzeit);
    z.statistik.kaeufe = zahl(roh.statistik?.kaeufe);
    z.statistik.laengsteSerie = zahl(roh.statistik?.laengsteSerie);
    z.gefunden = FUNDE.map((_, i) => roh.gefunden?.[i] === true);
    z.ziel = typeof roh.ziel === 'string' ? roh.ziel : null;
    z.finaleGesehen = roh.finaleGesehen === true;
    return z;
  } catch {
    return null;
  }
}

export function speichern(z: Zustand) {
  try { localStorage.setItem(SCHLUESSEL, packen(z)); return true; } catch { return false; }
}
export function laden(): Zustand | null {
  try { return entpacken(localStorage.getItem(SCHLUESSEL)); } catch { return null; }
}
export function loeschen() {
  try { localStorage.removeItem(SCHLUESSEL); } catch { /* privater Modus */ }
}
