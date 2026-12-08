// THE INVITATIONAL RUN (user requests 2026-12-07: "invitationals have to be played in order, and you have to score in
// the top 3 in order to progress to the next one"; then "you need to do the invitationals one in a row. So you can't just
// keep replaying the last invitational. Once you compete in it, it's locked out until you start from the beginning
// again ... coming first in all of them gets you that merch sponsorship deal. But now they have to be played in a row").
// One event open at a time (career.invAt); top 3 moves the run on, anything else (or the end) starts it over.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/tour-order.js "''" tour-order
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  $('chName').value = 'ORD' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  const C = g.career, T = g.TOURS, ids = T.map((x) => x.id), last = (m) => m.split('\n').pop();
  Object.assign(C, { cash: 1e8, rep: 900, tierMax: 4, tier: 4, history: [], titles: [] }); g.careerSave();
  const opens = () => T.map((x) => (g.tourOpen(x) ? 1 : 0)).join('');
  const board = async () => { g.openClubhouse(); await sleep(250); g.openTours(); await sleep(300); return ids.map((id) => !!document.querySelector(`#toList button[data-tour="${id}"]`) ? 1 : 0).join(''); };
  const rowText = (i) => $('toList').querySelectorAll('.cd-row')[i].textContent;
  // a whole event, settled (a hole in one on every hole wins it; four over every hole is out of the top three)
  const play = (id, win) => {
    const X = T.find((x) => x.id === id);
    C.tour = { id, tier: X.tier, no: C.history.length + 1, salt: 77 + C.history.length, holes: g.HOLES.map((h) => ({ strokes: win ? 1 : h.par + 4, putts: 2, pen: 0, par: h.par })), paid: true, settled: false };
    return g.settleTour(C.tour);
  };
  // 1. a new career at the top of the game: only the first event
  ok(opens() === '10000', `a new career (Tour circuit, reputation 900): only the ${T[0].short} is open (${opens()})`);
  ok(await board() === '10000', 'the board: one Enter button');
  ok(/Needs a top-3 finish in the Muni Open/.test(rowText(1)) && /Needs a top-3 finish in the Rivals' Classic/.test(rowText(4)), `locked rows say why ("${rowText(1).match(/🔒[^$]*/)[0]}")`);
  ok(/you're here · top 3 opens the Cedar Hollow Pro-Am/.test(rowText(0)), 'the first row: you\'re here, and what a top 3 opens');
  // 2. out of the top three: back to the start
  let msg = play('muniopen', false);
  ok(C.tour.place > 3 && /Out of the top 3: the run starts over from the Muni Open/.test(last(msg)) && opens() === '10000', `${C.tour.place}th in the Muni Open: "${last(msg)}" (${opens()})`);
  // 3. a win moves the run on, and the Muni Open closes
  msg = play('muniopen', true);
  ok(C.tour.place === 1 && /🔓 Top 3: the Cedar Hollow Pro-Am is next in your run\. The Muni Open is closed until the run starts over\./.test(last(msg)) && opens() === '01000', `a win: "${last(msg)}" (${opens()})`);
  const b3 = await board();
  ok(b3 === '01000' && /Closed until the run starts over/.test(rowText(0)) && /played in this run/.test(rowText(0)), `the board: the Pro-Am only; the Muni Open "${rowText(0).match(/🔒[^$]*/)[0]}"`);
  // 4. you can't replay it, even past the board
  C.tour = null; g.careerSave(); await board();
  let fake = document.createElement('button'); fake.dataset.tour = 'muniopen'; $('toList').appendChild(fake); fake.click(); await sleep(300);
  ok(!(C.tour && C.tour.id === 'muniopen') && /You've played the Muni Open in this run: it opens again when the run starts over/.test($('toMsg').textContent), `a played event can't be entered: "${$('toMsg').textContent}"`);
  fake = document.createElement('button'); fake.dataset.tour = 'blackwater'; $('toList').appendChild(fake); fake.click(); await sleep(300);
  ok(!(C.tour && C.tour.id === 'blackwater') && /needs a top-3 finish in the Rivals' Classic/.test($('toMsg').textContent), `one further on can't either: "${$('toMsg').textContent}"`);
  // 5. third is enough, fourth isn't (the step the run takes on each place)
  C.invAt = 1; ok(g.tourRunOn(T[1], 3) === 2 && opens() === '00100', `3rd in the Pro-Am: on to Hawthorne (${opens()})`);
  ok(g.tourRunOn(T[2], 4) === 0 && opens() === '10000', `4th at Hawthorne: back to the Muni Open (${opens()})`);
  ok(g.tourRunOn(T[4], 1) === 0, 'the Championship won: the run starts over too');
  // 6. a withdrawal starts it over
  C.invAt = 2; C.tour = { id: 'hawthorne', tier: 3, no: 99, salt: 5, holes: [], paid: true, settled: false }; g.round.tour = C.tour;
  g.confirmWithdraw(); g.round.tour = null; C.tour = null;
  ok(g.tourAt() === 0 && opens() === '10000', `withdrawing from Hawthorne: back to the Muni Open (${opens()})`);
  // 7. every event of one run won, in order: your own line
  C.invAt = 0; C.mcRun = []; C.merch = null; C.history = []; C.titles = [];
  const seq = [];
  for (const id of ids) { msg = play(id, true); seq.push(opens()); }
  ok(seq.join(' ') === '01000 00100 00010 00001 10000', `five wins in a row, one event open after each: ${seq.join(' ')}`);
  ok(!!C.merch && C.merch.days === 10 && /👕 All 5 invitationals in a row/.test(msg) && /That's the whole run: it starts over from the Muni Open/.test(msg), `the Championship: your own line, and the run starts over ("${msg.split('\n').filter((l) => /👕|🏁/.test(l)).join(' / ')}")`);
  // 8. a top 3 that isn't a win keeps the run going but not the line
  C.invAt = 0; C.mcRun = []; C.merch = null;
  play('muniopen', true); play('palmproam', true);
  ok(g.merchRun().join() === 'muniopen,palmproam', `two wins: the line's run is ${g.merchRun().join(', ')}`);
  C.invAt = 2; g.tourRunOn(T[2], 2); C.mcRun = [];                 // (2nd at Hawthorne: the run goes on, the line's doesn't)
  ok(opens() === '00010' && g.merchRun().length === 0, `2nd at Hawthorne: on to the Classic (${opens()}), the line's run over`);
  play('classic', true); msg = play('blackwater', true);
  ok(!C.merch && !/All 5 invitationals/.test(msg), 'winning the last two: no line (it takes all five of one run)');
  // 9. the circuit and reputation still count
  C.invAt = 1; Object.assign(C, { tierMax: 1, rep: 0 });
  ok(opens() === '00000' && /circuit/.test(g.tourNeeds(T[1])) && !/top-3/.test(g.tourNeeds(T[1])), `the Pro-Am next, on the muni with no reputation: it needs "${g.tourNeeds(T[1])}"`);
  Object.assign(C, { tierMax: 4, rep: 900 });
  // 10. a career from before the run: read from its last event
  delete C.invAt;
  C.history = [{ tour: 'classic', place: 2, net: 0, date: 1 }];
  ok(opens() === '00001', `last played: 2nd in the Classic → the Championship is next (${opens()})`);
  C.history = [{ tour: 'classic', place: 2, net: 0, date: 1 }, { npc: 'x', net: 5, date: 2 }, { tour: 'hawthorne', place: 7, net: 0, date: 3 }];
  ok(opens() === '10000', `last played: 7th at Hawthorne → back to the start (${opens()})`);
  C.history = [{ tour: 'blackwater', place: 1, net: 0, date: 4 }];
  ok(opens() === '10000', `last played: the Championship → back to the start (${opens()})`);
  C.history = [{ tour: 'muniopen', place: 1, net: 0, date: 4 }]; C.mcRun = ['blackwater', 'muniopen'];
  ok(opens() === '01000' && g.merchRun().join() === 'muniopen', `won the Muni Open, an old any-order run: only the Muni Open counts (${g.merchRun().join()})`);
  C.mcRun = ['blackwater'];
  ok(g.merchRun().length === 0, 'an old run without the Muni Open: nothing counts');
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
