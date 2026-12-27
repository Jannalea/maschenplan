// Maschenplan – Original anzeigen: Text, Fotos und PDF-Seiten, zoombar, auch offline.
import { holeDatei } from './daten.js';

let pdfjs = null;
async function ladePdfjs() {
  if (!pdfjs) {
    pdfjs = await import('./pdf.min.js');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.js', import.meta.url).href;
  }
  return pdfjs;
}

export async function oeffnePdf(daten) {
  const lib = await ladePdfjs();
  // Kopie übergeben, weil der Hintergrund-Prozess die Daten übernimmt
  return lib.getDocument({ data: new Uint8Array(daten.slice(0)), isEvalSupported: false }).promise;
}

/** Text aller Seiten eines PDFs. Bei eingescannten Seiten ist er leer. */
export async function textAusPdf(daten) {
  const pdf = await oeffnePdf(daten);
  try {
    const seiten = [];
    for (let nr = 1; nr <= pdf.numPages; nr++) {
      const inhalt = await (await pdf.getPage(nr)).getTextContent();
      seiten.push(inhalt.items.map(t => (t.str || '') + (t.hasEOL ? '\n' : '')).join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim());
    }
    return seiten;
  } finally { pdf.destroy(); }
}

/** Sucht in einem PDF nach echten Fotos (keine Logos, Textscans oder Strickschriften). Das beste zuerst. */
export async function fotosAusPdf(daten) {
  const lib = await ladePdfjs();
  const pdf = await oeffnePdf(daten);
  const funde = [], gesehen = new Set();
  try {
    for (let nr = 1; nr <= Math.min(pdf.numPages, 10); nr++) {
      const seite = await pdf.getPage(nr);
      const ops = await seite.getOperatorList();
      for (let i = 0; i < ops.fnArray.length; i++) {
        if (ops.fnArray[i] !== lib.OPS.paintImageXObject) continue;
        const id = ops.argsArray[i][0];
        const kennung = id.startsWith('g_') ? id : nr + id;
        if (gesehen.has(kennung)) continue;
        gesehen.add(kennung);
        const bild = await new Promise(ok => {
          const warte = setTimeout(() => ok(null), 5000);
          (id.startsWith('g_') ? seite.commonObjs : seite.objs).get(id, b => { clearTimeout(warte); ok(b); });
        });
        const c = bild && alsLeinwand(bild);
        if (c && istFoto(c)) funde.push({ c, punkte: c.width * c.height * (nr === 1 ? 2 : 1) });
      }
      seite.cleanup();
      funde.sort((a, b) => b.punkte - a.punkte);
      funde.splice(6);
    }
    const blobs = [];
    for (const f of funde) blobs.push(await new Promise(ok => f.c.toBlob(ok, 'image/jpeg', 0.88)));
    return blobs.filter(Boolean);
  } finally { pdf.destroy(); }
}

function alsLeinwand({ width: w, height: h, bitmap, data, kind }) {
  if (Math.min(w, h) < 180 || Math.max(w, h) / Math.min(w, h) > 2.6) return null; // Logo, Linie oder Streifen
  let quelle = bitmap;
  if (!quelle) {
    if (!data || (kind !== 2 && kind !== 3)) return null; // 1-Bit-Bilder sind keine Fotos
    const roh = new ImageData(w, h);
    if (kind === 3) roh.data.set(data.subarray(0, w * h * 4));
    else for (let i = 0, j = 0; j < w * h * 4; i += 3, j += 4) { roh.data[j] = data[i]; roh.data[j + 1] = data[i + 1]; roh.data[j + 2] = data[i + 2]; roh.data[j + 3] = 255; }
    quelle = document.createElement('canvas');
    quelle.width = w; quelle.height = h;
    quelle.getContext('2d').putImageData(roh, 0, 0);
  }
  const f = Math.min(1, 900 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * f); c.height = Math.round(h * f);
  const z = c.getContext('2d');
  z.fillStyle = '#fff'; z.fillRect(0, 0, c.width, c.height);
  z.drawImage(quelle, 0, 0, c.width, c.height);
  return c;
}

