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
