// Zeichnung des Strickstücks, die sich Teil für Teil einfärbt, und die fallenden Maschenmarkierer.

const NS = 'http://www.w3.org/2000/svg';
function sv(tag, eig, ...kinder) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(eig || {})) if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v);
  e.append(...kinder.flat(Infinity).filter(Boolean));
  return e;
}

export const WOLLE = [['Bordeaux', '#8a2a42'], ['Rot', '#c0392f'], ['Rosa', '#d989a5'], ['Orange', '#cc6a33'], ['Gelb', '#d9a02f'], ['Grün', '#6f8a4e'], ['Petrol', '#3f7f8c'], ['Blau', '#4568a8'], ['Lila', '#8468ab'], ['Braun', '#8a5f3f'], ['Creme', '#ece0c8'], ['Grau', '#8f8f94'], ['Schwarz', '#34313a']];
const FARBWOERTER = [
  ['bordeaux|weinrot|burgund|burgundy|beere', 0], ['rosa|pink|rosé', 2], ['rot|kirsch', 1], ['orange|rost|terracotta|terrakotta', 3], ['gelb|senf|ocker|curry|mustard', 4],
  ['grün|moos|oliv|salbei|green', 5], ['petrol|türkis|teal|mint', 6], ['blau|jeans|marine|navy|denim|blue', 7], ['lila|flieder|violett|lavendel|purple', 8], ['braun|camel|cognac|brown', 9],
  ['creme|natur|beige|ecru|weiß|cream|white', 10], ['grau|silber|anthrazit|grey|gray', 11], ['schwarz|black', 12],
].map(([w, i]) => [w.split('|'), i]);
const GARN = /garn|wolle|knäuel|strang|lauflänge|\bLL\b|farbe|merino|alpaka|mohair|seide|leinen/i, KEIN_GARN = /nadel|markierer|schere|kn[oö]pf|hilfsfaden|bommel|maßband/i;
export const istGarn = t => !KEIN_GARN.test(t) && (GARN.test(t) || /\d\s*(g|gramm)(?![\p{L}\p{N}])/iu.test(t));

