// A RIVAL'S SWING (user request 2026-12-09: show the career rival "swinging the club and all that", "with a camera
// cut to the rival"). A career rival match at the muni; on the 1st his tee shot is played out:
//   - his stroke is a stock recording (npcSwingRec) played on the second figure, as a live 1v1's is
//   - the swing is a real one: a full backswing, the strike, a full finish; a putt's and a chip's are smaller
//   - the camera is on him from behind at address (he's in the middle of the picture), then follows his ball
//   - he's in his own outfit, not yours, the same each time
//   - nothing goes to the server while he plays
//   - his ball ends where his plan says, the figure goes once he's done, and Space-style hurrying still works
// window.__AT = s: stop that far into his stroke (for a screenshot of it).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/npc-swing.js "window.__x=1" npcswing
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  $('chName').value = 'NSW' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  g.career.cash = 5000; g.careerSave();
  g.openClubhouse(); await sleep(300); g.openMatchPicker(); await sleep(400); g.teeOffMatch(); await sleep(800); $('riStart').click(); await sleep(2500);
  if (!g.round.match) return 'the match did not start';
  for (let i = 0; i < 30 && !g.round.match.toss; i++) await sleep(100);
  await sleep(300); g.round.match.toss = 'me'; try { g.closeToss(); } catch { /* none */ }      // (you have the honour: his tee shot waits for the test)
  await sleep(1500);
  for (let i = 0; i < 100 && g.npc.busy; i++) await sleep(100);      // (if he had the honour, his first is already under way)
  // the recordings themselves
  const fr = { x: 0, z: 0 }, R = (type, to, club, tee) => g.npcSwingRec({ type, from: fr, to, tee }, club, 2, type === 'putt' ? 0 : 0.5, type === 'putt' ? 0 : 5);
  const span = (r) => { let lo = 0, hi = 0; for (let i = 0; i < r.p.length; i += 3) { lo = Math.min(lo, r.p[i + 1]); hi = Math.max(hi, r.p[i + 1]); } return [lo / 1000, hi / 1000]; };
  const dr = R('full', { x: 0, z: -240 }, 'driver', true), pu = R('putt', { x: 0, z: -4 }), pu2 = R('putt', { x: 0, z: -12 }), ch = R('chip', { x: 0, z: -15 });
  const [dLo, dHi] = span(dr), [pLo, pHi] = span(pu), [p2Lo] = span(pu2), [cLo, cHi] = span(ch);
  const hitAt = dr.hit / dr.hz, S = g.NPC_SWING, want = S.hold + S.back.full + S.top + S.down.full;
  ok(dr.ck === 'wood' && dr.hd[1] > 60 && dLo < -3.4 && dHi > 2.9 && Math.abs(hitAt - want) < 0.05 && dr.b.length / 3 >= 40,
    `a drive: a wood, teed up, the club to ${dLo.toFixed(2)} at the top and ${dHi.toFixed(2)} at the finish, the strike at ${hitAt.toFixed(2)} s, ${dr.b.length / 3} ball points`);
  ok(pu.ck === 'putter' && pu.putt === 1 && pLo > -0.6 && pLo < 0 && pHi < 0.5 && p2Lo < pLo, `a putt: a putter, a short stroke (${pLo.toFixed(2)} back, ${pHi.toFixed(2)} through), longer for a longer putt (${p2Lo.toFixed(2)})`);
  ok(ch.ck === 'iron' && cLo < 0 && cLo > dLo && cHi < dHi, `a chip: a wedge, smaller than a full swing (${cLo.toFixed(2)} … ${cHi.toFixed(2)})`);
  // his ball's flight (2026-12-09, "the same as mine"): the game's own physics, finishing on his planned spot
  const fly = (type, to, club, tee) => {
    const P = g.npcFlight({ type, from: fr, to, tee }, club, type === 'chip'), D = (p) => Math.hypot(p.x, p.z);
    let ai = 0; P.forEach((p, i) => { if (p.y > P[ai].y) ai = i; });
    let li = P.findIndex((p, i) => i > ai && p.y < 0.05); if (li < 0) li = P.length - 1;
    const e = P[P.length - 1], hz = 25, dIn = D(P[Math.min(3, ai)]), up = Math.atan2(P[Math.min(3, ai)].y, dIn) * 180 / Math.PI;
    const dn = Math.atan2(P[li - 3].y - P[li].y, D(P[li]) - D(P[li - 3])) * 180 / Math.PI;
    return { P, apex: P[ai].y, apexAt: D(P[ai]) / D(P[li]), carry: D(P[li]), total: D(e), miss: Math.hypot(e.x - to.x, e.z - to.z), air: li / hz, up, dn };
  };
  const fD = fly('full', { x: 30, z: -225 }, 'driver', true), f7 = fly('full', { x: 0, z: -140 }, '7 iron'), fC = fly('chip', { x: 0, z: -15 });
  const line = (f) => `apex ${f.apex.toFixed(1)} m at ${(f.apexAt * 100).toFixed(0)}% of the carry, ${f.air.toFixed(1)} s in the air, up ${f.up.toFixed(0)}° down ${f.dn.toFixed(0)}°, carry ${f.carry.toFixed(0)} of ${f.total.toFixed(0)} m, ${f.miss.toFixed(2)} m off his spot`;
  ok(fD.miss < 0.05 && fD.apex > 15 && fD.apex < 45 && fD.apexAt > 0.5 && fD.dn > fD.up && fD.air > 4 && fD.carry < fD.total, `a drive flies as yours does: ${line(fD)}`);
  ok(f7.miss < 0.05 && f7.apex > 15 && f7.apexAt > 0.5 && f7.dn > fD.dn && f7.carry < f7.total, `a 7 iron: higher and steeper down than the drive: ${line(f7)}`);
  ok(fC.miss < 0.05 && fC.apex > 0.5 && fC.apex < 8 && fC.carry < fC.total, `a chip: ${line(fC)}`);
  // his putts (2026-12-09, "break like mine"): rolled on the hole's real green, across its slope
  {
    const S = g.hole.surface, pin = g.hole.pin, gr = S.grad(pin.x, pin.z), gm = Math.hypot(gr.x, gr.z) || 1, px = -gr.z / gm, pz = gr.x / gm;
    let from = null; for (const k of [6, -6, 4, -4, 3, -3]) { const c = { x: pin.x + px * k, z: pin.z + pz * k }; if (S.inside(c.x, c.z)) { from = c; break; } }
    if (from) {
      const shortTo = { x: pin.x + (from.x - pin.x) * 0.1, z: pin.z + (from.z - pin.z) * 0.1 };
      const bend = (P, a, b) => { const L = Math.hypot(b.x - a.x, b.z - a.z) || 1; return Math.max(...P.map((p) => Math.abs(((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / L))); };
      const Ph = g.npcPuttPath({ type: 'putt', from, to: { ...pin }, holed: true }), Pm = g.npcPuttPath({ type: 'putt', from, to: shortTo, holed: false });
      const eh = Ph && Ph[Ph.length - 1], em = Pm && Pm[Pm.length - 1];
      const offH = eh ? Math.hypot(eh.x - pin.x, eh.z - pin.z) : 9, offM = em ? Math.hypot(em.x - shortTo.x, em.z - shortTo.z) : 9, bH = Ph ? bend(Ph, from, pin) : 0;
      ok(offH < 0.06 && offM < 0.05 && bH > 0.03, `his putts break like yours: a ${(Math.hypot(from.x - pin.x, from.z - pin.z) / 0.3048).toFixed(0)}-footer across a ${(gm * 100).toFixed(1)}% slope curves ${(bH * 100).toFixed(0)} cm off the straight line and drops (${(offH * 100).toFixed(1)} cm); one he leaves short stops ${(offM * 100).toFixed(1)} cm from his spot`);
    } else ok(false, 'his putts: no spot across the slope on this green');
  }
  const lk = g.oppLook(), mine = g.outfitOf(g.career.seed);
  ok(lk && lk.shirt !== mine.shirt && g.oppLook().key === lk.key, `his own outfit (${lk.shirt}), not yours (${mine.shirt}), the same each time`);
  // his tee shot, played out
  const n = g.npc, k0 = n.k, st = n.plan[k0];
  if (!st || st.type === 'pen') return out.concat('(no stroke of his to play)').join('\n');
  let calls = 0; const f0 = window.fetch; window.fetch = (...a) => { if (/\/api\//.test(String(a[0]))) calls++; return f0(...a); };
  const tA = performance.now(); g.npcTakeTurns();
  await sleep(200);
  const a = n.anim, endA = a && a.tr ? a.end : 1;
  ok(!!(a && a.tr && a.tr.p.length) && g.oppShown, `his stroke plays as a recording on the second figure (${a && a.tr ? a.tr.p.length / 3 : 0} poses)`);
  if (window.__AT) { await sleep(window.__AT * 1000); window.fetch = f0; return out.join('\n'); }
  await sleep(1100);                                             // (at address, then into the backswing)
  const F = g.oppFigure(), cam = g.camera, v = F.T.position.clone().project(cam), d = cam.position.distanceTo(F.T.position);
  ok(Math.abs(v.x) < 0.6 && Math.abs(v.y) < 0.9 && v.z < 1 && d < 8, `the camera cuts to him: ${d.toFixed(1)} m away, him at (${v.x.toFixed(2)}, ${v.y.toFixed(2)}) on screen`);
  ok(!g.ARC.shown && !document.body.classList.contains('scouting'), 'your aim arc and the big wind dial are out of his way');
  let poses = new Set();
  for (let i = 0; i < 30 && n.anim; i++) { poses.add(F.T.children.map((c) => c.position.toArray().map((x) => x.toFixed(2)).join()).join('|')); await sleep(100); }
  for (let i = 0; i < 200 && n.busy; i++) await sleep(100);
  const TR = g.npcTracer;
  ok(TR.n > 20 && TR.group.children.length === 4 && TR.core.userData.radius === 0.03, `his tee shot drew a tracer as yours do: ${TR.n} points, a landing ring, your tube's width`);
  const perA = (performance.now() - tA) / 1000 / endA;      // (real seconds per second of his recording: a headless browser runs slow)
  const T0 = { ...st.to };
  ok(poses.size > 5, `he moves through the swing (${poses.size} different poses seen)`);
  ok(!n.busy && n.k === k0 + 1 && Math.hypot(n.pos.x - T0.x, n.pos.z - T0.z) < 0.01 && !g.oppShown, `his ball finished where his plan put it, and his figure has gone (stroke ${n.k})`);
  ok(calls === 0, `no server calls while he played (${calls})`);
  // hurried: the same stroke type, much quicker
  for (let i = 0; i < 60 && (g.npc.busy || !g.npc.plan); i++) await sleep(100);
  if (!n.done && n.plan[n.k] && n.plan[n.k].type !== 'pen') {
    const kB = n.k, t0 = performance.now(); g.npcTakeTurns(true); await sleep(100); const endB = n.anim && n.anim.tr ? n.anim.end : 1; g.npcHurry();
    // (2026-12-09, the fast-forward's glitches: hurried, the camera cuts to him at address, not still gliding there)
    let farAddr = 0, seenAddr = 0;
    for (let i = 0; i < 400 && n.k === kB; i++) {
      const a = n.anim;
      if (i > 1 && a && a.tr && g.oppShown && a.t * a.tr.hz < a.tr.hit) { seenAddr++; farAddr = Math.max(farAddr, g.camera.position.distanceTo(F.T.position)); }
      await sleep(50);
    }
    const perB = (performance.now() - t0) / 1000 / endB;
    ok(perB < perA * 0.5, `hurried, his next stroke runs ${(perA / perB).toFixed(1)}× as fast (${perB.toFixed(2)} against ${perA.toFixed(2)} s a recorded second)`);
    ok(seenAddr > 0 && farAddr < 8, `hurried, the camera is on him through the swing (at most ${farAddr.toFixed(1)} m from him, ${seenAddr} looks), not gliding in from his last ball`);
  }
  // his putt, hurried: one camera off to the side, never in his body, his ball in view all the way
  for (let i = 0; i < 100 && n.busy; i++) await sleep(50);
  if (!n.done && n.plan[n.k]) {
    const pin = g.hole.pin, gv = g.hole.surface, dir = { x: 0.6, z: 0.8 };
    let from = null; for (const k of [6, 5, 4, 3]) { const c = { x: pin.x + dir.x * k, z: pin.z + dir.z * k }; if (!gv || gv.inside(c.x, c.z)) { from = c; break; } }
    if (from) {
      n.plan[n.k] = { ...n.plan[n.k], type: 'putt', tee: false, ob: false, holed: false, from, to: { x: pin.x + dir.x * 0.6, z: pin.z + dir.z * 0.6 } }; n.pos = { ...from };
      const kP = n.k; g.npcTakeTurns(true); await sleep(60); g.npcHurry();
      let near = 99, off = 0, looks = 0;
      for (let i = 0; i < 300 && n.k === kP; i++) {
        const a = n.anim;
        if (i > 1 && a && a.tr && g.oppShown) {
          const body = F.T.localToWorld(new g.THREE.Vector3(-a.tr.st / 1000, 1.0, 0)), c = g.camera.position;
          near = Math.min(near, Math.hypot(c.x - body.x, c.z - body.z));
          if (a.t * a.tr.hz >= a.tr.hit) { const p = g.npcBall.position.clone().project(g.camera); looks++; if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) off++; }
        }
        await sleep(30);
      }
      ok(near > 1.2 && looks > 3 && off === 0, `his putt: the camera keeps ${near.toFixed(1)} m from his body, his ball on screen ${looks - off} of ${looks} looks`);
    }
  }
  window.fetch = f0;
  return out.join('\n');
})()
