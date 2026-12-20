// 알바 급여 계산(엑셀판 build.py와 같은 규칙). 날짜는 'YYYY-MM-DD', 시간은 자정부터 분.
const RATE = { min: 10700, np: .05, hi: .03595, ltc: .139, ei: .009 };
const D1 = 864e5, ts = s => Date.parse(s + 'T00:00Z'), iso = t => new Date(t).toISOString().slice(0, 10);
const up = x => Math.floor(x + .5 + 1e-7), dn = (x, u) => Math.floor(x / u + 1e-7) * u;
function period(y, m) { // 이달 첫날, 마지막 날, 계산에 필요한 첫 월요일
  const a = Date.UTC(y, m - 1, 1), z = Date.UTC(y, m, 0), w = (new Date(a).getUTCDay() + 6) % 7;
  return { a: iso(a), z: iso(z), from: iso(a - w * D1) };
}
function pay({ y, m, wage, week, ded, tax = 0, etc = 0, five, shifts, absent = [], ei = RATE.ei }) {
  const p = period(y, m), day = {}; let night = 0;
  for (const { d, s, e, br = 0 } of shifts) {
    const E = e < s ? e + 1440 : e, w = Math.max(0, E - s - br);
    day[d] = (day[d] || 0) + w;
    if (d >= p.a && d <= p.z) for (let t = s; t < E; t++) if (t % 1440 < 360 || t % 1440 >= 1320) night++;
  }
  const inM = Object.keys(day).filter(d => d >= p.a && d <= p.z && day[d] > 0), base = inM.reduce((a, d) => a + day[d], 0) / 60;
  let hol = 0, ot = 0; const weeks = [];
  for (let t = ts(p.from); t + 6 * D1 <= ts(p.z); t += 7 * D1) {
    const mon = iso(t), sun = iso(t + 6 * D1), w = Object.keys(day).filter(d => d >= mon && d <= sun).map(d => day[d] / 60);
    const sum = w.reduce((a, b) => a + b, 0), h = week >= 15 && sum > 0 && !absent.includes(mon) ? Math.min(week, 40) / 5 : 0;
    hol += h; ot += Math.max(0, w.reduce((a, x) => a + Math.max(0, x - 8), 0), sum - Math.min(week, 40)); weeks.push({ mon, sun, sum, h });
  }
  night /= 60;
  const r = { p, days: inM.length, base, hol, ot, night, weeks, pBase: up(base * wage), pHol: up(hol * wage), pOt: five ? up(ot * wage * .5) : 0, pNight: five ? up(night * wage * .5) : 0, etc, tax };
  r.gross = r.pBase + r.pHol + r.pOt + r.pNight + etc;
  const all = ded === 'all';
  r.np = all ? dn(dn(r.gross, 1000) * RATE.np, 10) : 0; r.hi = all ? dn(r.gross * RATE.hi, 10) : 0; r.ltc = all ? dn(r.hi * RATE.ltc, 10) : 0;
  r.ei = ded !== 'none' ? dn(r.gross * ei, 10) : 0; r.ltax = dn(tax * .1, 10);
  r.cut = r.np + r.hi + r.ltc + r.ei + tax + r.ltax; r.net = r.gross - r.cut; return r;
}
if (typeof module !== 'undefined') module.exports = { pay, period, RATE };
