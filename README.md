# Schiff

Ein gemütliches 3D-Incremental für den Browser. Die alte Fähre **Berta** liegt im Trockendock und ist mit genau 12.000 Seepocken zugewachsen. Du kratzt sie frei, erst mit einem Löffel, später mit Schallhammer, Laser und einer ganzen Mannschaft aus Krabben, Möwen, Robotern und Waschportalen. Ist die letzte Pocke ab, kommt die Flut.

Alles entsteht aus Code: Modelle, Texturen, Klänge und Musik. Es wird nichts nachgeladen.

## Starten

```bash
npm install
npm run dev        # Entwicklung
npm run build      # Typprüfung und Bau nach dist/
npm run preview    # gebaute Fassung ansehen
```

`vercel.json` ist auf das Framework `vite` eingestellt. Repo in Vercel importieren genügt.

## Steuerung

| | PC | Handy und Tablet (quer) |
|---|---|---|
| Laufen | WASD oder Pfeile | linker Joystick |
| Umsehen | Maus | rechts wischen, auch vom Kratz-Knopf aus |
| Kratzen | linke Maustaste halten | großen Knopf halten |
| Hoch, runter (ab Leiter) | Leertaste oder E, Umschalt oder Q | Pfeilknöpfe |
| Menü | Tab | Knopf oben rechts |
| Radio | R | Einstellungen |

In den Einstellungen gibt es **Dauerkratzen**: einmal tippen statt zwei Stunden halten.

## Prüfen

| Befehl | Was er tut |
|---|---|
| `npm test` | Unit-Tests für Zahlen, Pockenfeld, Käufe, Helfer, Spielstand und Balance |
| `npm run balance` | spielt mit der echten Spiellogik bei 40, 60 und 85 % Handeffizienz bis zum Finale (`-- --liste` zeigt jeden Kauf) |
| `npm run e2e -- --trace off` | Playwright spielt am PC und mit Handy-Emulation vom Start bis zum Finale und lädt einen Spielstand |
| `npm run screenshots` | sechs Bilder je Gerät nach `/screenshots` (vorher `npm run build` und `npm run preview`) |
| `npm run fps` | misst die Bildrate mit allen 12.000 Pocken (ebenso) |

### Testschalter in der Adresse

- `?speed=60` lässt die Spielzeit 60-mal so schnell laufen. Laufen und Umsehen bleiben normal. Der Trefferkreis wächst mit, sonst fände die Hand bei 160 Pocken pro Sekunde nicht genug Ziele.
- `?test` öffnet `window.__schiff` zum Hineinschauen. `?speed` schließt das ein.
- `&stand=0.7` startet im Testmodus mit einem vorgespielten Stand (Anteil entfernter Pocken).
- `&grafik=niedrig|mittel|hoch` und `&tag=0..1` setzen Grafikstufe und Tageszeit fest.

## Aufbau

```
src/logik/        reine Spiellogik, kein three.js, kein DOM
  balance.ts      alle Spielzahlen und Texte der Käufe
  rumpf.ts        Bertas Form als Formel (Pocken, Kollision und Modell nutzen dieselbe)
  pocken.ts       feste Lage der 12.000 Pocken, sortiert von unten nach oben
  spiel.ts        Zustand, Käufe, Hand, Helfer, Ereignisse
  simulation.ts   Käuferstrategien für npm run balance
  speicher.ts     Spielstand packen, prüfen, laden
src/darstellung/  three.js: Welt, Berta, Dock, Hände, Helfer, Maschinen, Finale
src/eingabe/      Tastatur, Maus und Multitouch
src/ton/          WebAudio: Werkzeuge, Radio, Finalmusik
src/ui/           Anzeige, Blaupause, Stil
e2e/              automatische Spieler, Bilder, FPS-Messung
```

Die Logik schreibt Ereignisse in eine Liste (`ab`, `treffer`, `fund`, `kauf`, `finale`). Die Darstellung liest sie aus und macht Muscheln, Ton und Rückstoß daraus.

## Entscheidungen

