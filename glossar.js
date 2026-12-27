// Maschenplan – allgemeines Glossar und das Erkennen von Abkürzungen im Text.

// [Kürzel, Bedeutung, Ausführung, weitere Schreibweisen]
const ROH = [
  ['M', 'Masche', 'Eine einzelne Schlinge auf der Nadel.', ['Mn']],
  ['R', 'Reihe', 'Einmal alle Maschen von der linken auf die rechte Nadel stricken. Danach wird die Arbeit gewendet.'],
  ['Rd', 'Runde', 'Beim Stricken in Runden: einmal rundherum bis zum Rundenanfang. Es wird nicht gewendet.', ['Rdn']],
  ['re', 'rechts, rechte Masche', 'Faden liegt hinter der Arbeit. Von vorne links in die Masche einstechen, den Faden holen und durchziehen, die alte Masche von der linken Nadel gleiten lassen.'],
  ['li', 'links, linke Masche', 'Faden liegt vor der Arbeit. Von rechts hinten nach vorne in die Masche einstechen, den Faden um die Nadel legen und nach hinten durchziehen, die alte Masche von der linken Nadel gleiten lassen.'],
  ['str', 'stricken', 'Die Maschen so arbeiten, wie es danach beschrieben ist.'],
  ['verschr', 'verschränkt', 'In das hintere Maschenglied einstechen statt in das vordere. Die Masche wird dadurch verdreht.'],
  ['zus', 'zusammen', 'Mehrere Maschen auf einmal abstricken, sodass daraus eine wird.', ['zusstr']],
  ['2 M re zus', '2 Maschen rechts zusammenstricken', 'Von links nach rechts in die nächsten zwei Maschen gleichzeitig einstechen und sie wie eine rechte Masche abstricken. Es ist danach 1 Masche weniger, die Abnahme neigt sich nach rechts.', ['2 re zus', '2 M re zusstr', '2 M rechts zus', '2 Maschen rechts zusammenstricken', '2 M rechts zusammenstricken']],
  ['2 M li zus', '2 Maschen links zusammenstricken', 'In die nächsten zwei Maschen gleichzeitig wie zum Linksstricken einstechen und sie zusammen links abstricken. Es ist danach 1 Masche weniger.', ['2 li zus', '2 M li zusstr', '2 M links zus']],
  ['3 M re zus', '3 Maschen rechts zusammenstricken', 'In die nächsten drei Maschen gleichzeitig einstechen und sie wie eine rechte Masche abstricken. Es sind danach 2 Maschen weniger.', ['3 re zus']],
  ['überz zus', 'überzogen zusammenstricken', '1 Masche wie zum Rechtsstricken abheben, die nächste Masche rechts stricken, dann die abgehobene Masche darüberziehen. Es ist danach 1 Masche weniger, die Abnahme neigt sich nach links.', ['überz zusstr', 'überzogen zusammenstricken']],
  ['abh', 'abheben', 'Die Masche ungestrickt von der linken auf die rechte Nadel nehmen.'],
  ['abk', 'abketten', '2 Maschen stricken, die erste über die zweite ziehen. Die nächste Masche stricken und wieder die vorige darüberziehen. Am Ende den Faden durch die letzte Masche ziehen.'],
  ['abn', 'abnehmen', 'Die Maschenzahl verringern, zum Beispiel durch Zusammenstricken. Welche Art gemeint ist, steht in der Anleitung.', ['Abnahme', 'Abnahmen']],
  ['zun', 'zunehmen', 'Die Maschenzahl erhöhen. Welche Art gemeint ist, steht in der Anleitung.', ['Zunahme', 'Zunahmen']],
  ['anschl', 'anschlagen', 'Die ersten Maschen auf die Nadel bringen, zum Beispiel mit dem Kreuzanschlag.'],
  ['U', 'Umschlag', 'Den Faden von vorne nach hinten über die rechte Nadel legen. Das ergibt eine zusätzliche Masche und ein Loch.', ['Umschlag']],
  ['wdh', 'wiederholen', 'Die beschriebenen Maschen oder Reihen noch einmal arbeiten.'],
  ['Hinr', 'Hinreihe', 'Reihe, bei der die Vorderseite der Arbeit zu dir zeigt.', ['Hin-R']],
  ['Rückr', 'Rückreihe', 'Reihe, bei der die Rückseite der Arbeit zu dir zeigt.', ['Rück-R']],
  ['RM', 'Randmasche', 'Die erste und die letzte Masche einer Reihe. Wie sie gestrickt wird, steht meist in der Anleitung.', ['Rdm', 'Randm']],
  ['MM', 'Maschenmarkierer', 'Kleiner Ring auf der Nadel, der eine Stelle anzeigt. Beim Stricken wird er einfach von einer Nadel auf die andere gehoben.'],
  ['MS', 'Mustersatz', 'Der Teil des Musters, der sich wiederholt.', ['Rapport']],
  ['Nd', 'Nadel', 'Stricknadel. Beim Nadelspiel auch: die Maschen auf einer der Nadeln.', ['N']],
  ['NS', 'Nadelspiel', 'Fünf kurze Nadeln mit zwei Spitzen, für kleine Runden.'],
  ['LL', 'Lauflänge', 'Wie viele Meter Faden ein Knäuel hat, zum Beispiel 200 m auf 100 g.'],
  ['Fb', 'Farbe', 'Garnfarbe.'],
  ['HF', 'Hauptfarbe', 'Die Farbe, die am meisten vorkommt.'],
  ['KF', 'Kontrastfarbe', 'Die zweite Farbe im Muster.'],
  ['ZN', 'Zopfnadel', 'Kurze Hilfsnadel, auf der Maschen beim Zopfmuster kurz stillgelegt werden.', ['Zopfnd', 'Hilfsnd']],
  ['DM', 'Doppelmasche', 'Wird bei verkürzten Reihen gebraucht: nach dem Wenden die erste Masche mit Faden vorne abheben und den Faden fest nach hinten ziehen, sodass zwei Maschenbeine auf der Nadel liegen. Beide werden später wie eine Masche gestrickt.'],
  ['Mg', 'Maschenglied', 'Eines der beiden Beinchen, mit denen die Masche auf der Nadel liegt.'],
  ['glatt rechts', 'glatt rechts', 'In Runden: alle Maschen rechts. In Reihen: Hinreihen rechts, Rückreihen links.', ['glatt re']],
  ['kraus rechts', 'kraus rechts', 'In Reihen: alle Maschen immer rechts. In Runden: abwechselnd 1 Runde rechts, 1 Runde links.', ['kraus re']],
  ['Lm', 'Luftmasche (Häkeln)', 'Faden holen und durch die Schlinge auf der Häkelnadel ziehen.'],
  ['Km', 'Kettmasche (Häkeln)', 'Einstechen, Faden holen und gleich durch beide Schlingen ziehen.'],
  ['fM', 'feste Masche (Häkeln)', 'Einstechen, Faden durchholen, Faden noch einmal holen und durch beide Schlingen ziehen.'],
  ['Stb', 'Stäbchen (Häkeln)', 'Umschlag, einstechen, Faden durchholen, dann zweimal den Faden holen und jeweils durch zwei Schlingen ziehen.'],
  ['k', 'rechts stricken (englisch: knit)', 'Wie eine rechte Masche stricken. Eine Zahl dahinter sagt, wie viele: k2 = 2 Maschen rechts.'],
  ['p', 'links stricken (englisch: purl)', 'Wie eine linke Masche stricken. Eine Zahl dahinter sagt, wie viele: p2 = 2 Maschen links.'],
  ['st', 'Masche (englisch: stitch)', 'Eine einzelne Schlinge auf der Nadel.', ['sts']],
  ['rnd', 'Runde (englisch: round)', 'Einmal rundherum bis zum Rundenanfang.', ['rnds']],
  ['RS', 'Vorderseite (englisch: right side)', 'Die schöne Seite, die man später sieht.'],
  ['WS', 'Rückseite (englisch: wrong side)', 'Die Innenseite.'],
  ['k2tog', '2 Maschen rechts zusammenstricken (englisch)', 'In die nächsten zwei Maschen gleichzeitig einstechen und sie wie eine rechte Masche abstricken. 1 Masche weniger, neigt sich nach rechts.'],
  ['p2tog', '2 Maschen links zusammenstricken (englisch)', 'Die nächsten zwei Maschen gemeinsam links abstricken. 1 Masche weniger.'],
  ['ssk', 'abheben, abheben, zusammenstricken (englisch)', 'Zwei Maschen einzeln wie zum Rechtsstricken abheben, zurück auf die linke Nadel legen und durch die hinteren Maschenglieder rechts zusammenstricken. 1 Masche weniger, neigt sich nach links.'],
  ['yo', 'Umschlag (englisch: yarn over)', 'Den Faden über die rechte Nadel legen. Ergibt eine zusätzliche Masche und ein Loch.'],
  ['sl', 'abheben (englisch: slip)', 'Die Masche ungestrickt auf die rechte Nadel nehmen.'],
  ['kfb', '1 Masche verdoppeln (englisch)', 'Die Masche rechts stricken, aber noch nicht von der Nadel lassen. Noch einmal durch das hintere Maschenglied rechts stricken. 1 Masche mehr.'],
  ['m1l', '1 Masche zunehmen, nach links geneigt (englisch)', 'Den Querfaden zwischen zwei Maschen von vorne nach hinten aufnehmen und durch das hintere Maschenglied rechts stricken.'],
  ['m1r', '1 Masche zunehmen, nach rechts geneigt (englisch)', 'Den Querfaden zwischen zwei Maschen von hinten nach vorne aufnehmen und durch das vordere Maschenglied rechts stricken.'],
  ['CO', 'anschlagen (englisch: cast on)', 'Die ersten Maschen auf die Nadel bringen.'],
  ['BO', 'abketten (englisch: bind off)', 'Die Maschen am Ende sicher schließen.'],
  ['tbl', 'verschränkt (englisch: through the back loop)', 'In das hintere Maschenglied einstechen.'],
  ['pm', 'Markierer setzen (englisch: place marker)', 'Einen Maschenmarkierer auf die rechte Nadel hängen.'],
  ['sm', 'Markierer weiterheben (englisch: slip marker)', 'Den Maschenmarkierer von der linken auf die rechte Nadel heben.'],
];

