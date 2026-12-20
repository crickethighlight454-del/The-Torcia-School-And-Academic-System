import { db, ref, get } from './firebase.js';
import { mountCard, downloadPdf, esc } from './cardview.js';

const $ = id => document.getElementById(id);
const classSel = $('classSel'), q = $('q'), list = $('list'), msg = $('msg');
let students = [];       // [{id,name,father,roll,section}] of the selected class
let current = null;      // card being viewed

const validId = s => /^[A-Za-z0-9-]{3,40}$/.test(s || '');
const byRoll = (a, b) => (parseInt(a.roll, 10) || 9999) - (parseInt(b.roll, 10) || 9999) || a.name.localeCompare(b.name);

async function loadClasses() {
  try {
    const snap = await get(ref(db, 'classList'));
    const v = snap.val() || {};
    const items = Object.entries(v).sort((a, b) => a[1].order - b[1].order);
    classSel.innerHTML = '<option value="">— Select class —</option>' +
      items.map(([k, c]) => `<option value="${esc(k)}">${esc(c.label)}</option>`).join('');
    classSel.disabled = false;
    if (!items.length) msg.textContent = 'No classes found yet.';
  } catch (e) {
    classSel.innerHTML = '<option value="">Could not load</option>';
    msg.textContent = 'Could not connect to the database. Please check your internet and try again.';
    console.error(e);
  }
}

async function loadClass(key) {
  students = []; list.innerHTML = ''; q.value = '';
  if (!key) { q.disabled = true; msg.textContent = ''; return; }
  msg.textContent = 'Loading students…';
  try {
    const snap = await get(ref(db, `classes/${key}`));
    const v = snap.val() || {};
    students = Object.entries(v).map(([id, s]) => ({ id, ...s })).sort(byRoll);
    q.disabled = false; q.focus();
    render();
  } catch (e) { msg.textContent = 'Could not load this class. Please try again.'; console.error(e); }
}

function render() {
  const t = q.value.trim().toLowerCase();
  const rows = !t ? students : students.filter(s =>
    String(s.roll).toLowerCase() === t || (/^\d+$/.test(t) && String(s.roll).startsWith(t)) ||
    s.name.toLowerCase().includes(t) || (s.father || '').toLowerCase().includes(t));
  msg.textContent = rows.length ? `${rows.length} student${rows.length > 1 ? 's' : ''} ${t ? 'found' : 'in this class'}` : 'No student found. Check the spelling or roll number.';
  list.innerHTML = rows.map(s => `<li><button class="row" data-id="${esc(s.id)}">
      <span class="roll">${esc(s.roll)}</span>
      <span class="who"><b>${esc(s.name)}</b><small>S/D of ${esc(s.father || '—')}</small></span>
      <span class="go">View →</span></button></li>`).join('');
}

async function openCard(id, push = true) {
  if (!validId(id)) { msg.textContent = 'Invalid result card link.'; return; }
  $('finder').hidden = true; $('viewer').hidden = false;
  $('cardHost').innerHTML = '<p class="muted center">Loading result card…</p>';
  try {
    const snap = await get(ref(db, `cards/${id}`));
    if (!snap.exists()) {
      $('cardHost').innerHTML = '<p class="muted center">Result card not found. Please check the QR code / link.</p>';
      current = null; return;
    }
    current = snap.val();
    mountCard($('cardHost'), current);
    if (push) history.pushState({ card: id }, '', `?card=${encodeURIComponent(id)}`);
    window.scrollTo(0, 0);
  } catch (e) {
    $('cardHost').innerHTML = '<p class="muted center">Could not load the result card. Please try again.</p>'; console.error(e);
  }
}

function closeCard() {
  $('viewer').hidden = true; $('finder').hidden = false; current = null;
  if (location.search) history.pushState({}, '', location.pathname);
}

classSel.addEventListener('change', () => loadClass(classSel.value));
q.addEventListener('input', render);
list.addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) openCard(b.dataset.id); });
$('backBtn').addEventListener('click', closeCard);
$('printBtn').addEventListener('click', () => window.print());
$('dlBtn').addEventListener('click', async ev => {
  if (!current) return;
  const btn = ev.currentTarget; btn.disabled = true; const old = btn.textContent; btn.textContent = 'Preparing PDF…';
  try { await downloadPdf(current); }
  catch (e) { console.error(e); alert('Could not create the PDF automatically. Use the Print button and choose "Save as PDF".'); }
  finally { btn.disabled = false; btn.textContent = old; }
});
window.addEventListener('popstate', () => {
  const id = new URLSearchParams(location.search).get('card');
  if (id) openCard(id, false); else { $('viewer').hidden = true; $('finder').hidden = false; }
});

loadClasses();
const first = new URLSearchParams(location.search).get('card');
if (first) openCard(first, false);
