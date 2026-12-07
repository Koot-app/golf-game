// LEAVING A CAREER ROUND (user report 2026-12-06: "when you forfeit a match, it takes you to the driving range. It should
// take you to your clubhouse screen"): a rival match forfeited (the Forfeit button, and H), one already decided and
// walked off before the end, and an invitational withdrawn from all end in the clubhouse (roundToClubhouse). A career on
// this PC only (nothing sent to the server); confirm() always says yes.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/leave-round.js
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [];
  $('chName').value = 'FF' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  g.career.cash = 50000;
  const where = (t) => out.push(`${t}: clubhouse ${$('clubhouse').classList.contains('on')}${$('clubhouse').classList.contains('friends') ? ' (friends)' : ''}, hole ${document.body.classList.contains('hole')}, beating ${$('beating').classList.contains('on')}`);
  const startMatch = async () => { g.openClubhouse(); await sleep(200); g.openMatchPicker(); await sleep(200); g.teeOffMatch(); await sleep(300); g.closeRoundIntro(); g.startMatch(); await sleep(900); };
  for (const how of ['quit', 'leave']) {
    await startMatch();
    if (how === 'quit') g.quitRound(); else g.leaveHole();
    await sleep(800); where(`rival match forfeited (${how})`);
  }
  // a rival match already decided, walked off before the last hole
  await startMatch();
  g.career.match.holes = Array.from({ length: 6 }, () => ({ me: 3, npc: 6, putts: 1, pen: 0, par: 4 }));
  g.settleMatch('end'); await sleep(300);
  g.leaveHole(); await sleep(800); where('rival match decided, walked off');
  if ($('outcome') && $('outcome').classList.contains('on')) out.push('  (the payoff screen is up)');
  // an invitational, withdrawn from
  { const T = g.TOURS[0]; g.career.tour = { id: T.id, tier: T.tier, no: 1, salt: 5, holes: [], paid: true, settled: false }; } g.openClubhouse(); await sleep(200); g.openTours(); await sleep(300);
  const b = document.querySelector('#toList button[data-tour]:not([disabled])');
  if (!b) out.push('no invitational open: ' + document.querySelectorAll('[data-tour]').length + ' buttons; ' + ($('toList') ? $('toList').innerText.slice(0, 300) : 'no toList') + ' | clubhouse ' + $('clubhouse').className); else {
    b.click(); await sleep(400); $('riStart').click(); await sleep(900);
    where('in the invitational');
    g.leaveHole(); await sleep(800); where('invitational withdrawn (H)');
  }
  out.push(out.filter((l) => /forfeited|walked off|withdrawn/.test(l) && !/clubhouse true/.test(l)).length ? 'FAIL  a way out of a career round left you somewhere else' : 'ok    every way out of a career round ends in the clubhouse');
  return out.join('\n');
})()
