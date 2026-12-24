/** Alle Spielzahlen an einem Ort. Darstellung und Logik lesen nur von hier. */

export const POCKEN_GESAMT = 12_000;

export type Ast = 'hand' | 'hoehe' | 'wert' | 'helfer' | 'tempo';
export const AESTE: readonly Ast[] = ['tempo', 'hoehe', 'helfer', 'wert', 'hand'];

export interface Werkzeug {
  name: string;
  preis: number;
  /** Pocken pro Minute bei durchgehendem Kratzen. */
  proMinute: number;
  /** So viele Pocken lösen sich pro Treffer gemeinsam. */
  proTreffer: number;
  /** Hin- und Herbewegungen bis zu einem Treffer (nur Gefühl, kein Tempo). */
  zuege: number;
  /** Umkreis in Metern, aus dem ein Treffer seine Pocken nimmt. */
  umkreis: number;
  effekt: string;
  text: string;
}

export const WERKZEUGE: readonly Werkzeug[] = [
  { name: 'Löffel', preis: 0, proMinute: 14, proTreffer: 1, zuege: 6, umkreis: 0.45, effekt: 'Besser als nichts', text: 'Aus der Bordküche. Riecht noch nach Erbsensuppe.' },
  { name: 'Spachtel', preis: 5, proMinute: 24, proTreffer: 1, zuege: 4, umkreis: 0.5, effekt: '1,7x so schnell', text: 'Flach, stur und endlich das richtige Werkzeug.' },
  { name: 'Breitschaber', preis: 35, proMinute: 34, proTreffer: 2, zuege: 5, umkreis: 0.6, effekt: '2x so breit', text: 'Zwei Pocken auf einen Zug.' },
  { name: 'Drahtbürste', preis: 160, proMinute: 46, proTreffer: 1, zuege: 5, umkreis: 0.55, effekt: '1,4x so schnell', text: 'Schrubbt ohne Pause. Die Schulter merkt es morgen.' },
  { name: 'Hochdruck', preis: 500, proMinute: 64, proTreffer: 2, zuege: 1, umkreis: 0.7, effekt: 'Strahl löst 2 auf einmal', text: 'Hafenwasser mit sehr viel Meinung.' },
  { name: 'Trockeneis', preis: 1300, proMinute: 86, proTreffer: 3, zuege: 1, umkreis: 0.8, effekt: '3 auf einen Stoß', text: 'Minus 78 Grad. Die Pocken lassen vor Schreck los.' },
  { name: 'Schallhammer', preis: 2800, proMinute: 115, proTreffer: 8, zuege: 1, umkreis: 1.3, effekt: 'Druckwelle: 8 auf einmal', text: 'Ein Schlag, und ringsum prasselt es.' },
  { name: 'Laser', preis: 5500, proMinute: 160, proTreffer: 1, zuege: 1, umkreis: 0.8, effekt: '1,4x so schnell, ohne Pause', text: 'Summt leise und lässt nur Lack übrig.' },
];

export interface Hoehenstufe { name: string; preis: number; anteil: number; effekt: string; text: string }
export const HOEHEN: readonly Hoehenstufe[] = [
  { name: 'Boden', preis: 0, anteil: 0.12, effekt: '12 % vom Rumpf', text: 'Beide Stiefel auf dem Dockboden.' },
  { name: 'Leiter', preis: 50, anteil: 0.3, effekt: '2,5x so viel Rumpf', text: 'Wackelt ein bisschen. Hält aber.' },
  { name: 'Rollgerüst', preis: 350, anteil: 0.52, effekt: 'Halber Rumpf erreichbar', text: 'Rollt mit, wohin du auch gehst.' },
  { name: 'Hebebühne', preis: 1300, anteil: 0.76, effekt: 'Bis über den weißen Streifen', text: 'Ein Knopf für hoch, einer für runter.' },
  { name: 'Krangondel', preis: 3200, anteil: 1, effekt: 'Der ganze Rumpf', text: 'Mit Aussicht auf den Leuchtturm.' },
];

