// Hell/Dunkel sofort setzen, bevor die Seite sichtbar wird.
function themaAnwenden() {
  let wahl = 'auto';
  try { wahl = localStorage.getItem('maschenplan-thema') || 'auto'; } catch (e) { /* kein Speicher */ }
  var dunkel = wahl === 'dunkel' || (wahl === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.thema = dunkel ? 'dunkel' : 'hell';
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = dunkel ? '#1d1a18' : '#f1ece3';
}
themaAnwenden();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themaAnwenden);
