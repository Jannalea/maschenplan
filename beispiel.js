// Maschenplan – selbst ausgedachtes Beispielprojekt: Mütze „Nordwind“ in 2 Größen.
import { pruefeDaten } from './format.js';
import { neuesProjekt, neueId, speichereDatei, speichereProjekt } from './daten.js';

const ORIGINAL = `MÜTZE „NORDWIND“
(selbst ausgedachte Beispielanleitung der App Maschenplan)

Größen: S/M (Kopfumfang 50–53 cm) und L (54–58 cm)
Höhe der fertigen Mütze, geblockt: ca. 22 (25) cm
Die Angaben für Größe L stehen in Klammern. Steht nur eine Zahl da, gilt sie für beide Größen.

MATERIAL
100 (150) g Schurwolle, LL ca. 200 m/100 g. 1 Rundnadel 4 mm, 40 cm lang. 1 NS 4 mm. 1 MM. Wollnadel.
Bommel nach Belieben.

MASCHENPROBE
22 M und 30 Rd glatt re = 10 x 10 cm.

ABKÜRZUNGEN
M = Masche, Rd = Runde, re = rechts, li = links, MM = Maschenmarkierer, NS = Nadelspiel
2 M re zus = 2 M rechts zusammenstricken

BÜNDCHEN
96 (112) M anschlagen, zur Rd schließen und den Rd-Beginn mit 1 MM kennzeichnen.
12 Rd im Rippenmuster str: *2 re, 2 li* stets wdh.

STRUKTURMUSTER
Nach Strickschrift str. Die 6 Rd insgesamt 4 (5) x arbeiten.
Rd 1–5: alle M re. Rd 6: *1 li, 3 re* stets wdh.
Dann 4 Rd glatt re str.

KRONE
12 Rd glatt re str, gleichzeitig in jeder 4. Rd 8 M gleichmäßig verteilt abnehmen = 72 (88) M.
Dann 10 (12) Rd str, dabei weiterhin 8 M abnehmen, jetzt in jeder 2. Rd = 32 (40) M. Sobald die Rundnadel zu lang wird, zum NS wechseln.
Danach in jeder Rd 8 M abnehmen, bis noch 8 M übrig sind.

FERTIGSTELLEN
Faden abschneiden, durch die restl. 8 M ziehen und festziehen. Fäden vernähen. Mütze anfeuchten, in Form legen und trocknen lassen. Nach Belieben einen Bommel annähen.`;

const abnahme = (vorher, danach) => `Abnehmen: ${vorher} Maschen rechts, dann 2 Maschen rechts zusammenstricken. Das 8-mal, bis zum Ende der Runde. Danach sind es ${danach} Maschen.`;

