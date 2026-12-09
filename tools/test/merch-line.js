// YOUR OWN LINE (user request, 2026-12-07): win all five invitationals in a row (since the same day, in order: one run
// from the Muni Open to the Championship; a loss or a withdrawal ends the run), and your name goes on a line of
// merchandise that pays $50,000 a day in royalties for 10 days. The first
// day's comes the next time you're in the clubhouse, then one every 24 hours; days you miss are paid when you're back.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" merch @tools/test/merch-line.js "window.__x=1" merch
// A career on this PC only (no profile, nothing sent to the server). Invitationals are settled with a made-up card
// (nine aces wins, nine 12s loses), as tools/test/sponsors.js does.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  $('chName').value = 'MC' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  const C = () => g.career, DAY = 24 * 3600 * 1000;
  C().cash = 5000;
  const tour = (id, win) => {
    const T = g.TOURS.find((t) => t.id === id);
    g.setCourse(T.tier, true);
    const t = { id, tier: T.tier, no: C().history.length + 1, salt: 7, holes: Array.from({ length: 9 }, () => ({ strokes: win ? 1 : 12, putts: 0, pen: 0, par: 4 })), paid: true, settled: false };
    C().tour = t;
    const msg = g.settleTour(t);
    C().tour = null;
    delete C().ceremony; delete C().spCall;          // (the presentation and the rep: their own tests)
    return { t, msg };
  };
  const run = () => g.merchRun().join(', ') || 'none';
  say(g.MERCH.perDay === 50000 && g.MERCH.days === 10 && g.TOURS.length === 5, `the line: ${g.MERCH.perDay} a day for ${g.MERCH.days} days, all ${g.TOURS.length} invitationals`);
  say(g.merchRun().length === 0 && !g.merchOn(), 'a new career: no run, no line');
  // ---- the run: wins add their event (in order now: THE RUN, tools/test/tour-order.js), a loss ends it
  let r = tour('muniopen', true);
  say(g.merchRun().length === 1 && /1 of the 5 invitationals won in a row/.test(r.msg), `a win: ${run()} · "${(r.msg.match(/👕.*/) || [''])[0]}"`);
  tour('palmproam', true); r = tour('hawthorne', true);
  say(g.merchRun().length === 3 && /3 of the 5/.test(r.msg), `two more: ${run()}`);
  r = tour('classic', false);
  say(g.merchRun().length === 0 && /not this run: it needed a win \(you'd won 3 of 5\)/.test(r.msg) && !C().merch, `a loss ends it: ${run()} · "${(r.msg.match(/👕.*/) || [''])[0]}"`);
  // ---- all five, in order, in the next run
  for (const id of ['muniopen', 'palmproam', 'hawthorne', 'classic']) tour(id, true);
  say(g.merchRun().length === 4 && !C().merch, `four in a new run, no line yet: ${run()}`);
  const cash0 = C().cash;
  r = tour('blackwater', true);
  const m = C().merch;
  say(!!m && m.days === 10 && m.paid === 0 && !!C().mcCall && g.merchRun().length === 0 && g.merchOn(),
    `the fifth: the line starts (10 days, nothing paid yet), the agent is waiting, the run starts again · "${(r.msg.match(/👕.*/) || [''])[0]}"`);
  say(r.t.outcome.mc && r.t.outcome.mc.start, 'the payoff screen has it (outcome.mc)');
  // GRAND SLAM CHAMPION (user request 2026-12-09: "some kind of title in your name"): the clean sweep makes you one
  say(C().slams === 1 && g.slamsOf(C()) === 1 && g.slamTitle(1) === 'Grand Slam Champion', `the title: ${g.slamTitle(g.slamsOf(C()))}`);
  // ---- the clubhouse: the clean sweep's own screen (user request 2026-12-07: "some way to congratulate a player for
  //      winning all invitationals in a row and receiving the merchandise sponsor thing"), with the first day's royalties
  const cashWin = C().cash;
  g.openClubhouse(); await sleep(1200);
  const up = () => $('mcWin').classList.contains('on'), text = () => $('mcCard').innerText.replace(/\s+/g, ' ');
  let card = text();
  say(up() && !$('spAsk').classList.contains('on') && /Congratulations!/.test(card) && /you won all 5 invitationals in a row\./.test(card) && /Collection/i.test(card) && /licensing agent/.test(card)
    && /\$50,000 a day/i.test(card) && /\$500,000 in all/i.test(card),
    `the clubhouse congratulates: "${$('mcCard').querySelector('.oc-big').textContent}" · "${$('mcCard').querySelector('.oc-sub').textContent}" · "${$('mcCard').querySelector('.cer-plate').textContent}"`);
  say($('mcCard').querySelectorAll('.mc-cup svg g').length === 5 && g.TOURS.every((T) => card.includes(T.short)) && !!$('mcCard').querySelector('.mc-kit svg text') && $('mcFx').children.length > 20,
    'the run\'s five trophies by name, the collection\'s shirt and cap with the initial on them, confetti');
  const mt = $('mcCard').querySelector('.mc-title');
  say(!!mt && /🏆 Grand Slam Champion/.test(mt.textContent) && /for good/.test(mt.textContent), `the screen gives you the title: "${mt ? mt.innerText.replace(/\s+/g, ' ') : ''}"`);
  say(/Grand Slam Champion/.test($('chWho').textContent) && $('chWho').textContent.startsWith(C().name), `and it goes by your name in the clubhouse: "${$('chWho').innerText.replace(/\s+/g, ' ')}"`);
  say(C().cash - cashWin === 50000 && m.paid === 1 && !C().mcCall && /\+\$50,000 today · day 1 of 10/i.test(card), `the first day paid there and then: +${C().cash - cashWin}, day ${m.paid} of ${m.days}; shown once`);
  // (J in the lobby goes out to the range: not while this is up)
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', bubbles: true })); await sleep(300);
  say(up() && $('clubhouse').classList.contains('on'), 'while it is up the clubhouse\'s own keys wait');
  $('mcDesk').click(); await sleep(1300);
  const panel = document.querySelector('#spNow .mc-line');
  say(!up() && $('clubhouse').classList.contains('sponsor') && panel && /1 of 10 days paid/.test(panel.textContent) && panel.querySelectorAll('.sp-steps span').length === 5 && !panel.querySelector('.sp-steps span.on'),
    `"The sponsors' desk" goes there: "${panel ? (panel.textContent.match(/The .* Collection[^○✓]*/) || [''])[0].trim() : ''}", five events, none won in the new run`);
  say(g.merchPay() === null, 'nothing more today');
  // ---- days later: the days missed are paid at once, up to ten
  m.at -= 3.5 * DAY; let p = g.merchPay();
  say(p && p.n === 3 && p.amt === 150000 && m.paid === 4, `three and a half days on: ${p && p.n} days paid (+${p && p.amt}), day ${m.paid} of 10`);
  m.at -= 30 * DAY; p = g.merchPay();
  say(p && p.n === 6 && p.last && m.paid === 10 && m.total === 500000 && !g.merchOn(), `a month on: the last ${p && p.n} days, ${m.total} in all, the line done`);
  say(g.merchPay() === null, 'and no more after ten days');
  g.renderSponsors();
  say(/has run its course: \$500,000/.test($('spNow').textContent), 'the desk: the line has run its course');
  // ---- all five again while a line is still paying: ten more days
  C().merch = { at: Date.now() - 2 * DAY, days: 10, paid: 3, total: 150000, n: 1 };
  for (const id of ['muniopen', 'palmproam', 'hawthorne', 'classic']) tour(id, true);
  r = tour('blackwater', true);
  say(C().merch.days === 20 && C().merch.paid === 3 && C().merch.n === 2 && C().mcCall.more && /in a row again: 10 more days/.test(r.msg), `all five again while it pays: ${C().merch.days} days now · "${(r.msg.match(/👕.*/) || [''])[0]}"`);
  // (its screen: "again", ten more days, and Enter puts it away)
  g.openClubhouse(); await sleep(1200);
  card = text();
  say(C().slams === 2 && /2× Grand Slam Champion/.test($('mcCard').querySelector('.mc-title').textContent) && /2× Grand Slam Champion/.test($('chWho').textContent), 'twice: "2× Grand Slam Champion", on the screen and by the name');
  say(up() && /in a row, again\./.test(card) && /\+10 days/.test(card) && /17 still to come/i.test(card) && /adding 10 more days/.test(card) && /Keep it running/.test(card) && !C().mcCall, `the screen for it: "${$('mcCard').querySelector('.oc-sub').textContent}"`);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true })); await sleep(300);
  const lifted = $('mcCard').classList.contains('lift'); await sleep(1300);
  say(lifted && !up() && $('clubhouse').classList.contains('on') && !$('mcCard').innerHTML, 'Enter puts it away, and you\'re back in the clubhouse');
  // ---- a withdrawal ends the run
  tour('muniopen', true);
  g.setCourse(2, true);
  const t = { id: 'palmproam', tier: 2, no: 99, salt: 7, holes: [], paid: true, settled: false };
  g.round.tour = t; g.confirmWithdraw(); g.round.tour = null;
  say(g.merchRun().length === 0, `a withdrawal ends the run: ${run()}`);
  // the trophy room: the title by the name, the Grand Slam on the top shelf; a line from before the count still counts
  g.openTrophies(); await sleep(400);
  say(/2× Grand Slam Champion/.test($('trLead').textContent) && /Grand Slam\s*Win all five invitationals of one run, in a row/.test($('trList').innerText.replace(/\s+/g, ' ')), 'the trophy room: the title by the name, and the Grand Slam among the trophies earned');
  say(g.slamsOf({ merch: { n: 1 } }) === 1 && g.slamsOf({}) === 0 && g.slamTag(0) === '' && /🏆 Grand Slam</.test(g.slamTag(1, true)), 'a career whose line came before the count is one too; none, no tag; the lists\' short tag');
  out.push(`(cash ${cash0} → ${C().cash})`);
  return out.join('\n');
})()
