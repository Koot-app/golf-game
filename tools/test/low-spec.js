// LOW SPEC (user request 2026-12-08: "this game needs to run on minimal hardware ... ideally on any PC, in the web").
// Checks the cheaper drawing of the course:
//  - each hole's surface map (TURF: two small images the shader colours the ground from) says what the game plays
//    (surfaceAt) at random points over the hole, read the way the shader reads it; this is what goes wrong first if
//    the map is drawn shifted, flipped or turned (it was, once, read in world space while the world turns round the ball)
//  - the map is small: at most TURF.maxPx across, two of them, and nothing else as big uploaded for the ground
//  - the bunkers' bowls are low-poly: at most 36 (an arc bunker 96) round by 17 rings, two triangles a cell
//  - the 3D view is drawn at most QUALITY.cap pixels per screen pixel, and slow frames step it down (qualityTick),
//    one step at a time, to the floor and no further; a steady 30 frames a second never below the screen's own (1)
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/low-spec.js "''" lowspec
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 60 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, out = [];
  let failed = 0, total = 0;
  const check = (ok, what) => { total++; if (!ok) failed++; out.push(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [tier, hi] of [[0, 0], [0, 2], [1, 4], [2, 0], [3, 6], [3, 3]]) {
    if (g.setCourse) g.setCourse(tier);
    g.selectHole(hi); g.enterHole(); await sleep(400);
    let tm = null; g.scene.traverse((o) => { if (o.userData && o.userData.textures) tm = o; });
    const name = `course ${tier} hole ${hi + 1}`;
    if (!tm) { check(false, `${name}: no surface-mapped ground`); continue; }
    const [A, B] = tm.userData.textures, w = A.image.width, h = A.image.height, T = g.hole.terrT;
    const W = (T.nx - 1) * T.cell, D = (T.nz - 1) * T.cell, k = Math.min(g.TURF.pxPerM, g.TURF.maxPx / Math.max(W, D));
    check(w <= g.TURF.maxPx && h <= g.TURF.maxPx, `${name}: map ${w} x ${h} (at most ${g.TURF.maxPx})`);
    // read a channel as the card does: bilinear between pixel centres
    const read = (img, c, x, z) => {
      const fx = clamp((x - T.x0) * k - 0.5, 0, w - 1.001), fz = clamp((z - T.z0) * k - 0.5, 0, h - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
      const p = (ii, jj) => img.image.data[(jj * w + ii) * 4 + c] / 255;
      return (p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - v) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * v;
    };
    function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
    // the shader's layers, last one standing: what it draws at (x, z)
    const drawn = (x, z) => {
      let s = 'rough';
      if (read(A, 0, x, z) >= 0.2) s = 'light';
      if (read(B, 0, x, z) >= 0.5) s = 'hardpan';
      if (read(B, 1, x, z) >= 0.5) s = 'fescue';
      if (read(A, 0, x, z) >= 0.7) s = 'fairway';
      if (read(A, 2, x, z) >= 0.5) s = 'water';
      if (read(A, 1, x, z) >= 0.2) s = 'fairway';          // (the collar and the green: the game plays the collar as fairway)
      return s;
    };
    const want = { water: 'water', fairway: 'fairway', light: 'light', heavy: 'rough', ob: 'rough', hardpan: 'hardpan', fescue: 'fescue' };
    // random points over the hole's own ground (the centre line's reach, 60 m either side), edges excepted: a point
    // whose surface changes within 1.2 m either way isn't counted (the map is a metre to the pixel)
    let n = 0, agree = 0; const miss = {};
    const cl = g.hole.cl;
    for (let t = 0; t < 4000 && n < 1500; t++) {
      const p = cl[Math.floor(rnd() * cl.length)], x = p.x + (rnd() - 0.5) * 120, z = p.z + (rnd() - 0.5) * 120;
      const s = g.surfaceAt(x, z), e = want[s];
      if (!e) continue;                                      // (sand, the green, the tee: drawn by their own meshes or square)
      const near = [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([dx, dz]) => g.surfaceAt(x + dx, z + dz) !== s);
      if (near) continue;
      if (read(B, 3, x, z) >= 0.5 && read(A, 2, x, z) < 0.5) continue;      // (a pond's bank: drawn, not played)
      n++;
      const d = drawn(x, z);
      if (d === e) agree++; else miss[`${s}->${d}`] = (miss[`${s}->${d}`] || 0) + 1;
    }
    // (98-99.5% when written: the rest is first cut the game counts in a half-circle behind the tee and the green, past
    //  the ends of the centre line, which the map's bands (as the painted ground's before it) don't reach; and hardpan
    //  past the stakes, drawn as it is, played as out of bounds)
    check(n > 500 && agree / n >= 0.97, `${name}: the map draws what the game plays at ${agree} of ${n} points (${(100 * agree / Math.max(1, n)).toFixed(1)}%)${Object.keys(miss).length ? '; off: ' + Object.entries(miss).map(([a, b]) => `${a} ${b}`).join(', ') : ''}`);
    // the bowls: the bunker meshes drawn with vertex colours, front side (the sand)
    const bowls = [];
    tm.parent.traverse((o) => { if (o.isMesh && o.renderOrder === 8 && o.material.side === g.THREE.FrontSide) bowls.push(o.geometry.index.count / 3); });
    check(bowls.length === g.hole.dips.length && bowls.every((t) => t <= 96 * 17 * 2), `${name}: ${bowls.length} bunker bowls, ${bowls.join(' / ')} triangles each (at most ${96 * 17 * 2})`);
  }
  // QUALITY: the cap, and the steps down from slow frames (fed in by hand; the tests' own browser never steps itself)
  const q = g.quality, Q = g.QUALITY, r0 = q.ratio;
  check(g.renderer.getPixelRatio() <= Q.cap + 1e-6, `pixel ratio ${g.renderer.getPixelRatio()} (cap ${Q.cap}; this screen ${window.devicePixelRatio})`);
  check(q.fixed === true, 'the headless browser keeps its quality (it would step down for the software renderer\'s pace)');
  // (fed synchronously, a whole window at a time, so the page's own frames don't mix in)
  q.fixed = false; q.from = 0; q.dts.length = 0;
  for (let i = 0; i < Q.window; i++) g.qualityTick(12);
  check(q.ratio === r0, `fast frames (12 ms) leave it at ${q.ratio}`);
  // a steady 30 a second (a laptop on battery): down to the screen's own resolution at most, never below it
  for (let step = 0; step < 6; step++) { q.from = 0; q.dts.length = 0; for (let i = 0; i < Q.window; i++) g.qualityTick(33.3); }
  check(q.ratio === Math.min(r0, 1) && !q.fixed, `a steady 30 frames a second (33 ms) takes it to ${q.ratio}, no lower than the screen's own (1)`);
  const seen = [];
  for (let step = 0; step < 8 && !q.fixed; step++) { q.from = 0; q.dts.length = 0; for (let i = 0; i < Q.window; i++) g.qualityTick(40); seen.push(q.ratio); }
  const steps = [...new Set(seen)];
  check(steps.every((v, i) => i === 0 ? v < r0 : v < steps[i - 1]) && steps[steps.length - 1] === Q.steps[Q.steps.length - 1] && q.fixed,
    `slow frames (40 ms) step it down: ${r0} -> ${steps.join(' -> ')}, then it stays (fixed: ${q.fixed})`);
  check(Math.abs(g.renderer.getPixelRatio() - q.ratio) < 1e-6, `the renderer draws at ${g.renderer.getPixelRatio()}`);
  return `${out.join('\n')}\n${failed} failed of ${total}`;
})()
