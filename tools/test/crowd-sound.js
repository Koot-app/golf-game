// CROWD SOUNDS (user request 2026-12-07: "Add crowd sounds for the Blackwater Championship"). Since the same day the
// user's own recordings (sounds/crowd/): a crowd between shots, applause, a roar, a groan, and a cheer on the 1st tee.
//   - none of it in a rival match at Blackwater; in the Championship the murmur plays looking down the hole, and goes
//     quiet stepping in to the ball and while it's moving; Sound: Off silences it; it's gone once the event is left
//   - the sounds: the murmur loops without a seam, the applause builds and dies away
//   - what the crowd makes of each kind of result, and a real drive and a real putt reach it
// A headless browser has no speakers: "heard" means handed to the audio output.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/crowd-sound.js "window.__x=1" crowd
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, CR = g.CROWD, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  g.setSound(true, true); g.sfxInit();
  $('chName').value = 'CRD' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  Object.assign(g.career, { cash: 500000, rep: 500, tierMax: 4, tier: 4, history: [{ tour: 'classic', format: 'stroke', stake: 0, place: 2, result: '2nd in the Classic', net: 0, date: 1 }] });     // (a top 3 in the Classic opens it: IN ORDER) g.careerSave();
  // a rival match at Blackwater: silence
  g.openClubhouse(); await sleep(300); g.openMatchPicker(); await sleep(400); g.teeOffMatch(); await sleep(800); $('riStart').click(); await sleep(2000);
  g.crowdTick();
  ok(g.round.match && !CR.mur && g.crowdReact({ holed: true, surf: 'green', toPin: 0, total: 150 }) === null && g.crowdReact({ holed: false, surf: 'fairway', toPin: 120, total: 200 }) === null, 'a rival match at Blackwater: no crowd to hear, and no applause for a good shot (2026-12-09: only with the crowd watching)');
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH', bubbles: true })); await sleep(800);
  if (g.career.match) { g.career.match = null; g.careerSave(); }
  // the Championship
  g.openClubhouse(); await sleep(300); g.openTours(); await sleep(400);
  document.querySelector('button[data-tour="blackwater"]').click(); await sleep(1200);
  $('riStart').click(); await sleep(3000);
  for (let i = 0; i < 50 && !g.crowdBufs(); i++) await sleep(200);          // (the recordings load the first time they're wanted)
  g.crowdTick(); await sleep(100);
  ok(g.galleryOn() && CR.mur && CR.mur.on && g.state.view === 'scout', 'the Championship, looking down the 1st: the murmur is on');
  g.state.view = 'address'; g.crowdTick();
  const quiet = CR.mur && !CR.mur.on;
  g.state.view = 'scout'; g.crowdTick();
  ok(quiet && CR.mur.on, 'stepping in to the ball it goes quiet, and comes back after');
  g.setSound(false, true); g.crowdTick();
  const off = CR.mur && !CR.mur.on && g.crowdPlay('clap', 1) === false;
  g.setSound(true, true); g.crowdTick();
  ok(off && CR.mur.on, 'Sound: Off silences the crowd too');
  // the sounds themselves: the user's recordings (sounds/crowd/), loaded
  const B = g.crowdBufs(), sr = B.ambient.sampleRate, m = B.ambient.getChannelData(0);
  const db = (d, a, b) => { let s = 0, n = 0; for (let i = Math.round(a * sr); i < Math.round(b * sr) && i < d.length; i++) { s += d[i] * d[i]; n++; } return 20 * Math.log10(Math.sqrt(s / Math.max(1, n)) + 1e-9); };
  const E = Math.round(B.loopEnd * sr), seam = Math.abs(m[0] - m[E]);
  const jump = Math.max(...[...Array(Math.round(sr * 0.02))].map((_, i) => Math.abs((i ? m[i] : m[E]) - (i ? m[i - 1] : m[E - 1]))));
  const steady = Math.max(...[...Array(Math.floor(B.loopEnd))].map((_, s) => Math.abs(db(m, s, s + 1) - db(m, 0, B.loopEnd))));
  ok(B.loopEnd > 18 && seam < 1e-6 && jump < 0.2 && steady < 12, `the crowd between shots: both ambient cheers in one ${B.loopEnd.toFixed(1)} s loop, no seam (${seam.toExponential(1)}), every second within ${steady.toFixed(1)} dB of the whole`);
  ok(['intro', 'roar', 'groan'].every((k) => B[k] && B[k].duration > 5) && B.applause && B.applause.duration > 4, `the recordings: intro ${B.intro.duration.toFixed(1)} s, roar ${B.roar.duration.toFixed(1)} s, groan ${B.groan.duration.toFixed(1)} s, applause ${B.applause.duration.toFixed(1)} s`);
  ok(CR.intros === 1 && CR.introFor === g.round.tour, `the cheer on the 1st tee, once (${CR.intros})`);
  g.crowdTick(); ok(CR.intros === 1, 'and not again on the next tick');
  // what the crowd makes of each result
  const cases = [
    ['a 30 ft putt holed', { putt: true, holed: true, left: 0, fromFt: 30 }, 'roar'],
    ['a 10 ft putt holed', { putt: true, holed: true, left: 0, fromFt: 10 }, 'clap'],
    ['a tap-in', { putt: true, holed: true, left: 0, fromFt: 2 }, 'applause'],
    ['a 12 ft putt lipping out', { putt: true, holed: false, lip: true, left: 0.2, fromFt: 12 }, 'groan'],
    ['a 4 ft putt missed', { putt: true, holed: false, left: 0.3, fromFt: 4 }, null],
    ['a 50 ft putt laid dead', { putt: true, holed: false, left: 0.5, fromFt: 50 }, 'applause'],
    ['a chip-in', { chip: true, holed: true, left: 0, surf: 'green' }, 'roar'],
    ['a chip that just misses', { chip: true, holed: false, left: 0.25, surf: 'green' }, 'groan'],
    ['a chip to 15 ft', { chip: true, holed: false, left: 4.5, surf: 'green' }, null],
    ['an approach holed', { holed: true, surf: 'green', toPin: 0, total: 150 }, 'roar'],
    ['an approach to 3 yds', { holed: false, surf: 'green', toPin: 3, total: 150 }, 'clap'],
    ['an approach to 20 yds', { holed: false, surf: 'green', toPin: 20, total: 150 }, 'applause'],
    ['in the water', { holed: false, surf: 'water', toPin: 40, total: 200 }, 'groan'],
    ['out of bounds', { holed: false, surf: 'ob', toPin: 200, total: 250 }, 'groan'],
    ['a 285-yd drive in the fairway', { holed: false, surf: 'fairway', toPin: 150, total: 285, tee: true, par: 4 }, 'applause'],
    ['a 160-yd shot in the fairway', { holed: false, surf: 'fairway', toPin: 90, total: 160, tee: false, par: 4 }, 'applause'],
    ['a 120-yd shot in the fairway', { holed: false, surf: 'fairway', toPin: 60, total: 120, tee: false, par: 4 }, null],
    ['a drive in the rough', { holed: false, surf: 'heavy', toPin: 150, total: 280, tee: true, par: 4 }, null],
  ];
  const got = cases.map(([t, ev, want]) => { CR.last = null; const r = g.crowdReact(ev); return { t, want, kind: r && r[0], k: r && r[1], heard: !!(CR.last && CR.last.heard) }; });
  const wrong = got.filter((x) => x.kind !== (x.want || null) && !(x.want === null && x.kind === null));
  ok(!wrong.length && got.every((x) => !x.kind || x.heard), `the reactions:\n     ${got.map((x) => `${x.t}: ${x.kind ? `${x.kind} ${x.k}` : 'nothing'}${x.kind && !x.heard ? ' (NOT heard)' : ''}`).join('\n     ')}`);
  const tap = got[2], ten = got[1], dead = got[5];
  ok(tap.k < ten.k && dead.k < ten.k, 'a tap-in and a lag get a polite ripple (the applause), a 10-footer more (the cheer)');
  // a real drive and a real putt reach it
  CR.ev = null; const st = g.state, C = g.CLUBS;
  st.club = C.findIndex((x) => /^Driver/.test(x.name)); st.aim = g.holeAim();
  g.debugSwing({ back: 1 }); g.endSwing('silent');
  for (let i = 0; i < 100 && !(CR.ev && !CR.ev.putt && !CR.ev.chip); i++) await sleep(200);
  ok(CR.ev && !CR.ev.putt && CR.ev.tee === true, `a real drive: the crowd saw it finish (${CR.ev ? `${CR.ev.surf}, ${CR.ev.total.toFixed(0)} yds: ${CR.ev.r ? CR.ev.r.join(' ') : 'nothing'}` : 'nothing'})`);
  const pin = g.hole.pin, spot = [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].map(([x, z]) => ({ x: pin.x + x, z: pin.z + z })).find((p) => g.surfaceAt(p.x, p.z) === 'green');
  g.hp.ball = { ...spot }; g.hp.onTee = false; g.hp.strokes = 2; g.setupNextShot(); await sleep(800);
  CR.ev = null; g.debugSwing({ back: 0.25 }); g.endSwing('silent');
  for (let i = 0; i < 60 && !(CR.ev && CR.ev.putt); i++) await sleep(200);
  ok(CR.ev && CR.ev.putt, `a real putt: the crowd saw it finish (${CR.ev ? `from ${CR.ev.fromFt.toFixed(1)} ft, ${CR.ev.holed ? 'holed' : 'missed'}: ${CR.ev.r ? CR.ev.r.join(' ') : 'nothing'}` : 'nothing'})`);
  // A LONG PUTT'S CHEER, EARLY (user request 2026-12-07: "have the audio clip start maybe a second or 2 seconds
  // earlier"): a putt of about 30 ft that drops, struck for real; the roar goes up CROWD.lead s before it does, once
  const far = [...Array(72)].map((_, i) => ({ x: pin.x + Math.sin(i * 5 * Math.PI / 180) * 30 * 0.3048, z: pin.z + Math.cos(i * 5 * Math.PI / 180) * 30 * 0.3048 })).find((p) => g.surfaceAt(p.x, p.z) === 'green');
  g.hp.ball = { ...far }; g.hp.onTee = false; g.setupNextShot(); await sleep(800);
  const G = g.green, skid = g.PUTT.skidPureFt, run = (v0, a) => { const q = g.createPutt(G, v0, a, skid); for (let n = 0; q.phase === 'roll' && n < 240 * 40; n++) g.stepPutt(q, 1 / 240); return q; };
  let hit = null;
  for (let a = -12; a <= 12 && !hit; a += 0.25) for (let v0 = 1.2; v0 <= 4.5 && !hit; v0 += 0.04) { const q = run(v0, a); if (q.holed) hit = { v0, a, T: q.t }; }
  if (!hit) ok(false, `a long putt that drops: none found from ${G.distFt.toFixed(0)} ft`);
  else {
    // first a long one that comes up short: no early cheer
    g.state.aim = hit.a; g.strikePutt({ v0: hit.v0 * 0.75, start: 0, skidFt: skid, flags: [] });
    const S = g.puttRun; for (let i = 0; i < 400 && !S.done; i++) await sleep(25);
    ok(S.crowdAt === null && !S.crowdEarly && !S.sim.holed, `the same putt struck short: no early cheer (${S.crowdAt})`);
    g.hp.ball = { ...far }; g.setupNextShot(); await sleep(800);
    const again = (() => { const q = g.createPutt(g.green, hit.v0, hit.a, skid); for (let n = 0; q.phase === 'roll' && n < 240 * 40; n++) g.stepPutt(q, 1 / 240); return q; })();
    if (!again.holed) out.push('INFO the green was set up again differently: the holed putt no longer drops');
    const n0 = CR.heard; let when = null;
    g.state.aim = hit.a; g.strikePutt({ v0: hit.v0, start: 0, skidFt: skid, flags: [] });
    const P = g.puttRun;
    for (let i = 0; i < 400 && !P.done; i++) { await sleep(25); if (when === null && CR.heard > n0) when = P.sim.t; }
    await sleep(300);
    ok(Math.abs(P.crowdAt - (hit.T - CR.lead)) < 0.05 && when !== null && when >= P.crowdAt - 0.01 && when < hit.T - CR.lead + 0.3 && CR.last.kind === 'roar',
      `a ${G.distFt.toFixed(0)} ft putt that drops at ${hit.T.toFixed(2)} s: the roar goes up at ${when === null ? 'never' : when.toFixed(2)} s, ${when === null ? '?' : (hit.T - when).toFixed(2)} s before`);
    ok(P.sim.holed && CR.ev && CR.ev.r && CR.ev.r[0] === 'roar' && CR.heard - n0 === 1, `and once: when it drops, nothing more (${CR.heard - n0} played)`);
  }
  // leaving the event: the murmur goes
  const sw = g.swing ? g.swing.active : '?';
  g.leaveHole(); await sleep(800); g.crowdTick();
  out.push(`INFO leaving: swing active ${sw}, round ${g.round.on}, tour ${!!g.round.tour}`);
  ok(!CR.mur && !g.galleryOn(), `withdrawn: the murmur is gone${CR.mur || g.galleryOn() ? ` (mur ${!!CR.mur}, gallery ${g.galleryOn()}, round ${g.round.on}, tour ${!!g.round.tour}, hole ${g.hp.on})` : ''}`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
