// FRIENDS PLAY ANY COURSE (user request, 2026-12-06): "friends can challenge friends on any course in the game ... They
// don't have to unlock them for this sake. But for playing NPCs and going through that campaign, then you do have to
// unlock them." Three players on the muni's circuit only (tierMax 1): A in the game, B and H through the API.
// Checks: the 1v1 form and the invitational form offer all four courses; A sends a 1v1 on Blackwater and B accepts it;
// H's invitational at Hawthorne is sent and accepted; a course record on a course you haven't opened counts only with
// a friend round of yours there (and a green fee only with its key); A plays the Blackwater round, and the career
// stays on the muni's circuit.
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/friends-any-course.js "window.__TAG='123'" anycourse
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, TAG = window.__TAG || String(Date.now() % 100000), out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const api = async (path, body, tok) => { const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: JSON.stringify(body) }); let d = {}; try { d = await r.json(); } catch { } return { status: r.status, data: d }; };
  const P = '/api/profile', C = '/api/challenge';
  const career = (name) => ({ v: 1, name, stats: { power: 2, dex: 2, composure: 2, perception: 2 }, cash: 3000, rep: 0, tier: 1, tierMax: 1, history: [], rounds: [] });
  const A = 'Ka' + TAG, B = 'Kb' + TAG, H = 'Kh' + TAG, a = A.toLowerCase(), bid = B.toLowerCase();
  const b = (await api(P, { action: 'signup', name: B, password: 'testpass1', career: career(B) })).data;
  const h = (await api(P, { action: 'signup', name: H, password: 'testpass1', career: career(H) })).data;
  if (!b.token || !h.token) return 'API sign-ups refused (rate limit?): wait a minute';
  // A, in the game, on the muni's circuit only
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = A; $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return `sign-up failed: ${$('chErr').textContent}`;
  g.career.cash = 3000; g.careerSave(); await sleep(2000);
  say((g.career.tierMax || 1) === 1, `A has only the muni open (tierMax ${g.career.tierMax})`);
  // the 1v1 form: all four courses, none locked
  g.openClubhouse(); await sleep(200); g.openFriends(); await sleep(200); await g.loadFriends(); await sleep(400);
  const btn = document.querySelector(`#frList button[data-act=challenge][data-to="${bid}"]`);
  if (!btn) return out.concat(`no 1v1 button for ${B}`).join('\n');
  btn.click(); await sleep(300);
  const tb = [...document.querySelectorAll('#ccTier button')];
  say(tb.length === 4 && tb.every((x) => !x.disabled), `the 1v1 form offers ${tb.length} courses, ${tb.filter((x) => x.disabled).length} locked: ${tb.map((x) => x.textContent).join(', ')}`);
  tb[3].click(); await sleep(100);
  $('ccGo').click(); await sleep(1500);
  await g.loadFriends(); await sleep(300);
  const sent = g.fr.list.find((c) => c.from === a && c.to === bid);
  say(sent && sent.tier === 4 && sent.status === 'pending', `A's 1v1 on Blackwater was sent: ${sent ? `tier ${sent.tier}, ${sent.status}` : $('ccErr').textContent}`);
  if (!sent) return out.join('\n');
  let r = await api(C, { action: 'accept', id: sent.id }, b.token);
  say(r.status === 200 && r.data.challenge.status === 'open', `B (muni only) accepts it: ${r.status} ${r.data.error || r.data.challenge.status}`);
  // the invitational form: all four too
  g.openFriends(); await sleep(200); g.openInvForm(); await sleep(300);
  const ib = [...document.querySelectorAll('#ccTier button')];
  say(ib.length === 4 && ib.every((x) => !x.disabled), `the invitational form offers ${ib.length} courses, ${ib.filter((x) => x.disabled).length} locked`);
  g.openFriends(); await sleep(200);
  // H's invitational at Hawthorne, accepted by B
  r = await api(C, { action: 'invite', to: [a, bid], format: 'stroke', stake: 10, tier: 3, hcp: 'off' }, h.token);
  const inv = r.data.challenge;
  say(r.status === 200 && inv && inv.tier === 3, `H (muni only) invites to Hawthorne: ${r.status} ${r.data.error || ''}`);
  r = await api(C, { action: 'accept', id: inv && inv.id }, b.token);
  say(r.status === 200, `B accepts the Hawthorne invitational: ${r.status} ${r.data.error || ''}`);
  // course records and green fees on a course not open to you: only from a friend round of yours there
  const S4 = [5, 4, 5, 4, 4, 5, 4, 4, 5];
  r = await api(P, { action: 'record', tier: 4, scores: S4 }, b.token);
  say(r.status === 403, `B's Blackwater record with no friend round named: refused (${r.status})`);
  r = await api(P, { action: 'record', tier: 4, scores: S4, ch: inv.id }, b.token);
  say(r.status === 403, `... with the Hawthorne invitational named: refused (${r.status})`);
  r = await api(P, { action: 'record', tier: 4, scores: S4, ch: sent.id }, h.token);
  say(r.status === 403, `H naming A and B's round (not H's): refused (${r.status})`);
  r = await api(P, { action: 'record', tier: 4, scores: S4, ch: sent.id }, b.token);
  const fresh = r.status === 200 && r.data.record;
  say(r.status === 200, `B's Blackwater round from the 1v1: ${r.status} ${r.data.record ? 'a record' : `not a record (${r.data.rec && r.data.rec.gross} stands)`}`);
  r = await api(P, { action: 'greenfee', tier: 4, amount: 100, match: 'm1-5' }, h.token);
  say(r.status === 403, `H's Blackwater green fee from a rival match: refused (${r.status})`);
  // A plays the Blackwater round in the game: the course is Blackwater's, the career stays on the muni
  await g.syncLoad(); await sleep(300); await g.loadRecords(true); await sleep(300); await g.loadFriends(); await sleep(300);
  g.playFriend(sent.id); await sleep(700);
  const note = (document.querySelector('#roundIntro .ri-note') || {}).textContent || '';
  $('riStart').click(); await sleep(2500);
  const pc = g.career.pvpCard;
  const pars = g.HOLES.map((x) => x.par).join('');      // (Blackwater's pars, as the server has them: inv-api.js)
  say(g.round.on && g.round.pvp && g.round.pvp.tier === 4 && pars === '444354354', `A is on Blackwater (pars ${pars}; the 1st: ${g.HOLE && g.HOLE.name}, par ${g.HOLE && g.HOLE.par})`);
  if (fresh) say(pc && pc.recFee === 'paid' && pc.recTo === B, `A's green fee went to the record holder: ${pc && pc.recFee} to ${pc && pc.recTo} (preview: "${(note.match(/Teeing off.*/) || [''])[0]}")`);
  say((g.career.tierMax || 1) === 1 && (g.career.tier || 1) === 1, `the career is still on the muni's circuit (tier ${g.career.tier}, open to ${g.career.tierMax})`);
  g.quitRound(); await sleep(800);
  return out.join('\n');
})()
