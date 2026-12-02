// SPIN CONTROL AUDIT (user request, 2026-12-01): is "More / Less spin" on top of the height ladder realistic?
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/spin-matrix.js 0 spinmx
// Every club type at each height (Low 2 ... High 2) × spin (Less / Normal / More): a stock strike, fairway, Power and
// Dexterity 5, straight. launch° · spin rpm · apex yds · landing angle° · carry · roll on a green (yds) · the spin ask's
// difficulty (cx.spin) and the whole shot's. window.__rough = 1 plays it from light rough instead.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, st = g.state, out = [], D2R = Math.PI / 180;
  g.setMode('range'); await sleep(500);
  const lie = window.__rough ? 'light' : 'fairway';
  st.power = 5; st.dex = 5; st.lie = lie; st.slope = 'flat'; st.slopeLaunch = null; g.setBadStreak(0);
  const sw = { bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 };
  const f0 = (v) => v.toFixed(0), f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
  function fly(ci, traj, spinCtl) {
    const club = g.CLUBS[ci], teed = !!club.tee, su = { face: 0, ballPos: 0, stance: 0, traj, spinCtl };
    const r = g.computeImpact(sw, su, club, { ...g.env(), lie, slope: 'flat', power: 5, dex: 5, composure: 5, badStreak: 0, teed, stock: true }, () => 0.5);
    const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: r.hla, spin: r.spin, axis: r.axis, release: r.release, ground: () => g.SURF.green }, { x: 0, z: 0 }, teed ? 0.04 : 0);
    let land = null, prev = null;
    for (let n = 0; f.phase !== 'stopped' && n < 40000; n++) { prev = { ...f.v }; g.stepFlight(f, 1 / 120); if (land === null && f.carry !== null) land = Math.atan2(-prev.y, Math.hypot(prev.x, prev.z)) / D2R; }
    const total = Math.hypot(f.p.x, f.p.z) / YD;
    return { r, apex: f.apex / YD, land, carry: f.carry / YD, roll: total - f.carry / YD };
  }
  const NAME = { '-2': 'Low 2', '-1': 'Low 1', 0: 'Mid', 1: 'High 1', 2: 'High 2' }, SP = { '-1': 'Less', 0: 'Norm', 1: 'More' };
  out.push(`Lie ${lie}, Power 5, Dexterity 5, straight, stock strike, landing on a green. Cell: launch° · rpm · apex · land° · carry · roll · cx.spin / shot`);
  for (const n of ['Driver', '3 Wood', '4 Iron', '7 Iron', 'Pitching Wedge', 'Sand Wedge', 'Lob Wedge']) {
    const ci = g.CLUBS.findIndex((c) => c.name === n), c = g.CLUBS[ci];
    out.push(`${n} (loft ${f1(c.loft)}°)`);
    for (const t of [-2, -1, 0, 1, 2]) {
      const cells = [-1, 0, 1].map((s) => { const a = fly(ci, t, s); return `${SP[s]} ${f1(a.r.vla)}° ${f0(a.r.spin)} ${f0(a.apex)}y ${f0(a.land)}° ${f0(a.carry)}+${f0(a.roll)} cx${f2(a.r.cx.spin)}/${f2(a.r.complexity)}`; });
      out.push(`   ${NAME[t].padEnd(6)} ${cells.join('  |  ')}`);
    }
  }
  return out.join('\n');
})()
