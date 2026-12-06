// T CLEARS THE TRACERS ON THE GREEN TOO (user report, 2026-12-06: after an approach onto the green, the pink tracer
// couldn't be removed with T while putting: the putting keys took T first and did nothing with it).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" tracer-clear @tools/test/tracer-clear.js
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, s = g.state, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const key = (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); };
  const hit = async () => {
    g.launch({ ballSpeed: 120, vla: 16, hla: 0, spin: 5000, axis: 0, release: 0, flags: [], cx: {}, complexity: 0, asked: 0, dexRisk: 1 });
    const f = g.shot.flight; for (let k = 0; k < 20000 && f.phase !== 'stopped' && f.phase !== 'holed'; k++) g.stepFlight(f, 1 / 240);
    await sleep(300);
  };
  try { g.closeHome(); } catch { /* */ }
  await sleep(300);
  const p3 = g.HOLES.findIndex((h) => h.par === 3);
  g.selectHole(p3); g.enterHole(); await sleep(400);
  g.setClub(g.CLUBS.findIndex((c) => /Pitching/.test(c.name)));
  await hit(); g.advanceHole(); await sleep(400);
  // the approach is on the green: the next shot is a putt, with the approach's tracer still up
  const pin = g.hole.pin; g.hp.ball = { x: pin.x + 4, z: pin.z + 3 }; g.hp.onTee = false; g.setupNextShot(); await sleep(500);
  say(g.isPutt ? g.isPutt() : s.mode === 'putt', `on the green: ${s.mode}, ${g.trailCount} tracer(s) up`);
  key('KeyT'); await sleep(100);
  say(g.trailCount === 0, `T while putting clears them: ${g.trailCount} left`);
  // and off the green it still works: a chip
  g.hp.ball = { x: g.hole.green.x + 22, z: g.hole.green.z + 12 }; g.setupNextShot(); await sleep(400);
  await hit(); g.hp.ball = { x: g.hole.green.x + 20, z: g.hole.green.z + 10 }; g.setupNextShot(); await sleep(400);
  const n = g.trailCount; key('KeyT'); await sleep(100);
  say(n >= 1 && g.trailCount === 0, `T on a ${s.mode} shot: ${n} → ${g.trailCount}`);
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.length}`);
  return out.join('\n');
})()
