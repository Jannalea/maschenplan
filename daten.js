// Knit with me – Speicherung im Browser (IndexedDB) und Backup.

let dbVersprechen = null;
let offeneDb = null;

function db() {
  if (!dbVersprechen) {
    dbVersprechen = new Promise((ok, fehler) => {
      const a = indexedDB.open('maschenplan', 1);
      a.onupgradeneeded = () => {
        a.result.createObjectStore('projekte', { keyPath: 'id' });
        a.result.createObjectStore('dateien', { keyPath: 'id' }).createIndex('projektId', 'projektId');
        a.result.createObjectStore('werte');
      };
      a.onsuccess = () => {
        a.result.onversionchange = () => { a.result.close(); dbVersprechen = offeneDb = null; };
        a.result.onclose = () => { dbVersprechen = offeneDb = null; };
        offeneDb = a.result;
        ok(a.result);
      };
      a.onerror = () => { dbVersprechen = null; fehler(a.error); };
    });
  }
  return dbVersprechen;
}

async function tx(stores, modus, fn) {
  // Ist die Datenbank schon offen, ohne jede Verzögerung schreiben
  const d = offeneDb || await db();
  return new Promise((ok, fehler) => {
    const t = d.transaction(stores, modus);
    let anfrage;
    try { anfrage = fn(t); } catch (e) { t.abort(); fehler(e); return; }
    t.oncomplete = () => ok(anfrage?.result);
    t.onerror = t.onabort = () => fehler(t.error || new Error('Speichern abgebrochen'));
  });
}

export const neueId = () => crypto.randomUUID();

export const alleProjekte = () => tx('projekte', 'readonly', t => t.objectStore('projekte').getAll());
export const holeProjekt = id => tx('projekte', 'readonly', t => t.objectStore('projekte').get(id));
export const holeDatei = id => tx('dateien', 'readonly', t => t.objectStore('dateien').get(id));
export const holeWert = k => tx('werte', 'readonly', t => t.objectStore('werte').get(k));
export const setzeWert = (k, v) => tx('werte', 'readwrite', t => t.objectStore('werte').put(v, k));
export const speichereDatei = d => tx('dateien', 'readwrite', t => t.objectStore('dateien').put(d));
export const loescheDatei = id => tx('dateien', 'readwrite', t => t.objectStore('dateien').delete(id));

export function speichereProjekt(p) {
  p.geaendert = Date.now();
  return tx('projekte', 'readwrite', t => {
    const a = t.objectStore('projekte').put(p);
    t.commit?.(); // sofort festschreiben, auch wenn die Seite gleich geschlossen wird
    return a;
  });
}

function dateienLoeschen(t, projektId) {
  const a = t.objectStore('dateien').index('projektId').openKeyCursor(IDBKeyRange.only(projektId));
  a.onsuccess = () => {
    const c = a.result;
    if (c) { t.objectStore('dateien').delete(c.primaryKey); c.continue(); }
  };
}

export const loescheProjekt = id => tx(['projekte', 'dateien'], 'readwrite', t => {
  t.objectStore('projekte').delete(id);
  dateienLoeschen(t, id);
});

/** Fehlende Felder ergänzen – so hat jedes Projekt immer dieselbe Form. */
export function neuesProjekt(felder = {}) {
  return {
    id: neueId(), name: 'Neues Projekt', erstellt: Date.now(), geaendert: Date.now(), archiviert: false,
    fotoId: null, dateien: [], quelltext: '', eingabe: '',
    vorlage: null, groesse: null, plaene: {}, plan: null, gestartet: false,
    fortschritt: { aktuell: null, stand: {} }, undo: [], notizen: {},
    ...felder,
  };
}

// ---------- Backup ----------

function zuBase64(puffer) {
  return new Promise((ok, fehler) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
    r.onerror = () => fehler(r.error);
    r.readAsDataURL(new Blob([puffer], { type: 'application/octet-stream' }));
  });
}
function vonBase64(s) {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a.buffer;
}

