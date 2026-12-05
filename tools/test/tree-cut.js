// CUTTING THE CORNER OVER THE TREES (user request 2026-12-04, Hawthorne: "make some of the trees taller. I still want
// to be able to cut the course ... a driver, but hitting a higher shot should be possible to cut over the trees. But I
// don't want it to be so easy that a driver can just hit over all the trees").
// From each par 4 and 5's tee, a stock driver (no wind, no scatter) at every aim from 35° left to 35° right of the
// fairway's line, at each height (Low, Mid, High, High 2), with the hole's own trees and ground. Per hole and height:
//   over  = aims whose flight passes over the trees' footprint (a cut) / of those, how many clear every tree
//   best  = the shortest finish to the pin, yds, that clears every tree and ends on short grass or light rough
//           (and, after the /, the same from the fairway's own line: the aim the game sets up)
// window.__tier (3), window.__tall: [treeTall values to compare] (default [course's own]), window.__power [8],
// window.__holes [indices]
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/tree-cut.js "window.__tall=[1,1.15]"
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, S = g.state, YD = 0.9144, out = [];
  const tier = window.__tier || 3, T = g.TIERS[tier];
  g.setCourse(tier);
  const talls = window.__tall || [T.treeTall || 1], powers = window.__power ? [].concat(window.__power) : [8];
  const HT = [[-1, 'Low'], [0, 'Mid'], [1, 'High'], [2, 'High 2']];
  const ok = (s) => ['fairway', 'light', 'green', 'fringe'].includes(s);
  const keep = T.treeTall;
  // (window.__zoneK [k, ...]: a hole's tallTrees zones set to each k in turn, to compare; 2026-12-05, Cedar Hollow's 3rd)
  const zoneKs = window.__zoneK || [null];
  for (const zk of zoneKs) for (const tall of talls) {
    if (zk !== null) for (const h of g.HOLES) for (const e of h.tallTrees || []) e.k = zk;
    if (zk !== null) out.push(`\n(tallTrees zones ×${zk})`);
    T.treeTall = tall;
    for (const pw of powers) {
      out.push(`\n${T.course} · trees ×${tall} · Power ${pw} · stock driver, no wind`);
      out.push('   hole          ' + HT.map(([, n]) => `${n.padEnd(22)}`).join(''));
      const sum = HT.map(() => ({ over: 0, clear: 0, gain: 0, n: 0 }));
      for (const hi of window.__holes || [...g.HOLES.keys()]) {
        if (g.HOLES[hi].par < 4) continue;
        g.selectHole(hi); g.enterHole(); await sleep(50);
        const hole = g.hole, tee = { ...g.hp.ball }, y0 = (g.hp.ballY || 0) + 0.04, trees = g.holeTrees.filter((t) => !t.hidden);
        const cell = 12, grid = new Map();
        trees.forEach((t, k) => { const key = `${Math.floor(t.x / cell)},${Math.floor(t.z / cell)}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(k); });
        const overTree = (x, z) => { const cx = Math.floor(x / cell), cz = Math.floor(z / cell); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of grid.get(`${cx + i},${cz + j}`) || []) { const t = trees[k]; if ((x - t.x) ** 2 + (z - t.z) ** 2 < t.r * t.r) return true; } return false; };
        S.club = 0; const base = g.holeAim();
        const toPin = (x, z) => Math.hypot(hole.pin.x - x, hole.pin.z - z) / YD;
        const cols = [];
        for (const [hti, [ht]] of HT.entries()) {
          S.power = pw; S.height = ht;
          const su = { ...g.setup(), face: 0, stance: 0, ballPos: 0, traj: ht, spinCtl: 0 };
          const r = g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, su, g.CLUBS[0], { ...g.env(), lie: 'fairway', slope: 'flat', teed: true, power: pw, stock: true }, () => 0.5);
          let over = 0, clear = 0, best = Infinity, line = null;
          for (let a = -35; a <= 35; a += 1) {
            const rnd = g.rng32(99 + a);
            const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: base + a + r.hla, spin: r.spin, axis: r.axis, release: r.release,
              ground: (x, z) => g.SURF[g.surfaceAt(tee.x + x, tee.z + z)], obstacle: (x, y, z) => g.treeAt(tee.x + x, y, tee.z + z),
              obstaclePart: (id, x, y, z) => g.treePart(g.holeTrees[id], tee.x + x, y, tee.z + z), green: g.fullShotGreen(tee) }, { x: 0, z: 0 }, y0);
            f.rnd = rnd;
            let crossed = false;
            for (let n = 0; n < 30000 && f.phase !== 'stopped' && f.phase !== 'holed'; n++) {
              g.stepFlight(f, 1 / 120);
              if (!crossed && f.phase !== 'roll' && !f.g && n % 6 === 0 && overTree(tee.x + f.p.x, tee.z + f.p.z)) crossed = true;
            }
            const p = f.g && f.q ? f.q.p : f.p, fx = tee.x + p.x, fz = tee.z + p.z, surf = g.surfaceAt(fx, fz), hit = !!f.treeHits;
            if (crossed) { over++; if (!hit) clear++; }
            const d = toPin(fx, fz);
            if (!hit && ok(surf)) best = Math.min(best, d);
            if (a === 0) line = { d, hit, surf };
          }
          const lineTxt = line.hit ? 'tree' : ok(line.surf) ? line.d.toFixed(0) : line.surf;
          cols.push(`${String(clear).padStart(2)}/${String(over).padEnd(2)} best ${best < Infinity ? best.toFixed(0).padStart(3) : '  —'}/${lineTxt.padEnd(5)}`);
          const s = sum[hti]; s.over += over; s.clear += clear; s.n++;
          if (best < Infinity && !line.hit && ok(line.surf)) s.gain += line.d - best;
        }
        out.push(`   ${String(hi + 1).padStart(2)} par ${g.HOLES[hi].par} ${String(Math.round(hole.length / YD)).padStart(3)} ` + cols.map((c) => c.padEnd(22)).join(''));
      }
      out.push('   all          ' + sum.map((s) => `${s.clear}/${s.over} clear (${Math.round(100 * s.clear / Math.max(1, s.over))}%), cut saves ${(s.gain / Math.max(1, s.n)).toFixed(0)} yd`.padEnd(22)).join(' · '));
    }
  }
  T.treeTall = keep;
  return out.join('\n');
})()
