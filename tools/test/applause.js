// APPLAUSE (user request, 2026-12-09: "another sound ... applause ... played when you make a decent shot. So it's just a
// nice subdued clapping sound. So I picture landing on the fairway or something, or landing on the green").
//   - sounds/applause.wav loads: mono, about 4.7 s, level-set, faded out
//   - what earns it (applauseFor): a full shot on the green (warmer the closer), one of 150+ yds that stays in the
//     fairway, anything holed; a chip to within 3 ft; a putt holed from 8 ft or more. Not the rough, sand, water, a
//     short fairway shot, a chip left 5 ft away, a short putt or a miss
//   - on a hole it plays (louder and longer the better the shot); on the range it doesn't; Sound: Off silences it
//   - a real drive: the shot's end asks for it with where the ball finished
// A headless browser has no speakers, so "played" means handed to the audio output.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/applause.js "window.__x=1" applause
//   (and the arcade: http://127.0.0.1:8090/arcade/index.html?nohome)
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, S = g.SFX, A = g.APPLAUSE, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  localStorage.removeItem('golfSound'); g.setSound(true, true);
  g.sfxInit(); for (let i = 0; i < 60 && !S.buf.applause; i++) await sleep(100);
  const b = S.buf.applause;
  if (!b) return 'FAIL  sounds/applause.wav did not load';
  const d = b.getChannelData(0); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v));
  say(b.numberOfChannels === 1 && b.duration > 4.5 && b.duration < 5 && pk > 0.8 && pk < 0.95 && Math.abs(d[d.length - 1]) < 0.01, `the recording: ${b.duration.toFixed(2)} s, mono, peak ${pk.toFixed(2)}, faded out`);
  // ---- what earns it
  const FT = 0.3048, cases = [
    ['green, 3 yds from the pin', { surf: 'green', toPin: 3, total: 150 }, 1],
    ['green, 10 yds', { surf: 'green', toPin: 10, total: 150 }, 0.8],
    ['green, 30 yds', { surf: 'green', toPin: 30, total: 180 }, 0.6],
    ['fairway, a 260-yd drive', { surf: 'fairway', toPin: 160, total: 260 }, 0.5],
    ['fairway, a 120-yd lay-up', { surf: 'fairway', toPin: 90, total: 120 }, 0],
    ['rough, 270 yds', { surf: 'rough', toPin: 140, total: 270 }, 0],
    ['fairway bunker', { surf: 'fbunker', toPin: 140, total: 240 }, 0],
    ['water', { surf: 'water', toPin: 40, total: 200 }, 0],
    ['fringe, 15 yds', { surf: 'fringe', toPin: 15, total: 170 }, 0],
    ['holed from the fairway', { holed: true, surf: 'green', toPin: 0, total: 140 }, 1],
    ['a chip to 2 ft', { chip: true, left: 2 * FT, surf: 'green' }, 0.6],
    ['a chip to 5 ft', { chip: true, left: 5 * FT, surf: 'green' }, 0],
    ['a chip-in', { chip: true, holed: true, left: 0, surf: 'green' }, 1],
    ['a putt holed from 12 ft', { putt: true, holed: true, fromFt: 12 }, 0.7],
    ['a putt holed from 25 ft', { putt: true, holed: true, fromFt: 25 }, 1],
    ['a putt holed from 5 ft', { putt: true, holed: true, fromFt: 5 }, 0],
    ['a 30-ft putt missed', { putt: true, holed: false, fromFt: 30, left: 0.5 }, 0],
  ];
  const bad = cases.filter(([, ev, k]) => g.applauseFor(ev) !== k);
  say(!bad.length, bad.length ? `wrong: ${bad.map(([n, ev, k]) => `${n} ${g.applauseFor(ev)} (want ${k})`).join(' · ')}` : `what earns it: ${cases.map(([n, , k]) => `${n} ${k}`).join(' · ')}`);
  // ---- on the range: none
  g.setCourse(1);
  let n0 = S.played; const onRange = !g.hp.on && g.shotApplause({ surf: 'green', toPin: 3, total: 150 });
  say(!g.hp.on && onRange === 0 && S.played === n0, 'on the range: no applause');
  // ---- on a hole: played, warmer louder
  g.selectHole(0); g.enterHole(); await sleep(300);
  n0 = S.played; S.last = null;
  const k1 = g.shotApplause({ surf: 'green', toPin: 3, total: 150 }), loud = S.last;
  const k2 = g.shotApplause({ surf: 'fairway', toPin: 160, total: 260 }), soft = S.last;
  say(g.hp.on && k1 === 1 && k2 === 0.5 && S.played === n0 + 2 && loud.name === 'applause' && loud.heard && soft.heard && loud.gain > soft.gain && loud.gain <= 0.41,
    `on a hole: a shot to 3 yds ${loud.gain.toFixed(2)}, a drive in the fairway ${soft.gain.toFixed(2)}`);
  n0 = S.played; S.last = null;
  say(g.shotApplause({ surf: 'rough', toPin: 140, total: 270 }) === 0 && S.played === n0 && !S.last, 'the rough: nothing');
  // ---- a real drive: the shot's end asks for it
  const st = g.state, DR = g.CLUBS.findIndex((c) => /^Driver/.test(c.name));
  st.club = DR; st.aim = g.holeAim(); A.ev = null;
  g.debugSwing({ back: 1 }); g.endSwing('silent');
  const f = g.shot && g.shot.flight;
  for (let k = 0; f && k < 40000 && f.phase !== 'stopped'; k++) g.stepFlight(f, 1 / 120);
  for (let i = 0; i < 40 && !A.ev; i++) await sleep(50);
  const ev = A.ev, where = ev && g.surfaceAt(g.hp.ball.x + f.p.x, g.hp.ball.z + f.p.z);
  say(ev && ev.surf === where && ev.k === g.applauseFor(ev), ev ? `a real drive: ${ev.total.toFixed(0)} yds into the ${ev.surf} → ${ev.k ? `applause (${ev.k})` : 'none'}` : 'a real drive: the shot\'s end never asked');
  // ---- Sound: Off
  g.setSound(false, true); n0 = S.played;
  const kOff = g.shotApplause({ surf: 'green', toPin: 3, total: 150 });
  say(kOff === 1 && S.played === n0 && S.last && !S.last.heard, 'Sound: Off: silent');
  g.setSound(true, true);
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.filter((x) => /^(ok|FAIL)/.test(x)).length}`);
  return out.join('\n');
})();
