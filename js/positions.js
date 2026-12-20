import { esc } from './cardview.js';
export const ordinal = n => { const m = n % 100; return n + (m >= 11 && m <= 13 ? 'th' : ({1:'st',2:'nd',3:'rd'}[n % 10] || 'th')); };

/** Ranks one class by percentage (ties share a position, shown as "Joint"; next position follows without a gap). */
export function rankClass(cards) {
  const key = c => Math.round((c.totalMarks ? c.obtained / c.totalMarks : 0) * 1e6);
  const rows = cards.map(c => ({ c, k: key(c) })).sort((a, b) => b.k - a.k || (parseInt(a.c.roll, 10) || 0) - (parseInt(b.c.roll, 10) || 0));
  let rank = 0, prev = null;
  rows.forEach(r => { if (r.k !== prev) { rank++; prev = r.k; } r.rank = rank; });   // no gaps: 1st, 1st (Joint), 2nd, 3rd …
  rows.forEach(r => { r.joint = rows.filter(x => x.rank === r.rank).length > 1; r.label = ordinal(r.rank) + (r.joint ? ' (Joint)' : ''); });
  return rows;
}

const PER_PAGE = 34;
export function buildPages(label, cards) {
  const rows = rankClass(cards), n = rows.length, pages = Math.ceil(n / PER_PAGE) || 1;
  const avg = n ? rows.reduce((s, r) => s + (r.c.totalMarks ? 100 * r.c.obtained / r.c.totalMarks : 0), 0) / n : 0;
  const top = rows[0] ? Number(rows[0].c.percentage).toFixed(2) + '%' : '—';
  const out = [];
  for (let p = 0; p < pages; p++) {
    const chunk = rows.slice(p * PER_PAGE, (p + 1) * PER_PAGE);
    const rowH = Math.max(22, Math.min(38, Math.floor(690 / Math.max(chunk.length, 1))));
    const body = chunk.map(r => {
      const cls = r.rank <= 3 ? ` hl t${r.rank}` : '';
      const pos = r.rank <= 3 ? `<span class="medal m${r.rank}">${r.rank}</span>` : '';
      return `<tr class="${cls}" style="height:${rowH}px"><td class="pos">${pos}<b>${ordinal(r.rank)}</b>${r.joint ? '<em>Joint</em>' : ''}</td>
        <td>${esc(r.c.roll)}</td><td class="l"><b>${esc(r.c.name)}</b></td><td class="l">${esc(r.c.father)}</td>
        <td>${r.c.totalMarks}</td><td><b>${r.c.obtained}</b></td><td>${Number(r.c.percentage).toFixed(2)}%</td><td><b>${esc(r.c.grade)}</b></td></tr>`;
    }).join('');
    out.push(`<div class="pl-sheet"><div class="pl-frame"></div><div class="pl-frame2"></div><img class="pl-wm" src="assets/watermark.png" alt="">
      <div class="pl-in">
        <div class="pl-head"><img src="assets/logo.png" alt=""><div class="t"><div class="a">THE TORCIA</div><div class="b">SCHOOL AND ACADEMIC SYSTEM</div><div class="c">M E H R A Y W A L A</div></div>
          <div class="ses"><small>SESSION</small><b>2025 – 2026</b></div></div>
        <div class="pl-banner"><b>POSITION LIST</b><span>ANNUAL EXAMINATION 2026</span></div>
        <div class="pl-meta"><div><small>CLASS</small><b>${esc(label)}</b></div><div><small>STUDENTS</small><b>${n}</b></div>
          <div><small>TOP RESULT</small><b>${top}</b></div><div><small>CLASS AVERAGE</small><b>${avg.toFixed(1)}%</b></div>${pages > 1 ? `<div><small>PAGE</small><b>${p + 1} / ${pages}</b></div>` : ''}</div>
        <table class="pl-tbl"><thead><tr><th>POSITION</th><th>ROLL</th><th class="l">STUDENT NAME</th><th class="l">FATHER'S NAME</th><th>TOTAL<br>MARKS</th><th>OBTAINED<br>MARKS</th><th>%</th><th>GRADE</th></tr></thead><tbody>${body}</tbody></table>
        <div class="pl-sigs"><div><span class="pl-gap"></span><i></i><b>Class Incharge</b></div><div><img class="pl-sig" src="assets/sig_principal_list.png" alt=""><i></i><b>Principal</b></div></div>
        <footer><span>The Torcia School And Academic System, Mehray Wala</span><span>Principal Contact: 0331-7438174</span></footer>
      </div></div>`);
  }
  return out;
}

export function mountPages(host, pages) {
  host.innerHTML = pages.map(p => `<div class="pl-wrap"><div class="pl-scale">${p}</div></div>`).join('');
  host._fit = () => {
    const cs = getComputedStyle(host), avail = host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const k = Math.min(1, (avail > 0 ? avail : 794) / 794);
    host.querySelectorAll('.pl-wrap').forEach(w => { w.firstElementChild.style.transform = `scale(${k})`; w.style.width = 794 * k + 'px'; w.style.height = 1123 * k + 'px'; });
  };
  host._fit();
  if (!window._plResize) { window._plResize = true; window.addEventListener('resize', () => document.querySelectorAll('.card-host').forEach(h => h._fit && h._fit())); }
}

export async function downloadPagesPdf(pages, name) {
  if (!window.html2canvas || !window.jspdf) throw new Error('PDF library not loaded');
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:794px;height:1123px;background:#fff;z-index:2147483646';
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#13161d;color:#fff;display:grid;place-items:center;font:600 18px system-ui,sans-serif';
  veil.textContent = 'Preparing PDF…';
  document.body.append(host, veil);
  try {
    const pdf = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true });
    for (let i = 0; i < pages.length; i++) {
      host.innerHTML = pages[i];
      await Promise.all([...host.querySelectorAll('img')].map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; })));
      const cv = await window.html2canvas(host.firstElementChild, { scale: 2, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0, width: 794, height: 1123 });
      if (i) pdf.addPage();
      pdf.addImage(cv.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, 595.28, 841.89);
    }
    pdf.save(name + '.pdf');
  } finally { host.remove(); veil.remove(); }
}
