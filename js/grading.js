// Pure grading logic – identical to the school's printed cards (verified against all 167 cards).
export const isNinth = c => c.classKey === 'P9' || c.className === '9th';

export function gradeFor(p, ninth) {
  const t = ninth
    ? [[80,'A+'],[70,'A'],[60,'B'],[50,'C'],[40,'D'],[33,'E']]
    : [[90,'A+'],[80,'A'],[70,'B'],[60,'C'],[50,'D'],[40,'E']];
  for (const [min, g] of t) if (p >= min) return g;
  return 'F';
}
const r1 = x => Math.round(x * 10) / 10;
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;

/** Re-computes every derived number from the raw marks. Returns a NEW object. */
export function recalc(card) {
  const c = JSON.parse(JSON.stringify(card));
  const ninth = isNinth(c);
  let tot = 0, ob = 0;
  c.subjects = (c.subjects || []).map(s => {
    s.total = Number(s.total) || 0; tot += s.total;
    if (s.absent) {
      delete s.obtained; delete s.percent;
      s.grade = ninth ? 'FAIL' : '';
    } else {
      s.absent = false;
      s.obtained = Number(s.obtained) || 0; ob += s.obtained;
      const raw = s.total ? 100 * s.obtained / s.total : 0;
      s.percent = Math.round(raw);
      s.grade = ninth && raw < 33 ? 'FAIL' : gradeFor(raw, ninth);
    }
    s.flagged = !!s.flagged;   // the "*" mark is chosen by the teacher (school uses it differently per class)
    s.highest = Math.max(Number(s.highest) || 0, s.obtained || 0);
    return s;
  });
  c.totalMarks = tot; c.obtained = ob;
  const raw = tot ? 100 * ob / tot : 0;
  c.percentage = r2(raw);
  c.grade = gradeFor(raw, ninth);
  if (c.attendance) {
    const a = c.attendance;
    a.working = Number(a.working) || 0; a.present = Number(a.present) || 0; a.leave = Number(a.leave) || 0;
    a.absent = Math.max(0, a.working - a.present - a.leave);
    a.percent = a.working ? r1(100 * a.present / a.working) : 0;
  }
  return c;
}

export const STATUS_OPTIONS = {
  std: [
    ['PASS,PROMOTED', 'Pass – Promoted'],
    ['PASS,DETAINED', 'Pass – Detained'],
    ['FAIL,PROMOTED', 'Fail – Promoted (low marks)'],
    ['FAIL,DETAINED', 'Fail – Detained'],
    ['', 'Not marked']
  ],
  ninth: [
    ['PASS', 'Pass'], ['FAIL', 'Fail'], ['REPEAT', 'Repeat (Re-appear)'], ['', 'Not marked']
  ]
};
