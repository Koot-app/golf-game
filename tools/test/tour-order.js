// INVITATIONALS IN ORDER (user request 2026-12-07: "invitationals have to be played in order, and you have to score in
// the top 3 in order to progress to the next one"). Each event opens once you've finished in the top three of the one
// before it, on top of its circuit and reputation; an event a career had already played stays open.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/tour-order.js "''" tour-order
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  $('chName').value = 'ORD' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  const C = g.career, T = g.TOURS, ids = T.map((x) => x.id);
  Object.assign(C, { cash: 1e6, rep: 500, tierMax: 4, tier: 4, history: [], titles: [] }); g.careerSave();
  const opens = () => T.map((x) => (g.tourOpen(x) ? 1 : 0)).join('');
  const board = async () => { g.openClubhouse(); await sleep(250); g.openTours(); await sleep(300); return ids.map((id) => !!document.querySelector(`#toList button[data-tour="${id}"]`) ? 1 : 0).join(''); };
  const rowText = (i) => $('toList').querySelectorAll('.cd-row')[i].textContent;
  // 1. a new career at the top of the game: only the first event
  ok(opens() === '10000', `a new career (Tour circuit, reputation 500): only the ${T[0].short} is open (${opens()})`);
  ok(await board() === '10000', 'the board: one Enter button');
  ok(/Needs a top-3 finish in the Muni Open/.test(rowText(1)) && /Needs a top-3 finish in the Rivals' Classic/.test(rowText(4)), `locked rows say why ("${rowText(1).match(/🔒[^$]*/)[0]}")`);
  ok(/top 3 opens the Cedar Hollow Pro-Am/.test(rowText(0)), 'the first row says what a top 3 opens');
  // 2. playing it: out of the top three, then a win
  const play = (id, strokes) => {
    const X = T.find((x) => x.id === id);
    C.tour = { id, tier: X.tier, no: C.history.length + 1, salt: 77 + C.history.length, holes: g.HOLES.map((h) => ({ strokes: strokes(h), putts: 2, pen: 0, par: h.par })), paid: true, settled: false };
    return g.settleTour(C.tour);
  };
  let msg = play('muniopen', (h) => h.par + 4);
  ok(C.tour.place > 3 && /A top-3 finish here opens the Cedar Hollow Pro-Am/.test(msg) && opens() === '10000', `${C.tour.place}th in the Muni Open: the next one stays shut ("${msg.split('\n').pop()}")`);
  msg = play('muniopen', () => 1);
  ok(C.tour.place === 1 && /🔓 Top 3: the Cedar Hollow Pro-Am is open to you\./.test(msg) && opens() === '11000', `a win: "${msg.split('\n').pop()}" (${opens()})`);
  msg = play('muniopen', () => 1);
  ok(!/🔓|opens the/.test(msg), 'winning it again says nothing more about the next one');
  const b2 = await board();
  ok(b2.slice(1) === '1000', `the board: the Pro-Am can be entered, the rest still locked (${b2}; the Muni Open waits its 5 matches)`);
  // 3. third is enough, fourth isn't
  C.history.push({ tour: 'palmproam', format: 'stroke', place: 3, result: '3rd', net: 0, date: 1 });
  ok(opens() === '11100', `3rd in the Pro-Am opens Hawthorne (${opens()})`);
  C.history.push({ tour: 'hawthorne', format: 'stroke', place: 4, result: '4th', net: 0, date: 2 }, { tour: 'hawthorne', format: 'stroke', place: 99, result: 'withdrew', net: 0, date: 3 });
  ok(opens() === '11100' && /top-3 finish in the Hawthorne Invitational/.test(g.tourNeeds(T[3])), `4th and a withdrawal at Hawthorne: the Classic stays shut ("needs ${g.tourNeeds(T[3])}")`);
  // 4. the circuit and reputation still count
  Object.assign(C, { tierMax: 1, rep: 0 });
  ok(opens() === '00000' && /circuit/.test(g.tourNeeds(T[1])) && !/top-3/.test(g.tourNeeds(T[1])), `back on the muni with no reputation: the Pro-Am needs "${g.tourNeeds(T[1])}"`);
  Object.assign(C, { tierMax: 4, rep: 500 });
  // 5. an event already played before the rule stays open (and only it)
  C.history = [{ tour: 'blackwater', format: 'stroke', place: 12, result: '12th', net: 0, date: 4 }];
  ok(opens() === '10001', `a career that had played the Championship keeps it, not the ones before it (${opens()})`);
  // 6. entering a locked one is refused, even past the board
  C.history = []; C.tour = null; g.careerSave();
  await board();
  const fake = document.createElement('button'); fake.dataset.tour = 'blackwater'; $('toList').appendChild(fake); fake.click(); await sleep(300);
  ok(!(C.tour && C.tour.id === 'blackwater') && /needs a top-3 finish in the Rivals' Classic/.test($('toMsg').textContent), `a locked event can't be entered: "${$('toMsg').textContent}"`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
