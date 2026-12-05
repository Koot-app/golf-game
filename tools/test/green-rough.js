// ROUGH SHORT OF THE GREENS, Blackwater (user, 2026-12-05: "there appears to be rough in front of the greens, so we can
// add this in"). On the course's screenshots no fairway runs into its green; each stops in a rounded top, a band of
// rough between it and the green (tools/course/t4-trace.js: a gap from the fairway's end, the band as long as on the
// photo, measured to the game's collar).
//   - the par 4s and 5s that had fairway to the collar: along the centre line a band of light rough, of the length
//     traced, lies between the fairway's end and the collar, and the fairway's end is narrower than the fairway 15 yds
//     before it (a rounded top, not a square cut)
//   - the 6th: past its band an apron of fairway runs up to the green
//   - the 4th (par 3): no fairway between the creek and the collar
//   - the collar itself is still there on every green, and the other courses' fairways still run into theirs
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/green-rough.js "window.__x=1" grough
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const open = async (tier, i) => { g.setCourse(tier); g.selectHole(i); g.enterHole(); await sleep(300); return g.hole; };
  // the runs of surface along the centre line over the last `back` yards before the middle of the green: [surface, from, to] (m)
  const runs = (h, back = 110) => {
    const L = g.pathNear(h.green.x, h.green.z).s, R = []; let from = Math.max(0, L - back * YD), cur = null;
    for (let s = from; s <= L + 0.01; s += 0.25 * YD) { const p = g.pathPoint(s), k = g.surfaceAt(p.x, p.z); if (k !== cur) { if (cur) R.push([cur, from, s]); cur = k; from = s; } }
    R.push([cur, from, L]); return R;
  };
  const txt = (R) => R.map((r) => `${r[0]} ${((r[2] - r[1]) / YD).toFixed(1)}`).join(' | ');
  // how wide the fairway is across the line at s (yards)
  const across = (s) => { const p = g.pathPoint(s), q = g.pathPoint(s + 1), l = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / l, nz = (q.x - p.x) / l; let w = 0; for (const sd of [-1, 1]) { let d = 0; while (d < 60 * YD && g.surfaceAt(p.x + sd * nx * (d + 0.25 * YD), p.z + sd * nz * (d + 0.25 * YD)) === 'fairway') d += 0.5 * YD; w += d; } return w / YD; };
  // ---- Blackwater: [hole index, the band traced (yds)]
  for (const [i, want] of [[0, 12], [2, 8.5], [4, 19.5], [5, 18], [7, 10], [8, 14]]) {
    const h = await open(4, i), R = runs(h), gi = R.findIndex((r) => r[0] === 'green'), collar = R[gi - 1], band = R[gi - 2], fw = R[gi - 3];
    const len = band ? (band[2] - band[1]) / YD : 0, ok = gi >= 3 && collar[0] === 'fairway' && band[0] === 'light' && fw[0] === 'fairway' && Math.abs(len - want) <= 1.5;
    const tip = fw ? across(fw[2] - 1.5 * YD) : 0, body = fw ? across(fw[2] - 15 * YD) : 0;
    say(ok && tip < body * 0.75, `hole ${i + 1}: ${len.toFixed(1)} yds of light rough between the fairway's end and the collar (traced ${want}); the fairway is ${tip.toFixed(0)} yds across at its tip, ${body.toFixed(0)} 15 yds before · ${txt(R.slice(Math.max(0, gi - 3)))}`);
    if (i === 5) say((collar[2] - collar[1]) / YD > 15, `hole 6: past the band an apron of fairway runs ${((collar[2] - collar[1]) / YD).toFixed(0)} yds up to the green`);
  }
  {
    const h = await open(4, 3), R = runs(h), gi = R.findIndex((r) => r[0] === 'green'), wi = R.map((r) => r[0]).lastIndexOf('water'), between = R.slice(wi + 1, gi - 1);
    say(wi > 0 && gi > wi && between.length && between.every((r) => r[0] !== 'fairway') && R[gi - 1][0] === 'fairway', `hole 4: no fairway between the creek and the collar · ${txt(R)}`);
  }
  // ---- every Blackwater green still has its collar on the line, 3 yds deep or more
  const thin = [];
  for (let i = 0; i < 9; i++) { const h = await open(4, i), R = runs(h), gi = R.findIndex((r) => r[0] === 'green'), c = R[gi - 1]; if (!(c && c[0] === 'fairway' && (c[2] - c[1]) / YD >= 3)) thin.push(i + 1); }
  say(!thin.length, `every Blackwater green keeps its collar on the line${thin.length ? ` (not: ${thin.join(', ')})` : ''}`);
  // ---- the other courses, as they were: fairway into the collar (one hole of each)
  for (const [tier, i, name] of [[1, 3, 'Rolling Pines 4'], [2, 0, 'Cedar Hollow 1'], [3, 0, 'Hawthorne 1']]) {
    const h = await open(tier, i), R = runs(h, 60), gi = R.findIndex((r) => r[0] === 'green');
    say(gi === 1 && R[0][0] === 'fairway', `${name}: fairway all the way into the green · ${txt(R)}`);
  }
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.filter((x) => /^(ok|FAIL)/.test(x)).length}`);
  return out.join('\n');
})()