export interface Wertstufe { name: string; preis: number; wert: number; effekt: string; text: string }
export const WERTE: readonly Wertstufe[] = [
  { name: 'Hosentasche', preis: 0, wert: 1, effekt: '1 pro Pocke', text: 'Was reinpasst, passt rein.' },
  { name: 'Eimer', preis: 20, wert: 1.5, effekt: '1,5x so viel Geld', text: 'Es fällt weniger daneben.' },
  { name: 'Förderband', preis: 120, wert: 2.2, effekt: 'Fast 1,5x so viel Geld', text: 'Bringt die Muscheln trocken nach oben.' },
  { name: 'Muschelmühle', preis: 450, wert: 3.2, effekt: 'Fast 1,5x so viel Geld', text: 'Muschelmehl. Hühner lieben es.' },
  { name: 'Souvenirstand', preis: 1100, wert: 4.5, effekt: '1,4x so viel Geld', text: 'Echte Berta-Pocken, handgekratzt.' },
  { name: 'Kalkfabrik', preis: 2500, wert: 6.5, effekt: '1,4x so viel Geld', text: 'Aus Pocken werden weiße Häuser.' },
];

export type HelferArt = 'krabbe' | 'moewe' | 'roboter' | 'seilbuerste' | 'drohne' | 'portal';
export interface HelferDaten {
  art: HelferArt; name: string; einzahl: string; startpreis: number; faktor: number; maximal: number;
  proMinute: number; effekt: string; text: string;
}
export const HELFER: readonly HelferDaten[] = [
  { art: 'krabbe', name: 'Krabben', einzahl: 'Krabbe', startpreis: 70, faktor: 1.35, maximal: 5, proMinute: 1.5, effekt: 'knabbert unten mit', text: 'Arbeitet seitwärts, am liebsten unten am Kiel.' },
  { art: 'moewe', name: 'Möwen', einzahl: 'Möwe', startpreis: 220, faktor: 1.35, maximal: 5, proMinute: 2, effekt: 'pickt oben an der Reling', text: 'Pickt, wo du noch nicht hinkommst.' },
  { art: 'roboter', name: 'Magnetroboter', einzahl: 'Magnetroboter', startpreis: 550, faktor: 1.25, maximal: 5, proMinute: 3, effekt: 'fährt Bahn um Bahn', text: 'Klebt am Rumpf und zieht saubere Bahnen.' },
  { art: 'seilbuerste', name: 'Seilbürsten', einzahl: 'Seilbürste', startpreis: 1100, faktor: 1.25, maximal: 4, proMinute: 5, effekt: 'rollt am Seil auf und ab', text: 'Hängt an der Reling und schrubbt senkrecht.' },
  { art: 'drohne', name: 'Drohnen', einzahl: 'Drohne', startpreis: 1900, faktor: 1.25, maximal: 4, proMinute: 7, effekt: 'sprüht aus der Luft', text: 'Surrt von Nest zu Nest.' },
  { art: 'portal', name: 'Waschportale', einzahl: 'Waschportal', startpreis: 3600, faktor: 1.3, maximal: 3, proMinute: 14, effekt: 'wäscht das ganze Schiff', text: 'Eine Waschstraße, nur für Berta.' },
];
/** So viele Stück der vorigen Art braucht es für die nächste. */
export const HELFER_FREISCHALTUNG = 2;

export interface Tempostufe { name: string; preis: number; faktor: number; effekt: string; text: string }
export const TEMPI: readonly Tempostufe[] = [
  { name: 'Zuruf', preis: 0, faktor: 1, effekt: 'Normales Tempo', text: '' },
  { name: 'Pfeife', preis: 400, faktor: 1.2, effekt: 'Helfer 1,2x so schnell, Bereiche wählbar', text: 'Ein Pfiff, und jeder weiß, wohin.' },
  { name: 'Dienstplan', preis: 1600, faktor: 1.4, effekt: 'Helfer 1,4x so schnell', text: 'Mit Kaffeepause. Darum klappt er.' },
  { name: 'Leitstand', preis: 4200, faktor: 1.7, effekt: 'Helfer 1,7x so schnell', text: 'Viele Knöpfe. Einer ist für das Radio.' },
];

