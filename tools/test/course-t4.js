// COURSE 4 (COURSE4_PLAN.md, stage 2): can every hole on Blackwater National be played? With the arcade's bag and stats
// (all 8), still air, a stock swing each time: the tee shot's landing area has fairway, each par 4 can be reached in two
// and each par 5 in three, each par 3 with a club in the bag, and the water is where the trace put it. Prints the same
// for Hawthorne's longest holes to compare.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/course-t4.js "0" t4
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const stats = `${g.state.power}/${g.state.dex}/${g.state.composure}/${g.state.perception}`;
  // each club's stock total (carry and roll), from the fairway, no wind
  g.state.lie = 'fairway';
  const tot = g.CLUBS.map((c, i) => (c.name === 'Putter' ? 0 : g.stockFlightOf(i, g.setup()).f.p.z * -1 / YD));
  const drv = tot[0];                                          // (off the range the driver plays teed: isTeed)
  const fw = Math.max(...tot.slice(1, 4));                     // the longest club off the fairway
  out.push(`arcade stats ${stats} · driver off the tee ${drv.toFixed(0)} yds · longest from the fairway ${fw.toFixed(0)} · ${g.CLUBS.map((c, i) => `${c.name} ${tot[i].toFixed(0)}`).join(', ')}`);
  for (const T of [3, 4]) {
    g.setCourse(T);
    out.push(`-- ${g.TIERS[T].course}`);
    for (let i = 0; i < g.HOLES.length; i++) {
      g.selectHole(i); await sleep(10);
      const h = g.hole, def = g.HOLE, at = (yd) => { const s = yd * YD; return h.cl.reduce((b, p) => (Math.abs(p.s - s) < Math.abs(b.s - s) ? p : b), h.cl[0]); };
      const pin = Math.hypot(h.pin.x, h.pin.z) / YD, L = h.length / YD;
      let note = '';
      if (def.par === 3) {
        let club = -1; for (let c = 0; c <= 13; c++) if (tot[c] >= pin - 3) club = c;      // the shortest that gets there
        note = `${pin.toFixed(0)} yds to the pin: ${club >= 0 ? g.CLUBS[club].name : 'NOTHING REACHES'}`;
        if (T === 4) say(club >= 0, `hole ${i + 1} (par 3) ${note}`);
        continue;
      }
      // the tee shot: the driver's finish along the centre line, and what's there from 230 to 270 yds
      const land = [230, 240, 250, 260, 270].map((y) => g.surfaceAt(at(y).x, at(y).z));
      const fair = land.filter((k) => k === 'fairway').length, wet = land.filter((k) => k === 'water').length;
      const left = Math.max(0, L - Math.min(drv, L));          // along the line after a stock drive
      const needs = def.par === 4 ? left : Math.max(0, left - fw); // a par 5's third: after two long shots
      const ok = needs <= fw * 1.02;
      note = `${L.toFixed(0)} yds · drive ${Math.min(drv, L).toFixed(0)} leaves ${left.toFixed(0)}${def.par === 5 ? `, then ${needs.toFixed(0)} after a ${fw.toFixed(0)}` : ''} · landing 230-270: ${land.join('/')}`;
      if (T === 4) {
        say(ok, `hole ${i + 1} (par ${def.par}) reachable in ${def.par - 2}: ${note}`);
        // (water at the far end is the hole's design on the 2nd: the pond 270 yds out calls for a lay-up, checked below)
        say(fair >= 3, `hole ${i + 1} tee shot has fairway to land on (${fair} of 5 points${wet ? `, water at the far end: a lay-up hole` : ''})`);
      } else out.push(`      hole ${i + 1} (par ${def.par}) ${note}`);
    }
    // the water, where the trace put it: each pond's middle is water
    if (T === 4) for (let i = 0; i < g.HOLES.length; i++) {
      g.selectHole(i); await sleep(10);
      for (const w of g.hole.water) say(g.surfaceAt(w.x, w.z) === 'water', `hole ${i + 1}: water at ${(w.x / YD).toFixed(0)}, ${(w.z / YD).toFixed(0)} plays as water`);
    }
    // on the tee of each hole: the club the game suggests, and its stock shot down the aim line, finishes dry
    if (T === 4) {
      g.selectHole(0); g.enterHole(); await sleep(300);
      for (let i = 0; i < g.HOLES.length; i++) {
        g.selectHole(i); await sleep(250);
        const ci = g.state.club, f = g.stockFlightOf(ci, g.setup()).f, d = Math.hypot(f.p.x, f.p.z), a = g.state.aim * Math.PI / 180;
        // (the stock flight runs along -z from the origin, +x to the right; turn its finish onto the aim (a bearing in
        // degrees, bearingTo) from the tee)
        const fx = Math.sin(a) * -f.p.z + Math.cos(a) * f.p.x, fz = -Math.cos(a) * -f.p.z + Math.sin(a) * f.p.x, k = g.surfaceAt(fx, fz);
        say(k !== 'water', `hole ${i + 1} tee: suggests the ${g.CLUBS[ci].name} (${(d / YD).toFixed(0)} yds) · finishes on ${k}`);
      }
      // a ball in each pond or creek, hit from the tee (par 3) or from 150 yds out: every drop it's offered is dry
      for (let i = 0; i < g.HOLES.length; i++) {
        g.selectHole(i); await sleep(250);
        const h = g.hole;
        for (const w of h.water) {
          const s = Math.max(0, g.pathNear(h.pin.x, h.pin.z).s - 150 * YD), from = g.HOLE.par === 3 ? { x: 0, z: 0, tee: true } : { ...g.pathPoint(s) };
          if (g.surfaceAt(from.x, from.z) === 'water') continue;
          Object.assign(g.hp, { ball: { x: w.x, z: w.z }, lastFrom: from });
          const o = g.waterDropOptions(), bad = o.filter((x) => ['water', 'ob'].includes(g.surfaceAt(x.pos.x, x.pos.z)));
          say(!bad.length, `hole ${i + 1}: a ball in the water at ${(w.x / YD).toFixed(0)}, ${(w.z / YD).toFixed(0)} · drops: ${o.map((x) => `${x.name} ${x.lie} ${(x.toPin / YD).toFixed(0)} yds${x.off ? ' (none found)' : ''}`).join(' · ')}`);
        }
      }
      g.leaveHole(); await sleep(200);
    }
  }
  g.setCourse(null);
  return out.join('\n');
})()
