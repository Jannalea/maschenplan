// Maschenplan – Zählen, Abhaken, Rückgängig. Reine Rechenlogik ohne Oberfläche.

const MAX_UNDO = 100;

export const alleSchritte = plan => plan.abschnitte.flatMap(a => a.schritte);

/** Wie wird dieser Schritt gezählt? */
export function zaehlung(s) {
  const offen = !!s.bisMass && !s.wiederholungen; // „bis 40 cm“: Ende steht nicht als Zahl fest
  const reihen = s.reihen || 1;
  const wdh = s.wiederholungen || 1;
  const gesamt = offen ? null : reihen * wdh;
  return {
    offen, reihen, wdh, gesamt,
    zaehler: offen || gesamt > 1,
    gewicht: s.reihen && !offen ? gesamt : 1, // Schritte ohne Reihen zählen wie eine Reihe
  };
}

export const leererFortschritt = plan => ({ aktuell: alleSchritte(plan)[0]?.id ?? null, stand: {} });

export function standVon(p, id) {
  return p.fortschritt.stand[id] || { n: 0, fertig: false };
}

/** An welcher Stelle bin ich gerade? n = Zahl der bereits fertigen Reihen */
export function position(s, n) {
  const z = zaehlung(s);
  const runde = z.offen && !s.reihen ? n + 1 : (n % z.reihen) + 1;
  const wiederholung = z.offen && !s.reihen ? 1 : Math.floor(n / z.reihen) + 1;
  return { reihe: runde, wiederholung };
}

export function positionsText(s, n) {
  const z = zaehlung(s), p = position(s, n), e = s.einheit || 'Reihe';
  if (z.offen) return s.reihen > 1 ? `${e} ${p.reihe} von ${z.reihen}, Wiederholung ${p.wiederholung}` : `${e} ${n + 1}`;
  if (!s.reihen || z.reihen === 1) return z.wdh > 1 ? `Wiederholung ${p.wiederholung} von ${z.wdh}` : '';
  return z.wdh > 1
    ? `${e} ${p.reihe} von ${z.reihen}, Wiederholung ${p.wiederholung} von ${z.wdh}`
    : `${e} ${p.reihe} von ${z.reihen}`;
}

/** Anweisungen für genau die Reihe, an der ich gerade bin */
export function detailsFuer(s, n) {
  const p = position(s, n);
  return (s.reihenDetails || []).filter(d => d.reihe === p.reihe && (!d.wiederholung || d.wiederholung === p.wiederholung));
}

export const ersterSatz = t => (/^.*?[.!?](?=\s+\p{Lu})/su.exec(t) || [t])[0];
const ohneZahlen = t => (t || '').replace(/\d+/g, '#');
function gleicherAblauf(d, e) {
  if (d === e) return true;
  if (d.kurz && e.kurz) return ohneZahlen(d.kurz) === ohneZahlen(e.kurz);
  // Ohne Kurzfassung nur kürzen, wenn der weggelassene Teil nichts Neues sagt
  const rest = x => x.text.slice(ersterSatz(x.text).length).replace(/\d+/g, z => (Number(z) === x.maschenDanach ? '#' : z));
  return ohneZahlen(d.text) === ohneZahlen(e.text) && rest(d) === rest(e);
}
/** Wurde diese Anweisung in diesem Schritt schon einmal erklärt? Dann reicht die Kurzfassung, sonst null. */
export function kurzfassung(s, n, d) {
  for (let i = 0; i < n; i++) {
    if (detailsFuer(s, i).some(e => gleicherAblauf(d, e))) return d.kurz || ersterSatz(d.text);
  }
  return null;
}

/** Die Maschenzahl steht schon extra da, der Satz „Danach sind es 64 Maschen.“ ist dann doppelt. */
export function ohneMaschensatz(text, maschen) {
  if (maschen === null || maschen === undefined) return text;
  const t = text.replace(new RegExp(`\\s*(Danach|Jetzt|Nun|Es)\\s+(sind es|sind|hast du|bleiben)\\s+(noch\\s+)?${maschen}\\s+Maschen?(\\s+(übrig|auf der Nadel|auf den Nadeln))?\\.`, 'i'), '').trim();
  return t || text;
}

