// EACH SHOT FROM THE STOCK SHOT (user request, 2026-12-03): on a hole, a fade, an extra high shot or more spin lasts
// one stroke; the next starts straight, at the middle height, with normal spin and a square setup, and a chip from the
// Stock preset. The range keeps what you set, to practise it.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/shot-reset.js
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, s = g.state, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const desc = () => `${s.shotShape}, height ${s.height}, spin ${s.spinCtl}, face ${s.face}, stance ${s.stance}, ball ${s.ballPos}`;
  const hit = async () => {
    g.launch({ ballSpeed: 120, vla: 16, hla: 0, spin: 5000, axis: 0, release: 0, flags: [], cx: {}, complexity: 0, asked: 0, dexRisk: 1 });
    const f = g.shot.flight; for (let k = 0; k < 20000 && f.phase !== 'stopped' && f.phase !== 'holed'; k++) g.stepFlight(f, 1 / 240);
    await sleep(300);
  };
  try { g.closeHome(); } catch { /* */ }
  await sleep(300);
  // on a hole: a fade, High 2, more spin (a wedge, so spin control is on) for the tee shot of a par 3
  const p3 = g.HOLES.findIndex((h) => h.par === 3);
  g.selectHole(p3); g.enterHole(); await sleep(400);
  g.setClub && g.setClub(g.CLUBS.findIndex((c) => /Pitching/.test(c.name)));
  g.applyShot('fade'); g.setHeight(2); g.setSpinCtl(1, true); await sleep(100);
  const set = desc();
  say(s.shotShape === 'fade' && s.height === 2, `set up: ${set}`);
  await hit(); g.advanceHole(); await sleep(400);
  say(s.shotShape === 'straight' && s.height === 0 && s.spinCtl === 0 && !s.face && !s.stance && !s.ballPos, `the next shot (${s.mode}): ${desc()}`);
  // a chip: Flop, then the next chip starts from Stock
  if (s.mode !== 'chip') { const gr = g.hole.green; g.hp.ball = { x: gr.x + 22, z: gr.z + 12 }; g.hp.onTee = false; g.setupNextShot(); await sleep(400); }
  if (s.mode === 'chip') {
    g.applyChipType('high'); await sleep(100);
    const was = s.chipType;
    g.hp.ball = { x: g.hp.ball.x - 2, z: g.hp.ball.z + 3 }; g.setupNextShot(); await sleep(400);
    say(was === 'high' && s.chipType === 'stock', `a chip set to ${was}, the next chip: ${s.chipType} (${desc()})`);
  } else say(false, `couldn't get to a chip (${s.mode})`);
  // the range keeps it
  g.leaveHole && g.leaveHole(); await sleep(400);
  g.setMode('range'); await sleep(200);
  g.applyShot('draw'); g.setHeight(1); await sleep(100);
  await hit(); await sleep(200);
  say(s.shotShape === 'draw' && s.height === 1, `on the range it stays: ${desc()}`);
  return out.join('\n');
})()
