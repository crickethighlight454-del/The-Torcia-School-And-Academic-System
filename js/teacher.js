import { db, auth, ref, get, update, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail } from './firebase.js';
import { recalc, isNinth, STATUS_OPTIONS } from './grading.js';
import { mountCard, downloadPdf, esc } from './cardview.js';
import { rankClass, buildPages, mountPages, downloadPagesPdf } from './positions.js';

const $ = id => document.getElementById(id);
const S = { cards: {}, classList: {}, user: null };
const arr = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
const clone = o => JSON.parse(JSON.stringify(o));

function toast(text, bad) {
  const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = text;
  document.body.appendChild(t); setTimeout(() => t.remove(), bad ? 6000 : 2600);
}
const authMsg = e => ({
  'auth/invalid-credential': 'Wrong email or password.', 'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.', 'auth/invalid-email': 'Please enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'No internet connection.', 'auth/user-disabled': 'This account has been disabled.'
}[e.code] || ('Login failed (' + (e.code || e.message) + ').'));

/* ------------------------------ AUTH ------------------------------ */
$('loginBtn').addEventListener('click', doLogin);
$('pass').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
async function doLogin() {
  const err = $('loginErr'); err.hidden = true;
  const btn = $('loginBtn'); btn.disabled = true; btn.textContent = 'Logging in…';
  try { await signInWithEmailAndPassword(auth, $('email').value.trim(), $('pass').value); }
  catch (e) { err.textContent = authMsg(e); err.hidden = false; }
  finally { btn.disabled = false; btn.textContent = 'Log in'; }
}
$('forgot').addEventListener('click', async e => {
  e.preventDefault(); const err = $('loginErr'); const em = $('email').value.trim();
  if (!em) { err.textContent = 'Type your email above first, then click "Forgot password?".'; err.hidden = false; return; }
  try { await sendPasswordResetEmail(auth, em); err.hidden = true; toast('Password reset email sent (check spam folder too).'); }
  catch (x) { err.textContent = authMsg(x); err.hidden = false; }
});
$('logoutBtn').addEventListener('click', () => signOut(auth));
onAuthStateChanged(auth, user => {
  S.user = user;
  $('loginBox').hidden = !!user; $('app').hidden = !user; $('logoutBtn').hidden = !user;
  if (user) loadAll(); else { S.cards = {}; $('rows').innerHTML = ''; }
});

/* ------------------------------ DATA ------------------------------ */
async function loadAll() {
  try {
    const [cl, cd] = await Promise.all([get(ref(db, 'classList')), get(ref(db, 'cards'))]);
    S.classList = cl.val() || {}; S.cards = cd.val() || {};
    fillClassFilter(); renderRows();
  } catch (e) {
    console.error(e);
    toast(/permission/i.test(e.message) ? 'Permission denied – publish database.rules.json in Firebase Console (Realtime Database → Rules).' : 'Could not load data: ' + e.message, true);
  }
}
const classOrder = k => S.classList[k]?.order ?? 99;
function fillClassFilter(keep) {
  const cur = keep ?? $('fClass').value;
  const items = Object.entries(S.classList).sort((a, b) => a[1].order - b[1].order);
  $('fClass').innerHTML = '<option value="">All classes</option>' + items.map(([k, c]) => `<option value="${esc(k)}">${esc(c.label)}</option>`).join('');
  $('fClass').value = cur && S.classList[cur] ? cur : '';
}
function resultTag(c) {
  const m = arr(c.statusMarks);
  if (m.includes('REPEAT') || m.includes('FAIL')) return '<span class="tag bad">' + (m.includes('REPEAT') ? 'Repeat' : 'Fail') + '</span>';
  if (m.includes('PASS')) return '<span class="tag">Pass</span>';
  return '<span class="muted">—</span>';
}
function renderRows() {
  const k = $('fClass').value, t = $('fQ').value.trim().toLowerCase();
  const rows = Object.values(S.cards).filter(c => (!k || c.classKey === k) &&
    (!t || [c.name, c.father, c.roll, c.cardNo].some(x => String(x || '').toLowerCase().includes(t))))
    .sort((a, b) => classOrder(a.classKey) - classOrder(b.classKey) || (parseInt(a.roll, 10) || 0) - (parseInt(b.roll, 10) || 0));
  $('count').textContent = `${rows.length} student${rows.length === 1 ? '' : 's'}`;
  $('rows').innerHTML = rows.map(c => `<tr>
    <td><b>${esc(c.roll)}</b></td><td>${esc(c.name)}<br><small class="muted">${esc(c.father)} · ${esc(c.cardNo)}</small></td>
    <td>${esc(c.className)}</td><td>${Number(c.percentage).toFixed(1)}%</td><td><b>${esc(c.grade)}</b></td><td>${esc(c.position)}</td><td>${resultTag(c)}</td>
    <td class="act"><button class="btn ghost small" data-a="view" data-id="${esc(c.cardNo)}">View</button>
    <button class="btn small" data-a="edit" data-id="${esc(c.cardNo)}">Edit</button>
    <button class="btn danger small" data-a="del" data-id="${esc(c.cardNo)}">Delete</button></td></tr>`).join('')
    || '<tr><td colspan="8" class="muted" style="text-align:center;padding:24px">No students found.</td></tr>';
  if (!$('listsView').hidden) renderLists();
}
$('fClass').addEventListener('change', renderRows);
$('fQ').addEventListener('input', renderRows);
$('rows').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const c = S.cards[b.dataset.id]; if (!c) return;
  if (b.dataset.a === 'view') openView(c); else if (b.dataset.a === 'edit') openEditor(c); else deleteCard(c);
});
$('addBtn').addEventListener('click', () => openEditor(null));

