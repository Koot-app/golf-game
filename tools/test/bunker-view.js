// How a bunker LOOKS (user report, 2026-12-01: bunkers look sunken, like the greens did). Puts the ball in a bunker, or a
// set distance short of one, and saves a screenshot.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" bv-1 @tools/test/bunker-view.js "window.__hole=7;window.__dip=0;window.__at='in'" bview
// __tier a career course (2-4), __hole 0-8, __dip which bunker (hole.dips index), __at 'in' (the middle of its sand) or a
// distance in yards short of it along the line from the green (so the bunker sits between the ball and the green),
// __view a camera ('scout', 'address', 'overhead').
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, hi = window.__hole || 0;
  if (window.__tier && g.setCourse) g.setCourse(window.__tier);
  g.selectHole(hi); g.enterHole(); await sleep(800);
  const h = g.hole, d = h.dips[window.__dip || 0], at = window.__at === undefined ? 'in' : window.__at;
  let ball;
  if (at === 'in') ball = { x: d.x, z: d.z };
  else { const ux = d.x - h.green.x, uz = d.z - h.green.z, L = Math.hypot(ux, uz) || 1; ball = { x: d.x + ux / L * at * YD, z: d.z + uz / L * at * YD }; }
  g.hp.ball = ball; g.hp.onTee = false; g.setupNextShot(); g.state.view = window.__view || 'scout'; await sleep(2400);
  const list = h.dips.map((x, i) => `#${i} ${x.fairway ? 'fairway' : 'greenside'} ${(Math.hypot(x.x - h.pin.x, x.z - h.pin.z) / YD).toFixed(0)} yd from the pin`).join(' · ');
  return `hole ${hi + 1} · bunker #${window.__dip || 0} · ball ${at === 'in' ? 'in it' : at + ' yd short of it'} · lie ${g.state.lie} · mode ${g.state.mode} · surface here ${g.surfaceAt(ball.x, ball.z)} · bunkers: ${list}`;
})()
