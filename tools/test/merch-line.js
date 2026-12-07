// YOUR OWN LINE (user request, 2026-12-07): win all five invitationals in a row, in any order (a loss or a withdrawal
// ends the run), and your name goes on a line of merchandise that pays $20,000 a day in royalties for 10 days. The first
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
  say(g.MERCH.perDay === 20000 && g.MERCH.days === 10 && g.TOURS.length === 5, `the line: ${g.MERCH.perDay} a day for ${g.MERCH.days} days, all ${g.TOURS.length} invitationals`);
  say(g.merchRun().length === 0 && !g.merchOn(), 'a new career: no run, no line');
  // ---- the run: wins add their event, a repeat win keeps it going, a loss ends it
  let r = tour('muniopen', true);
  say(g.merchRun().length === 1 && /1 of the 5 invitationals won in a row/.test(r.msg), `a win: ${run()} · "${(r.msg.match(/👕.*/) || [''])[0]}"`);
  r = tour('muniopen', true);
  say(g.merchRun().length === 1 && !/👕/.test(r.msg), `the same event again: the run goes on, still ${run()}, nothing said`);
  tour('palmproam', true); r = tour('hawthorne', true);
  say(g.merchRun().length === 3 && /3 of the 5/.test(r.msg), `two more: ${run()}`);
  r = tour('classic', false);
  say(g.merchRun().length === 0 && /the run is over \(it was 3 of 5\)/.test(r.msg) && !C().merch, `a loss ends it: ${run()} · "${(r.msg.match(/👕.*/) || [''])[0]}"`);
  // ---- all five, in another order
  for (const id of ['blackwater', 'classic', 'muniopen', 'hawthorne']) tour(id, true);
  say(g.merchRun().length === 4 && !C().merch, `four in a new run, no line yet: ${run()}`);
  const cash0 = C().cash;
  r = tour('palmproam', true);
  const m = C().merch;
  say(!!m && m.days === 10 && m.paid === 0 && m.perDay === 20000 && !!C().mcCall && g.merchRun().length === 0 && g.merchOn(),
    `the fifth: the line starts (10 days, nothing paid yet), the agent is waiting, the run starts again · "${(r.msg.match(/👕.*/) || [''])[0]}"`);
  say(r.t.outcome.mc && r.t.outcome.mc.start, 'the payoff screen has it (outcome.mc)');
  // ---- the clubhouse: the agent's card, with the first day's royalties
  const cashWin = C().cash;
  g.openClubhouse(); await sleep(1200);
  const card = $('spAskCard').textContent;
  say($('spAsk').classList.contains('on') && /Collection/.test(card) && /licensing agent/.test(card) && /\$20,000 a day/.test(card) && /\$200,000 in all/.test(card),
    `the clubhouse shows the agent's card: "${$('spAskCard').querySelector('.oc-big').textContent}"`);
  say(C().cash - cashWin === 20000 && m.paid === 1 && !C().mcCall, `the first day paid: +${C().cash - cashWin}, day ${m.paid} of ${m.days}; shown once`);
  $('spAskYes').click(); await sleep(400);
  const panel = document.querySelector('#spNow .mc-line');
  say($('clubhouse').classList.contains('sponsor') && panel && /1 of 10 days paid/.test(panel.textContent) && panel.querySelectorAll('.sp-steps span').length === 5 && !panel.querySelector('.sp-steps span.on'),
    `"See it" opens the sponsors' desk: "${panel ? (panel.textContent.match(/The .* Collection[^○✓]*/) || [''])[0].trim() : ''}", five events, none won in the new run`);
  say(g.merchPay() === null, 'nothing more today');
  // ---- days later: the days missed are paid at once, up to ten
  m.at -= 3.5 * DAY; let p = g.merchPay();
  say(p && p.n === 3 && p.amt === 60000 && m.paid === 4, `three and a half days on: ${p && p.n} days paid (+${p && p.amt}), day ${m.paid} of 10`);
  m.at -= 30 * DAY; p = g.merchPay();
  say(p && p.n === 6 && p.last && m.paid === 10 && m.total === 200000 && !g.merchOn(), `a month on: the last ${p && p.n} days, ${m.total} in all, the line done`);
  say(g.merchPay() === null, 'and no more after ten days');
  g.renderSponsors();
  say(/has run its course: \$200,000/.test($('spNow').textContent), 'the desk: the line has run its course');
  // ---- all five again while a line is still paying: ten more days
  C().merch = { at: Date.now() - 2 * DAY, days: 10, paid: 3, perDay: 20000, total: 60000, n: 1 };
  for (const id of ['hawthorne', 'muniopen', 'blackwater', 'palmproam']) tour(id, true);
  r = tour('classic', true);
  say(C().merch.days === 20 && C().merch.paid === 3 && C().merch.n === 2 && C().mcCall.more && /in a row again: 10 more days/.test(r.msg), `all five again while it pays: ${C().merch.days} days now · "${(r.msg.match(/👕.*/) || [''])[0]}"`);
  delete C().mcCall;
  // ---- a withdrawal ends the run
  tour('muniopen', true);
  g.setCourse(2, true);
  const t = { id: 'palmproam', tier: 2, no: 99, salt: 7, holes: [], paid: true, settled: false };
  g.round.tour = t; g.confirmWithdraw(); g.round.tour = null;
  say(g.merchRun().length === 0, `a withdrawal ends the run: ${run()}`);
  out.push(`(cash ${cash0} → ${C().cash})`);
  return out.join('\n');
})()