/** Nächste Reihe mit eigener Anweisung nach der aktuellen: { n, details } oder null */
export function naechsteBesondere(s, n) {
  const z = zaehlung(s), ende = z.offen ? n + 1 + z.reihen : z.gesamt;
  for (let i = n + 1; i < ende; i++) { const details = detailsFuer(s, i); if (details.length) return { n: i, details }; }
  return null;
}

const KURZWORT = [[/\bMaschen?\b/g, 'M'], [/\brechts zusammen(ge)?strick(en|t)\b/gi, 're zus'], [/\blinks zusammen(ge)?strick(en|t)\b/gi, 'li zus'], [/\bzusammenstricken\b/gi, 'zus'], [/\brechts\b/g, 're'], [/\blinks\b/g, 'li'], [/,? dann /g, ', '], [/ stricken(?=\.?$)/g, '']];
/** Übersicht der einzelnen Reihen in Stichworten; gleiche Reihen hintereinander werden zusammengefasst. */
export function reihenUebersicht(s) {
  const e = s.einheit === 'Runde' ? 'Rd' : 'R', mitWdh = s.reihenDetails.some(d => d.wiederholung);
  const gleicheReihe = mitWdh && s.reihen > 1 && s.reihenDetails.length > 1 && s.reihenDetails.every(d => d.reihe === s.reihenDetails[0].reihe && d.wiederholung);
  const zeilen = [];
  const sortiert = [...s.reihenDetails].sort((a, b) => (a.wiederholung || 0) - (b.wiederholung || 0) || a.reihe - b.reihe);
  for (const d of sortiert) {
    const voll = ohneMaschensatz(d.text, d.maschenDanach), satz = d.kurz || ersterSatz(voll);
    let text = satz.replace(/\.$/, '');
    for (const [a, b] of KURZWORT) text = text.replace(a, b);
    if (!d.kurz && satz.length < voll.length) text += ' …';
    const l = zeilen.at(-1);
    if (l && l.voll === voll && l.w === d.wiederholung && l.maschen === d.maschenDanach && l.bis === d.reihe - 1) { l.bis = d.reihe; l.details.push(d); continue; }
    zeilen.push({ text, voll, maschen: d.maschenDanach, w: d.wiederholung, von: d.reihe, bis: d.reihe, details: [d] });
  }
  for (const z of zeilen) {
    const r = `${e} ${z.von}${z.bis > z.von ? `–${z.bis}` : ''}`;
    z.name = gleicheReihe ? `${z.w}. Mal` : z.w && s.wiederholungen !== 1 ? `${r}, ${z.w}. Mal` : r;
  }
  return { zeilen, jeweils: gleicheReihe ? `${s.einheit || 'Reihe'} ${s.reihenDetails[0].reihe}` : null };
}

function anteil(p, schritte) {
  let fertig = 0, summe = 0;
  for (const s of schritte) {
    const z = zaehlung(s), st = standVon(p, s.id);
    summe += z.gewicht;
    if (st.fertig) fertig += z.gewicht;
    else if (!z.offen) fertig += (Math.min(st.n, z.gesamt) / z.gesamt) * z.gewicht;
  }
  return { fertig, summe, prozent: summe ? Math.floor((fertig / summe) * 100 + 1e-9) : 0 };
}
export const gesamtStand = p => anteil(p, alleSchritte(p.plan));
export const abschnittStand = (p, abschnitt) => anteil(p, abschnitt.schritte);

// ---------- Änderungen (jede lässt sich rückgängig machen) ----------

function aendern(p, fn) {
  const vorher = JSON.stringify(p.fortschritt);
  fn(p.fortschritt);
  if (JSON.stringify(p.fortschritt) === vorher) return false;
  p.undo.push(vorher);
  if (p.undo.length > MAX_UNDO) p.undo.shift();
  return true;
}

function weiterNach(p, f, id) {
  const alle = alleSchritte(p.plan);
  const i = alle.findIndex(s => s.id === id);
  const offen = s => !f.stand[s.id]?.fertig;
  f.aktuell = (alle.slice(i + 1).find(offen) || alle.find(offen))?.id ?? null;
}

export const aktuellerSchritt = p => alleSchritte(p.plan).find(s => s.id === p.fortschritt.aktuell) || null;