**Balance**
- *Maßstab ist ein Spieler, der immer das günstigste offene Ziel kauft.* Genau das schlägt das Spiel im HUD als Tipp vor. Geht unten der Rumpf aus, spart er zuerst auf Höhe. Mit den vorgegebenen Preisen erfüllt er alle Vorgaben.
- *Wer jeden Kauf durchrechnet, ist schneller.* Dieser Vergleichsspieler steht mit in der Ausgabe von `npm run balance`. Bei 85 % Effizienz ist er nach rund 88 Minuten fertig und bei 40 % wartet er einmal gut 10 Minuten auf einen großen Kauf. Die Vorgabe 110 bis 180 Minuten gilt also nicht für ihn.
- *„Alle Helfer schneller“ ersetzt sich*: Pfeife x1,2, dann Dienstplan x1,4, dann Leitstand x1,7. Die Faktoren werden nicht miteinander malgenommen.
- *Handeffizienz* ist der Anteil der Zeit, in dem wirklich gekratzt wird.
- *Anschreiben*: Ist unten alles blank, arbeitet kein Helfer und fehlt Geld, kostet die nächste Höhe nur, was in der Tasche ist. So kann auch ein ungeschickter Käufer nie stecken bleiben. Ein Test mit Zufallskäufern prüft das.

**Spiel**
- Erreichbarkeit geht nach Rang: 12 % sind genau die untersten 1.440 Pocken. Die Geräte fahren so hoch, dass deren oberste Reihe bequem vor den Augen liegt.
- Leiter, Gerüst, Hebebühne und Gondel stehen immer unter den Stiefeln und rollen mit. Niemand muss etwas verschieben.
- Breite Werkzeuge lösen mehrere Pocken pro Treffer, das Tempo pro Minute bleibt exakt das vorgegebene. Fortschritt geht beim Zielwechsel nicht verloren.
- Helfer haben Vorlieben (Krabben unten, Möwen oben, Roboter waagerechte Bahnen, Seilbürsten senkrechte, Portale längs übers ganze Schiff). Ist ihr Bereich leer, arbeiten sie woanders weiter.
- Funde bringen kein Geld, sonst würden sie die Balance verschieben.
- Fehlt lange ein Ziel oder sind nur noch wenige Pocken übrig, zeigt ein Pfeil zur nächsten.
- Geld wird beim Ablösen gutgeschrieben. Die fallende Muschel ist die Darstellung dazu, so geht beim Schließen nichts verloren.

**Darstellung**
- Vier Pockenarten (Stern, Tulpe, Napf, Rosette) in sechs Farbfamilien, die in Zonen über die Bordwand ziehen: unten Pflaume und Koralle, oben Aprikose und Creme, dazwischen Inseln in Minze und Rosé. Art und Farbe sind reine Optik, alle zählen gleich.
- Tang, Miesmuscheln und Seesterne gehören je zu einer Pocke, fallen mit ihr ab und zählen nicht mit.
- Unter dem Bewuchs liegt eine Bemalung, die beim Kratzen auftaucht: Wellenfries, Wal, Fischschwarm, Kompassrose, Tiefgangsmarken und das Baujahr. Sie wird beim Start auf eine Leinwand gemalt (`bemalung.ts`).
- Eine `InstancedMesh` je Rumpfabschnitt und Art (zusammen 12.000 Pocken). Abgewandte und unsichtbare Abschnitte werden nicht gezeichnet, ferne bekommen ein gröberes Modell.
- Der Lack liegt unter einer Maske, die jede entfernte Pocke an ihrer Stelle freilegt.
- Die Werkzeugspitze folgt der anvisierten Pocke, der Arm hängt an der Schulter. Jedes Werkzeug hat eine eigene Bewegung: Löffel hebelt, Spachtel stößt, Breitschaber zieht quer, Bürste kreist, Hammer holt aus und schlägt zu, die Sprühgeräte zielen aus kurzem Abstand.
- Pocken zeigen, was mit ihnen passiert: Sie werden nass, bereift oder glühen. Der Hammer lässt die Nachbarn schaukeln. Vor dem Kratzen leuchtet auf, was das Werkzeug gleich mitnimmt.
- Eine gefasste Pocke bleibt gefasst, bis etwas deutlich näher liegt. Breite Werkzeuge greifen beim Halten weiter (`griffweite`). Preise und Tempo sind davon unberührt.
- Bilder am Dock (Kachelfries, Tor, Bodenmarkierungen) werden wie Bertas Bemalung beim Start gemalt (`malerei.ts`). Pflanzen, Netze, Markt, Lichterketten, Ballon und Segler stehen in `hafenleben.ts`.
- Kleines und Fernes entsteht mit `sparsam()` aus weniger Dreiecken, auf „niedrig“ noch einmal weniger.
- Drei Grafikstufen. Die Stufe wird nach Gerät gewählt und bei anhaltend unter 34 FPS gesenkt. „Niedrig“ tauscht alle Materialien gegen schlichte, behält aber Schatten und Gegenlicht.
- Die Bilder in der Blaupause sind kleine Aufnahmen der echten 3D-Modelle.
- Beim ersten Tippen auf Android geht das Spiel ins Vollbild und sperrt das Querformat, wenn der Browser das erlaubt. iPhone Safari erlaubt beides nicht, dort kommt der Hinweis zum Drehen.

