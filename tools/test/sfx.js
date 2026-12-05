// THE SOUND OF THE STRIKE (user request, 2026-12-05: "the driver sound should initiate as the mouse strikes the ball").
// sounds/driver.wav is cut from the player's own recording by tools/sounds/cut.js; the game plays it at impact.
//   - the file loads and decodes; it starts at the strike (its loudest sample within its first 6 ms) and is level-set
//   - a full driver swing asks for it at impact, before the swing call returns, with the ball on its way
//   - a half swing is quieter than a full one
//   - the other clubs have no recording yet: an iron, a wedge and a putt make no sound
//   - a practice swing strikes no ball: no sound
//   - Sound: Off stops it and is remembered; the button switches it back on (and plays it once, to hear)
// A headless browser has no speakers and no first click, so "played" here means handed to the audio output.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/sfx.js "window.__x=1" sfx
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, st = g.state, C = g.CLUBS, S = g.SFX, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  localStorage.removeItem('golfSound'); g.setSound(true, true);
  // ---- the file
  g.sfxInit(); for (let i = 0; i < 40 && !S.buf.driver; i++) await sleep(100);
  const b = S.buf.driver;
  if (!b) return 'FAIL  sounds/driver.wav did not load';
  const d = b.getChannelData(0); let pk = 0, at = 0; for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > pk) { pk = Math.abs(d[i]); at = i; }
  say(b.duration > 0.12 && b.duration < 0.7 && b.numberOfChannels === 1, `sounds/driver.wav loads: ${(b.duration * 1000).toFixed(0)} ms, mono, ${b.sampleRate} Hz`);
  say(at / b.sampleRate * 1000 < 6 && pk > 0.8 && pk < 0.95, `it starts at the strike: its loudest sample ${(at / b.sampleRate * 1000).toFixed(1)} ms in, level ${pk.toFixed(2)}; it ends at ${Math.abs(d[d.length - 1]).toFixed(4)}`);
  // ---- on the tee of the 1st, swings through the game's own impact
  g.setCourse(1); g.selectHole(0); g.enterHole(); await sleep(300);
  const DR = C.findIndex((c) => c.name === 'Driver'), I7 = C.findIndex((c) => /^7/.test(c.name)), SW = C.findIndex((c) => /sand|^SW/i.test(c.name));
  const keep = { x: g.hp.ball.x, z: g.hp.ball.z };
  const swing = async (ci, back = 1) => {
    st.club = ci; st.aim = g.holeAim(); S.last = null; const n0 = S.played;
    g.debugSwing({ back });
    const r = { last: S.last, played: S.played - n0, flying: !!(g.shot && g.shot.flight) && st.view === 'flight' };
    if (g.shot && g.shot.flight) { const f = g.shot.flight; for (let k = 0; k < 40000 && f.phase !== 'stopped'; k++) g.stepFlight(f, 1 / 120); }
    g.hp.ball = { ...keep }; g.hp.strokes = 0; g.hp.onTee = true; g.setupNextShot(); await sleep(40);
    return r;
  };
  const full = await swing(DR);
  say(full.last && full.last.name === 'driver' && full.last.heard && full.played === 1 && full.flying && full.last.gain > 0.8 && full.last.gain <= 1,
    `a full driver swing plays it at impact, the ball on its way: ${JSON.stringify(full.last && { name: full.last.name, gain: +full.last.gain.toFixed(2), rate: +full.last.rate.toFixed(3) })}`);
  const half = await swing(DR, 0.5);
  say(half.last && half.last.heard && half.last.gain < full.last.gain - 0.1, `a half swing is quieter: ${half.last ? half.last.gain.toFixed(2) : '—'} against ${full.last.gain.toFixed(2)}`);
  const rates = []; for (let i = 0; i < 4; i++) rates.push((await swing(DR)).last.rate);
  say(rates.every((r) => r >= 0.985 && r <= 1.015) && new Set(rates.map((r) => r.toFixed(4))).size > 1, `no two drives quite alike: pitch ${rates.map((r) => r.toFixed(3)).join(', ')} (within 1.5%)`);
  const iron = await swing(I7), wedge = SW >= 0 ? await swing(SW, 0.6) : { last: null, played: 0 };
  say(!iron.last && !iron.played && !wedge.last && !wedge.played && iron.flying, `no recording yet for the other clubs: ${C[I7].name} and ${SW >= 0 ? C[SW].name : 'a wedge'} make no sound`);
  // (a practice swing: no ball struck)
  st.practice = true; const prac = await swing(DR); st.practice = false;
  say(!prac.last && !prac.played, 'a practice swing makes no sound');
  // ---- Sound: Off
  const btn = $('btnSound'); btn.click();
  const off = await swing(DR);
  say(!S.on && /Off/.test(btn.textContent) && localStorage.getItem('golfSound') === '0' && off.last && !off.last.heard && !off.played, `Sound: Off ("${btn.textContent}"): the drive is silent, and it is remembered`);
  const n1 = S.played; btn.click();
  say(S.on && /On/.test(btn.textContent) && localStorage.getItem('golfSound') === '1' && S.played === n1 + 1, `the button switches it back on ("${btn.textContent}") and plays it once`);
  const again = await swing(DR);
  say(again.played === 1, 'and the next drive sounds again');
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.filter((x) => /^(ok|FAIL)/.test(x)).length}`);
  return out.join('\n');
})()
