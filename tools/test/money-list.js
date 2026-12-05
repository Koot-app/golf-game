// THE MONEY LIST (user request 2026-12-05: "I want the career leaderboard to be based on how much money you have in the
// bank ... on the login screen, it sorts people by how much money they have. And ... the Friends tab as well also sorts
// people by how much money they have"). Four profiles are made by the API with different cash, two of them level.
//   - moneyList: the most cash first, level on cash by name and sharing a place (1, 2, 2, 4), no career last, no place
//   - the sign-in screen: every card in money order, its place on it (a medal for the first three), the cash as its
//     headline figure; the profile last used on this PC is still marked; a card still opens and signs in
//   - the Friends list: in money order with you among them (your own row, no buttons, the cash you have now), the
//     heading says where you stand; your place follows your cash at once; the friends keep their buttons and their
//     records; the live hint counts the friends online, not you
// DEV server only (the profiles are the in-memory fake's).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/money-list.js "window.__x=1" money
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const post = (path, token, action, body = {}) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ action, ...body }) }).then(async (r) => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
  const dollars = (s) => +String(s).replace(/[^0-9.-]/g, '');
  // ---- the order itself
  const M = g.moneyList([{ name: 'Cy', cash: 300 }, { name: 'Abe', cash: 5000 }, { name: 'New', cash: null }, { name: 'Bo', cash: 300 }, { name: 'Di', cash: 12000 }, { name: 'Ed', cash: 0 }]);
  say(M.map((p) => `${p.name}:${p.place}`).join(' ') === 'Di:1 Abe:2 Bo:3 Cy:3 Ed:5 New:0', `moneyList: most cash first, level on cash by name and sharing a place, no career last (${M.map((p) => `${p.name} ${p.place}`).join(', ')})`);
  // ---- four profiles, by the API
  const tag = Date.now() % 1e7;
  const mk = async (n, cash) => { const r = await post('/api/profile', null, 'signup', { name: n, password: 'testpass1', career: { v: 1, name: n, stats: { power: 2, dex: 2, composure: 2, perception: 2 }, cash, rep: 0, tier: 1, tierMax: 1, history: [], rounds: [] } }); return { ...r, name: n, id: n.toLowerCase(), cash }; };
  const A = await mk('Aa' + tag, 5000), B = await mk('Bb' + tag, 300), C = await mk('Cc' + tag, 300), D = await mk('Dd' + tag, 12000);
  if (![A, B, C, D].every((p) => p.token)) return 'sign-up failed: ' + JSON.stringify([A, B, C, D].map((p) => p.status));
  // ---- the sign-in screen
  localStorage.setItem('golfLastProfile', B.id);
  g.openHome(); await g.loadRoster(); await sleep(300);
  const cards = [...document.querySelectorAll('#hmRoster .hm-p')].map((c) => ({ el: c, id: c.dataset.id, place: +c.dataset.place, cash: dollars(c.querySelector('.hm-hcp b').textContent), label: c.querySelector('.hm-hcp span').textContent, medal: c.querySelector('.mny-place').textContent, text: c.innerText.replace(/\s+/g, ' ') }));
  const ranked = cards.filter((c) => c.place), at = (p) => cards.findIndex((c) => c.id === p.id);
  const sorted = ranked.every((c, i) => !i || (ranked[i - 1].cash >= c.cash && ranked[i - 1].place <= c.place)), lastAre = cards.slice(ranked.length).every((c) => !c.place);
  say(cards.length >= 4 && sorted && lastAre, `the sign-in screen lists ${cards.length} profiles in money order (${ranked.slice(0, 5).map((c) => `${c.place}. ${c.id} $${c.cash}`).join(' · ')}${ranked.length > 5 ? ' …' : ''})`);
  say(at(D) < at(A) && at(A) < at(B) && at(B) < at(C) && cards.slice(at(B), at(C) + 1).every((c) => c.cash === 300), `ours: ${D.name} ($12,000) above ${A.name} ($5,000) above ${B.name} and ${C.name} ($300 each, by name, only others level on $300 between) at rows ${[D, A, B, C].map((p) => at(p) + 1).join(', ')}`);
  const cb = cards[at(B)], cc = cards[at(C)], after = cards.slice(at(C) + 1).find((c) => c.cash !== cb.cash), nLevel = cards.filter((c) => c.cash === cb.cash).length, first = cards.findIndex((c) => c.cash === cb.cash);
  say(cb.place === cc.place && cb.place === first + 1 && (!after || !after.place || after.place === cb.place + nLevel), `level on cash, one place: all ${nLevel} on $300 are ${cb.place}${after && after.place ? `; the next card is ${after.place}` : ''}`);
  say(cards[0].medal === '🥇' && (cards.length < 4 || !/[🥇🥈🥉]/u.test(cards.find((c) => c.place > 3 || !c.place) ? cards.find((c) => c.place > 3 || !c.place).medal : '')) && cards.every((c) => !c.place || c.place > 3 || ['🥇', '🥈', '🥉'][c.place - 1] === c.medal),
    `a medal for the first three places (${cards.slice(0, 4).map((c) => c.medal).join(' ')}), a number after`);
  say(cards[at(A)].label === 'In the bank' && cards[at(A)].cash === 5000 && /Handicap/.test(cards[at(A)].text) && /money list/i.test(document.querySelector('.hm-rank').textContent),
    `the cash is the card's headline figure ("${cards[at(A)].label} $${cards[at(A)].cash.toLocaleString('en-US')}"), the handicap in its line; the heading: "${document.querySelector('.hm-rank').textContent}"`);
  say(/last on this PC/.test(cb.text), `the profile last used on this PC is still marked ("${cb.text.slice(0, 90)}")`);
  // (a card still opens its password box, and signs in)
  cb.el.click(); await sleep(150);
  const open = document.querySelector('#hmRoster .hm-p.on');
  open.querySelector('input').value = 'testpass1'; open.querySelector('[data-signin]').click(); await sleep(1800);
  say(open.dataset.id === B.id && g.session && g.session.id === B.id, `clicking ${B.name}'s card opens it and signs in (${g.session ? g.session.name : 'not signed in'})`);
  if (!g.session) return out.concat(['FAIL  could not sign in']).join('\n');
  // ---- the Friends list
  g.openClubhouse(); await sleep(300); g.openFriends(); await sleep(1800);
  const rows = () => [...document.querySelectorAll('#frList .fr-pl')].map((r) => ({ el: r, name: r.querySelector('b').textContent, me: r.classList.contains('me'), place: +r.dataset.place, cash: dollars(r.querySelector('.fr-cash').textContent), btns: r.querySelectorAll('button').length, on: !!r.querySelector('.fr-dot.on') }));
  let R = rows(); const idx = (n) => R.findIndex((r) => r.name === n), head = () => [...document.querySelectorAll('#frList .sh-cat')].map((x) => x.textContent).find((x) => /money list/i.test(x)) || '';
  say(R.length >= 4 && R.every((r, i) => !i || (R[i - 1].cash >= r.cash && R[i - 1].place <= r.place)), `the Friends list is in money order, ${R.length} rows (${R.slice(0, 5).map((r) => `${r.place}. ${r.name}${r.me ? ' (you)' : ''} $${r.cash}`).join(' · ')}${R.length > 5 ? ' …' : ''})`);
  const mine = R.find((r) => r.me);
  say(R.filter((r) => r.me).length === 1 && mine.name === B.name && mine.cash === g.career.cash && mine.btns === 0 && /you/i.test(mine.el.querySelector('.fr-you').textContent), `you are on it once, in your place: "${mine.el.innerText.replace(/\s+/g, ' ').slice(0, 80)}" (no buttons, the cash you have now: ${g.career.cash})`);
  say(idx(D.name) < idx(A.name) && idx(A.name) < idx(B.name) && idx(B.name) < idx(C.name) && R[idx(C.name)].place === mine.place, `${D.name} above ${A.name} above you, ${C.name} level with you at ${mine.place}`);
  say(new RegExp(`you're ${mine.place}(st|nd|rd|th) of ${R.length}`, 'i').test(head()), `the heading says where you stand: "${head().slice(0, 70)}"`);
  const fa = R[idx(A.name)];
  say(R.filter((r) => !r.me).every((r) => r.btns === 3) && !!fa.el.querySelector('button[data-act=challenge]') && !!fa.el.querySelector('button[data-act=live]') && !!fa.el.querySelector('button[data-act=visit]'), `every friend keeps the three buttons (Trophy room, Live, 1v1)`);
  // (your place follows your cash at once: no request)
  // (more than anyone else on the list is worth: other tests' profiles can be on the same dev server, trophy-race.js's with $300,000)
  const big = Math.max(20000, ...R.filter((r) => !r.me).map((r) => r.cash + 1000));
  g.career.cash = big; g.renderFriends(); R = rows();
  say(R[0].me && R[0].place === 1 && R[0].cash === big && /you're 1st of/i.test(head()) && R[1].place === 2, `with ${big} you are first at once ("${head().slice(0, 44)}"), the next is ${R[1].place}`);
  g.career.cash = 300; g.renderFriends(); R = rows();
  // (the live hint counts the friends who are online: not you)
  g.fr.pick = 'live'; g.renderFriends(); R = rows();
  const hint = (document.querySelector('#frList .fr-pickhint') || {}).textContent || '', nOn = R.filter((r) => !r.me && r.on).length;
  say(nOn ? hint.includes(`(${nOn} online now)`) : /nobody else is online/.test(hint), `the live hint counts the friends online, ${nOn}, not you: "${hint.slice(0, 90)}"`);
  g.fr.pick = null;
  // (nobody else on the list: no row for you alone)
  const keep = g.fr.players; g.fr.players = keep.filter((p) => p.name === B.name); g.renderFriends();
  say(!document.querySelector('#frList .fr-pl') && /Nobody else has a profile yet/.test($('frList').textContent), 'with nobody else there is no list, and the page says so');
  g.fr.players = keep; g.renderFriends();
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.filter((x) => /^(ok|FAIL)/.test(x)).length}`);
  return out.join('\n');
})()
