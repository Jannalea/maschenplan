// Maschenplan – Oberfläche
import * as db from './daten.js';
import { pruefeAnleitung, planFuerGroesse, bauePrompt, istImpressum } from './format.js';
import * as fs from './fortschritt.js';
import { ALLGEMEIN, baueLexikon, findeKuerzel } from './glossar.js';
import { ANHAENGER, FORMEN, WOLLE, anhaengerNr, leererRing, markierer, zeichnung } from './zeichnung.js';
import { zeigeOriginal, oeffnePdf, fotosAusPdf, textAusPdf } from './original.js';
import { liesProbe, liesNadel, vergleiche } from './probe.js';
import { beispielAnlegen } from './beispiel.js';

const app = document.getElementById('app');

// ---------- kleine Helfer ----------

function h(tag, eig, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eig || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (['value', 'checked', 'open', 'disabled', 'selected'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kinder.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
  return e;
}
const knopf = (text, fn, klasse = '', eig = {}) => h('button', { type: 'button', class: `knopf ${klasse}`, onclick: fn, ...eig }, text);
const gehe = ziel => { location.hash = '#/' + ziel; };
const merker = {
  lies(k, sonst) { try { return localStorage.getItem('maschenplan-' + k) ?? sonst; } catch { return sonst; } },
  setze(k, v) { try { localStorage.setItem('maschenplan-' + k, v); } catch { /* ohne Speicher gilt es nur bis zum Neuladen */ } },
};

function melde(text, aktion) {
  const feld = document.getElementById('meldungen');
  const m = h('div', { class: 'meldung' + (aktion && !aktion.bleibt ? ' nur-hier' : '') }, h('span', {}, text));
  const weg = () => m.remove();
  if (aktion) m.append(knopf(aktion.text, () => { weg(); aktion.fn(); }, 'leise'));
  feld.replaceChildren(m);
  // In die oberste Ebene holen, damit die Meldung auch über offenen Fenstern steht
  if (feld.showPopover) { feld.popover = 'manual'; if (feld.matches(':popover-open')) feld.hidePopover(); feld.showPopover(); }
  if (!aktion?.bleibt) setTimeout(weg, aktion ? 6000 : 3500);
}

async function speichern(p) {
  try { await db.speichereProjekt(p); return true; } catch (e) {
    melde(e?.name === 'QuotaExceededError' ? 'Der Speicher ist voll. Lösche alte Projekte oder schaffe Platz auf dem Gerät.' : 'Speichern hat nicht geklappt. Lade die Seite neu und prüfe deine Stelle.');
    return false;
  }
}

/** Fenster von unten. inhalt(schliessen) liefert die Elemente. Ergebnis: Wert von schliessen(wert). */
function fenster(titel, inhalt) {
  return new Promise(ok => {
    let wert;
    const d = h('dialog', { class: 'blatt', 'aria-label': titel });
    const zu = w => { wert = w; d.close(); };
    d.append(h('div', { class: 'blatt-kopf' }, h('h2', {}, titel), knopf('✕', () => zu(), 'rund', { 'aria-label': 'Schließen' })), h('div', { class: 'blatt-inhalt' }, inhalt(zu)));
    d.addEventListener('click', e => { if (e.target === d && !d.querySelector('input,textarea')) zu(); });
    d.addEventListener('close', () => { d.remove(); ok(wert); });
    document.body.append(d);
    d.showModal();
  });
}
const frage = (titel, text, ja, gefahr) => fenster(titel, zu => [
  h('p', {}, text),
  h('div', { class: 'knopfreihe' }, knopf('Abbrechen', () => zu(false)), knopf(ja, () => zu(true), gefahr ? 'gefahr' : 'haupt')),
]);
const menue = (titel, punkte) => fenster(titel, zu => h('div', { class: 'menue' }, punkte.filter(Boolean).map(([text, fn, klasse]) =>
  knopf(text, () => { zu(); setTimeout(fn); }, `menuepunkt ${klasse || ''}`))));

function feld(name, wert, { mehrzeilig, zahl, hilfe, ...eig } = {}) {
  const ein = mehrzeilig ? h('textarea', { rows: 4, value: wert ?? '', ...eig }) : h('input', { type: 'text', inputmode: zahl ? 'numeric' : null, value: wert ?? '', ...eig });
  const l = h('label', { class: 'feld' }, h('span', {}, name), ein, hilfe && h('small', {}, hilfe));
  l.ein = ein;
  return l;
}
function schalter(name, an, fn) {
  const ein = h('input', { type: 'checkbox', checked: !!an, onchange: () => fn?.(ein.checked) });
  const l = h('label', { class: 'schalter' }, ein, h('span', {}, name));
  l.ein = ein;
  return l;
}
/** Zahl aus einem Eingabefeld: leer = null, ungültig = undefined (mit Hinweis) */
function leseZahl(f, min, fehlerFeld) {
  const t = f.ein.value.trim();
  if (!t) return null;
  const z = Number(t);
  if (!Number.isInteger(z) || z < min || z > 100000) {
    fehlerFeld.textContent = `„${f.firstChild.textContent}“ muss eine ganze Zahl ab ${min} sein.`;
    f.ein.focus();
    return undefined;
  }
  return z;
}

const balken = (stand, name, klasse = '') => h('div', { class: `balken ${klasse}`, role: 'progressbar', 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': stand.prozent },
  h('div', { class: 'balken-voll', style: `width:${stand.summe ? stand.fertig / stand.summe * 100 : 0}%` }));

const kopf = (titel, zurueck, ...rechts) => h('header', { class: 'kopf' },
  zurueck !== null && h('a', { class: 'knopf rund', href: '#/' + (zurueck || ''), 'aria-label': 'Zurück' }, '‹'),
  h('h1', {}, titel), rechts);

let bildUrls = [];
async function bildUrl(id) {
  const d = await db.holeDatei(id);
  if (!d) return null;
  const u = URL.createObjectURL(new Blob([d.daten], { type: d.typ }));
  bildUrls.push(u);
  return u;
}

// ---------- Dateien ----------

function ladeBild(datei) {
  return new Promise((ok, fehler) => {
    const u = URL.createObjectURL(datei), b = new Image();
    b.onload = () => { URL.revokeObjectURL(u); ok(b); };
    b.onerror = () => { URL.revokeObjectURL(u); fehler(new Error('Bild nicht lesbar')); };
    b.src = u;
  });
}
async function fotoVerkleinern(datei) {
  const b = await ladeBild(datei);
  const f = Math.min(1, 900 / Math.max(b.naturalWidth || 900, b.naturalHeight || 900));
  const c = h('canvas');
  c.width = Math.max(1, Math.round((b.naturalWidth || 900) * f)); c.height = Math.max(1, Math.round((b.naturalHeight || 900) * f));
  const z = c.getContext('2d');
  z.fillStyle = '#fff'; z.fillRect(0, 0, c.width, c.height);
  z.drawImage(b, 0, 0, c.width, c.height);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85));
  return blob.arrayBuffer();
}
async function setzeFoto(p, datei) {
  let daten;
  try { daten = await fotoVerkleinern(datei); } catch { melde('Dieses Foto kann der Browser nicht lesen. Nimm bitte ein JPG oder PNG.'); return false; }
  const id = db.neueId(), alt = p.fotoId;
  await db.speichereDatei({ id, projektId: p.id, name: 'Foto', typ: 'image/jpeg', daten });
  p.fotoId = id;
  if (!await speichern(p)) return false;
  if (alt) await db.loescheDatei(alt);
  return true;
}
/** Alle Fotos aus den PDFs des Projekts, das beste zuerst */
async function fotosAusAnleitung(p) {
  const l = [];
  for (const d of p.dateien.filter(x => x.typ === 'application/pdf')) {
    try { const f = await db.holeDatei(d.id); if (f) l.push(...await fotosAusPdf(f.daten)); } catch (e) { console.warn('Kein Foto lesbar', e); }
  }
  return l;
}
async function fotoAuswaehlen(p) {
  melde('Ich suche Fotos in der Anleitung …');
  const fotos = await fotosAusAnleitung(p);
  if (!fotos.length) { melde('In der Anleitung ist kein Foto, das ich herauslösen kann.'); return; }
  const urls = fotos.map(f => URL.createObjectURL(f));
  const i = await fenster('Welches Foto?', zu => h('div', { class: 'fotowahl' }, urls.map((u, k) => h('button', { type: 'button', 'aria-label': `Foto ${k + 1}`, onclick: () => zu(k) }, h('img', { src: u, alt: '' })))));
  urls.forEach(u => URL.revokeObjectURL(u));
  if (i !== undefined && await setzeFoto(p, fotos[i])) melde('Foto gespeichert.');
}
/** Zeitpunkt in Alltagssprache */
function wann(zeit) {
  const d = new Date(zeit), min = Math.floor((Date.now() - zeit) / 60000);
  const uhr = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
  if (min < 1) return `gerade eben, ${uhr}`;
  if (min < 60) return `vor ${min} Min., ${uhr}`;
  const tag = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const tage = Math.round((tag(new Date()) - tag(d)) / 86400000);
  if (tage === 0) return `heute, ${uhr}`;
  if (tage === 1) return `gestern, ${uhr}`;
  return `${d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })}, ${uhr}`;
}
const zuletztZeile = p => {
  const l = fs.zuletztAbgehakt(p);
  return l && h('p', { class: 'zuletzt' }, 'Zuletzt abgehakt: ', h('strong', {}, l.text), ' · ', h('time', { 'data-zeit': l.zeit }, wann(l.zeit)));
};
setInterval(() => document.querySelectorAll('time[data-zeit]').forEach(t => { t.textContent = wann(Number(t.dataset.zeit)); }), 20000);

/** Original-Dateien prüfen und speichern. Gibt Fehlertexte zurück. */
async function dateienHinzufuegen(p, dateien) {
  const fehler = [];
  for (const d of dateien) {
    const endung = d.name.toLowerCase().split('.').pop();
    const istPdf = d.type === 'application/pdf' || endung === 'pdf';
    try {
      if (d.type === 'text/plain' || endung === 'txt') {
        p.quelltext = [p.quelltext, await d.text()].filter(Boolean).join('\n\n');
        continue;
      }
      const daten = await d.arrayBuffer();
      if (istPdf) {
        try { (await oeffnePdf(daten)).destroy(); } catch (e) {
          fehler.push(e?.name === 'PasswordException' ? `„${d.name}“ ist mit einem Passwort geschützt.` : `„${d.name}“ ist kein lesbares PDF.`);
          continue;
        }
      } else {
        try { await ladeBild(d); } catch { fehler.push(`„${d.name}“ kann ich nicht anzeigen. Möglich sind PDF, JPG, PNG und Textdateien.`); continue; }
      }
      const id = db.neueId(), typ = istPdf ? 'application/pdf' : d.type || 'image/jpeg';
      await db.speichereDatei({ id, projektId: p.id, name: d.name, typ, daten });
      p.dateien.push({ id, name: d.name, typ });
    } catch { fehler.push(`„${d.name}“ konnte nicht gespeichert werden. Ist der Speicher voll?`); }
  }
  return fehler;
}
const dateiwahl = (text, eig, fn) => {
  const ein = h('input', { type: 'file', class: 'versteckt', ...eig, onchange: async () => { const l = [...ein.files]; ein.value = ''; if (l.length) await fn(l); } });
  return h('label', { class: 'knopf' }, text, ein);
};
const ORIGINAL_ARTEN = '.pdf,application/pdf,image/jpeg,image/png,image/webp,.txt,text/plain';

function herunterladen(blob, name) {
  const u = URL.createObjectURL(blob);
  const a = h('a', { href: u, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
async function teilenOderLaden(datei) {
  if (navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  herunterladen(datei, datei.name);
}

// ---------- Bildschirm an lassen ----------

const wach = {
  sperre: null, gewuenscht: false,
  kann: 'wakeLock' in navigator,
  async an() {
    this.gewuenscht = true;
    if (!this.kann || this.sperre || document.visibilityState !== 'visible') return;
    try {
      const s = await navigator.wakeLock.request('screen');
      if (!this.gewuenscht) return s.release();
      this.sperre = s;
      s.addEventListener('release', () => { if (this.sperre === s) this.sperre = null; });
    } catch { /* z. B. im Energiesparmodus nicht erlaubt; wird beim nächsten Tippen erneut versucht */ }
  },
  aus() { this.gewuenscht = false; this.sperre?.release(); this.sperre = null; },
};
const bildschirmAn = () => merker.lies('bildschirm', 'an') === 'an';

// ---------- Abkürzungen ----------

function zeigeKuerzel(a) {
  const quelle = { anleitung: 'Aus deiner Anleitung', allgemein: 'Von Claude ergänzt, steht nicht in deiner Anleitung', app: 'Aus dem allgemeinen Glossar' }[a.quelle];
  return fenster(a.kuerzel, () => [
    a.bedeutung && a.bedeutung !== a.kuerzel && h('p', { class: 'gross' }, a.bedeutung),
    a.ausfuehrung && h('p', {}, a.ausfuehrung),
    h('p', { class: 'klein' }, quelle),
    a.pruefen && pruefHinweis(a.pruefenGrund),
    !a.ausfuehrung && a.allgemein && h('div', { class: 'kasten' }, h('p', { class: 'klein' }, 'Übliche Ausführung laut allgemeinem Glossar. Deine Anleitung beschreibt sie nicht:'), h('p', {}, a.allgemein.ausfuehrung)),
  ]);
}
function mitKuerzeln(text, lexikon) {
  return findeKuerzel(text || '', lexikon).map(t => t.eintrag
    ? h('span', { role: 'button', tabindex: 0, class: 'abk', onclick: () => zeigeKuerzel(t.eintrag), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zeigeKuerzel(t.eintrag); } } }, t.text) : t.text);
}
const pruefHinweis = grund => h('p', { class: 'pruefen' }, h('strong', {}, 'Bitte prüfen'), grund ? ': ' + grund : '');

// ---------- Seiten ----------

const seiten = {};
let lauf = 0;
let letzterOrt = '';
let sichtbaresProjekt = null; // Projekt in der Strickansicht, für das Auffrischen nach App-Wechsel

async function zeigeSeite() {
  const nr = ++lauf;
  const [name = '', id] = location.hash.replace(/^#\/?/, '').split('/');
  document.querySelectorAll('dialog').forEach(d => d.close());
  if (location.hash !== letzterOrt) document.querySelector('.meldung.nur-hier')?.remove();
  document.querySelector('.regen')?.remove();
  letzterOrt = location.hash;
  sichtbaresProjekt = null;
  if (name !== 'stricken') wach.aus();
  const alteUrls = bildUrls;
  bildUrls = [];
  let inhalt;
  try {
    const seite = seiten[name || 'start'] || seiten.start;
    let p;
    if (id) {
      p = await db.holeProjekt(id);
      if (!p) { gehe(''); return; }
      if (p.plan) for (const [k] of LISTEN) p.plan[k] = p.plan[k].filter(e => !istImpressum(e.text));
    } else if (seite.brauchtProjekt) { gehe(''); return; }
    inhalt = await seite(p);
  } catch (e) {
    console.error(e);
    inhalt = [kopf('Maschenplan', null), h('main', {}, h('p', { class: 'fehler' }, 'Der Speicher des Browsers lässt sich nicht öffnen. Im privaten Modus kann Maschenplan nichts speichern. Öffne die Seite in einem normalen Fenster und lade sie neu.'))];
  }
  if (nr !== lauf || !inhalt) return;
  app.className = 'seite-' + (name || 'start');
  app.replaceChildren(...[inhalt].flat(Infinity).filter(Boolean));
  alteUrls.forEach(u => URL.revokeObjectURL(u));
  window.scrollTo(0, 0);
}
const neuZeichnen = async () => { const y = scrollY; await zeigeSeite(); scrollTo(0, y); };

const zielFuer = p => (!p.vorlage && !p.plan ? 'einlesen/' : !p.plan ? 'groesse/' : !p.gestartet ? (p.vorlage ? 'pruefen/' : 'alles/') : 'stricken/') + p.id;

// ----- Startseite -----

let zeigeArchiv = false;
seiten.start = async () => {
  const alle = (await db.alleProjekte()).sort((a, b) => b.geaendert - a.geaendert);
  const archiv = alle.filter(p => p.archiviert), aktiv = alle.filter(p => !p.archiviert);
  if (!archiv.length) zeigeArchiv = false;
  const sammlung = alle.filter(p => p.plan && p.gestartet).flatMap(verdient);
  const karten = await Promise.all((zeigeArchiv ? archiv : aktiv).map(projektkarte));
  return [
    h('header', { class: 'kopf' }, h('h1', { class: 'marke' }, 'Maschenplan'),
      h('a', { class: 'knopf rund', href: '#/einstellungen', 'aria-label': 'Einstellungen' }, '⚙')),
    h('main', {},
      archiv.length > 0 && h('div', { class: 'umschalter', role: 'group', 'aria-label': 'Projekte filtern' },
        knopf(`Aktiv (${aktiv.length})`, () => { zeigeArchiv = false; zeigeSeite(); }, '', { 'aria-pressed': String(!zeigeArchiv) }),
        knopf(`Archiv (${archiv.length})`, () => { zeigeArchiv = true; zeigeSeite(); }, '', { 'aria-pressed': String(zeigeArchiv) })),
      karten.length ? h('ul', { class: 'karten' }, karten) : h('p', { class: 'leer' }, 'Noch kein Projekt. Lege dein erstes an, zum Beispiel mit einem PDF oder einem Foto der Anleitung.'),
      !zeigeArchiv && h('a', { class: 'knopf haupt breit', href: '#/neu' }, 'Neues Projekt'),
      sammlung.length > 0 && h('section', { class: 'block' }, h('h2', {}, `Deine Maschenmarkierer (${sammlung.length})`), h('div', { class: 'nadelreihe' }, sammlung.map(x => markierer(x))), h('p', { class: 'klein' }, 'Für jedes fertige Teil kommt einer dazu. Fertige Projekte lieber ins Archiv legen als löschen, dann bleiben sie hier.'))),
  ];
};

async function projektkarte(p) {
  const url = p.fotoId && await bildUrl(p.fotoId);
  let zeile, knopfText, stand = { prozent: 0, fertig: 0, summe: 1 };
  if (p.gestartet) {
    stand = fs.gesamtStand(p);
    const s = fs.aktuellerSchritt(p);
    const a = s && p.plan.abschnitte.find(x => x.schritte.includes(s));
    zeile = s ? [a.name, fs.positionsText(s, fs.standVon(p, s.id).n)].filter(Boolean).join(' · ') : 'Fertig gestrickt';
    knopfText = s ? (stand.fertig || Object.keys(p.fortschritt.stand).length ? 'Weiterstricken' : 'Losstricken') : 'Ansehen';
  } else if (p.plan) { zeile = 'Zerlegung prüfen, dann geht es los'; knopfText = 'Prüfen'; }
  else if (p.vorlage) { zeile = 'Es fehlt noch deine Größe'; knopfText = 'Größe wählen'; }
  else { zeile = 'Anleitung noch nicht eingelesen'; knopfText = 'Anleitung einlesen'; }
  return h('li', { class: 'karte' },
    h('div', { class: 'karte-oben' },
      url ? h('img', { class: 'foto', src: url, alt: '' }) : h('div', { class: 'foto ohne', 'aria-hidden': 'true' }),
      h('div', { class: 'karte-text' },
        h('h2', {}, p.name),
        p.plan && p.vorlage?.groessen.length > 1 && h('p', { class: 'klein' }, 'Größe ' + p.plan.groesse),
        h('p', {}, zeile),
        p.gestartet && zuletztZeile(p)),
      knopf('⋯', () => projektmenue(p), 'rund', { 'aria-label': `Menü für ${p.name}` })),
    p.gestartet && zeichne(p),
    p.gestartet && h('div', { class: 'karte-balken' }, balken(stand, 'Fortschritt'), h('span', {}, stand.prozent + ' %')),
    h('a', { class: 'knopf haupt breit', href: '#/' + zielFuer(p) }, knopfText));
}

function projektmenue(p) {
  return menue(p.name, [
    ['Name, Foto und Dateien', () => projektBearbeiten(p)],
    p.archiviert ? ['Aus dem Archiv holen', () => archivieren(p, false)] : ['Archivieren', () => archivieren(p, true)],
    ['Löschen', () => projektLoeschen(p), 'gefahrtext'],
  ]);
}
async function archivieren(p, ja) {
  p.archiviert = ja;
  await speichern(p);
  melde(ja ? 'Ins Archiv gelegt.' : 'Wieder bei den aktiven Projekten.');
  zeigeSeite();
}
async function projektLoeschen(p) {
  if (!await frage('Projekt löschen?', `„${p.name}“ wird mit Anleitung, Fortschritt und Notizen endgültig gelöscht. Das lässt sich nicht rückgängig machen.`, 'Endgültig löschen', true)) return;
  await db.loescheProjekt(p.id);
  melde('Projekt gelöscht.');
  zeigeSeite();
}
async function projektBearbeiten(p) {
  const ort = location.hash;
  await fenster('Name, Foto und Dateien', zu => {
    const name = feld('Name', p.name);
    const liste = h('div', {});
    const fehler = h('p', { class: 'fehler', role: 'alert' });
    const zeichne = () => liste.replaceChildren(...p.dateien.map(d => h('div', { class: 'zeile' }, h('span', {}, d.name),
      knopf('Entfernen', async () => {
        if (!confirm(`„${d.name}“ aus dem Projekt entfernen?`)) return;
        p.dateien = p.dateien.filter(x => x !== d);
        if (await speichern(p)) await db.loescheDatei(d.id);
        zeichne();
      }, 'leise'))));
    zeichne();
    const text = feld('Text der Anleitung', p.quelltext, { mehrzeilig: true });
    return [
      name,
      h('div', { class: 'knopfreihe' },
        dateiwahl(p.fotoId ? 'Foto ersetzen' : 'Foto hinzufügen', { accept: 'image/*' }, async ([d]) => { if (await setzeFoto(p, d)) melde('Foto gespeichert.'); }),
        p.dateien.some(d => d.typ === 'application/pdf') && knopf('Foto aus der Anleitung', () => fotoAuswaehlen(p)),
        p.fotoId && knopf('Foto entfernen', async e => { const id = p.fotoId; e.target.remove(); p.fotoId = null; if (await speichern(p)) await db.loescheDatei(id); })),
      h('h3', {}, 'Original-Dateien'), liste,
      dateiwahl('PDF oder Fotos hinzufügen', { accept: ORIGINAL_ARTEN, multiple: true }, async l => {
        p.quelltext = text.ein.value;
        fehler.textContent = (await dateienHinzufuegen(p, l)).join(' ');
        text.ein.value = p.quelltext;
        await speichern(p);
        zeichne();
      }),
      fehler, text,
      knopf('Speichern', async () => {
        if (!name.ein.value.trim()) { fehler.textContent = 'Das Projekt braucht einen Namen.'; name.ein.focus(); return; }
        if (p.name !== name.ein.value.trim()) p.nameAutomatisch = false;
        p.name = name.ein.value.trim(); p.quelltext = text.ein.value.trim();
        if (await speichern(p)) zu();
      }, 'haupt breit'),
    ];
  });
  if (location.hash === ort) neuZeichnen();
}

// ----- Neues Projekt -----

/** Vorläufiger Name, bis Claude den richtigen aus der Anleitung liefert */
function vorlaeufigerName(dateien, text) {
  const datei = (dateien[0]?.name || '').replace(/\.[^.]+$/, '').replace(/[_+]+|-(?=\S)/g, ' ').replace(/\s+/g, ' ').trim();
  const nichtssagend = !/\p{L}{3}/u.test(datei) || /^(img|image|dsc|scan|foto|photo|dokument|document|download|unbenannt|untitled|bildschirmfoto|screenshot|whatsapp)\b/i.test(datei);
  const zeile = text.split('\n').map(z => z.trim()).find(Boolean) || '';
  return ((!nichtssagend && datei) || zeile || 'Neue Anleitung').slice(0, 60);
}

seiten.neu = async () => {
  const name = feld('Name des Projekts (freiwillig)', '', { placeholder: 'Kommt sonst aus der Anleitung', autocomplete: 'off' });
  const text = feld('Oder Text einfügen', '', { mehrzeilig: true, hilfe: 'Zum Beispiel von einer Internetseite kopiert.' });
  const liste = h('ul', { class: 'dateiliste' });
  const fehler = h('div', { class: 'fehler', role: 'alert' });
  let foto = null, dateien = [];
  const zeichne = () => liste.replaceChildren(...dateien.map((d, i) => h('li', { class: 'zeile' }, h('span', {}, d.name), knopf('Entfernen', () => { dateien.splice(i, 1); zeichne(); }, 'leise'))));
  const fotoName = h('span', { class: 'klein' });
  let laeuft = false;
  const anlegen = async selbst => {
    if (laeuft) return;
    fehler.replaceChildren();
    if (selbst && !name.ein.value.trim()) { fehler.append('Gib deinem Projekt einen Namen.'); name.ein.focus(); return; }
    if (!selbst && !dateien.length && !text.ein.value.trim()) { fehler.append('Wähle ein PDF oder Foto aus, oder füge den Text der Anleitung ein.'); return; }
    laeuft = true;
    const eigenerName = name.ein.value.trim();
    const p = db.neuesProjekt({ name: eigenerName || vorlaeufigerName(dateien, text.ein.value), nameAutomatisch: !eigenerName, quelltext: text.ein.value.trim() });
    const probleme = await dateienHinzufuegen(p, dateien);
    if (probleme.length) {
      await db.loescheProjekt(p.id);
      fehler.append(...probleme.map(x => h('p', {}, x)));
      laeuft = false;
      return;
    }
    if (selbst) {
      p.plan = { groesse: '', material: [], nadeln: [], maschenprobe: [], hinweise: [], abkuerzungen: [], abschnitte: [{ id: db.neueId(), name: 'Teil 1', schritte: [] }] };
    }
    if (!await speichern(p)) { laeuft = false; return; }
    if (foto) await setzeFoto(p, foto);
    else if (p.dateien.some(d => d.typ === 'application/pdf')) {
      melde('Ich suche ein Foto in der Anleitung …');
      const [bestes] = await fotosAusAnleitung(p);
      if (bestes && await setzeFoto(p, bestes)) melde('Foto aus der Anleitung übernommen.');
      else document.getElementById('meldungen').replaceChildren();
    }
    navigator.storage?.persist?.();
    location.replace('#/' + zielFuer(p));
  };
  return [
    kopf('Neues Projekt', ''),
    h('main', {},
      h('h2', {}, 'Anleitung'),
      h('div', { class: 'knopfreihe' },
        dateiwahl('PDF oder Bilder wählen', { accept: ORIGINAL_ARTEN, multiple: true }, l => { dateien.push(...l); zeichne(); }),
        dateiwahl('Foto aufnehmen', { accept: 'image/*', capture: 'environment' }, l => { dateien.push(...l); zeichne(); })),
      liste, text,
      h('h2', {}, 'Name und Foto'), name,
      h('div', { class: 'zeile' }, dateiwahl('Eigenes Foto (freiwillig)', { accept: 'image/*' }, async ([d]) => { foto = d; fotoName.textContent = d.name; }), fotoName),
      h('p', { class: 'klein' }, 'Ohne eigenes Foto nehme ich eines aus dem PDF, wenn dort eines ist.'),
      fehler,
      knopf('Weiter', () => anlegen(false), 'haupt breit'),
      knopf('Aufgaben lieber selbst eintippen', () => anlegen(true), 'leise breit')),
  ];
};

// ----- Einlesen über den Claude-Chat -----

/** Text der Anleitung für den Prompt. anhaengen = Dateien, die Claude nur als Bild lesen kann */
async function anleitungstext(p) {
  const teile = [p.quelltext], anhaengen = [];
  let seite = 0, ausPdf = false, neu = false;
  for (const d of p.dateien) {
    if (d.typ !== 'application/pdf') { seite++; anhaengen.push(d); continue; }
    if (!d.seiten) {
      try { d.seiten = await textAusPdf((await db.holeDatei(d.id)).daten); neu = true; } catch (e) { console.warn('PDF-Text nicht lesbar', e); anhaengen.push(d); continue; }
    }
    // Fast kein Text: vermutlich eingescannt
    if (d.seiten.join('').length < 40 * d.seiten.length) { anhaengen.push(d); seite += d.seiten.length; continue; }
    ausPdf = true;
    for (const t of d.seiten) teile.push(`=== Seite ${++seite} ===\n${t}`);
  }
  if (neu) await speichern(p);
  return { text: teile.filter(Boolean).join('\n\n'), anhaengen, ausPdf };
}

const CLAUDE = 'https://claude.ai/new';
async function kopieren(text, ok) {
  try { await navigator.clipboard.writeText(text); if (ok) melde(ok); return true; } catch {
    const t = h('textarea', { value: text, readonly: true });
    ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(t); t.select();
    const geklappt = document.execCommand('copy'); t.remove();
    if (!geklappt) melde('Kopieren hat nicht geklappt.'); else if (ok) melde(ok);
    return geklappt;
  }
}
/** Kopiert den Text, wird grün und wechselt nach 2,5 Sekunden zu Claude */
function claudeKnopf(text) {
  const k = knopf('Kopieren und Claude öffnen', async () => {
    if (k.classList.contains('kopiert') || !await kopieren(text())) return;
    const nr = lauf;
    k.classList.add('kopiert');
    k.textContent = '✓ Kopiert, Claude öffnet sich …';
    navigator.vibrate?.(20);
    setTimeout(() => {
      k.classList.remove('kopiert');
      k.textContent = 'Kopieren und Claude öffnen';
      if (nr === lauf && k.isConnected && document.visibilityState === 'visible') location.href = CLAUDE;
    }, 2500);
  }, 'haupt breit');
  return k;
}

/** Frage zu einer Aufgabe. Claude bekommt alles mit, was es zum Antworten braucht. */
function frageClaude(p, s) {
  const teil = p.plan.abschnitte.find(a => a.schritte.includes(s)), n = fs.standVon(p, s.id).n, dran = s === fs.aktuellerSchritt(p);
  const jetzt = dran ? fs.detailsFuer(s, n) : [];
  const bezug = [s.was, s.wie, s.original, ...s.reihenDetails.map(d => d.text)].join(' ');
  const woerter = new Set(bezug.split(/[^\p{L}\p{N}]+/u));
  const kuerzel = p.plan.abkuerzungen.filter(a => woerter.has(a.kuerzel) || (/[^\p{L}\p{N}]/u.test(a.kuerzel) && bezug.includes(a.kuerzel)));
  const text = frage => [
    `Ich stricke „${p.name}“${p.plan.groesse && p.vorlage?.groessen.length > 1 ? `, Größe ${p.plan.groesse}` : ''} und verstehe eine Stelle nicht.`,
    `Meine Frage: ${frage || 'Bitte erkläre mir diese Aufgabe ganz einfach.'}`,
    [`Teil: ${teil.name}`, `Aufgabe: ${s.titel}`, s.was, s.wie, kurzinfo(s) && `Umfang: ${kurzinfo(s)}`,
      dran && fs.positionsText(s, n) && `Ich bin gerade bei: ${fs.positionsText(s, n)}`, ...jetzt.map(d => `In dieser ${s.einheit || 'Reihe'}: ${d.text}`)].filter(Boolean).join('\n'),
    s.original && `So steht es in der Anleitung (dort eventuell mit mehreren Größen):\n${s.original}`,
    kuerzel.length && `Abkürzungen: ${kuerzel.map(a => `${a.kuerzel} = ${a.bedeutung}`).join(', ')}`,
    p.plan.nadeln.length && `Nadeln: ${p.plan.nadeln.map(x => x.text).join(', ')}`,
    'Antworte auf Deutsch, kurz und in einfachen Worten, Handgriff für Handgriff. Erfinde nichts. Wenn dir eine Angabe aus der Anleitung fehlt, frag mich danach.',
  ].filter(Boolean).join('\n\n');
  return fenster('Claude fragen', () => {
    const f = feld(`Was ist bei „${s.titel}“ unklar?`, '', { mehrzeilig: true, placeholder: 'z. B. Wie stricke ich 2 Maschen rechts zusammen?' });
    return [f, claudeKnopf(() => text(f.ein.value.trim())),
      h('p', { class: 'klein' }, 'Kopiert werden deine Frage und die Angaben zu dieser Aufgabe. Füge sie bei Claude ins Textfeld ein. Lässt du das Feld leer, erklärt Claude dir die ganze Aufgabe.')];
  });
}

seiten.einlesen = async p => {
  const { text: volltext, anhaengen, ausPdf } = await anleitungstext(p);
  const prompt = bauePrompt(volltext, anhaengen.length > 0, ausPdf);
  const kopierknopf = claudeKnopf(() => prompt);
  const eingabe = h('textarea', { id: 'json', rows: 8, spellcheck: 'false', autocapitalize: 'off', placeholder: 'Antwort von Claude hier einfügen', value: p.eingabe || '' });
  eingabe.addEventListener('input', () => { p.eingabe = eingabe.value; speichern(p); });
  const fehler = h('div', { role: 'alert' });
  const pruefen = async () => {
    const e = pruefeAnleitung(eingabe.value);
    fehler.replaceChildren();
    if (e.fehler.length) {
      const bericht = 'Dein JSON für die App Maschenplan enthält Fehler. Bitte korrigiere sie und gib das vollständige JSON noch einmal in einem Code-Block aus. Erfinde dabei nichts.\n\n' + e.fehler.map(x => '- ' + x).join('\n');
      fehler.append(h('div', { class: 'fehlerkasten' },
        h('h3', {}, e.fehler.length === 1 ? 'Das passt noch nicht' : `${e.fehler.length} Stellen passen noch nicht`),
        h('ul', {}, e.fehler.slice(0, 12).map(x => h('li', {}, x))),
        e.fehler.length > 12 && h('p', {}, `… und ${e.fehler.length - 12} weitere.`),
        eingabe.value.trim() && h('p', {}, 'Du musst das nicht selbst reparieren: Kopiere die Fehlerliste, füge sie im selben Chat ein und hole dir die korrigierte Antwort.'),
        eingabe.value.trim() && knopf('Fehlerliste für Claude kopieren', () => kopieren(bericht, 'Fehlerliste kopiert.'))));
      fehler.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (p.plan && !await frage('Anleitung ersetzen?', 'Dein bisheriger Fortschritt, deine Korrekturen und die Notizen zu diesem Projekt werden dabei gelöscht.', 'Ersetzen', true)) return;
    Object.assign(p, { vorlage: e.vorlage, plan: null, plaene: {}, groesse: null, gestartet: false, fortschritt: { aktuell: null, stand: {} }, undo: [], notizen: {}, eingabe: '', probe: null });
    if (p.nameAutomatisch && e.vorlage.name) p.name = e.vorlage.name;
    if (e.vorlage.groessen.length === 1) groesseSetzen(p, 0);
    if (await speichern(p)) location.replace('#/' + zielFuer(p));
  };
  return [
    kopf('Anleitung einlesen', p.plan ? 'pruefen/' + p.id : ''),
    h('main', {},
      h('p', {}, 'Claude zerlegt deine Anleitung in einzelne Aufgaben. Das machst du im normalen Claude-Chat, einen besonderen Schlüssel brauchst du nicht.'),
      h('section', { class: 'anleitungsschritt' }, h('h2', {}, '1. An Claude geben'),
        h('p', {}, volltext ? 'Deine Anleitung und der Auftrag für Claude werden zusammen kopiert. Danach öffnet sich Claude.' : 'Der Auftrag für Claude wird kopiert. Danach öffnet sich Claude.'),
        kopierknopf,
        h('p', {}, 'Tippe dort lange ins Textfeld, wähle „Einsetzen“ und sende ab. Bei langen Anleitungen dauert die Antwort ein paar Minuten.'),
        anhaengen.length > 0 && h('div', { class: 'kasten' }, h('p', {}, 'Diese Dateien enthalten nur Bilder. Hänge sie im Chat zusätzlich an. Hast du sie nicht griffbereit, speichere sie vorher hier:'),
          anhaengen.map(d => knopf(d.name, async () => { const f = await db.holeDatei(d.id); if (f) teilenOderLaden(new File([f.daten], f.name, { type: f.typ })); }))),
        h('details', {}, h('summary', {}, 'Text ansehen'), h('pre', { class: 'prompt' }, prompt)),
        h('a', { class: 'knopf leise links', href: CLAUDE, target: '_blank', rel: 'noopener noreferrer' }, 'Claude ohne Kopieren öffnen')),
      h('section', { class: 'anleitungsschritt' }, h('h2', {}, h('label', { for: 'json' }, '2. Antwort hier einfügen')),
        h('p', {}, 'Kopiere den ganzen Code-Block aus der Antwort.'),
        navigator.clipboard?.readText && knopf('Kopierte Antwort einfügen', async () => {
          try { eingabe.value = await navigator.clipboard.readText(); eingabe.dispatchEvent(new Event('input')); } catch { melde('Das hat nicht geklappt. Tippe lange ins Feld und wähle „Einsetzen“.'); eingabe.focus(); }
        }, 'breit'),
        eingabe,
        dateiwahl('Oder als Datei wählen', { accept: '.json,.txt,application/json,text/plain' }, async ([d]) => { eingabe.value = await d.text(); eingabe.dispatchEvent(new Event('input')); }),
        fehler,
        knopf('Prüfen und übernehmen', pruefen, 'haupt breit'))),
  ];
};
seiten.einlesen.brauchtProjekt = true;

// ----- Größe -----

/** Neue Pläne bekommen höchstens 8 Teile */
function neuerPlan(vorlage, i) {
  const plan = planFuerGroesse(vorlage, i);
  plan.abschnitte = fs.zusammenlegen(plan.abschnitte);
  return plan;
}

function groesseSetzen(p, i) {
  if (p.groesse !== null && p.plan) p.plaene[p.groesse] = p.plan;
  p.groesse = i;
  p.plan = p.plaene[i] || neuerPlan(p.vorlage, i);
  p.fortschritt = fs.leererFortschritt(p.plan);
  p.undo = [];
}
const masse = (p, i) => String(p.vorlage?.groessenMasse?.[i] || '');
async function masseBearbeiten(p) {
  await fenster('Maße der Größen', zu => {
    const felder = p.vorlage.groessen.map((g, i) => feld(`Größe ${g}`, masse(p, i), { placeholder: 'z. B. Höhe 55 cm (geblockt)' }));
    return [felder, knopf('Speichern', async () => {
      p.vorlage.groessenMasse = felder.map(f => f.ein.value.trim());
      if (await speichern(p)) zu();
    }, 'haupt breit')];
  });
  neuZeichnen();
}
seiten.groesse = async p => {
  if (!p.vorlage) { gehe(zielFuer(p)); return null; }
  return [
    kopf('Welche Größe strickst du?', p.gestartet ? 'stricken/' + p.id : p.plan ? 'pruefen/' + p.id : ''),
    h('main', {},
      h('p', {}, 'Ab jetzt siehst du nur noch die Zahlen für diese Größe.'),
      h('div', { class: 'groessen' }, p.vorlage.groessen.map((g, i) => knopf([h('span', {}, g), masse(p, i) && h('span', { class: 'masse' }, masse(p, i))], async () => {
        if (i === p.groesse) { gehe(zielFuer(p)); return; }
        const angefangen = Object.keys(p.fortschritt.stand).length > 0;
        if (angefangen && !await frage('Größe wechseln?', `Du beginnst mit Größe ${g} wieder von vorne. Dein bisheriger Fortschritt wird zurückgesetzt. Notizen bleiben.`, 'Wechseln', true)) return;
        groesseSetzen(p, i);
        p.gestartet = false;
        if (await speichern(p)) location.replace('#/pruefen/' + p.id);
      }, 'groesse', { 'aria-pressed': p.groesse === null ? null : String(i === p.groesse) }))),
      !p.vorlage.groessen.some((g, i) => masse(p, i)) && h('p', { class: 'klein' }, 'Zu den Größen sind keine Maße gespeichert. Du kannst sie aus dem Original nachtragen.'),
      h('div', { class: 'knopfreihe werkzeuge' }, knopf('Original ansehen', () => zeigeOriginal(p)), knopf('Maße eintragen', () => masseBearbeiten(p)))),
  ];
};
seiten.groesse.brauchtProjekt = true;

// ----- Prüfansicht -----

const LISTEN = [['material', 'Material'], ['nadeln', 'Nadeln'], ['maschenprobe', 'Maschenprobe'], ['hinweise', 'Hinweise']];
const offenePruefungen = plan => [...LISTEN.flatMap(([k]) => plan[k]), ...plan.abkuerzungen, ...fs.alleSchritte(plan)].filter(x => x.pruefen).length;

function kurzinfo(s) {
  const z = fs.zaehlung(s), e = s.einheit || 'Reihe', mehr = n => `${n} ${n === 1 ? e : e + 'n'}`;
  const t = [];
  if (z.offen) t.push(`stricken, bis ${s.bisMass}`, s.reihen > 1 && `Muster über ${mehr(s.reihen)}`);
  else {
    if (s.reihen) t.push(z.wdh > 1 ? `${mehr(s.reihen)} × ${z.wdh} = ${mehr(z.gesamt)}` : mehr(s.reihen));
    else if (z.wdh > 1) t.push(`${z.wdh}-mal`);
    if (s.bisMass) t.push(`bis ${s.bisMass}`);
  }
  if (s.maschenDanach !== null) t.push(`danach ${maschen(s.maschenDanach)}${s.maschenBerechnet ? ' (berechnet)' : ''}`);
  return t.filter(Boolean).join(' · ');
}
const maschen = n => `${n} ${n === 1 ? 'Masche' : 'Maschen'}`;
const detailName = (s, d) => `${s.einheit || 'Reihe'} ${d.reihe}${d.wiederholung ? `, Wiederholung ${d.wiederholung}` : s.wiederholungen > 1 ? ' (jedes Mal)' : ''}`;

async function losstricken(p) {
  const plan = p.plan, offen = offenePruefungen(plan);
  if (!fs.alleSchritte(plan).length) { melde('Es gibt noch keine Aufgabe. Lege mit „+ Aufgabe“ eine an.'); return; }
  if (!p.gestartet && offen && !await frage('Trotzdem loslegen?', `${offen === 1 ? 'Eine Stelle ist' : offen + ' Stellen sind'} noch unklar. Bei den betroffenen Aufgaben erscheint der Hinweis beim Stricken noch einmal.`, 'Losstricken')) return;
  plan.abschnitte = plan.abschnitte.filter(a => a.schritte.length);
  p.gestartet = true;
  fs.abgleichen(p);
  if (await speichern(p)) location.replace('#/stricken/' + p.id);
}

// Kurze Prüfung: höchstens 10 Punkte, nur das Wichtigste und unklare Stellen
const HOECHSTENS = 10;
seiten.pruefen = async p => {
  if (!p.plan) { gehe(zielFuer(p)); return null; }
  const plan = p.plan;
  const aendern = async () => { fs.abgleichen(p); if (await speichern(p)) await neuZeichnen(); };
  const punkt = (titel, inhalt, ...knoepfe) => h('li', { class: 'pruefpunkt' }, h('h3', {}, titel), inhalt, h('div', { class: 'knopfreihe' }, knoepfe));
  const punkte = [];
  if (p.vorlage?.groessen.length > 1) punkte.push(punkt('Größe', h('p', {}, plan.groesse, masse(p, p.groesse) && `: ${masse(p, p.groesse)}`), h('a', { class: 'knopf', href: '#/groesse/' + p.id }, 'Ändern')));
  for (const [k, titel] of [['material', 'Garn und Material'], ['nadeln', 'Nadeln'], ['maschenprobe', 'Maschenprobe']]) {
    punkte.push(punkt(titel, plan[k].length ? h('ul', {}, plan[k].map(e => h('li', {}, e.text))) : h('p', { class: 'klein' }, 'Dazu steht nichts in der Anleitung.'),
      knopf('Ändern', () => gruppeBearbeiten(plan, k, titel, async geaendert => {
        await aendern();
        if (geaendert && k !== 'maschenprobe') melde('Gespeichert. Die Aufgaben bleiben gleich. Passt deine Maschenprobe?', { text: 'Vergleichen', fn: () => gehe('probe/' + p.id) });
      }), '', { 'aria-label': `${titel} ändern` })));
    if (k === 'maschenprobe') punkte.at(-1).append(h('div', { class: 'probezeile' }, probeKurz(p) && h('p', {}, h('strong', {}, probeKurz(p))), h('a', { class: 'knopf breit', href: '#/probe/' + p.id }, 'Mit meiner Probe vergleichen')));
  }
  const ok = x => knopf('Passt so', () => { x.pruefen = false; aendern(); });
  const unklar = [
    ...['material', 'nadeln', 'maschenprobe'].flatMap(k => plan[k].map((e, i) => [e, e.text, null, () => eintragBearbeiten(plan[k], i, 'Eintrag', aendern)])),
    ...plan.abschnitte.flatMap(a => a.schritte.map((s, i) => [s, s.titel, s, () => schrittBearbeiten(s, neu => { a.schritte[i] = neu; aendern(); })])),
    ...plan.abkuerzungen.map((a, i) => [a, `Abkürzung „${a.kuerzel}“`, null, () => kuerzelBearbeiten(plan.abkuerzungen, i, aendern)]),
    ...plan.hinweise.map((e, i) => [e, e.text, null, () => eintragBearbeiten(plan.hinweise, i, 'Hinweis', aendern)]),
  ].filter(([x]) => x.pruefen);
  const gezeigt = unklar.slice(0, HOECHSTENS - punkte.length), rest = unklar.length - gezeigt.length;
  return [
    kopf('Kurz prüfen', p.gestartet ? 'stricken/' + p.id : ''),
    h('main', {},
      h('p', {}, unklar.length ? 'Stimmen diese Angaben? Unklare Stellen stehen darunter.' : 'Stimmen diese Angaben? Unklare Stellen gibt es nicht.'),
      h('ul', { class: 'pruefpunkte' }, punkte),
      gezeigt.length > 0 && h('h2', {}, 'Unklare Stellen'),
      gezeigt.length > 0 && h('ul', { class: 'pruefpunkte' }, gezeigt.map(([x, titel, s, bearbeiten]) => punkt(titel, [
        pruefHinweis(x.pruefenGrund), s && s.was !== s.titel && h('p', {}, s.was), s?.original && h('blockquote', {}, s.original)], ok(x), knopf('Ändern', bearbeiten)))),
      rest > 0 && h('p', { class: 'klein' }, `${rest === 1 ? 'Eine weitere unklare Stelle ist' : rest + ' weitere unklare Stellen sind'} hier nicht aufgeführt. Sie rücken nach, sobald du oben etwas erledigst. Bei Aufgaben siehst du den Hinweis auch beim Stricken.`),
      knopf(p.gestartet ? 'Fertig, zurück zum Stricken' : 'Losstricken', () => losstricken(p), 'haupt breit'),
      h('div', { class: 'knopfreihe werkzeuge' }, knopf('Original ansehen', () => zeigeOriginal(p)), h('a', { class: 'knopf', href: '#/alles/' + p.id }, 'Alle Aufgaben ansehen'))),
  ];
};
seiten.pruefen.brauchtProjekt = true;

// ----- Maschenproben-Vergleich -----

const dezimal = z => z.toLocaleString('de-DE', { maximumFractionDigits: 1 });
/** Alle Werte für den Vergleich; aus der Anleitung gelesene Zahlen lassen sich überschreiben */
function probeWerte(p) {
  const gelesen = liesProbe(p.plan.maschenprobe.map(e => e.text)), e = p.probe || {};
  const cm = e.cm || 10, je10 = x => (x ? x * 10 / cm : null);
  return { anl: { m: e.anlM ?? gelesen.m, r: e.anlR ?? gelesen.r }, eigen: { m: je10(e.m), r: je10(e.r) }, cm, nadel: e.nadel ?? null };
}
function probeErgebnis(p) {
  const w = probeWerte(p);
  return { w, v: vergleiche(w.anl, w.eigen, (p.vorlage?.groessen || []).map((g, i) => masse(p, i)), p.groesse ?? 0, w.nadel) };
}
/** Ein Satz für die Übersicht, null ohne eigene Probe */
function probeKurz(p) {
  const { v } = probeErgebnis(p);
  if (!v.breite) return null;
  const teil = (x, mehr, weniger) => x && x.stufe !== 'passt' && `etwa ${Math.abs(x.prozent)} % ${x.prozent > 0 ? mehr : weniger}`;
  const teile = [teil(v.breite, 'breiter', 'schmaler'), teil(v.hoehe, 'höher', 'niedriger')].filter(Boolean);
  return teile.length ? `Mit deiner Probe wird es ${teile.join(' und ')}.` : 'Deine Probe passt zur Anleitung.';
}

seiten.probe = async p => {
  if (!p.plan) { gehe(zielFuer(p)); return null; }
  const w = probeWerte(p), e = p.probe || {};
  const text = x => (x ? String(x).replace('.', ',') : '');
  const f = (name, wert, eig) => feld(name, text(wert), { inputmode: 'decimal', autocomplete: 'off', ...eig });
  const anlM = f('Maschen', w.anl.m), anlR = f('Reihen', w.anl.r);
  const m = f('Maschen', e.m), r = f('Reihen', e.r), cm = f('gezählt auf … cm', e.cm || 10), nadel = f('Nadel in mm', e.nadel);
  const ergebnis = h('div', { class: 'probeergebnis', 'aria-live': 'polite' });
  const lies = x => { const t = x.ein.value.trim().replace(',', '.'); return t === '' ? null : /^\d+(\.\d+)?$/.test(t) && Number(t) > 0 && Number(t) < 1000 ? Number(t) : undefined; };
  const satz = (x, mass, mehr, weniger, viel, wenig) => {
    if (x.stufe === 'passt') return h('p', {}, h('strong', {}, `${mass}: passt. `), 'Der Unterschied ist so klein, dass du nichts ändern musst.');
    return h('p', {}, h('strong', {}, `${mass}: etwa ${Math.abs(x.prozent)} % ${x.prozent > 0 ? mehr : weniger}. `), `Du hast auf 10 cm ${dezimal(Math.abs(x.diff))} ${x.diff > 0 ? viel : wenig} als die Anleitung.`);
  };
  const zeichne = () => {
    const { v } = probeErgebnis(p);
    if (!v.breite) { ergebnis.replaceChildren(h('p', { class: 'klein' }, probeWerte(p).anl.m ? 'Trage deine Maschen ein, dann erscheint hier das Ergebnis.' : 'In der Anleitung finde ich keine Maschenprobe. Trage sie oben ein, wenn du sie kennst.')); return; }
    const alles = [v.breite, v.hoehe].filter(Boolean);
    const schlimm = v.breite.stufe === 'stark' ? 'stark' : alles.every(x => x.stufe === 'passt') ? 'passt' : 'leicht';
    const tipps = [];
    if (v.nadeltipp) {
      const t = v.nadeltipp;
      tipps.push(h('li', {}, h('strong', {}, `Nimm eine ${t.dicker ? 'dickere' : 'dünnere'} Nadel`), t.neu ? `, zum Beispiel ${dezimal(t.neu)} mm` : `, etwa ${dezimal(t.schritt)} mm ${t.dicker ? 'mehr' : 'weniger'}`, '. Das ist eine Faustregel, stricke danach eine neue Probe.'));
    }
    if (v.andereGroesse) {
      const g = p.vorlage.groessen[v.andereGroesse.index];
      tipps.push(h('li', {}, h('strong', {}, `Oder stricke Größe ${g}. `), `Mit deiner Probe hat sie beim Maß ${v.andereGroesse.name} etwa ${dezimal(v.andereGroesse.breite)} cm, gewünscht sind ${dezimal(v.andereGroesse.ziel)} cm. Prüfe auch die Höhe.`, ' ', h('a', { href: '#/groesse/' + p.id }, 'Zur Größenauswahl')));
    }
    if (v.breite.stufe === 'passt' && v.hoehe && v.hoehe.stufe !== 'passt') tipps.push(h('li', {}, 'Die Breite stimmt, deshalb brauchst du keine andere Nadel. Miss bei Aufgaben mit fester Reihenzahl nach und stricke lieber nach Zentimetern.'));
    ergebnis.replaceChildren(...[
      h('h2', { class: 'urteil ' + schlimm }, { passt: '✓ Passt, du kannst loslegen', leicht: 'Kleine Abweichung', stark: 'Große Abweichung' }[schlimm]),
      satz(v.breite, 'Breite', 'breiter', 'schmaler', 'Maschen mehr', 'Maschen weniger'),
      v.hoehe ? satz(v.hoehe, 'Höhe', 'höher', 'niedriger', 'Reihen mehr', 'Reihen weniger') : h('p', { class: 'klein' }, 'Für die Höhe fehlt eine Reihenzahl.'),
      v.umgerechnet.length ? h('table', { class: 'masstabelle' }, h('thead', {}, h('tr', {}, h('th', {}, p.vorlage?.groessen.length > 1 ? `Größe ${p.plan.groesse}` : 'Maß'), h('th', {}, 'Anleitung'), h('th', {}, 'Bei dir'))),
        h('tbody', {}, v.umgerechnet.map(x => h('tr', {}, h('td', {}, x.name), h('td', {}, dezimal(x.von) + (x.bis ? `–${dezimal(x.bis)}` : '') + ' cm'), h('td', {}, h('strong', {}, dezimal(x.neuVon) + (x.neuBis ? `–${dezimal(x.neuBis)}` : '') + ' cm'))))))
        : h('p', {}, `Zum Beispiel werden aus 50 cm Breite ${dezimal(50 * v.breite.faktor)} cm.`),
      tipps.length && h('h3', {}, 'Was du tun kannst'), tipps.length && h('ul', {}, tipps),
      v.hoehe && v.hoehe.stufe !== 'passt' && h('p', { class: 'klein' }, 'Die Höhe weicht nur dort ab, wo die Anleitung Reihen vorgibt. Aufgaben wie „stricken bis 40 cm“ stimmen trotzdem.'),
    ].filter(Boolean));
  };
  const fehler = h('p', { class: 'fehler', role: 'alert' });
  const lesen = () => {
    const l = [anlM, anlR, m, r, cm, nadel].map(lies);
    fehler.textContent = l.includes(undefined) ? 'Bitte nur Zahlen eintragen, zum Beispiel 21 oder 21,5.' : '';
    if (l.includes(undefined)) { ergebnis.replaceChildren(); return; }
    const g = liesProbe(p.plan.maschenprobe.map(x => x.text));
    p.probe = { anlM: l[0] === g.m ? null : l[0], anlR: l[1] === g.r ? null : l[1], m: l[2], r: l[3], cm: l[4] || 10, nadel: l[5] };
    speichern(p);
    zeichne();
  };
  zeichne();
  const nadelAnl = liesNadel(p.plan.nadeln.map(x => x.text));
  const seite = h('main', { oninput: lesen },
    h('section', { class: 'block' }, h('h2', {}, 'Laut Anleitung, auf 10 cm'),
      p.plan.maschenprobe.length > 0 && h('p', { class: 'klein' }, p.plan.maschenprobe.map(x => x.text).join(' · ')),
      h('div', { class: 'doppelt' }, anlM, anlR), nadelAnl && h('p', { class: 'klein' }, `Nadel laut Anleitung: ${dezimal(nadelAnl)} mm`)),
    h('section', { class: 'block' }, h('h2', {}, 'Meine Probe'),
      h('p', { class: 'klein' }, 'Stricke ein Stück von etwa 15 x 15 cm im Muster der Maschenprobe, wasche und trockne es wie das fertige Teil und zähle in der Mitte.'),
      h('div', { class: 'doppelt' }, m, r), h('div', { class: 'doppelt' }, cm, nadel)),
    fehler, ergebnis,
    h('p', { class: 'kasten' }, h('span', {}, h('strong', {}, 'Die Anleitung bleibt unverändert. '), 'Dieser Vergleich rechnet nur aus, wie groß dein Teil wird. Maschenzahlen, Reihen und Aufgaben passt die App nicht an.')));
  return [kopf('Maschenprobe vergleichen', p.gestartet ? 'stricken/' + p.id : 'pruefen/' + p.id), seite];
};
seiten.probe.brauchtProjekt = true;

/** Garn, Nadeln oder Maschenprobe als einfacher Text, eine Angabe pro Zeile */
function gruppeBearbeiten(plan, k, titel, fertig) {
  return fenster(titel, zu => {
    const t = feld('Eine Angabe pro Zeile', plan[k].map(e => e.text.replace(/\s*\n\s*/g, ' ')).join('\n'), { mehrzeilig: true, rows: 7 });
    return [h('p', { class: 'kasten' }, 'Du änderst hier nur diese Angabe. Maschenzahlen, Reihen und Aufgaben bleiben, wie sie in der Anleitung stehen. Ob es trotzdem passt, zeigt dir der Vergleich mit deiner Maschenprobe.'), t, knopf('Speichern', () => {
      const alt = [...plan[k]], vorher = alt.map(e => e.text).join('\n');
      plan[k] = t.ein.value.split('\n').map(z => z.trim()).filter(Boolean).map(text => {
        const i = alt.findIndex(e => e.text.replace(/\s*\n\s*/g, ' ') === text);
        return i >= 0 ? alt.splice(i, 1)[0] : { text, pruefen: false, pruefenGrund: '' };
      });
      zu(); fertig(vorher !== plan[k].map(e => e.text).join('\n'));
    }, 'haupt breit')];
  });
}

seiten.alles = async p => {
  if (!p.plan) { gehe(zielFuer(p)); return null; }
  const plan = p.plan;
  const aendern = async () => { fs.abgleichen(p); if (await speichern(p)) await neuZeichnen(); };
  const verschieben = (liste, i, um) => { const j = i + um; if (j < 0 || j >= liste.length) return; [liste[i], liste[j]] = [liste[j], liste[i]]; aendern(); };
  const offen = offenePruefungen(plan);
  const geprueft = x => x.pruefen && h('div', { class: 'pruefzeile' }, pruefHinweis(x.pruefenGrund), knopf('Ist geprüft', () => { x.pruefen = false; aendern(); }));
  const eintragsliste = ([k, titel]) => h('section', { class: 'pruefblock' }, h('h2', {}, titel),
    !plan[k].length && h('p', { class: 'klein' }, 'Dazu steht nichts in der Anleitung.'),
    plan[k].map((e, i) => h('div', { class: 'eintrag' }, h('div', { class: 'zeile' }, h('p', {}, e.text || '(leer)'), knopf('Ändern', () => eintragBearbeiten(plan[k], i, titel, aendern), 'leise')), geprueft(e))),
    knopf('+ Eintrag', () => eintragBearbeiten(plan[k], -1, titel, aendern), 'leise links'));

  return [
    kopf('Alle Aufgaben', p.gestartet ? 'stricken/' + p.id : p.vorlage ? 'pruefen/' + p.id : ''),
    h('main', {},
      h('p', {}, 'Vergleiche die Zerlegung mit deinem Original. ', offen ? h('strong', {}, offen === 1 ? '1 Stelle ist unklar.' : `${offen} Stellen sind unklar.`) : 'Es sind keine unklaren Stellen markiert.'),
      h('div', { class: 'knopfreihe' },
        knopf('Original ansehen', () => zeigeOriginal(p)),
        p.vorlage?.groessen.length > 1 && h('a', { class: 'knopf', href: '#/groesse/' + p.id }, `Größe ${plan.groesse} ändern`)),
      p.vorlage?.groessen.length > 1 && h('p', { class: 'klein' }, `Korrekturen gelten für Größe ${plan.groesse}.`),
      LISTEN.map(eintragsliste),
      h('section', { class: 'pruefblock' }, h('h2', {}, 'Abkürzungen'),
        plan.abkuerzungen.map((a, i) => h('div', { class: 'eintrag' }, h('div', { class: 'zeile' }, h('p', {}, h('strong', {}, a.kuerzel), ' ', a.bedeutung, a.quelle === 'allgemein' && h('span', { class: 'klein' }, ' (von Claude ergänzt)')), knopf('Ändern', () => kuerzelBearbeiten(plan.abkuerzungen, i, aendern), 'leise')), geprueft(a))),
        knopf('+ Abkürzung', () => kuerzelBearbeiten(plan.abkuerzungen, -1, aendern), 'leise links')),
      plan.abschnitte.map((a, ai) => h('section', { class: 'pruefblock' },
        h('div', { class: 'zeile' }, h('h2', {}, a.name), knopf('⋯', () => menue(a.name, [
          ['Umbenennen', () => textfrage('Teil umbenennen', 'Name', a.name, t => { a.name = t; aendern(); })],
          ai < plan.abschnitte.length - 1 && [`Mit „${plan.abschnitte[ai + 1].name}“ zusammenlegen`, () => { a.schritte.push(...plan.abschnitte[ai + 1].schritte); plan.abschnitte.splice(ai + 1, 1); aendern(); }],
          ai > 0 && ['Nach oben schieben', () => verschieben(plan.abschnitte, ai, -1)],
          ai < plan.abschnitte.length - 1 && ['Nach unten schieben', () => verschieben(plan.abschnitte, ai, 1)],
          plan.abschnitte.length > 1 && ['Teil löschen', async () => { if (await frage('Teil löschen?', `„${a.name}“ mit ${a.schritte.length} Aufgaben wird gelöscht.`, 'Löschen', true)) { plan.abschnitte.splice(ai, 1); aendern(); } }, 'gefahrtext'],
        ]), 'rund', { 'aria-label': `Menü für Teil ${a.name}` })),
        a.schritte.map((s, si) => h('div', { class: 'eintrag schritt-eintrag' },
          h('h3', {}, s.titel), kurzinfo(s) && h('p', { class: 'fakten' }, kurzinfo(s)),
          s.was !== s.titel && h('p', {}, s.was), s.wie && h('p', { class: 'leiser' }, s.wie),
          s.reihenDetails.length > 0 && h('ul', { class: 'reihenliste' }, s.reihenDetails.map(d => h('li', {}, h('strong', {}, detailName(s, d) + ': '), d.text, d.gleichzeitig && h('span', { class: 'marke-klein' }, 'gleichzeitig')))),
          s.strickschrift && knopf('Strickschrift im Original ansehen', () => zeigeOriginal(p, s.seite), 'leise links'),
          s.original && h('details', {}, h('summary', {}, 'Originaltext'), h('blockquote', {}, s.original)),
          geprueft(s),
          h('div', { class: 'knopfreihe' },
            knopf('Ändern', () => schrittBearbeiten(s, neu => { a.schritte[si] = neu; aendern(); }), '', { 'aria-label': `${s.titel} ändern` }),
            knopf('↑', () => verschieben(a.schritte, si, -1), 'rund', { 'aria-label': 'Nach oben', disabled: si === 0 }),
            knopf('↓', () => verschieben(a.schritte, si, 1), 'rund', { 'aria-label': 'Nach unten', disabled: si === a.schritte.length - 1 }),
            knopf('Löschen', async () => { if (await frage('Aufgabe löschen?', `„${s.titel}“ wird gelöscht.`, 'Löschen', true)) { a.schritte.splice(si, 1); aendern(); } }, 'leise gefahrtext')))),
        knopf('+ Aufgabe', () => schrittBearbeiten(null, neu => { a.schritte.push(neu); aendern(); }), 'leise links'))),
      knopf('+ Teil', () => textfrage('Neues Teil', 'Name', '', t => { plan.abschnitte.push({ id: db.neueId(), name: t, schritte: [] }); aendern(); }), 'breit'),
      knopf(p.gestartet ? 'Fertig, zurück zum Stricken' : 'Losstricken', () => losstricken(p), 'haupt breit'),
      p.vorlage && h('a', { class: 'knopf leise breit', href: '#/einlesen/' + p.id }, 'Andere Antwort von Claude einfügen')),
  ];
};
seiten.alles.brauchtProjekt = true;

const textfrage = (titel, name, wert, fn) => fenster(titel, zu => {
  const f = feld(name, wert), fehler = h('p', { class: 'fehler', role: 'alert' });
  return [f, fehler, knopf('Speichern', () => { const t = f.ein.value.trim(); if (!t) { fehler.textContent = 'Bitte etwas eintragen.'; return; } zu(); fn(t); }, 'haupt breit')];
});
const pruefFelder = x => {
  const an = schalter('Mit „Bitte prüfen“ markieren', x?.pruefen), grund = feld('Was ist unklar?', x?.pruefenGrund);
  grund.hidden = !x?.pruefen;
  an.ein.addEventListener('change', () => { grund.hidden = !an.ein.checked; });
  return { knoten: [an, grund], werte: () => ({ pruefen: an.ein.checked, pruefenGrund: grund.ein.value.trim() }) };
};
function eintragBearbeiten(liste, i, titel, fertig) {
  return fenster(titel, zu => {
    const x = liste[i], t = feld('Text', x?.text, { mehrzeilig: true }), pf = pruefFelder(x);
    return [t, pf.knoten, knopf('Speichern', () => {
      const text = t.ein.value.trim();
      const neu = { text, ...pf.werte() };
      if (i < 0) { if (text) liste.push(neu); } else if (text) liste[i] = neu; else liste.splice(i, 1);
      zu(); fertig();
    }, 'haupt breit'), x && knopf('Löschen', () => { liste.splice(i, 1); zu(); fertig(); }, 'leise gefahrtext breit')];
  });
}
function kuerzelBearbeiten(liste, i, fertig) {
  return fenster('Abkürzung', zu => {
    const x = liste[i], k = feld('Kürzel', x?.kuerzel, { autocapitalize: 'off' }), b = feld('Bedeutung', x?.bedeutung), a = feld('So geht es', x?.ausfuehrung, { mehrzeilig: true }), pf = pruefFelder(x), fehler = h('p', { class: 'fehler', role: 'alert' });
    return [k, b, a, pf.knoten, fehler, knopf('Speichern', () => {
      if (!k.ein.value.trim()) { fehler.textContent = 'Das Kürzel fehlt.'; return; }
      const neu = { quelle: x?.quelle || 'anleitung', kuerzel: k.ein.value.trim(), bedeutung: b.ein.value.trim(), ausfuehrung: a.ein.value.trim(), ...pf.werte() };
      if (i < 0) liste.push(neu); else liste[i] = neu;
      zu(); fertig();
    }, 'haupt breit'), x && knopf('Löschen', () => { liste.splice(i, 1); zu(); fertig(); }, 'leise gefahrtext breit')];
  });
}

function schrittBearbeiten(s, fertig) {
  return fenster(s ? 'Aufgabe ändern' : 'Neue Aufgabe', zu => {
    const x = s || { einheit: 'Reihe', reihenDetails: [], reihen: null, wiederholungen: null, maschenDanach: null, seite: null };
    const titel = feld('Titel', x.titel), was = feld('Was tue ich?', x.was, { mehrzeilig: true }), wie = feld('Wie geht das?', x.wie, { mehrzeilig: true });
    const original = feld('Originaltext', x.original, { mehrzeilig: true });
    const einheit = h('select', {}, ['Reihe', 'Runde'].map(e => h('option', { value: e, selected: x.einheit === e }, e + 'n')));
    const reihen = feld('Reihen/Runden in einem Durchgang', x.reihen, { zahl: true, hilfe: 'Leer lassen, wenn die Aufgabe keine Reihen hat.' });
    const wdh = feld('Durchgänge insgesamt', x.wiederholungen, { zahl: true });
    const mass = feld('Oder stricken, bis …', x.bisMass, { placeholder: 'z. B. die Arbeit 40 cm lang ist', hilfe: 'Für Aufgaben ohne feste Reihenzahl. „Durchgänge“ dann leer lassen.' });
    const danach = feld('Maschen nach der Aufgabe', x.maschenDanach, { zahl: true });
    const seite = feld('Seite im Original', x.seite, { zahl: true });
    const schrift = schalter('Wird nach Strickschrift gestrickt', x.strickschrift);
    const pf = pruefFelder(x), fehler = h('p', { class: 'fehler', role: 'alert' });
    const details = h('div', {});
    const zeilen = [];
    const neueZeile = d => {
      const r = { d, reihe: feld('Reihe/Runde', d?.reihe, { zahl: true }), wdh: feld('Nur in Durchgang', d?.wiederholung, { zahl: true, placeholder: 'jedes Mal' }), text: feld('Was ist zu tun?', d?.text, { mehrzeilig: true, rows: 2 }), maschen: feld('Maschen danach', d?.maschenDanach, { zahl: true }), gleich: schalter('Passiert gleichzeitig zum Muster', d?.gleichzeitig) };
      const k = h('div', { class: 'kasten' }, h('div', { class: 'doppelt' }, r.reihe, r.wdh), r.text, r.maschen, r.gleich, knopf('Entfernen', () => { zeilen.splice(zeilen.indexOf(r), 1); k.remove(); }, 'leise gefahrtext'));
      zeilen.push(r); details.append(k);
    };
    x.reihenDetails.forEach(neueZeile);
    return [s && h('p', { class: 'kasten' }, 'Du änderst nur diese Aufgabe. Prüfe selbst, ob die folgenden Aufgaben noch dazu passen, zum Beispiel die Maschenzahlen.'), titel, was, wie,
      h('label', { class: 'feld' }, h('span', {}, 'Gestrickt wird in'), einheit), h('div', { class: 'doppelt' }, reihen, wdh), mass, danach,
      h('h3', {}, 'Besonderheiten einzelner Reihen'), details, knopf('+ Reihe', () => neueZeile(null), 'leise links'),
      original, seite, schrift, pf.knoten, fehler,
      knopf('Speichern', () => {
        fehler.textContent = '';
        const w = was.ein.value.trim(), t = titel.ein.value.trim();
        if (!w && !t) { fehler.textContent = 'Trage einen Titel oder eine Beschreibung ein.'; return; }
        const z = [leseZahl(reihen, 1, fehler), leseZahl(wdh, 1, fehler), leseZahl(danach, 0, fehler), leseZahl(seite, 1, fehler)];
        if (z.includes(undefined)) return;
        const neueDetails = [];
        for (const r of zeilen) {
          const nr = leseZahl(r.reihe, 1, fehler), wh = leseZahl(r.wdh, 1, fehler), m = leseZahl(r.maschen, 0, fehler), txt = r.text.ein.value.trim();
          if ([nr, wh, m].includes(undefined)) return;
          if (!nr || !txt) { fehler.textContent = 'Bei den Besonderheiten fehlt eine Reihennummer oder der Text.'; return; }
          if (nr > (z[0] || 1) || (wh && !(mass.ein.value.trim() && !z[1]) && wh > (z[1] || 1))) { fehler.textContent = `Reihe ${nr}${wh ? `, Durchgang ${wh}` : ''} gibt es in dieser Aufgabe nicht.`; return; }
          neueDetails.push({ kurz: r.d?.text === txt ? r.d.kurz || '' : '', reihe: nr, wiederholung: wh, text: txt, maschenDanach: m, gleichzeitig: r.gleich.ein.checked });
        }
        const neu = { ...x, id: x.id || db.neueId(), titel: t || w.slice(0, 60), was: w || t, wie: wie.ein.value.trim(), original: original.ein.value.trim(), einheit: einheit.value, reihen: z[0], wiederholungen: z[1], bisMass: mass.ein.value.trim(), maschenDanach: z[2], maschenBerechnet: z[2] === x.maschenDanach && !!x.maschenBerechnet, seite: z[3], strickschrift: schrift.ein.checked, reihenDetails: neueDetails, ...pf.werte() };
        zu(); fertig(neu);
      }, 'haupt breit')];
  });
}

// ----- Strickansicht -----

const ansicht = { id: null, schritt: null, teile: {}, davor: false, danach: false };
let gesperrtBis = 0; // schützt nach einem Schrittwechsel vor versehentlichem Doppeltippen

seiten.stricken = async p => {
  if (!p.plan || !p.gestartet) { gehe(zielFuer(p)); return null; }
  sichtbaresProjekt = p;
  if (bildschirmAn()) wach.an(); else wach.aus();
  const lexikon = baueLexikon(p.plan.abkuerzungen);
  const s = fs.aktuellerSchritt(p);
  if (ansicht.id !== p.id || ansicht.schritt !== (s?.id ?? null)) Object.assign(ansicht, { id: p.id, schritt: s?.id ?? null, teile: {}, davor: false, danach: false });

  const tun = async (fn, feiern = false) => {
    if (performance.now() < gesperrtBis) return;
    const vorher = p.fortschritt.aktuell, fertigVorher = fs.fertigeTeile(p).map(a => a.id);
    if (!fn()) return;
    if (bildschirmAn()) wach.an();
    const gewechselt = p.fortschritt.aktuell !== vorher;
    navigator.vibrate?.(gewechselt ? [30, 60, 30] : 12);
    if (gewechselt) gesperrtBis = performance.now() + 600;
    const y = scrollY, fokus = document.activeElement?.id;
    // Sofort neu zeichnen, damit auch schnelles Tippen gezählt wird. Klappt das Speichern nicht, wieder den gesicherten Stand zeigen.
    const gesichert = speichern(p);
    app.replaceChildren(...(await seiten.stricken(p)).filter(Boolean));
    scrollTo(0, gewechselt ? 0 : y);
    if (fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
    const neuFertig = feiern && fs.fertigeTeile(p).filter(a => !fertigVorher.includes(a.id)).at(-1);
    if (neuFertig) belohnung(p, neuFertig);
    if (!await gesichert) zeigeSeite();
  };

  const abschnitte = p.plan.abschnitte;
  const ai = s ? abschnitte.findIndex(a => a.schritte.includes(s)) : -1;
  const gesamt = fs.gesamtStand(p);
  const kopfteil = h('header', { class: 'kopf strickkopf' },
    h('div', { class: 'kopfzeile' },
      h('a', { class: 'knopf rund', href: '#/', 'aria-label': 'Zurück zu den Projekten' }, '‹'),
      h('h1', {}, p.name),
      h('button', { type: 'button', id: 'undo', class: 'knopf', disabled: !p.undo.length, onclick: () => tun(() => fs.rueckgaengig(p)) }, 'Rückgängig'),
      knopf('⋯', () => strickmenue(p), 'rund', { 'aria-label': 'Menü' })),
    h('div', { class: 'gesamt' }, balken(gesamt, 'Ganzes Projekt', 'maschen'), h('span', {}, gesamt.prozent + ' %')),
    s && h('div', { class: 'abschnitt' }, h('span', {}, h('span', { class: 'klein' }, `Teil ${ai + 1} von ${abschnitte.length}: `), h('strong', {}, abschnitte[ai].name)), h('span', { class: 'klein' }, `Aufgabe ${abschnitte[ai].schritte.indexOf(s) + 1} von ${abschnitte[ai].schritte.length}`), balken(fs.abschnittStand(p, abschnitte[ai]), 'Teil ' + abschnitte[ai].name, 'duenn')));

  const kreis = (fertig, dran) => h('span', { class: 'kreis mini' + (fertig ? ' voll' : dran ? ' dran' : ''), role: 'img', 'aria-label': fertig ? 'Erledigt' : dran ? 'Jetzt dran' : 'Offen' }, fertig ? '✓' : '');
  const zeileFuer = (x, erledigt) => {
    const notiz = p.notizen[x.id], st = fs.standVon(p, x.id);
    return h('details', { class: 'schrittzeile' + (erledigt ? ' erledigt' : '') },
      h('summary', {}, kreis(erledigt), h('span', {}, x.titel, !erledigt && st.n > 0 && h('span', { class: 'marke-klein' }, 'angefangen')), x.pruefen && h('span', { class: 'marke-klein warn' }, 'Bitte prüfen')),
      h('p', {}, mitKuerzeln(x.was, lexikon)),
      kurzinfo(x) && h('p', { class: 'klein' }, kurzinfo(x)),
      erledigt && st.zeit && h('p', { class: 'klein' }, 'Abgehakt: ', h('time', { 'data-zeit': st.zeit }, wann(st.zeit))),
      notiz && h('p', { class: 'notiz' }, 'Notiz: ' + notiz),
      h('div', { class: 'knopfreihe' },
        knopf(erledigt ? 'Wieder öffnen' : 'Hier weitermachen', async () => {
          if (erledigt) return tun(() => fs.springeZu(p, x.id));
          const alle = fs.alleSchritte(p.plan);
          const offenDavor = alle.slice(0, alle.indexOf(x)).filter(y => !fs.standVon(p, y.id).fertig).length;
          if (!offenDavor) return tun(() => fs.springeZu(p, x.id));
          const wahl = await fenster('Hier weitermachen', zu => [
            h('p', {}, offenDavor === 1 ? 'Eine Aufgabe davor ist noch offen.' : `${offenDavor} Aufgaben davor sind noch offen.`),
            knopf('Davor ist alles fertig, abhaken', () => zu('fertig'), 'haupt breit'), knopf('Offen lassen und springen', () => zu('sprung'), 'breit')]);
          if (wahl === 'fertig') tun(() => fs.allesDavorErledigt(p, x.id));
          if (wahl === 'sprung') tun(() => fs.springeZu(p, x.id));
        }), knopf('Claude fragen', () => frageClaude(p, x))));
  };

  // Übersicht der großen Teile. Der aktuelle ist aufgeklappt.
  const teile = h('section', { class: 'teile' }, h('h2', {}, 'Dein Plan'), s && h('button', { type: 'button', class: 'zeichenflaeche', 'aria-label': 'Zeichnung und Farbe ändern', onclick: () => zeichnungWaehlen(p) }, zeichne(p)), abschnitte.map((a, i) => {
    const offen = a.schritte.filter(x => !fs.standVon(p, x.id).fertig).length, fertig = !offen, dran = i === ai;
    return h('details', { class: 'teil' + (fertig ? ' fertig' : dran ? ' dran' : ''), open: ansicht.teile[a.id] ?? dran, ontoggle: ev => { ansicht.teile[a.id] = ev.target.open; } },
      h('summary', {}, fertig ? markierer(anhaengerNr(p, i)) : leererRing(), h('span', { class: 'teil-name' }, h('small', {}, `Teil ${i + 1}`), a.name), h('span', { class: 'klein' }, fertig ? '✓ fertig' : offen < a.schritte.length ? `${a.schritte.length - offen} von ${a.schritte.length} Aufgaben` : `${offen} ${offen === 1 ? 'Aufgabe' : 'Aufgaben'}`)),
      a.schritte.map(x => (x === s ? h('p', { class: 'hier' }, kreis(false, true), h('span', {}, x.titel), h('span', { class: 'marke-klein' }, 'Jetzt')) : zeileFuer(x, fs.standVon(p, x.id).fertig))));
  }));

  if (!s) {
    return [kopfteil, h('main', {}, h('section', { class: 'aktuell geschafft' }, h('h2', {}, 'Geschafft!'), h('p', { class: 'was' }, `„${p.name}“ ist fertig gestrickt.`), zuletztZeile(p),
      zeichne(p), h('div', { class: 'nadelreihe' }, verdient(p).map(x => markierer(x))), knopf('Ins Archiv legen', async () => { p.archiviert = true; await speichern(p); gehe(''); }, 'haupt breit')), teile)];
  }

  const n = fs.standVon(p, s.id).n, z = fs.zaehlung(s), pos = fs.positionsText(s, n), jetzt = fs.detailsFuer(s, n);
  // Der Kasten „Jetzt“ ist immer da. Zu Beginn mit Erklärung, danach nur noch das, was in dieser Reihe zu tun ist.
  const e = s.einheit || 'Reihe', folgt = z.zaehler && !jetzt.length && s.reihenDetails.length ? fs.naechsteBesondere(s, n) : null;
  const letzteReihe = !z.offen && n === z.gesamt - 1;
  const zahlDanach = jetzt.some(d => Number.isInteger(d.maschenDanach));
  const jetztKasten = h('div', { class: 'jetzt' },
    h('h3', {}, z.zaehler && (z.reihen > 1 || (z.offen && !s.reihen)) ? `Jetzt in ${e} ${n + 1}` : 'Jetzt', jetzt.some(d => d.gleichzeitig) && h('span', { class: 'marke-klein' }, 'gleichzeitig')),
    (n === 0 || !s.reihenDetails.length) && h('p', { class: 'was' }, mitKuerzeln(s.was, lexikon)),
    n === 0 && !jetzt.length && s.wie && h('p', { class: 'wie' }, mitKuerzeln(s.wie, lexikon)),
    jetzt.map(d => {
      const voll = fs.ohneMaschensatz(d.text, d.maschenDanach), kurz = fs.kurzfassung(s, n, d);
      return [h('p', {}, mitKuerzeln(kurz || voll, lexikon)), kurz && kurz !== voll && h('details', { class: 'ausfuehrlich' }, h('summary', {}, 'Ausführlich'), h('p', {}, mitKuerzeln(voll, lexikon))),
        Number.isInteger(d.maschenDanach) && h('p', { class: 'fakten' }, `Danach: ${maschen(d.maschenDanach)}`)];
    }),
    n > 0 && !jetzt.length && s.reihenDetails.length > 0 && [h('p', {}, 'Weiterstricken, nichts Besonderes.'), !folgt && h('p', { class: 'wie' }, mitKuerzeln(s.was, lexikon))],
    folgt && h('p', { class: 'wie' }, h('strong', {}, `Als Nächstes in ${e} ${folgt.n + 1}: `), mitKuerzeln(folgt.details.map(d => d.kurz || fs.ersterSatz(d.text)).join(' '), lexikon)),
    z.offen && h('p', { class: 'fakten' }, `Stricken, bis ${s.bisMass}`), !z.offen && s.bisMass && h('p', { class: 'fakten' }, `Zur Kontrolle: bis ${s.bisMass}`),
    s.maschenDanach !== null && !zahlDanach && (!z.zaehler || n === 0 || letzteReihe) && h('p', { class: 'fakten' }, `Nach dieser Aufgabe: ${maschen(s.maschenDanach)}${s.maschenBerechnet ? ' (berechnet)' : ''}`));
  const karte = h('section', { class: 'aktuell', 'aria-label': 'Aktuelle Aufgabe' },
    h('h2', {}, s.titel),
    s.pruefen && pruefHinweis(s.pruefenGrund),
    jetztKasten,
    p.notizen[s.id] && h('p', { class: 'notiz' }, 'Notiz: ' + p.notizen[s.id]),
    s.strickschrift && knopf(s.seite ? `Strickschrift ansehen (Seite ${s.seite})` : 'Strickschrift ansehen', () => zeigeOriginal(p, s.seite), 'breit'),
    z.zaehler && hakenliste(p, s, n, z, tun));

  const leiste = z.zaehler
    ? h('footer', { class: 'leiste' }, zuletztZeile(p),
      h('div', { class: 'tasten' },
        h('button', { type: 'button', class: 'stand', 'aria-live': 'polite', onclick: () => stelleEingeben(p, s, tun) },
          h('span', { class: 'nur-vorlesen' }, pos),
          h('span', { class: 'zahl', 'aria-hidden': 'true' }, h('span', { class: 'zahl-name' }, fs.einheitVon(s)), h('span', {}, h('b', {}, String(n + 1)), !z.offen && h('span', { class: 'von' }, ` / ${z.gesamt}`)))),
        h('button', { type: 'button', id: 'plus', class: 'taste plus', 'aria-label': `${pos} abhaken`, onclick: () => tun(() => fs.plus(p), true) }, '✓')),
      z.offen && knopf('Maß erreicht', () => tun(() => fs.abhaken(p, s.id), true), 'breit'))
    : h('footer', { class: 'leiste' }, zuletztZeile(p), h('button', { type: 'button', id: 'haken', class: 'taste plus fertigtaste', onclick: () => tun(() => fs.abhaken(p, s.id), true) }, '✓ Erledigt'));

  return [kopfteil, h('main', {}, karte,
    h('div', { class: 'knopfreihe werkzeuge' }, knopf('Original', () => zeigeOriginal(p, s.seite)), knopf('Claude fragen', () => frageClaude(p, s))),
    teile), leiste];
};
seiten.stricken.brauchtProjekt = true;

/** Hakenliste wie in einer Notizen-App: erledigte, aktuelle und nächste Reihen */
function hakenliste(p, s, n, z, tun) {
  const e = fs.einheitVon(s), DAVOR = 2, DANACH = 3;
  const von = ansicht.davor ? 0 : Math.max(0, n - DAVOR);
  const ende = z.offen ? n + 1 + DANACH : ansicht.danach ? z.gesamt : Math.min(z.gesamt, n + 1 + DANACH);
  const umschalten = k => () => { ansicht[k] = !ansicht[k]; const y = scrollY; seiten.stricken(p).then(x => { app.replaceChildren(...x.filter(Boolean)); scrollTo(0, y); }); };
  const zeile = i => {
    const fertig = i < n, dran = i === n;
    const antippen = () => {
      if (dran) return tun(() => fs.plus(p), true);
      if (fertig) return tun(() => fs.stelleSetzen(p, s.id, i));
      tun(() => fs.bisAbhaken(p, i + 1), true);
      if (p.fortschritt.aktuell === s.id) melde(`Bis ${e} ${i + 1} abgehakt.`, { text: 'Rückgängig', fn: () => tun(() => fs.rueckgaengig(p)) });
    };
    return h('li', {}, h('button', { type: 'button', class: 'hakenzeile' + (fertig ? ' fertig' : dran ? ' dran' : ''), 'aria-current': dran ? 'step' : null, 'aria-label': `${e} ${i + 1}, ${fertig ? 'erledigt' : dran ? 'jetzt dran' : 'offen'}`, onclick: antippen },
      h('span', { class: 'kreis', 'aria-hidden': 'true' }, fertig ? '✓' : ''), h('span', { class: 'nummer' }, String(i + 1)),
      h('span', { class: 'stichworte' }, dran ? 'Jetzt' : fs.stichworte(s, i))));
  };
  const muster = fs.musterText(s, n);
  return h('div', { class: 'hakenliste' },
    muster && h('p', { class: 'klein' }, muster),
    n > DAVOR && knopf(ansicht.davor ? 'Erledigte einklappen' : `${n - DAVOR} weitere erledigt, anzeigen`, umschalten('davor'), 'leise links'),
    h('ul', { 'aria-label': `${e}n abhaken` }, Array.from({ length: ende - von }, (_, i) => zeile(von + i))),
    !z.offen && z.gesamt > n + 1 + DANACH && knopf(ansicht.danach ? 'Weniger anzeigen' : `Alle bis ${z.gesamt} anzeigen`, umschalten('danach'), 'leise links'));
}

// Belohnung: Die Zeichnung färbt sich ein, Markierer fallen, und zu jedem fertigen Teil gehört ein Anhänger
const zeichne = (p, neu) => zeichnung(p, p.plan.abschnitte.map(a => ({ name: a.name, anteil: a.schritte.every(s => fs.standVon(p, s.id).fertig) ? 1 : Math.min(.97, fs.abschnittStand(p, a).prozent / 100) })), neu);
const verdient = p => p.plan.abschnitte.map((a, i) => [a, i]).filter(([a]) => a.schritte.length && a.schritte.every(s => fs.standVon(p, s.id).fertig)).map(([, i]) => anhaengerNr(p, i));

function zeichnungWaehlen(p) {
  return fenster('Zeichnung und Farbe', () => {
    const inhalt = h('div', { class: 'feier' });
    const malen = () => inhalt.replaceChildren(zeichne(p),
      h('div', { class: 'farbwahl', role: 'group', 'aria-label': 'Farbe der Wolle' }, WOLLE.map(([name, farbe], i) => h('button', { type: 'button', 'aria-label': name, 'aria-pressed': String((p.farbe || 0) === i), style: `background:${farbe}`, onclick: () => setzen({ farbe: i }) }))),
      h('label', { class: 'feld' }, h('span', {}, 'Was strickst du?'), h('select', { onchange: e => setzen({ form: e.target.value || null }) },
        h('option', { value: '', selected: !p.form }, 'Automatisch erkennen'), Object.entries(FORMEN).map(([k, t]) => h('option', { value: k, selected: p.form === k }, t)))));
    const setzen = async neu => { Object.assign(p, neu); malen(); await speichern(p); };
    malen();
    return inhalt;
  }).then(neuZeichnen);
}

function markiererRegen() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const zufall = (a, b) => a + Math.random() * (b - a);
  const k = h('div', { class: 'regen', 'aria-hidden': 'true' }, Array.from({ length: 34 }, (_, i) => h('i', { style: `left:${zufall(-2, 94).toFixed(1)}%;--boden:${zufall(0, 2.1).toFixed(1)}rem;--dreh:${Math.round(zufall(-420, 420))}deg;animation-delay:${zufall(0, 1.1).toFixed(2)}s;animation-duration:${zufall(1.1, 1.8).toFixed(2)}s` }, markierer(i, WOLLE[i % WOLLE.length][1]))));
  document.body.append(k);
  if (k.showPopover) { k.popover = 'manual'; k.showPopover(); }
  setTimeout(() => k.remove(), 5200);
}
function belohnung(p, teil) {
  navigator.vibrate?.([40, 60, 40, 60, 120]);
  const s = fs.aktuellerSchritt(p), nr = p.plan.abschnitte.indexOf(teil), anh = anhaengerNr(p, nr);
  if (s) {
    const fertig = fs.fertigeTeile(p).length, alle = p.plan.abschnitte.length, naechster = p.plan.abschnitte.find(a => a.schritte.includes(s));
    fenster(`${teil.name} geschafft!`, zu => h('div', { class: 'feier fest' }, zeichne(p, nr),
      h('p', { class: 'gross' }, `${fertig} von ${alle} Teilen fertig`),
      h('p', { class: 'gewinn' }, markierer(anh), h('span', {}, 'Dein neuer Maschenmarkierer: ', h('strong', {}, ANHAENGER[anh][0]))),
      knopf(`Weiter mit ${naechster.name}`, () => zu(), 'haupt breit')));
  }
  markiererRegen();
}

function stelleEingeben(p, s, tun) {
  const z = fs.zaehlung(s);
  return fenster('Stelle direkt eingeben', zu => {
    const r = feld(`Ich stricke gerade ${fs.einheitVon(s)}`, fs.standVon(p, s.id).n + 1, { zahl: true }), fehler = h('p', { class: 'fehler', role: 'alert' });
    return [r, fehler, knopf('Übernehmen', () => {
      const v = leseZahl(r, 1, fehler);
      if (v === undefined) return;
      if (!v) { fehler.textContent = 'Bitte eine Zahl eintragen.'; return; }
      if (!z.offen && v > z.gesamt) { fehler.textContent = `Diese Aufgabe geht nur bis ${z.gesamt}.`; return; }
      zu(); tun(() => fs.stelleSetzen(p, s.id, v - 1));
    }, 'haupt breit')];
  });
}

function strickmenue(p) {
  return menue(p.name, [
    fs.aktuellerSchritt(p) && ['Notiz zu dieser Aufgabe', () => {
      const id = fs.aktuellerSchritt(p).id;
      fenster('Notiz zu dieser Aufgabe', zu => {
        const f = feld('Notiz', p.notizen[id], { mehrzeilig: true, placeholder: 'z. B. hier fester gestrickt' });
        return [f, knopf('Speichern', async () => { p.notizen[id] = f.ein.value.trim(); if (await speichern(p)) { zu(); neuZeichnen(); } }, 'haupt breit')];
      });
    }],
    ['Material und Maschenprobe', () => fenster('Material und Maschenprobe', () => [
      p.plan.groesse && p.vorlage?.groessen.length > 1 && h('p', {}, 'Größe ' + p.plan.groesse, masse(p, p.groesse) && `: ${masse(p, p.groesse)}`),
      LISTEN.map(([k, titel]) => p.plan[k].length > 0 && [h('h3', {}, titel), h('ul', {}, p.plan[k].map(e => h('li', {}, e.text, e.pruefen && pruefHinweis(e.pruefenGrund))))]),
      !LISTEN.some(([k]) => p.plan[k].length) && h('p', {}, 'Dazu ist nichts eingetragen.')])],
    ['Glossar', () => gehe('glossar/' + p.id)],
    ['Maschenprobe vergleichen', () => gehe('probe/' + p.id)],
    fs.aktuellerSchritt(p) && ['Diese Aufgabe ändern', () => {
      const s = fs.aktuellerSchritt(p), a = p.plan.abschnitte.find(x => x.schritte.includes(s));
      schrittBearbeiten(s, async neu => { a.schritte[a.schritte.indexOf(s)] = neu; fs.abgleichen(p); if (await speichern(p)) neuZeichnen(); });
    }],
    p.plan.abschnitte.length > 8 && ['In höchstens 8 Teile ordnen', async () => {
      const neu = fs.zusammenlegen(p.plan.abschnitte);
      const ja = await fenster('So sähen die Teile aus', zu => [h('ol', {}, neu.map(a => h('li', {}, a.name))), h('p', { class: 'klein' }, 'Aufgaben und Fortschritt bleiben gleich. Umbenennen kannst du die Teile unter „Alle Aufgaben ansehen“.'),
        h('div', { class: 'knopfreihe' }, knopf('Abbrechen', () => zu(false)), knopf('So ordnen', () => zu(true), 'haupt'))]);
      if (ja) { p.plan.abschnitte = neu; if (await speichern(p)) neuZeichnen(); }
    }],
    ['Zeichnung und Farbe', () => zeichnungWaehlen(p)],
    ['Alle Aufgaben ansehen', () => gehe('alles/' + p.id)],
    p.vorlage?.groessen.length > 1 && ['Größe wechseln', () => gehe('groesse/' + p.id)],
    ['Name, Foto und Dateien', () => projektBearbeiten(p)],
    [bildschirmAn() ? 'Bildschirm darf ausgehen' : 'Bildschirm anlassen', () => {
      merker.setze('bildschirm', bildschirmAn() ? 'aus' : 'an');
      if (bildschirmAn()) { wach.an(); melde(wach.kann ? 'Der Bildschirm bleibt beim Stricken an.' : 'Dieser Browser kann den Bildschirm nicht anlassen. Stelle die Bildschirmsperre in den Geräteeinstellungen länger.'); } else { wach.aus(); melde('Der Bildschirm geht wieder wie gewohnt aus.'); }
    }],
    ['Von vorne beginnen', async () => {
      if (!await frage('Von vorne beginnen?', 'Alle Häkchen und Zähler werden zurückgesetzt. Notizen bleiben.', 'Zurücksetzen', true)) return;
      p.fortschritt = fs.leererFortschritt(p.plan); p.undo = [];
      await speichern(p); zeigeSeite();
    }, 'gefahrtext'],
  ]);
}

// ----- Glossar -----

seiten.glossar = async p => {
  const eigene = p?.plan?.abkuerzungen || [];
  const suche = h('input', { type: 'search', placeholder: 'Abkürzung oder Wort suchen', 'aria-label': 'Glossar durchsuchen' });
  const liste = h('div', {});
  const lexikon = baueLexikon(eigene);
  const eintrag = a => h('button', { type: 'button', class: 'glossareintrag', onclick: () => zeigeKuerzel(a) }, h('strong', {}, a.kuerzel), h('span', {}, a.bedeutung, a.pruefen && h('span', { class: 'marke-klein warn' }, 'Bitte prüfen')));
  const zeichne = () => {
    const q = suche.value.trim().toLowerCase();
    const passt = a => !q || [a.kuerzel, a.bedeutung, ...(a.auch || [])].join(' ').toLowerCase().includes(q);
    // Einträge der Anleitung mit der allgemeinen Ausführung verbinden, falls sie selbst keine nennt
    const verbunden = [...new Set([...lexikon.karte.values()])].filter(a => a.quelle !== 'app');
    const eins = verbunden.filter(passt), zwei = ALLGEMEIN.filter(passt).filter(a => !verbunden.some(e => e.allgemein === a && e.kuerzel === a.kuerzel));
    const sortiert = l => l.sort((a, b) => a.kuerzel.localeCompare(b.kuerzel, 'de'));
    liste.replaceChildren(...[eins.length && h('h2', {}, 'Aus dieser Anleitung'), ...sortiert(eins).map(eintrag), zwei.length && h('h2', {}, 'Allgemein üblich'), ...sortiert(zwei).map(eintrag), !eins.length && !zwei.length && h('p', { class: 'leer' }, 'Nichts gefunden.')].filter(Boolean));
  };
  suche.addEventListener('input', zeichne);
  zeichne();
  return [kopf('Glossar', p ? zielFuer(p) : ''), h('main', {}, suche, liste)];
};

// ----- Einstellungen und Backup -----

const persistent = async () => { try { return await navigator.storage?.persisted?.(); } catch { return false; } };

seiten.einstellungen = async () => {
  const thema = merker.lies('thema', 'auto');
  const letztes = await db.holeWert('letztesBackup');
  const offline = 'serviceWorker' in navigator && !!(await navigator.serviceWorker.getRegistration())?.active;
  const sicher = await persistent();
  let platz = null;
  try { platz = (await navigator.storage.estimate()).usage; } catch { /* nicht jeder Browser verrät das */ }
  const export_ = async () => {
    try {
      const { blob, anzahl } = await db.erstelleBackup();
      const d = new Date(), z = x => String(x).padStart(2, '0');
      const name = `maschenplan-backup-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.json`;
      const datei = new File([blob], name, { type: 'application/json' });
      // Auf dem iPhone ist „In Dateien sichern“ der verlässliche Weg, sonst der normale Download.
      if (/iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) await teilenOderLaden(datei); else herunterladen(blob, name);
      await db.setzeWert('letztesBackup', Date.now());
      melde(`Backup mit ${anzahl} ${anzahl === 1 ? 'Projekt' : 'Projekten'} erstellt.`);
      zeigeSeite();
    } catch { melde('Das Backup hat nicht geklappt. Schaffe etwas Speicherplatz und versuche es noch einmal.'); }
  };
  const import_ = async ([d]) => {
    let b;
    try { b = db.liesBackup(await d.text()); } catch (e) { fenster('Backup nicht lesbar', () => h('p', {}, e.message)); return; }
    const da = new Set((await db.alleProjekte()).map(p => p.id)), doppelt = b.projekte.filter(p => da.has(p.id)).length;
    const wahl = await fenster('Backup einspielen', zu => [
      h('p', {}, `Das Backup enthält ${b.projekte.length} ${b.projekte.length === 1 ? 'Projekt' : 'Projekte'}.`, doppelt ? ` ${doppelt} davon gibt es hier schon.` : ' Deine vorhandenen Projekte bleiben erhalten.'),
      doppelt ? [knopf('Nur fehlende Projekte hinzufügen', () => zu('neu'), 'haupt breit'), knopf('Vorhandene durch das Backup ersetzen', () => zu('alle'), 'gefahr breit'), h('p', { class: 'klein' }, 'Beim Ersetzen gilt danach der Fortschritt aus dem Backup. Andere Projekte bleiben unberührt.')]
        : knopf('Einspielen', () => zu('neu'), 'haupt breit')]);
    if (!wahl) return;
    try {
      const n = await db.spieleBackupEin(b, wahl === 'alle');
      melde(n === 1 ? '1 Projekt eingespielt.' : `${n} Projekte eingespielt.`);
      gehe('');
    } catch { melde('Einspielen hat nicht geklappt, es wurde nichts verändert. Reicht der Speicherplatz?'); }
  };
  return [kopf('Einstellungen', ''), h('main', {},
    h('a', { class: 'knopf breit', href: '#/glossar' }, 'Glossar: Abkürzungen nachschlagen'),
    h('section', { class: 'block' }, h('h2', {}, 'Darstellung'), h('div', { class: 'umschalter', role: 'group', 'aria-label': 'Darstellung' },
      [['auto', 'Wie Gerät'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(([k, t]) => knopf(t, () => { merker.setze('thema', k); window.themaAnwenden(); zeigeSeite(); }, '', { 'aria-pressed': String(thema === k) })))),
    h('section', { class: 'block' }, h('h2', {}, 'Bildschirm'), schalter('Beim Stricken anlassen', bildschirmAn(), an => merker.setze('bildschirm', an ? 'an' : 'aus')),
      !wach.kann && h('p', { class: 'klein' }, 'Dieser Browser unterstützt das nicht. Stelle die Bildschirmsperre in den Geräteeinstellungen länger.')),
    h('section', { class: 'block' }, h('h2', {}, 'Backup'),
      h('p', {}, 'Deine Projekte liegen nur in diesem Browser. Löschst du die Browserdaten oder verlierst das Gerät, sind sie weg. Erstelle deshalb ab und zu ein Backup und bewahre es woanders auf.'),
      h('p', { class: 'klein' }, letztes ? `Letztes Backup: ${new Date(letztes).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Bisher kein Backup.'),
      knopf('Backup erstellen', export_, 'haupt breit'), dateiwahl('Backup einspielen', { accept: '.json,application/json,text/plain' }, import_)),
    h('section', { class: 'block' }, h('h2', {}, 'Beispielprojekt'), h('p', {}, 'Eine kleine Mütze zum Ausprobieren.'), knopf('Beispiel neu anlegen', async () => { await beispielAnlegen(); melde('Beispiel angelegt.'); gehe(''); })),
    h('section', { class: 'block' }, h('h2', {}, 'Auf diesem Gerät'),
      h('ul', {}, h('li', {}, offline ? 'Die App läuft auch ohne Internet.' : 'Die App ist noch nicht für die Nutzung ohne Internet bereit. Lade die Seite einmal neu.'),
        h('li', {}, sicher ? 'Der Browser schützt deine Daten vor automatischem Aufräumen.' : 'Der Browser könnte Daten löschen, wenn der Platz knapp wird. Installiere die App auf dem Startbildschirm und mache Backups.'),
        platz !== null && h('li', {}, `Belegter Speicher: ${(platz / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB`)),
      h('p', { class: 'klein' }, 'Maschenplan schickt keine Daten ins Internet. PDF-Anzeige: PDF.js von Mozilla (Apache-Lizenz 2.0).')))];
};

// ---------- Start ----------

window.addEventListener('hashchange', zeigeSeite);
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !sichtbaresProjekt) return;
  if (wach.gewuenscht) wach.an();
  // Falls in einem zweiten Fenster weitergezählt wurde: neuesten Stand holen
  const p = sichtbaresProjekt, neu = await db.holeProjekt(p.id).catch(() => null);
  if (neu && neu.geaendert > p.geaendert && sichtbaresProjekt === p && !document.querySelector('dialog')) neuZeichnen();
});

async function start() {
  try {
    if (!await db.holeWert('beispielAngelegt')) {
      await beispielAnlegen();
      await db.setzeWert('beispielAngelegt', true);
    }
  } catch (e) { console.error(e); }
  await zeigeSeite();
  if (!('serviceWorker' in navigator)) return;
  try {
    const hatte = !!navigator.serviceWorker.controller;
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const anbieten = w => { if (hatte) melde('Eine neue Fassung der App ist da.', { text: 'Aktualisieren', bleibt: true, fn: () => w.postMessage('jetzt-aktualisieren') }); };
    if (reg.waiting) anbieten(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') anbieten(w); }); });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatte) location.reload(); });
  } catch (e) { console.warn('Offline-Dienst nicht verfügbar', e); }
}
start();
