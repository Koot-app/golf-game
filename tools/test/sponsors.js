// SPONSORS (user request, 2026-12-05): winning invitationals in a row opens sponsorship deals (1 win: a putter deal,
// 2 in a row: one kind of club, 3 in a row: a staff deal). A sponsor pays an appearance fee for every rival match or
// invitational you finish, by the circuit it's played on, and you play their clubs and nobody else's (free from them).
// A contract runs for SPONSOR.term matches; a title won in it earns the renewal, otherwise it lapses.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" sponsors @tools/test/sponsors.js "window.__x=1" sponsors
// A career on this PC only (no profile, nothing sent to the server). Invitationals are settled with a made-up card
// (nine aces wins, nine 12s loses); rival matches are teed off through the clubhouse and settled with made-up holes.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  $('chName').value = 'SP' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  const C = () => g.career, S = (id) => g.SPONSORS.find((s) => s.id === id), cur = () => g.sponsorOf();
  C().cash = 5000;
  const tour = (id, win) => {
    const T = g.TOURS.find((t) => t.id === id);
    g.setCourse(T.tier, true);
    const t = { id, tier: T.tier, no: C().history.length + 1, salt: 7, holes: Array.from({ length: 9 }, () => ({ strokes: win ? 1 : 12, putts: 0, pen: 0, par: 4 })), paid: true, settled: false };
    C().tour = t;
    const cash0 = C().cash, msg = g.settleTour(t);
    C().tour = null;
    delete C().ceremony; delete C().spCall;          // (the presentation and the rep's visit: tools/test/sponsor-call.js)
    return { t, msg, d: C().cash - cash0 };
  };
  const match = async (win, kind = 'end') => {
    g.openClubhouse(); await sleep(200); g.openMatchPicker(); await sleep(200);
    g.teeOffMatch(); await sleep(300); g.closeRoundIntro(); g.startMatch(); await sleep(700);
    const m = C().match;
    if (kind === 'end') m.holes = Array.from({ length: 9 }, () => ({ me: win ? 3 : 6, npc: win ? 6 : 3, putts: 1, pen: 0, par: 4 }));
    const cash0 = C().cash, msg = g.settleMatch(kind);
    const res = { m, msg, d: C().cash - cash0 };
    g.quitRound(); await sleep(500);
    if (g.tossOpen) g.closeToss();
    return res;
  };
  const rows = () => [...document.querySelectorAll('#spList .cd-row')];

  // ---- nothing yet
  say(g.invRun() === 0 && g.sponsorLevel() === 0 && !cur(), 'a new career: no streak, no deals, no sponsor');
  say(g.sponsorSign('sp-ping-p') === false && !cur(), 'signing with no title won is refused');
  g.openClubhouse(); await sleep(200); g.openSponsors(); await sleep(300);
  say(rows().length === g.SPONSORS.length && !document.querySelector('#spList [data-sign]'), `the desk lists ${rows().length} deals, none to sign`);
  say(/Win an invitational to get a deal/.test($('chSpLine').textContent), `the lobby's sign: "${$('chSpLine').textContent}"`);
  say(g.SPONSORS.every((s) => g.sponsorSwaps(s).length) && !document.querySelector('#spList .fit, #spNow .sp-fit'), 'the starter bag qualifies for no deal as it is: nothing is marked');
  // ---- a deal's row opens a tile of its clubs, as the pro shop shows them (user request 2026-12-05)
  const row = (id) => document.querySelector(`#spList .cd-row[data-deal="${id}"]`), kits = () => [...document.querySelectorAll('#spList .sp-kit')];
  row('sp-cal').querySelector('b').click(); await sleep(200);
  const cards = kits().length === 1 ? [...kits()[0].querySelectorAll('.sh-item')] : [];
  say(cards.length === 7 && cards.every((c) => c.querySelectorAll('.sh-bar').length === 4 && c.querySelector('.sh-note').textContent.length > 10) && row('sp-cal').nextElementSibling === kits()[0],
    `clicking Callaway's deal opens its clubs under it: ${cards.length} cards (${cards.map((c) => c.querySelector('.sh-name b').textContent.replace('Callaway ', '')).join(', ')}), four bars each`);
  row('sp-ping-p').querySelector('i').click(); await sleep(200);
  say(kits().length === 1 && row('sp-ping-p').nextElementSibling === kits()[0] && kits()[0].querySelectorAll('.sh-item').length === 1 && /PLD Anser/.test(kits()[0].textContent) && /Stability/.test(kits()[0].textContent),
    'clicking another deal moves the tile there: Ping\'s putter, with the putter bars');
  row('sp-ping-p').querySelector('i').click(); await sleep(200);
  say(kits().length === 0, 'clicking it again shuts the tile');
  row('sp-tm-p').querySelector('b').click(); await sleep(200);
  kits()[0].querySelector('[data-tryputter]').click(); await sleep(700);
  const trying = !$('clubhouse').classList.contains('on') && g.state.mode === 'putt' && g.state.putter === 'p-spider';
  document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); await sleep(600);
  say(trying && $('clubhouse').classList.contains('sponsor') && kits().length === 1 && row('sp-tm-p').nextElementSibling === kits()[0] && g.state.putter === C().putter,
    'Try it: the Spider on the putting green, free; Esc comes back to the desk with the deal\'s clubs still open, and your own putter back');
  row('sp-mizuno-i').querySelector('b').click(); await sleep(200);
  kits()[0].querySelector('[data-try]').click(); await sleep(700);
  const hitting = !$('clubhouse').classList.contains('on') && g.state.mode === 'range' && g.CLUBS[g.state.club].model === 'i-jpxhm';
  document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); await sleep(600);
  say(hitting && $('clubhouse').classList.contains('sponsor') && g.CLUBS[7].model !== 'i-jpxhm', `Try it: Mizuno's 7 iron on the range, then back to the desk with your own irons (${g.CLUBS[7].model})`);
  row('sp-mizuno-i').querySelector('b').click(); await sleep(200);
  // ---- the fees
  const fees = (id) => [1, 2, 3, 4].map((t) => g.sponsorFee(S(id), t)).join('/');
  say(fees('sp-ping-p') === '25/100/400/1200' && fees('sp-cal') === '150/600/2400/7200', `fees by circuit: Ping putter ${fees('sp-ping-p')} · Callaway staff ${fees('sp-cal')}`);
  // (the luxury makers' clubs only in the cabinet deals, four in a row: user request 2026-12-07)
  say(g.SPONSORS.every((s) => ['driver', 'wood', 'iron', 'wedge'].every((k) => !s[k] || s[k].every((id) => g.CLUB_MODELS[id] && g.CLUB_MODELS[id].kind === k && !g.CLUB_MODELS[id].lux === (s.lv < 4) && g.CLUB_MODELS[id].price > 0))
    && (!s.putter || s.putter.every((id) => g.PUTTERS[id] && g.SHOP.putters[id] && !g.PUTTERS[id].lux === (s.lv < 4)))), 'every deal\'s clubs are in the shop, of the right kind, none used; luxury ones in the cabinet deals and only there');
  // ---- a loss, then a win: putter deals
  let r = tour('muniopen', false);
  say(g.invRun() === 0 && g.sponsorLevel() === 0, 'an invitational lost: still nothing');
  r = tour('muniopen', true);
  say(g.invRun() === 1 && g.sponsorLevel() === 1 && r.t.outcome.spOpen === 1 && /putter deals are on the table/.test(r.msg), `a win: 1 in a row, putter deals open ("${r.msg.split('\n').pop()}")`);
  say(g.sponsorSign('sp-mizuno-i') === false, 'a club deal still needs two in a row');
  const bag0 = JSON.stringify(C().bag);
  say(g.sponsorSign('sp-ping-p') === true && cur() === S('sp-ping-p') && C().sponsor.left === g.SPONSOR.term, `signed with Ping for ${C().sponsor.left} matches`);
  say(C().putter === 'p-pldanser' && C().putters.includes('p-pldanser') && C().putters.includes('p-wh2') && JSON.stringify(C().bag) === bag0, `their putter is in the bag (${g.PUTTERS[C().putter].name}); the old one is kept; the clubs are untouched`);
  say(!g.sponsorAllows('p-wh2') && !g.sponsorAllows('p-spider') && g.sponsorAllows('p-pldanser') && g.sponsorAllows('i-qimax') && g.sponsorAllows('d-qi4d'), 'only their putter may be used; every other kind is still your own choice');
  g.openShop(); await sleep(200); document.querySelector('#shTabs [data-tab=putter]').click(); await sleep(200);
  const locks = [...document.querySelectorAll('#shList button')].filter((b) => /Under contract with Ping/.test(b.textContent)).length;
  say(locks === Object.keys(g.SHOP.putters).length - 1 && !document.querySelector('#shList [data-buyputter], #shList [data-useputter]'), `the pro shop's putters: ${locks} locked, none to buy or swap in`);
  // ---- the appearance fee
  r = await match(true);
  say(r.m.outcome && r.m.outcome.sp && r.m.outcome.sp.fee === 25 && r.d === r.m.net + 25 && C().sponsor.left === g.SPONSOR.term - 1 && C().history[C().history.length - 1].sp === 25,
    `a match won at the muni: ${r.m.net} from the match + 25 from Ping = ${r.d}; ${C().sponsor.left} matches left`);
  say(/Ping appearance fee \+\$25 · 9 matches left/.test(r.msg), `the card says so: "${r.msg.split('\n').pop()}"`);
  r = await match(false);
  say(r.d === r.m.net + 25 && C().sponsor.left === g.SPONSOR.term - 2, `a match lost still pays the fee (${r.m.net} + 25 = ${r.d})`);
  r = await match(false, 'forfeit');
  say(!/appearance fee/.test(r.msg) && C().sponsor.left === g.SPONSOR.term - 2, 'a forfeit pays nothing and doesn\'t count');
  // ---- the contract runs out with no title in it: it lapses, and the streak with it
  C().sponsor.left = 1;
  r = await match(true);
  say(!cur() && C().sponsor === null && g.invRun() === 0 && g.sponsorLevel() === 0 && /lapses/.test(r.msg), `the last match of a contract with no title: "${r.msg.split('\n').pop()}"`);
  say(g.sponsorSign('sp-ping-p') === false, '...and signing again needs a new win');
  // ---- the bag as it is: their putter is still in it, so that deal is marked (user request 2026-12-05)
  g.openClubhouse(); await sleep(200); g.openSponsors(); await sleep(300);
  const fitRows = () => [...document.querySelectorAll('#spList .cd-row.fit')], fitTop = () => (document.querySelector('#spNow .sp-fit') || { textContent: '' }).textContent;
  say(g.sponsorSwaps(S('sp-ping-p')).length === 0 && g.sponsorSwaps(S('sp-tm-p')).join() === 'putter' && g.sponsorSwaps(S('sp-ttl')).join() === 'iron,wedge,putter',
    `what signing would change: Ping's putter deal nothing, TaylorMade's the ${g.sponsorSwaps(S('sp-tm-p')).join()}, Titleist's staff deal ${g.sponsorSwaps(S('sp-ttl')).join(', ')}`);
  say(fitRows().length === 1 && /^P\s*Ping/.test(fitRows()[0].textContent.trim()) && /no clubs to change/.test(fitRows()[0].textContent) && /Ping's putter deal 🔒/.test(fitTop()),
    `the desk marks the one deal the bag qualifies for: "${fitTop().trim().slice(0, 90)}"`);
  // ---- a title under contract earns the renewal
  tour('muniopen', true); g.sponsorSign('sp-sc-p');
  r = tour('muniopen', true);
  say(C().sponsor.title === true && g.invRun() === 2 && r.t.outcome.sp.fee === 30 && r.t.outcome.spOpen === 2, `a title under contract: renewal earned, 2 in a row, Scotty Cameron's fee ${r.t.outcome.sp.fee}, club deals open`);
  C().sponsor.left = 1;
  r = tour('muniopen', false);
  say(!cur() && g.invRun() === 0 && C().spKeep === 1 && g.sponsorLevel() === 1 && /earned the renewal/.test(r.msg), `the contract ends on a lost event: the streak is gone but the renewal holds ("${r.msg.split('\n').pop()}")`);
  say(g.sponsorSign('sp-mizuno-i') === false && g.sponsorSign('sp-lab-p') === true && !C().spKeep, 'the renewal opens putter deals only, and signing uses it up');
  // ---- buying out
  const c0 = C().cash; g.openSponsors(); await sleep(200);
  // (asked on the game's own contract card, not the browser's confirm box: user request 2026-12-05)
  const ask = () => $('spAsk').classList.contains('on'), askText = () => $('spAskCard').innerText.replace(/\s+/g, ' ');
  const key = (c) => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true }));
  let asked = 0; window.confirm = () => { asked++; return true; };
  document.querySelector('#spList [data-out]').click(); await sleep(200);
  const outCost = 3 * g.sponsorFee(S('sp-lab-p'), C().tierMax);
  say(ask() && !!cur() && C().cash === c0 && /Leave LAB Golf\?/.test(askText()) && askText().includes(`Buy out · $${outCost}`), `the buy-out is asked on a card, and nothing has happened yet: "${askText().slice(0, 70)}"`);
  key('Escape'); await sleep(200);
  say(!ask() && !!cur() && C().cash === c0, 'Esc puts the card away: still under contract, nothing paid');
  document.querySelector('#spList [data-out]').click(); await sleep(200);
  $('spAskYes').click(); await sleep(200);
  say(!ask() && !cur() && c0 - C().cash === outCost, `buying out of LAB Golf costs three fees: ${c0 - C().cash}`);
  // ---- two in a row: a club deal (the irons, as a whole set)
  C().spRun = 2;
  say(g.sponsorSign('sp-mizuno-i') === true && [4, 5, 6, 7, 8, 9, 10].every((i) => C().bag[i] === 'i-jpxhm'), 'signed with Mizuno: the whole set of their irons is in the bag');
  say(C().spares.filter((s) => s.id === 'i-ap1').length === 4 && C().issued.length === 7 && C().putter === 'p-oz1', `the old irons wait in the locker (${C().spares.filter((s) => s.id === 'i-ap1').length} clubs); 7 clubs flagged as the sponsor's; the putter is your own choice again`);
  say(!g.sponsorAllows('i-qimax') && !g.sponsorAllows('i-ap1') && g.sponsorAllows('d-qi4d') && g.sponsorAllows('p-wh2'), 'only Mizuno irons now; woods, wedges and putter are free');
  g.openShop(); await sleep(200); document.querySelector('#shTabs [data-tab=iron]').click(); await sleep(200);
  say(!document.querySelector('#shList [data-buy]') && [...document.querySelectorAll('#shList button')].filter((b) => /Under contract with Mizuno/.test(b.textContent)).length >= 8, 'the pro shop sells no other irons while signed');
  document.querySelector('#shTabs [data-tab=bag]').click(); await sleep(200);
  say([...document.querySelectorAll('#shList .sh-row.locker button')].some((b) => b.disabled && /Under contract/.test(b.textContent)) && !!document.querySelector('#shList [data-sell="i-ap1"]'), 'the old irons can\'t be swapped back in, but they are still yours to sell');
  // ---- three in a row: a staff deal replaces it
  C().spRun = 3; g.openSponsors(); await sleep(200);
  say(document.querySelectorAll('#spList [data-sign]').length === 3 && [...document.querySelectorAll('#spList [data-sign]')].every((b) => /Move up/.test(b.textContent)), 'the desk: the three staff deals can be signed (moving up), the rest are under contract');
  say(fitRows().length === 1 && /LAB Golf/.test(fitRows()[0].textContent) && !/Mizuno/.test(fitTop()), `the bag qualifies for LAB Golf's putter deal too (its putter is still in play); your own sponsor isn't listed: "${fitTop().trim().slice(0, 60)}"`);
  document.querySelector('#spList [data-sign="sp-cal"]').click(); await sleep(300);
  say(ask() && cur() === S('sp-mizuno-i') && /Sponsorship contract/i.test(askText()) && /Callaway/.test(askText()) && /Your driver, woods and hybrids, irons and wedges change/.test(askText()) && /Mizuno That contract ends/i.test(askText()),
    `signing is asked on a contract card that says what changes: "${(askText().match(/Your driver.*?locker\./) || [''])[0]}"`);   // (innerText gives the row labels in capitals)
  $('spAskNo').click(); await sleep(200);
  say(!ask() && cur() === S('sp-mizuno-i'), '"Not now" puts it away: still with Mizuno');
  document.querySelector('#spList [data-sign="sp-cal"]').click(); await sleep(300);
  key('Enter'); await sleep(300);
  say(ask() && $('spAskCard').classList.contains('signed') && cur() === S('sp-mizuno-i'), 'Enter signs: the name is written on the line first');
  key('Enter'); await sleep(900);                         // (a second Enter while it's being written does nothing)
  say(!ask() && cur() === S('sp-cal') && asked === 0, 'then the card shuts and the contract is on; the browser\'s confirm box was never used');
  const b = C().bag;
  say(cur() === S('sp-cal') && b[0] === 'd-maxd' && b[3] === 'f-maxd' && [4, 5, 6, 7, 8, 9, 10].every((i) => b[i] === 'i-ai200') && b[12] === 'w-cb12' && C().sponsor.left === g.SPONSOR.term,
    `Callaway: ${g.CLUB_MODELS[b[0]].name} driver, ${g.CLUB_MODELS[b[3]].name}, ${g.CLUB_MODELS[b[7]].name} irons, ${g.CLUB_MODELS[b[12]].name} sand wedge`);
  say(b[1] === undefined && b[11] === undefined, 'slots you didn\'t carry stay empty');
  g.openShop(); await sleep(200); document.querySelector('#shTabs [data-tab=bag]').click(); await sleep(200);
  const miz = [...document.querySelectorAll('#shList .sh-row.locker')].find((x) => /Mizuno/.test(x.textContent));
  say(!!miz && [...miz.querySelectorAll('button')].every((x) => x.disabled) && /not for sale/.test(miz.textContent), 'the Mizuno irons, a sponsor\'s gift, can\'t be sold (or swapped in under Callaway)');
  document.querySelector('#shTabs [data-tab=wedge]').click(); await sleep(200);
  const c1 = C().cash, van = document.querySelector('#shList [data-van="w-opus"][data-slots="11"]');
  if (van) van.click(); await sleep(200);
  say(!!van && C().bag[11] === 'w-opus' && C().cash === c1 && C().issued.includes('11:w-opus'), 'a Callaway gap wedge from the tour van: free, and flagged as theirs');
  say(!document.querySelector('#shList [data-buy]'), 'no wedge is for sale while Callaway covers them');
  g.openClubhouse(); await sleep(300);
  say(/Callaway · 10 matches left/.test($('chSpLine').textContent) && /Callaway.*10 matches left/.test($('chTeam').querySelector('[data-go=sponsor]').textContent), `the lobby: "${$('chSpLine').textContent}" · "${$('chTeam').querySelector('[data-go=sponsor]').textContent}"`);
  // ---- on a bigger circuit the same deal pays more
  C().tierMax = 3; C().tier = 3; C().rep = 300; C().cash = 50000;
  r = await match(true);
  say(r.m.outcome.sp.fee === 2400 && r.d === r.m.net + 2400, `a match at Hawthorne: Callaway pays ${r.m.outcome.sp.fee}`);
  // ---- four in a row: the members' cabinet (user request 2026-12-07: "winning 4 invitationals in a row unlocks that
  // sponsorship for these golden clubs")
  const cab = g.SPONSORS.filter((s) => s.lv === 4);
  say(cab.length === 3 && g.SPONSOR.level[4] === 'Cabinet deals', `the cabinet deals: ${cab.map((s) => `${s.brand} (${["driver", "wood", "iron", "wedge", "putter"].filter((k) => s[k]).join(", ")})`).join(' · ')}`);
  say(fees('sp-majesty') === '225/900/3600/10800' && fees('sp-honma') === '250/1000/4000/12000' && fees('sp-atelier') === '300/1200/4800/14400', `their fees by circuit: Majesty ${fees('sp-majesty')} · Honma ${fees('sp-honma')} · Hawthorne Atelier ${fees('sp-atelier')}`);
  C().spRun = 3;
  say(g.sponsorLevel() === 3 && g.sponsorSign('sp-atelier') === false, 'three in a row: a cabinet deal is still locked');
  g.openClubhouse(); await sleep(200); g.openSponsors(); await sleep(300);
  const luxRows = () => [...document.querySelectorAll('#spList .cd-row.lux')];
  say(luxRows().length === 3 && luxRows().every((x) => x.classList.contains('locked') && /Win 4 invitationals in a row \(you're on 3\)/.test(x.textContent)) && /Cabinet deals/.test(document.querySelector('#spList .sp-lv.lux').textContent)
    && document.querySelectorAll('#spNow > .sp-steps span').length === 4, 'the desk: a gold "Cabinet deals" heading, three gold rows locked ("you\'re on 3"), four steps in the streak');
  r = tour('classic', true);
  say(g.invRun() === 4 && g.sponsorLevel() === 4 && r.t.outcome.spOpen === 4 && /4 in a row: cabinet deals are on the table/.test(r.msg), `the 4th win in a row opens them: "${(r.msg.split('\n').find((l) => /cabinet/.test(l)) || '').trim()}"`);
  // the rep comes over in the clubhouse
  C().spCall = { lv: 4, tour: 'classic', at: Date.now() }; g.careerSave();
  g.openClubhouse(); await sleep(900);
  say(ask() && /Four straight titles/.test(askText()) && /Cabinet deals are open to you: 4 invitationals won in a row/i.test(askText()) && !!document.querySelector('#spAskCard .cd-face.sp.lux'), `a cabinet maker's rep: "${(askText().match(/Four straight titles[^.]*\./) || [''])[0]}"`);
  $('spAskNo').click(); await sleep(200);
  g.openSponsors(); await sleep(300);
  say(luxRows().every((x) => !x.classList.contains('locked') && /Move up · sign/.test(x.textContent)), 'all three can be signed now (moving up from Callaway)');
  row('sp-atelier').querySelector('b').click(); await sleep(200);
  const luxCards = kits().length ? [...kits()[0].querySelectorAll('.sh-item')] : [];
  say(luxCards.length === 6 && luxCards.every((c) => c.classList.contains('lux') && /✦/.test(c.querySelector('.sh-name b').textContent)), `its clubs' tile: ${luxCards.length} gold cards`);
  say(g.sponsorSign('sp-atelier') === true && cur() === S('sp-atelier'), 'signed with Hawthorne Atelier');
  const L = C().bag;
  say(L[0] === 'd-atelier' && L[3] === 'f-atelier' && [4, 5, 6, 7, 8, 9, 10].every((i) => L[i] === 'i-atelier') && L[11] === 'w-damascus' && L[12] === 'w-damascus' && C().putter === 'p-atelier',
    `the whole bag is the cabinet's: ${g.CLUB_MODELS[L[0]].name} driver, ${g.CLUB_MODELS[L[7]].name} irons, ${g.CLUB_MODELS[L[12]].name} wedges, ${g.PUTTERS[C().putter].name}`);
  say(['d-atelier', 'i-atelier', 'w-damascus'].every((id) => C().issued.some((x) => x.endsWith(':' + id))) && !g.sponsorAllows('d-qi4d') && !g.sponsorAllows('i-prestigio') && !g.sponsorAllows('p-circlet'), 'free from them, flagged as theirs; no other maker\'s clubs, not even another cabinet one');
  g.openClubhouse(); await sleep(200);
  key('KeyJ'); await sleep(600);
  g.setClub(0); await sleep(100);
  say(g.luxInHand() === true, 'on the range with their driver: the gold tracer is in play');
  C().tier = 4; C().tierMax = 4; C().cash = 200000;
  r = await match(true);
  say(r.m.outcome.sp.fee === 14400, `a match on the Tour: Hawthorne Atelier pays ${r.m.outcome.sp.fee}`);
  g.openClubhouse(); await sleep(200); g.openSponsors(); await sleep(400);
  return out.join('\n') + `\n${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.length}`;
})()