export const BEISPIEL = {
  format: 'maschenplan', version: 1, name: 'Mütze „Nordwind“ (Beispiel)',
  groessen: ['S/M', 'L'],
  groessenMasse: ['Kopfumfang 50–53 cm, Höhe ca. 22 cm (geblockt)', 'Kopfumfang 54–58 cm, Höhe ca. 25 cm (geblockt)'],
  material: [
    { text: '{100|150} g Schurwolle, LL ca. 200 m auf 100 g' },
    { text: '1 MM (Maschenmarkierer)' },
    { text: 'Wollnadel zum Vernähen' },
    { text: 'Bommel nach Belieben', pruefen: true, pruefenGrund: 'Die Anleitung nennt keine Größe für den Bommel.' },
  ],
  nadeln: ['Rundnadel 4 mm, 40 cm lang', 'NS (Nadelspiel) 4 mm'],
  maschenprobe: ['22 Maschen und 30 Runden glatt rechts = 10 x 10 cm'],
  hinweise: ['Kopfumfang: {50–53|54–58} cm. Die Mütze wird von unten nach oben in Runden gestrickt.'],
  abkuerzungen: [
    { kuerzel: 'M', bedeutung: 'Masche', ausfuehrung: '', quelle: 'anleitung' },
    { kuerzel: 'Rd', bedeutung: 'Runde', ausfuehrung: '', quelle: 'anleitung' },
    { kuerzel: 're', bedeutung: 'rechts', ausfuehrung: '', quelle: 'anleitung' },
    { kuerzel: 'li', bedeutung: 'links', ausfuehrung: '', quelle: 'anleitung' },
    { kuerzel: 'MM', bedeutung: 'Maschenmarkierer', ausfuehrung: '', quelle: 'anleitung' },
    { kuerzel: 'NS', bedeutung: 'Nadelspiel', ausfuehrung: '', quelle: 'anleitung' },
    { kuerzel: '2 M re zus', bedeutung: '2 Maschen rechts zusammenstricken', ausfuehrung: '', quelle: 'anleitung' },
  ],
  abschnitte: [
    { name: 'Bündchen', schritte: [
      {
        titel: '{96|112} Maschen anschlagen',
        was: 'Schlage {96|112} Maschen an, schließe sie zur Runde und hänge am Anfang der Runde einen MM ein.',
        wie: 'Lege die Rundnadel flach hin und achte darauf, dass sich die Maschen nicht um das Seil drehen. Hänge den MM auf die rechte Nadel und stricke dann die erste angeschlagene Masche. Damit ist die Runde geschlossen.',
        original: '96 (112) M anschlagen, zur Rd schließen und den Rd-Beginn mit 1 MM kennzeichnen.',
        maschenDanach: [96, 112],
      },
      {
        titel: 'Rippenmuster stricken',
        was: 'Stricke 12 Runden im Rippenmuster: immer abwechselnd 2 re und 2 li.',
        wie: 'Beim Wechsel zu linken Maschen holst du den Faden zwischen den Nadeln nach vorne, beim Wechsel zu rechten nach hinten. Ab der zweiten Runde siehst du das Muster: über rechten Maschen rechts, über linken links stricken.',
        original: '12 Rd im Rippenmuster str: *2 re, 2 li* stets wdh.',
        einheit: 'Runde', reihen: 12, maschenDanach: [96, 112], maschenBerechnet: true,
      },
    ] },
    { name: 'Strukturmuster', schritte: [
      {
        titel: 'Strukturmuster stricken',
        was: 'Stricke die 6 Runden des Musters nach der Strickschrift, insgesamt {4|5}-mal.',
        wie: 'Fünf Runden sind einfach, in der sechsten kommen die linken Maschen dazu. Der Zähler sagt dir, in welcher Runde du bist.',
        original: 'Nach Strickschrift str. Die 6 Rd insgesamt 4 (5) x arbeiten.\nRd 1–5: alle M re. Rd 6: *1 li, 3 re* stets wdh.',
        einheit: 'Runde', reihen: 6, wiederholungen: [4, 5], maschenDanach: [96, 112], maschenBerechnet: true, seite: 1, strickschrift: true,
        reihenDetails: [
          ...[1, 2, 3, 4, 5].map(reihe => ({ reihe, text: 'Alle Maschen rechts stricken.' })),
          { reihe: 6, text: '1 Masche links, 3 Maschen rechts. Das bis zum Ende der Runde wiederholen.' },
        ],
      },
      {
        titel: 'Glatt rechts weiterstricken',
        was: 'Stricke 4 Runden glatt rechts.',
        wie: 'In Runden heißt das: alle Maschen rechts stricken.',
        original: 'Dann 4 Rd glatt re str.',
        einheit: 'Runde', reihen: 4, maschenDanach: [96, 112], maschenBerechnet: true,
      },
    ] },
    { name: 'Krone', schritte: [
      {
        titel: 'Erste Abnahmen: jede 4. Runde',
        was: 'Stricke 12 Runden glatt rechts. Gleichzeitig nimmst du in jeder 4. Runde 8 Maschen ab.',
        wie: 'Drei Runden strickst du normal, in der vierten nimmst du ab. In welcher Runde du abnimmst, zeigt dir die App an.',
        original: '12 Rd glatt re str, gleichzeitig in jeder 4. Rd 8 M gleichmäßig verteilt abnehmen = 72 (88) M.',
        einheit: 'Runde', reihen: 4, wiederholungen: 3, maschenDanach: [72, 88],
        reihenDetails: [
          { reihe: 4, wiederholung: 1, gleichzeitig: true, text: abnahme('{10|12}', '{88|104}'), maschenDanach: [88, 104] },
          { reihe: 4, wiederholung: 2, gleichzeitig: true, text: abnahme('{9|11}', '{80|96}'), maschenDanach: [80, 96] },
          { reihe: 4, wiederholung: 3, gleichzeitig: true, text: abnahme('{8|10}', '{72|88}'), maschenDanach: [72, 88] },
        ],
      },
      {
        titel: 'Weitere Abnahmen: jede 2. Runde',
        was: 'Stricke {10|12} Runden. Nimm dabei in jeder 2. Runde 8 Maschen ab.',
        wie: 'Eine Runde normal rechts, eine Runde mit Abnahmen. Wenn die Maschen nicht mehr bequem um die Rundnadel reichen, verteilst du sie auf das NS.',
        original: 'Dann 10 (12) Rd str, dabei weiterhin 8 M abnehmen, jetzt in jeder 2. Rd = 32 (40) M. Sobald die Rundnadel zu lang wird, zum NS wechseln.',
        einheit: 'Runde', reihen: 2, wiederholungen: [5, 6], maschenDanach: [32, 40],
        reihenDetails: [0, 1, 2, 3, 4, 5].map(i => ({
          reihe: 2, wiederholung: i < 5 ? i + 1 : [0, 6], gleichzeitig: true,
          text: abnahme(`{${Math.max(0, 7 - i)}|${9 - i}}`, `{${64 - 8 * i}|${80 - 8 * i}}`),
          maschenDanach: [64 - 8 * i, 80 - 8 * i],
        })),
      },
      {
        titel: 'Letzte Abnahmen: jede Runde',
        was: 'Nimm jetzt in jeder Runde 8 Maschen ab, bis noch 8 Maschen übrig sind.',
        wie: 'Das sind {3|4} Runden. Der Abstand zwischen den Abnahmen wird in jeder Runde um eine Masche kleiner.',
        original: 'Danach in jeder Rd 8 M abnehmen, bis noch 8 M übrig sind.',
        einheit: 'Runde', reihen: [3, 4], maschenDanach: 8,
        reihenDetails: [
          { reihe: [0, 1], text: abnahme('3', '32'), maschenDanach: 32 },
          { reihe: [1, 2], text: abnahme('2', '24'), maschenDanach: 24 },
          { reihe: [2, 3], text: 'Abnehmen: 1 Masche rechts, dann 2 Maschen rechts zusammenstricken. Das 8-mal, bis zum Ende der Runde. Danach sind es 16 Maschen.', maschenDanach: 16 },
          { reihe: [3, 4], text: 'Immer 2 Maschen rechts zusammenstricken, 8-mal. Danach sind es 8 Maschen.', maschenDanach: 8 },
        ],
      },
    ] },
    { name: 'Fertigstellen', schritte: [
      {
        titel: 'Krone schließen',
        was: 'Schneide den Faden ab und ziehe ihn durch die letzten 8 Maschen.',
        wie: 'Lass etwa eine Handlänge Faden stehen. Fädle ihn in die Wollnadel, hole damit alle 8 Maschen von den Nadeln und ziehe das Loch fest zu.',
        original: 'Faden abschneiden, durch die restl. 8 M ziehen und festziehen.', maschenDanach: 0, maschenBerechnet: true,
      },
      { titel: 'Fäden vernähen', was: 'Vernähe alle losen Fäden auf der Innenseite.', wie: 'Ziehe jeden Faden mit der Wollnadel einige Zentimeter durch die Maschen und schneide den Rest ab.', original: 'Fäden vernähen.' },
      { titel: 'In Form bringen', was: 'Feuchte die Mütze an, lege sie in Form und lass sie trocknen.', wie: 'Am besten flach auf einem Handtuch, nicht auf der Heizung.', original: 'Mütze anfeuchten, in Form legen und trocknen lassen.' },
      { titel: 'Bommel annähen (wenn du magst)', was: 'Nähe einen Bommel an die Spitze.', wie: 'Ziehe die Fäden des Bommels nach innen und verknote sie gut.', original: 'Nach Belieben einen Bommel annähen.', pruefen: true, pruefenGrund: 'Die Anleitung nennt keine Größe für den Bommel.' },
    ] },
  ],
};

