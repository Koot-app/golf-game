// THE SHOT'S HEIGHT FROM THE TARGET VIEW (user request, 2026-12-05: "When hitting an iron shot, you can press W or S to
// hit higher or lower, but that only works when you address the ball. So before I address the ball, I want to be able
// to use those keys ... It won't work in the chipping mechanic because that's how you control the landing zone").
//   - a full shot, looking at the target before stepping in (the scout view): S raises the height a level, W lowers it,
//     the same levels as at address (Low 2 to High 2), and it is still set once you step in; the hint says so
//   - at address it works as before; holding a key down doesn't run through the levels
//   - the height set from the target view is the one the shot is hit with (a higher launch, a lower one)
//   - chipping: in the target view W and S still move the landing spot and leave the height alone; at address they
//     set the chip's height, as before
//   - putting: W and S move the marker, no height
// The keys are real key events on the window, as the player's are.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/height-scout.js "window.__x=1" hscout
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, st = g.state, C = g.CLUBS, YD = 0.9144, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const key = (code, repeat = false) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, repeat, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); };
  const hold = async (code, ms) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); await sleep(ms); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); };
  const hint = () => document.getElementById('hint').textContent.replace(/\s+/g, ' ');
  g.setCourse(1); g.selectHole(0); g.enterHole(); await sleep(400);
  const I7 = C.findIndex((c) => /^7 Iron/.test(c.name)), keep = { x: g.hp.ball.x, z: g.hp.ball.z };
  const back = async (ball = keep, onTee = true) => { g.hp.ball = { ...ball }; g.hp.strokes = 0; g.hp.onTee = onTee; g.setupNextShot(); await sleep(120); };
  // ---- a full shot, in the target view
  st.club = I7; st.view = 'scout'; await sleep(200);
  const h0 = st.height;
  key('KeyS'); const h1 = st.height; key('KeyS'); const h2 = st.height; key('KeyS'); const h3 = st.height;
  say(st.view === 'scout' && h0 === 0 && h1 === 1 && h2 === 2 && h3 === 2, `the target view, 7 iron: S raises it a level a press and stops at High 2 (${[h0, h1, h2, h3].join(' → ')}), still looking at the target`);
  key('KeyW'); key('KeyW'); key('KeyW'); const l1 = st.height; key('KeyW'); const l2 = st.height; key('KeyW');
  say(l1 === -1 && l2 === -2 && st.height === -2, `W lowers it: down to Low 1 (${l1}), Low 2 (${l2}), and no further (${st.height})`);
  key('KeyS'); key('KeyS'); key('KeyS', true); key('KeyS', true);
  say(st.height === 0, `a key held down (its repeats) doesn't run through the levels: back to Mid and it stays (${st.height})`);
  await sleep(300);
  say(/W lower \/ S higher/.test(hint()) && /step in to the ball/.test(hint()), `the target view's hint has it: "…${(hint().match(/F shape.{0,60}/) || [''])[0]}…"`);
  // (set there, it is still set once you step in, and it is what the shot is hit with)
  key('KeyS'); key('Space'); await sleep(150);
  const atAddr = st.view === 'address' && st.height === 1;
  key('KeyS'); const a2 = st.height; key('KeyW'); key('KeyW');
  say(atAddr && a2 === 2 && st.height === 0, `stepping in keeps it (High 1), and at address the keys work as before (${a2}, then ${st.height})`);
  const hit = async (presses) => {
    await back(); st.club = I7; st.view = 'scout'; await sleep(60);
    for (let i = 0; i < Math.abs(presses); i++) key(presses > 0 ? 'KeyS' : 'KeyW');
    const set = st.height; st.aim = g.holeAim(); const tel = g.debugSwing({ back: 1 }); g.endSwing('silent');
    return { set, vla: tel && tel.res ? tel.res.vla : NaN };
  };
  const lo = await hit(-1), mid = await hit(0), hi = await hit(1);
  say(lo.set === -1 && mid.set === 0 && hi.set === 1 && lo.vla < mid.vla - 0.5 && hi.vla > mid.vla + 0.5, `set from the target view, then swung: Low 1 launches at ${lo.vla.toFixed(1)}°, Mid ${mid.vla.toFixed(1)}°, High 1 ${hi.vla.toFixed(1)}°`);
  // ---- chipping: 25 yds short of the middle of the green
  const h = g.hole, L = g.pathNear(h.green.x, h.green.z).s, cp = g.pathPoint(L - 25 * YD);
  await back({ x: cp.x, z: cp.z }, false); st.view = 'scout'; await sleep(150);
  const ch0 = st.height, m0 = st.markDist;
  key('KeyS'); key('KeyW'); const chKeys = st.height;
  await hold('KeyW', 350); const m1 = st.markDist; await hold('KeyS', 500); const m2 = st.markDist;
  say(st.mode === 'chip' && chKeys === ch0 && st.height === ch0 && m1 > m0 + 0.1 && m2 < m1 - 0.1, `chipping, the target view: W and S move the landing spot (${m0.toFixed(1)} → ${m1.toFixed(1)} → ${m2.toFixed(1)} m) and leave the height alone (${ch0})`);
  st.view = 'address'; await sleep(100); key('KeyS'); const chUp = st.height; key('KeyW');
  say(chUp === ch0 + 1 && st.height === ch0, `chipping, at address: they set the chip's height, as before (${ch0} → ${chUp} → ${st.height})`);
  // ---- putting
  const pin = g.hole.pin, spot = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].map(([x, z]) => ({ x: pin.x + x, z: pin.z + z })).find((p) => g.surfaceAt(p.x, p.z) === 'green');
  await back(spot, false); st.view = 'scout'; await sleep(100);
  const ph = st.height; key('KeyS'); key('KeyW'); key('KeyW');
  say(st.mode === 'putt' && st.height === ph, 'putting: no height from W and S');
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.filter((x) => /^(ok|FAIL)/.test(x)).length}`);
  return out.join('\n');
})()
