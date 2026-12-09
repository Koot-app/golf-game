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
  const perA = (performance.now() - tA) / 1000 / endA;      // (real seconds per second of his recording: a headless browser runs slow)
  const T0 = { ...st.to };
  ok(poses.size > 5, `he moves through the swing (${poses.size} different poses seen)`);
  ok(!n.busy && n.k === k0 + 1 && Math.hypot(n.pos.x - T0.x, n.pos.z - T0.z) < 0.01 && !g.oppShown, `his ball finished where his plan put it, and his figure has gone (stroke ${n.k})`);
  ok(calls === 0, `no server calls while he played (${calls})`);
  // hurried: the same stroke type, much quicker
  for (let i = 0; i < 60 && (g.npc.busy || !g.npc.plan); i++) await sleep(100);
  if (!n.done && n.plan[n.k] && n.plan[n.k].type !== 'pen') {
    const kB = n.k, t0 = performance.now(); g.npcTakeTurns(true); await sleep(100); const endB = n.anim && n.anim.tr ? n.anim.end : 1; g.npcHurry();
    for (let i = 0; i < 400 && n.k === kB; i++) await sleep(50);      // (finishing, his next one starts straight after: this one only)
    const perB = (performance.now() - t0) / 1000 / endB;
    ok(perB < perA * 0.5, `hurried, his next stroke runs ${(perA / perB).toFixed(1)}× as fast (${perB.toFixed(2)} against ${perA.toFixed(2)} s a recorded second)`);
  }
  window.fetch = f0;
  return out.join('\n');
})()
