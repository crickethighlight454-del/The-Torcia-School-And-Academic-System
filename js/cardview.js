import { isNinth } from './grading.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const cb = (on, label) => `<span class="rc-cb"><i class="${on ? 'on' : ''}"></i>${label}</span>`;
const arr = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);

const KEY_STD = [['A+','90 – 100','Outstanding'],['A','80 – 89','Excellent'],['B','70 – 79','Very Good'],['C','60 – 69','Good'],['D','50 – 59','Satisfactory'],['E','40 – 49','Needs Improvement'],['F','Below 40','Fail']];
const KEY_9 = [['A+','80 – 100','Excellent'],['A','70 – 79','Very Good'],['B','60 – 69','Good'],['C','50 – 59','Fair'],['D','40 – 49','Satisfactory'],['E','33 – 39','Pass'],['F','Below 33','Fail (Re-appear)']];

function keyTable(rows) {
  return `<table class="rc-key"><thead><tr><th>GRADE</th><th>MARKS %</th><th>REMARK</th></tr></thead><tbody>${
    rows.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td class="l">${r[2]}</td></tr>`).join('')}</tbody></table>`;
}

export function renderCard(c) {
  const ninth = isNinth(c);
  const subs = arr(c.subjects);
  const st = arr(c.statusMarks);
  const rowH = ninth ? Math.max(30, Math.min(46, Math.floor(250 / Math.max(subs.length, 1)))) : Math.max(34, Math.min(64, Math.floor(256 / Math.max(subs.length, 1))));
  const a = c.attendance;
  const rem = c.remarks || {};
  const as = c.assets || {};

  const rows = subs.map((s, i) => {
    const star = s.flagged ? ' *' : '';
    const ob = s.absent ? `ABSENT${ninth ? '' : ' *'}` : `${s.obtained ?? 0}${star}`;
    const pct = s.absent ? '—' : `${s.percent ?? 0}%`;
    const gr = s.absent ? (ninth ? 'FAIL' : '—') : (s.grade || '—');
    const w = s.absent ? 0 : Math.max(0, Math.min(100, s.percent ?? 0));
    return `<tr style="height:${rowH}px"><td class="n">${i + 1}</td><td class="sub">${esc(s.subject)}</td>
      <td><b>${s.total}</b></td><td><b>${ob}</b></td><td><b>${pct}</b></td><td><b>${esc(gr)}</b></td>
      <td>${s.highest ?? ''}</td><td class="pf"><div class="bar"><i style="width:${w}%"></i></div></td></tr>`;
  }).join('');

  const statusRow = ninth
    ? `${cb(st.includes('PASS'), 'PASS')}${cb(st.includes('FAIL'), 'FAIL')}${cb(st.includes('REPEAT'), 'REPEAT (RE-APPEAR)')}<span class="note">Pass marks: 33% in each subject</span>`
    : `${cb(st.includes('PASS'), 'PASS')}${cb(st.includes('FAIL'), 'FAIL')}${cb(st.includes('PROMOTED'), 'PROMOTED')}${cb(st.includes('DETAINED'), 'DETAINED')}<span class="note">Pass marks: 40% in each subject</span>`;

  const lower = ninth
    ? `<div class="rc-box"><div class="rc-bt">GRADING KEY</div>${keyTable(KEY_9).replace('<table class="rc-key"', '<table class="rc-key wide"')}</div>`
    : `<div class="rc-two">
        <div class="rc-box"><div class="rc-bt">ATTENDANCE &amp; CONDUCT</div>
          <table class="rc-att"><thead><tr><th>WORKING<br>DAYS</th><th>DAYS<br>PRESENT</th><th>DAYS<br>ABSENT</th><th>ON<br>LEAVE</th><th>ATTEND.<br>%</th></tr></thead>
          <tbody><tr><td><b>${a?.working ?? ''}</b></td><td><b>${a?.present ?? ''}</b></td><td><b>${a?.absent ?? ''}</b></td><td><b>${a?.leave ?? ''}</b></td><td><b>${a ? a.percent + '%' : ''}</b></td></tr></tbody></table>
          <div class="rc-conduct"><b>Conduct:</b> ${cb(false,'Excellent')}${cb(false,'Good')}${cb(false,'Satisfactory')}${cb(false,'Needs Work')}</div>
        </div>
        <div class="rc-box"><div class="rc-bt">GRADING KEY</div>${keyTable(KEY_STD)}</div>
      </div>`;

  const remarks = ninth
    ? `<div class="rc-box rc-rem"><div class="rc-bt light">PRINCIPAL'S REMARKS</div><p>${esc(rem.principal)}</p></div>`
    : `<div class="rc-two rem2"><div class="rc-box rc-rem"><div class="rc-bt light">CLASS TEACHER'S REMARKS</div><p>${esc(rem.teacher)}</p></div>
       <div class="rc-box rc-rem"><div class="rc-bt light">PRINCIPAL'S REMARKS</div><p>${esc(rem.principal)}</p></div></div>`;

  const decl = ninth
    ? `<div class="rc-decl center">Result Declared On: &nbsp;<b><i>${esc(c.declaredOn)}</i></b></div>`
    : `<div class="rc-decl"><span>Promoted to Class: <b><i>${esc(c.promotedTo)}</i></b></span><span>Result Declared On: <b><i>${esc(c.declaredOn)}</i></b></span><span>New Session Begins On: <u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u></span></div>`;

  const sigT = as.sigTeacher ? `<img src="assets/${esc(as.sigTeacher)}.png" alt="">` : '';
  const sigP = as.sigPrincipal ? `<img src="assets/${esc(as.sigPrincipal)}.png" alt="">` : '';
  const sigs = ninth
    ? `<div class="rc-sigs one"><div class="sg"><div class="im">${sigP}</div><div class="ln"></div><b>Principal</b><small>Signature</small></div></div>`
    : `<div class="rc-sigs"><div class="sg"><div class="im">${sigT}</div><div class="ln"></div><b>Class Incharge</b><small>Signature</small></div>
       <div class="sg"><div class="im">${sigP}</div><div class="ln"></div><b>Principal</b><small>Signature</small></div></div>`;

  return `<div class="rc-sheet${ninth ? ' ninth' : ''}">
    <i class="rc-corner tl"></i><i class="rc-corner tr"></i><i class="rc-corner bl"></i><i class="rc-corner br"></i>
    <div class="rc-frame"></div><img class="rc-wm" src="assets/watermark.png" alt="">
    <div class="rc-in">
      <header class="rc-head">
        <img class="rc-logo" src="assets/logo.png" alt="">
        <div class="rc-title"><div class="t1">THE TORCIA</div><div class="t2">SCHOOL AND ACADEMIC SYSTEM</div>
          <div class="t3"><span class="ln"></span>&#9670;<em>MEHRAYWALA</em>&#9670;<span class="ln"></span></div></div>
        <div class="rc-side"><div class="bx"><small>RESULT CARD NO.</small><b>${esc(c.cardNo)}</b></div><div class="bx"><small>SESSION</small><b>2025 – 2026</b></div></div>
      </header>
      <div class="rc-bar">ANNUAL EXAMINATION 2026 &nbsp;·&nbsp; RESULT CARD</div>
      <section class="rc-info">
        <div class="fl">
          <div class="r2"><div class="f"><label>Student's Name:</label><span>${esc(c.name)}</span></div><div class="f"><label>Father's Name:</label><span>${esc(c.father)}</span></div></div>
          <div class="r3"><div class="f"><label>Class:</label><span>${esc(c.className)}</span></div><div class="f"><label>Section:</label><span>${esc(c.section)}</span></div><div class="f"><label>Roll No:</label><span>${esc(c.roll)}</span></div></div>
          <div class="r3"><div class="f"><label>GR / Reg. No:</label><span>${esc(c.grNo)}</span></div><div class="f"><label>Date of Birth:</label><span>${esc(c.dob)}</span></div><div class="f"><label>Date of Issue:</label><span>${esc(c.issueDate)}</span></div></div>
        </div>
        <div class="photo">PASTE<br>PHOTO</div>
      </section>
      <div class="rc-bt big">ACADEMIC PERFORMANCE</div>
      <table class="rc-tbl"><thead><tr><th class="n">#</th><th>SUBJECT</th><th>TOTAL<br>MARKS</th><th>OBTAINED<br>MARKS</th><th>%</th><th>GRADE</th><th>CLASS<br>HIGHEST</th><th>PERFORMANCE</th></tr></thead>
        <tbody>${rows}<tr class="gt"><td></td><td class="sub"><b>GRAND TOTAL</b></td><td><b>${c.totalMarks}</b></td><td><b>${c.obtained}</b></td><td><b>${Number(c.percentage).toFixed(2)}%</b></td><td><b>${esc(c.grade)}</b></td><td></td><td></td></tr></tbody></table>
      <table class="rc-sum"><thead><tr><th>TOTAL MARKS</th><th>MARKS OBTAINED</th><th>PERCENTAGE</th><th>OVERALL GRADE</th><th>POSITION IN CLASS</th><th>CLASS STRENGTH</th></tr></thead>
        <tbody><tr><td>${c.totalMarks}</td><td>${c.obtained}</td><td>${Number(c.percentage).toFixed(2)}%</td><td>${esc(c.grade)}</td><td>${esc(c.position)}</td><td>${c.strength ?? ''}</td></tr></tbody></table>
      <div class="rc-status">${statusRow}</div>
      ${c.reappear ? `<div class="rc-reapp"><b>RE-APPEAR / REPEAT IN:</b> ${esc(c.reappear)}</div>` : ''}
      ${lower}
      ${remarks}
      ${decl}
      ${sigs}
      <footer class="rc-foot"><span>The Torcia School And Academic System, Mehray Wala</span><span>Principal Contact: 0331-7438174</span><span>Overwriting invalidates this card unless attested by the Principal.</span></footer>
    </div></div>`;
}

