// Maschenplan – Maschenproben vergleichen. Reine Rechnung ohne Oberfläche.

const zahl = t => Number(String(t).replace(',', '.'));
const Z = '(\\d+(?:[.,]\\d+)?)';

/** Liest „22 Maschen und 30 Reihen = 10 x 10 cm“. Ergebnis je 10 cm, Unbekanntes ist null. */
export function liesProbe(texte) {
  for (const t of texte) {
    const m = new RegExp(`${Z}\\s*(?:Maschen?|M|sts?)(?![\\p{L}])`, 'iu').exec(t);
    if (!m) continue;
    const r = new RegExp(`${Z}\\s*(?:Reihen?|Runden?|Rd|R|rows?)(?![\\p{L}])`, 'iu').exec(t);
    const flaeche = new RegExp(`${Z}\\s*(?:cm)?\\s*[x×*]\\s*${Z}\\s*cm`, 'i').exec(t), strecke = new RegExp(`${Z}\\s*cm`, 'i').exec(t);
    const breit = flaeche ? zahl(flaeche[1]) : strecke ? zahl(strecke[1]) : 10, hoch = flaeche ? zahl(flaeche[2]) : breit;
    return { m: runde(zahl(m[1]) * 10 / breit), r: r ? runde(zahl(r[1]) * 10 / hoch) : null };
  }
  return { m: null, r: null };
}
export const liesNadel = texte => { for (const t of texte) { const n = new RegExp(`${Z}\\s*mm`, 'i').exec(t); if (n) return zahl(n[1]); } return null; };
const runde = x => Math.round(x * 10) / 10;

/** Maße des fertigen Teils aus dem Größentext. Kopf- und Körpermaße ändern sich durch die Maschenprobe nicht. */
export function liesMasse(text) {
  if (/körperma/i.test(text)) return [];
  const l = [];
  for (const m of String(text || '').matchAll(new RegExp(`(\\p{L}[\\p{L} -]*?)\\s*:?\\s*(?:ca\\.?|etwa)?\\s*${Z}(?:\\s*[–-]\\s*${Z})?\\s*cm`, 'giu'))) {
    const name = m[1].trim();
    if (/kopf|körper/i.test(name)) continue;
    const art = /umfang|weite|breite/i.test(name) ? 'breite' : /höhe|länge/i.test(name) ? 'hoehe' : null;
    if (art) l.push({ name, art, von: zahl(m[2]), bis: m[3] ? zahl(m[3]) : null });
  }
  return l;
}

/** anl und eigen: { m, r } je 10 cm. masse: Texte aller Größen, i = gewählte Größe */
export function vergleiche(anl, eigen, masse = [], i = 0, nadel = null) {
  const richtung = (a, e) => {
    if (!a || !e) return null;
    const faktor = a / e, diff = e - a;
    // Weniger als eine halbe Masche Unterschied lässt sich kaum genauer messen
    const stufe = Math.abs(diff) < 0.5 ? 'passt' : Math.abs(faktor - 1) <= 0.08 ? 'leicht' : 'stark';
    return { faktor, diff, stufe, prozent: Math.round((faktor - 1) * 100) };
  };
  const breite = richtung(anl.m, eigen.m), hoehe = richtung(anl.r, eigen.r);
  const eigeneMasse = liesMasse(masse[i]);
  const umgerechnet = eigeneMasse.map(x => {
    const f = (x.art === 'breite' ? breite : hoehe)?.faktor;
    return f ? { ...x, neuVon: runde(x.von * f), neuBis: x.bis === null ? null : runde(x.bis * f) } : null;
  }).filter(Boolean);

  // Passt eine andere Größe besser? Verglichen wird dasselbe Breitenmaß in allen Größen.
  let andereGroesse = null;
  const ziel = eigeneMasse.find(x => x.art === 'breite');
  if (ziel && breite && breite.stufe !== 'passt') {
    const jetzt = Math.abs(ziel.von * breite.faktor - ziel.von);
    let beste = { index: i, abstand: jetzt };
    masse.forEach((t, k) => {
      const x = liesMasse(t).find(y => y.name === ziel.name);
      if (!x) return;
      const abstand = Math.abs(x.von * breite.faktor - ziel.von);
      if (abstand < beste.abstand - 1) beste = { index: k, abstand, breite: runde(x.von * breite.faktor) };
    });
    if (beste.index !== i) andereGroesse = { ...beste, name: ziel.name, ziel: ziel.von };
  }

  // Faustregel: Zu viele Maschen auf 10 cm heißt zu fest gestrickt, also dickere Nadel.
  let nadeltipp = null;
  if (breite && breite.stufe !== 'passt') {
    const schritt = Math.abs(breite.diff) > 2 ? 1 : 0.5, dicker = breite.diff > 0;
    const neu = nadel ? nadel + (dicker ? schritt : -schritt) : null;
    nadeltipp = { dicker, schritt, neu: neu && neu >= 1.5 ? neu : null };
  }
  return { breite, hoehe, umgerechnet, andereGroesse, nadeltipp };
}
