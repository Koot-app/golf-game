// THE CHIPPING SWING'S OWN SCALE (user request, 2026-12-03: "if you're set up for chipping you shouldn't have the full
// yardage available to you for that club"). A chip's full backswing is CHIP.swing of the club's full swing; a flop's is
// all of it. 1. what a full chipping backswing is worth with each wedge against the club's full shot, and that it is the
// same shot as that share of the old scale; 2. the flop is untouched; 3. on a hole, from spots all round a green out to
// 45 yds: the club the game sets up reaches the pin (its read says so) from every lie, and how long a swing it asks for.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/chip-swing.js 0 chip-swing
// (window.__tier: a career course; window.__holes: [indices], default the first six)
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, st = g.state, C = g.CLUBS, T = g.CHIP_TYPES, K = g.CHIP.swing, out = [];
  const say = (ok, t) => out.push(`${ok ? 'ok  ' : 'FAIL'}  ${t}`);
  const PW = C.findIndex((c) => c.name === 'Pitching Wedge'), f1 = (v) => v.toFixed(1);
  const sw = (bs) => ({ bs, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 });
  const env = { lie: 'fairway', slope: 'flat', power: 5, dex: 5, composure: 5, badStreak: 0, teed: false, stock: true };
  const su = (k, c) => { const t = T[k]; return { face: t.face, ballPos: t.ballPos, stance: t.stance, traj: t.heightFor ? t.heightFor(C[c]) : t.height, spinCtl: 0, align: { face: t.face, stance: t.stance, ballPos: t.ballPos }, flop: !!t.flop }; };
  const fly = (r) => { const f = g.runChip(g.flatChipView(11.5, 'green'), { ballSpeed: r.ballSpeed, vla: r.vla, dir: 0, spin: r.spin, axis: 0, release: 0 }); return { carry: f.carry / YD, total: Math.hypot(f.p.x, f.p.z) / YD }; };
  const chip = (c, k, bs) => { const r = g.computeImpact(sw(bs), su(k, c), C[c], env, () => 0.5); return { r, ...fly(r) }; };

  // 1. the scale
  out.push(`1. A FULL CHIPPING BACKSWING (CHIP.swing ${K}) against the club's full shot, Power 5, a flat Stimp 11.5 green`);
  let same = true;
  for (let c = PW; c <= PW + 3; c++) {
    const full = g.computeImpact(sw(1), { face: 0, ballPos: 0, stance: 0, traj: 0, spinCtl: 0 }, C[c], env, () => 0.5), a = chip(c, 'stock', 1), b = chip(c, 'stock', 0.5);
    g.CHIP.swing = 1; const old = chip(c, 'stock', K), oldHalf = chip(c, 'stock', 0.5 * K); g.CHIP.swing = K;
    same = same && Math.abs(old.carry - a.carry) < 0.01 && Math.abs(old.total - a.total) < 0.01 && Math.abs(oldHalf.total - b.total) < 0.01 && Math.abs(old.r.spin - a.r.spin) < 1;
    out.push(`   ${C[c].name.padEnd(15)} full swing ${full.clubSpeed.toFixed(0)} mph club speed · chipping 100%: ${a.r.clubSpeed.toFixed(0)} mph, carry ${f1(a.carry)} + roll ${f1(a.total - a.carry)} yds · 50%: carry ${f1(b.carry)} + ${f1(b.total - b.carry)} · a 10 yd carry was a ${Math.round(tenAt(c, 1) * 100)}% swing, now ${Math.round(tenAt(c, K) * 100)}%`);
  }
  function tenAt(c, k) { g.CHIP.swing = k; let lo = 0.04, hi = 1.1; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (chip(c, 'stock', m).carry < 10) lo = m; else hi = m; } g.CHIP.swing = K; return (lo + hi) / 2; }
  say(same, `a chipping backswing of p% is the same shot (carry, roll, spin) as ${K} × p% was before`);
  say(K < 1, `the full yardage is not there: a chip's 100% is ${Math.round(K * 100)}% of the club's swing`);

  // 2. the flop is its own long swing
  { const a = chip(PW + 3, 'flop', 1); g.CHIP.swing = 1; const b = chip(PW + 3, 'flop', 1); g.CHIP.swing = K;
    say(Math.abs(a.carry - b.carry) < 0.01, `the flop is not scaled: a Lob Wedge flop's 100% carries ${f1(a.carry)} yds either way`); }

  // 4. THE SCALE FITS THE LANDING (user request, 2026-12-03: "make a scale appropriate for that distance ... a larger
  // landing indicator zone"): on the practice chipping green, the read for a landing at each distance: the scale picked,
  // where the band sits on the guide, how much wider it is than on the longest scale, and that it is the same shot
  out.push('4. THE SCALE FITS THE LANDING (practice green, Stimp 11.5, the read at Perception 5): scale = 100% as a share of the full swing');
  g.setMode('chip'); st.perception = 5; st.chipCfg.pinYd = 45; g.applyChipGreen(true); await sleep(200);
  let fits = true, sameShot = true;
  for (const [ci, type] of [[PW + 2, 'stock'], [PW, 'low'], [PW + 3, 'high'], [PW + 3, 'flop']]) {
    st.club = ci; g.applyChipType(type, true); st.club = ci;
    const max = type === 'flop' ? 1 : K, cells = [];
    for (const yd of [2, 4, 6, 8, 10, 13, 16, 20, 25, 30, 38]) {
      g.clampChipMarker(0, yd * YD); const cr = g.chipRead; if (!cr || !cr.reach) { cells.push(`${yd}: out of reach`); continue; }
      const sc = st.chipScale, a = g.computeImpact(sw(cr.bsTrue), g.setup(), C[ci], { ...g.env(), stock: true }, () => 0.5);
      const b = g.computeImpact(sw(cr.bsTrue * sc / max), { ...g.setup(), chipScale: max }, C[ci], { ...g.env(), stock: true }, () => 0.5);
      sameShot = sameShot && Math.abs(a.ballSpeed - b.ballSpeed) < 0.01 && Math.abs(a.spin - b.spin) < 1;
      if (cr.bsHi > g.CHIP.scaleFill + 0.005 && sc < max - 1e-9) fits = false;
      cells.push(`${yd}: ${sc.toFixed(2)} band ${Math.round(cr.bsLo * 100)}–${Math.round(cr.bsHi * 100)}% (×${(max / sc).toFixed(1)})`);
    }
    out.push(`   ${(C[ci].name + ' ' + type).padEnd(22)} ${cells.join(' · ')}`);
  }
  say(fits, `the band's far end never past ${Math.round(g.CHIP.scaleFill * 100)}% of the guide unless the scale is already its longest`);
  say(sameShot, 'the same landing spot is the same shot on every scale (ball speed and spin)');
  g.setMode('range');
  // 3. on a hole: every spot on rings round the green, the club and the swing the game sets up
  if (window.__tier) g.setCourse(window.__tier);
  const by = {}, far = [], over = [];
  let spots = 0, short = 0;
  for (const hi of window.__holes || [0, 1, 2, 3, 4, 5]) {
    g.selectHole(hi); g.enterHole(); await sleep(150);
    const pin = g.hole.pin;
    for (const rYd of [8, 14, 20, 26, 32, 38, 44]) for (let a = 0; a < 360; a += 15) {
      const p = { x: pin.x + Math.sin(a * Math.PI / 180) * rYd * YD, z: pin.z + Math.cos(a * Math.PI / 180) * rYd * YD };
      const surf = g.surfaceAt(p.x, p.z);
      if (surf === 'green' || surf === 'ob' || surf === 'water' || surf === 'tree') continue;
      g.hp.ball = { x: p.x, z: p.z }; g.hp.onTee = false; g.setupNextShot();
      if (st.mode !== 'chip') continue;
      const cr = g.chipRead; if (!cr) continue;
      // (reaches: the table has a swing whose carry + roll gets to the pin; cr.reach is only about the marker's carry)
      // (the longest scale the chip has: its own scale only fits the landing the game suggests)
      const rows = g.chipTable(st.chipType === 'flop' ? 1 : K), top = rows[rows.length - 1].total, need = g.green.distFt * 0.3048, gets = top >= need - 0.5;
      if (cr.bsTrue > 1 && over.length < 10) over.push(`H${hi + 1} ${st.lie} ${rYd} yds: ${C[st.club].name} landing ${f1(st.markDist / YD)} yds at ${Math.round(cr.bsTrue * 100)}%${cr.face ? `, face ${f1(cr.face.ft)} ft${cr.face.stays ? ' (stays in)' : ''}` : ''}`);
      spots++; if (!gets) { short++; if (far.length < 8) far.push(`H${hi + 1} ${st.lie} ${rYd} yds: ${C[st.club].name} tops out ${f1(top / YD)} yds`); }
      const k = st.lie; by[k] = by[k] || { n: 0, short: 0, bs: [], clubs: {}, sc: {} };
      by[k].n++; if (!gets) by[k].short++; by[k].bs.push(cr.bsTrue); by[k].sc[st.chipScale.toFixed(2)] = (by[k].sc[st.chipScale.toFixed(2)] || 0) + 1; by[k].clubs[C[st.club].name] = (by[k].clubs[C[st.club].name] || 0) + 1;
    }
  }
  out.push(`3. ON THE COURSE (${window.__tier || 'the default course'}): ${spots} spots within 45 yds of a pin, the club and landing the game sets up`);
  for (const [k, v] of Object.entries(by)) { v.bs.sort((a, b) => a - b); out.push(`   ${k.padEnd(8)} ${String(v.n).padStart(4)} spots · swing asked for: median ${Math.round(v.bs[v.bs.length >> 1] * 100)}%, longest ${Math.round(v.bs[v.bs.length - 1] * 100)}% · can't get to the pin: ${v.short} · scales ${Object.entries(v.sc).sort().map(([n, c]) => `${n} ×${c}`).join(' ')} · ${Object.entries(v.clubs).map(([n, c]) => `${n} ${c}`).join(', ')}`); }
  out.push(`   asked for more than a full chipping backswing: ${over.length ? over.join(' | ') : 'nowhere'}`);
  say(short === 0, `the suggested club can get the ball to the pin from every spot${short ? ` (not from ${short}: ${far.join(' | ')})` : ''}`);
  return out.join('\n');
})()
