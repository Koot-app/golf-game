// THE PURE STRIKE (user request 2026-12-07): "the game improvement iron gets a larger ring, so the user has an easier time
// contacting the ball ... although the spread is pretty good, even a mishit lands the ball close to target. The spread can
// not be as tight as a clean hit with a muscleback can. And the muscleback has the smaller ring, so the player has to use
// their own skill to hit a clean strike, and the reward is the tighter spread." Measured with the minimap's own ordinary
// swings (spreadSwing), a 7 iron (and a sand wedge, a driver), the ring through the ball (clean) or 2.5 ring widths off
// (a mishit), against the same with TUNE.pure switched off (as it was before).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/pure-strike.js "''" pure-strike
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, S = g.state, T = g.TUNE, YD = 0.9144, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const P0 = JSON.parse(JSON.stringify(T.pure)), OFF = { tight: 0, cleanWork: { iron: 99, wedge: 99, driver: 99, wood: 99 }, mishGI: 1, mishMB: 1 };
  const slotOf = { driver: 0, iron: 7, wedge: 12 };
  // side spread (yds) of N swings with model id in its slot: clean, or mishit (2.5 ring widths off)
  const side = (id, mode, dex = 5, off = false, N = 150) => {
    Object.assign(T.pure, off ? OFF : P0);
    const m = g.CLUB_MODELS[id], sl = slotOf[m.kind];
    S.club = sl; S.dex = dex;
    const r = g.withClubModel(sl, id, () => {
      const club = g.CLUBS[sl], ring = g.ringOf(club), rnd = g.rng32(777), L = [];
      const env0 = { lie: 'fairway', slope: 'flat', power: 5, dex, composure: 5, perception: 5, badStreak: 0, teed: sl === 0 };
      for (let i = 0; i < N; i++) {
        const sw = g.spreadSwing(rnd);
        sw.miss = mode === 'clean' ? 0 : (rnd() < 0.5 ? -1 : 1) * ring * 2.5;
        const x = g.computeImpact(sw, { face: 0, ballPos: 0, stance: 0, traj: 0, spinCtl: 0 }, club, env0, rnd);
        const f = g.createFlight({ ballSpeed: x.ballSpeed, vla: x.vla, dir: x.hla, spin: x.spin, axis: x.axis, release: x.release }, { x: 0, z: 0 }, sl === 0 ? 0.04 : 0);
        for (let n = 0; f.phase !== 'stopped' && n < 20000; n++) g.stepFlight(f, 1 / 120);
        L.push(f.land || f.p);
      }
      const mx = L.reduce((s, p) => s + p.x, 0) / N, mz = L.reduce((s, p) => s + p.z, 0) / N, k = Math.abs(mx) > Math.abs(mz) ? 'z' : 'x', mu = k === 'x' ? mx : mz;
      return Math.sqrt(L.reduce((s, p) => s + (p[k] - mu) ** 2, 0) / N) / YD;
    });
    Object.assign(T.pure, P0);
    return r;
  };
  const f1 = (v) => v.toFixed(1);
  // bladeness and the strike's quality
  const B = (id) => g.modelMods(g.CLUB_MODELS[id], slotOf[g.CLUB_MODELS[id].kind] ?? 1).blade;
  ok(B('i-wmb') === 1 && B('i-qimax') === 0 && B('i-temb') > 0.7 && B('i-zxi7') > 0.3 && B('i-zxi7') < 0.6 && B('w-vokey') === 1 && B('w-cb12') === 0,
    `bladeness: Wilson blade ${B('i-wmb')}, Tour Edge MB ${B('i-temb').toFixed(2)}, ZXi7 ${B('i-zxi7').toFixed(2)}, Qi Max ${B('i-qimax')}; Vokey ${B('w-vokey')}, CB 12 ${B('w-cb12')}`);
  ok(B('i-ap1') < 0.5 && B('i-m2') < 0.5, `the worn starter sets count as the cavities they are (AP1 ${B('i-ap1').toFixed(2)}, M2 ${B('i-m2').toFixed(2)}): worn shafts aren't a blade`);
  const blade = { ...g.BASE_CLUBS[7], ...g.modelMods(g.CLUB_MODELS['i-wmb'], 7) }, ring = g.ringOf(blade);
  const p0 = g.pureOf(blade, ring * 0.99, ring), p1 = g.pureOf(blade, ring * 1.5, ring), p2 = g.pureOf(blade, ring * 2.2, ring), pc = g.pureOf(blade, 0, ring, true), pb = g.pureOf(g.BASE_CLUBS[7], 0, ring);
  ok(p0.q === 1 && Math.abs(p1.q - 0.5) < 1e-9 && p2.q === 0, `clean inside the ring (q ${p0.q}), half a ring width past it q ${p1.q.toFixed(2)}, a full width past it a mishit (q ${p2.q})`);
  ok(pc.a === 1 && pc.b === 1 && pb.a === 1 && pb.b === 1, 'a chip, and a club with no model: as before');
  // the irons at Dex 2, 5, 8
  for (const dex of [2, 5, 8]) {
    const bc = side('i-wmb', 'clean', dex), gc = side('i-qimax', 'clean', dex), bm = side('i-wmb', 'mis', dex), gm = side('i-qimax', 'mis', dex), gc0 = side('i-qimax', 'clean', dex, true), bc0 = side('i-wmb', 'clean', dex, true);
    out.push(`  Dex ${dex}, 7 iron side spread (yds): blade clean ${f1(bc)} (was ${f1(bc0)}), mishit ${f1(bm)} · Qi Max clean ${f1(gc)} (was ${f1(gc0)}), mishit ${f1(gm)}`);
    ok(bc < gc * 0.9, `Dex ${dex}: a clean blade lands tighter than a clean game-improvement iron (${f1(bc)} vs ${f1(gc)})`);
    ok(gm < bm * 0.7, `Dex ${dex}: a game-improvement mishit lands far closer than a blade's (${f1(gm)} vs ${f1(bm)})`);
    ok(Math.abs(gc - gc0) / gc0 < 0.04, `Dex ${dex}: the game-improvement iron's clean spread is as it was (${f1(gc)} vs ${f1(gc0)})`);
  }
  // the in-between sets sit between, at Dex 5
  const z = side('i-zxi7', 'clean'), t = side('i-temb', 'clean');
  ok(side('i-wmb', 'clean') <= t + 0.2 && t < z && z < side('i-qimax', 'clean'), `clean, Dex 5: blade ≤ Tour Edge MB ${f1(t)} < ZXi7 ${f1(z)} < Qi Max`);
  // wedges: a tour wedge clean beats a cavity wedge clean, the cavity forgives the mishit
  const vc = side('w-vokey', 'clean'), cc = side('w-cb12', 'clean'), vm = side('w-vokey', 'mis'), cm = side('w-cb12', 'mis');
  ok(vc <= cc && cm < vm, `sand wedge, Dex 5: Vokey clean ${f1(vc)} vs CB 12 ${f1(cc)}; mishit ${f1(vm)} vs ${f1(cm)}`);
  // drivers, at half strength (user request 2026-12-08: "apply the pure strike to drivers too, but smaller")
  const [td, gk] = ['d-td', 'd-g440k'].map((id) => ({ c: side(id, 'clean', 5, false, 150), c0: side(id, 'clean', 5, true, 150), m: side(id, 'mis', 5, false, 150), m0: side(id, 'mis', 5, true, 150) }));
  out.push(`  Dex 5, driver side spread (yds): Triple Diamond clean ${f1(td.c)} (was ${f1(td.c0)}), mishit ${f1(td.m)} (was ${f1(td.m0)}) · G440 K clean ${f1(gk.c)} (was ${f1(gk.c0)}), mishit ${f1(gk.m)} (was ${f1(gk.m0)})`);
  ok(td.c < td.c0 * 0.92 && td.c > td.c0 * 0.75, `a low-spin driver's clean drive straightens, by less than an iron's (${f1(td.c0)} → ${f1(td.c)})`);
  ok(Math.abs(gk.c - gk.c0) < 0.05 && gk.m < gk.m0 && td.m >= td.m0, `the most forgiving driver's clean drive is as it was (${f1(gk.c)}); its mishit lands closer (${f1(gk.m0)} → ${f1(gk.m)}), the low-spin head's no closer`);
  ok(td.c > gk.c, `smaller than the irons': a clean low-spin drive still spreads wider than the most forgiving driver's (${f1(td.c)} vs ${f1(gk.c)})`);
  // the woods: unchanged
  slotOf.wood = 1;
  const w = ['f-td', 'f-g440k'].map((id) => [side(id, 'clean', 5, false, 80), side(id, 'clean', 5, true, 80), side(id, 'mis', 5, false, 80), side(id, 'mis', 5, true, 80)]);
  ok(w.every(([a, b, c, e]) => a === b && c === e), `fairway woods as they were: ${w.map(([a, , c]) => `${f1(a)} / ${f1(c)}`).join(' · ')} (clean / mishit)`);
  // a shape set up at address keeps the blade's work: a fade curves more with the blade, clean hit or not
  const ax = (id) => { const c = { ...g.BASE_CLUBS[7], ...g.modelMods(g.CLUB_MODELS[id], 7) }; return g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, { face: 2, ballPos: 0, stance: -2, traj: 0, spinCtl: 0 }, c, { lie: 'fairway', slope: 'flat', power: 5, dex: 5, composure: 5, badStreak: 0, teed: false, stock: true }, () => 0.5).axis; };
  ok(ax('i-wmb') > ax('i-qimax') * 2, `a fade set up at address: the blade still shapes it (axis ${ax('i-wmb').toFixed(1)}° vs ${ax('i-qimax').toFixed(1)}°)`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
