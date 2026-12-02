// COURSE RECORDS (user request, 2026-12-02): a plaque in each clubhouse with the course record, and the holder collects
// the green fee of every rival match anyone else plays there. Career only.
//   node tools/test/probe.js http://127.0.0.1:8090/ records @tools/test/course-records.js "window.__TAG='123'" recs
// (on a freshly started dev server: another test's career round at the muni may hold the record. A fresh TAG each
// run.) A signs up in the game; B through the API.
// Checks: the pars the server knows match the game's; the plaque says Unclaimed; A sets the record (only a score that
// beats it is sent); impossible cards and courses not reached are refused; B's green fees reach A (once per match, a
// day's fees in one line that grows), and A's game says so and takes the money; B breaks the record, then A plays a
// rival match there in the game and the fee goes to B; nobody but the admin can clear a record. Ends on the lobby.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, TAG = window.__TAG || String(Date.now() % 100000), out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const api = async (body, tok) => { const r = await fetch('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: JSON.stringify(body) }); let d = {}; try { d = await r.json(); } catch { } return { status: r.status, data: d }; };
  // the server's pars are the game's (api/_career.js COURSES)
  const pars = { 1: g.HOLES.map((h) => h.par), 2: g.TIERS[2].holes.map((h) => h.par), 3: g.TIERS[3].holes.map((h) => h.par), 4: g.TIERS[4].holes.map((h) => h.par) };
  const SRV = { 1: [5, 3, 4, 4, 3, 5, 4, 3, 4], 2: [4, 5, 4, 4, 3, 4, 3, 5, 4], 3: [4, 4, 4, 5, 4, 3, 5, 3, 4], 4: [4, 4, 4, 3, 5, 4, 3, 5, 4] };
  say([1, 2, 3, 4].every((t) => pars[t].join() === SRV[t].join()), `the pars match the server's on all four courses`);
  say([1, 2, 3, 4].every((t) => g.MATCH.fee[t] === [0, 10, 60, 300, 1500][t]), `the green fees match the server's: ${[1, 2, 3, 4].map((t) => g.MATCH.fee[t]).join(', ')}`);
  const P1 = pars[1], par1 = P1.reduce((a, x) => a + x, 0);
  // (it starts from an empty muni plaque: any career round another test finished there may hold the record)
  const pre = await api({ action: 'records' });
  if (pre.data.records && pre.data.records[1]) return `the muni already has a record (${pre.data.records[1].name} ${pre.data.records[1].gross}, another test's): restart the dev server first`;
  // A: in the game
  const A = 'Ra' + TAG, B = 'Rb' + TAG;
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = A; $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return `sign-up failed: ${$('chErr').textContent}`;
  g.career.cash = 1000; g.careerSave(); await sleep(1800);
  await g.loadRecords(true); await sleep(300);
  const plaque = () => [...document.querySelectorAll('#chScene text')].map((t) => t.textContent).join(' ');
  say(/COURSE RECORD/.test(plaque()) && /UNCLAIMED/.test(plaque()), `the lobby's plaque, nobody yet: "${plaque().match(/COURSE RECORD.*?green fee/)}"`);
  // A sets it: 40 (+4)
  const cardA = P1.map((p, i) => p + (i < 4 ? 1 : 0));
  await g.submitRecord(1, cardA, par1); await sleep(300);
  say(g.recs[1] && g.recs[1].name === A && g.recs[1].gross === par1 + 4, `A's 9 holes set it: ${g.recs[1] && `${g.recs[1].name} ${g.recs[1].gross}`}`);
  await g.loadRecords(true); await sleep(300);
  say(new RegExp(`${par1 + 4}.*${A} \\(you\\)`).test(plaque()), `the plaque: "${plaque().replace(/\s+/g, ' ').slice(0, 90)}"`);
  // a worse score isn't even sent; an impossible one is refused
  let n = 0; const f0 = window.fetch; window.fetch = (...a) => { if (String(a[1] && a[1].body).includes('"record"')) n++; return f0(...a); };
  await g.submitRecord(1, P1.map((p) => p + 2), par1); window.fetch = f0;
  say(n === 0, `a worse round isn't sent (${n} calls)`);
  const tokA = g.session.token;
  let r = await api({ action: 'record', tier: 1, scores: P1.map(() => 1) }, tokA);
  say(r.status === 400, `nine holes-in-one: ${r.status} ${r.data.error}`);
  r = await api({ action: 'record', tier: 4, scores: SRV[4] }, tokA);
  say(r.status === 403, `a course A hasn't reached: ${r.status} ${r.data.error}`);
  r = await api({ action: 'recordclear', tier: 1 }, tokA);
  say(r.status === 403, `A can't clear a record (admin only): ${r.status}`);
  // B, through the API: two rival matches at the muni → A collects both fees, in one line for the day
  r = await api({ action: 'signup', name: B, password: 'testpass1', career: { name: B, cash: 500, tier: 1, tierMax: 1 } });
  const tokB = r.data.token;
  say(!!tokB, `B signs up (${r.status})`);
  r = await api({ action: 'greenfee', tier: 1, amount: 10, match: 'm1-111' }, tokB);
  say(r.status === 200 && r.data.paid && r.data.to === A, `B's first green fee goes to A: ${JSON.stringify(r.data)}`);
  r = await api({ action: 'greenfee', tier: 1, amount: 10, match: 'm1-111' }, tokB);
  say(r.status === 200 && !r.data.paid && r.data.dup, `the same match again: not paid twice ${JSON.stringify(r.data)}`);
  r = await api({ action: 'greenfee', tier: 1, amount: 11, match: 'm2-222' }, tokB);
  say(r.status === 400, `more than the muni's $10: ${r.status} ${r.data.error}`);
  r = await api({ action: 'greenfee', tier: 1, amount: 7, match: 'm2-222' }, tokB);
  say(r.status === 200 && r.data.paid, `a fee B was short of ($7 paid, raked for the rest): ${JSON.stringify(r.data)}`);
  r = await api({ action: 'records' });
  say(r.data.records[1].fees === 17 && r.data.records[1].n === 2, `the plaque's tally: ${r.data.records[1].fees} from ${r.data.records[1].n}`);
  // A's game picks it up: the money, one history line, the notice
  const cash0 = g.career.cash;
  let toasts = []; const tEl = document.getElementById('toast') || document.querySelector('.toast');
  const mo = new MutationObserver(() => { const t = document.querySelector('#toast, .toast'); if (t && t.textContent) toasts.push(t.textContent); }); mo.observe(document.body, { subtree: true, childList: true, characterData: true });
  await g.syncLoad(); await sleep(800);
  const lines = g.career.history.filter((h) => h.sale === 'fee');
  say(g.career.cash === cash0 + 17, `A's cash ${cash0} → ${g.career.cash} (+17)`);
  say(lines.length === 1 && lines[0].n === 2 && lines[0].net === 17, `one line for the day: "${lines[0] && lines[0].result}" (+${lines[0] && lines[0].net})`);
  say(toasts.some((t) => /course record pays: \$17/.test(t)), `the notice: "${(toasts.find((t) => /course record pays/.test(t)) || '').replace(/\n/g, ' / ')}"`);
  toasts = [];
  g.noticeFees(); await sleep(200);
  say(!toasts.some((t) => /course record pays/.test(t)), `said once`);
  // B breaks it (39); B's own fee then goes nowhere
  r = await api({ action: 'record', tier: 1, scores: P1.map((p, i) => p + (i < 3 ? 1 : 0)) }, tokB);
  say(r.data.record && r.data.prev && r.data.prev.name === A, `B breaks it with ${r.data.rec && r.data.rec.gross}: ${JSON.stringify(r.data.prev)}`);
  r = await api({ action: 'record', tier: 1, scores: P1.map((p, i) => p + (i < 3 ? 1 : 0)) }, tokB);
  say(!r.data.record, `a tie doesn't take it (record: ${r.data.record})`);
  r = await api({ action: 'greenfee', tier: 1, amount: 10, match: 'm3-333' }, tokB);
  say(!r.data.paid && r.data.self, `B's own fee: nobody collects it ${JSON.stringify(r.data)}`);
  // A plays a rival match at the muni in the game: the picker names B, and the fee goes to B
  await g.loadRecords(true); await sleep(300);
  g.openMatchPicker(); await sleep(400);
  say(new RegExp(`goes to ${B}`).test($('cmFee').textContent), `the match picker: "${$('cmFee').textContent}"`);
  g.teeOffMatch(); await sleep(800);
  toasts = [];
  $('riStart').click(); await sleep(2500);
  const m = g.career.match;
  say(m && m.feePaid && m.recFee === 'paid' && m.recTo === B, `teeing off: the $10 fee went to ${m && m.recTo} (${m && m.recFee})`);
  say(toasts.some((t) => new RegExp(`green fee goes to ${B}`).test(t)), `the first tee says so: "${(toasts.find((t) => /green fee goes/.test(t)) || '').split('\n').find((l) => /green fee/.test(l))}"`);
  r = await api({ action: 'records' });
  say(r.data.records[1].name === B && r.data.records[1].fees === 10, `B's plaque tally: ${r.data.records[1].fees}`);
  // the same match picked up again (a reload): not sent again
  m.recFee = 'due'; await g.payRecordFee(m);
  say(m.recFee === 'none', `the match resumed: the server already has it (${m.recFee})`);
  r = await api({ action: 'records' });
  say(r.data.records[1].fees === 10, `still ${r.data.records[1].fees}`);
  // B's money
  r = await api({ action: 'load' }, tokB);
  const bl = (r.data.career.history || []).filter((h) => h.sale === 'fee');
  say(r.data.career.cash === 510 && bl.length === 1, `B got it: cash ${r.data.career.cash}, "${bl[0] && bl[0].result}"`);
  mo.disconnect();
  return out.join('\n');
})()
