// Pure tempo moved to a golf rhythm (user, 2026-12-01), and the tempo fault keeps growing past the window (closes PT11's
// jab residual). See PUTTING_AUDIT_FINDINGS.md, "Pure is a golf rhythm".
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - "@tools/test/putt-fix11.js"
// 1 what each true rhythm reads now (strokes through the game's own reader); 2 the tempo response past the window;
// 3 putts per nine for a pure attempt, always jabbing and always decelerating, five hands, before → after. "Before" is the
// same code run with the old pure (1.00 = 1:1) and the fault capped at the ramp (tempoPure 1, tempoFaultMax 1); both are put
// back at the end. Each hand keeps a true rhythm: pure is whatever the setting calls pure (a 1:1 hand before, a 2:1 hand
// after), with the hand's spread around it. Practice mode is on: no ball is rolled by the game and nothing is saved.
// To try other values: "window.__T={pure:1.75,max:2.5}"; "window.__HANDS=['loose']" cuts part 3 down. About three minutes.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, FT = 0.3048, out = [], P = g.PUTTERS, PUTT = g.PUTT;
  const f = (v, n = 0) => (v === null || v === undefined || Number.isNaN(v) ? '—' : v.toFixed(n));
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const set = (o) => { PUTT.tempoPure = o.pure; PUTT.tempoFaultMax = o.max; PUTT.tempoGrow = o.grow; };
  const REAL = { pure: PUTT.tempoPure, max: PUTT.tempoFaultMax, grow: PUTT.tempoGrow }, BEFORE = { pure: 1, max: 1, grow: 0 }, AFTER = { ...REAL, ...(window.__T || {}) };
  const cfg = (o = {}) => ({ scaleFt: 40, stimp: 11, composure: 5, badStreak: 0, dex: 5, ...o });
  g.setMode('putt'); g.state.practice = true; g.setBadStreak(0);
  const px = g.state.cal.swingPx, mj = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * u * u));
  const cosE = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * u));
  let clock = 1e6;
  // ratio = the hand's true rhythm: back time ÷ the time from the top to the ball. back 'mj' | 'cos', fwd 'hmj' | 'qcos'
  function stroke(o) {
    const L = o.L * px, slope = o.slope || 0, yT = (o.yImp || 0) * px - slope * L, tB = 350 + 450 * o.L, tF = tB / (o.ratio || 1), wob = (o.wob || 0) * px;
    const ease = o.back === 'cos' ? cosE : mj, fwd = (u) => (o.fwd === 'qcos' ? 1 - Math.cos(Math.PI / 2 * u) : 2 * mj(u / 2));
    const pos = (t) => {
      if (t <= tB) { const u = ease(t / tB); return [-L * u, yT * u]; }
      const u = (t - tB) / tF, fr = u <= 1 ? fwd(u) : 1 + (u - 1) * 2, x = -L + L * fr;
      return [x, yT + slope * (x + L) + wob * Math.sin(3 * Math.PI * Math.min(1, fr))];
    };
    g.beginSwing(true);
    let lx = 0, ly = 0; const t0 = clock, end = tB + tF * 1.2;
    for (let t = 8; t <= end + 8 && g.swing.phase !== 'through'; t += 8) {
      const [x, y] = pos(t), X = Math.round(x), Y = Math.round(y);
      if (X !== lx || Y !== ly) { g.swingSample(X - lx, Y - ly, t0 + t); lx = X; ly = Y; }
    }
    clock = t0 + end + 500;
    const tel = g.swing.phase === 'through' ? g.puttTel : null;
    g.endSwing('silent');
    return tel ? { ...tel.sw } : null;
  }
  try {
    set(AFTER);
    out.push(`PUTT.tempoPure ${PUTT.tempoPure} · tempoRamp ${PUTT.tempoRamp} · tempoGrow ${PUTT.tempoGrow} · tempoFaultMax ${PUTT.tempoFaultMax}`);
    if (window.__SKIP12) { out.push('(parts 1 and 2 skipped)'); }
    else {
    out.push('', '1 WHAT A TRUE RHYTHM READS NOW (tempo shown on the card), by stroke length; the four hand shapes');
    for (const [back, fwd] of [['mj', 'hmj'], ['cos', 'hmj'], ['mj', 'qcos'], ['cos', 'qcos']]) for (const ratio of [1, 1.5, 2, 2.5, 3]) {
      out.push(`   back ${back}, forward ${fwd}, true ${ratio}:1 → ` + [0.08, 0.2, 0.5, 1].map((L) => { const s = stroke({ L, ratio, back, fwd }); return `${f(L * 100)}%: ${s ? f(s.tempo, 2) : '—'}`; }).join('  '));
    }
    for (const tempo of [0.7, 1, 1.3]) { const tel = g.debugSwing({ back: 0.33, tempo }); out.push(`   debugSwing asked ${tempo} → read ${tel && tel.sw ? f(tel.sw.tempo, 2) : '—'}`); g.endSwing('silent'); await sleep(30); }

    out.push('', '2 TEMPO → feet rolled by a 20 ft stroke (least–most) and the most the face can twist, before → after (OZ.1 ±0.03, Newport 2 ±0.12)');
    for (const pid of ['p-oz1', 'p-newport']) for (const st of [['before', BEFORE], ['after', AFTER]]) {
      set(st[1]);
      const cells = [0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 2.0].map((t) => {
        const run = (rv) => { const r = g.computePutt({ thetaMouse: 0, excursion: 0, tempo: t, sigma: 0, lateSign: 1, miss: 0, len: 0.5 }, P[pid], cfg(), () => rv); return [r.v0 * r.v0 / (2 * g.rollDecel(11)) / FT, Math.abs(r.start)]; };
        const [a] = run(0), [b, tw] = run(1), lo = Math.min(a, b), hi = Math.max(a, b);
        return `${t}: ${hi - lo < 0.05 ? f(hi, 1) : `${f(lo, 1)}–${f(hi, 1)}`}${tw > 0.005 ? ` ±${f(tw, 1)}°` : ''}`;
      });
      out.push(`   ${pid.padEnd(10)} ${st[0].padEnd(6)} ${cells.join('  |  ')}`);
    }
    }

    const gaussOf = (rnd) => () => { let u = 0, v = 0; while (u === 0) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const HANDS = {
      steady: { ang: 0.8, lat: 0.004, lenAbs: 0.006, lenProp: 0.01, tempo: 0.06 },
      average: { ang: 1.5, lat: 0.008, lenAbs: 0.012, lenProp: 0.02, tempo: 0.12 },
      loose: { ang: 2.5, lat: 0.014, lenAbs: 0.020, lenProp: 0.035, tempo: 0.20 },
      'good line, shaky rhythm': { ang: 0.8, lat: 0.004, lenAbs: 0.012, lenProp: 0.02, tempo: 0.20 },
      'good line, very shaky rhythm': { ang: 0.8, lat: 0.004, lenAbs: 0.012, lenProp: 0.02, tempo: 0.30 },
    };
    const STIMP = 11, A = g.rollDecel(STIMP), surf = g.makeSurface({ stimp: STIMP, outline: { x: 0, z: -4, rx: 60, rz: 60 } });
    function rollFlat(dFt, v0, dirDeg) {
      const D = dFt * FT, th = dirDeg * Math.PI / 180, ux = Math.sin(th), uz = -Math.cos(th), sc = D * Math.cos(th), total = v0 * v0 / (2 * A);
      const leave = (p) => Math.hypot(p.x, p.z + D) / FT;
      if (total < sc - 0.3) return { holed: false, leave: leave({ x: ux * total, z: uz * total }) };
      const s0 = Math.max(0, sc - 0.3), v = Math.sqrt(Math.max(0, v0 * v0 - 2 * A * s0));
      const q = g.createPutt({ ...surf, hole: { x: 0, z: -D } }, v, dirDeg, 0); q.p.x = ux * s0; q.p.z = uz * s0;
      for (let n = 0; q.phase === 'roll' && n < 20000; n++) {
        g.stepPutt(q, 1 / 240);
        if (q.p.x * ux + q.p.z * uz > sc + 0.3 && !q.inCup) { const sp = Math.hypot(q.v.x, q.v.z), more = sp * sp / (2 * A); return { holed: false, leave: leave({ x: q.p.x + (sp ? q.v.x / sp : ux) * more, z: q.p.z + (sp ? q.v.z / sp : uz) * more }) }; }
      }
      return { holed: q.holed, leave: q.holed ? 0 : leave(q.p) };
    }
    const HALF = lerp(0.12, 0.01, 4 / 9), pick = (ft) => (PUTT.scales.find((s) => ft * (1 + HALF) <= s.ft * PUTT.scaleFill) || PUTT.scales[PUTT.scales.length - 1]).ft;
    // Each putt's tempo is the reading of the hand's stroke, read by the game; the hand aims at pure (jab: 1.6× pure, decel 0.55×,
    // with the stroke shortened or lengthened by what that fault does on average) with its own spread. The stroke's other
    // errors come from the reader too.
    // what that fault does to the ball's speed on average, at the tempo the hand aims for (so the stroke can allow for it)
    const v0At = (t, putter, rv) => g.computePutt({ thetaMouse: 0, excursion: 0, tempo: t, sigma: 0, lateSign: 1, miss: 0, len: 0.5 }, putter, cfg(), () => rv).v0;
    const avgV = (t, putter) => (v0At(t, putter, 0) + v0At(t, putter, 1)) / 2 / v0At(1, putter, 0.5);
    function playHole(d0, putter, hand, strat, rnd, G, k) {
      let d = d0, n = 0;
      while (n < 6) {
        const want = (d + PUTT.diePastFt) * (1 + (rnd() * 2 - 1) * lerp(0.10, 0, 4 / 9)), need = want / k ** 2, scale = pick(need);
        let sw = null;
        for (let tries = 0; tries < 4 && !sw; tries++) {
          const L = clamp(Math.min(1.1, need / scale) * (1 + hand.lenProp * G()) + hand.lenAbs * G(), 0.03, 1.12);
          sw = stroke({ L, slope: Math.tan(hand.ang * G() * Math.PI / 180) + hand.lat * G() / L, yImp: hand.lat * (1 + L) * G(), wob: Math.abs(hand.lat * 0.3 * G()) });
        }
        if (!sw) { n++; continue; }
        sw.tempo = (strat === 'jab' ? 1.6 : strat === 'decel' ? 0.55 : 1) * Math.exp(hand.tempo * G());
        const res = g.computePutt(sw, putter, cfg({ scaleFt: scale, stimp: STIMP }), rnd), r = rollFlat(d, res.v0, res.start);
        n++;
        if (r.holed) break;
        d = Math.max(0.25, r.leave);
      }
      return n;
    }
    const MIX = [[5, 2], [10, 2], [20, 2], [30, 2], [45, 1]], N = window.__N || 1000;
    const per9 = (putter, hand, strat) => { const k = strat === 'pure' ? 1 : avgV(strat === 'jab' ? 1.6 : 0.55, putter); let tot = 0; for (const [d, w] of MIX) { const rnd = g.rng32(5000 + d * 13), G = gaussOf(rnd); let p = 0; for (let i = 0; i < N; i++) p += playHole(d, putter, hand, strat, rnd, G, k); tot += p / N * w; } return tot; };
    out.push('', `3 PUTTS PER NINE (first putts 2×5, 2×10, 2×20, 2×30, 1×45 ft; flat Stimp ${STIMP}; ${N} holes a cell). before → after. ✗ marks a strategy that beats trying for a pure stroke`);
    for (const hk of window.__HANDS || Object.keys(HANDS)) {
      out.push(`  HAND ${hk} (tempo spread ${HANDS[hk].tempo})`);
      const best = { b: null, a: null };
      for (const pid of window.__IDS || ['p-wh2', 'p-newport', 'p-pldanser', 'p-spider', 'p-oz1']) {
        const r = {};
        for (const [name, s] of [['b', BEFORE], ['a', AFTER]]) {
          set(s); r[name] = { pure: per9(P[pid], HANDS[hk], 'pure'), jab: per9(P[pid], HANDS[hk], 'jab'), decel: per9(P[pid], HANDS[hk], 'decel') };
          for (const k of ['pure', 'jab', 'decel']) if (!best[name] || r[name][k] < best[name].v) best[name] = { v: r[name][k], how: `${pid} ${k}` };
        }
        const mark = (x, p) => (x < p - 0.05 ? ' ✗' : '');
        out.push(`   ${pid.padEnd(11)} pure ${f(r.b.pure, 2)} → ${f(r.a.pure, 2)}  ·  always jab ${f(r.b.jab, 2)}${mark(r.b.jab, r.b.pure)} → ${f(r.a.jab, 2)}${mark(r.a.jab, r.a.pure)}  ·  always decel ${f(r.b.decel, 2)}${mark(r.b.decel, r.b.pure)} → ${f(r.a.decel, 2)}${mark(r.a.decel, r.a.pure)}`);
        await sleep(0);
      }
      out.push(`   → the best way for this hand to play: before ${best.b.how} (${f(best.b.v, 2)}) · after ${best.a.how} (${f(best.a.v, 2)})`);
    }
  } finally { set(REAL); }
  return out.join('\n');
})()
