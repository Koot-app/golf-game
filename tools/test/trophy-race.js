// THE TROPHY RACE (user request, 2026-12-05): the trophy room's pieces count toward your worth on the money list, their
// prices compound 10% a week for 13 weeks (on sale or in a case alike), each piece has ONE owner a season (whoever buys
// it first), and an owner can sell one back to the shop for 75% of that week's price, which puts it back on sale.
// Season 1's weeks count from Monday 7 December 2026; pieces bought before the race stay with whoever has them.
//   needs a FRESH dev server (the season's list is filled in from the careers the first time it's read):
//   node tools/test/devserver.js 8092      then
//   node tools/test/probe.js "http://127.0.0.1:8092/?nohome" trophy-race @tools/test/trophy-race.js "window.__x=1" trophy-race
// The weeks are moved with the dev server's /__clock (the server's prices) and window.__troClock (the game's).
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const api = async (action, body = {}, tok = null) => {
    const r = await fetch('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ action, ...body }) });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
  const W = 7 * 86400000, S1 = g.TRO.s1;
  const clock = async (weeks) => {            // (weeks after the race's start, plus a day; null: the real time)
    const off = weeks === null ? 0 : S1 + weeks * W + 86400000 - Date.now();
    window.__troClock = off;
    await fetch('/__clock', { method: 'POST', body: JSON.stringify({ offset: off }) });
  };
  const T = (id) => g.TROPHIES.find((t) => t.id === id), price = (id) => g.troPrice(T(id)), sellP = (id) => g.troSell(T(id));
  const n = Date.now() % 1e4, mk = (p) => `${p}${n}`;
  const signup = async (name, career) => { const r = await api('signup', { name, password: 'pw', career: { v: 1, name, cash: 150, ...career } }); return r.data; };
  const load = async (tok) => (await api('load', {}, tok)).data;
  const save = async (tok, change) => { const d = await load(tok); change(d.career); return api('save', { career: d.career, ver: d.ver }, tok); };
  await clock(0);

  // ---- the prices (the game's and the server's are the same formula)
  const gp = T('goldputter');
  say(g.troWeek() === 0 && price('goldputter') === 75000, `week 0 (the race's first week): the golden putter is ${price('goldputter')}`);
  await clock(6); const p6 = price('goldputter'); await clock(13); const p13 = price('goldputter'); await clock(30); const p30 = price('goldputter');
  say(p6 === 132870 && p13 === 258920 && p30 === p13 && g.troWeek() === 13, `10% a week, compounding: week 6 ${p6}, week 13 ${p13}, and it stops there (week 30: ${p30})`);
  await clock(0);

  // ---- a career brought from a PC: its pieces go back to the shop at what they cost
  const X = await signup(mk('TX'), { trophies: ['flag', 'gutta'], cash: 100 });
  say(X.career && X.career.trophies.length === 0 && X.career.cash === 100 + 22500 + 2000, `a new profile bringing a PC's flag and gutta ball: refunded (${X.career && X.career.cash}), cases empty`);

  // ---- season 1's pieces from before the race: two players both have the claret jug
  const L1 = await signup(mk('TL'), {}), L2 = await signup(mk('TM'), {});
  await save(L1.token, (c) => { c.trophies = ['jug']; }); await save(L2.token, (c) => { c.trophies = ['jug', 'blazer']; });
  const A = await signup(mk('TA'), { cash: 0 }), B = await signup(mk('TB'), { cash: 0 });
  await save(A.token, (c) => { c.cash = 300000; }); await save(B.token, (c) => { c.cash = 300000; });
  const o1 = (await api('trophies', {}, A.token)).data;
  say(o1.owners && (o1.owners.jug || []).length === 2 && (o1.owners.blazer || [])[0] === L2.name && o1.week === 0, `the list, first read: the jug owned by ${(o1.owners.jug || []).join(' and ')}, the blazer by ${(o1.owners.blazer || []).join()}`);
  const j1 = await api('buytrophy', { id: 'jug', price: price('jug') }, A.token);
  say(j1.status === 409 && /own/.test(j1.data.error), `a piece someone has can't be bought: ${j1.status} "${j1.data.error}"`);

  // ---- the race: A buys the ledger first; B can't
  const a1 = await api('buytrophy', { id: 'ledger', price: price('ledger') }, A.token), ac = (await load(A.token)).career;
  say(a1.status === 200 && ac.cash === 300000 - 1250 && ac.trophies.includes('ledger') && ac.troPaid.ledger === 1250 && ac.history.some((h) => h.sale === 'trophy' && h.tro === 'ledger' && h.net === -1250),
    `A buys the ledger at week 0: ${a1.status}, cash ${ac.cash}, paid ${ac.troPaid && ac.troPaid.ledger}, a history line`);
  const b1 = await api('buytrophy', { id: 'ledger', price: price('ledger') }, B.token);
  say(b1.status === 409 && new RegExp(A.name).test(b1.data.error), `B is too late for it: ${b1.status} "${b1.data.error}"`);
  const b2 = await api('buytrophy', { id: 'gutta', price: 1 }, B.token);
  say(b2.status === 409 && b2.data.price === 2000, `a price that isn't this week's is refused, with the right one: ${b2.status} ${b2.data.price}`);
  const b3 = await api('buytrophy', { id: 'gutta', price: price('gutta') }, B.token);
  const a2 = await api('buytrophy', { id: 'ledger', price: price('ledger') }, A.token);
  say(b3.status === 200 && a2.status === 409, `B buys the gutta ball (${b3.status}); A can't buy the ledger twice (${a2.status} "${a2.data.error}")`);

  // ---- six weeks on: worth more; A sells the ledger back for 75%, and it's back on sale (B buys it at this week's price)
  await clock(6);
  const lp6 = price('ledger'), ls6 = sellP('ledger'), w6 = (await api('trophies', {}, A.token)).data.week;
  const s1 = await api('selltrophy', { id: 'ledger', price: ls6 }, A.token), ac2 = (await load(A.token)).career;
  say(w6 === 6 && lp6 === 2210 && ls6 === 1660 && s1.status === 200 && ac2.cash === 300000 - 1250 + 1660 && !ac2.trophies.includes('ledger') && !(ac2.troPaid || {}).ledger,
    `week ${w6}: the ledger is ${lp6}; A sells it back for ${ls6} (${s1.status}): cash ${ac2.cash}, gone from the case`);
  const s2 = await api('selltrophy', { id: 'ledger', price: ls6 }, A.token);
  const b4 = await api('buytrophy', { id: 'ledger', price: lp6 }, B.token);
  say(s2.status === 404 && b4.status === 200, `it can't be sold twice (${s2.status}); it's back on sale and B buys it at ${lp6} (${b4.status})`);

  // ---- the shared jug: one of its owners sells, the other still has it; when that one starts over, it's free
  const s3 = await api('selltrophy', { id: 'jug', price: sellP('jug') }, L1.token), j2 = await api('buytrophy', { id: 'jug', price: price('jug') }, A.token);
  say(s3.status === 200 && j2.status === 409 && new RegExp(L2.name).test(j2.data.error), `L1 sells their jug (${s3.status}); still L2's: ${j2.status} "${j2.data.error}"`);
  await save(L2.token, (c) => { c.trophies = []; c.cash = 150; });                  // (L2 starts over)
  const j3 = await api('buytrophy', { id: 'jug', price: price('jug') }, A.token);
  say(j3.status === 200, `L2 started over, so the jug is free: A buys it at ${price('jug')} (${j3.status})`);

  // ---- the money list: worth = cash + the trophy room at this week's prices
  const ml = g.moneyList([{ name: 'Rich', cash: 100000, trophies: [] }, { name: 'Collector', cash: 1000, trophies: ['goldputter', 'blazer'] }, { name: 'Nobody', cash: null }]);
  say(ml[0].name === 'Collector' && ml[0].worth === 1000 + price('goldputter') + price('blazer') && ml[1].name === 'Rich' && ml[2].place === 0,
    `the money list at week 6: ${ml.map((p) => `${p.place}. ${p.name} ${p.worth}`).join(', ')}`);

  // ---- in the game: B signs in; the trophy room shows what's theirs, what's others', and sells one back
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=in]').click(); await sleep(100);
  $('chName').value = B.name; $('siPw').value = 'pw'; $('chCreate').click(); await sleep(2000);
  if (!g.career || g.career.name !== B.name) return out.concat(`could not sign in as ${B.name}: ${$('chErr').textContent}`).join('\n');
  g.openClubhouse(); await sleep(600); g.openTrophies(); await sleep(1200);
  const row = (id) => [...document.querySelectorAll('#trList .tr-row')].find((r) => r.querySelector(`[data-buytr="${id}"], [data-selltr="${id}"]`) || r.textContent.includes(T(id).name));
  const txt = (id) => (row(id) ? row(id).textContent.replace(/\s+/g, ' ') : '');
  say(/Paid \$2,210/.test(txt('ledger')) && /Sell back · \$1,660/.test(txt('ledger')) && /Owned by/.test(txt('jug')) && new RegExp(A.name).test(txt('jug')) && !!row('goldputter').querySelector('[data-buytr]'),
    `B's room: ledger "${txt('ledger').slice(-60)}" · jug "${txt('jug').slice(-30)}" · the golden putter for sale`);
  say(/10% every week/.test($('trList').textContent) && /week 6 of 13/.test($('trList').textContent), `the room says how prices rise: "${($('trList').querySelector('.tr-grow') || {}).textContent.slice(0, 90)}…"`);
  const cash0 = g.career.cash;
  row('gutta').querySelector('[data-selltr]').click(); await sleep(2500);
  say(!g.career.trophies.includes('gutta') && g.career.cash === cash0 + sellP('gutta') && /back on sale/.test($('trMsg').textContent),
    `selling the gutta ball back from the room: cash ${cash0} → ${g.career.cash} (+${sellP('gutta')}), "${$('trMsg').textContent}"`);
  row('featherie').querySelector('[data-buytr]').click(); await sleep(2500);
  say(g.career.trophies.includes('featherie') && g.career.troPaid.featherie === price('featherie'), `buying the featherie from the room at ${price('featherie')}: in the case, paid ${g.career.troPaid && g.career.troPaid.featherie}`);
  // (the game's next save must not bring the gutta ball back: the server's list is the word)
  await sleep(2500); const bc = (await load(g.session.token)).career;
  say(!bc.trophies.includes('gutta') && bc.trophies.includes('featherie') && bc.trophies.includes('ledger'), `on the server after the game saved: ${bc.trophies.join(', ')}`);
  await clock(null);
  out.push(`${out.filter((x) => x.startsWith('FAIL')).length} failed of ${out.filter((x) => /^(ok|FAIL)/.test(x)).length}`);
  return out.join('\n');
})()
