// HAWTHORNE'S 1ST: ONE BUNKER WRAPPED ROUND THE GREEN (user request 2026-12-06: "one big bunker that wraps around the
// green, pretty much 180 degrees around the green. Right now it's ... basically two separate bunkers. And I want the
// backside of the green to slope steeply into that large bunker"). An arc bunker (bunker.arc, arcLocal): one band of
// sand from back left round to the right front, and no lip on its green side: the collar falls away into it.
//   - the sand: one unbroken band round the back half; none in front of the green
//   - the ground from the green's edge out across it only falls (no lip) until the floor, and steeply
//   - a chip run off the back of the green ends in the sand, not on the collar
//   - the flop gets out from every spot in it (the user's rule: a flop always gets out of a deep bunker)
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/wrap-bunker.js 0 wrap-bunker
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, FT = 0.3048, st = g.state, C = g.CLUBS, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  g.setCourse(3); g.selectHole(0); g.enterHole(); await sleep(300);
  const h = g.hole, gr = h.green, d = h.dips.find((x) => x.arc), D2R = Math.PI / 180;
  ok(!!d && h.dips.filter((x) => x.type === 'bunker').length === 2, `one arc bunker round the green (and the little one behind it): ${h.dips.length} bunkers`);
  out.push(`  ${d.arc.a0}° to ${d.arc.a1}°, its middle ${(d.arc.r / YD).toFixed(1)} yds out from the green's edge, ${(2 * d.rx / YD).toFixed(0)} yds across, ${(d.D / FT).toFixed(1)} ft deep, the collar falls ${(-d.L / FT).toFixed(1)} ft into it`);
  const at = (b, r) => ({ x: gr.x + Math.sin(b * D2R) * r, z: gr.z - Math.cos(b * D2R) * r });
  const edge = (b) => { const p = at(b, 10); return 10 / Math.sqrt(g.inEllipse(gr, p.x, p.z)); }, mid = (b) => edge(b) + d.arc.r;     // (the band follows the green's outline)
  const firstSand = (b) => { for (let r = 5; r < 40; r += 0.25) { const p = at(b, r); if (/bunker/.test(g.surfaceAt(p.x, p.z))) return r; } return null; };
  const span = []; for (let b = -180; b < 180; b += 5) if (firstSand(b) !== null) span.push(b);
  const runs = span.filter((b, i) => i === 0 || span[i - 1] !== b - 5).length;
  ok(runs === 1 && span[span.length - 1] - span[0] >= 170, `the sand: one unbroken band from ${span[0]}° to ${span[span.length - 1]}° (${span[span.length - 1] - span[0] + 5}° round)`);
  ok(firstSand(180) === null && firstSand(160) === null, 'none in front of the green');
  // the fall: along each bearing in the band, from the green's edge to the floor, the ground only goes down
  let worst = 0, fall = Infinity; const falls = [];
  for (let b = d.arc.a0 + 10; b <= d.arc.a1 - 10; b += 15) {
    const prof = [];
    for (let r = 8; r < mid(b) + d.rx; r += 0.1) { const p = at(b, r), s = g.surfaceAt(p.x, p.z); if (s !== 'green') prof.push({ r, y: g.groundH(p.x, p.z), s }); }
    const lo = prof.reduce((k, p, i) => (p.y < prof[k].y ? i : k), 0);          // (the floor's lowest: past it, the bowl's back)
    for (let i = 1; i <= lo; i++) worst = Math.max(worst, prof[i].y - prof[i - 1].y);
    const se = prof.find((p) => /bunker/.test(p.s));
    const deg = Math.atan((prof[0].y - se.y) / (se.r - prof[0].r)) / D2R;     // (the collar: green edge to sand edge)
    fall = Math.min(fall, deg); falls.push(`${b}°: ${((se.r - prof[0].r) / YD).toFixed(1)} yd, ${((prof[0].y - se.y) / FT).toFixed(1)} ft, ${deg.toFixed(0)}°`);
  }
  out.push('  the collar by bearing (wide, drop, slope): ' + falls.join(' · '));
  ok(worst < 0.005, `no lip on the green side: from the green's edge down to the floor it only falls (largest rise ${(worst / FT * 12).toFixed(2)} in)`);
  ok(fall > 15, `the collar falls steeply into it: at least ${fall.toFixed(0)}° on average from the green's edge to the sand`);
  // a chip from in front run long, off the back: where it stops
  const front = at(180, gr.rz + 4);
  g.hp.ball = { ...front }; g.hp.onTee = false; g.setupNextShot();
  // (a low runner with an 8 iron, the game's own launch, every backswing: the long ones run off the back)
  st.club = C.findIndex((c) => c.name === '8 Iron'); g.applyChipType('low', true);
  const ends = {}, pin = g.green.fromSurface(h.pin.x, h.pin.z);           // (the chip's frame: from the ball)
  for (let bs = 0.2; bs <= 1.001; bs += 0.02) {
    const r = g.computeImpact({ bs, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, g.setup(), C[st.club], { ...g.env(), stock: true }, () => 0.5);
    const f = g.runChip(g.green, { ballSpeed: r.ballSpeed, vla: r.vla, dir: st.aim + 6, spin: r.spin, axis: r.axis, release: r.release });     // (wide of the flagstick)
    const s = g.green.surfAt(f.p.x, f.p.z), past = Math.hypot(f.p.x, f.p.z) > Math.hypot(pin.x, pin.z) + 4;
    if (past && s !== 'green') ends[s] = (ends[s] || 0) + 1;
  }
  out.push('  run off the back, where it stops: ' + JSON.stringify(ends));
  ok((ends.bunker || 0) > 0 && !(ends.fairway || ends.fringe), 'a ball run off the back of the green trickles into the sand (none stops on the collar)');
  // the flop from every spot in the band
  const LW = C.findIndex((c) => c.name === 'Lob Wedge');
  let n = 0, stays = 0; const bad = [];
  for (let b = d.arc.a0; b <= d.arc.a1; b += 10) for (const t of [-0.75, -0.4, 0, 0.4, 0.75]) {
    const p = at(b, mid(b) + t * d.rx);
    if (!/bunker/.test(g.surfaceAt(p.x, p.z))) continue;
    g.hp.ball = { ...p }; g.hp.onTee = false; g.setupNextShot();
    if (st.mode !== 'chip') continue;
    n++; st.club = LW; g.applyChipType('flop', true); g.resetChipMarker();
    const cr = g.chipRead;
    const r = g.computeImpact({ bs: cr.bsTrue, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, g.setup(), C[st.club], { ...g.env(), stock: true }, () => 0.5);
    const f = g.runChip(g.green, { ballSpeed: r.ballSpeed, vla: r.vla, dir: st.aim + r.hla, spin: r.spin, axis: r.axis, release: r.release });     // (the strike's own start: off a side slope it's off the aim line)
    if (g.green.surfAt(f.p.x, f.p.z) === 'bunker') { stays++; bad.push(`${b}°/${t}`); }
  }
  ok(n > 50 && stays === 0, `the flop gets out from every spot (${n} spots${stays ? `; stays in from ${bad.join(', ')}` : ''})`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