export function abhaken(p, id) {
  const s = alleSchritte(p.plan).find(x => x.id === id);
  return aendern(p, f => {
    const z = zaehlung(s);
    const zeit = Date.now();
    f.stand[id] = { n: z.offen ? standVon(p, id).n : z.gesamt, fertig: true, zeit };
    f.zuletzt = { zeit, id, n: z.zaehler && !z.offen ? z.gesamt : null };
    weiterNach(p, f, id);
  });
}

export function plus(p) {
  const s = aktuellerSchritt(p);
  if (!s) return false;
  const z = zaehlung(s), n = standVon(p, s.id).n + 1;
  if (!z.offen && n >= z.gesamt) return abhaken(p, s.id);
  return aendern(p, f => { f.stand[s.id] = { n, fertig: false }; f.zuletzt = { zeit: Date.now(), id: s.id, n }; });
}

/** Was wurde zuletzt abgehakt? { zeit, text } oder null */
export function zuletztAbgehakt(p) {
  const l = p.fortschritt.zuletzt, s = l && alleSchritte(p.plan).find(x => x.id === l.id);
  if (!s) return null;
  if (!l.n) return { zeit: l.zeit, text: s.titel };
  const z = zaehlung(s), o = position(s, l.n - 1), e = s.einheit || 'Reihe';
  const teile = [(z.reihen > 1 || (z.offen && !s.reihen)) && `${e} ${o.reihe}`, (z.wdh > 1 || (z.offen && s.reihen)) && `Wiederholung ${o.wiederholung}`];
  return { zeit: l.zeit, text: teile.filter(Boolean).join(', ') || s.titel };
}

export function minus(p) {
  const s = aktuellerSchritt(p);
  if (!s || standVon(p, s.id).n < 1) return false;
  return aendern(p, f => { f.stand[s.id] = { n: standVon(p, s.id).n - 1, fertig: false }; });
}

/** n = Zahl der fertigen Reihen in diesem Schritt */
export function stelleSetzen(p, id, n) {
  const s = alleSchritte(p.plan).find(x => x.id === id), z = zaehlung(s);
  const neu = Math.max(0, z.offen ? n : Math.min(n, z.gesamt - 1));
  return aendern(p, f => { f.stand[id] = { n: neu, fertig: false }; f.aktuell = id; });
}

/** Zu einem Schritt springen. War er schon erledigt, wird er wieder geöffnet. */
export function springeZu(p, id) {
  const s = alleSchritte(p.plan).find(x => x.id === id), z = zaehlung(s);
  return aendern(p, f => {
    const st = standVon(p, id);
    if (st.fertig) f.stand[id] = { n: z.offen ? st.n : z.gesamt - 1, fertig: false };
    f.aktuell = id;
  });
}

/** Alles vor diesem Schritt als erledigt markieren und hier weitermachen */
export function allesDavorErledigt(p, id) {
  const alle = alleSchritte(p.plan), i = alle.findIndex(s => s.id === id);
  return aendern(p, f => {
    alle.slice(0, i).forEach(s => { f.stand[s.id] = { n: zaehlung(s).gesamt ?? standVon(p, s.id).n, fertig: true }; });
    if (standVon(p, id).fertig) f.stand[id] = { n: Math.max(0, (zaehlung(alle[i]).gesamt ?? 1) - 1), fertig: false };
    f.aktuell = id;
  });
}

export function rueckgaengig(p) {
  if (!p.undo.length) return false;
  p.fortschritt = JSON.parse(p.undo.pop());
  abgleichen(p);
  return true;
}

/** Nach Korrekturen am Plan: Der Fortschritt muss weiterhin zu den Schritten passen. */
export function abgleichen(p) {
  const alle = alleSchritte(p.plan), f = p.fortschritt;
  const stand = {};
  for (const s of alle) {
    const st = f.stand[s.id], z = zaehlung(s);
    if (!st) continue;
    if (st.fertig) stand[s.id] = { ...st, n: z.offen ? st.n : z.gesamt };
    else stand[s.id] = { n: z.offen ? st.n : Math.min(st.n, z.gesamt - 1), fertig: false };
  }
  f.stand = stand;
  if (!alle.some(s => s.id === f.aktuell && !stand[s.id]?.fertig)) f.aktuell = alle.find(s => !stand[s.id]?.fertig)?.id ?? null;
}
