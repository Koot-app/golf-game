// AFTER AN INVITATIONAL WIN. The presentation (user request, 2026-12-06): the trophy, the committee's announcement, the
// cheque and the titles, "Lift the trophy". Then THE SPONSOR'S APPROACH (user request, 2026-12-05): a win that opens a
// level of deals brings one of that level's makers over in the clubhouse: their rep's pitch, the offer, and a button to
// the sponsors' desk with their deal open. Each once; "Maybe later" leaves it (every offer stays at the desk).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" sponsor-call @tools/test/sponsor-call.js "window.__x=1" sponsor-call
// A career on this PC only. Invitationals are settled with a made-up card, as in sponsors.js.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  $('chName').value = 'SC' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  const C = () => g.career, up = () => $('spAsk').classList.contains('on'), card = () => $('spAskCard').innerText.replace(/\s+/g, ' ');
  C().cash = 5000;
  const tour = (id, win) => {
    const T = g.TOURS.find((t) => t.id === id);
    g.setCourse(T.tier, true);
    const t = { id, tier: T.tier, no: C().history.length + 1, salt: 7, holes: Array.from({ length: 9 }, () => ({ strokes: win ? 1 : 12, putts: 0, pen: 0, par: 4 })), paid: true, settled: false };
    C().tour = t; g.settleTour(t); C().tour = null; g.setCourse(null);
    return t;
  };
  const T1 = g.TOURS.find((t) => t.tier === 1).id;

  tour(T1, false);
  g.openClubhouse(); await sleep(900);
  say(!C().spCall && !C().ceremony && !up() && !$('cer').classList.contains('on'), 'an invitational lost: no presentation, nobody comes over');

  tour(T1, true);
  say(C().spCall && C().spCall.lv === 1, `a win opens putter deals: a call is due (${JSON.stringify(C().spCall)})`);
  say(C().ceremony && C().ceremony.n === 1 && C().ceremony.runner, `and a presentation is due (${JSON.stringify(C().ceremony)})`);
  g.openClubhouse(); await sleep(900);
  // THE PRESENTATION first (user request 2026-12-06), then the sponsor
  const cer = () => $('cer').classList.contains('on'), ctext = () => $('cerCard').innerText.replace(/\s+/g, ' ');
  say(cer() && !up() && /Champion!/.test(ctext()) && /your first title/i.test(ctext()) && /Ladies and gentlemen/.test(ctext()) && /trophy room/.test(ctext()) && $('cerCard').querySelector('.cer-trophy svg g'),
    `back in the clubhouse, the presentation comes first: "${ctext().slice(0, 300)}…"`);
  say(/clear of|countback/.test(ctext()) && /\+\$/.test(ctext()), 'it names the margin over the runner-up and the winner\'s cheque');
  say(!C().ceremony, 'the presentation is used up as soon as it is shown');
  const ev = new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }); window.dispatchEvent(ev); await sleep(300);
  say($('cerCard').classList.contains('lift') && cer(), 'Enter lifts the trophy');
  await sleep(1400);
  const S1 = g.sponsorCaller(1);
  say(up() && /would like a word/.test(card()) && /putter deal/.test(card()) && new RegExp(S1.brand).test(card()), `back in the clubhouse, ${S1.brand}'s rep comes over: "${card().slice(0, 150)}…"`);
  say(/every time you finish a match/.test(card()) && /other makers? left an offer/.test(card()), 'the card says what they pay, what you would play, and that others are at the desk');
  say(!C().spCall, 'the call is used up as soon as it is shown');
  $('spAskYes').click(); await sleep(500);
  const open = $('spList').querySelector('.cd-row.open');
  say($('clubhouse').classList.contains('sponsor') && !up() && open && open.dataset.deal === S1.id && $('spList').querySelector('.sp-kit'), `"See the offer": the sponsors' desk, with ${S1.brand}'s deal and its clubs open`);
  g.openClubhouse(); await sleep(900);
  say(!up(), 'back to the clubhouse later: no second visit');

  // sign the putter deal, then a second win in a row: a club deal's maker comes over, and knows you're signed
  g.openSponsors(); await sleep(200);
  $('spList').querySelector(`[data-sign="${S1.id}"]`).click(); await sleep(200); $('spAskYes').click(); await sleep(1100);
  say(g.sponsorOf() && g.sponsorOf().id === S1.id, `signed with ${S1.brand}`);
  tour(T1, true);
  say(C().spCall && C().spCall.lv === 2, 'two in a row: club deals open, a call is due');
  g.openClubhouse(); await sleep(900);
  say(cer() && /2 invitationals in a row/.test(ctext()) && /your 2nd Muni Open/.test(ctext()), `the second presentation: "${$('cerCard').querySelector('.cer-note').textContent}"`);
  $('cerGo').click(); await sleep(1400);
  const S2 = g.sponsorCaller(2);
  say(up() && new RegExp(S2.brand).test(card()) && new RegExp(`with ${S1.brand}`).test(card()) && /2 invitationals won in a row/.test(card()), `${S2.brand}'s rep: "${card().slice(0, 260)}…"`);
  await sleep(300);
  window.__shotDone = true;
  return out.concat(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.length}`).join('\n');
})()