/** Puts the card into `host`, scaled to fit the available width. Returns a refit() function. */
export function mountCard(host, card) {
  host.innerHTML = `<div class="rc-wrap"><div class="rc-scale">${renderCard(card)}</div></div>`;
  const wrap = host.firstElementChild, scale = wrap.firstElementChild;
  const fit = () => {
    const cs = getComputedStyle(host);
    const avail = host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const k = Math.min(1, (avail > 0 ? avail : 794) / 794);
    scale.style.transform = `scale(${k})`;
    wrap.style.width = `${794 * k}px`; wrap.style.height = `${1123 * k}px`;
  };
  fit(); window.addEventListener('resize', fit);
  return fit;
}

const fileSafe = s => String(s || '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
export const cardFileName = c => `Result_Card_${fileSafe(c.name)}_${fileSafe(c.className)}_Roll_${fileSafe(c.roll)}`;

export async function downloadPdf(card) {
  if (!window.html2canvas || !window.jspdf) throw new Error('PDF library not loaded');
  // Render the card at full size, on-screen at the top-left (most reliable for html2canvas),
  // hidden behind a "Preparing PDF…" overlay so the visitor only sees a short loading message.
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:794px;height:1123px;background:#fff;z-index:2147483646';
  host.innerHTML = renderCard(card);
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#13161d;color:#fff;display:grid;place-items:center;font:600 18px system-ui,sans-serif';
  veil.textContent = 'Preparing PDF…';
  document.body.append(host, veil);
  try {
    await Promise.all([...host.querySelectorAll('img')].map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; })));
    const canvas = await window.html2canvas(host.firstElementChild, { scale: 2, backgroundColor: '#ffffff', useCORS: true, scrollX: 0, scrollY: 0, width: 794, height: 1123 });
    const pdf = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, 595.28, 841.89);
    pdf.save(`${cardFileName(card)}.pdf`);
  } finally { host.remove(); veil.remove(); }
}