function strickschriftSvg() {
  const g = 90, x0 = 70, y0 = 90;
  let s = '';
  for (let rd = 1; rd <= 6; rd++) for (let m = 1; m <= 4; m++) {
    const x = x0 + (4 - m) * g, y = y0 + (6 - rd) * g; // gelesen von rechts nach links, unten nach oben
    s += `<rect x="${x}" y="${y}" width="${g}" height="${g}" fill="#fff" stroke="#333" stroke-width="2"/>`;
    if (rd === 6 && m === 1) s += `<circle cx="${x + g / 2}" cy="${y + g / 2}" r="12" fill="#333"/>`;
  }
  for (let rd = 1; rd <= 6; rd++) s += `<text x="${x0 + 4 * g + 22}" y="${y0 + (6 - rd) * g + 56}">${rd}</text>`;
  for (let m = 1; m <= 4; m++) s += `<text x="${x0 + (4 - m) * g + 36}" y="${y0 + 6 * g + 40}">${m}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="830" viewBox="0 0 560 830" font-family="sans-serif" font-size="28" fill="#333"><rect width="560" height="830" fill="#fff"/><text x="70" y="50" font-weight="bold">Strickschrift „Nordwind“</text>${s}<text x="70" y="730">Leeres Feld = 1 M re, Punkt = 1 M li</text><text x="70" y="775" font-size="22">Von rechts nach links und von unten</text><text x="70" y="803" font-size="22">nach oben lesen. 4 M stets wdh.</text></svg>`;
}

const FOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><defs><pattern id="m" width="30" height="26" patternUnits="userSpaceOnUse"><path d="M3 3 L15 17 L27 3" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></pattern><pattern id="r" width="34" height="10" patternUnits="userSpaceOnUse"><rect x="0" width="17" height="10" fill="#000" fill-opacity=".14"/></pattern></defs><rect width="600" height="600" fill="#d9dccb"/><circle cx="300" cy="125" r="58" fill="#f4eee2"/><path d="M120 420 C105 220 210 155 300 155 S495 220 480 420 Z" fill="#8a3b4f"/><path d="M120 420 C105 220 210 155 300 155 S495 220 480 420 Z" fill="url(#m)"/><rect x="104" y="400" width="392" height="92" rx="24" fill="#8a3b4f"/><rect x="104" y="400" width="392" height="92" rx="24" fill="url(#r)"/></svg>`;

export async function beispielAnlegen() {
  const { fehler, vorlage } = pruefeDaten(BEISPIEL);
  if (fehler.length) throw new Error(fehler.join('\n'));
  const p = neuesProjekt({ name: BEISPIEL.name, vorlage, quelltext: ORIGINAL });
  const datei = async (name, typ, inhalt) => {
    const d = { id: neueId(), projektId: p.id, name, typ, daten: new TextEncoder().encode(inhalt).buffer };
    await speichereDatei(d);
    return d.id;
  };
  p.fotoId = await datei('muetze.svg', 'image/svg+xml', FOTO);
  p.dateien = [{ id: await datei('strickschrift.svg', 'image/svg+xml', strickschriftSvg()), name: 'Strickschrift', typ: 'image/svg+xml' }];
  await speichereProjekt(p);
  return p;
}
