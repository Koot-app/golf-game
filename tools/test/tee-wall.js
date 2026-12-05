// THE WALLED TEE, Cedar Hollow's 2nd (user request 2026-12-05: "very tall trees you can't go over lining the tee box,
// so you have to shoot between these two trees, and it's quite narrow ... the tee box to be raised about 10 or 20 feet
// up above the fairway. So kind of like a tabletop tee box ... realistically hitting a driver or a 3-wood ... there's
// no way you're getting over the trees"). The trace's teeWall() puts a horseshoe of 30-34 m trees round the front of
// the tee with one gap; teeAim keeps the aim offered from the tee inside it.
// Stock shots (no wind, no scatter) from the tee with the hole's own trees and ground:
//   - the tee is level and stands 10-20 ft above the chute
//   - outside the gap, every wood, hybrid and iron down to the 6 iron, at Low, Mid and High 2, at every aim, hits a tree
//     before it is 60 yds out (window.__power: 8 unless given)
//   - inside the gap the same shots meet no tree in the first 80 yds
//   - the aim offered from the tee is inside the gap, with any club, and the club offered is one that stays on the
//     fairway through it (a driver runs through the dogleg and out of bounds)
//   - a note: which clubs, hit high, do get over
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/tee-wall.js "window.__x=1" teewall
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, S = g.state, YD = 0.9144, FT = 0.3048, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  S.power = window.__power || 8;                            // (before the hole is set up: the club offered goes by it)
  g.setCourse(2); g.selectHole(1); g.enterHole(); await sleep(400);
  const hole = g.hole, tee = { ...g.hp.ball }, y0 = (g.hp.ballY || 0) + 0.04, gap = hole.teeAim;
  const offered = S.club, offeredAim = S.aim;               // (the club and the aim the game sets up on this tee)
  // ---- the ground
  const at = (s) => { const p = g.pathPoint(s); return hole.terr(p.x, p.z); };
  const top = Math.max(...[0, 2, 4, 6, 8].map((s) => Math.abs(at(s)))), drop = -at(45 * YD), far = -at(120 * YD);
  say(top < 0.05 && drop / FT > 10 && drop / FT < 20, `the tee is level (${top.toFixed(2)} m over its first 8 m) and stands ${(drop / FT).toFixed(0)} ft above the chute 45 yds out (${(far / FT).toFixed(0)} ft above it at 120)`);
  const bank = Math.max(...Array.from({ length: 40 }, (_, k) => Math.abs(at(k + 1) - at(k))));
  out.push(`note  the bank in front of the tee: at its steepest ${(bank * 100).toFixed(0)}%`);
  // ---- the trees
  const wall = g.holeTrees.filter((t) => Math.hypot(t.x - tee.x, t.z - tee.z) < 40 && t.h >= 27), posts = wall.map((t) => ({ t, b: Math.atan2(t.x - tee.x, -(t.z - tee.z)) * 180 / Math.PI, d: Math.hypot(t.x - tee.x, t.z - tee.z) })).sort((a, b) => a.b - b.b);
  const mid = (gap[0] + gap[1]) / 2, L = posts.filter((p) => p.b < mid).pop(), R = posts.find((p) => p.b > mid);
  const edge = (p, side) => p.b + side * Math.asin(p.t.r / p.d) * 180 / Math.PI, open = [edge(L, 1), edge(R, -1)];
  const width = 2 * L.d * Math.sin((open[1] - open[0]) / 2 * Math.PI / 180);
  say(wall.length >= 12 && wall.every((t) => t.h >= 30 && t.r <= 6) && width / YD > 8 && width / YD < 13,
    `${wall.length} trees ${Math.min(...wall.map((t) => t.h))}-${Math.max(...wall.map((t) => t.h))} m tall within 40 m of the tee; the gap between the two gateposts' canopies is ${(width / YD).toFixed(1)} yds wide, ${(L.d / YD).toFixed(0)} yds out (bearings ${open[0].toFixed(1)}° to ${open[1].toFixed(1)}°)`);
  // ---- the shots
  const HT = [[-1, 'Low'], [0, 'Mid'], [2, 'High 2']];
  const fly = (ci, ht, aim, toEnd = false) => {
    S.club = ci; S.power = window.__power || 8; S.height = ht;
    const su = { ...g.setup(), face: 0, stance: 0, ballPos: 0, traj: ht, spinCtl: 0 };
    const r = g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, su, g.CLUBS[ci], { ...g.env(), lie: 'fairway', slope: 'flat', teed: true, power: S.power, stock: true }, () => 0.5);
    const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: aim + r.hla, spin: r.spin, axis: r.axis, release: r.release,
      ground: (x, z) => g.SURF[g.surfaceAt(tee.x + x, tee.z + z)], obstacle: (x, y, z) => g.treeAt(tee.x + x, y, tee.z + z),
      obstaclePart: (id, x, y, z) => g.treePart(g.holeTrees[id], tee.x + x, y, tee.z + z), green: g.fullShotGreen(tee) }, { x: 0, z: 0 }, y0);
    f.rnd = g.rng32(7 + ci * 31 + Math.round(aim * 10));
    if (toEnd) {                                            // (the whole shot: where it stops)
      for (let n = 0; n < 80000 && f.phase !== 'stopped' && f.phase !== 'holed'; n++) g.stepFlight(f, 1 / 240);
      const p = f.g && f.q ? f.q.p : f.p;
      return { yds: Math.hypot(p.x, p.z) / YD, surf: g.surfaceAt(tee.x + p.x, tee.z + p.z), tree: !!f.treeHits };
    }
    let hitAt = null;                                       // (metres from the tee where it first met a tree)
    for (let n = 0; n < 2400 && f.phase !== 'stopped' && f.phase !== 'holed'; n++) {
      g.stepFlight(f, 1 / 240);
      if (f.treeHits) { hitAt = Math.hypot(f.p.x, f.p.z); break; }
      if (Math.hypot(f.p.x, f.p.z) > 85 * YD) break;
    }
    return hitAt;
  };
  const clubs = g.CLUBS.map((c, i) => [i, c.name]).filter(([i]) => g.CLUBS[i].name !== 'Putter');
  // (a 7 iron hit High 2 is up among the tall trees' tips by the time it gets there, and now and then finds a way
  //  between two: "I suppose you could go over the trees if you wanted to use like an iron". It is in the note)
  const long = clubs.filter(([, n]) => /Driver|Wood|Hybrid|[4-6] Iron/.test(n)), short = clubs.filter(([, n]) => /[7-9] Iron|Wedge/.test(n));
  // (the gateposts are cones: the gap is at its narrowest where their canopies start, about a driver's height there,
  //  and a few degrees wider for a ball that is higher by then. So "outside" starts 4° past the canopies' edges, and
  //  the shots that slip by between there and the edge are a note)
  const outside = [], fringe = []; for (let a = -150; a <= 80; a += 2) { if (a < open[0] - 4 || a > open[1] + 4) outside.push(a); else if (a < open[0] - 1 || a > open[1] + 1) fringe.push(a); }
  const inside = []; for (let a = Math.ceil(gap[0]); a <= gap[1]; a += 2) inside.push(a);
  const through = [], slips = []; let shots = 0;
  for (const [ci, name] of long) for (const [ht, hn] of HT) {
    for (const a of outside) {
      const d = fly(ci, ht, a); shots++;
      if (!(d !== null && d < 60 * YD) && Math.abs(a - mid) < 75) through.push(`${name} ${hn} at ${a}°`);     // (past 75° off the line it is behind the wall's ends: the woods there)
    }
    for (const a of fringe) if (fly(ci, ht, a) === null) slips.push(`${name} ${hn} at ${a}°`);
  }
  say(!through.length, `outside the gap, from 75° left of it to 75° right: ${long.length} clubs (driver to 6 iron) × Low, Mid, High 2 × every 2°, Power ${window.__power || 8}: ${through.length ? `${through.length} got past: ${through.slice(0, 12).join(', ')}` : 'every one met a tree within 60 yds'} (${shots} shots)`);
  out.push(`note  just past the gateposts' edges (${fringe.join('°, ')}°), where the canopies taper: ${slips.length ? `${slips.length} of ${long.length * HT.length * fringe.length} got by (${[...new Set(slips.map((s) => s.replace(/ at .*/, '')))].join(', ')})` : 'none got by'}`);
  let caught = [];
  for (const [ci, name] of long) for (const [ht, hn] of HT) for (const a of inside) { const d = fly(ci, ht, a); if (d !== null) caught.push(`${name} ${hn} at ${a}° (${(d / YD).toFixed(0)} yds)`); }
  say(!caught.length, `inside the gap (${inside[0]}° to ${inside[inside.length - 1]}°): ${caught.length ? `${caught.length} met a tree: ${caught.slice(0, 8).join(', ')}` : 'no shot met a tree in the first 85 yds'}`);
  // ---- the aim the game offers
  const clampAim = (ci) => { S.club = ci; return g.holeAim(); };
  const aims = clubs.map(([ci, name]) => [name, clampAim(ci)]);
  say(aims.every(([, a]) => a >= gap[0] && a <= gap[1]), `the aim offered from the tee is inside the gap with every club: ${aims.filter((_, k) => [0, 1, 4, 7, 10].includes(k)).map(([n, a]) => `${n} ${a.toFixed(0)}°`).join(', ')}`);
  // ---- the club the game offers: not a driver through the dogleg and out of bounds, but the longest that stays on the
  //      fairway through the gap
  const end = fly(offered, 0, offeredAim, true), drv = fly(0, 0, clampAim(0), true);
  say(offered > 0 && offeredAim >= gap[0] && offeredAim <= gap[1] && !end.tree && end.surf === 'fairway' && !['fairway', 'light'].includes(drv.surf),
    `the club offered on the tee is the ${g.CLUBS[offered].name} at ${offeredAim.toFixed(0)}°: its stock shot finishes ${end.yds.toFixed(0)} yds out on the ${end.surf === 'light' ? 'first cut' : end.surf} (a driver through the gap: ${drv.yds.toFixed(0)} yds, ${drv.surf === 'ob' ? 'out of bounds' : drv.surf})`);
  // ---- which clubs get over, hit high (a note)
  const over = [];
  for (const [ci, name] of short) for (const [ht, hn] of HT) {
    let n = 0, m = 0; for (let a = open[1] + 12; a <= open[1] + 60; a += 2) { m++; if (fly(ci, ht, a) === null) n++; }
    if (n) over.push(`${name} ${hn} ${Math.round(100 * n / m)}%`);
  }
  out.push(`note  over the wall to the right of the gap (share of aims that met no tree in 85 yds): ${over.join(', ') || 'none'}`);
  S.club = 0; S.height = 0;
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(ok|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
