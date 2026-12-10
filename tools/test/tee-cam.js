// TWO MORE CUTS (user request, 2026-12-09: "Add maybe a couple more camera cuts like that somewhere else. Maybe one
// for off the tee"), the approach cam's plan (APP_CAM, appCamPlan) with a kind:
//   1. 'tee': a drive on a par 4 or 5 that finishes on the fairway: the camera cuts, before the ball comes down, to a
//      spot beside the fairway past where it stops, looking back; the ball comes into the picture and stays; the real
//      drive finishes where the plan said; R cuts back to you;
//   2. a drive into the rough: no cut;
//   3. 'green': from 190+ yds, a shot that finishes on the green 25-40 ft from the pin: the camera by the green, off
//      to the side of the line in.
// No wind. window.__tier / __hole pick the course and the hole (a par 4 or 5); window.__shot = 'tee' | 'green' stops
// that one just after it lands, for a screenshot.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" teecam @tools/test/tee-cam.js "window.__shot='tee'" teecam<random>
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, st = g.state, out = [], FT = 0.3048, YD = 0.9144;
  let fails = 0;
  const say = (ok, t) => { if (!ok) fails++; out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`); };
  const done = (note) => out.concat(note ? [note] : [], `${fails} failed`).join('\n');
  if (window.__tier) { g.setCourse(window.__tier); await sleep(300); }
  const H = window.__hole ?? 3;
  g.selectHole(H); g.enterHole(); await sleep(500);
  const hole = g.hole, pin = hole.pin;
  const onScreen = (x, y, z) => { const v = new g.THREE.Vector3(x, y, z).project(g.camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; };
  // launch's flight, from the ball where it lies
  const mkFor = (v, vla, spin, dir) => {
    const hb = { ...g.hp.ball };
    return () => g.createFlight({ ballSpeed: v, vla, dir, spin, axis: 0, release: 0,
      ground: (x, z) => g.SURF[g.surfaceAt(hb.x + x, hb.z + z)], obstacle: (x, y, z) => g.treeAt(hb.x + x, y, hb.z + z),
      obstaclePart: (id, x, y, z) => g.treePart(g.holeTrees[id], hb.x + x, y, hb.z + z), green: g.fullShotGreen(hb) }, { x: 0, z: 0 }, g.rigY() + 0.04);
  };
  const planFor = (v, vla, spin) => { const hb = { ...g.hp.ball }; return g.appCamPlan(mkFor(v, vla, spin, st.aim), { x: pin.x - hb.x, z: pin.z - hb.z }, hb); };
  const strike = (v, vla, spin) => { g.launch({ ballSpeed: v, vla, hla: 0, spin, axis: 0, release: 0, flags: [] }, false); return g.shot; };
  // watch a shot with a plan to its end: the cut, the ball in the picture from when it first is, the finish
  async function watch(sh, stopAt) {
    const ac = sh.appCam, c0 = g.camera.position.clone();
    for (let i = 0; i < 800 && sh.flight.t < ac.at + 0.3; i++) await sleep(25);
    const c1 = g.camera.position, jumped = c1.distanceTo(c0), atCam = Math.hypot(c1.x - ac.x, c1.z - ac.z);
    let first = null, seen = 0, n = 0;
    for (let i = 0; i < 2400 && !sh.done; i++) {
      await sleep(25);
      const p = sh.flight.p, on = onScreen(p.x, p.y, p.z);
      if (first === null && on) first = sh.flight.t;
      if (first !== null) { n++; if (on) seen++; }
      if (stopAt && sh.flight.t >= ac.tLand + 0.5) return { stopped: true };
    }
    await sleep(600);
    const p = sh.flight.p;
    const px = pin.x - g.hp.ball.x, pz = pin.z - g.hp.ball.z;
    return { jumped, atCam, first, share: seen / Math.max(1, n), endOn: onScreen(p.x, p.y, p.z), pinOn: onScreen(px, g.groundH(pin.x, pin.z) + 1, pz) };
  }

  // 1. the drive to the fairway
  st.windMph = 0; st.aim = g.holeAim();
  say(g.hp.onTee && g.HOLE.par >= 4, `hole ${H + 1}, a par ${g.HOLE.par}, on the tee`);
  let pick = null;
  for (let v = 165; v >= 115 && !pick; v -= 2.5) { const pc = planFor(v, 12, 2700); if (pc && pc.kind === 'tee') pick = { v, pc }; }
  say(!!pick, `a drive that finishes on the fairway: ${pick ? `${pick.v} mph, cut at ${pick.pc.at.toFixed(2)} s, down at ${pick.pc.tLand.toFixed(2)} s, stops at ${pick.pc.T.toFixed(2)} s` : 'none found'}`);
  if (!pick) return done();
  let sh = strike(pick.v, 12, 2700), ac = sh.appCam;
  say(ac && ac.kind === 'tee', `the real drive has the plan (${ac && ac.kind})`);
  let w = await watch(sh, window.__shot === 'tee');
  if (w.stopped) return done('(just after it came down, for the screenshot)');
  const f = sh.flight, toCam = Math.hypot(ac.x - f.p.x, ac.z - f.p.z), along = ((ac.x - f.p.x) * f.p.x + (ac.z - f.p.z) * f.p.z) / Math.hypot(f.p.x, f.p.z);
  say(w.atCam < 0.5 && w.jumped > 100, `the camera cut down the fairway (${w.jumped.toFixed(0)} m), ${along.toFixed(0)} m past where the ball stops and ${toCam.toFixed(0)} m from it`);
  say(w.first !== null && w.first <= ac.tLand && w.share > 0.95 && w.endOn, `the ball came into the picture ${w.first === null ? '?' : (ac.tLand - w.first).toFixed(1)} s before it landed and stayed in it (${Math.round(w.share * 100)}%), and it is there at the finish`);
  say(g.surfaceAt(g.hp.ball.x + f.p.x, g.hp.ball.z + f.p.z) === 'fairway', `it finished on the fairway, ${(Math.hypot(f.p.x, f.p.z) / YD).toFixed(0)} yds out`);
  g.resetShot(); await sleep(300);
  say(Math.hypot(g.camera.position.x, g.camera.position.z) < 10, `R: back with you for the next one (${Math.hypot(g.camera.position.x, g.camera.position.z).toFixed(1)} m from the ball)`);

  // 2. into the rough off the tee: no cut
  g.selectHole(H); g.enterHole(); await sleep(400); st.windMph = 0; st.aim = g.holeAim() + 14;
  let rough = null;
  for (let v = 165; v >= 115 && !rough; v -= 2.5) {
    const hb = g.hp.ball, f2 = mkFor(v, 12, 2700, st.aim)(); for (let n = 0; f2.phase !== 'stopped' && n < 9000; n++) g.stepFlight(f2, 1 / 120);
    const k = g.surfaceAt(hb.x + f2.p.x, hb.z + f2.p.z); if (!f2.treeHits && (k === 'light' || k === 'heavy')) rough = { v, k };
  }
  if (rough) say(!planFor(rough.v, 12, 2700), `a drive into the ${rough.k} rough: no cut`);
  else out.push('      (no drive into the rough found on this hole: skipped)');

  // 3. a long one onto the green, not close
  const D = 195 * YD;
  let from = null;
  for (let s = hole.length; s > 0; s -= 1) { const p = g.pathPoint(s); if (Math.hypot(p.x - pin.x, p.z - pin.z) >= D) { from = p; break; } }
  g.hp.ball = { x: from.x, z: from.z }; g.hp.onTee = false; g.setupNextShot(); await sleep(300);
  st.windMph = 0; st.aim = g.holeAim(true) + 1.2;
  let gp = null;
  for (let v = 150; v >= 110 && !gp; v -= 0.5) { const pc = planFor(v, 16, 4500); if (pc && pc.kind === 'green' && pc.left > 20 * FT) gp = { v, pc }; }
  say(!!gp, `from ${(Math.hypot(pin.x - g.hp.ball.x, pin.z - g.hp.ball.z) / YD).toFixed(0)} yds, onto the green ${gp ? (gp.pc.left / FT).toFixed(0) : '?'} ft from the pin: the green cut`);
  if (!gp) return done();
  sh = strike(gp.v, 16, 4500); ac = sh.appCam;
  w = await watch(sh, window.__shot === 'green');
  if (w.stopped) return done('(just after it came down, for the screenshot)');
  const p3 = sh.flight.p, side = Math.abs(((ac.x - p3.x) * -p3.z + (ac.z - p3.z) * p3.x) / Math.hypot(p3.x, p3.z));
  say(ac.kind === 'green' && w.atCam < 0.5 && side > 5, `the camera by the green, ${side.toFixed(0)} m off the line in`);
  say(w.first !== null && w.share > 0.95 && w.endOn, `the ball in the picture from ${w.first === null ? '?' : (ac.tLand - w.first).toFixed(1)} s before it landed to the finish (${Math.round(w.share * 100)}%)`);
  say(w.pinOn, `and the pin is in the picture with it at the finish (lens ${g.camera.fov.toFixed(0)}°)`);
  return done();
})()
