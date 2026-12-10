// THE APPROACH CAM (user request, 2026-12-09: the pin cam's idea for approach shots: "If it's going to be very close to
// the pin, you could change camera angles"). On a hole, from `__yd` yards out (default 140) on the centre line, with
// no wind, a full shot is struck three times:
//   1. to finish about a yard from the pin: a plan is made, its finish is the real one's, the camera cuts to the far
//      side of the pin before the ball comes down, the ball stays in the picture to the end, and the pin is in it at
//      the finish; then R cuts back to you;
//   2. to finish 9 yards long: no plan (the usual flight camera);
//   3. from 60 yards to a yard: a plan too (a short pitch).
// window.__tier / __hole pick the course and hole; window.__shot = 'sky' | 'land' | 'end' stops there for a screenshot.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" appcam @tools/test/approach-cam.js "window.__shot='land'" appcam<random>
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, st = g.state, out = [], FT = 0.3048, YD = 0.9144;
  let fails = 0;
  const say = (ok, t) => { if (!ok) fails++; out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`); };
  const done = (note) => out.concat(note ? [note] : [], `${fails} failed`).join('\n');
  if (window.__tier) { g.setCourse(window.__tier); await sleep(300); }
  g.selectHole(window.__hole ?? 3); g.enterHole(); await sleep(500);
  const h = g.hole, pin = h.pin;
  // the centre line's point `yd` yards from the pin
  const spot = (yd) => { for (let s = h.length; s > 0; s -= 0.5) { const p = g.pathPoint(s); if (Math.hypot(p.x - pin.x, p.z - pin.z) >= yd * YD) return p; } return g.pathPoint(0); };
  const VLA = 27, SPIN = 7600;
  // put the ball there and find the ball speed that finishes `past` metres past the pin (on the line to it)
  async function setUp(yd, past) {
    const p = spot(yd); g.hp.ball = { x: p.x, z: p.z }; g.hp.onTee = false; g.setupNextShot(); await sleep(300);
    st.windMph = 0; st.aim = g.holeAim(true);
    const hb = { ...g.hp.ball }, rel = { x: pin.x - hb.x, z: pin.z - hb.z }, D = Math.hypot(rel.x, rel.z);
    const fly = (v) => {
      const f = g.createFlight({ ballSpeed: v, vla: VLA, dir: st.aim, spin: SPIN, axis: 0, release: 0,
        ground: (x, z) => g.SURF[g.surfaceAt(hb.x + x, hb.z + z)], green: g.fullShotGreen(hb) }, { x: 0, z: 0 }, g.rigY());
      for (let n = 0; f.phase !== 'stopped' && n < 120 * 70; n++) g.stepFlight(f, 1 / 120);
      return f;
    };
    let lo = 30, hi = 170;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, f = fly(m); if ((f.p.x * rel.x + f.p.z * rel.z) / D > D + past) hi = m; else lo = m; }
    return { v: lo, rel, D, hb, mode: st.mode };
  }
  const strike = (v) => { g.launch({ ballSpeed: v, vla: VLA, hla: 0, spin: SPIN, axis: 0, release: 0, flags: [] }, false); return g.shot; };
  const onScreen = (x, y, z) => { const v = new g.THREE.Vector3(x, y, z).project(g.camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; };
  const ballOn = (sh) => onScreen(sh.flight.p.x, sh.flight.p.y, sh.flight.p.z);

  // 1. to about a yard
  const yd = window.__yd || 140;
  let s = await setUp(yd, -0.9);
  say(s.mode === 'range', `from ${(s.D / YD).toFixed(0)} yds on hole ${(window.__hole ?? 3) + 1}: a full shot (${s.mode}), ${s.v.toFixed(1)} mph`);
  let sh = strike(s.v), ac = sh.appCam;
  say(!!ac && ac.left <= ac.near, `a plan: it will finish ${ac ? (ac.left / FT).toFixed(1) : '?'} ft from the pin (close is ${ac ? (ac.near / FT).toFixed(0) : '?'} ft from here); cut at ${ac ? ac.at.toFixed(2) : '?'} s, it comes down at ${ac ? ac.tLand.toFixed(2) : '?'} s, stops at ${ac ? ac.T.toFixed(2) : '?'} s`);
  if (!ac) return done();
  const u = { x: s.rel.x / s.D, z: s.rel.z / s.D }, camBack = () => (g.camera.position.x - s.rel.x) * u.x + (g.camera.position.z - s.rel.z) * u.z;
  for (let i = 0; i < 400 && sh.flight.t < ac.at - 0.12; i++) await sleep(25);
  const before = camBack();
  for (let i = 0; i < 100 && sh.flight.t < ac.at + 0.25; i++) await sleep(25);
  const c = g.camera.position, away = Math.hypot(c.x - s.rel.x, c.z - s.rel.z), up = c.y - g.groundH(s.hb.x + s.rel.x, s.hb.z + s.rel.z);
  say(before < 0 && camBack() > 2 && away <= 9.6 && up > 1 && up < 5, `the camera cut to the far side of the pin: ${(-before).toFixed(0)} m short of it → ${camBack().toFixed(1)} m past it (${away.toFixed(1)} m away, ${up.toFixed(1)} m up), before the ball is down (${sh.flight.land || sh.flight.g ? 'down' : 'in the air'}, ${sh.flight.p.y.toFixed(0)} m up)`);
  const pinOn = () => onScreen(s.rel.x, g.groundH(s.hb.x + s.rel.x, s.hb.z + s.rel.z) + 0.3, s.rel.z);
  say(!(sh.flight.land || sh.flight.g) && pinOn(), `the green and the pin are in the picture from the cut (lens ${g.camera.fov.toFixed(0)}°; the ball ${ballOn(sh) ? 'too' : 'still above it'})`);
  if (window.__shot === 'sky') return done('(just after the cut, for the screenshot)');
  let seen = 0, n = 0, first = null, pinSeen = 0, all = 0, fovSky = g.camera.fov, shotAt = window.__shot === 'land' ? ac.tLand + 0.35 : window.__shot === 'drop' ? ac.tLand - 0.45 : 1e9;
  for (let i = 0; i < 2400 && !sh.done; i++) {
    await sleep(25); all++; if (pinOn()) pinSeen++;
    if (first === null && ballOn(sh)) first = sh.flight.t;
    if (first !== null) { n++; if (ballOn(sh)) seen++; }
    if (sh.flight.t >= shotAt) return done('(stopped there for the screenshot)');
  }
  await sleep(900);
  const f = sh.flight, left = Math.hypot(f.p.x - s.rel.x, f.p.z - s.rel.z);
  say(sh.done && Math.abs(left - ac.left) < 0.02 && !!sh.holed === ac.holed, `the real shot finished where the plan said: ${(left / FT).toFixed(2)} ft (plan ${(ac.left / FT).toFixed(2)} ft)`);
  say(first !== null && first < ac.tLand - 0.5 && seen / n > 0.95, `the ball dropped into the picture ${first === null ? '?' : (ac.tLand - first).toFixed(2)} s before it came down and stayed in it (${Math.round(100 * seen / Math.max(1, n))}%)`);
  say(pinSeen / all > 0.97, `the pin was in the picture all the way (${Math.round(100 * pinSeen / all)}%)`);
  say(ballOn(sh) && pinOn() && g.camera.fov < fovSky - 3, `at the finish the ball and the pin are both in it, closer up (lens ${fovSky.toFixed(0)}° → ${g.camera.fov.toFixed(0)}°)`);
  if (window.__shot === 'end') return done('(at the finish, for the screenshot)');
  g.resetShot(); await sleep(250);
  const c2 = g.camera.position;
  say(st.mode !== 'range' && Math.hypot(c2.x, c2.z) < 8, `R: the next stroke (${st.mode}), the camera back with you at once (${Math.hypot(c2.x, c2.z).toFixed(1)} m from the ball)`);

  // 2. nine yards long: the usual camera
  s = await setUp(yd, 9 * YD);
  sh = strike(s.v);
  say(!sh.appCam, `one that finishes 9 yds long: no plan`);
  for (let i = 0; i < 1200 && !sh.done; i++) await sleep(50);
  const u2 = { x: s.rel.x / s.D, z: s.rel.z / s.D }, c3 = g.camera.position;
  say((c3.x - sh.flight.p.x) * u2.x + (c3.z - sh.flight.p.z) * u2.z < 0, `and the camera stayed behind the ball (${(Math.hypot(sh.flight.p.x - s.rel.x, sh.flight.p.z - s.rel.z) / YD).toFixed(1)} yds from the pin)`);
  g.resetShot(); await sleep(250);

  // 3. a 60-yard pitch to a yard
  s = await setUp(60, -0.9);
  sh = strike(s.v); ac = sh.appCam;
  say(!!ac && ac.near <= 2 * YD + 1e-6, `a ${(s.D / YD).toFixed(0)}-yd pitch to ${ac ? (ac.left / FT).toFixed(1) : '?'} ft: a plan (close is ${ac ? (ac.near / FT).toFixed(0) : '?'} ft from here), cut at ${ac ? ac.at.toFixed(2) : '?'} s of ${ac ? ac.T.toFixed(2) : '?'}`);
  for (let i = 0; i < 1200 && !sh.done; i++) await sleep(50);
  return done();
})()