export type Bereich = 'auto' | 'bug' | 'mitte' | 'heck' | 'unten' | 'oben';
export const BEREICHE: readonly { id: Bereich; name: string }[] = [
  { id: 'auto', name: 'Frei' }, { id: 'bug', name: 'Bug' }, { id: 'mitte', name: 'Mitte' },
  { id: 'heck', name: 'Heck' }, { id: 'unten', name: 'Unten' }, { id: 'oben', name: 'Oben' },
];
/** Rumpflängen-Grenzen für Heck | Mitte | Bug, sowie Höhengrenze unten | oben als Anteil. */
export const BEREICH_GRENZEN = { heck: 1 / 3, bug: 2 / 3, oben: 0.5 };

export const SPIEL = {
  reichweite: 3.6,
  zielkegelMaus: 0.32,
  zielkegelTouch: 0.65,
  /** Beim Halten greift das Werkzeug so weit um die Bildmitte, gemessen an seinem Umkreis. */
  griffweite: 0.85,
  augenhoehe: 1.65,
  laufTempo: 4.2,
  hoehenTempo: 2.6,
  autosaveSekunden: 5,
  tagSekunden: 900,
  /** Ab so wenigen Restpocken leuchten die letzten auf. */
  restHinweis: 240,
};

export interface Fund { name: string; hoehe: number; laenge: number; seite: 1 | -1; text: string }
/** hoehe = Rang von unten (0..1), laenge = Heck (0) bis Bug (1). */
export const FUNDE: readonly Fund[] = [
  { name: 'Flaschenpost', hoehe: 0.03, laenge: 0.3, seite: 1, text: '„Wer das findet: Berta fährt heute zum ersten Mal. Ich bin sieben und darf die Leine halten. Jonte, 1957.“' },
  { name: 'Alte Münze', hoehe: 0.09, laenge: 0.72, seite: 1, text: 'Fünfzig Pfennig, flach gefahren. Damals der Preis für eine Überfahrt, Fahrrad inklusive.' },
  { name: 'Rostiger Schlüssel', hoehe: 0.2, laenge: 0.15, seite: -1, text: 'Am Anhänger steht „Kombüse“. Seit 1961 wurde dort mit dem Schraubenzieher aufgeschlossen.' },
  { name: 'Verlobungsring', hoehe: 0.28, laenge: 0.6, seite: -1, text: 'Innen graviert: „Ja. — Wiebke“. Er fiel beim Antrag über Bord. Geheiratet haben sie trotzdem, an Deck.' },
  { name: 'Zinnmatrose', hoehe: 0.38, laenge: 0.88, seite: 1, text: 'Ein Kind hat ihn am Bug festgeklemmt, damit immer jemand Ausschau hält. Er hat nie geschlafen.' },
  { name: 'Taschenuhr', hoehe: 0.47, laenge: 0.42, seite: 1, text: 'Stehen geblieben um 4:12 Uhr. In der Sturmnacht 1962 holte Berta 31 Leute von der Hallig.' },
  { name: 'Emaille-Schild', hoehe: 0.6, laenge: 0.24, seite: 1, text: '„Bitte nicht mit dem Kapitän schnacken.“ Darunter eingeritzt: „Doch, bitte.“' },
  { name: 'Mundharmonika', hoehe: 0.69, laenge: 0.78, seite: -1, text: 'Sie gehörte Jonte. Inzwischen war er der Kapitän und spielte bei jeder Abendfahrt dasselbe Lied.' },
  { name: 'Fahrkarte Nr. 1.000.000', hoehe: 0.83, laenge: 0.5, seite: -1, text: 'Der millionste Fahrgast war ein Hund namens Pelle. Er bekam eine Wurst und einen Fensterplatz.' },
  { name: 'Brief im Wachstuch', hoehe: 0.95, laenge: 0.93, seite: 1, text: '„Liebe Berta, sie sagen, du bist zu alt. Ich sage: Du bist nur zugewachsen. Irgendwer kratzt dich frei. Dein Jonte.“' },
];
