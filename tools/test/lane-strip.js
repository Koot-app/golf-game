// THE STRIP ROUND THE POND, Blackwater's 2nd (user request 2026-12-05: "it's missing a very narrow strip of fairway to
// the right side of the water. Which runs all the way up to the green side bunkers"). It is a lane (a second route)
// whose width changes along it: narrow between the pond and the trees, opening below the bunkers (layFairway: w as a
// list, one half-width for each point), and level (the rough's bank starts at its first cut).
//   - the lane is there, and its line is fairway all the way from the main fairway to its top
//   - beside the pond it is narrow, with the water close on its left; it is at its widest short right of the green
//   - it reaches the greenside bunkers, and stops there (no fairway past its top)
//   - no tree stands on it or on its first cut, it is in bounds, and it lies level across
//   - the lanes of one width still are: Cedar Hollow's 8th (fairway) and Hawthorne's 3rd (open light rough)
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/lane-strip.js "window.__x=1" lane
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const open = async (tier, i) => { g.setCourse(tier); g.selectHole(i); g.enterHole(); await sleep(400); return g.hole; };
  // a point on a lane's line s metres along it, and the unit normal there (to the right of the way it runs)
  const on = (l, s) => {
    let i = 0; while (i < l.cl.length - 2 && l.cl[i + 1].s < s) i++;
    const a = l.cl[i], b = l.cl[i + 1], u = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1))), d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, nx: -(b.z - a.z) / d, nz: (b.x - a.x) / d };
  };
  // how far the fairway runs to one side of the lane's line at s (yards, in half-yard steps)
  const reach = (l, s, side) => { const p = on(l, s); let d = 0; while (d < 60 * YD && g.surfaceAt(p.x + side * p.nx * (d + 0.5 * YD), p.z + side * p.nz * (d + 0.5 * YD)) === 'fairway') d += 0.5 * YD; return d / YD; };
  // ---- Blackwater's 2nd
  const h = await open(4, 1), l = h.lanes[0], L = l && l.cl[l.cl.length - 1].s;
  say(h.lanes.length === 1 && l.shaped && !l.rough && l.level, `Blackwater's 2nd has one lane, its width changing along it (${l ? `${(L / YD).toFixed(0)} yds long, ${(Math.min(...l.cl.map((p) => l.wAt(p.s))) * 2 / YD).toFixed(0)}-${(l.w * 2 / YD).toFixed(0)} yds wide` : 'none'})`);
  const steps = []; for (let s = 1; s <= L - 1.5; s += 2 * YD) steps.push(s);
  const off = steps.filter((s) => { const p = on(l, s); return g.surfaceAt(p.x, p.z) !== 'fairway'; });
  const p0 = on(l, 0), main = g.pathNear(p0.x, p0.z);
  say(!off.length && main.d < h.fw(main.s, main.side), `its line is fairway all the way (${steps.length} points 2 yds apart), and it starts on the main fairway (${(main.d / YD).toFixed(0)} yds right of the centre line, the fairway there ${(h.fw(main.s, main.side) / YD).toFixed(0)} wide of it)`);
  // (where the water is close on the left: the stretch beside the pond)
  const wet = (s) => { const p = on(l, s); for (let d = 0; d < 25 * YD; d += 0.5 * YD) if (g.surfaceAt(p.x - p.nx * d, p.z - p.nz * d) === 'water') return d / YD; return Infinity; };
  const rows = steps.map((s) => ({ s, w: reach(l, s, -1) + reach(l, s, 1), water: wet(s) }));
  const past = rows.filter((r) => { const p = on(l, r.s), n = g.pathNear(p.x, p.z); return n.s > h.gaps[0][0]; });      // (past the main fairway's end)
  const beside = past.filter((r) => r.water < 12), widest = Math.max(...past.map((r) => r.w));
  const narrow = beside.length ? [Math.min(...beside.map((r) => r.w)), Math.max(...beside.map((r) => r.w))] : [0, 0];
  say(beside.length >= 15 && narrow[0] >= 8 && narrow[0] <= 12 && widest >= 24 && widest <= 34,
    `beside the pond (the water within 12 yds of its line, ${beside.length * 2} yds of it) it is ${narrow[0].toFixed(0)} yds across at its narrowest; short right of the green it opens to ${widest.toFixed(0)}`);
  const edge = beside.map((r) => r.water - reach(l, r.s, -1));
  say(Math.min(...edge) >= 0.5 && Math.min(...edge) < 4, `the water is ${Math.min(...edge).toFixed(1)} yds from the strip's left edge at the nearest`);
  // ---- the top: at the bunkers, and no further
  const top = on(l, L), sand = h.bunkers.filter((b) => b.type === 'bunker').map((b) => Math.hypot(b.x - top.x, b.z - top.z) - Math.max(b.rx, b.rz)), tw = on(l, L - 4 * YD);
  const lw = reach(l, L - 4 * YD, -1), corner = { x: tw.x - tw.nx * lw * YD, z: tw.z - tw.nz * lw * YD };
  const near = Math.min(...h.bunkers.filter((b) => b.type === 'bunker').map((b) => Math.hypot(b.x - corner.x, b.z - corner.z) - Math.max(b.rx, b.rz)));
  const beyond = [3, 6, 10].map((d) => g.surfaceAt(top.x + (top.x - tw.x) / (4 * YD) * d * YD, top.z + (top.z - tw.z) / (4 * YD) * d * YD));
  say(near / YD < 10 && near > 0 && !beyond.includes('fairway') && Math.min(...sand) > 0,
    `its top left corner is ${(near / YD).toFixed(0)} yds from the nearest greenside bunker, ${(Math.hypot(top.x - h.pin.x, top.z - h.pin.z) / YD).toFixed(0)} yds from the pin; past its top: ${beyond.join(', ')}`);
  // ---- trees, bounds, the ground
  // (the trees within 30 m of its line: none on its fairway or its first cut, by the game's own surfaces)
  const by = g.holeTrees.filter((t) => Math.min(...l.cl.map((p) => Math.hypot(p.x - t.x, p.z - t.z))) < 30), trees = by.filter((t) => ['fairway', 'light'].includes(g.surfaceAt(t.x, t.z)));
  const ob = past.filter((r) => { const p = on(l, r.s), d = (reach(l, r.s, 1) + 10) * YD; return g.surfaceAt(p.x + p.nx * d, p.z + p.nz * d) === 'ob'; });
  say(!trees.length && !ob.length, `no tree on the strip or its first cut (${trees.length} of the ${by.length} within 30 m of its line); 10 yds right of its edge is in bounds all the way (${ob.length} out)`);
  const tilt = past.map((r) => { const p = on(l, r.s), a = reach(l, r.s, -1) * YD, b = reach(l, r.s, 1) * YD; return Math.abs(h.terr(p.x + p.nx * b, p.z + p.nz * b) - h.terr(p.x - p.nx * a, p.z - p.nz * a)) / Math.max(1, a + b); });
  const lift = past.map((r) => { const p = on(l, r.s); return h.terr(p.x, p.z); });
  say(Math.max(...tilt) < 0.03, `it lies level: across it the ground falls ${(Math.max(...tilt) * 100).toFixed(1)}% at the most (heights along it ${Math.min(...lift).toFixed(1)} to ${Math.max(...lift).toFixed(1)} m)`);
  // ---- the lanes of one width, as they were
  const c8 = await open(2, 7), a8 = c8.lanes[0], m8 = a8.cl[a8.cl.length - 1].s / 2;
  const w8 = reach(a8, m8, -1) + reach(a8, m8, 1);
  say(!a8.shaped && Math.abs(a8.w / YD - 6) < 0.01 && Math.abs(w8 - 12) <= 1, `Cedar Hollow's 8th: its left route is still ${(a8.w * 2 / YD).toFixed(0)} yds wide (${w8.toFixed(0)} measured across at its middle)`);
  const h3 = await open(3, 2), a3 = h3.lanes[0], q = on(a3, a3.cl[a3.cl.length - 1].s / 2);
  const in3 = g.surfaceAt(q.x + q.nx * 25 * YD, q.z + q.nz * 25 * YD), out3 = g.surfaceAt(q.x + q.nx * 40 * YD, q.z + q.nz * 40 * YD);
  say(!a3.shaped && a3.rough && Math.abs(a3.w / YD - 32) < 0.01, `Hawthorne's 3rd: its open rough is still ${(a3.w / YD).toFixed(0)} yds either side of its line (25 yds right of it: ${in3}; 40 yds: ${out3})`);
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.filter((x) => /^(ok|FAIL)/.test(x)).length}`);
  return out.join('\n');
})()
