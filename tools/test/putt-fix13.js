// A QUICK FOLLOW-THROUGH NO LONGER LAUNCHES THE PUTT (user, 2026-12-02: "too much variance in putting distance:
// following through too quick absolutely launches the ball, it's far too difficult"). A jab's extra pace (hotSpeed), how
// much it varies (hotScatter) and how it keeps growing past the full fault (tempoGrow, tempoFaultMax: these two are the
// decel's too) are all smaller. For each tempo reading (1.00x = pure, the 2:1 rhythm), 4,000 putts of 20 ft on a flat
// Stimp 11 green with the starting putter (the White Hot) and nothing else wrong: how far they go, shortest / average /
// longest. Then the hands of putt-fix12 (a spread of tempo around pure): the average distance off, and the share within
// 2 ft, over every putter.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - "@tools/test/putt-fix13.js"
// To try other values: "window.__T={hot:0.06,scatter:0.05,grow:0.25,max:3}" as the setup.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, PUTT = g.PUTT, P = g.PUTTERS, FT = 0.3048, out = [];
  const read = () => ({ hot: PUTT.hotSpeed, scatter: PUTT.hotScatter, grow: PUTT.tempoGrow, max: PUTT.tempoFaultMax });
  const REAL = read(), BEFORE = { hot: 0.12, scatter: 0.12, grow: 0.5, max: 4 }, AFTER = { ...REAL, ...(window.__T || {}) };
  const set = (o) => { PUTT.hotSpeed = o.hot; PUTT.hotScatter = o.scatter; PUTT.tempoGrow = o.grow; PUTT.tempoFaultMax = o.max; };
  const cfg = { scaleFt: 40, stimp: 11, composure: 5, badStreak: 0, dex: 5 };
  const dec = g.rollDecel(11), distFt = (v0) => v0 * v0 / (2 * dec) / FT;
  const sw = (tempo) => ({ tempo, len: 0.5, thetaMouse: 0, excursion: 0, sigma: 0, miss: 0, lateSign: 1 });
  const putter = P['p-wh2'], N = 4000;
  const want = distFt(g.computePutt(sw(1), putter, cfg, () => 0.5).v0);
  const at = (tempo) => {
    const rnd = g.rng32(777); let lo = Infinity, hi = 0, sum = 0;
    for (let i = 0; i < N; i++) { const d = distFt(g.computePutt(sw(tempo), putter, cfg, rnd).v0); lo = Math.min(lo, d); hi = Math.max(hi, d); sum += d; }
    return { lo, hi, avg: sum / N };
  };
  const f = (x) => x.toFixed(1).padStart(5);
  out.push(`before: jab +${BEFORE.hot * 100}% +/-${BEFORE.scatter * 100}%, grows ${BEFORE.grow} to ${BEFORE.max} ramps · after: jab +${AFTER.hot * 100}% +/-${AFTER.scatter * 100}%, grows ${AFTER.grow} to ${AFTER.max} ramps`);
  out.push(`a ${want.toFixed(1)} ft putt with the ${putter.name} (pure window +/-${(putter.tempoZone * PUTT.tempoForgive * 100).toFixed(0)}%)`, '');
  out.push('tempo     before: shortest  average  longest      after: shortest  average  longest');
  for (const t of [0.5, 0.7, 0.85, 1.0, 1.2, 1.3, 1.45, 1.6, 1.8, 2.0, 2.4]) {
    set(BEFORE); const b = at(t); set(AFTER); const a = at(t);
    out.push(`${t.toFixed(2)}x   ${f(b.lo)}     ${f(b.avg)}   ${f(b.hi)}             ${f(a.lo)}     ${f(a.avg)}   ${f(a.hi)}`);
  }
  // the hands: a spread of tempo around pure, over every putter
  const HANDS = [['steady', 0.06], ['average', 0.12], ['loose', 0.20], ['very shaky', 0.30]];
  const PUTTERS = ['blade', 'mallet', 'p-wh2', 'p-newport', 'p-pldanser', 'p-spider', 'p-oz1'];
  const hand = (sd) => {
    let err = 0, near = 0, n = 0;
    for (const k of PUTTERS) {
      const rnd = g.rng32(12345), gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
      const w = distFt(g.computePutt(sw(1), P[k], cfg, () => 0.5).v0);
      for (let i = 0; i < 2000; i++) { const e = Math.abs(distFt(g.computePutt(sw(1 + sd * gauss()), P[k], cfg, rnd).v0) - w); err += e; if (e <= 2) near++; n++; }
    }
    return { err: err / n, near: near / n * 100 };
  };
  out.push('', 'hand (tempo spread)   off the pace, ft (avg)   within 2 ft %');
  for (const [hn, sd] of HANDS) {
    set(BEFORE); const b = hand(sd); set(AFTER); const a = hand(sd);
    out.push(`${`${hn} (${sd})`.padEnd(21)} ${b.err.toFixed(2).padStart(5)} -> ${a.err.toFixed(2).padEnd(5)}          ${b.near.toFixed(0).padStart(3)} -> ${a.near.toFixed(0)}`);
  }
  set(REAL);
  return out.join('\n');
})()
