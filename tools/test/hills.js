// HILLS (user request 2026-12-03: "slopes first ... test this out on the first golf course"; live since, on every
// course: Rolling Pines, and Cedar Hollow, Hawthorne and Blackwater designed from the user's notes on the real holes). The
// holes as written (Rolling Pines) are built on rolling ground. For each of the nine holes: how long it takes to build,
// the ground's range, how steep the fairway gets (the steepest, and nine in ten points under), that the tee, the green
// and the bunkers are level (the putting surface and the bowls are as they were), and a drive down the middle: where it
// lands and stops, the ground there, and the lie it leaves. With ?flat nothing has terrain.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/hills.js
//   node tools/test/probe.js "http://127.0.0.1:8090/?flat&nohome" - @tools/test/hills.js      (off: no terrain anywhere)
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, out = [], YD = 0.9144;
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  try { g.closeHome(); } catch { /* */ }
  await sleep(300);
  if (!g.HILLS_ON) {
    let any = false;
    for (let i = 0; i < 9; i++) { g.selectHole(i); if (g.hole.terr) any = true; }
    say(!any, 'with ?flat no hole has terrain');
    return out.join('\n');
  }
  const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
  const slope = (x, z) => { const gr = g.hole.terrGrad(x, z); return Math.hypot(gr.x, gr.z); };
  let allLevel = true, steepest = 0, slow = 0;
  out.push('hole  build   ground m        green m   fairway slope: max / 90%   level: tee green bunkers (fairway bunkers tilt)   drive: lands → stops (ground), lie');
  for (let i = 0; i < 9; i++) {
    const t0 = performance.now(); g.selectHole(i); const ms = performance.now() - t0; slow = Math.max(slow, ms);
    const h = g.hole, T = h.terrT;
    let lo = Infinity, hi = -Infinity; for (const v of T.H) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    // the fairway: along the centre line, and out to its edges
    const fw = [];
    for (const p of h.cl) {
      if (p.s < h.from) continue;
      for (const k of [-0.8, -0.4, 0, 0.4, 0.8]) {
        const i2 = h.cl.indexOf(p), a = h.cl[Math.max(0, i2 - 1)], b = h.cl[Math.min(h.cl.length - 1, i2 + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const sg = k < 0 ? -1 : 1, hw = h.fw(p.s, sg) * Math.abs(k), x = p.x + sg * (-(b.z - a.z) / l) * hw, z = p.z + sg * ((b.x - a.x) / l) * hw;
        fw.push(slope(x, z));
      }
    }
    const fmax = Math.max(...fw), f90 = pct(fw, 0.9); steepest = Math.max(steepest, fmax);
    // level: the tee (5 m round it), the green (inside it), the bunkers (inside their sand)
    // (greenside bunkers stand on the green's level surround; a fairway bunker sits on the slope: its tilt is shown)
    let tee = 0, grn = 0, bnk = 0, fbk = 0;
    for (let a = 0; a < 6.28; a += 0.4) for (const r of [0, 2, 4]) tee = Math.max(tee, slope(Math.cos(a) * r, Math.sin(a) * r));
    for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 0.4, 0.8, 0.98]) {
      const e = h.green, u = Math.cos(a) * e.rx * r, v = Math.sin(a) * e.rz * r, c = Math.cos(e.rot), s = Math.sin(e.rot);
      grn = Math.max(grn, slope(e.x + u * c - v * s, e.z - (u * s + v * c)));
      for (const d of h.dips) {
        const u2 = Math.cos(a) * d.rx * r, v2 = Math.sin(a) * d.rz * r, c2 = Math.cos(d.rot), s2 = Math.sin(d.rot), sl = slope(d.x + u2 * c2 - v2 * s2, d.z - (u2 * s2 + v2 * c2));
        if (d.type === 'fbunker') fbk = Math.max(fbk, sl); else bnk = Math.max(bnk, sl);
      }
    }
    const level = tee < 0.01 && grn < 0.01 && bnk < 0.01; if (!level) allLevel = false;
    // a drive down the middle (aimed down the fairway)
    g.enterHole(); await sleep(200);
    g.launch({ ballSpeed: 150, vla: 12, hla: 0, spin: 2800, axis: 0, release: 0, flags: [], cx: {}, complexity: 0, asked: 0, dexRisk: 1 });
    const f = g.shot.flight;
    for (let k = 0; k < 20000 && f.phase !== 'stopped' && f.phase !== 'holed'; k++) g.stepFlight(f, 1 / 240);
    const hb = { ...g.hp.ball }, gl = f.land ? g.groundH(hb.x + f.land.x, hb.z + f.land.z) : NaN;
    g.advanceHole(); await sleep(300);
    const sd = g.state.slopeDeg, lie = `${g.state.lie}/${g.state.slope}${sd ? ` ${sd.up.toFixed(1)}° up, ${sd.side.toFixed(1)}° across` : ''}`;
    out.push(`${String(i + 1).padStart(3)}   ${ms.toFixed(0).padStart(4)} ms  ${lo.toFixed(1).padStart(5)}..${hi.toFixed(1).padEnd(5)}   ${T.green.toFixed(1).padStart(5)}     ${(fmax * 100).toFixed(1).padStart(5)}% / ${(f90 * 100).toFixed(1).padStart(4)}%              `
      + `${(tee * 100).toFixed(1)}% ${(grn * 100).toFixed(1)}% ${(bnk * 100).toFixed(1)}% (${(fbk * 100).toFixed(1)}%)              ${f.land ? (Math.hypot(f.land.x, f.land.z) / YD).toFixed(0) : '-'} → ${(Math.hypot(f.p.x, f.p.z) / YD).toFixed(0)} yds (${gl.toFixed(1)} → ${f.p.y.toFixed(1)} m), ${lie}`);
  }
  out.push('');
  say(allLevel, 'the tee, the greens and the greenside bunkers are level ground (under 1%)');
  // (17%, was 16%: Rolling Pines' fairways another 10% wider, 2026-12-06, took in a mound's flank on the 4th, 16.2%,
  //  that had been in the light rough; the ground itself is as it was)
  say(steepest < 0.17, `no fairway steeper than 17% (steepest ${(steepest * 100).toFixed(1)}%)`);
  say(slow < 800, `a hole builds in under 0.8 s (slowest ${slow.toFixed(0)} ms)`);
  // CEDAR HOLLOW, designed (user notes 2026-12-03, def.terrain): along each hole's centre line, the ground's height
  // (m, from the tee) at the landing area, 150 / 100 / 50 / 20 yds short of the green and at it; the steepest fairway
  // slope; and that what the notes say is there: elevated tees (2nd, 4th) fall away, the rises (1st, 2nd, 4th, 6th, 9th)
  // climb into the green, and the flat holes stay within a metre or so
  g.setCourse(2); await sleep(200);
  out.push('', 'Cedar Hollow   tee→100y   150y short  100y  50y  20y   green   fairway max   steepest at   ground');
  let cedarOk = true;
  const pt = (o, a, r) => { const u = Math.cos(a) * o.rx * r, v = Math.sin(a) * o.rz * r, c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0); return [o.x + u * c - v * s, o.z - (u * s + v * c)]; };
  const levels = (h) => { let grn = 0, pnd = 0; for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 0.4, 0.8, 0.98]) { grn = Math.max(grn, slope(...pt(h.green, a, r))); for (const w of h.water) pnd = Math.max(pnd, slope(...pt(w, a, r * 0.9))); } return [grn, pnd]; };
  const notes = [];
  for (let i = 0; i < 9; i++) {
    g.selectHole(i);
    const h = g.hole, T = h.terrT, D = g.HOLE.terrain, at = (s) => { const p = g.pathPoint(Math.max(0, s)); return h.terr(p.x, p.z); };
    const gS = h.length, gR = (h.green.rx + h.green.rz) / 2, front = gS - gR;
    let fmax = 0, fat = 0;
    for (let s = h.from; s < front; s += 3) { const p = g.pathPoint(s), gr = h.terrGrad(p.x, p.z), m = Math.hypot(gr.x, gr.z); if (m > fmax) { fmax = m; fat = s; } }
    let lo = Infinity, hi = -Infinity; for (let s = 0; s <= gS; s += 4) { lo = Math.min(lo, at(s)); hi = Math.max(hi, at(s)); }
    const sh = (y) => at(front - y * YD);
    out.push(`  ${i + 1}  ${(D.tee ? 'tee ' : '    ')}  ${at(100 * YD).toFixed(1).padStart(6)}    ${[150, 100, 50, 20].map((y) => (front - y * YD > 0 ? sh(y).toFixed(1) : '-').padStart(5)).join(' ')}   ${T.green.toFixed(1).padStart(5)}   ${(fmax * 100).toFixed(1).padStart(5)}%   ${((gS - fat) / YD).toFixed(0).padStart(4)} y out   ${lo.toFixed(1)}..${hi.toFixed(1)}`);
    if (D.tee && !(at(D.tee[1] * YD) < -0.8 * D.tee[0])) { cedarOk = false; notes.push(`${i + 1}: the tee isn't up`); }
    if (D.rise && !(T.green - sh(D.rise[0] + 5) > 0.8 * D.rise[1] - (D.roll || 0))) { cedarOk = false; notes.push(`${i + 1}: no rise to the green`); }
    if (!D.tee && !D.rise && hi - lo > 2 * (D.roll || 0) + 0.6) { cedarOk = false; notes.push(`${i + 1}: not flat (${(hi - lo).toFixed(1)} m)`); }
    if (fmax > 0.10) { cedarOk = false; notes.push(`${i + 1}: ${(fmax * 100).toFixed(0)}% on the fairway`); }
    const [cg, cp] = levels(h); if (cg > 0.01 || cp > 0.01) { cedarOk = false; notes.push(`${i + 1}: not level (green ${(cg * 100).toFixed(1)}%, ponds ${(cp * 100).toFixed(1)}%)`); }
  }
  say(cedarOk, `Cedar Hollow's ground is as the notes have it: tees up, rises into the greens, the rest flat or rolling, greens and ponds level, fairways under 10%${notes.length ? ` (${notes.join('; ')})` : ''}`);
  // HAWTHORNE, designed (user notes 2026-12-03: def.terrain's profile and table): the height along the line at each
  // profile point is what the notes give (within the roll), the climbs and falls are steady (no fairway over 8%), the
  // green, its greenside bunkers and its ponds are level, and a tabletop green stands up above the approach
  g.setCourse(3); await sleep(200);
  out.push('', 'Hawthorne  profile: want → got (m)                         green   fairway max   green / bunkers / ponds   table');
  let hawOk = true; const hnotes = [];
  for (let i = 0; i < 9; i++) {
    g.selectHole(i);
    const h = g.hole, T = h.terrT, D = g.HOLE.terrain, at = (s) => { const p = g.pathPoint(Math.max(0, s)); return h.terr(p.x, p.z); };
    // (the profile's points: as makeTerrain places them, f of the way to where the line comes into the green complex)
    const sF = h.cl.find((p) => Math.sqrt(g.inEllipse(h.green, p.x, p.z)) < (D.table ? 2.3 : 1.6)).s - 18;
    // (a raised tee, D.tee, the 4th since 2026-12-06: past its bank the ground is that much lower than the profile)
    const got = (D.profile || []).map(([f, m]) => [m - (D.tee && f * sF > D.tee[1] * YD ? D.tee[0] : 0), at(f * sF)]);
    if (D.tee && !(at(D.tee[1] * YD) < -0.8 * D.tee[0])) { hawOk = false; hnotes.push(`${i + 1}: the tee isn't up`); }
    let fmax = 0; for (let s = Math.max(h.from, D.tee ? D.tee[1] * YD : 0); s < sF; s += 3) { const p = g.pathPoint(s), gr = h.terrGrad(p.x, p.z); fmax = Math.max(fmax, Math.hypot(gr.x, gr.z)); }
    // (a skirt, the 6th since 2026-12-06: the ground round the green is its own, so a profile point inside its reach is
    //  read with the skirt's offset there added to what the notes want)
    if (D.skirt) got.forEach((p, k) => { const q = g.pathPoint(Math.max(0, D.profile[k][0] * sF)); p[0] = +(p[0] + T.skirt(q.x, q.z)).toFixed(1); });
    const [grn, pnd] = levels(h); let bnk = 0;
    // (a low greenside bunker sits down on the skirt's ground, at the foot of its bank, as a fairway bunker sits on its
    //  slope: its middle under 8%, and well below the green)
    for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 0.4, 0.8, 0.98]) for (const d of h.dips) if (d.type === 'bunker' && !d.low) bnk = Math.max(bnk, slope(...pt(d, a, r)));
    for (const d of h.dips) if (d.low) {
      let s = 0; for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 0.4]) s = Math.max(s, slope(...pt(d, a, r)));
      const below = T.green - h.terr(d.x, d.z);
      if (!(below > 2) || s > 0.08) { hawOk = false; hnotes.push(`${i + 1}: a low bunker ${below.toFixed(1)} m below the green, ${(s * 100).toFixed(0)}% across its middle`); }
    }
    const table = D.table ? T.green - at(sF - 10) : null;
    // (the skirt: at each of its bearings, a little past where its bank ends, the ground is about m from the green's level)
    const skirt = [];
    if (D.skirt) {
      const p0 = g.pathPoint(Math.max(0, h.length - 40)), ux = h.green.x - p0.x, uz = h.green.z - p0.z, ul = Math.hypot(ux, uz), D2R = Math.PI / 180;
      for (const [deg, m, yd] of D.skirt) {
        const b = deg * D2R, ox = (ux * Math.cos(b) - uz * Math.sin(b)) / ul, oz = (uz * Math.cos(b) + ux * Math.sin(b)) / ul;
        let r = 0; while (g.inEllipse(h.green, h.green.x + ox * r, h.green.z + oz * r) < 1) r += 0.1;
        // (past the bank's foot, and past the level pad round any greenside bunker on the way: HD.skirtPad)
        let out2 = 3 + yd * YD + 2;
        const inPad = (o) => h.dips.some((d) => d.type === 'bunker' && !d.low && Math.sqrt(g.inEllipse(d, h.green.x + ox * (r + o), h.green.z + oz * (r + o))) < d.qOut + 1.4);
        while (out2 < 30 && inPad(out2)) out2 += 1;
        const x = h.green.x + ox * (r + out2), z = h.green.z + oz * (r + out2), got2 = h.terr(x, z) - T.green;
        skirt.push(`${deg}° ${got2.toFixed(1)}`);
        // (the rough banks up to 1.5 m more at the sides and behind)
        if (got2 - m < -1 || got2 - m > 2) { hawOk = false; hnotes.push(`${i + 1}: ${got2.toFixed(1)} m at ${deg}° where the skirt wants ${m}`); }
      }
    }
    out.push(`  ${i + 1}  ${got.map(([w, v]) => `${w} → ${v.toFixed(1)}`).join(', ').padEnd(52)}  ${T.green.toFixed(1).padStart(5)}   ${(fmax * 100).toFixed(1).padStart(5)}%        ${(grn * 100).toFixed(1)}% / ${(bnk * 100).toFixed(1)}% / ${(pnd * 100).toFixed(1)}%        ${table === null ? '' : `up ${table.toFixed(1)} m`}${skirt.length ? `skirt ${skirt.join(', ')}` : ''}`);
    for (const [w, v] of got) if (Math.abs(v - w) > 0.5 + 2 * (D.roll || 0)) { hawOk = false; hnotes.push(`${i + 1}: ${v.toFixed(1)} m where the notes want ${w}`); }
    if (fmax > 0.08) { hawOk = false; hnotes.push(`${i + 1}: ${(fmax * 100).toFixed(0)}% on the fairway`); }
    if (grn > 0.01 || bnk > 0.01 || pnd > 0.01) { hawOk = false; hnotes.push(`${i + 1}: not level (green ${(grn * 100).toFixed(1)}%, bunkers ${(bnk * 100).toFixed(1)}%, ponds ${(pnd * 100).toFixed(1)}%)`); }
    if (D.table && !(table > 0.6 * D.table)) { hawOk = false; hnotes.push(`${i + 1}: the tabletop is only ${table.toFixed(1)} m up`); }
  }
  say(hawOk, `Hawthorne's ground is as the notes have it: the climbs and falls along each hole, steady, the greens, bunkers and ponds level, the 9th up on a tabletop, the ground round the 6th green as its skirt has it${hnotes.length ? ` (${hnotes.join('; ')})` : ''}`);
  // BLACKWATER NATIONAL, designed (user notes 2026-12-03 and the course's own hole guide): Hawthorne's checks (the
  // heights along the line, fairways under 8%, the greens, greenside bunkers and ponds level, the tabletops up), and:
  // a hole with no climb or fall stays flat, the 3rd's fairway tilts down to the left, and the 7th's green stands
  // above the pond beside it without being pulled down to it (the water is 2-8 yds from the green's sand there: the
  // bank between them is one grid cell, so the long bunker's water-side lip and the pond's edge tilt with it)
  g.setCourse(4); await sleep(200);
  out.push('', 'Blackwater  profile: want → got (m)                        green   fairway max   green / bunkers / ponds   table / tilt / pond');
  let bwOk = true; const bnotes = [];
  for (let i = 0; i < 9; i++) {
    g.selectHole(i);
    const h = g.hole, T = h.terrT, D = g.HOLE.terrain, at = (s) => { const p = g.pathPoint(Math.max(0, s)); return h.terr(p.x, p.z); };
    const sF = h.cl.find((p) => Math.sqrt(g.inEllipse(h.green, p.x, p.z)) < (D.table ? 2.3 : 1.6)).s - 18;
    const got = (D.profile || []).map(([f, m]) => [m, at(f * sF)]);
    let fmax = 0, lo = Infinity, hi = -Infinity;
    for (let s = h.from; s < sF; s += 3) { const p = g.pathPoint(s), gr = h.terrGrad(p.x, p.z); fmax = Math.max(fmax, Math.hypot(gr.x, gr.z)); }
    for (let s = 0; s <= sF; s += 4) { lo = Math.min(lo, at(s)); hi = Math.max(hi, at(s)); }
    const [grn, pnd] = levels(h); let bnk = 0;
    for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 0.4, 0.8, 0.98]) for (const d of h.dips) if (d.type === 'bunker') bnk = Math.max(bnk, slope(...pt(d, a, r)));
    const table = D.table ? T.green - at(sF - 10) : null, extra = [];
    if (table !== null) extra.push(`up ${table.toFixed(1)} m`);
    // (the cant: 20 m right of the line less 20 m left of it, halfway along the tilted part)
    let cant = null;
    if (D.cant) {
      const s = (D.cant[1] + D.cant[2]) / 2 * sF, p = g.pathPoint(s), q = g.pathPoint(s + 2), l = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / l, nz = (q.x - p.x) / l;
      cant = h.terr(p.x + nx * 20, p.z + nz * 20) - h.terr(p.x - nx * 20, p.z - nz * 20);
      extra.push(`right ${cant.toFixed(1)} m above left over 40 m`);
    }
    // (the big pond by a tabletop green: how far the green stands above it)
    const big = D.table && h.water.find((w) => Math.min(w.rx, w.rz) > 5), drop = big ? T.green - h.terr(big.x, big.z) : null;
    if (drop !== null) extra.push(`${drop.toFixed(1)} m above its pond`);
    out.push(`  ${i + 1}  ${(got.map(([w, v]) => `${w} → ${v.toFixed(1)}`).join(', ') || `flat: ${lo.toFixed(1)}..${hi.toFixed(1)}`).padEnd(52)}  ${T.green.toFixed(1).padStart(5)}   ${(fmax * 100).toFixed(1).padStart(5)}%        ${(grn * 100).toFixed(1)}% / ${(bnk * 100).toFixed(1)}% / ${(pnd * 100).toFixed(1)}%        ${extra.join(', ')}`);
    for (const [w, v] of got) if (Math.abs(v - w) > 0.5 + 2 * (D.roll || 0)) { bwOk = false; bnotes.push(`${i + 1}: ${v.toFixed(1)} m where the notes want ${w}`); }
    if (!D.profile && hi - lo > 2 * (D.roll || 0) + 0.6) { bwOk = false; bnotes.push(`${i + 1}: not flat (${(hi - lo).toFixed(1)} m)`); }
    if (fmax > 0.08) { bwOk = false; bnotes.push(`${i + 1}: ${(fmax * 100).toFixed(0)}% on the fairway`); }
    if (grn > 0.01 || bnk > (drop !== null ? 0.25 : 0.01) || pnd > (drop !== null ? 0.16 : 0.01)) { bwOk = false; bnotes.push(`${i + 1}: not level (green ${(grn * 100).toFixed(1)}%, bunkers ${(bnk * 100).toFixed(1)}%, ponds ${(pnd * 100).toFixed(1)}%)`); }
    if (D.table && !(table > 0.6 * D.table)) { bwOk = false; bnotes.push(`${i + 1}: the tabletop is only ${table.toFixed(1)} m up`); }
    if (D.cant && !(cant > 0.7 * D.cant[0] * 40 && cant < 1.3 * D.cant[0] * 40)) { bwOk = false; bnotes.push(`${i + 1}: the fairway's tilt is ${cant.toFixed(1)} m over 40 m, not ${(D.cant[0] * 40).toFixed(1)}`); }
    if (drop !== null && !(drop > 0.6 * D.table)) { bwOk = false; bnotes.push(`${i + 1}: the green is only ${drop.toFixed(1)} m above its pond`); }
  }
  say(bwOk, `Blackwater's ground is as the notes have it: the climbs and falls along each hole, the flat holes flat, the 3rd's fairway tilting left, the greens, bunkers and ponds level, the 1st and 7th greens raised${bnotes.length ? ` (${bnotes.join('; ')})` : ''}`);
  g.setCourse(null); await sleep(200);
  // a career round at the muni is on the hills too (user decision 2026-12-03: "on everywhere, career too")
  if (g.openMatchPicker) {
    const $ = (id) => document.getElementById(id);
    localStorage.clear(); window.confirm = () => true;
    g.openHome && g.openHome(); await sleep(200);
    $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
    document.querySelector('#siTabs [data-si=local]').click(); await sleep(100);
    $('chName').value = 'HILLS'; $('chCreate').click(); await sleep(500);
    g.career.cash = 1000; g.openMatchPicker(); await sleep(400); g.teeOffMatch(); await sleep(800); $('riStart').click(); await sleep(2500);
    say(!!g.round.match && !!g.hole.terr, `a career match at the muni is played on the hills (${g.round.match ? 'in a match' : 'no match'}, terrain ${!!g.hole.terr})`);
  }
  return out.join('\n');
})()
