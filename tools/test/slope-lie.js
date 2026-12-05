// SLOPED LIES (user request 2026-12-04, "fix all of it", after an audit: an up or downhill lie changed the height but
// hardly the distance, a side slope bent every shot the same whatever its steepness, and the reads ignored the slope).
// Stock full shots (Power 8, no wind, onto flat ground) from lies of a set angle, then a batch of ordinary swings for
// the downhill lie's contact, then the game's reads: the bag, the suggested club, and the range after leaving a hole.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/slope-lie.js 0 slope
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, S = g.state, C = g.CLUBS, YD = 0.9144, out = [];
  let bad = 0;
  const say = (ok, msg) => { out.push(`${ok ? 'ok  ' : 'FAIL'}  ${msg}`); if (!ok) bad++; };
  const ci = (n) => C.findIndex((c) => c.name === n);
  const env = (slope, slopeDeg, stock = true) => ({ lie: 'fairway', slope, slopeDeg, power: 8, dex: 8, composure: 5, perception: 5, badStreak: 0, teed: false, stock });
  const fly = (c, slope, slopeDeg) => {
    const r = g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, { face: 0, ballPos: 0, stance: 0, traj: 0, spinCtl: 0 }, C[c], env(slope, slopeDeg), () => 0.5);
    const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: r.hla, spin: r.spin, axis: r.axis, release: r.release }, { x: 0, z: 0 }, 0);
    for (let n = 0; n < 40000 && f.phase !== 'stopped'; n++) g.stepFlight(f, 1 / 120);
    return { r, carry: f.carry / YD, total: Math.hypot(f.p.x, f.p.z) / YD, side: f.p.x / YD, ang: Math.atan2(f.p.x, -f.p.z) * 180 / Math.PI };
  };
  const up = (a) => ['up', { up: a, side: 0 }], dn = (a) => ['down', { up: -a, side: 0 }], ab = (a) => ['above', { up: 0, side: a }], bl = (a) => ['below', { up: 0, side: -a }];
  const f0 = (v) => (v >= 0 ? '+' : '') + v.toFixed(0), f1 = (v) => (v >= 0 ? '+' : '') + v.toFixed(1);

  // 1. up and down: about a club at 5°, growing with the angle
  out.push('1. UP AND DOWN: the total against the flat lie (yds) at 2° / 3.5° / 5°');
  for (const n of ['7 Iron', 'Pitching Wedge']) {
    const c = ci(n), flat = fly(c, 'flat', null);
    const U = [2, 3.5, 5].map((a) => fly(c, ...up(a))), D = [2, 3.5, 5].map((a) => fly(c, ...dn(a)));
    out.push(`   ${n.padEnd(15)} uphill ${U.map((x) => f0(x.total - flat.total)).join(' / ')}   downhill ${D.map((x) => f0(x.total - flat.total)).join(' / ')}`);
    say(U[2].total - flat.total <= -8 && U[2].total - flat.total >= -16, `${n}: a 5° uphill lie plays about a club shorter (${f0(U[2].total - flat.total)} yds)`);
    say(D[2].total - flat.total >= 5 && D[2].total - flat.total <= 15, `${n}: a 5° downhill lie plays about a club longer (${f0(D[2].total - flat.total)} yds)`);
    say(U[0].total > U[1].total && U[1].total > U[2].total && D[0].total < D[1].total && D[1].total < D[2].total, `${n}: the steeper the lie, the bigger the change`);
    say(U[2].r.vla > flat.r.vla && U[2].r.spin > flat.r.spin && D[2].r.vla < flat.r.vla && D[2].r.spin < flat.r.spin, `${n}: uphill launches higher with more spin, downhill lower with less`);
  }
  // the long clubs (user request 2026-12-04, "soften the downhill effect on the long clubs"): a long club already launches
  // low, so downhill it takes less of the de-lofting; at a new career's Power 2 the 5 Iron carried 23 yds less off a 5°
  // downhill lie and the driver 32
  out.push('   long clubs off a 5° downhill lie, Power 2 and 8: carry / total against the flat lie');
  for (const n of ['Driver', '3 Wood', '5 Iron']) {
    const row = [];
    for (const pw of [2, 8]) {
      const at = (sl, sd) => { const r = g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, { face: 0, ballPos: 0, stance: 0, traj: 0, spinCtl: 0 }, C[ci(n)], { ...env(sl, sd), power: pw }, () => 0.5);
        const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: r.hla, spin: r.spin, axis: r.axis, release: r.release }, { x: 0, z: 0 }, 0);
        for (let k = 0; k < 40000 && f.phase !== 'stopped'; k++) g.stepFlight(f, 1 / 120);
        return { c: f.carry / YD, t: Math.hypot(f.p.x, f.p.z) / YD }; };
      const F = at('flat', null), D = at(...dn(5)), dc = D.c - F.c, dt = D.t - F.t;
      row.push(`Power ${pw} ${f0(dc)} / ${f0(dt)}`);
      say(dc >= -14 && dt >= -6, `${n}, Power ${pw}: a 5° downhill lie costs it at most 14 yds of carry and 6 overall (${f0(dc)} / ${f0(dt)})`);
    }
    out.push(`   ${n.padEnd(15)} ${row.join('   ')}`);
  }
  const fl7 = fly(ci('7 Iron'), 'flat', null);
  say(Math.round(fl7.carry) === 202 && Math.round(fl7.total) === 209, `a flat lie plays as before (7 Iron ${fl7.carry.toFixed(0)} carry, ${fl7.total.toFixed(0)} total)`);
  // the range's own choices stand for 5.6° and 5°
  const rUp = fly(ci('7 Iron'), 'up', null), rAb = fly(ci('7 Iron'), 'above', null);
  say(Math.abs(rUp.total - fly(ci('7 Iron'), ...up(5.6)).total) < 0.01 && Math.abs(rAb.side - fly(ci('7 Iron'), ...ab(5)).side) < 0.01, 'the range\'s Uphill is a 5.6° lie, Ball Above Feet a 5° one');
  say(Math.abs(fly(ci('7 Iron'), 'flat', { up: 5, side: 5 }).total - fl7.total) < 0.01, 'a flat lie ignores any angles left over from a hole');

  // 2. across: left above the feet, right below, by the steepness, more of an angle with more loft
  out.push('', '2. ACROSS: yds off line against the flat lie (+ right) at 2° / 5° / 8°, and the angle at 5°');
  const offAt5 = {};
  for (const n of ['Driver', '7 Iron', 'Pitching Wedge', 'Sand Wedge']) {
    const c = ci(n), flat = fly(c, 'flat', null);
    const A = [2, 5, 8].map((a) => fly(c, ...ab(a))), B = [2, 5, 8].map((a) => fly(c, ...bl(a)));
    offAt5[n] = flat.ang - A[1].ang;
    out.push(`   ${n.padEnd(15)} above ${A.map((x) => f1(x.side - flat.side)).join(' / ')}   below ${B.map((x) => f1(x.side - flat.side)).join(' / ')}   (${offAt5[n].toFixed(1)}° left at 5° above)`);
    say(A[0].side < flat.side && A[1].side < A[0].side && A[2].side < A[1].side, `${n}: above the feet it goes left, more the steeper it is`);
    say(B[0].side > flat.side && B[1].side > B[0].side && B[2].side > B[1].side, `${n}: below the feet it goes right, more the steeper it is`);
  }
  const off7 = fly(ci('7 Iron'), ...ab(5)).side - fl7.side;
  say(off7 <= -5 && off7 >= -12, `7 Iron: a 5° slope above the feet moves it 5–12 yds left (${f1(off7)})`);
  say(offAt5['Sand Wedge'] > offAt5['Pitching Wedge'] && offAt5['Pitching Wedge'] > offAt5['7 Iron'], 'the more loft, the further off line it starts (in degrees): SW > PW > 7 Iron');

  // 3. contact: a downhill lie is harder to strike (the difficulty, and the scatter of ordinary swings)
  out.push('', '3. CONTACT: ordinary swings (Dex 5), 7 Iron, the carry\'s spread');
  const spread = (slope, slopeDeg) => {
    const rnd = g.rng32(777), cs = [];
    for (let i = 0; i < 300; i++) {
      const sw = g.spreadSwing(rnd), r = g.computeImpact(sw, { face: 0, ballPos: 0, stance: 0, traj: 0, spinCtl: 0 }, C[ci('7 Iron')], { ...env(slope, slopeDeg, false), dex: 5 }, rnd);
      const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: r.hla, spin: r.spin, axis: r.axis, release: r.release }, { x: 0, z: 0 }, 0);
      for (let n = 0; f.carry === null && n < 20000; n++) g.stepFlight(f, 1 / 120);
      cs.push({ c: f.carry / YD, x: f.p.x / YD });
    }
    const m = cs.reduce((s, v) => s + v.c, 0) / cs.length, mx = cs.reduce((s, v) => s + v.x, 0) / cs.length;
    return { sd: Math.sqrt(cs.reduce((s, v) => s + (v.c - m) ** 2, 0) / cs.length), sx: Math.sqrt(cs.reduce((s, v) => s + (v.x - mx) ** 2, 0) / cs.length) };
  };
  const sF = spread('flat', null), sD = spread(...dn(5)), sU = spread(...up(5));
  out.push(`   flat ±${sF.sd.toFixed(1)} carry, ±${sF.sx.toFixed(1)} side · 5° downhill ±${sD.sd.toFixed(1)}, ±${sD.sx.toFixed(1)} · 5° uphill ±${sU.sd.toFixed(1)}, ±${sU.sx.toFixed(1)}`);
  const cxD = fly(ci('7 Iron'), ...dn(5)).r.cx.slope, cxU = fly(ci('7 Iron'), ...up(5)).r.cx.slope, cxA = fly(ci('7 Iron'), ...ab(5)).r.cx.slope;
  say(cxD > 0.1 && cxU === 0 && cxA === 0, `a downhill lie adds to the difficulty (+${Math.round(cxD * 100)}% at 5°), an uphill or side one doesn't`);
  say(sD.sx > sF.sx * 1.05, `...and its shots scatter wider (side ±${sD.sx.toFixed(1)} against ±${sF.sx.toFixed(1)})`);

  // 4. the reads: the bag, the suggested club, the range after a hole
  out.push('', '4. THE READS');
  S.power = 8; S.dex = 8; S.lie = 'fairway'; S.slope = 'flat'; S.slopeDeg = null; S.height = 0; S.spinCtl = 0;
  const c7 = ci('7 Iron'), rFlat = g.lieRead(c7).carryMid;
  S.slope = 'up'; g.renderBag();
  const rUpR = g.lieRead(c7).carryMid, tagUp = document.getElementById('bagTag').textContent;
  S.slope = 'down'; const rDnR = g.lieRead(c7).carryMid;
  S.slope = 'flat'; g.renderBag();
  say(rUpR <= rFlat - 8 && rDnR > rFlat, `the bag's 7 Iron reads ${rFlat.toFixed(0)} flat, ${rUpR.toFixed(0)} uphill, ${rDnR.toFixed(0)} downhill`);
  say(/uphill/.test(tagUp) && !/uphill/.test(document.getElementById('bagTag').textContent), `the bag says the lie ("${tagUp}")`);
  g.setCourse(3); g.selectHole(0); g.enterHole(); await sleep(200);
  const h = g.hole, pin = h.pin, pick = (slope, slopeDeg) => { S.slope = slope; S.slopeDeg = slopeDeg; return g.suggestClub(); };
  // (the short clubs are 15–20 yds apart at Power 8, so a 5° lie's 10 or so yds changes the pick only at some
  // distances: a sweep. The long clubs are left out: from a downhill lie they come out too low and carry less.)
  let longer = 0, shorter = 0, wrong = 0, n = 0;
  for (let want = 110; want <= 185; want += 3) {
    n++;
    let best = null;
    for (let s = 0; s <= h.length; s += 1) { const p = g.pathPoint(s), d = Math.hypot(pin.x - p.x, pin.z - p.z) / YD; if (!best || Math.abs(d - want) < Math.abs(best.d - want)) best = { ...p, d }; }
    g.hp.ball = { x: best.x, z: best.z }; g.hp.onTee = false; g.setupNextShot(); await sleep(50);
    S.lie = 'fairway';
    const kF = pick('flat', null), kU = pick(...up(5)), kD = pick(...dn(5));
    if (want % 15 === 5) out.push(`   ${best.d.toFixed(0)} yds out: flat ${C[kF].name}, 5° uphill ${C[kU].name}, 5° downhill ${C[kD].name}`);
    if (kU < kF) longer++; if (kD > kF) shorter++; if (kU > kF || kD < kF) wrong++;
  }
  say(!wrong && longer >= 0.3 * n && shorter >= 0.2 * n, `the suggested club, 110 to 185 yds out: longer off an uphill lie (${longer} of ${n}), shorter off a downhill one (${shorter} of ${n}), never the other way`);
  pick(...up(5)); g.leaveHole(); await sleep(100);
  say(S.slope === 'flat' && S.slopeDeg === null && document.getElementById('inSlope').value === 'flat', 'leaving a hole puts the range back on a flat lie');

  out.push('', bad ? `${bad} FAILED` : 'all passed');
  return out.join('\n');
})()