**Tests**
- Headless-Chromium meldet unter Pointer Lock absolute statt relative Mauswege. Der PC-Durchlauf testet deshalb den Weg ohne Zeigerfang, den das Spiel als Ausweichlösung mitbringt. Den Zeigerfang selbst sollte man einmal von Hand prüfen.
- Die Handy-Emulation ist Chromium mit iPhone-Maßen und echten Touch-Ereignissen, kein Safari. Auf echten Geräten wurde nicht getestet.


## Bildrate

Gemessen mit `npm run fps`, alle 12.000 Pocken am Rumpf. **Der Messrechner hatte keine Grafikkarte**, Chromium hat alles auf der CPU gezeichnet (SwiftShader). Die Zahlen sagen also nur, wie die Stufen zueinander stehen, und nicht, wie flüssig das Spiel auf einem echten Gerät läuft.

| Gerät | Stufe | Bildpunkte | FPS Start | FPS am Rumpf | Rechenzeit JS je Bild | Dreiecke | Zeichenaufrufe |
|---|---|---|---|---|---|---|---|
| PC | niedrig | 1280x720 | 2,7 | 2,7 | 1,2 ms | 548.540 | 81 |
| PC | mittel | 1280x720 | 1,2 | 0,9 | 2,0 ms | 1.275.719 | 88 |
| PC | hoch | 1280x720 | 1,2 | 1,3 | 2,2 ms | 1.362.325 | 86 |
| Handy-Emulation | niedrig | 750x342 | 6,6 | 7,9 | 0,9 ms | 525.252 | 75 |
| Handy-Emulation | mittel | 1125x513 | 2,0 | 2,5 | 1,0 ms | 1.184.386 | 80 |
| Handy-Emulation | hoch | 1500x684 | 1,4 | 1,7 | 1,3 ms | 1.276.604 | 78 |

Auf einem echten Handy bitte einmal nachmessen: `?test` öffnen und in der Konsole `__schiff.messung.fps` lesen.

## Bilder und ihre Bewertung

Die Bilder in `/screenshots` zeigen die Grafikstufe „hoch“.

1. *Erste Runde:* Knetlook und Größenwirkung stimmten. Pocken waren fünfeckig, Gerüststangen standen im Bild, man lief durch Maschinen, das Menü war auf großen Schirmen zu klein. Alles behoben.
2. *Zweite Runde:* Preise liefen auf dem Handy aus den Karten, der Kaufknopf war angeschnitten, Zielnamen waren abgekürzt, das Heck hatte eine harte Kante (falsche Normalen), der Leuchtturmstrahl endete in einer Scheibe. Alles behoben.
3. *Dritte Runde, nach Rückmeldung:* Pocken und Rumpf waren zu eintönig für zwei Stunden. Daraus wurden Pockenarten, Farbzonen, Bewuchs, Bemalung, Planken und ein belebter Aufbau. Danach Planken beruhigt, Tang ausgedünnt und den Pocken auf „niedrig“ ihre Öffnung zurückgegeben.
4. *Vierte Runde, nach Rückmeldung:* Dock und Hafen waren neben Berta zu blass, die Werkzeuge verschwanden hinter der Faust und trafen die Pocke nicht. Neu sind Hände, alle acht Werkzeuge samt Bewegung, Mauern, Boden, Tor, Bepflanzung, Markt, Häuser und Himmel. Danach den Hammer in Ruhe zur Seite genommen, Sträucher mit richtigen Blättern gebaut, das Schild am Tor hinter dem Pfosten hervorgeholt und die Dreiecke auf „niedrig“ von 1.000.000 auf 550.000 gesenkt.