/** Farbe des Garns: selbst gewählt, sonst aus der Anleitung gelesen („Hauptfarbe Bordeaux“), sonst Bordeaux */
export function garnfarbe(p) {
  if (/^#[0-9a-f]{6}$/i.test(p.farbe || '')) return p.farbe;
  const texte = (p.plan?.material || []).map(e => e.text).filter(istGarn);
  texte.sort((a, b) => /hauptfarbe|farbe a\b/i.test(b) - /hauptfarbe|farbe a\b/i.test(a));
  for (const t of texte) for (const wort of t.toLowerCase().split(/[^\p{L}]+/u)) {
    const f = wort && FARBWOERTER.find(([w]) => w.some(x => wort.endsWith(x)));
    if (f) return WOLLE[f[1]][1];
  }
  return WOLLE[0][1];
}
const istHell = f => [1, 3, 5].reduce((x, i, k) => x + parseInt(f.slice(i, i + 2), 16) * [.3, .59, .11][k], 0) > 185;
export const FORMEN = { jacke: 'Strickjacke', pullover: 'Pullover', weste: 'Weste oder Top', muetze: 'Mütze', schal: 'Schal', socken: 'Socken', tuch: 'Dreieckstuch', anderes: 'Etwas anderes' };

/** Form am Namen des Projekts und seiner Teile erkennen. Von Hand gewählt geht vor. */
export function formVon(p) {
  if (p.form && Object.hasOwn(FORMEN, p.form)) return p.form;
  const teile = p.plan.abschnitte.map(a => a.name).join(' | ').toLowerCase(), name = p.name.toLowerCase();
  const passt = (r, t = name) => r.test(t);
  if (passt(/socke|strümpf|stulpe/)) return 'socken';
  if (passt(/mütze|beanie|\bhut\b/)) return 'muetze';
  if (passt(/tuch|shawlette/)) return 'tuch';
  if (passt(/schal|loop|cowl/)) return 'schal';
  if (passt(/weste|pullunder|slipover|\btop\b/)) return 'weste';
  if (passt(/cardigan|jacke|bolero/)) return 'jacke';
  if (passt(/pullover|pulli|sweater|shirt/)) return 'pullover';
  if (passt(/(recht|link)\S*\s+vorder|vorder\S*\s+(recht|link)|knopfleiste/, teile)) return 'jacke';
  if (passt(/ärmel|vorderteil|rückenteil|\brücken\b/, teile)) return passt(/ärmel/, teile) ? 'pullover' : 'weste';
  if (passt(/ferse/, teile)) return 'socken';
  if (passt(/krone/, teile)) return 'muetze';
  return 'anderes';
}

// Jede Fläche: Name, Pfad, y von/bis, Muster für passende Teile
const FERTIG = /näh|fertig|knöpf|knopf|abschluss|abschließ|spannen|bommel|fransen/i;
const RUECKEN = /rück|hinten/i, RUMPF = /rumpf|körper|korpus/i, PASSE = /passe|raglan|yoke/i;
const RECHTS = /recht/i, LINKS = /link/i, VORN = /vorder|vorn/i, AERMEL = /ärmel/i;
const vorn = seite => n => VORN.test(n) && (seite.test(n) || !(RECHTS.test(n) || LINKS.test(n)));
const aermel = seite => n => AERMEL.test(n) && (seite.test(n) || VORN.test(n) || !(RECHTS.test(n) || LINKS.test(n)));
const kreisPfad = (x, y, r) => `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`;
const herz = (x, y, g = 1) => `M${x},${y + 6 * g}C${x - 12 * g},${y - 2 * g} ${x - 6 * g},${y - 9 * g} ${x},${y - 3 * g}C${x + 6 * g},${y - 9 * g} ${x + 12 * g},${y - 2 * g} ${x},${y + 6 * g}Z`;

function kleidung(form) {
  const f = [], jacke = form === 'jacke', mitAermel = form !== 'weste';
  const dazu = (id, d, y0, y1, passt, mehr) => f.push({ id, d, y0, y1, passt, ...mehr });
  for (const [x, hinten] of [[80, true], [240, false]]) {
    const P = (...z) => 'M' + z.map(([a, b]) => `${x + a},${b}`).join('L') + 'Z', s = hinten ? 'h' : 'v';
    // Von vorn gesehen liegt der rechte Ärmel links im Bild, von hinten umgekehrt
    if (mitAermel) for (const k of [-1, 1]) dazu(`${s}aermel${k}`, P([42 * k, 32], [72 * k, 124], [55 * k, 132], [38 * k, 76]), 32, 132, aermel((k < 0) === hinten ? LINKS : RECHTS));
    if (hinten) {
      dazu('hoben', `M${x - 16},22L${x - 42},32L${x - 38},76H${x + 38}L${x + 42},32L${x + 16},22Q${x},29 ${x - 16},22Z`, 22, 76, n => RUECKEN.test(n) || PASSE.test(n), { stueck: 'h', rand: `M${x - 38},76L${x - 42},32L${x - 16},22Q${x},29 ${x + 16},22L${x + 42},32L${x + 38},76` });
      dazu('hunten', P([-38, 76], [38, 76], [38, 138], [-38, 138]), 76, 138, n => RUECKEN.test(n) || RUMPF.test(n), { stueck: 'h', rand: `M${x - 38},138V76M${x + 38},138V76`, ueber: 'hoben', naht: `M${x - 38},76H${x + 38}` });
      dazu('hbund', P([-38, 138], [38, 138], [36, 148], [-36, 148]), 138, 148, n => /bund|bündchen/i.test(n) && !/hals|arm|ärmel/i.test(n), { wie: 'hunten', rippen: true, stueck: 'h' });
      dazu('hblende', `M${x - 16},22Q${x},29 ${x + 16},22L${x + 13},16Q${x},22 ${x - 13},16Z`, 16, 29, n => /blende|kragen|hals|ausschnitt/i.test(n), { wie: 'hoben' });
    } else for (const [k, seite] of jacke ? [[-1, RECHTS], [1, LINKS]] : [[0, /./]]) {
      const pr = vorn(seite), t = k || 'g';
      if (k) {
        dazu(`voben${t}`, P([16 * k, 22], [42 * k, 32], [38 * k, 76], [0, 76], [0, 60]), 22, 76, n => pr(n) || PASSE.test(n), { stueck: 'v' + t, rand: `M${x},76V60L${x + 16 * k},22L${x + 42 * k},32L${x + 38 * k},76` });
        dazu(`vunten${t}`, P([38 * k, 76], [0, 76], [0, 138], [38 * k, 138]), 76, 138, n => pr(n) || RUMPF.test(n), { stueck: 'v' + t, rand: `M${x},76V138M${x + 38 * k},76V138`, ueber: `voben${t}`, naht: `M${x},76H${x + 38 * k}` });
        dazu(`vbund${t}`, P([38 * k, 138], [0, 138], [0, 148], [36 * k, 148]), 138, 148, n => /bund|bündchen/i.test(n) && !/hals|arm|ärmel/i.test(n), { wie: `vunten${t}`, rippen: true, stueck: 'v' + t });
      } else {
        dazu('vobeng', `M${x - 16},22L${x - 42},32L${x - 38},76H${x + 38}L${x + 42},32L${x + 16},22Q${x},48 ${x - 16},22Z`, 22, 76, n => VORN.test(n) || PASSE.test(n), { stueck: 'v', rand: `M${x - 38},76L${x - 42},32L${x - 16},22Q${x},48 ${x + 16},22L${x + 42},32L${x + 38},76` });
        dazu('vunteng', P([-38, 76], [38, 76], [38, 138], [-38, 138]), 76, 138, n => VORN.test(n) || RUMPF.test(n), { stueck: 'v', rand: `M${x - 38},138V76M${x + 38},138V76`, ueber: 'vobeng', naht: `M${x - 38},76H${x + 38}` });
        dazu('vbundg', P([-38, 138], [38, 138], [36, 148], [-36, 148]), 138, 148, n => /bund|bündchen/i.test(n) && !/hals|arm|ärmel/i.test(n), { wie: 'vunteng', rippen: true, stueck: 'v' });
      }
    }
    if (!hinten) {
      const bl = n => /blende|kragen|hals|ausschnitt|leiste/i.test(n);
      if (jacke) dazu('vblende', P([-19, 23], [-5, 62], [-5, 148], [5, 148], [5, 62], [19, 23], [13, 18], [0, 56], [-13, 18]), 18, 148, bl);
      else dazu('vblende', `M${x - 16},22Q${x},48 ${x + 16},22L${x + 11},17Q${x},38 ${x - 11},17Z`, 17, 40, bl, { wie: 'vobeng' });
      dazu('schluss', jacke ? [74, 92, 110, 128].map(y => kreisPfad(x, y, 2.6)).join('') : herz(x + 20, 62, 0.9), 50, 135, n => FERTIG.test(n), { deko: true });
    }
  }
  return { breite: 320, hoehe: 160, flaechen: f, texte: [['hinten', 80], ['vorne', 240]] };
}

function socken() {
  const f = [], eine = /zweite|\b2\./i, erste = /erste|\b1\./i;
  for (const [i, x] of [[0, 40], [1, 130]]) {
    const nur = r => n => (erste.test(n) ? i === 0 : eine.test(n) ? i === 1 : true) && r.test(n);
    const P = z => 'M' + z.map(([a, b]) => `${x + a},${b}`).join('L') + 'Z', ganz = n => (i ? eine : erste).test(n) && /sock/i.test(n);
    const dazu = (id, d, y0, y1, r, mehr) => f.push({ id: id + i, d, y0, y1, passt: n => nur(r)(n) || ganz(n), ...mehr });
    dazu('bund', P([[10, 15], [42, 15], [42, 31], [10, 31]]), 15, 31, /bund|bündchen/i, { rippen: true });
    dazu('schaft', P([[10, 31], [42, 31], [42, 88], [10, 96]]), 31, 96, /schaft|bein/i);
    dazu('ferse', `M${x + 10},96L${x + 28},92L${x + 32},128H${x + 24}Q${x + 4},126 ${x + 10},96Z`, 92, 128, /ferse|käppchen/i);
    dazu('fuss', `M${x + 28},92L${x + 42},88Q${x + 46},100 ${x + 62},104V128H${x + 32}Z`, 88, 128, /fuß|fuss|spann|zwickel/i);
    dazu('spitze', `M${x + 62},104Q${x + 82},106 ${x + 80},118Q${x + 78},128 ${x + 62},128Z`, 104, 128, /spitze|zehe/i);
  }
  return { breite: 250, hoehe: 145, flaechen: f };
}

/** Formen, bei denen jedes Teil einfach ein Streifen wird */
const STREIFEN = {
  muetze: { breite: 200, hoehe: 160, d: 'M38,140V96C38,52 66,32 100,32C134,32 162,52 162,96V140Z', von: 140, bis: 32, extra: [{ id: 'bommel', d: kreisPfad(100, 22, 15), y0: 7, y1: 37 }] },
  schal: { breite: 300, hoehe: 110, d: 'M30,28H270V82H30Z', von: 30, bis: 270, quer: true, extra: [{ id: 'fransen', fransen: true, d: [22, 278].map(x => Array.from({ length: 9 }, (_, i) => `M${x - 8},${30 + i * 6}h16v2.6h-16Z`).join('')).join(''), y0: 28, y1: 82 }] },
  tuch: { breite: 300, hoehe: 150, d: 'M20,24H280L150,136Z', von: 24, bis: 136, extra: [] },
  anderes: { breite: 260, hoehe: 150, d: 'M50,34H210V140H50Z', von: 140, bis: 34, nadel: true, extra: [] },
};

/** Welche Fläche gehört zu welchem Teil? Jedes Teil färbt möglichst etwas, am Ende ist alles gefärbt. */
export function zuordnen(form, namen) {
  const n = namen.length;
  if (STREIFEN[form]) {
    const s = STREIFEN[form], letztes = n > 1 && FERTIG.test(namen[n - 1]) && s.extra.length > 0, k = letztes ? n - 1 : n, stueck = (s.bis - s.von) / k;
    const flaechen = Array.from({ length: k }, (_, i) => {
      const a = s.von + stueck * i, b = a + stueck;
      return { id: 's' + i, d: s.d, streifen: [Math.min(a, b), Math.max(a, b)], teil: i };
    });
    return { ...s, flaechen: [...flaechen, ...s.extra.map(e => ({ ...e, teil: n - 1 }))] };
  }
  const bild = form === 'socken' ? socken() : kleidung(form);
  for (const f of bild.flaechen) { const i = namen.findIndex(x => f.passt(x)); f.teil = i < 0 ? null : i; }
  for (const f of bild.flaechen) if (f.teil === null && f.wie) f.teil = bild.flaechen.find(x => x.id === f.wie).teil;
  const belegt = new Set(bild.flaechen.map(f => f.teil)), ohne = namen.map((_, i) => i).filter(i => !belegt.has(i)), frei = bild.flaechen.filter(f => f.teil === null);
  const jeOhne = Math.max(1, Math.ceil(frei.length / (ohne.length || 1)));
  frei.forEach((f, i) => { f.teil = ohne[Math.floor(i / jeOhne)] ?? n - 1; });
  return bild;
}

let nummer = 0;
/** teile: [{ name, anteil 0..1 }], neu = Nummer des gerade fertig gewordenen Teils */
export function zeichnung(p, teile, neu = -1) {
  const form = formVon(p), bild = zuordnen(form, teile.map(t => t.name)), id = `z${++nummer}`, farbe = garnfarbe(p), strich = istHell(farbe) ? '#5d4c3a' : '#fff';
  const fertig = teile.filter(t => t.anteil >= 1).length;
  const maschen = sv('pattern', { id: id + 'm', width: 7, height: 6, patternUnits: 'userSpaceOnUse' }, sv('rect', { width: 7, height: 6, fill: farbe }), sv('path', { d: 'M.8,.8L3.5,4.6L6.2,.8', fill: 'none', stroke: strich, 'stroke-opacity': .42, 'stroke-width': 1.2, 'stroke-linecap': 'round' }));
  const rippen = sv('pattern', { id: id + 'r', width: 5, height: 5, patternUnits: 'userSpaceOnUse' }, sv('rect', { width: 5, height: 5, fill: farbe }), sv('rect', { width: 1.6, height: 5, fill: '#000', 'fill-opacity': .22 }));
  const defs = sv('defs', {}, maschen, rippen), alles = [];
  bild.flaechen.forEach((f, i) => {
    const t = teile[f.teil], anteil = Math.max(0, Math.min(1, t?.anteil || 0)), clip = `${id}c${i}`;
    let clipPfad = null;
    // Angefangene Teile wachsen in Strickrichtung
    if (f.streifen) {
      const [a, b] = f.streifen, laenge = (b - a) * anteil, rueck = bild.bis < bild.von, start = rueck ? b - laenge : a;
      clipPfad = bild.quer ? { x: start, y: 0, width: laenge, height: 400 } : { x: 0, y: start, width: 400, height: laenge };
      if (i) alles.push({ schicht: 2, e: sv('g', { 'clip-path': `url(#${id}form)` }, sv('path', { class: 'z-naht', d: bild.quer ? `M${bild.bis < bild.von ? b : a},0V400` : `M0,${rueck ? b : a}H400` })) });
    } else if (anteil < 1) {
      // Zusammengehörige Flächen wachsen gemeinsam von unten nach oben
      const mit = f.stueck ? bild.flaechen.filter(x => x.stueck === f.stueck && x.teil === f.teil) : [f];
      const oben = Math.min(...mit.map(x => x.y0)), unten = Math.max(...mit.map(x => x.y1));
      clipPfad = { x: 0, y: unten - (unten - oben) * anteil, width: 400, height: 400 };
    }
    if (f.naht && bild.flaechen.find(x => x.id === f.ueber).teil !== f.teil) alles.push({ schicht: 2, e: sv('path', { class: 'z-naht', d: f.naht }) });
    if (!f.streifen || i === 0) alles.push({ schicht: 0, e: sv('path', { class: 'z-leer', d: f.d }) });
    if (anteil > 0) {
      if (clipPfad) defs.append(sv('clipPath', { id: clip }, sv('rect', clipPfad)));
      alles.push({ schicht: f.deko ? 4 : 1, e: sv('path', { class: 'z-wolle' + (anteil < 1 ? ' halb' : '') + (f.teil === neu ? ' neu' : ''), d: f.d, fill: f.deko ? '#fff8ec' : `url(#${id}${f.rippen ? 'r' : 'm'})`, 'clip-path': clipPfad && `url(#${clip})` }) });
    }
    if (!f.streifen || i === 0) alles.push({ schicht: f.deko ? 4 : 3, e: sv('path', { class: 'z-rand', d: f.rand || f.d }) });
  });
  if (STREIFEN[form]) defs.append(sv('clipPath', { id: id + 'form' }, sv('path', { d: bild.d })));
  if (bild.nadel) alles.push({ schicht: 5, e: sv('path', { class: 'z-nadel', d: 'M28,32H232' }) }, { schicht: 5, e: sv('path', { class: 'z-knauf', d: kreisPfad(26, 32, 6) }) });
  (bild.texte || []).forEach(([t, x]) => { const e = sv('text', { class: 'z-text', x, y: 159, 'text-anchor': 'middle' }); e.textContent = t; alles.push({ schicht: 5, e }); });
  return sv('svg', { class: 'zeichnung', viewBox: `0 0 ${bild.breite} ${bild.hoehe + (bild.texte ? 4 : 0)}`, role: 'img', 'aria-label': `Zeichnung ${FORMEN[form]}: ${fertig} von ${teile.length} Teilen eingefärbt` }, defs, alles.sort((a, b) => a.schicht - b.schicht).map(x => x.e));
}

// ----- Maschenmarkierer: Ring mit Anhänger, gezeichnet auf 40 x 52 -----
const F = (d, fill, mehr) => ['path', { d, fill, ...mehr }], L = (d, stroke, w = 2) => ['path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }];
const ANHAENGER = [
  ['Schaf', [L('M15,42V47M25,42V47', '#4a3f3a', 2.5), F(kreisPfad(13, 35, 7) + kreisPfad(20, 31, 7.5) + kreisPfad(27, 35, 7) + kreisPfad(20, 38, 7), '#f3ead9', { stroke: '#c9b99c' }), F('M27,28q8,-2 8,5q-1,6 -6,5q-5,-2 -2,-10Z', '#4a3f3a'), F(kreisPfad(31.5, 32, 1), '#fff')]],
  ['Herz', [F(herz(20, 34, 1.9), '#c8445f')]],
  ['Teetasse', [L('M28,30q8,0 7,6q-1,5 -8,4', '#3f7f8c', 2.5), F('M9,27H29V36Q28,46 19,46Q10,46 9,36Z', '#3f7f8c'), F('M9,30H29V33H9Z', '#d9eef0'), L('M15,23q-2,-2 0,-4M22,23q-2,-2 0,-4', '#9a9087', 1.5)]],
  ['Knopf', [F(kreisPfad(20, 34, 13), '#d08a3c'), L(kreisPfad(20, 34, 9.5), '#8f5a1e', 1.2), F([[16, 30], [24, 30], [16, 38], [24, 38]].map(([x, y]) => kreisPfad(x, y, 1.9)).join(''), '#6b4114')]],
  ['Blatt', [F('M20,19Q36,30 20,49Q4,30 20,19Z', '#6f8a4e'), L('M20,24V46M20,33L26,29M20,38L14,34', '#3f5529', 1.4)]],
  ['Katze', [F('M8,22L16,25H24L32,22V36Q31,47 20,47Q9,47 8,36Z', '#6b5b73'), F(kreisPfad(15, 34, 1.9) + kreisPfad(25, 34, 1.9), '#f6e27a'), F('M18,38H22L20,40.5Z', '#e8a0ae'), L('M11,40H6M29,40H34', '#cfc4d4', 1)]],
  ['Stern', [F('M20,18L24.4,28.4L35.5,29.3L27,36.6L29.7,47.5L20,41.6L10.3,47.5L13,36.6L4.5,29.3L15.6,28.4Z', '#e0b13a')]],
  ['Pilz', [F('M15,34H25L26,46Q20,49 14,46Z', '#f0e4cf', { stroke: '#cdbb9c' }), F('M5,35Q7,19 20,19Q33,19 35,35Q20,39 5,35Z', '#c2402f'), F(kreisPfad(14, 28, 2.2) + kreisPfad(23, 24.5, 2) + kreisPfad(28, 31, 2.2), '#fff')]],
  ['Wollknäuel', [F(kreisPfad(20, 34, 13), '#8468ab'), L('M9,29Q20,24 31,41M8,36Q19,30 27,45M14,23Q27,25 33,34M12,43Q15,30 28,24', '#d8cbea', 1.5), L('M30,43Q37,47 36,50', '#8468ab', 2)]],
  ['Mond', [F('M25,19A14,14 0 1 0 34,41A12,12 0 0 1 25,19Z', '#7f93c4'), F(kreisPfad(31, 27, 1.8), '#e0b13a')]],
];
export function markierer(nr, ringfarbe = '#c9974a') {
  const [name, teile] = ANHAENGER[nr % ANHAENGER.length];
  return sv('svg', { class: 'markierer', viewBox: '0 0 40 52', role: 'img', 'aria-label': `Maschenmarkierer ${name}` }, sv('circle', { cx: 20, cy: 10, r: 8, fill: 'none', stroke: ringfarbe, 'stroke-width': 2.6 }), teile.map(([t, e]) => sv(t, e)));
}