/** Fotos haben viele Farbtöne und wenig reines Weiß. Text und Strickschriften nicht. */
function istFoto(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const toene = new Map();
  let weiss = 0, n = 0;
  const schritt = Math.max(1, Math.floor(c.width * c.height / 4000));
  for (let i = 0; i < c.width * c.height; i += schritt) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    n++;
    if (r > 238 && g > 238 && b > 238) weiss++;
    const t = (r >> 4) << 8 | (g >> 4) << 4 | b >> 4;
    toene.set(t, (toene.get(t) || 0) + 1);
  }
  // Nur Töne zählen, die mehrfach vorkommen; Kantenglättung von Schrift erzeugt einzelne Ausreißer
  const viele = [...toene.values()].filter(x => x >= 3).length;
  return weiss / n < 0.75 && viele >= 14;
}

const el = (tag, klasse, text) => {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text) e.textContent = text;
  return e;
};

/** Zeigt alle Originale eines Projekts. seite = Nummer der Seite, zu der gesprungen wird. */
export async function zeigeOriginal(projekt, seite) {
  const dialog = el('dialog', 'original');
  const kopf = el('div', 'original-kopf');
  const titel = el('h2', '', 'Original');
  const knopf = (text, name, fn) => {
    const b = el('button', 'knopf rund', text);
    b.type = 'button'; b.setAttribute('aria-label', name); b.onclick = fn;
    return b;
  };
  const prozent = el('span', 'original-prozent', '100 %');
  const flaeche = el('div', 'original-flaeche');
  flaeche.tabIndex = 0;
  const inhalt = el('div', 'original-inhalt');
  flaeche.append(inhalt);
  kopf.append(titel, knopf('−', 'Verkleinern', () => zoomen(zoom / 1.4)), prozent, knopf('+', 'Vergrößern', () => zoomen(zoom * 1.4)), knopf('✕', 'Schließen', () => dialog.close()));
  dialog.append(kopf, flaeche);
  document.body.append(dialog);

  const urls = [], pdfs = [];
  let zoom = 1, warte = null, offen = true;
  const beobachter = new IntersectionObserver(liste => liste.forEach(e => {
    e.target.sichtbar = e.isIntersecting;
    if (e.isIntersecting) e.target.male?.(); else e.target.leere?.();
  }), { root: flaeche, rootMargin: '600px' });

  function zoomen(neu, x = flaeche.clientWidth / 2, y = flaeche.clientHeight / 2) {
    neu = Math.min(6, Math.max(1, neu));
    const f = neu / zoom;
    const sx = (flaeche.scrollLeft + x) * f - x, sy = (flaeche.scrollTop + y) * f - y;
    zoom = neu;
    inhalt.style.width = `${zoom * 100}%`;
    inhalt.style.setProperty('--zoom', zoom);
    flaeche.scrollLeft = sx; flaeche.scrollTop = sy;
    prozent.textContent = `${Math.round(zoom * 100)} %`;
    clearTimeout(warte);
    warte = setTimeout(() => inhalt.querySelectorAll('.pdfseite').forEach(s => s.sichtbar && s.male()), 250);
  }

  // Zwei-Finger-Zoom
  let griff = null;
  const abstand = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  flaeche.addEventListener('touchstart', e => { griff = e.touches.length === 2 ? { d: abstand(e.touches), z: zoom } : null; }, { passive: true });
  flaeche.addEventListener('touchmove', e => {
    if (!griff || e.touches.length !== 2) return;
    e.preventDefault();
    const r = flaeche.getBoundingClientRect();
    zoomen(griff.z * abstand(e.touches) / griff.d, (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top);
  }, { passive: false });
  flaeche.addEventListener('touchend', e => { if (e.touches.length < 2) griff = null; });
  flaeche.addEventListener('wheel', e => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const r = flaeche.getBoundingClientRect();
    zoomen(zoom * Math.exp(-e.deltaY / 200), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });

  dialog.addEventListener('close', () => {
    offen = false;
    clearTimeout(warte);
    beobachter.disconnect();
    urls.forEach(u => URL.revokeObjectURL(u));
    pdfs.forEach(p => p.destroy());
    dialog.remove();
  });
  dialog.showModal();

  function pdfSeite(pdf, nr, breite, hoehe) {
    const huelle = el('div', 'pdfseite');
    huelle.style.aspectRatio = `${breite} / ${hoehe}`;
    let auftrag = null, gemalt = 0;
    huelle.male = async () => {
      const ziel = huelle.clientWidth * (window.devicePixelRatio || 1);
      if (!ziel || Math.abs(gemalt - ziel) < 2) return;
      gemalt = ziel;
      auftrag?.cancel();
      try {
        const s = await pdf.getPage(nr);
        const roh = s.getViewport({ scale: 1 });
        // Obergrenze, damit das Handy nicht an zu großen Bildern scheitert
        const skala = Math.min(ziel / roh.width, Math.sqrt(12e6 / (roh.width * roh.height)));
        const sicht = s.getViewport({ scale: skala });
        const c = el('canvas');
        c.width = Math.floor(sicht.width); c.height = Math.floor(sicht.height);
        const a = s.render({ canvasContext: c.getContext('2d'), viewport: sicht });
        auftrag = a;
        await a.promise;
        if (auftrag === a && offen) huelle.replaceChildren(c);
      } catch (e) {
        if (e?.name !== 'RenderingCancelledException' && offen) huelle.replaceChildren(el('p', '', 'Diese Seite lässt sich nicht anzeigen.'));
      }
    };
    huelle.leere = () => { auftrag?.cancel(); auftrag = null; gemalt = 0; huelle.replaceChildren(); };
    return huelle;
  }

  const seiten = [];
  const dazu = (knoten, name) => {
    const f = el('figure', 'original-seite');
    f.append(el('figcaption', '', name), knoten);
    inhalt.append(f);
    seiten.push(f);
  };

  if (projekt.quelltext) {
    dazu(el('pre', 'original-text', projekt.quelltext), projekt.dateien.length ? 'Text' : 'Text der Anleitung');
  }
  for (const d of projekt.dateien) {
    const datei = await holeDatei(d.id);
    if (!offen) return;
    if (!datei) { dazu(el('p', '', 'Diese Datei fehlt im Speicher.'), d.name); continue; }
    if (d.typ === 'application/pdf') {
      try {
        const pdf = await oeffnePdf(datei.daten);
        pdfs.push(pdf);
        for (let i = 1; i <= pdf.numPages; i++) {
          const v = (await pdf.getPage(i)).getViewport({ scale: 1 });
          if (!offen) return;
          const s = pdfSeite(pdf, i, v.width, v.height);
          dazu(s, `${d.name} – Seite ${i} von ${pdf.numPages}`);
          beobachter.observe(s);
        }
      } catch { if (offen) dazu(el('p', '', 'Dieses PDF lässt sich nicht öffnen.'), d.name); }
    } else {
      const bild = el('img');
      const url = URL.createObjectURL(new Blob([datei.daten], { type: datei.typ }));
      urls.push(url);
      bild.alt = d.name;
      bild.src = url;
      try { await bild.decode(); } catch { /* Bild wird trotzdem eingehängt */ }
      if (!offen) return;
      dazu(bild, d.name);
    }
  }
  if (!seiten.length) inhalt.append(el('p', 'leer', 'Für dieses Projekt ist kein Original gespeichert. Du kannst es im Projekt-Menü unter „Name, Foto und Dateien“ hinzufügen.'));
  if (seite && projekt.dateien.length) {
    // Gezählt werden nur PDF-Seiten und Bilder, nicht der eingefügte Text davor.
    const davor = projekt.quelltext ? 1 : 0;
    seiten[Math.min(seite + davor, seiten.length) - 1]?.scrollIntoView({ block: 'start' });
  }
}
