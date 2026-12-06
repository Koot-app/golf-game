// PRACTICE SWINGS ARE NEVER ON WHEN A HOLE STARTS (user report 2026-12-06: "I started a match and the practice swing
// function is on by default. I don't want this on by default ever"). P turned it on earlier (on the range, or in a match
// when a press isn't open) and it stayed on. Turned on with P, then: a hole on the course (H), a career rival match
// (a local career), and P in a match with no press open turning it on mid-round, then the next hole.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/practice-off.js 1 practice-off
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const key = async (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); await sleep(150); };
  const shown = () => `${g.state.practice} / "${$('btnPractice').textContent}"`;
  // the range: P on, then H onto the course
  await key('KeyP');
  ok(g.state.practice === true, `P turns it on on the range (${shown()})`);
  await key('KeyH'); await sleep(400);
  ok(g.hp.on && g.state.practice === false && /Off/.test($('btnPractice').textContent) && !$('tbPractice').classList.contains('on'), `a hole starts with it off (${shown()})`);
  await key('KeyP'); ok(g.state.practice === true, 'P still turns it on during a hole');
  await key('KeyH'); await sleep(300);                               // back to the range: it stays as you left it there
  // a career rival match
  $('chName').value = 'PRAC' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  g.career.cash = 1000; g.careerSave();
  if (!g.state.practice) await key('KeyP');
  ok(g.state.practice === true, 'on again before the match');
  g.openClubhouse(); await sleep(300);
  g.openMatchPicker(); await sleep(400);
  g.teeOffMatch(); await sleep(800);
  $('riStart') && $('riStart').click(); await sleep(2500);
  ok(!!g.round.match && g.hp.on, 'the match started');
  ok(g.state.practice === false, `the match's first hole: off (${shown()})`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
