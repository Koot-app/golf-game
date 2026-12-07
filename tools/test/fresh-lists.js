// FREE-TIER BUDGET (user request, 2026-12-06): going from screen to screen no longer fetches the career, the members
// and the challenges again each time. Lists fetched in the last FRESH_MS (a minute) are used as they are. Anything
// that changes a challenge, or that minute running out, fetches them again. Also checks the ping's and the live poll's
// new timings.
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/fresh-lists.js ""
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true; const g = window.__golf, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const calls = []; const of = window.fetch;
  window.fetch = (url, o) => { try { if (/api\//.test(url) && o && o.body) calls.push(JSON.parse(o.body).action); } catch { /* not JSON */ } return of(url, o); };
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = 'F' + (Date.now() % 1e9); $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return 'sign-up failed: ' + $('chErr').textContent;
  g.openClubhouse(); await sleep(2000);
  say(g.FRESH_MS === 60000 && g.PING_MS === 120000 && g.LIVE.fast === 5000, `timings: fresh ${g.FRESH_MS / 1000} s, ping ${g.PING_MS / 1000} s, live wait poll ${g.LIVE.fast / 1000} s`);
  // screen to screen within the minute: nothing fetched
  let n = calls.length;
  g.openShop(); await sleep(300); g.openClubhouse(); await sleep(800); g.openBagRoom(); await sleep(300); g.openClubhouse(); await sleep(800);
  g.openFriends(); await sleep(800); g.openClubhouse(); await sleep(800); g.openHome(); await sleep(800); g.closeHome(); g.openClubhouse(); await sleep(800);
  const got = calls.slice(n).filter((c) => ['load', 'players', 'list'].includes(c));
  say(got.length === 0, `shop, bag, Friends and home and back within a minute: ${got.length} fetches (${got.join(', ') || 'none'})`);
  say(g.fr.loaded > 0 && g.fr.players.length >= 1, `...the lists are still there (${g.fr.players.length} member(s))`);
  // the minute runs out: the next clubhouse fetches both again
  g.fr.loaded = Date.now() - 61000; g.sync.at = Date.now() - 61000; n = calls.length;
  g.openShop(); await sleep(300); g.openClubhouse(); await sleep(1500);
  say(['load', 'players', 'list'].every((a) => calls.slice(n).includes(a)), `a minute later the clubhouse fetches again: ${calls.slice(n).join(', ')}`);
  // reads leave the lists fresh; anything else through the game's challenge call (here a decline of a made-up id: the
  // server refuses it, but it isn't a read) makes the next look fetch them again
  await g.chApi('list'); await g.chApi('lpoll', { id: '0123456789abcdef', have: 0 });
  say(g.fr.loaded > 0, 'list and lpoll leave the lists fresh');
  await g.chApi('decline', { id: '0123456789abcdef' });
  say(g.fr.loaded === 0, 'a decline (or any change) marks them stale');
  n = calls.length; g.openFriends(); await sleep(1200);
  say(calls.slice(n).includes('list') && calls.slice(n).includes('players') && g.fr.loaded > 0, `...so Friends fetches them at once: ${calls.slice(n).join(', ')}`);
  // the ping: when the server's copy is the same, it marks ours fresh
  g.sync.at = 0; g.lastInput = Date.now(); await g.pingNow(); await sleep(300);
  say(Date.now() - g.sync.at < 3000, 'a ping that finds the career unchanged marks it fresh');
  return out.join('\n');
})()
