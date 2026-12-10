// FLOP OUT OF A BUNKER (user report, 2026-12-01: Hawthorne's 8th, "even a flop couldn't get out"): every spot in one
// bunker, the flop the game sets up (Lob Wedge, its suggested marker, the read's backswing, a stock strike, at the pin),
// and for each spot that stays in the sand: how deep the ball is, how far from the face crest on the line, the face's
// height, the launch, where it first lands and where it ends up (back in this bunker, or in another one).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/bunker-flop.js "window.__tier=3;window.__hole=7;window.__dip=0" flop
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, FT = 0.3048, st = g.state, C = g.CLUBS, out = [];
  const LW = C.findIndex((c) => c.name === 'Lob Wedge'), step = window.__step || 0.8, f1 = (v) => v.toFixed(1);
  if (window.__tier) g.setCourse(window.__tier);
  g.selectHole(window.__hole || 0); g.enterHole(); await sleep(200);
  const h = g.hole, d = h.dips[window.__dip || 0], c = Math.cos(d.rot), s = Math.sin(d.rot);
  const whichDip = (x, z) => h.dips.findIndex((e) => { const dx = x - e.x, dz = z - e.z, cc = Math.cos(e.rot), ss = Math.sin(e.rot), u = dx * cc - dz * ss, v = dx * ss + dz * cc; return (u / e.rx) ** 2 + (v / e.rz) ** 2 <= 1; });
  let n = 0, fails = 0;
  for (let u = -d.rx; u <= d.rx; u += step) for (let v = -d.rz; v <= d.rz; v += step) {
    if ((u / d.rx) ** 2 + (v / d.rz) ** 2 > 0.9) continue;
    const p = { x: d.x + u * c - v * s, z: d.z - (u * s + v * c) };
    if (!/bunker/.test(g.surfaceAt(p.x, p.z))) continue;
    g.hp.ball = { x: p.x, z: p.z }; g.hp.onTee = false; g.setupNextShot();
    if (st.mode !== 'chip') continue;
    n++;
    st.club = LW; g.applyChipType('flop', true); g.resetChipMarker();
    const cr = g.chipRead;
    const r = g.computeImpact({ bs: cr.bsTrue, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, g.setup(), C[st.club], { ...g.env(), stock: true }, () => 0.5);
    // (dir: with the strike's own start, r.hla: off a side slope, as a bunker's bowl mostly is, the ball starts off the
    //  aim line, a flop most of all; it was flown dead straight, 2026-12-09. window.__straight: as it was)
    const f = g.runChip(g.green, { ballSpeed: r.ballSpeed, vla: r.vla, dir: st.aim + (window.__straight ? 0 : r.hla), spin: r.spin, axis: r.axis, release: r.release });
    const rest = g.green.surfAt(f.p.x, f.p.z);
    if (rest !== 'bunker') continue;
    fails++;
    // (chip-frame positions are relative to the ball: back to the hole's frame through the ball's spot)
    const pinYd = Math.hypot(h.pin.x - p.x, h.pin.z - p.z) / YD;
    // window.__sweep: the flop landing at each distance, a stock strike and one 3° lower at 92% speed (the suggestion's
    // safety margin): where it ends up
    if (window.__sweep) {
      const sw = [];
      for (let m = 2; m <= 24; m += 1.5) {
        st.markDist = m * YD; g.readChipMarker(true);
        const c2 = g.chipRead, r2 = g.computeImpact({ bs: c2.bsTrue, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, g.setup(), C[st.club], { ...g.env(), stock: true }, () => 0.5);
        const L = { ballSpeed: r2.ballSpeed, vla: r2.vla, dir: st.aim, spin: r2.spin, axis: 0, release: 0 };
        const a = g.runChip(g.green, L), b2 = g.runChip(g.green, { ...L, vla: L.vla - 3, ballSpeed: L.ballSpeed * 0.92 });
        const where = (q) => `${g.green.surfAt(q.p.x, q.p.z)}@${f1(Math.hypot(q.p.x, q.p.z) / YD)}`;
        sw.push(`${m}yd: ${where(a)} / weak ${where(b2)}`);
      }
      out.push('      sweep (land at → rests, yd from the ball): ' + sw.join(' · '));
    }
    out.push(`  ball (${f1(p.x / YD)}, ${f1(p.z / YD)}) yd, pin ${f1(pinYd)} yd · ${f1(g.bunkerH(p.x, p.z) / FT)} ft down · ${st.slope} lie · face ${cr.face ? f1(cr.face.ft) + ' ft, lip ' + f1((cr.face.lipM || 0) / YD) + ' yd' + (cr.face.stays ? ' (read: STAYS)' : ' (read: clears)') : '—'} · marker ${f1(st.markDist / YD)} yd (read ${f1(cr.lo / YD)}–${f1(cr.hi / YD)}, reach ${cr.reach}) · bs ${f1(cr.bsTrue * 100)}% · launch ${f1(r.vla)}°, ${f1(r.hla)}° off the line${st.slopeDeg ? ` (side slope ${f1(st.slopeDeg.side)}°)` : ''} · ${f1(r.ballSpeed)} mph · lands on ${f.landSurf} · rests in the sand ${f1(Math.hypot(f.p.x, f.p.z) / YD)} yd from where it was`);
  }
  out.unshift(`Hole ${(window.__hole || 0) + 1} bunker #${window.__dip || 0}: ${f1(d.D / FT)} ft deep, lip ${f1(d.L / FT)} ft · ${n} spots · the flop stays in from ${fails}`);
  return out.join('\n');
})()
