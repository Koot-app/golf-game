// LOW SHOTS AUDIT (user request, 2026-12-01): the height ladder's low end (Low 1, Low 2 = "the stinger") against real golf.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/low-shots.js 0 lowshots
// Every club in the bag at Low 2 / Low 1 / Mid / High 1 / High 2: a stock strike (no scatter), fairway, Power and
// Dexterity 5 (the tour-average player), straight. Launch, spin, apex, landing angle, carry / total / roll; then the total
// into a 15 mph headwind, and the loft each level really takes off (the club's floor). window.__power / __dex to change them.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, st = g.state, out = [], D2R = Math.PI / 180;
  g.setMode('range'); await sleep(500);
  st.power = window.__power || 5; st.dex = window.__dex || 5; st.lie = 'fairway'; st.slope = 'flat'; st.slopeLaunch = null;
  const sw = { bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 };
  function fly(ci, traj, wind) {
    const club = g.CLUBS[ci], teed = !!club.tee;
    const su = { face: 0, ballPos: 0, stance: 0, traj, spinCtl: 0 };
    const r = g.computeImpact(sw, su, club, { ...g.env(), lie: 'fairway', slope: 'flat', power: st.power, dex: st.dex, composure: 5, badStreak: 0, teed, stock: true }, () => 0.5);
    const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: r.hla, spin: r.spin, axis: r.axis, release: r.release }, g.windVector(wind, 0), teed ? 0.04 : 0);     // (from 0° = straight into you)
    let land = null, prev = null;
    for (let n = 0; f.phase !== 'stopped' && n < 40000; n++) {
      prev = { x: f.v.x, y: f.v.y, z: f.v.z };
      g.stepFlight(f, 1 / 120);
      if (land === null && f.carry !== null) land = Math.atan2(-prev.y, Math.hypot(prev.x, prev.z)) / D2R;
    }
    return { r, launch: r.vla, spin: r.spin, speed: r.ballSpeed, apex: f.apex / YD, land, carry: f.carry / YD, total: Math.hypot(f.p.x, f.p.z) / YD, flags: r.flags };
  }
  const f0 = (v) => v.toFixed(0), f1 = (v) => v.toFixed(1);
  const levels = [-2, -1, 0, 1, 2], name = { '-2': 'Low 2', '-1': 'Low 1', 0: 'Mid', 1: 'High 1', 2: 'High 2' };
  out.push(`Power ${st.power}, Dexterity ${st.dex}, fairway, a stock strike. Each cell: launch° · spin rpm · apex yds · land° · carry / total (roll) · total into 15 mph`);
  for (let ci = 0; ci < g.CLUBS.length; ci++) {
    const c = g.CLUBS[ci]; if (!c || c.putter) continue;
    const floorDeg = -9 * (1 - c.floor) / 0.5;
    out.push(`${c.name} (loft ${f1(c.loft)}°, floor ${c.floor} → can lose ${f1(-floorDeg)}°)`);
    for (const t of levels) {
      const a = fly(ci, t, 0), w = fly(ci, t, 15);
      out.push(`   ${name[t].padEnd(6)} ${f1(a.launch)}° · ${f0(a.spin)} · apex ${f0(a.apex)} · land ${f0(a.land)}° · ${f0(a.carry)} / ${f0(a.total)} (${f0(a.total - a.carry)}) · into 15: ${f0(w.total)}`);
    }
  }
  // the same, for the 4 and 7 iron of several iron sets (each set's floor sets how much loft its Low levels can take off)
  if (g.withClubModel) {
    out.push('', 'IRON SETS: Low 2 / Low 1 / Mid for the 4 and 7 iron (launch° · apex · carry / total · into 15 mph)');
    for (const cn of ['4 Iron', '7 Iron']) {
      const ci = g.CLUBS.findIndex((c) => c.name === cn);
      for (const id of [null, 'i-wmb', 'i-620cb', 'i-ai200', 'i-m2', 'i-qimax']) {
        const cells = g.withClubModel(ci, id, () => levels.slice(0, 3).map((t) => { const a = fly(ci, t, 0), w = fly(ci, t, 15); return `${name[t]} ${f1(a.launch)}° · ${f0(a.apex)} · ${f0(a.carry)} / ${f0(a.total)} · ${f0(w.total)}`; }));
        const fl = g.withClubModel(ci, id, () => g.CLUBS[ci].floor);
        out.push(`   ${cn} ${id ? g.CLUB_MODELS[id].name : 'base set'} (floor ${fl}): ${cells.join('  |  ')}`);
      }
    }
  }
  return out.join('\n');
})()