/* ------------------------------ VIEW ------------------------------ */
let viewing = null;
function openView(c) { viewing = c; $('viewModal').hidden = false; mountCard($('vHost'), c); }
$('vClose').addEventListener('click', () => { $('viewModal').hidden = true; });
$('vPrint').addEventListener('click', () => printAs('card'));
$('vDl').addEventListener('click', async ev => {
  const b = ev.currentTarget; b.disabled = true;
  try { await downloadPdf(viewing); } catch (e) { toast('PDF failed – use Print → Save as PDF.', true); console.error(e); }
  b.disabled = false;
});

/* ------------------------------ SAVE / DELETE ------------------------------ */
const clean = o => JSON.parse(JSON.stringify(o));      // drops undefined (Firebase rejects it)
const idx = c => ({ name: c.name, father: c.father || '', roll: String(c.roll), section: c.section || '' });

function strengthUpdates(classKey, ids, updates) {
  ids.forEach(id => { updates[`cards/${id}/strength`] = ids.length; });
}
async function persist(card, isNew) {
  const k = card.classKey;
  const updates = {};
  const ids = Object.values(S.cards).filter(c => c.classKey === k).map(c => c.cardNo);
  if (isNew && !ids.includes(card.cardNo)) ids.push(card.cardNo);
  card.strength = ids.length;
  card.updatedAt = Date.now();
  // keep every card's position in this class in step with the Position List
  const peers = Object.values(S.cards).filter(c => c.classKey === k && c.cardNo !== card.cardNo).concat(card);
  rankClass(peers).forEach(r => {
    if (r.c.cardNo === card.cardNo) card.position = r.label;
    else if (r.c.position !== r.label) updates[`cards/${r.c.cardNo}/position`] = r.label;
  });
  updates[`cards/${card.cardNo}`] = clean(card);
  updates[`classes/${k}/${card.cardNo}`] = idx(card);
  if (!S.classList[k]) updates[`classList/${k}`] = { label: card.className, order: Object.keys(S.classList).length ? Math.max(...Object.values(S.classList).map(x => x.order)) + 1 : 0 };
  ids.filter(id => id !== card.cardNo).forEach(id => { updates[`cards/${id}/strength`] = ids.length; });
  await update(ref(db), updates);
  S.cards[card.cardNo] = card;
  ids.forEach(id => { if (S.cards[id]) S.cards[id].strength = ids.length; });
  Object.entries(updates).forEach(([pth, v]) => { const m = pth.match(/^cards\/([^/]+)\/position$/); if (m && S.cards[m[1]]) S.cards[m[1]].position = v; });
  if (!S.classList[k]) S.classList[k] = updates[`classList/${k}`];
}
async function deleteCard(c) {
  if (!confirm(`Delete ${c.name} (${c.className}, roll ${c.roll}) permanently?\nThis cannot be undone.`)) return;
  const updates = { [`cards/${c.cardNo}`]: null, [`classes/${c.classKey}/${c.cardNo}`]: null };
  const rest = Object.values(S.cards).filter(x => x.classKey === c.classKey && x.cardNo !== c.cardNo).map(x => x.cardNo);
  rest.forEach(id => { updates[`cards/${id}/strength`] = rest.length; });
  rankClass(rest.map(id => S.cards[id])).forEach(r => { if (r.c.position !== r.label) updates[`cards/${r.c.cardNo}/position`] = r.label; });
  try {
    await update(ref(db), updates);
    delete S.cards[c.cardNo]; rest.forEach(id => { S.cards[id].strength = rest.length; });
    Object.entries(updates).forEach(([pth, v]) => { const m = pth.match(/^cards\/([^/]+)\/position$/); if (m && S.cards[m[1]]) S.cards[m[1]].position = v; });
    renderRows(); toast('Deleted.');
  } catch (e) { console.error(e); toast('Delete failed: ' + e.message, true); }
}

