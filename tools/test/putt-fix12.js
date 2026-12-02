// A MORE FORGIVING PUTTING TEMPO (user, 2026-12-02: "incredibly hard to get the ratio right"). Every putter's pure window
// is PUTT.tempoForgive times as wide, and the fault ramps in over PUTT.tempoRamp. Before = 1 and 0.15. For each hand (the
// spread of the tempo it reads around pure: a 2:1 stroke itself reads 0.86–1.18 by how the hand moves) and putter, 4,000
// 20 ft putts on a flat Stimp 11 green: the share read as pure (no tempo fault at all), the share flagged SKID / DECEL,
// and how far from the right pace they finish (feet, from the speed off the face; nothing else wrong with the stroke).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - "@tools/test/putt-fix12.js"
// To try other values: "window.__T={forgive:2.5,ramp:0.3}" as the setup.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, PUTT = g.PUTT, P = g.PUTTERS, FT = 0.3048, out = [];
  const REAL = { forgive: PUTT.tempoForgive, ramp: PUTT.tempoRamp }, BEFORE = { forgive: 1, ramp: 0.15 }, AFTER = { ...REAL, ...(window.__T || {}) };
  const set = (o) => { PUTT.tempoForgive = o.forgive; PUTT.tempoRamp = o.ramp; };
  const HANDS = [['steady', 0.06], ['average', 0.12], ['loose', 0.20], ['very shaky', 0.30]];
  const PUTTERS = ['blade', 'mallet', 'p-newport', 'p-pldanser', 'p-spider', 'p-oz1'];
  const cfg = { scaleFt: 40, stimp: 11, composure: 5, badStreak: 0, dex: 5 };
  const dec = g.rollDecel(11), distFt = (v0) => v0 * v0 / (2 * dec) / FT;
  const run = (putter, sd) => {
    const rnd = g.rng32(12345), gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
    const sw = (tempo) => ({ tempo, len: 0.5, thetaMouse: 0, excursion: 0, sigma: 0, miss: 0, lateSign: 1 });
    const want = distFt(g.computePutt(sw(1), P[putter], cfg, () => 0.5).v0);
    let pure = 0, flag = 0, err = 0, near = 0; const N = 4000;
    for (let i = 0; i < N; i++) {
      const r = g.computePutt(sw(1 + sd * gauss()), P[putter], cfg, rnd), e = Math.abs(distFt(r.v0) - want);
      if (!r.hot && !r.dec) pure++; if (r.hot >= 0.66 || r.dec >= 0.66) flag++; err += e; if (e <= 2) near++;
    }
    return { pure: pure / N * 100, flag: flag / N * 100, err: err / N, near: near / N * 100 };
  };
  out.push(`before: window x${BEFORE.forgive}, ramp ${BEFORE.ramp} · after: window x${AFTER.forgive}, ramp ${AFTER.ramp}`);
  out.push(`windows (pure 1.00x ±): ${PUTTERS.map((k) => `${P[k].name.replace(/ \(.*\)| Putter| tour putter/g, '')} ${(P[k].tempoZone * BEFORE.forgive * 100).toFixed(0)}% -> ${(P[k].tempoZone * AFTER.forgive * 100).toFixed(0)}%`).join(' · ')}`);
  out.push('', 'hand (tempo spread)   putter            read pure %      flagged SKID/DECEL %   off the pace, ft (avg)   within 2 ft %');
  for (const [hn, sd] of HANDS) for (const k of PUTTERS) {
    set(BEFORE); const b = run(k, sd); set(AFTER); const a = run(k, sd);
    const c = (x, y, n = 0) => `${x.toFixed(n).padStart(5)} -> ${y.toFixed(n).padEnd(5)}`;
    out.push(`${`${hn} (${sd})`.padEnd(21)} ${P[k].name.replace(/ \(.*\)| Putter| tour putter/g, '').padEnd(17)} ${c(b.pure, a.pure)}      ${c(b.flag, a.flag)}          ${c(b.err, a.err, 2)}             ${c(b.near, a.near)}`);
  }
  set(REAL);
  return out.join('\n');
})()
