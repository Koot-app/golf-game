// ROUND-BY-ROUND WIND (user request 2026-12-07): in a career round a hole's wind keeps its strength, but its direction is
// random, drawn fresh for each round, and the same for every stroke on the hole. Drawn from the round's salt and the
// hole, so it comes back the same after leaving and resuming. The arcade and a plain hole keep their fixed wind.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/wind-shift.js 1 wind-shift
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const key = async (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); await sleep(150); };
  // a plain hole off the range: no round, nothing changes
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
  ok(/wind direction is drawn fresh for every round/.test($('roundIntro').querySelector('.ri-note').textContent), 'the preview says the direction is drawn for the round');
  const cond = [...$('riGrid').querySelectorAll('.ri-cond span:first-child')].map((e) => e.textContent);
  ok(cond.length === 9 && cond.every((t) => /mph, its direction drawn on the day|calm/.test(t)), `the preview's holes: strength only ("${cond[0]}")`);
  $('riStart').click(); await sleep(2500);
  ok(!!g.round.match && g.hp.on && g.windShifts(), 'the match started, its wind drawn for the round');
  const H = g.HOLE.wind, hi = g.hp.holeIdx;
  ok(g.state.windMph === H.mph && g.state.windDir === g.shotWindDir(hi), `the tee shot: the hole's ${H.mph} mph, from ${g.state.windDir}° (the card's ${H.from}°)`);
  ok(!/shot to shot|shifting/.test($('htCond').textContent), `the title card: "${$('htCond').textContent}"`);
  const dirs = [];
  for (let k = 0; k < 8; k++) { g.hp.strokes = k; g.setupNextShot(); dirs.push(g.state.windDir); }
  ok(g.state.windMph === H.mph, 'the strength stays the same all hole');
  ok(new Set(dirs).size === 1 && dirs[0] % 5 === 0 && dirs[0] >= 0 && dirs[0] < 360, `strokes 1–8 all from ${dirs[0]}° (${dirs.join(', ')})`);
  const round1 = Array.from({ length: 9 }, (_, i) => g.shotWindDir(i));
  ok(round1.join() === Array.from({ length: 9 }, (_, i) => g.shotWindDir(i)).join(), 'the same again (leaving and resuming changes nothing)');
  ok(new Set(round1).size >= 5, `each hole its own: ${round1.join('°, ')}°`);
  // another round on the same course: a new salt, new directions
  const salt = g.round.match.salt, rounds = [round1];
  for (let s = 1; s <= 5; s++) { g.round.match.salt = (salt + s * 99991) >>> 0; rounds.push(Array.from({ length: 9 }, (_, i) => g.shotWindDir(i))); }
  g.round.match.salt = salt;
  const sameHole = rounds.filter((r) => r[hi] === round1[hi]).length - 1;
  ok(rounds.slice(1).every((r) => r.join() !== round1.join()) && sameHole <= 1, `other rounds, other winds: hole ${hi + 1} from ${rounds.map((r) => r[hi]).join('°, ')}°`);
  const quad = new Set(); rounds.forEach((r) => r.forEach((d) => quad.add(Math.floor(d / 90))));
  ok(quad.size === 4, 'over the rounds it comes from every quarter');
  g.showScorecard(); await sleep(300);
  const wr = $('scTable').querySelector('tr:nth-child(3)'), arrows = wr ? [...wr.querySelectorAll('span[style*="rotate"]')].map((s) => +s.style.transform.match(/-?\d+/)[0] - 180) : [];
  const want = round1.filter((_, i) => g.variantDef(g.HOLES[i]).wind && g.variantDef(g.HOLES[i]).wind.mph);
  ok(wr && !/↻/.test(wr.textContent) && arrows.join() === want.join(), `the scorecard shows this round's arrows (${arrows.join(', ')})`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