/* ------------------------------ EDITOR ------------------------------ */
function nextCardNo(key) {
  const nums = Object.values(S.cards).filter(c => c.classKey === key).map(c => parseInt(String(c.cardNo).split('-').pop(), 10) || 0);
  return `TSAS-2026-${key}-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0')}`;
}
function blankFor(key, label) {
  const sib = Object.values(S.cards).filter(c => c.classKey === key).sort((a, b) => (parseInt(a.roll, 10) || 0) - (parseInt(b.roll, 10) || 0))[0];
  const ninth = key === 'P9' || label === '9th';
  const subjects = sib ? arr(sib.subjects).map(s => ({ subject: s.subject, total: s.total, highest: 0 }))
    : (ninth ? ['English','Urdu','Mathematics','Islamiyat','Chemistry','Biology'] : ['English','Urdu','Mathematics']).map(n => ({ subject: n, total: ninth ? 50 : 100, highest: 0 }));
  return {
    cardNo: nextCardNo(key), classKey: key, className: label, name: '', father: '', section: sib?.section || '', roll: '', grNo: '', dob: '',
    issueDate: sib?.issueDate || '', declaredOn: sib?.declaredOn || '', promotedTo: sib?.promotedTo || '', position: '', reappear: '',
    subjects, statusMarks: ninth ? ['PASS'] : ['PASS', 'PROMOTED'], remarks: { teacher: '', principal: '' },
    attendance: ninth ? undefined : { working: sib?.attendance?.working || 156, present: 0, leave: 0 },
    assets: sib?.assets || {}, totalMarks: 0, obtained: 0, percentage: 0, grade: 'F'
  };
}
let editBase = null, editIsNew = false;