export const ALLGEMEIN = ROH.map(([kuerzel, bedeutung, ausfuehrung, auch = []]) => ({ kuerzel, bedeutung, ausfuehrung, auch, quelle: 'app' }));

// Kurze Kürzel müssen genau stimmen (M ist nicht m), ab 3 Zeichen ist Groß/Klein egal.
const schluessel = s => {
  const k = s.trim().replace(/\.+$/, '').replace(/\s+/g, ' ');
  return k.length >= 3 ? k.toLowerCase() : k;
};
const schutz = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Baut das Nachschlagewerk. Einträge aus der Anleitung haben Vorrang. */
export function baueLexikon(abkuerzungen = []) {
  const karte = new Map();
  for (const a of ALLGEMEIN) for (const k of [a.kuerzel, ...a.auch]) karte.set(schluessel(k), a);
  const eigene = [...abkuerzungen].sort((a, b) => (a.quelle === 'anleitung') - (b.quelle === 'anleitung'));
  for (const a of eigene) {
    if (!a.kuerzel.trim()) continue;
    const k = schluessel(a.kuerzel);
    const vorher = karte.get(k);
    karte.set(k, { ...a, allgemein: vorher?.quelle === 'app' ? vorher : null });
  }
  const woerter = [...karte.keys()].filter(Boolean).sort((a, b) => b.length - a.length);
  const muster = new RegExp(woerter.map(w => schutz(w).replace(/ /g, '\\.?\\s+')).join('|'), 'giu');
  return { karte, muster };
}

