// The green seen on an approach (user report, 2026-12-01: "the green looks sunken into the ground"). Puts the ball on the
// centre line a set distance short of the pin, in the scout view, and saves a screenshot.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" appr-h3 @tools/test/green-approach.js "window.__hole=2;window.__yds=120" approach
// window.__tier picks a career course (2, 3 or 4; default the muni's holes), __hole the hole (0-8), __yds the distance short
// of the pin along the centre line (window.__behind = 1: the same distance BEYOND the pin, on the far side of the green; window.__view: a camera, e.g. 'overhead', and __zoom 'green' for its whole-green zoom). It prints what is near the green: its bunkers (greenside bowls) and where they sit.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, hi = window.__hole || 0, yds = window.__yds || 120;
  if (window.__tier && g.setCourse) g.setCourse(window.__tier);
  g.selectHole(hi); g.enterHole(); await sleep(800);
  const h = g.hole, pin = h.pin, cl = h.cl;
  // the centre-line point the right distance from the pin (walking back from the green)
  let best = cl[0];
  for (const p of cl) if (Math.abs(Math.hypot(p.x - pin.x, p.z - pin.z) - yds * YD) < Math.abs(Math.hypot(best.x - pin.x, best.z - pin.z) - yds * YD)) best = p;
  if (window.__behind) { const ux = (pin.x - best.x), uz = (pin.z - best.z), L = Math.hypot(ux, uz); best = { x: pin.x + ux / L * yds * YD, z: pin.z + uz / L * yds * YD }; }
  g.hp.ball = { x: best.x, z: best.z }; g.hp.onTee = false; g.setupNextShot(); g.state.view = window.__view || 'scout'; if (window.__zoom) g.state.puttZoom = window.__zoom; await sleep(2200);
  const near = (h.dips || []).filter((d) => Math.hypot(d.x - pin.x, d.z - pin.z) < 40).map((d) => {
    const dx = d.x - h.green.x, dz = d.z - h.green.z, toBall = Math.hypot(d.x - best.x, d.z - best.z) - Math.hypot(h.green.x - best.x, h.green.z - best.z);
    return `${toBall > 0 ? 'behind' : 'in front'} (${(toBall / YD).toFixed(0)} yd)`;
  });
  return `${g.HOLES[hi].name || 'hole ' + (hi + 1)} · ball ${(Math.hypot(best.x - pin.x, best.z - pin.z) / YD).toFixed(0)} yd from the pin · mode ${g.state.mode} · bunkers by the green: ${near.join(', ') || 'none'}`;
})()


