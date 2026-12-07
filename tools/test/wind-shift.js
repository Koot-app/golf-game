// SHIFTING WIND (user request 2026-12-07): in a career round a hole's wind keeps its strength, but its direction is
// random and new for every stroke (the tee shot too). Drawn from the round, the hole and the stroke number, so it comes
// back the same after leaving and resuming. The arcade and a plain hole keep their fixed wind.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/wind-shift.js 1 wind-shift
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const key = async (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); await sleep(150); };
  // a plain hole off the range: no round, nothing turns
  await key('KeyH'); await sleep(400);
  const d0 = g.state.windDir;
  g.hp.strokes = 3; g.setupNextShot();
  ok(!g.windShifts() && g.state.windDir === d0, `a plain hole: the wind stays put (${d0}°)`);
  await key('KeyH'); await sleep(300);
  // a career rival match
  $('chName').value = 'WIND' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  g.career.cash = 1000; g.careerSave();
  g.openClubhouse(); await sleep(300);
  g.openMatchPicker(); await sleep(400);
  g.teeOffMatch(); await sleep(800);
  ok(/turns: a new direction for every shot/.test($('roundIntro').querySelector('.ri-note').textContent), 'the preview says the wind turns');
  const cond = [...$('riGrid').querySelectorAll('.ri-cond span:first-child')].map((e) => e.textContent);
  ok(cond.length === 9 && cond.every((t) => /mph, its direction shifting|calm/.test(t)), `the preview's holes: strength only ("${cond[0]}")`);
  $('riStart').click(); await sleep(2500);
  ok(!!g.round.match && g.hp.on && g.windShifts(), 'the match started, its wind shifting');
  const H = g.HOLE.wind;
  ok(g.state.windMph === H.mph && g.state.windDir === g.shotWindDir(g.hp.holeIdx, 0), `the tee shot: the hole's ${H.mph} mph, from ${g.state.windDir}° (the card's ${H.from}°)`);
  ok(/turning shot to shot/.test($('htCond').textContent), `the title card: "${$('htCond').textContent}"`);
  const dirs = [];
  for (let k = 0; k < 8; k++) { g.hp.strokes = k; g.setupNextShot(); dirs.push(g.state.windDir); if (g.state.windMph !== H.mph) break; }
  const again = [];
  for (let k = 0; k < 8; k++) { g.hp.strokes = k; g.setupNextShot(); again.push(g.state.windDir); }
  ok(g.state.windMph === H.mph, 'the strength stays the same all hole');
  ok(new Set(dirs).size >= 5 && dirs.every((d) => d >= 0 && d < 360 && d % 5 === 0), `strokes 1–8: ${dirs.join('°, ')}°`);
  ok(again.join() === dirs.join(), 'the same again for the same strokes (leaving and resuming changes nothing)');
  const quad = new Set(); for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) quad.add(Math.floor(g.shotWindDir(i, k) / 90));
  ok(quad.size === 4, 'over the round it comes from every quarter');
  const other = Array.from({ length: 8 }, (_, k) => g.shotWindDir(1, k));
  ok(other.join() !== dirs.join(), `the 2nd hole has its own: ${other.join('°, ')}°`);
  g.showScorecard(); await sleep(300);
  const wr = $('scTable').querySelector('tr:nth-child(3)');
  ok(wr && /↻/.test(wr.textContent) && !wr.querySelector('span[style*="rotate"]'), `the scorecard: no fixed arrows ("${wr && wr.textContent.trim().slice(0, 40)}")`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
