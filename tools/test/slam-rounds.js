// GRAND SLAM CHAMPION IN FRIEND ROUNDS (user request, 2026-12-09: "show the title in live and friend rounds too").
// The server notes each player's title as a 1v1 is accepted or an invitational starts (ch.slams, from the careers it
// reads then); the game shows it by the other player's name: the course preview, the toast as you tee off, the bar
// over the course, the scorecard (and your own row), and the final shared card. A in the game (a Grand Slam Champion
// once), B (twice) and H (never) through the API.
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/slam-rounds.js "window.__TAG='123'" slamrounds
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, TAG = window.__TAG || String(Date.now() % 100000), out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const api = async (path, body, tok) => { const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: JSON.stringify(body) }); let d = {}; try { d = await r.json(); } catch { } return { status: r.status, data: d }; };
  const P = '/api/profile', C = '/api/challenge';
  const career = (name, slams) => ({ v: 1, name, stats: { power: 2, dex: 2, composure: 2, perception: 2 }, cash: 3000, rep: 0, tier: 1, tierMax: 1, history: [], rounds: [], ...(slams ? { slams } : {}) });
  const A = 'Sa' + TAG, B = 'Sb' + TAG, H = 'Sh' + TAG, a = A.toLowerCase(), bid = B.toLowerCase(), hid = H.toLowerCase();
  const b = (await api(P, { action: 'signup', name: B, password: 'testpass1', career: career(B, 2) })).data;
  const h = (await api(P, { action: 'signup', name: H, password: 'testpass1', career: career(H, 0) })).data;
  if (!b.token || !h.token) return 'API sign-ups refused (rate limit?): wait a minute';
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = A; $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return `sign-up failed: ${$('chErr').textContent}`;
  g.career.cash = 3000; g.career.slams = 1; g.careerSave(); await sleep(2000);
  const tok = g.session.token;
  // ---- a 1v1: A challenges B, B accepts
  let r = await api(C, { action: 'create', to: bid, format: 'stroke', stake: 10, tier: 1, hcp: 'off' }, tok);
  const id1 = r.data.challenge && r.data.challenge.id;
  if (!id1) return out.concat(`the 1v1 wasn't sent: ${r.status} ${r.data.error}`).join('\n');
  r = await api(C, { action: 'accept', id: id1 }, b.token);
  const s1 = (r.data.challenge || {}).slams || {};
  say(r.status === 200 && s1[a] === 1 && s1[bid] === 2, `B accepts: the server notes the titles ${JSON.stringify(s1)}`);
  // ---- A plays it
  g.openClubhouse(); await sleep(200); g.openFriends(); await sleep(200); await g.loadFriends(true); await sleep(300);
  g.playFriend(id1); await sleep(800);
  const hd = document.querySelector('#roundIntro .card-h span');
  say(g.career.pvpCard.vsSlams === 2 && /2× Grand Slam/.test(hd.textContent) && hd.querySelector('.gs-tag'), `the preview: "${hd.textContent}"`);
  $('riStart').click(); await sleep(1200);
  const tt = ($('toast') || {}).textContent || '';
  say(/🏆 .*: 2× Grand Slam Champion/.test(tt), `teeing off: "${(tt.match(/🏆.*/) || [tt.slice(-60)])[0]}"`);
  say(/vs .* 🏆 ·/.test($('tbRound').textContent), `the bar: "${$('tbRound').textContent}"`);
  g.showScorecard(); await sleep(300);
  const st = $('scTitle'), me = document.querySelector('#scTable tr.me td');
  say(/vs .*2× Grand Slam/.test(st.textContent) && st.querySelector('.gs-tag'), `the scorecard: "${st.textContent}"`);
  say(me && me.querySelector('.gs-tag.mini') && me.textContent.includes('🏆'), `your own row: "${me && me.textContent}"`);
  g.scorecardNext && $('scorecard').classList.contains('on') && $('scorecard').classList.remove('on');
  g.leaveHole && g.leaveHole(); await sleep(1500);
  // ---- the final shared card (looked at as A, framed: nothing marked seen)
  const card = Array.from({ length: 9 }, () => ({ strokes: 4, putts: 2, pen: 0, par: 4 }));
  g.showSharedCard({ id: 'x', from: a, to: bid, names: { [a]: A, [bid]: B }, tier: 1, format: 'stroke', stake: 10, cards: { [a]: card, [bid]: card }, strokes: {}, slams: { [a]: 1, [bid]: 2 }, result: { line: 'Halved', net: { [a]: 0, [bid]: 0 } } }, '', { as: a });
  await sleep(200);
  const rows = [...document.querySelectorAll('#scTable tr')].slice(2, 4).map((tr) => tr.cells[0]);
  say(rows.length === 2 && rows.every((c) => c.querySelector('.gs-tag.mini')) && /2×/.test(rows[1].textContent), `the final card's names: ${rows.map((c) => `"${c.textContent}"`).join(', ')} · title "${$('scTitle').textContent}"`);
  $('scorecard').classList.remove('on', 'pvp');
  // ---- an invitational: H invites A and B; the field's titles in A's preview
  r = await api(C, { action: 'invite', to: [a, bid], format: 'stroke', stake: 10, tier: 1, hcp: 'off' }, h.token);
  const inv = r.data.challenge;
  if (!inv) return out.concat(`the invitational wasn't sent: ${r.status} ${r.data.error}`).join('\n');
  await api(C, { action: 'accept', id: inv.id }, b.token); await api(C, { action: 'accept', id: inv.id }, tok);
  r = await api(C, { action: 'start', id: inv.id }, h.token);
  const s2 = (r.data.challenge || {}).slams || {};
  say(r.status === 200 && s2[a] === 1 && s2[bid] === 2 && !(hid in s2), `H starts it: the server notes ${JSON.stringify(s2)}`);
  // (A's 1v1 round is on the go: finish it on paper so the invitational can start)
  g.career.pvpCard = null; g.careerSave();
  g.openClubhouse(); await sleep(200); g.openFriends(); await sleep(200); await g.loadFriends(true); await sleep(300);
  g.playFriend(inv.id); await sleep(800);
  const note = document.querySelector('#roundIntro .ri-note').textContent;
  say(/In the field: Sb\d+, 2× Grand Slam Champion/.test(note) && !/Sa\d+, /.test(note) && !/Sh\d+, /.test(note), `the invitational's preview: "${(note.match(/🏆.*/) || ['none'])[0]}"`);
  // ---- no title, no tag
  say(g.slamTag(0, true) === '' && g.slamTag(0, 'mini') === '' && g.slamTag(3, 'mini').includes('🏆 3×'), 'no title: no tag; the cup alone in a card\'s name column');
  return out.join('\n');
})();