const BUCHSTABE = /[\p{L}\p{N}]/u;

/** Zerlegt Text in Stücke: { text } oder { text, eintrag } */
export function findeKuerzel(text, lexikon) {
  const teile = [];
  let bis = 0;
  const { karte, muster } = lexikon;
  muster.lastIndex = 0;
  let m;
  while ((m = muster.exec(text))) {
    const start = m.index, ende = start + m[0].length;
    const davor = text[start - 1] || '', danach = text[ende] || '';
    // Schreibweise mit Punkten („2 M. re. zus.“) wie ohne behandeln
    const wort = m[0].replace(/\.(?=\s)/g, '');
    const eintrag = karte.get(schluessel(wort)) || null;
    const vorneFrei = !BUCHSTABE.test(davor) || (/\d/.test(davor) && !/^\d/.test(m[0]));
    const hintenFrei = !BUCHSTABE.test(danach) || (/^[kp]$/.test(m[0]) && /\d/.test(danach));
    const istGroesse = /(größe|gr\.|größen)\s*$/i.test(text.slice(0, start)) && m[0].length === 1;
    // „M, L und XL“ oder „S/M“ meint Größen, nicht Maschen
    const nebenGroesse = m[0] === 'M' && (/^\s*(,|\/|und|oder|bis|–|-)\s*(L|X{1,4}L|\dXL)(?![\p{L}])/u.test(text.slice(ende)) || /(^|[^\p{L}])X{0,3}S\s*(,|\/|und|oder|bis|–|-)\s*$/u.test(text.slice(0, start)));
    if (nebenGroesse || !eintrag || !vorneFrei || !hintenFrei || istGroesse) {
      muster.lastIndex = start + 1;
      continue;
    }
    if (start > bis) teile.push({ text: text.slice(bis, start) });
    teile.push({ text: m[0], eintrag });
    bis = ende;
  }
  if (bis < text.length) teile.push({ text: text.slice(bis) });
  return teile;
}
