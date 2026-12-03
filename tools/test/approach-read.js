// THE GREEN READ OUT THERE (user request, 2026-12-03): on an approach, marbles roll downhill on the green as they do in
// the chipping view, and Perception sets how far out you see them. On each hole of the first course: the marbles there
// are (over the whole green, each rolling downhill); then from 50 to 230 yds out, for Perception 1, 2, 5, 8 and 10: are
// they shown, how many, how bright. Never in the chip or putt views (they have their own). window.__SHOT = a yardage:
// stop there at Perception 8, in the scout view, for a screenshot.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/approach-read.js
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, out = [], YD = 0.9144;
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  try { g.closeHome(); } catch { /* */ }
  await sleep(300);
  // the marbles on every green: there, and each pointing downhill
  let built = true, downhill = true;
  for (let i = 0; i < 9; i++) {
    g.selectHole(i);
    if (!g.apBase.length) built = false;
    for (const b of g.apBase.slice(0, 40)) { const gr = g.hole.surface.grad(b.x, b.z); if (gr.x * b.dx + gr.z * b.dz > 0) downhill = false; }
    if (i < 3) out.push(`   hole ${i + 1}: ${g.apBase.length} marbles on the green`);
  }
  say(built, 'every green has its marbles');
  say(downhill, 'each rolls downhill');
  // from the fairway, at a range of distances and Perceptions
  g.selectHole(3); g.enterHole(); await sleep(400);
  const h = g.hole, gr = h.green;
  const placeAt = (yd) => {
    let best = h.cl[0];
    for (const p of h.cl) if (Math.abs(Math.hypot(p.x - h.pin.x, p.z - h.pin.z) - yd * YD) < Math.abs(Math.hypot(best.x - h.pin.x, best.z - h.pin.z) - yd * YD)) best = p;
    g.hp.ball = { x: best.x, z: best.z }; g.hp.onTee = false; g.setupNextShot();
  };
  if (window.__SHOT) {                                 // (window.__LOOK: holding Shift, looking at the green)
    g.state.perception = 8; placeAt(window.__SHOT); await sleep(1500);
    if (window.__LOOK) g.state.peekKey = true;
    await sleep(3000);
    return `shot from ${(Math.hypot(h.pin.x - g.hp.ball.x, h.pin.z - g.hp.ball.z) / YD).toFixed(0)} yds at Perception 8: marbles ${g.apBeads.visible} (${g.apBeads.geometry.drawRange.count}, ${g.apBeads.material.size} px)${window.__LOOK ? `, looking at the green (camera fov ${g.camera.fov.toFixed(0)}°, ${g.camera.position.y.toFixed(0)} m up)` : ''}`;
  }
  const PER = [1, 2, 5, 8, 10], YDS = [50, 80, 110, 140, 170, 200, 230];
  out.push('', `   yds out    ${PER.map((p) => `Per ${p}`.padEnd(14)).join('')}    (marbles shown · brightness)`);
  const seen = {};
  for (const yd of YDS) {
    placeAt(yd); await sleep(150);
    const cells = [];
    for (const p of PER) {
      g.state.perception = p; await sleep(80);
      const vis = g.apBeads.visible, n = vis ? g.apBeads.geometry.drawRange.count : 0;
      const col = g.apBeads.geometry.attributes.color.array; let mx = 0; for (let i = 0; i < n * 3; i++) mx = Math.max(mx, col[i]);
      seen[`${p}|${yd}`] = n; cells.push((vis ? `${n} · ${mx.toFixed(2)}` : '—').padEnd(14));
    }
    out.push(`   ${String(yd).padStart(5)}      ${cells.join('')}`);
  }
  out.push('');
  say(!seen['1|80'] && !seen['2|110'] && seen['8|140'] > 0 && seen['10|200'] > 0, 'Perception sets the reach: none at 80 yds for 1 or at 110 for 2; at 140 for 8 and at 200 for 10');
  say(seen['10|110'] > seen['2|50'], `more marbles for more Perception (Per 10 at 110 yds: ${seen['10|110']}, Per 2 at 50: ${seen['2|50']})`);
  // not in the chip or putt views
  g.state.perception = 10; placeAt(25); await sleep(300);
  say(!g.apBeads.visible, `in the chipping view, only its own marbles (${g.state.mode})`);
  return out.join('\n');
})()
