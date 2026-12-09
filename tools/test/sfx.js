// THE GAME'S SOUNDS (user request, 2026-12-05: "the driver sound should initiate as the mouse strikes the ball"; then
// "other sound effects for a long iron, short iron, and a chip, and a ball dropping in a hole"; then the putt). The files in sounds/
// are cut from the player's own recordings by tools/sounds/cut.js; the game plays them at the instant of their event.
//   - every file loads and decodes, starts with its sound (the strike within its first milliseconds) and is level-set
//   - which club plays which: the driver and 3 wood the driver's, the hybrids and 4-6 irons the long iron's, the 7 iron
//     to the wedges the short iron's, any club in the chipping swing the chip's
//   - a full swing asks for its sound at impact, before the swing call returns, with the ball on its way; a half swing
//     is quieter; a driver is louder than an iron, an iron than a wedge; no two strikes are quite alike
//   - a chip plays the chip's, a longer one louder
//   - the ball dropping in the cup: a holed putt, a chip-in and a hole-out each play it once; a miss doesn't
//   - a putt plays the putt's, a harder one louder. A practice swing strikes no ball: no sound
//   - Sound: Off stops them all and is remembered; the button switches it back on (and plays one, to hear)
// A headless browser has no speakers and no first click, so "played" here means handed to the audio output.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/sfx.js "window.__x=1" sfx
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, st = g.state, C = g.CLUBS, S = g.SFX, YD = 0.9144, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  localStorage.removeItem('golfSound'); g.setSound(true, true);
  // ---- the files
  const NAMES = ['driver', 'long-iron', 'short-iron', 'chip', 'putt', 'hole'];
  g.sfxInit(); for (let i = 0; i < 60 && !NAMES.every((n) => S.buf[n]); i++) await sleep(100);
  const missing = NAMES.filter((n) => !S.buf[n]);
  if (missing.length) return `FAIL  did not load: ${missing.map((n) => `sounds/${n}.wav`).join(', ')}`;
  const look = (n) => { const b = S.buf[n], d = b.getChannelData(0); let pk = 0, at = 0, first = -1; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) { pk = a; at = i; } } for (let i = 0; i < d.length && first < 0; i++) if (Math.abs(d[i]) > pk * 0.25) first = i; return { ms: b.duration * 1000, mono: b.numberOfChannels === 1, pk, at: at / b.sampleRate * 1000, first: first / b.sampleRate * 1000, end: Math.abs(d[d.length - 1]) }; };
  const F = Object.fromEntries(NAMES.map((n) => [n, look(n)]));
  say(NAMES.every((n) => F[n].mono && F[n].pk > 0.8 && F[n].pk < 0.95 && F[n].end < 0.01), `all six load, mono, at one level, faded out: ${NAMES.map((n) => `${n} ${F[n].ms.toFixed(0)} ms (${F[n].pk.toFixed(2)})`).join(' · ')}`);
  say(['driver', 'long-iron', 'chip', 'putt'].every((n) => F[n].at < 6) && F['short-iron'].first < 3 && F['short-iron'].at < 20,
    `a strike's file starts at the strike: loudest ${['driver', 'long-iron', 'chip', 'putt'].map((n) => `${n} ${F[n].at.toFixed(1)} ms`).join(', ')} in; the short iron's ball at ${F['short-iron'].first.toFixed(1)} ms, its turf at ${F['short-iron'].at.toFixed(1)}`);
  say(F.hole.ms > 800 && F.hole.at < 90, `the hole's is the whole rattle, ${F.hole.ms.toFixed(0)} ms, the ball landing in the cup ${F.hole.at.toFixed(0)} ms in`);
  // ---- which club plays which
  const by = {}; for (const c of C) { const n = g.sfxClub(c, false) || 'none'; (by[n] = by[n] || []).push(c.name); }
  const has = (n, ...names) => names.every((x) => (by[n] || []).includes(x));
  say(has('driver', 'Driver', '3 Wood') && has('long-iron', '2 Hybrid', '3 Hybrid', '4 Iron', '5 Iron', '6 Iron') && has('short-iron', '7 Iron', '9 Iron', 'Pitching Wedge', 'Sand Wedge') && !by.none && C.every((c) => g.sfxClub(c, true) === 'chip'),
    `each club's sound: ${Object.entries(by).map(([n, a]) => `${n}: ${a.join(', ')}`).join(' · ')} · chipping: the chip's, any club`);
  // ---- on the tee of the 1st, swings through the game's own impact
  const tee = async () => { g.setCourse(1); g.selectHole(0); g.enterHole(); await sleep(300); };
  await tee();
  const ci = (re) => C.findIndex((c) => re.test(c.name)), DR = ci(/^Driver/), W3 = ci(/^3 Wood/), I5 = ci(/^5 Iron/), I7 = ci(/^7 Iron/), SW = ci(/^Sand/);
  const keep = { x: g.hp.ball.x, z: g.hp.ball.z };
  const back = async (ball = keep, onTee = true) => { g.hp.ball = { ...ball }; g.hp.strokes = 0; g.hp.onTee = onTee; g.setupNextShot(); await sleep(60); };
  const swing = async (club, len = 1, reset = true) => {
    if (club >= 0) st.club = club; if (st.mode !== 'putt' && st.mode !== 'chip') st.aim = g.holeAim(); S.last = null; const n0 = S.played;
    g.debugSwing({ back: len }); g.endSwing('silent');      // (a putt's scripted swing is left open: close it)
    const r = { last: S.last, played: S.played - n0, flying: st.view === 'flight' };
    if (reset) { const f = g.shot && g.shot.flight; if (f) for (let k = 0; k < 40000 && f.phase !== 'stopped'; k++) g.stepFlight(f, 1 / 120); await back(); }
    return r;
  };
  const full = await swing(DR);
  say(full.last && full.last.name === 'driver' && full.last.heard && full.played === 1 && full.flying && full.last.gain > 0.8 && full.last.gain <= 1,
    `a full driver swing plays the driver's at impact, the ball on its way: volume ${full.last ? full.last.gain.toFixed(2) : '—'}`);
  const half = await swing(DR, 0.5);
  say(half.last && half.last.heard && half.last.gain < full.last.gain - 0.1, `a half swing is quieter: ${half.last ? half.last.gain.toFixed(2) : '—'} against ${full.last.gain.toFixed(2)}`);
  const w3 = await swing(W3), i5 = await swing(I5), i7 = await swing(I7), sw = await swing(SW);
  const nm = (r) => (r.last ? `${r.last.name} ${r.last.gain.toFixed(2)}` : 'none');
  say(w3.last && w3.last.name === 'driver' && i5.last && i5.last.name === 'long-iron' && i7.last && i7.last.name === 'short-iron' && sw.last && sw.last.name === 'short-iron' && [w3, i5, i7, sw].every((r) => r.played === 1 && r.flying)
    && full.last.gain > i5.last.gain && i5.last.gain > i7.last.gain, `full swings: 3 wood ${nm(w3)} · 5 iron ${nm(i5)} · 7 iron ${nm(i7)} · sand wedge ${nm(sw)} (the driver ${full.last.gain.toFixed(2)})`);
  const rates = []; for (let i = 0; i < 4; i++) rates.push((await swing(I7)).last.rate);
  say(rates.every((r) => r >= 0.985 && r <= 1.015) && new Set(rates.map((r) => r.toFixed(4))).size > 1, `no two strikes quite alike: pitch ${rates.map((r) => r.toFixed(3)).join(', ')} (within 1.5%)`);
  st.practice = true; const prac = await swing(DR); st.practice = false;
  say(!prac.last && !prac.played, 'a practice swing makes no sound');
  // ---- a chip: 25 yds short of the middle of the green
  const h = g.hole, L = g.pathNear(h.green.x, h.green.z).s, cp = g.pathPoint(L - 25 * YD), chipAt = { x: cp.x, z: cp.z };
  await back(chipAt, false);
  const isChip = st.mode === 'chip', c1 = await swing(-1, 0.3, false); await back(chipAt, false);
  const c2 = await swing(-1, 0.9, false);
  say(isChip && c1.last && c1.last.name === 'chip' && c1.played === 1 && c2.last && c2.last.name === 'chip' && c2.last.gain > c1.last.gain && c1.last.gain >= 0.3 && c2.last.gain <= 0.65,
    `chipping (${g.surfaceAt(chipAt.x, chipAt.z)}, ${C[st.club].name}): the chip's sound, a short one ${c1.last ? c1.last.gain.toFixed(2) : '—'}, a long one ${c2.last ? c2.last.gain.toFixed(2) : '—'}`);
  // (it goes in: the chip's own cup)
  // (since 2026-12-09 a chip-in or a hole-out earns applause too, after the cup's sound: tools/test/applause.js)
  let n0 = S.played, a0 = g.APPLAUSE.n; S.last = null; g.shot.flight.phase = 'holed'; g.advanceHole(); await sleep(60);
  say(S.played === n0 + 2 && g.APPLAUSE.n === a0 + 1 && S.last && S.last.name === 'applause' && g.hp.done, `a chip-in drops with the hole's sound, once, then applause, and the hole is done`);
  // ---- putting: 1.5 m from the pin
  await tee();
  const pin = g.hole.pin, spot = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].map(([x, z]) => ({ x: pin.x + x, z: pin.z + z })).find((p) => g.surfaceAt(p.x, p.z) === 'green');
  await back(spot, false);
  const isPutt = st.mode === 'putt', pt = await swing(-1, 0.3, false);
  say(isPutt && !!g.puttRun && pt.last && pt.last.name === 'putt' && pt.last.heard && pt.played === 1 && pt.last.gain >= 0.3 && pt.last.gain <= 0.75, `a putt plays the putt's at impact: volume ${pt.last ? pt.last.gain.toFixed(2) : '—'} (the ball leaves at ${g.puttRun ? g.puttRun.res.v0.toFixed(2) : '—'} m/s)`);
  // (a miss: it stops a metre wide)
  let q = g.puttRun.sim; q.p.x = g.green.hole.x + 1; q.p.z = g.green.hole.z; q.v.x = 0; q.v.z = -0.05; n0 = S.played;
  g.advanceHole(); await sleep(60);
  say(S.played === n0 && !g.hp.done, 'a missed putt: no sound from the hole');
  // (and in: rolled at the cup from 15 cm)
  const pt2 = await swing(-1, 0.9, false);
  say(pt2.last && pt2.last.name === 'putt' && pt2.last.gain > pt.last.gain, `a harder putt is louder: ${pt2.last ? pt2.last.gain.toFixed(2) : '—'} (${g.puttRun ? g.puttRun.res.v0.toFixed(2) : '—'} m/s) against ${pt.last.gain.toFixed(2)}`);
  q = g.puttRun.sim; q.p.x = g.green.hole.x; q.p.z = g.green.hole.z + 0.15; q.v.x = 0; q.v.z = -0.8; q.phase = 'roll'; n0 = S.played; S.last = null;
  g.advanceHole(); await sleep(60);
  say(q.holed && S.played === n0 + 1 && S.last && S.last.name === 'hole' && g.hp.done, 'a holed putt drops with the hole\'s sound, once');
  // ---- a hole-out with a full shot
  await tee(); await swing(I7, 1, false); n0 = S.played; a0 = g.APPLAUSE.n; S.last = null;
  g.shot.flight.phase = 'stopped'; g.shot.flight.holed = true; g.shot.holed = true; g.advanceHole(); await sleep(60);
  say(S.played === n0 + 2 && g.APPLAUSE.n === a0 + 1 && S.last && S.last.name === 'applause', 'a full shot that goes in: the same');
  // ---- Sound: Off
  await tee();
  const btn = $('btnSound'); btn.click();
  const off = await swing(DR);
  say(!S.on && /Off/.test(btn.textContent) && localStorage.getItem('golfSound') === '0' && off.last && !off.last.heard && !off.played, `Sound: Off ("${btn.textContent}"): the drive is silent, and it is remembered`);
  const n1 = S.played; btn.click();
  say(S.on && /On/.test(btn.textContent) && localStorage.getItem('golfSound') === '1' && S.played === n1 + 1, `the button switches it back on ("${btn.textContent}") and plays one`);
  const again = await swing(DR);
  say(again.played === 1, 'and the next drive sounds again');
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.filter((x) => /^(ok|FAIL)/.test(x)).length}`);
  return out.join('\n');
})()
