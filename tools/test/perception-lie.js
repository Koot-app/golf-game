// PERCEPTION TIGHTENS THE SHOTS FROM A BAD LIE (user request 2026-12-04: "let perception tighten the actual shots from
// bad lies too"). Before, Perception only narrowed the bag's read of a bad lie (lieRead); the shots' own scatter was
// Dexterity's (and Power's average loss). Now the lie's random spread and twist are × TUNE.perLie over Perception 1 → 10.
// Checks, with a 7 Iron and Power / Dexterity / Composure 5, 300 ordinary swings a row (one seed):
//   - from light rough, heavy rough and a fairway bunker the carry and side scatter shrink as Perception grows
//   - the fairway doesn't change; the stock shot (a perfect strike) doesn't either
//   - the bag's read is still centred on the real average (lieFactor follows Perception) and still narrows with it
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - "@tools/test/perception-lie.js"
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, S = g.state, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const ci = g.CLUBS.findIndex((c) => c.name === '7 Iron'), YD = 0.9144;
  S.dex = 5; S.power = 5; S.composure = 5; S.badStreak = 0; S.club = ci;
  const sd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return { m, sd: Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length) }; };
  const shots = (lie, per) => {
    const rnd = g.rng32(777), env0 = { lie, slope: 'flat', power: 5, dex: 5, composure: 5, perception: per, badStreak: 0, teed: false };
    const su = { face: 0, ballPos: 0, stance: 0, traj: S.height, spinCtl: 0 }, C = [], X = [];
    for (let i = 0; i < 300; i++) {
      const r = g.computeImpact(g.spreadSwing(rnd), su, g.CLUBS[ci], env0, rnd);
      const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: r.hla, spin: r.spin, axis: r.axis, release: r.release }, { x: 0, z: 0 }, 0);
      for (let k = 0; f.carry === null && f.phase !== 'stopped' && k < 20000; k++) g.stepFlight(f, 1 / 120);
      C.push(f.carry / YD); X.push(f.p.x / YD);
    }
    return { c: sd(C), x: sd(X) };
  };
  const stock = (lie, per) => g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 },
    { face: 0, ballPos: 0, stance: 0, traj: 0, spinCtl: 0 }, g.CLUBS[ci], { lie, slope: 'flat', power: 5, dex: 5, composure: 5, perception: per, badStreak: 0, teed: false, stock: true }, () => 0.5);
  const PER = [2, 5, 8, 10];
  for (const lie of ['light', 'heavy', 'fbunker']) {
    const rows = PER.map((p) => ({ p, ...shots(lie, p) }));
    out.push(`      ${g.LIES[lie].name}: carry ± / side ± (yds) by Perception: ${rows.map((r) => `${r.p}: ${r.c.sd.toFixed(1)} / ${r.x.sd.toFixed(1)}`).join(' · ')}`);
    say(rows.every((r, i) => !i || (r.c.sd < rows[i - 1].c.sd && r.x.sd <= rows[i - 1].x.sd + 0.05)), `${g.LIES[lie].name}: the scatter shrinks with every step of Perception`);
    say(rows[3].c.sd < rows[0].c.sd * 0.8, `${g.LIES[lie].name}: Perception 10's carry scatter is well under Perception 2's (${(rows[3].c.sd / rows[0].c.sd * 100).toFixed(0)}%)`);
    const s2 = stock(lie, 2), s10 = stock(lie, 10);
    say(Math.abs(s2.ballSpeed - s10.ballSpeed) < 1e-9 && Math.abs(s2.spin - s10.spin) < 1e-9, `${g.LIES[lie].name}: the stock shot doesn't move with Perception`);
    // the bag's read: centred on the real average, narrowing with Perception
    S.lie = lie; const reads = PER.map((p) => { S.perception = p; S.lieSeed = 12345; const r = g.lieRead(ci); return { p, r, avg: r.carry * r.lieK.carry }; });
    say(reads.every((x, i) => !i || x.r.half < reads[i - 1].r.half), `${g.LIES[lie].name}: the read narrows (${reads.map((x) => `${x.p}: ${x.r.carryTxt}`).join(', ')})`);
    const r10 = reads[3], real10 = rows[3].c.m;
    say(Math.abs(r10.r.carryMid - real10) < 3, `${g.LIES[lie].name}: at Perception 10 the read's middle ${r10.r.carryMid.toFixed(1)} is the real average ${real10.toFixed(1)}`);
  }
  const fw = PER.map((p) => shots('fairway', p));
  say(fw.every((r) => Math.abs(r.c.sd - fw[0].c.sd) < 1e-9 && Math.abs(r.x.sd - fw[0].x.sd) < 1e-9), `the fairway's scatter doesn't move with Perception (carry ±${fw[0].c.sd.toFixed(1)}, side ±${fw[0].x.sd.toFixed(1)})`);
  S.lie = 'fairway'; S.perception = 5;
  return out.join('\n');
})()
