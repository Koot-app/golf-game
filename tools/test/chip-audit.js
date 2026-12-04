// CHIPPING AUDIT (user request, 2026-12-03: "the flop shot carries too much distance ... should just be very open club
// face, high trajectory, and pretty much stop or roll backwards when it lands"). Every chip type with the wedges, a
// stock strike on flat ground to a flat Stimp 11.5 green, no wind: what leaves the club (ball speed, launch, backspin),
// the flight (apex, how steeply it comes down, how fast it lands), and what the green does with it (carry, roll, total).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/chip-audit.js 0 chip-audit
// Sections: A. by backswing (how far each type CAN go); B. by carry (the same landing spot played each way: which
// type flies highest, lands softest and stops soonest); C. out of sand; D. the flop off every lie; E. other clubs;
// F. does more backswing always finish further (a 1% sweep); G. a 10 mph wind on a 15 yd carry; H. More / Less spin.
// window.__short = 1: section A only. window.__power = n: the Power stat (default 5; the arcade bag plays at 8).
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, YD = 0.9144, FT = 0.3048, MPH = 0.44704, C = g.CLUBS, T = g.CHIP_TYPES, out = [];
  // (the bag's wedges by loft: a club model can rename them, the arcade's gap wedge is an "Approach Wedge")
  const PW = C.findIndex((c) => c.name === 'Pitching Wedge'), NAMES = { 'Pitching Wedge': PW, 'Gap Wedge': PW + 1, 'Sand Wedge': PW + 2, 'Lob Wedge': PW + 3 };
  const ci = (n) => (n in NAMES ? NAMES[n] : C.findIndex((c) => c.name === n));
  const su = (k, c) => { const t = T[k]; return { face: t.face, ballPos: t.ballPos, stance: t.stance, traj: t.heightFor ? t.heightFor(C[c]) : t.height, spinCtl: 0, align: { face: t.face, stance: t.stance, ballPos: t.ballPos }, flop: !!t.flop }; };
  const POWER = window.__power || 5;           // (the Power stat: 5 is a mid career, the arcade bag plays at 8)
  const view = (surf = 'green') => g.flatChipView(11.5, surf);
  // one chip: the launch, then stepped by hand so the last moment in the air can be read
  const chip = (c, type, bs, lie = 'fairway', surf = 'green', wind = { x: 0, z: 0 }, spinCtl = 0) => {
    const r = g.computeImpact({ bs, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, { ...su(type, c), spinCtl }, C[c], { lie, slope: 'flat', power: POWER, dex: 5, composure: 5, badStreak: 0, teed: false, stock: true }, () => 0.5);
    const f = g.createChip(view(surf), { ballSpeed: r.ballSpeed, vla: r.vla, dir: 0, spin: r.spin, axis: 0, release: 0 }, wind);
    let desc = 0, landV = 0, landRpm = 0, hang = 0;
    while (f.phase !== 'stopped' && f.phase !== 'holed') {
      if (f.carry === null) { desc = Math.atan2(-f.v.y, Math.hypot(f.v.x, f.v.z)) * 180 / Math.PI; landV = Math.hypot(f.v.x, f.v.y, f.v.z); landRpm = f.rpm; hang = f.t; }
      g.stepChip(f, 1 / 240);
    }
    const total = -f.p.z / YD, carry = (f.carry || 0) / YD;
    return { r, carry, total, side: f.p.x / YD, roll: total - carry, apex: f.apex / FT, desc, landV: landV / MPH, landRpm, hang, cx: r.complexity };
  };
  // the backswing that carries `yd` (bisection on the carry, which rises with the backswing)
  const bsFor = (c, type, yd, lie, surf) => {
    if (chip(c, type, 1.1, lie, surf).carry < yd) return null;
    let lo = 0.04, hi = 1.1;
    for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (chip(c, type, m, lie, surf).carry < yd) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };
  const n = (v, d = 0, w = 5) => v.toFixed(d).padStart(w);
  const row = (x) => `${n(x.r.ballSpeed, 0, 4)} mph ${n(x.r.vla, 0, 3)}° ${n(x.r.spin, 0, 6)} rpm · apex ${n(x.apex, 0, 3)} ft · down ${n(x.desc, 0, 3)}° at ${n(x.landV, 0, 3)} mph · carry ${n(x.carry, 1)} + roll ${n(x.roll, 1)} = ${n(x.total, 1)} yds (1 : ${(x.roll / Math.max(0.01, x.carry)).toFixed(2)})`;
  const WEDGES = ['Pitching Wedge', 'Gap Wedge', 'Sand Wedge', 'Lob Wedge'].map(ci), TYPES = ['low', 'stock', 'high', 'flop'];
  const P = g.CHIP;
  out.push(`CHIPPING AUDIT · flat ground to a flat Stimp 11.5 green, stock strike, Power ${POWER}, no wind`);
  out.push(`   CHIP: flopSpeed ${P.flopSpeed} · flopLoft ${P.flopLoft} · flopSpin ${P.flopSpin} · flopMinLoft ${P.flopMinLoft}${P.flopVla !== undefined ? ` · flopVla ${P.flopVla}` : ''}${P.swing !== undefined ? ` · swing ${P.swing} (a chip's 100% is that share of the club's full swing; the flop's is all of it)` : ''}`);

  out.push('', 'A. BY BACKSWING: what each type does at 25 / 50 / 75 / 100 / 110% (the top of the range is how far it CAN go)');
  for (const c of WEDGES) for (const ty of TYPES) {
    if (ty === 'flop' && C[c].loft < P.flopMinLoft) continue;
    out.push(`   ${C[c].name} · ${T[ty].name}`);
    for (const bs of [0.25, 0.5, 0.75, 1, 1.1]) out.push(`      ${n(bs * 100, 0, 3)}%  ${row(chip(c, ty, bs))}`);
  }
  if (window.__short) return out.join('\n');

  out.push('', 'B. BY CARRY: the same landing spot played each way (backswing needed; "—" = out of reach)');
  for (const yd of [5, 10, 15, 20, 30, 40]) {
    out.push(`   carry ${yd} yds`);
    for (const [c, ty] of [[ci('Pitching Wedge'), 'low'], [ci('Sand Wedge'), 'stock'], [ci('Sand Wedge'), 'high'], [ci('Lob Wedge'), 'stock'], [ci('Lob Wedge'), 'high'], [ci('Sand Wedge'), 'flop'], [ci('Lob Wedge'), 'flop']]) {
      const bs = bsFor(c, ty, yd);
      out.push(`      ${(C[c].name.replace(' Wedge', '') + ' ' + ty).padEnd(15)} ${bs === null ? '   —' : `${n(bs * 100, 0, 3)}%  ${row(chip(c, ty, bs))}`}`);
    }
  }

  out.push('', 'C. OUT OF SAND (greenside bunker lie, flat, to the green): the same carries');
  for (const yd of [5, 10, 20]) {
    out.push(`   carry ${yd} yds`);
    for (const [c, ty] of [[ci('Sand Wedge'), 'stock'], [ci('Sand Wedge'), 'high'], [ci('Sand Wedge'), 'flop'], [ci('Lob Wedge'), 'stock'], [ci('Lob Wedge'), 'flop']]) {
      const bs = bsFor(c, ty, yd, 'bunker');
      out.push(`      ${(C[c].name.replace(' Wedge', '') + ' ' + ty).padEnd(15)} ${bs === null ? '   —' : `${n(bs * 100, 0, 3)}%  ${row(chip(c, ty, bs, 'bunker'))}`}`);
    }
  }

  out.push('', 'D. THE FLOP OFF EVERY LIE (Lob Wedge): the furthest it carries (110%), and a 10 yd carry');
  for (const lie of ['fairway', 'light', 'heavy', 'hardpan', 'bunker']) {
    const far = chip(ci('Lob Wedge'), 'flop', 1.1, lie), bs = bsFor(ci('Lob Wedge'), 'flop', 10, lie);
    out.push(`   ${lie.padEnd(8)} max ${row(far)}`);
    out.push(`   ${''.padEnd(8)} 10y ${bs === null ? '—' : `${n(bs * 100, 0, 3)}%  ${row(chip(ci('Lob Wedge'), 'flop', bs, lie))}`}`);
  }

  // (CHIP.swing, 2026-12-03: a chip's backswing is a share of the club's full swing; the same shot as before it)
  const QUARTER = 0.25 / (P.swing || 1);
  out.push('', `E. THE RUNNERS (a quarter of the club's full swing: ${Math.round(QUARTER * 100)}% on the chipping scale): carry to roll with less loft`);
  for (const [nm, ty] of [['7 Iron', 'low'], ['9 Iron', 'low'], ['Pitching Wedge', 'low'], ['Pitching Wedge', 'stock'], ['Gap Wedge', 'stock'], ['Sand Wedge', 'stock'], ['Lob Wedge', 'stock']]) {
    const c = ci(nm); if (c < 0) continue;
    out.push(`   ${(nm + ' ' + ty).padEnd(22)} ${row(chip(c, ty, QUARTER))}`);
  }
  out.push('', 'F. MORE SWING, MORE DISTANCE? the finish (carry + roll) over a 1% backswing sweep, 6% to 110%: any stretch where a longer swing finishes shorter');
  for (const [nm, ty] of [['7 Iron', 'low'], ['9 Iron', 'low'], ['Pitching Wedge', 'low'], ['Pitching Wedge', 'stock'], ['Gap Wedge', 'stock'], ['Sand Wedge', 'stock'], ['Sand Wedge', 'high'], ['Lob Wedge', 'stock'], ['Lob Wedge', 'high'], ['Sand Wedge', 'flop'], ['Lob Wedge', 'flop']]) {
    const c = ci(nm), pts = []; if (c < 0) continue;
    for (let b = 6; b <= 110; b++) pts.push({ b, ...chip(c, ty, b / 100) });
    // a dip: from a local high in the finish to the swing that first beats it again
    const dips = []; let hi = pts[0];
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].total >= hi.total) { hi = pts[i]; continue; }
      let j = i, low = pts[i]; while (j < pts.length && pts[j].total < hi.total) { if (pts[j].total < low.total) low = pts[j]; j++; }
      if (hi.total - low.total > 0.3) dips.push(`${hi.b}% finishes ${hi.total.toFixed(1)} yds (carry ${hi.carry.toFixed(1)}), ${low.b}% only ${low.total.toFixed(1)} (carry ${low.carry.toFixed(1)}); not beaten until ${j < pts.length ? pts[j].b + '%' : 'never'}`);
      if (j >= pts.length) break; hi = pts[j]; i = j;
    }
    out.push(`   ${(nm.replace(' Wedge', '') + ' ' + ty).padEnd(15)} ${dips.length ? dips.join(' | ') : 'always further'}`);
  }

  out.push('', 'G. WIND: a 10 mph wind on a 15 yd carry (the still-air backswing): carry + roll, and yds blown sideways');
  const W = 10 * MPH;
  for (const [nm, ty] of [['Pitching Wedge', 'low'], ['Sand Wedge', 'stock'], ['Lob Wedge', 'high'], ['Lob Wedge', 'flop']]) {
    const c = ci(nm), bs = bsFor(c, ty, 15), cell = (w) => { const x = chip(c, ty, bs, 'fairway', 'green', w); return `${x.carry.toFixed(1)} + ${x.roll.toFixed(1)}${Math.abs(x.side) > 0.05 ? ` (${x.side.toFixed(1)} side)` : ''}`; };
    out.push(`   ${(nm.replace(' Wedge', '') + ' ' + ty).padEnd(15)} still ${cell({ x: 0, z: 0 })} · into ${cell({ x: 0, z: W })} · down ${cell({ x: 0, z: -W })} · across ${cell({ x: W, z: 0 })}`);
  }

  out.push('', 'H. SPIN CONTROL (B) on a 10 yd carry: Less / Normal / More');
  for (const [nm, ty] of [['Sand Wedge', 'stock'], ['Lob Wedge', 'high'], ['Lob Wedge', 'flop']]) {
    const c = ci(nm);
    for (const sc of [-1, 0, 1]) { const b = (() => { let lo = 0.04, hi = 1.1; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (chip(c, ty, m, 'fairway', 'green', { x: 0, z: 0 }, sc).carry < 10) lo = m; else hi = m; } return (lo + hi) / 2; })();
      out.push(`   ${(nm.replace(' Wedge', '') + ' ' + ty).padEnd(15)} ${['Less  ', 'Normal', 'More  '][sc + 1]} ${n(b * 100, 0, 3)}%  ${row(chip(c, ty, b, 'fairway', 'green', { x: 0, z: 0 }, sc))}`); }
  }
  return out.join('\n');
})()
