// PREVIEW ARC (user request, 2026-12-09: "rework the trajectory line when aiming ... a tracer style ... a 3D look that
// shows you the trajectory that the ball would be on. And maybe we can show the landing area as well on the player
// screen, not just on the mini map ... the holding the right click button where you can kind of see downrange from a
// higher perspective. I want to have that in chipping as well").
//   - in the scout view: the arc (the stock flight up to where it lands, as the minimap's path) and the landing area
//     on the ground (the minimap's); a driver's goes up high and comes down at its carry, on the ground
//   - peeking down the line too; not at address, in flight, or with the hole done; on the range as well
//   - a curving shot's arc curves; a lie read inexactly is amber, an exact one cyan
//   - looking at the green from above (greenLook): only the way down, from the top
//   - the scout camera sits over the golfer's head, off the line, so the arc isn't seen edge-on
//   - chipping: holding the right button in the green read rises up above the ball (chipLook)
//   - a chip: its arc and landing area; the area replaces the marker's ring (also at address) and grows with a bad lie
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/preview-arc.js "window.__x=1" arc
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, A = g.ARC, st = g.state, YD = 0.9144, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const ci = (re) => g.CLUBS.findIndex((c) => re.test(c.name));
  const settle = async (ms = 400) => { A.at = -1e9; await sleep(ms); };
  const pts = () => { const P = A.tr.pts, o = []; for (let i = 0; i < A.tr.n; i++) o.push({ x: P[i * 3], y: P[i * 3 + 1], z: P[i * 3 + 2] }); return o; };
  const landC = () => { const p = A.land.children[0].geometry.attributes.position; if (!p) return null; let x = 0, z = 0; const n = 48; for (let i = 0; i < n; i++) { x += p.getX(i); z += p.getZ(i); } return { x: x / n, z: z / n, count: p.count }; };
  // ---- the 1st tee, scout view, driver
  g.setCourse(1); g.selectHole(0); g.enterHole(); await sleep(500);
  st.club = ci(/^Driver/); st.view = 'scout'; await settle(600);
  let P = pts(), top = Math.max(...P.map((p) => p.y)), e = P[P.length - 1], car = g.stockShot(st.club).carry, dist = Math.hypot(e.x, e.z) / YD;
  // (its end in the scene against the ground there: the hole is laid out round the ball, hills and all)
  const ew = g.tee.localToWorld(g.camera.position.clone().set(e.x, e.y, e.z)), gy = g.hole.terr ? g.hole.terr(ew.x + g.hp.ball.x, ew.z + g.hp.ball.z) : 0;
  say(A.shown && A.tr.group.visible && P.length > 30 && top > 20 && Math.abs(dist - car) < 3 && Math.abs(ew.y - gy) < 0.5, `the scout view: a driver's arc, ${P.length} points, up to ${top.toFixed(0)} m, down at ${dist.toFixed(0)} yds (carry ${car.toFixed(0)}), ${(ew.y - gy).toFixed(2)} m off the ground there (${gy.toFixed(1)} m)`);
  const lc = landC(), la = g.landArea();
  say(A.land.visible && lc && lc.count > 100 && Math.hypot(lc.x - (la.c.x - g.hp.ball.x), lc.z - (la.c.z - g.hp.ball.z)) < 1, `the landing area on the ground: the minimap's, ${lc ? lc.count : 0} points round (${(Math.hypot(la.c.x - g.hp.ball.x, la.c.z - g.hp.ball.z) / YD).toFixed(0)} yds out)`);
  say(A.tr.core.material.color.getHex() === A.exact, 'a clean lie, read exactly: cyan');
  // ---- address, peeking, in flight
  st.view = 'address'; await settle(200);
  const atAddr = A.shown;
  st.peekMouse = true; await settle(200);
  const peeking = A.shown; st.peekMouse = false;
  say(!atAddr && peeking, `at address: ${atAddr ? 'shown' : 'hidden'}; peeking down the line (right button): ${peeking ? 'shown' : 'hidden'}`);
  // ---- a draw curves left from the right; a fade the other way
  st.view = 'scout'; st.club = ci(/^5 Iron/);
  st.shotShape = 'draw'; g.applyShot(); await settle();
  const dP = pts(), dEnd = dP[dP.length - 1], dMax = Math.max(...dP.map((p) => p.x));
  st.shotShape = 'fade'; g.applyShot(); await settle();
  const fP = pts(), fEnd = fP[fP.length - 1], fMin = Math.min(...fP.map((p) => p.x));
  st.shotShape = 'straight'; g.applyShot(); await settle();
  say(dMax > dEnd.x + 1 && fMin < fEnd.x - 1, `a draw starts right and comes back (${dMax.toFixed(1)} m right at most, ends ${dEnd.x.toFixed(1)}); a fade the other way (${fMin.toFixed(1)}, ends ${fEnd.x.toFixed(1)})`);
  // ---- a rough lie: amber
  const lie0 = st.lie; st.lie = 'heavy'; await settle();
  const rough = A.tr.core.material.color.getHex(), roughRead = g.lieRead(st.club).exact;
  st.lie = lie0; await settle();
  say(roughRead ? rough === A.exact : rough === A.rough, `from the rough (read ${roughRead ? 'exactly' : 'roughly'}): ${rough === A.rough ? 'amber' : 'cyan'}`);
  // ---- looking at the green from up above: only the way down
  const h = g.hole, L = g.pathNear(h.green.x, h.green.z).s, cp = g.pathPoint(L - 150 * YD);
  g.hp.ball = { x: cp.x, z: cp.z }; g.hp.strokes = 1; g.hp.onTee = false; g.setupNextShot(); await sleep(300);
  st.view = 'scout'; st.aim = g.holeAim(); st.club = ci(/^Pitching/); await settle();
  const full = pts();
  st.peekKey = true; await settle();
  const look = g.greenLook(), down = pts(); st.peekKey = false;
  say(look && down.length < full.length && Math.abs(down[0].y - Math.max(...full.map((p) => p.y))) < 0.5, `looking at the green (Shift): ${look ? 'on' : 'off'}, the arc from its top (${down.length} of ${full.length} points, from ${down[0] ? down[0].y.toFixed(1) : '—'} m up)`);
  await settle();
  // ---- the scout camera: just over the golfer's head (user 2026-12-09), where the golfer stands for this club
  await sleep(1500);
  const cam = g.camera.position.clone(), local = cam.clone(); g.tee.worldToLocal(local);
  const stand = g.CLUBS[st.club].stand;
  say(Math.abs(local.x + stand) < 0.15 && local.y > 2.2 && local.z > 3, `the scout camera: over the golfer's head, ${(-local.x).toFixed(2)} m left of the line (the golfer stands ${stand.toFixed(2)} m from the ball), ${local.y.toFixed(1)} up, ${local.z.toFixed(1)} back`);
  // ---- done with the hole: none
  g.hp.done = true; await settle(200);
  const doneShown = A.shown; g.hp.done = false;
  say(!doneShown, 'the hole done: no arc');
  // ---- chipping: the higher look
  const cq = g.pathPoint(L - 18 * YD);
  g.hp.ball = { x: cq.x, z: cq.z }; g.setupNextShot(); await sleep(400);
  st.view = 'scout'; await sleep(1800);
  const lowY = g.camera.position.y;
  const lowSize = g.beads.material.size;
  st.peekMouse = true; await sleep(2200);
  const highY = g.camera.position.y, cl = g.chipLook(), hiSize = g.beads.material.size, bVis = g.beads.visible, bN = g.beads.geometry.drawRange.count; st.peekMouse = false;
  say(g.isChip() && cl && highY > lowY + 3 && !A.shown, `chipping's green read (${g.isChip() ? 'a chip' : 'not a chip'}): holding the right button rises from ${lowY.toFixed(1)} m to ${highY.toFixed(1)} m; no full-shot arc`);
  // (user report 2026-12-09: up there the marbles were lost, at Perception 13)
  const ratio = hiSize / lowSize, hRatio = g.chipLookH() / 3;
  say(bVis && bN > 0 && Math.abs(ratio - hRatio) < 0.01 && ratio > 1.9, `and the marbles stay in view up there: ${bN} of them, drawn ${ratio.toFixed(1)}× as big (${(hiSize * 100).toFixed(0)} cm), as much as the camera is higher`);
  // ---- THE CHIP'S ARC (user request 2026-12-09: "the same design for chipping")
  st.view = 'scout'; await sleep(1500);
  const C = g.CHIP_ARC, CT = C.tr;
  const onMarker = () => { const a = st.aim * Math.PI / 180, P = CT.pts, j = P.length - 3; return Math.hypot(P[j] - Math.sin(a) * st.markDist, P[j + 2] + Math.cos(a) * st.markDist); };
  const apexOf = () => { let m = 0; for (let i = 1; i < CT.pts.length; i += 3) m = Math.max(m, CT.pts[i]); return m; };
  const exactNow = () => { const cr = g.chipRead; return g.fmtYd(cr.lo) === g.fmtYd(cr.hi); };
  const colNow = () => CT.core.material.color.getHex();
  say(C.shown && CT.n > 10 && onMarker() < 0.05 && apexOf() > 0.8 && colNow() === (exactNow() ? g.ARC.exact : g.ARC.rough), `a chip shows its arc: ${CT.n} points, up to ${apexOf().toFixed(1)} m, coming down ${onMarker().toFixed(3)} m from the landing marker, ${exactNow() ? 'cyan (an exact read)' : 'amber (a band)'}`);
  const fp = C.land.children[0].geometry.attributes.position.array;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < fp.length; i += 3) { x0 = Math.min(x0, fp[i]); x1 = Math.max(x1, fp[i]); z0 = Math.min(z0, fp[i + 2]); z1 = Math.max(z1, fp[i + 2]); }
  const ma = st.aim * Math.PI / 180, mkx = Math.sin(ma) * st.markDist, mkz = -Math.cos(ma) * st.markDist;
  say(C.land.visible && mkx > x0 && mkx < x1 && mkz > z0 && mkz < z1, `and its landing area round the marker: ${(x1 - x0).toFixed(2)} × ${(z1 - z0).toFixed(2)} m`);
  const d0 = st.markDist; g.clampChipMarker(st.aim, d0 + 3); await sleep(500);
  say(onMarker() < 0.05 && CT.n > 10, `the marker moved 3 m on: the arc follows it (${onMarker().toFixed(3)} m off)`);
  g.clampChipMarker(st.aim, d0); await sleep(300);
  // (user report 2026-12-09, "slow and clunky ... like a hardware constraint": the arc and area were redrawn 8 times a
  //  second, trailing the marker in steps. Moved a little each frame, as a held key moves it, they follow every frame)
  {
    let frames = 0, followed = 0, k = 0;
    await new Promise((done) => { const f = () => { if (k > 0) { frames++; if (onMarker() < 0.02) followed++; } if (k++ >= 40) return done(); g.clampChipMarker(st.aim, d0 + k * 0.05); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    g.clampChipMarker(st.aim, d0); await sleep(300);
    say(followed >= frames - 1, `moved a little every frame, the arc is on the marker in ${followed} of ${frames} frames`);
  }
  const per0 = st.perception; st.perception = 13; await sleep(500);
  const hiCol = colNow(), hiExact = exactNow(); st.perception = 1; await sleep(500);
  const loCol = colNow(), loExact = exactNow(); st.perception = per0; await sleep(300);
  say(hiExact && hiCol === g.ARC.exact && !loExact && loCol === g.ARC.rough, 'Perception 13: an exact read, cyan; Perception 1: a band, amber');
  const ccam = g.camera.position.clone(); g.tee.worldToLocal(ccam);
  const cst = g.CLUBS[st.club].stand;
  say(Math.abs(ccam.x + cst) < 0.2 && ccam.y > 2.5, `the chip's green read: the camera over the golfer's head (${(-ccam.x).toFixed(2)} m left, the golfer at ${cst.toFixed(2)}), ${ccam.y.toFixed(1)} m up`);
  st.view = 'address'; await sleep(400);
  const chipAddr = C.shown, landAddr = C.land.visible, ringOf = (n) => g.scene.getObjectByName(n).visible;
  const ringAddr = ringOf('cRing') || ringOf('cHalo'); st.view = 'scout'; await sleep(300);
  say(!chipAddr && landAddr && !ringAddr, `at address: no chip arc, the landing area shows${ringAddr ? ', BUT the old ring too' : ''}`);
  // (user request 2026-12-09: "Let's just use the new elliptical landing zone ... if you're in the sand, it should widen,
  //  or in the rough. And we can get rid of the circle")
  say(!ringOf('cRing') && !ringOf('cHalo'), 'the green read: no landing ring, only the area');
  const chipLie0 = st.lie, size = {};
  for (const lie of ['fairway', 'heavy', 'bunker']) {
    st.lie = lie; await sleep(600);
    const cr = g.chipRead, [a, b] = g.chipLandSpread(cr.bsTrue, cr.hi - cr.lo).ax;
    size[lie] = [Math.hypot(a.x, a.z), Math.hypot(b.x, b.z)];
  }
  st.lie = chipLie0; await sleep(300);
  st.view = 'overhead'; await sleep(500);
  const ovLand = C.land.visible && !!C.ell; st.view = 'scout'; await sleep(300);
  say(ovLand, 'the overhead (V): the landing area there too (its map draws it in place of the ring)');
  const fmt = (s) => `${(2 * s[0]).toFixed(1)} × ${(2 * s[1]).toFixed(1)} m`;
  say(size.bunker[0] > size.fairway[0] * 1.15 && size.heavy[0] > size.fairway[0] * 1.15 && size.heavy[1] > size.fairway[1] * 1.3,
    `a bad lie widens it: fairway ${fmt(size.fairway)}, heavy rough ${fmt(size.heavy)}, bunker ${fmt(size.bunker)}`);
  // (user report 2026-12-09, a bunker chip off a side slope: "What's that blue ellipses to the right of my ball trajectory
  //  and landing area?" It was the area, where the chips really land: across a slope the face turns and the ball starts
  //  off the aim line. The arc was flown dead straight, so it came down on the aim line beside the area.)
  {
    const slope0 = st.slope, deg0 = st.slopeDeg;
    st.lie = 'bunker'; st.slope = 'below'; st.slopeDeg = { up: 0, side: -8 }; await sleep(700);
    const cr = g.chipRead, P = CT.pts, j = P.length - 3, ex = P[j], ez = P[j + 2], E = C.ell;
    const dx = ex - E.cx, dz = ez - E.cz, det = E.U.x * E.V.z - E.U.z * E.V.x, u = (dx * E.V.z - dz * E.V.x) / det, v = (E.U.x * dz - E.U.z * dx) / det;     // (in the area's own axes)
    // the real stock chip from here, through the real green
    const r = g.computeImpact({ bs: cr.bsTrue, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, { ...g.setup(), chipScale: st.chipScale }, g.CLUBS[st.club],
      { lie: st.lie, slope: st.slope, slopeDeg: st.slopeDeg, power: st.power, dex: st.dex, composure: st.composure, perception: st.perception, badStreak: 0, teed: false, stock: true }, () => 0.5);
    const f = g.runChip(g.green, { ballSpeed: r.ballSpeed, vla: r.vla, dir: st.aim + r.hla, spin: r.spin, axis: r.axis, release: r.release });
    const a = st.aim * Math.PI / 180, right = (x, z) => x * Math.cos(a) + z * Math.sin(a), ar = right(ex, ez), fr = right(f.land.x, f.land.z);
    say(Math.hypot(u, v) < 1 && ar > 0.5 && Math.abs(ar - fr) < 0.25 && cr.push > 2,
      `ball 8° below the feet in sand: the arc comes down ${ar.toFixed(2)} m right of the aim line, inside the landing area, where the stock chip really lands (${fr.toFixed(2)} m right)`);
    st.lie = chipLie0; st.slope = slope0; st.slopeDeg = deg0; await sleep(500);
    say(Math.abs(g.chipRead.push) < 0.01 ? onMarker() < 0.05 : true, `back on its own lie: the arc ${onMarker().toFixed(3)} m from the marker (the lie's push ${g.chipRead.push.toFixed(2)}°)`);
  }
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.filter((x) => /^(ok|FAIL)/.test(x)).length}`);
  return out.join('\n');
})();
