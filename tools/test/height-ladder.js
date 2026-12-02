// HEIGHT LADDER AUDIT (user request, 2026-12-01): Low 2 / Low 1 / Mid / High 1 / High 2 on every kind of club and iron set.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/height-ladder.js 0 ladder
// For each club and level, a stock strike (no scatter), fairway, Power and Dexterity 5, straight: launch, spin, apex, landing
// angle, carry / total (roll); the total into a 15 mph wind and with one behind; the loft the level really changes (the
// club's floor caps a lowering); the difficulty the game charges for the height (cx.height) and the whole shot
// (complexity); and the landing area of ordinary swings (the minimap's, 2σ: wide × deep, yds). window.__sets picks sets
// ([] = none), window.__woodsOnly skips the wedges, window.__tune overrides TUNE values.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, st = g.state, out = [], D2R = Math.PI / 180;
  if (window.__tune) Object.assign(g.TUNE, window.__tune);       // (try other TUNE values: window.__tune = { highWoodDeg: 2 })
  g.setMode('range'); await sleep(500);
  st.power = 5; st.dex = 5; st.lie = 'fairway'; st.slope = 'flat'; st.slopeLaunch = null; st.composure = 5; g.setBadStreak(0);
  st.shotShape = 'straight'; st.face = 0; st.stance = 0; st.ballPos = 0; st.spinCtl = 0;
  const sw = { bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 };
  const f0 = (v) => v.toFixed(0), f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
  const NAME = { '-2': 'Low 2', '-1': 'Low 1', 0: 'Mid', 1: 'High 1', 2: 'High 2' };
  function fly(ci, traj, windMph, fromDeg = 0) {
    const club = g.CLUBS[ci], teed = !!club.tee, su = { face: 0, ballPos: 0, stance: 0, traj, spinCtl: 0 };
    const r = g.computeImpact(sw, su, club, { ...g.env(), lie: 'fairway', slope: 'flat', power: 5, dex: 5, composure: 5, badStreak: 0, teed, stock: true }, () => 0.5);
    const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: r.hla, spin: r.spin, axis: r.axis, release: r.release }, g.windVector(windMph, fromDeg), teed ? 0.04 : 0);
    let land = null, prev = null;
    for (let n = 0; f.phase !== 'stopped' && n < 40000; n++) { prev = { ...f.v }; g.stepFlight(f, 1 / 120); if (land === null && f.carry !== null) land = Math.atan2(-prev.y, Math.hypot(prev.x, prev.z)) / D2R; }
    return { r, apex: f.apex / YD, land, carry: f.carry / YD, total: Math.hypot(f.p.x, f.p.z) / YD };
  }
  function row(ci, t) {
    const a = fly(ci, t, 0), into = fly(ci, t, 15, 0), behind = fly(ci, t, 15, 180);
    st.club = ci; st.height = t;
    const sp = g.landSpread(ci, true), k = 4 / YD;           // 2σ each side = 4σ across
    const c = g.CLUBS[ci], dl = Math.max(-9 * (1 - c.floor) / 0.5, Math.min(0, g.TUNE.lowMinDynLoft - c.dynLoft));
    const want = t * (c.loft < g.TUNE.lowWoodLoft ? (t < 0 ? g.TUNE.lowWoodDeg : g.TUNE.highWoodDeg ?? g.TUNE.trajLoftDeg) : g.TUNE.trajLoftDeg), got = Math.max(dl, want);
    return `${NAME[t].padEnd(6)} loft ${got >= 0 ? '+' : ''}${f1(got)}° · ${f1(a.r.vla)}° · ${f0(a.r.spin)} rpm · apex ${f0(a.apex)} · land ${f0(a.land)}° · ${f0(a.carry)} / ${f0(a.total)} (${f0(a.total - a.carry)}) · into 15: ${f0(into.total)} · behind 15: ${f0(behind.total)} · cx ${f2(a.r.cx.height)} · shot ${f2(a.r.complexity)} · area ${f0(Math.sqrt(sp.sxx) * k)} × ${f0(Math.sqrt(sp.szz) * k)}`;
  }
  const sets = window.__sets || [null, 'i-wmb', 'i-ai200', 'i-qimax'];
  const woods = ['Driver', '3 Wood', '2 Hybrid'], irons = ['4 Iron', '7 Iron', 'Pitching Wedge'], wedges = ['Sand Wedge', 'Lob Wedge'];
  const idx = (n) => g.CLUBS.findIndex((c) => c.name === n);
  out.push('Power 5, Dexterity 5, fairway, straight, stock strike. loft = what the level takes off or adds (after the floor) · launch · spin · apex yds · land · carry / total (roll) · totals into and with a 15 mph wind · the height\'s difficulty and the whole shot\'s · landing area of ordinary swings, 2σ wide × deep');
  const show = (ci, label) => { out.push(`${label} (loft ${f1(g.CLUBS[ci].loft)}°, delivered ${f1(g.CLUBS[ci].dynLoft)}°, floor ${g.CLUBS[ci].floor})`); for (const t of [-2, -1, 0, 1, 2]) out.push('   ' + row(ci, t)); };
  for (const n of [...woods, ...(window.__woodsOnly ? [] : wedges)]) show(idx(n), n);
  for (const id of sets) for (const n of irons) { const ci = idx(n); g.withClubModel(ci, id, () => show(ci, `${n}, ${id ? g.CLUB_MODELS[id].name + ' (' + g.CLUB_MODELS[id].cat + ')' : 'base set'}`)); await sleep(0); }
  st.height = 0;
  return out.join('\n');
})()
