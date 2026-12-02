// FINISH THE ROUND AFTER A MATCH IS DECIDED (user request, 2026-12-02: a rival match decided early ends the round
// unless you play on, and players didn't know that playing on still posts a score, for the handicap and the course
// record). A profile plays a rival match at the muni, wins every hole so it's decided early, then finishes the nine
// from the payoff screen. Checks: the payoff screen offers to finish the round and says the score counts; the holes
// left are played (the rival too); after the 9th the round is recorded for the handicap and goes on the course-record
// plaque. Needs a dev server (a fresh one: the muni's record must be free).
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/match-play-on.js 0 playon
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = 'Po' + (Date.now() % 100000); $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return `sign-up failed: ${$('chErr').textContent}`;
  g.career.cash = 1000; g.careerSave(); await sleep(1500);
  await g.loadRecords(true);
  g.openMatchPicker(); await sleep(400);
  g.teeOffMatch(); await sleep(800);
  $('riStart').click(); await sleep(2500);
  const m = g.career.match, PARS = g.HOLES.map((h) => h.par);
  if (!m || !g.round.match) return 'the match did not start';
  let decidedAt = -1, offer = '', note = '';
  for (let i = 0; i < 9; i++) {
    for (let k = 0; k < 40 && g.hp.holeIdx !== i; k++) await sleep(100);
    try { g.closeToss(); } catch { /* no toss */ }
    g.npc.plan = null;                                   // (his shots aren't played out on screen: his score is rolled all the same)
    g.hp.strokes = Math.max(1, PARS[i] - 1); g.hp.putts = 1; g.hp.pen = 0;
    g.finishHole();
    for (let k = 0; k < 120 && !(g.round.scores[i]); k++) await sleep(100);      // (the rival plays the hole out first)
    await sleep(700);
    if (m.settled && decidedAt < 0) {
      decidedAt = i;
      for (let k = 0; k < 30 && !$('ocCard_on'); k++) await sleep(100);
      const b = $('ocCard_on');
      offer = b ? b.textContent : ''; note = (document.querySelector('#ocCard .oc-on') || {}).textContent || '';
      if (window.__SHOT) return 'payoff screen';         // (a screenshot of it: stop here)
      if (!b) break;
      b.click(); await sleep(1500);
      continue;
    }
    if (i < 8) { g.scorecardNext(); await sleep(1200); }
  }
  say(decidedAt >= 0 && decidedAt < 8, `the match was decided early, after hole ${decidedAt + 1}`);
  say(/Finish the round/.test(offer), `the payoff screen offers: "${offer}"`);
  say(/counts/.test(note), `and says why: "${note}"`);
  const played = g.round.scores.filter(Boolean).length, rivals = m.holes.filter(Boolean).length;
  say(played === 9 && rivals === 9, `all nine holes played (yours ${played}, the rival's ${rivals})`);
  const r = (g.career.rounds || []).slice(-1)[0];
  say(r && r.gross === PARS.reduce((a, x) => a + x - 1, 0), `the round is recorded for the handicap: ${r && `${r.gross} on par ${r.par}`}`);
  await sleep(1500); await g.loadRecords(true); await sleep(300);
  say(g.recs && g.recs[1] && g.recs[1].id === g.session.id, `and it's on the course-record plaque: ${g.recs && g.recs[1] && `${g.recs[1].name} ${g.recs[1].gross}`}`);
  return out.join('\n');
})()