function openEditor(card) {
  editIsNew = !card;
  if (card) editBase = clone(card);
  else {
    const k = $('fClass').value;
    if (k && S.classList[k]) { editBase = blankFor(k, S.classList[k].label); return buildForm(); }  // class already filtered
    return chooseClassThenEdit('');
  }
  buildForm();
}
function chooseClassThenEdit(preKey) {
  const items = Object.entries(S.classList).sort((a, b) => a[1].order - b[1].order);
  $('editModal').hidden = false;
  $('editBody').innerHTML = `<h3>Add student – choose class</h3>
    <div class="grid"><div class="field"><label>Class</label><select id="ncSel">${items.map(([k, c]) => `<option value="${esc(k)}" ${k === preKey ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}<option value="__new">➕ New class…</option></select></div>
    <div class="field" id="ncL" hidden><label>New class name (e.g. 8th)</label><input id="ncLabel"></div>
    <div class="field" id="ncK" hidden><label>Short code (2–3 letters/digits, e.g. 08)</label><input id="ncKey" maxlength="3"></div></div>
    <div class="actions"><button class="btn ghost" id="ncCancel">Cancel</button><button class="btn" id="ncGo">Continue</button></div>`;
  const sel = $('ncSel'); const tog = () => { $('ncL').hidden = $('ncK').hidden = sel.value !== '__new'; }; sel.addEventListener('change', tog); tog();
  $('ncCancel').onclick = () => { $('editModal').hidden = true; };
  $('ncGo').onclick = () => {
    let key = sel.value, label;
    if (key === '__new') {
      label = $('ncLabel').value.trim(); key = $('ncKey').value.trim().toUpperCase();
      if (!label || !/^[A-Z0-9]{2,3}$/.test(key)) return toast('Enter a class name and a 2–3 character code (letters/digits).', true);
      if (S.classList[key]) return toast('That code already exists.', true);
    } else label = S.classList[key].label;
    editBase = blankFor(key, label); buildForm();
  };
}

const statusValue = c => arr(c.statusMarks).join(',');
function buildForm() {
  const c = editBase, ninth = isNinth(c);
  const opts = (ninth ? STATUS_OPTIONS.ninth : STATUS_OPTIONS.std).map(([v, l]) => `<option value="${v}" ${v === statusValue(c) ? 'selected' : ''}>${l}</option>`).join('');
  const inp = (n, label, v, extra = '') => `<div class="field"><label>${label}</label><input name="${n}" value="${esc(v ?? '')}" ${extra}></div>`;
  $('editModal').hidden = false;
  $('editBody').innerHTML = `
  <h3>${editIsNew ? 'Add student' : 'Edit result'} <small class="muted">· ${esc(c.className)} · ${esc(c.cardNo)}</small></h3>
  <form id="ef" autocomplete="off">
    <div class="grid">
      ${inp('name', "Student's name *", c.name)}${inp('father', "Father's name", c.father)}
      ${inp('roll', 'Roll no. *', c.roll, 'inputmode="numeric"')}${inp('section', 'Section', c.section)}
      ${inp('grNo', 'GR / Reg. no.', c.grNo)}${inp('dob', 'Date of birth', c.dob, 'placeholder="dd-mm-yyyy"')}
      ${inp('issueDate', 'Date of issue', c.issueDate)}${inp('declaredOn', 'Result declared on', c.declaredOn)}
      ${inp('position', 'Position in class (auto-updated)', c.position)}
      <div class="field"><label>Result</label><select name="status">${opts}</select></div>
      ${ninth ? inp('reappear', 'Re-appear / repeat in (subjects)', c.reappear) : inp('promotedTo', 'Promoted to class', c.promotedTo)}
    </div>

    <div class="sec-t">Subjects &amp; marks</div>
    <table class="sub-tbl"><thead><tr><th>Subject</th><th>Total</th><th>Obtained</th><th class="chk">Absent</th><th class="chk">Mark *</th><th>Class high</th><th>Result</th><th></th></tr></thead>
      <tbody id="srows">${arr(c.subjects).map(subRow).join('')}</tbody></table>
    <button type="button" class="btn ghost small" id="addSub">+ Add subject</button>
    <div class="preview" id="prev"></div>

    ${ninth ? '' : `<div class="sec-t">Attendance</div>
    <div class="grid">${inp('working', 'Working days', c.attendance?.working, 'inputmode="numeric"')}${inp('present', 'Days present', c.attendance?.present, 'inputmode="numeric"')}${inp('leave', 'Days on leave', c.attendance?.leave ?? 0, 'inputmode="numeric"')}</div>
    <p class="muted" style="margin:6px 0 0">Absent days and attendance % are calculated automatically.</p>`}

    <div class="sec-t">Remarks</div>
    <div class="grid" style="grid-template-columns:1fr">
      ${ninth ? '' : `<div class="field"><label>Class teacher's remarks</label><textarea name="rTeacher" rows="3">${esc(c.remarks?.teacher)}</textarea></div>`}
      <div class="field"><label>Principal's remarks</label><textarea name="rPrincipal" rows="3">${esc(c.remarks?.principal)}</textarea></div>
    </div>
    <div class="actions"><button type="button" class="btn ghost" id="eCancel">Cancel</button><button type="submit" class="btn ok" id="eSave">Save changes</button></div>
  </form>`;
  const f = $('ef');
  f.addEventListener('input', refreshPreview);
  f.addEventListener('submit', onSave);
  $('eCancel').onclick = () => { $('editModal').hidden = true; };
  $('addSub').onclick = () => { $('srows').insertAdjacentHTML('beforeend', subRow({ subject: '', total: ninth ? 50 : 100, highest: 0 })); refreshPreview(); };
  $('srows').addEventListener('click', e => { if (e.target.closest('.rm')) { e.target.closest('tr').remove(); refreshPreview(); } });
  refreshPreview();
}
function subRow(s) {
  return `<tr class="srow"><td><input data-f="subject" value="${esc(s.subject)}" style="min-width:120px"></td>
  <td><input data-f="total" value="${esc(s.total)}" inputmode="numeric" style="width:64px"></td>
  <td><input data-f="obtained" value="${s.absent ? '' : esc(s.obtained ?? '')}" inputmode="numeric" style="width:70px"></td>
  <td class="chk"><input type="checkbox" data-f="absent" ${s.absent ? 'checked' : ''}></td>
  <td class="chk"><input type="checkbox" data-f="flagged" ${s.flagged ? 'checked' : ''}></td>
  <td><input data-f="highest" value="${esc(s.highest ?? 0)}" inputmode="numeric" style="width:64px"></td>
  <td class="calc"></td><td><button type="button" class="btn ghost small rm" title="Remove subject">✕</button></td></tr>`;
}
function readForm() {
  const f = $('ef'), g = n => f.elements[n]; const c = clone(editBase);
  const ninth = isNinth(c);
  c.name = g('name').value.trim(); c.father = g('father').value.trim(); c.roll = g('roll').value.trim(); c.section = g('section').value.trim();
  c.grNo = g('grNo').value.trim(); c.dob = g('dob').value.trim(); c.issueDate = g('issueDate').value.trim(); c.declaredOn = g('declaredOn').value.trim();
  c.position = g('position').value.trim();
  c.statusMarks = g('status').value ? g('status').value.split(',') : [];
  if (ninth) c.reappear = g('reappear').value.trim(); else c.promotedTo = g('promotedTo').value.trim();
  c.subjects = [...f.querySelectorAll('tr.srow')].map(tr => {
    const v = k => tr.querySelector(`[data-f="${k}"]`);
    return { subject: v('subject').value.trim(), total: Number(v('total').value) || 0, obtained: Number(v('obtained').value) || 0,
      absent: v('absent').checked, flagged: v('flagged').checked, highest: Number(v('highest').value) || 0 };
  });
  if (!ninth) c.attendance = { working: g('working').value, present: g('present').value, leave: g('leave').value };
  c.remarks = { principal: g('rPrincipal').value.trim() };
  if (!ninth) c.remarks.teacher = g('rTeacher').value.trim();
  return recalc(c);
}
function refreshPreview() {
  const c = readForm();
  [...document.querySelectorAll('#srows tr.srow')].forEach((tr, i) => {
    const s = c.subjects[i]; tr.querySelector('.calc').textContent = s.absent ? 'Absent' : `${s.percent}% · ${s.grade}`;
  });
  const over = c.subjects.some(s => !s.absent && s.obtained > s.total);
  $('prev').innerHTML = `<b>Total:</b> ${c.obtained} / ${c.totalMarks} &nbsp;·&nbsp; <b>Percentage:</b> ${c.percentage.toFixed(2)}% &nbsp;·&nbsp; <b>Grade:</b> ${esc(c.grade)}` +
    (c.attendance ? ` &nbsp;·&nbsp; <b>Attendance:</b> ${c.attendance.percent}%` : '') +
    (over ? '<br><span style="color:var(--bad)">⚠ Obtained marks are higher than total marks in a subject.</span>' : '');
}
async function onSave(e) {
  e.preventDefault();
  const c = readForm();
  if (!c.name || !c.roll) return toast('Student name and roll number are required.', true);
  if (!c.subjects.length || c.subjects.some(s => !s.subject)) return toast('Every subject needs a name.', true);
  if (c.subjects.some(s => !s.absent && s.obtained > s.total)) return toast('Obtained marks cannot be more than total marks.', true);
  const dup = Object.values(S.cards).find(x => x.classKey === c.classKey && String(x.roll) === c.roll && x.cardNo !== c.cardNo);
  if (dup && !confirm(`Roll ${c.roll} already belongs to ${dup.name} in this class. Save anyway?`)) return;
  const btn = $('eSave'); btn.disabled = true; btn.textContent = 'Saving…';
  try {
    await persist(c, editIsNew);
    $('editModal').hidden = true; renderRows(); fillClassFilter($('fClass').value); toast('Saved ✔');
  } catch (err) {
    console.error(err);
    toast(/permission/i.test(err.message) ? 'Permission denied – check the database rules.' : 'Save failed: ' + err.message, true);
    btn.disabled = false; btn.textContent = 'Save changes';
  }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('editModal').hidden = true; $('viewModal').hidden = true; } });

/* ------------------------------ IMPORT (import.json) ------------------------------ */
$('impBtn').addEventListener('click', () => $('impFile').click());
$('impFile').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  let d;
  try { d = JSON.parse(await file.text()); } catch { return toast('This is not a valid JSON file.', true); }
  if (!d.cards || !d.classes || !d.classList) return toast('Wrong file: please choose import.json.', true);
  const n = Object.keys(d.cards).length;
  if (!confirm(`Import ${n} result cards?\nCards with the same card number will be overwritten.`)) return;
  const updates = {};
  Object.entries(d.classList).forEach(([k, v]) => { updates[`classList/${k}`] = v; });
  Object.entries(d.classes).forEach(([k, v]) => { updates[`classes/${k}`] = v; });
  Object.entries(d.cards).forEach(([k, v]) => { updates[`cards/${k}`] = v; });
  const b = $('impBtn'); b.disabled = true; b.textContent = 'Importing…';
  try { await update(ref(db), updates); await loadAll(); toast(`Imported ${n} cards ✔`); }
  catch (err) { console.error(err); toast(/permission/i.test(err.message) ? 'Permission denied – publish the database rules first.' : 'Import failed: ' + err.message, true); }
  finally { b.disabled = false; b.textContent = 'Import data'; }
});

/* ------------------------------ POSITION LISTS ------------------------------ */
function printAs(mode) { document.body.dataset.print = mode; window.print(); }
window.addEventListener('afterprint', () => { delete document.body.dataset.print; });
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === b));
  const lists = b.dataset.tab === 'lists';
  $('studentsView').hidden = lists; $('listsView').hidden = !lists;
  if (lists) renderLists();
}));
const classKeys = () => Object.entries(S.classList).sort((a, b) => a[1].order - b[1].order).map(e => e[0]);
let listPages = [];
function renderLists() {
  const sel = $('lClass'), cur = sel.value;
  sel.innerHTML = '<option value="">All classes</option>' + classKeys().map(k => `<option value="${esc(k)}">${esc(S.classList[k].label)}</option>`).join('');
  sel.value = S.classList[cur] ? cur : '';
  listPages = [];
  (sel.value ? [sel.value] : classKeys()).forEach(k => {
    const cards = Object.values(S.cards).filter(c => c.classKey === k);
    if (cards.length) listPages.push(...buildPages(S.classList[k].label, cards));
  });
  mountPages($('lHost'), listPages);
  $('lInfo').textContent = `${listPages.length} page${listPages.length === 1 ? '' : 's'} · ${Object.values(S.cards).filter(c => !sel.value || c.classKey === sel.value).length} students`;
}
$('lClass').addEventListener('change', renderLists);
$('lPrint').addEventListener('click', () => printAs('lists'));
$('lDl').addEventListener('click', async ev => {
  const b = ev.currentTarget; b.disabled = true;
  try { await downloadPagesPdf(listPages, 'Position_List_' + ($('lClass').value ? S.classList[$('lClass').value].label : 'All_Classes')); }
  catch (e) { console.error(e); toast('PDF failed – use Print → Save as PDF.', true); }
  b.disabled = false;
});
$('lApply').addEventListener('click', async () => {
  const updates = {}; let n = 0;
  classKeys().forEach(k => rankClass(Object.values(S.cards).filter(c => c.classKey === k)).forEach(r => {
    if (r.c.position !== r.label) { updates[`cards/${r.c.cardNo}/position`] = r.label; n++; }
  }));
  if (!n) return toast('All result cards already show these positions.');
  if (!confirm(`Write the calculated position on ${n} result card${n > 1 ? 's' : ''}? (Old positions will be replaced.)`)) return;
  try {
    await update(ref(db), updates);
    Object.entries(updates).forEach(([p, v]) => { S.cards[p.split('/')[1]].position = v; });
    renderRows(); toast(`Positions updated on ${n} cards ✔`);
  } catch (e) { console.error(e); toast('Failed: ' + e.message, true); }
});
