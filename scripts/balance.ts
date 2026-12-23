import { simuliere } from '../src/logik/simulation';

const VORGABE = { min: 110, max: 180, luecke: 7 };
let gut = true;
const ausfuehrlich = process.argv.includes('--liste');
console.log('Balance-Simulation: 12.000 Pocken, echte Spiellogik, gekauft wird immer das günstigste offene Ziel (HUD-Vorschlag)\n');
console.log('Hand   Finale     größte Lücke      letzter Kauf  Käufe  Helferanteil  ohne Ziel  Urteil');
for (const e of [0.4, 0.6, 0.85]) {
  const l = simuliere(e);
  const ok = l.fertig && l.minuten >= VORGABE.min && l.minuten <= VORGABE.max && l.groessteLuecke <= VORGABE.luecke && l.ohneZiel === 0;
  gut &&= ok;
  console.log(
    `${(e * 100).toFixed(0).padStart(3)} %  ${l.minuten.toFixed(1).padStart(5)} min  ${l.groessteLuecke.toFixed(2)} min (um ${l.lueckeUm.toFixed(0).padStart(3)})  ${l.letzterKauf.toFixed(1).padStart(6)} min    ${String(l.kaeufe.length).padStart(3)}  ${(l.helferAnteil * 100).toFixed(0).padStart(9)} %  ${l.ohneZiel.toFixed(1).padStart(5)} min  ${ok ? 'OK' : 'VERFEHLT'}`,
  );
  if (ausfuehrlich) for (const k of l.kaeufe) console.log(`   ${k.minute.toFixed(1).padStart(6)}  ${k.name.padEnd(16)} ${String(k.preis).padStart(5)}  bei ${k.entfernt}`);
}
console.log('\nNur zum Vergleich, ohne Vorgabe: ein Spieler, der jeden Kauf durchrechnet');
for (const e of [0.4, 0.6, 0.85]) {
  const l = simuliere(e, 'rechner');
  console.log(`${(e * 100).toFixed(0).padStart(3)} %  ${l.minuten.toFixed(1).padStart(5)} min  größte Lücke ${l.groessteLuecke.toFixed(2)} min`);
}
console.log(`\nVorgabe: Finale ${VORGABE.min}-${VORGABE.max} min, höchstens ${VORGABE.luecke} min zwischen zwei Käufen, immer ein kaufbares Ziel.`);
process.exit(gut ? 0 : 1);
