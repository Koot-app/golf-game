// FRIEND ROUNDS PAY THE GREEN FEE (user request, 2026-12-03): like a rival match, each player pays the course's green fee
// at their own first tee of a friend round (a 1v1, live or not, or a friends invitational), and it goes to the course
// record's holder. H (through the API) holds the muni's record; F challenges A; A plays it in the game. Checks: the course
// preview says the fee and who gets it; teeing off takes it from A once and H gets it (a line in H's history, the
// plaque's tally); leaving and coming back to the round doesn't take it again.
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/friend-greenfee.js "window.__TAG='123'" frfee
// (a fresh dev server: the muni's record must be H's)
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, TAG = window.__TAG || String(Date.now() % 100000), out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const api = async (path, body, tok) => { const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: JSON.stringify(body) }); let d = {}; try { d = await r.json(); } catch { } return { status: r.status, data: d }; };
  const P = '/api/profile', C = '/api/challenge';
  const career = (name) => ({ v: 1, name, stats: { power: 2, dex: 2, composure: 2, perception: 2 }, cash: 1000, rep: 0, tier: 1, tierMax: 1, history: [], rounds: [] });
  // H holds the muni's record
  const H = 'Fh' + TAG, F = 'Ff' + TAG, A = 'Fa' + TAG;
  const h = await api(P, { action: 'signup', name: H, password: 'testpass1', career: career(H) });
  const rec = await api(P, { action: 'record', tier: 1, scores: [5, 3, 4, 4, 3, 5, 4, 3, 4] }, h.data.token);
  if (!rec.data.record) return `H couldn't set the muni record (${JSON.stringify(rec.data)}): restart the dev server`;
  // A, in the game
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = A; $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return `sign-up failed: ${$('chErr').textContent}`;
  g.career.cash = 1000; g.careerSave(); await sleep(2000);
  await g.loadRecords(true); await sleep(300);
  // F challenges A; A accepts (the entry is held on the server)
  const f = await api(P, { action: 'signup', name: F, password: 'testpass1', career: career(F) });
  const ch = (await api(C, { action: 'create', to: A.toLowerCase(), format: 'stroke', stake: 50, tier: 1, hcp: 'off' }, f.data.token)).data.challenge;
  await api(C, { action: 'accept', id: ch.id }, g.session.token);
  await g.syncLoad(); await sleep(800);
  await g.loadFriends(); await sleep(300);
  g.playFriend(ch.id); await sleep(600);
  const note = document.querySelector('#roundIntro .ri-note').textContent;
  say(new RegExp(`pays the \\$10 green fee: it goes to ${H}`).test(note), `the course preview: "...${(note.match(/Teeing off.*/) || [''])[0]}"`);
  const cash0 = g.career.cash;
  let toasts = [];
  const mo = new MutationObserver(() => { const t = document.querySelector('#toast'); if (t && t.textContent && toasts[toasts.length - 1] !== t.textContent) toasts.push(t.textContent); }); mo.observe(document.body, { subtree: true, childList: true, characterData: true });
  $('riStart').click(); await sleep(2500);
  const pc = g.career.pvpCard;
  say(g.career.cash === cash0 - 10 && pc && pc.feePaid, `teeing off took the $10 green fee: ${cash0} → ${g.career.cash}`);
  say(pc && pc.recFee === 'paid' && pc.recTo === H, `it went to ${pc && pc.recTo} (${pc && pc.recFee})`);
  say(toasts.some((t) => new RegExp(`Green fee \\$10: it goes to ${H}`).test(t)), `the first tee says so: "${(toasts.find((t) => /Green fee/.test(t)) || '').split('\n').find((l) => /Green fee/.test(l))}"`);
  const rs = await api(P, { action: 'records' });
  const hl = await api(P, { action: 'load' }, h.data.token), line = (hl.data.career.history || []).find((x) => x.sale === 'fee');
  say(rs.data.records[1].fees === 10 && hl.data.career.cash === 1010 && line && line.otherName === A, `H has it: cash ${hl.data.career.cash}, "${line && line.result}", the plaque's tally ${rs.data.records[1].fees}`);
  // leave the round before finishing a hole, back out of the preview, then come back: no second fee
  g.quitRound(); await sleep(800);
  g.openClubhouse(); await sleep(300);
  await g.loadFriends(); g.playFriend(ch.id); await sleep(600);
  const note2 = document.querySelector('#roundIntro .ri-note').textContent;
  g.closeRoundIntro(); await sleep(300);
  say(g.career.pvpCard && g.career.pvpCard.id === ch.id && g.career.pvpCard.feePaid, 'the card (fee paid) is kept after backing out of the preview');
  await g.loadFriends(); g.playFriend(ch.id); await sleep(600);
  const cash1 = g.career.cash;
  $('riStart').click(); await sleep(2000);
  say(!/green fee/.test(note2) && g.career.cash === cash1, `back on the 1st tee: no fee in the preview, none taken (${cash1} → ${g.career.cash})`);
  const rs2 = await api(P, { action: 'records' });
  say(rs2.data.records[1].fees === 10, `the holder still has the one fee (${rs2.data.records[1].fees})`);
  mo.disconnect();
  return out.join('\n');
})()
