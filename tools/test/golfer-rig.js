// THE GOLFER (user request, 2026-12-07: "Can we update the graphics of our golfer?" → a jointed figure built in code,
// in the career's colours). The figure is posed from the swing's own number (clubPhi) by golfer.pose; this checks that
// what it draws is a golfer making a golf swing, for a driver, a 7 iron and a lob wedge:
//   - at address the clubhead sits where the game put it, unturned, both hands on the grip, knees a little flexed
//   - at every moment of the swing: nothing stretched (thighs, shins, upper arms, forearms keep their length), both
//     hands on the grip, the clubhead never under the ground, the head still until the ball has gone
//   - no jumps: from one moment to the next the hands, the clubhead and its turn move a little, never pop
//   - the top of the backswing: hands above the trail shoulder, the shaft pointing at the target, back to the target
//   - the finish: chest to the target, hands high, up on the trail toe; the hips lead on the way down
//   - a putt: only the shoulders, arms and putter move, a stroke's length along the line
//   - in the game: a chip's backswing is shorter than a full one, a half swing gets a shorter finish, the figure
//     shows in the scout and address views, yellow shirt in the arcade bag, cyan in a career
// window.__arcade = 1: the arcade build (no career: the shirt stays yellow).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/golfer-rig.js "''" golfer-rig
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, G = g.GOLFER, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  if (!G || !g.golfer || !g.rig) return 'FAIL  no golfer in this build';
  if (!window.__arcade) { localStorage.clear(); window.confirm = () => true; }
  await sleep(400);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]), dist = (a, b) => len(sub(a, b)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const deg = (r) => r * 180 / Math.PI, fin = (o) => Object.values(o).every((p) => p.every(Number.isFinite));
  const club = (re) => g.CLUBS.find((c) => re.test(c.name));
  // one pose, copied out (pose's own numbers are reused): s, the hips' lead, which club
  const at = (c, s, down = 0) => {
    const head = [c.stand, 0.032, 0.05], R = g.golfer.pose({ putt: false, s, phi: 0, stand: c.stand, head, down, career: false });
    return { ...R.at, head: R.head.slice(), eyes: R.eyes.slice(), q: R.q.clone(), spot: head };
  };
  const knee = (p, L) => { const a = sub(p['hj' + L], p['kn' + L]), b = sub(p['ank' + L], p['kn' + L]); return 180 - deg(Math.acos(dot(a, b) / (len(a) * len(b)))); };
  const CL = [club(/^Driver/), club(/^7 Iron/), club(/^Lob/)];

  // ---- address
  const A = CL.map((c) => at(c, 0));
  say(A.every((p) => dist(p.head, p.spot) < 1e-9 && Math.abs(p.q.w) > 1 - 1e-9), 'at address the clubhead is where the game put it, unturned');
  say(A.every((p) => Math.abs(dist(p.handL, p.handT) - G.grip) < 1e-6), 'both hands on the grip, the trail hand below the lead');
  const kn = A.map((p) => [knee(p, 'L'), knee(p, 'T')]);
  say(kn.every((k) => k.every((d) => d > 12 && d < 40)), `knees flexed, not a squat: ${CL.map((c, i) => `${c.name} ${kn[i].map((d) => d.toFixed(0)).join('/')}°`).join(' · ')}`);
  const shaft = A.map((p) => dist(p.head, p.handL) + 0.07);
  say(shaft[0] > shaft[1] && shaft[1] > shaft[2] && shaft[0] < 1.22 && shaft[2] > 0.84, `the club as long as it needs to be: ${CL.map((c, i) => `${c.name} ${(shaft[i] / 0.0254).toFixed(1)} in`).join(' · ')}`);
  say(A.every((p) => p.eyes[1] > 1.45 && p.eyes[1] < 1.7 && p.eyes[0] > 0 && p.eyes[0] < p.spot[0]), `bent over the ball, eyes ${A.map((p) => p.eyes[1].toFixed(2)).join(' / ')} m up, inside the ball`);

  // ---- every moment of the swing, the hips leading or not
  let bad = [], worst = { leg: 0, arm: 0, grip: 0, low: 0, head: 0 }, n = 0;
  for (const c of CL) for (const down of [0, 1]) for (let s = -1.15; s <= 1.0001; s += 0.025) {
    const p = at(c, s, down), a0 = at(c, 0); n++;
    if (!fin({ ...p, q: [p.q.x, p.q.y, p.q.z, p.q.w] })) { bad.push(`${c.name} s ${s.toFixed(2)}: not a number`); continue; }
    for (const L of ['L', 'T']) {
      worst.leg = Math.max(worst.leg, Math.abs(dist(p['hj' + L], p['kn' + L]) - G.thigh), Math.abs(dist(p['kn' + L], p['ank' + L]) - G.shin));
      worst.arm = Math.max(worst.arm, Math.abs(dist(p['sh' + L], p['el' + L]) - G.arm), Math.abs(dist(p['el' + L], p['hand' + L]) - G.arm));
      const k = knee(p, L); if (k < 2 || k > 80) bad.push(`${c.name} s ${s.toFixed(2)}: ${L} knee ${k.toFixed(0)}°`);
    }
    worst.grip = Math.max(worst.grip, Math.abs(dist(p.handL, p.handT) - G.grip));
    worst.low = Math.max(worst.low, p.spot[1] - p.head[1]);
    if (s <= 0.25) worst.head = Math.max(worst.head, dist(p.eyes, a0.eyes));
  }
  say(!bad.length, bad.length ? bad.slice(0, 4).join(' · ') : `${n} moments of the swing: every joint a number, the knees bending the right way`);
  say(worst.leg < 2e-3 && worst.arm < 2e-3, `nothing stretched: legs within ${(worst.leg * 1000).toFixed(1)} mm of their length, arms ${(worst.arm * 1000).toFixed(1)} mm`);
  say(worst.grip < 1e-6 && worst.low < 1e-6, 'both hands on the grip all the way; the clubhead never under the ground');
  say(worst.head < 0.2, `the head stays still until the ball has gone: ${(worst.head * 100).toFixed(0)} cm at most`);

  // ---- no jumps
  let jump = { hand: 0, head: 0, turn: 0, at: 0 };
  for (const c of CL) for (const down of [0, 1]) { let prev = null; for (let s = -1.15; s <= 1.0001; s += 0.01) {
    const p = at(c, s, down);
    if (prev) { const h = dist(p.head, prev.head); if (h > jump.head) { jump.head = h; jump.at = s; } jump.hand = Math.max(jump.hand, dist(p.handL, prev.handL)); jump.turn = Math.max(jump.turn, p.q.angleTo(prev.q)); }
    prev = p;
  } }
  say(jump.hand < 0.06 && jump.head < 0.2 && jump.turn < 0.3, `no jumps (a hundredth of the swing at a time): hands ${(jump.hand * 100).toFixed(1)} cm, clubhead ${(jump.head * 100).toFixed(1)} cm (at s ${jump.at.toFixed(2)}), its turn ${deg(jump.turn).toFixed(1)}°`);

  // ---- the positions
  const top = CL.map((c) => at(c, -1)), dirOf = (p) => { const d = sub(p.head, p.handL), L = len(d); return d.map((v) => v / L); };
  say(top.every((p) => p.handL[1] > p.shT[1] && p.handL[2] > 0 && dirOf(p)[2] < -0.8 && Math.abs(dirOf(p)[1]) < 0.45), `the top: hands above the trail shoulder, the shaft pointing at the target (${top.map((p) => dirOf(p).map((v) => v.toFixed(2)).join(',')).join(' · ')})`);
  say(top.every((p) => sub(p.shT, p.shL)[0] < -0.25 && p.ankT[1] < 0.1), 'the top: his back to the target, both feet down');
  const half = CL.map((c) => at(c, -0.6));
  say(half.every((p) => Math.abs(p.handL[1] - p.shL[1]) < 0.2 && p.handL[2] > 0.3 && dirOf(p)[1] > 0.8), 'half-way back: the lead arm level, the shaft up');
  const end = CL.map((c) => at(c, 1, 1));
  say(end.every((p) => sub(p.shT, p.shL)[0] > 0.3 && p.handL[1] > p.shL[1] - 0.05 && p.ankT[1] > 0.2 && p.eyes[1] > A[0].eyes[1]), `the finish: chest to the target, hands high, up on the trail toe (heel ${end.map((p) => (p.ankT[1] * 100).toFixed(0)).join(' / ')} cm up), standing tall`);
  const hipTurn = (p) => deg(Math.atan2(-(p.hjT[0] - p.hjL[0]), p.hjT[2] - p.hjL[2]));
  const lag = CL.map((c) => hipTurn(at(c, -0.3, 0)) - hipTurn(at(c, -0.3, 1)));
  say(lag.every((d) => d > 15), `on the way down the hips lead: ${lag.map((d) => d.toFixed(0)).join(' / ')}° ahead of where they were going back`);

  // ---- a putt
  const PT = (phi) => { const head = [0.42, 0.032, 0.042], R = g.golfer.pose({ putt: true, s: 0, phi, stand: 0.42, head, down: 0, career: false }); return { ...R.at, head: R.head.slice(), eyes: R.eyes.slice(), spot: head }; };
  const p0 = PT(0), pb = PT(-0.5), pf = PT(0.45);
  const still = (a, b) => ['hips', 'hjL', 'hjT', 'knL', 'knT', 'ankL', 'ankT', 'neck', 'eyes'].every((k) => dist(a[k], b[k]) < 1e-9);
  say(dist(p0.head, p0.spot) < 1e-9 && still(p0, pb) && still(p0, pf), 'a putt: the putter at the ball; in the stroke the legs, hips and head do not move');
  // (the old one-rod club was 1.4 m long and turned 0.5 rad for a full stroke: the swing guide's ring was built round that)
  const old = 1.4 * Math.sin(0.5), went = pb.head[2] - p0.head[2];
  say(Math.abs(went - old) < 0.05 && p0.head[2] - pf.head[2] > 0.5 && Math.abs(pb.head[0] - p0.head[0]) < 0.03 && pb.head[1] - p0.head[1] < 0.22,
    `the longest stroke: ${(went * 100).toFixed(0)} cm back (the old club's ${(old * 100).toFixed(0)}), ${((p0.head[2] - pf.head[2]) * 100).toFixed(0)} cm through, along the line`);
  const rock = (p) => Math.atan2(p.shT[1] - p.shL[1], p.shT[2] - p.shL[2]) * 180 / Math.PI;
  say([p0, pb, pf].every((p) => ['L', 'T'].every((L) => Math.abs(dist(p['sh' + L], p['el' + L]) - G.arm) < 2e-3 && Math.abs(dist(p['el' + L], p['hand' + L]) - G.arm) < 2e-3) && Math.abs(dist(p.handL, p.handT) - G.grip) < 1e-6)
    && Math.abs(rock(pb) - rock(p0)) > 8 && Math.abs(rock(pb) - rock(p0)) < 20,
    `the shoulders rock ${Math.abs(rock(pb) - rock(p0)).toFixed(0)}° with it, both hands on the putter, nothing stretched (a ${((dist(p0.head, p0.handL) + 0.07) / 0.0254).toFixed(1)} in putter)`);
  // ---- in the game
  const P = g.golfer.parts, hex = () => P.chest.material.color.getHex(), frames = async (k = 3) => { for (let i = 0; i < k; i++) await new Promise((r) => requestAnimationFrame(r)); };
  g.state.view = 'scout'; await frames();
  const scout = P.chest.parent.visible && P.chest.parent.parent.visible;
  g.state.view = 'address'; await frames();
  say(scout && P.chest.parent.visible && P.chest.parent.parent.visible && P.chest.renderOrder === 20, 'the figure shows from behind the ball and at address');
  say(hex() === G.col.arcade && P.legL.thigh.material.color.getHex() === G.col.pants, `no career: the arcade's yellow shirt (#${hex().toString(16)})`);
  g.state.club = g.CLUBS.indexOf(CL[0]);
  g.rig.dbg = { phi: -3.5 }; await frames(); const fullTop = g.golfer.now.at.handL[1], fullPhi = g.clubPhi;
  g.rig.dbg = null; await frames();
  g.setMode('chip'); await sleep(500);
  g.rig.dbg = { phi: -3.5 }; await frames(); const chipTop = g.golfer.now.at.handL[1], scale = g.state.chipScale || 1;
  g.rig.dbg = null; await frames();
  say(fullPhi === -3.5 && (scale >= 1 || chipTop < fullTop - 0.2), `a chip's backswing is its own length: hands ${chipTop.toFixed(2)} m up at its top (swing scale ${scale.toFixed(2)}), ${fullTop.toFixed(2)} m for a full swing`);
  g.setMode('range'); await sleep(500);
  g.state.club = g.CLUBS.indexOf(CL[1]);
  const swing = async (back) => { g.resetShot && g.resetShot(); await frames(); g.debugSwing({ back }); await sleep(450); const r = { amp: g.rig.amp, down: g.rig.down, phi: g.clubPhi, size: g.rig.size }; await sleep(1500); r.end = g.clubPhi; g.resetShot && g.resetShot(); await sleep(200); return r; };
  const s1 = await swing(1), s2 = await swing(0.5);
  say(s1.amp > 0.95 && s1.down > 0.8 && s1.phi > 0 && s1.end > 3, `a full swing in the game: the hips lead (${s1.down.toFixed(2)}), a full finish (${s1.amp.toFixed(2)}), the club through to ${s1.end.toFixed(1)}`);
  say(s2.amp < s1.amp - 0.2 && s2.amp > 0.4, `a half swing gets a shorter finish: ${s2.amp.toFixed(2)} of a full one (its backswing ${s2.size.toFixed(2)})`);
  if (!window.__arcade) {
    $('chName').value = 'RIG' + (Date.now() % 1e4); g.createCareer(); await sleep(600);
    g.closeClubhouse && g.closeClubhouse(); await frames(6);
    // (2026-12-08: each career in its own outfit, picked by its seed: outfitOf)
    const L = g.outfitOf(g.career.seed);
    say(hex() === parseInt(L.shirt.slice(1), 16) && P.legL.thigh.material.color.getHex() === parseInt(L.pants.slice(1), 16), `in a career: its own outfit (shirt #${hex().toString(16)}, trousers ${L.pants}, cap ${L.cap})`);
  } else say(hex() === G.col.arcade, 'the arcade has no career: yellow');
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.length}`);
  return out.join('\n');
})()
