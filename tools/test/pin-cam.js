// THE PIN CAM (user request, 2026-12-06): a long putt or chip that will drop, or finish within a yard, is watched for its
// last couple of seconds from low behind the hole. On the practice green and the practice chipping green:
//   1. a 30 ft putt struck to finish about a foot past: the plan is made, the camera cuts behind the hole once the
//      ball is near, and the ball is in front of the camera, coming toward it;
//   2. the same putt holed: a plan too;
//   3. the same putt left 6 ft short: no plan (the usual camera);
//   4. a 12 ft putt struck to a foot: no plan (not a long one);
//   5. a 20-yard chip run up close: a plan, cut only after it has landed.
// window.__shot = 'putt' | 'chip' leaves that one on screen at the cut for a screenshot.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" pincam @tools/test/pin-cam.js "window.__shot='putt'" pincam
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, out = [], FT = 0.3048, YD = 0.9144;
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const camAt = () => { const c = g.camera.position, h = g.green.hole; return { back: Math.hypot(c.x - h.x, c.z - h.z), up: c.y - g.green.h(h.x, h.z) }; };
  // the ball's spot on screen, and whether it is in front of the camera
  const inView = () => { const p = g.green.hole; const v = new g.THREE.Vector3(p.x, g.green.h(p.x, p.z), p.z).project(g.camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; };
  // a putt on the practice green, flat and straight, struck to finish `past` metres past the hole (−: short; 'hole': holed)
  async function putt(ft, past, tilt = 0) {
    g.setMode('putt'); await sleep(200);
    Object.assign(g.state.greenCfg, { distFt: ft, angleDeg: 0, tiltPct: tilt, contours: 0, stimp: 11, seed: 7 }); g.applyGreen(); await sleep(300);
    const G = g.green, D = Math.hypot(G.hole.x, G.hole.z), skid = g.PUTT.skidPureFt;
    const fin = (v0) => { const q = g.createPutt(G, v0, 0, skid); for (let n = 0; q.phase === 'roll' && n < 20000; n++) g.stepPutt(q, 1 / 240); return q; };
    let lo = 0.2, hi = 6;
    if (past === 'hole') {                               // the slowest that drops, a touch firmer
      for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (fin(m).holed || -fin(m).p.z > D) hi = m; else lo = m; }
      hi *= 1.03;
    } else for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, q = fin(m); if (q.holed || -q.p.z > D + past) hi = m; else lo = m; }
    const v0 = past === 'hole' ? hi : lo, q = fin(v0);
    g.state.aim = 0; g.strikePutt({ v0, start: 0, skidFt: skid, flags: [] });
    return { pc: g.puttRun.pinCam, holed: q.holed, left: Math.hypot(q.p.x - G.hole.x, q.p.z - G.hole.z) / FT };
  }
  // 1. a 30-footer to a foot past
  let r = await putt(30, 1 * FT);
  say(r.pc && !r.holed && r.left < 3, `30 ft putt, ${r.left.toFixed(1)} ft past: pin cam planned (cut at ${r.pc && r.pc.at.toFixed(2)} s)`);
  if (r.pc) {
    const run = g.puttRun;
    for (let i = 0; i < 200 && run.sim.t < r.pc.at - 0.05; i++) await sleep(50);
    const before = camAt();
    await sleep(400);
    const after = camAt();
    say(before.back > 3 && Math.abs(after.back - g.PIN_CAM.back) < 0.25 && after.up < 0.7, `the camera cut behind the hole: ${before.back.toFixed(1)} m from the hole → ${after.back.toFixed(2)} m, ${after.up.toFixed(2)} m up`);
    const c = g.camera.position, b = run.sim.p, h = g.green.hole;
    const ahead = (h.x - c.x) * (b.x - h.x) + (h.z - c.z) * (b.z - h.z);      // the ball is on the far side of the hole from the camera
    say(ahead > 0 && inView(), `looking back down the line: the hole is in view and the ball is coming toward the camera (${Math.hypot(b.x - h.x, b.z - h.z).toFixed(2)} m out)`);
    if (window.__shot === 'putt') return out.concat('(left at the cut for the screenshot)').join('\n');
    for (let i = 0; i < 100 && !run.done; i++) await sleep(50);
  }
  // 2. holed
  r = await putt(30, 'hole');
  say(r.holed && r.pc && r.pc.holed, `30 ft putt that drops: pin cam planned (${r.pc ? 'holed' : 'none'})`);
  if (window.__shot === 'holed' && r.pc) { const run = g.puttRun; for (let i = 0; i < 200 && run.sim.t < r.pc.at + 1.2; i++) await sleep(50); return out.concat('(holed, at the cut)').join('\n'); }
  // 3. six feet short
  r = await putt(30, -6 * FT);
  say(!r.pc, `30 ft putt left ${r.left.toFixed(1)} ft short: no pin cam`);
  // 4. a short one
  r = await putt(12, 1 * FT);
  say(!r.pc && r.left < 3, `12 ft putt to ${r.left.toFixed(1)} ft: no pin cam (not a long one)`);
  // 5. a chip
  g.setMode('chip'); await sleep(300);
  g.state.chipCfg.pinYd = 20; if (g.applyChipGreen) g.applyChipGreen(); await sleep(400);
  const G = g.green, hd = Math.atan2(G.hole.x, -G.hole.z) * 180 / Math.PI;
  const L0 = (bs) => ({ ...g.chipLaunch(bs), dir: hd });
  const end = (bs) => g.runChip(G, L0(bs));
  let lo = 0.05, hi = 1.0;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, f = end(m); if (f.holed || -(f.p.z) > -G.hole.z + 0.3) hi = m; else lo = m; }
  const L = L0(lo), f = end(lo), left = Math.hypot(f.p.x - G.hole.x, f.p.z - G.hole.z);
  g.state.aim = hd; g.launchChip({ ballSpeed: L.ballSpeed, vla: L.vla, hla: 0, spin: L.spin, axis: 0, release: 0, flags: [] }, false);
  const sh = g.shot, pc = sh.pinCam;
  say(pc && left <= YD && pc.at > (f.land ? 0 : 99), `a ${(Math.hypot(G.hole.x, G.hole.z) / YD).toFixed(0)}-yard chip to ${(left / FT).toFixed(1)} ft: pin cam planned, cut at ${pc && pc.at.toFixed(2)} s`);
  if (pc) {
    for (let i = 0; i < 200 && sh.flight.t < pc.at + 0.4; i++) await sleep(50);
    const a = camAt();
    say(sh.flight.land && Math.abs(a.back - g.PIN_CAM.back) < 0.3, `after the landing (${sh.flight.land ? 'landed' : 'in the air'}) the camera is behind the hole: ${a.back.toFixed(2)} m, ${a.up.toFixed(2)} m up`);
    if (window.__shot === 'chip') return out.concat('(the chip, at the cut)').join('\n');
    for (let i = 0; i < 100 && !sh.done; i++) await sleep(50);
  }
  return out.join('\n');
})()