export async function erstelleBackup() {
  const projekte = await alleProjekte();
  const teile = [`{"format":"maschenplan-backup","version":1,"erstellt":${JSON.stringify(new Date().toISOString())},"projekte":${JSON.stringify(projekte)},"dateien":[`];
  let erste = true;
  for (const p of projekte) {
    for (const id of [p.fotoId, ...p.dateien.map(d => d.id)].filter(Boolean)) {
      const d = await holeDatei(id);
      if (!d) continue;
      const { daten, ...rest } = d;
      teile.push((erste ? '' : ',') + JSON.stringify({ ...rest, base64: await zuBase64(daten) }));
      erste = false;
    }
  }
  teile.push(']}');
  return { blob: new Blob(teile, { type: 'application/json' }), anzahl: projekte.length };
}

const istObjekt = v => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Prüft die Backup-Datei vollständig, bevor irgendetwas gespeichert wird. */
export function liesBackup(text) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('Die Datei ist kein lesbares Backup. Vielleicht wurde sie nicht vollständig gespeichert.'); }
  if (istObjekt(d) && d.format === 'maschenplan') throw new Error('Das ist eine einzelne Anleitung, kein Backup. Lege dafür ein neues Projekt an und füge sie dort ein.');
  if (!istObjekt(d) || d.format !== 'maschenplan-backup' || !Array.isArray(d.projekte) || !Array.isArray(d.dateien)) throw new Error('Das ist keine Backup-Datei von Knit with me.');
  if (d.version !== 1) throw new Error('Das Backup stammt aus einer neueren Version der App. Aktualisiere zuerst die App.');
  const projekte = d.projekte.map((p, i) => {
    const kaputt = () => new Error(`Projekt ${i + 1} im Backup ist beschädigt. Es wurde nichts eingespielt.`);
    if (!istObjekt(p) || typeof p.id !== 'string' || typeof p.name !== 'string') throw kaputt();
    const q = neuesProjekt(p);
    if (!Array.isArray(q.dateien) || !Array.isArray(q.undo) || !istObjekt(q.fortschritt) || !istObjekt(q.fortschritt.stand) || !istObjekt(q.notizen) || !istObjekt(q.plaene)) throw kaputt();
    if (q.vorlage && !Array.isArray(q.vorlage.groessen)) throw kaputt();
    if (q.plan && !(Array.isArray(q.plan.abschnitte) && q.plan.abschnitte.every(a => Array.isArray(a?.schritte) && a.schritte.every(s => typeof s?.id === 'string'))
      && ['material', 'nadeln', 'maschenprobe', 'hinweise', 'abkuerzungen'].every(k => Array.isArray(q.plan[k])))) throw kaputt();
    return q;
  });
  const ids = new Set(projekte.map(p => p.id));
  const dateien = d.dateien.map((f, i) => {
    if (!istObjekt(f) || typeof f.id !== 'string' || !ids.has(f.projektId) || typeof f.base64 !== 'string') throw new Error(`Datei ${i + 1} im Backup ist beschädigt. Es wurde nichts eingespielt.`);
    const { base64, ...rest } = f;
    try { return { ...rest, daten: vonBase64(base64) }; } catch { throw new Error(`Datei ${i + 1} im Backup ist beschädigt. Es wurde nichts eingespielt.`); }
  });
  return { projekte, dateien };
}

/** ueberschreiben: vorhandene Projekte durch den Stand aus dem Backup ersetzen */
export async function spieleBackupEin({ projekte, dateien }, ueberschreiben) {
  const vorhanden = new Set((await alleProjekte()).map(p => p.id));
  const nehmen = projekte.filter(p => ueberschreiben || !vorhanden.has(p.id));
  const ids = new Set(nehmen.map(p => p.id));
  await tx(['projekte', 'dateien'], 'readwrite', t => {
    // Alte Dateien der ersetzten Projekte zuerst entfernen, neue danach schreiben.
    const alte = nehmen.filter(p => vorhanden.has(p.id));
    const schreiben = () => {
      nehmen.forEach(p => t.objectStore('projekte').put(p));
      dateien.filter(f => ids.has(f.projektId)).forEach(f => t.objectStore('dateien').put(f));
    };
    let offen = alte.length;
    if (!offen) return schreiben();
    alte.forEach(p => {
      const a = t.objectStore('dateien').index('projektId').getAllKeys(p.id);
      a.onsuccess = () => {
        a.result.forEach(k => t.objectStore('dateien').delete(k));
        if (--offen === 0) schreiben();
      };
    });
  });
  return nehmen.length;
}
