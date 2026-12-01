// TILT RELIEF (user request, 2026-12-01: Tilt was too punishing for a beginner). The cap (TUNE.tiltMax) and the halving
// for a better lie (TUNE.tiltBetterLie), through the game's own tiltFromLie and setBadStreak; then what the cap is worth.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/tilt-relief.js 0 tilt
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, out = [], T = g.TUNE;
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  out.push(`TUNE.tiltMax ${T.tiltMax} · tiltBetterLie ${T.tiltBetterLie}`);
  // a run of shots: [where it was played from, where it finished]; returns the Tilt after each
  const run = (start, shots) => { g.setBadStreak(start); return shots.map(([from, to]) => { g.tiltFromLie(to, from); return g.state.badStreak; }); };
  const cases = [
    ['twelve bad shots in a row, heavy rough to heavy rough', 0, Array(12).fill(['heavy', 'heavy']), [1, 2, 3, 4, 5, 5, 5, 5, 5, 5, 5, 5]],
    ['heavy rough to light rough at Tilt 4', 4, [['heavy', 'light']], [2]],
    ['heavy rough to light rough at Tilt 5', 5, [['heavy', 'light']], [2]],
    ['heavy rough to light rough at Tilt 1', 1, [['heavy', 'light']], [0]],
    ['greenside bunker to light rough at Tilt 3', 3, [['bunker', 'light']], [1]],
    ['fairway bunker to heavy rough at Tilt 2', 2, [['fbunker', 'heavy']], [1]],
    ['light rough to light rough at Tilt 2 (no better)', 2, [['light', 'light']], [3]],
    ['light rough to heavy rough at Tilt 2 (worse)', 2, [['light', 'heavy']], [3]],
    ['fairway to light rough at Tilt 0', 0, [['fairway', 'light']], [1]],
    ['heavy rough to the fairway at Tilt 5', 5, [['heavy', 'fairway']], [0]],
    ['heavy rough to the green at Tilt 5', 5, [['heavy', 'green']], [4]],
    ['a putt off the green into the rough at Tilt 2', 2, [['green', 'light']], [3]],
    ['heavy rough out of bounds at Tilt 2', 2, [['heavy', 'ob']], [3]],
    ['a scramble: tee, heavy, light, heavy, light, fairway', 0, [['fairway', 'heavy'], ['heavy', 'light'], ['light', 'heavy'], ['heavy', 'light'], ['light', 'fairway']], [1, 0, 1, 0, 0]],
  ];
  for (const [name, start, shots, want] of cases) { const got = run(start, shots); say(got.join() === want.join(), `${name}: ${start} → ${got.join(' → ')}${got.join() === want.join() ? '' : ` (wanted ${want.join(' → ')})`}`); }
  g.setBadStreak(12); say(g.state.badStreak === T.tiltMax, `setBadStreak(12) gives ${g.state.badStreak} (a saved round from before the cap comes back at ${T.tiltMax})`);
  g.setBadStreak(0);
  out.push('', 'WHAT TILT ADDS TO THE DIFFICULTY (raw, before Composure), and after Composure 2 (a new career) / 5 / 10:');
  for (const n of [1, 2, 3, 4, 5, 8, 12]) {
    const capped = Math.min(n, T.tiltMax);
    out.push(`   ${n} bad shots in a row: now ${g.tiltPenalty(1, capped).toFixed(2)} (Comp 2 ${g.tiltPenalty(2, capped).toFixed(2)}, 5 ${g.tiltPenalty(5, capped).toFixed(2)}, 10 ${g.tiltPenalty(10, capped).toFixed(2)})${n > T.tiltMax ? ` · before the cap ${g.tiltPenalty(1, n).toFixed(2)} (Comp 2 ${g.tiltPenalty(2, n).toFixed(2)})` : ''}`);
  }
  return out.join('\n');
})()
