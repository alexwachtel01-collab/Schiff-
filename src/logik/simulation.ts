import { HELFER, HOEHEN, POCKEN_GESAMT, TEMPI, WERKZEUGE, WERTE } from './balance';
import { Spiel, type Angebot } from './spiel';

export interface Lauf {
  effizienz: number; minuten: number; fertig: boolean;
  groessteLuecke: number; lueckeUm: number; letzterKauf: number;
  kaeufe: { minute: number; id: string; name: string; preis: number; entfernt: number }[];
  /** Minuten, in denen es kein kaufbares Ziel gab, obwohl noch welche offen sein müssten. */
  ohneZiel: number;
  helferAnteil: number;
}

export type Strategie = 'guenstig' | 'rechner';

/**
 * 'guenstig': kauft immer das günstigste offene Ziel, so wie es das Spiel im HUD vorschlägt.
 * Nur wenn unten der Rumpf ausgeht, wird zuerst auf Höhe gespart. Das ist der Maßstab für die Balance.
 */
export function guenstigsterKauf(s: Spiel, effizienz: number): Angebot | null {
  const offen = s.alleKaufbaren().sort((a, b) => a.preis - b.preis);
  const hoehe = offen.find((a) => a.ast === 'hoehe');
  if (hoehe && s.erreichbarUebrig() < s.handProMinute * effizienz * 4) return hoehe;
  return offen[0] ?? null;
}

/** 'rechner': rechnet bei jedem Kauf aus, was sich am schnellsten bezahlt macht. Nur zum Vergleich. */
export function besterKauf(s: Spiel, effizienz: number): Angebot | null {
  const z = s.z;
  const hand = s.handProMinute * effizienz, helfer = s.helferProMinute;
  const tempo = hand + helfer, einkommen = tempo * s.wertProPocke;
  const restMinuten = s.rest / Math.max(1, tempo);
  let best: Angebot | null = null, bw = Infinity;
  for (const a of s.alleKaufbaren()) {
    let mehr = 0;
    if (a.ast === 'hand') mehr = (WERKZEUGE[a.stufe].proMinute * effizienz - hand) * s.wertProPocke * 1.15;
    if (a.ast === 'wert') mehr = tempo * (WERTE[a.stufe].wert - s.wertProPocke);
    if (a.ast === 'tempo') mehr = (helfer / s.helferFaktor) * (TEMPI[a.stufe].faktor - s.helferFaktor) * s.wertProPocke;
    if (a.art) mehr = HELFER[a.stufe].proMinute * s.helferFaktor * s.wertProPocke * 1.4;
    const warten = Math.max(0, a.preis - z.geld) / einkommen;
    let wert: number;
    if (a.ast === 'hoehe') {
      const uebrig = s.erreichbarUebrig() / Math.max(1, hand + helfer * 0.5);
      const zeitZumSparen = a.preis / einkommen;
      // Höhe wird dringend, sobald der erreichbare Rumpf bald leer ist.
      wert = uebrig < zeitZumSparen * 1.6 + 3 ? -1 : warten + a.preis / einkommen + uebrig * 1.5;
    } else {
      if (mehr <= 0) continue;
      wert = warten + a.preis / mehr;
      if (warten > restMinuten) continue;
    }
    if (wert < bw) { bw = wert; best = a; }
  }
  return best;
}

export function simuliere(effizienz: number, strategie: Strategie = 'guenstig', dt = 0.5): Lauf {
  const s = new Spiel();
  const waehle = strategie === 'guenstig' ? guenstigsterKauf : besterKauf;
  const lauf: Lauf = {
    effizienz, minuten: 0, fertig: false, groessteLuecke: 0, lueckeUm: 0, letzterKauf: 0, kaeufe: [], ohneZiel: 0, helferAnteil: 0,
  };
  let zeiger = 0, letzter = 0, plan: Angebot | null = null, naechstePruefung = 0;
  const grenze = 400 * 60;
  for (let t = 0; t < grenze && !s.fertig; t += dt) {
    while (zeiger < s.erreichbarBis && s.z.entfernt[zeiger]) zeiger++;
    if (zeiger >= s.erreichbarBis) zeiger = s.z.entfernt.indexOf(0);
    // Handeffizienz: Anteil der Zeit, in der wirklich auf Pocken gekratzt wird.
    const kratzt = t % 10 < effizienz * 10;
    s.schritt(dt, { aktiv: kratzt, ziel: s.kannGreifen(zeiger) ? zeiger : -1 });
    s.ereignisse.length = 0;
    if (t >= naechstePruefung) {
      naechstePruefung = t + 2;
      if (!s.alleKaufbaren().length && !alles(s)) lauf.ohneZiel += 2 / 60;
      plan = waehle(s, effizienz);
      while (plan && s.z.geld >= plan.preis) {
        const { id, name, preis } = plan;
        if (!s.kaufen(id)) break;
        const m = t / 60;
        lauf.kaeufe.push({ minute: m, id, name, preis, entfernt: s.z.anzahlEntfernt });
        if (m - letzter > lauf.groessteLuecke) { lauf.groessteLuecke = m - letzter; lauf.lueckeUm = m; }
        letzter = m;
        plan = waehle(s, effizienz);
      }
    }
  }
  lauf.minuten = s.z.statistik.spielzeit / 60;
  lauf.fertig = s.fertig;
  lauf.letzterKauf = letzter;
  lauf.helferAnteil = 1 - s.z.statistik.proQuelle.hand / POCKEN_GESAMT;
  return lauf;
}

function alles(s: Spiel) {
  return s.z.hand === WERKZEUGE.length - 1 && s.z.hoehe === HOEHEN.length - 1 && s.z.wert === WERTE.length - 1
    && s.z.tempo === TEMPI.length - 1 && HELFER.every((h) => s.z.helfer[h.art] === h.maximal);
}

/** Realistischer Zwischenstand für Tests und Bilder: spielt sich selbst bis zum gewünschten Anteil vor. */
export function probestand(anteil: number): Spiel {
  const s = new Spiel();
  let zeiger = 0;
  for (let t = 0; s.z.anzahlEntfernt < anteil * POCKEN_GESAMT && !s.fertig; t += 1) {
    while (zeiger < s.erreichbarBis && s.z.entfernt[zeiger]) zeiger++;
    if (zeiger >= s.erreichbarBis) zeiger = s.z.entfernt.indexOf(0);
    s.schritt(1, { aktiv: t % 10 < 6, ziel: s.kannGreifen(zeiger) ? zeiger : -1 });
    if (t % 4 === 0) for (let a = guenstigsterKauf(s, 0.6); a && s.kaufen(a.id); a = guenstigsterKauf(s, 0.6));
  }
  s.ereignisse.length = 0;
  return s;
}
