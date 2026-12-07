// FRIENDS INVITATIONALS (user request, 2026-11-20), the server side (api/challenge.js): four players by the API, the host
// invites three, two accept, one declines; the host starts it; cards go in hole by hole; it settles. Stroke play (the
// pot to the lowest net, handicap strokes to the best in the field) and skins (the one lowest net on a hole takes it,
// a tie carries, unclaimed skins go back). Then the edges: a forfeit, calling it off, a start with nobody in.
// DEV server only.
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/inv-api.js 0 inv-api
(async () => {
  const out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const post = (token, action, body = {}, path = '/api/challenge') => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ action, ...body }) }).then(async (r) => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
  const tag = Date.now() % 1e7;
  // handicap rounds: gross over par 35 at the muni -> handicaps about 2, 6, 10, 14
  const rounds = (over) => [0, 1, 2].map((k) => ({ gross: 35 + over, par: 35, tier: 1, date: Date.now() - k * 1000 }));
  const mk = async (n, over, t = 1) => { const r = await post(null, 'signup', { name: n, password: 'testpass1', career: { v: 1, name: n, stats: { power: 2, dex: 2, composure: 2, perception: 2 }, cash: 1000, rep: 0, tier: t, tierMax: t, history: [], rounds: rounds(over) } }, '/api/profile'); return { name: n, id: n.toLowerCase(), token: r.token }; };
  const P = [await mk('Ho' + tag, 2), await mk('Aa' + tag, 6), await mk('Bb' + tag, 10), await mk('Cc' + tag, 14)];
  if (P.some((p) => !p.token)) return 'sign-ups refused (rate limit?)';
  const cash = async (p) => { const r = await post(p.token, 'load', {}, '/api/profile'); return r.career ? r.career.cash : NaN; };
  const PARS = [5, 3, 4, 4, 3, 5, 4, 3, 4];
  const play = async (p, id, over) => {                     // nine holes, then the card: par + over[i] on each
    for (let i = 0; i < 9; i++) await post(p.token, 'hole', { id, i, strokes: PARS[i] + over[i], putts: 2, pen: 0 });
    return post(p.token, 'submit', { id, card: PARS.map((x, i) => ({ strokes: x + over[i], putts: 2, pen: 0 })) });
  };
  const [H, A, B, C] = P;
  // ---- 1. stroke play, $100 each, handicaps on
  let r = await post(H.token, 'invite', { to: [A.id, B.id, C.id], format: 'stroke', stake: 100, tier: 1, hcp: 'auto' });
  say(r.status === 200 && r.challenge.kind === 'inv' && r.challenge.players.length === 4, `invite 3 friends to stroke play: ${r.status} ${r.error || `${r.challenge.players.length} players, the host's stake held ${!!r.challenge.held[H.id]}`}`);
  const id = r.challenge.id;
  say((await cash(H)) === 900, `the host's $100 is held at once (cash ${await cash(H)})`);
  r = await post(H.token, 'start', { id }); say(r.status === 400, `start with only the host in is refused: "${r.error}"`);
  r = await post(A.token, 'accept', { id }); say(r.status === 200 && r.challenge.accepted[A.id], `A accepts (cash ${await cash(A)})`);
  r = await post(B.token, 'accept', { id }); say(r.status === 200, `B accepts (cash ${await cash(B)})`);
  r = await post(C.token, 'decline', { id }); say(r.status === 200 && r.challenge.declined[C.id], `C declines (cash ${await cash(C)}, untouched)`);
  r = await post(A.token, 'start', { id }); say(r.status === 400, `only the host starts it: "${r.error}"`);
  r = await post(H.token, 'start', { id });
  const st = r.challenge || {};
  say(r.status === 200 && st.status === 'open' && st.field.length === 3, `the host starts it: ${st.status}, field ${(st.field || []).length} (C left out) · strokes ${JSON.stringify(st.strokes)} (${st.why})`);
  r = await post(C.token, 'hole', { id, i: 0, strokes: 5, putts: 2, pen: 0 }); say(r.status === 400, `C, left out, can't send a hole: "${r.error}"`);
  // gross: H +2, A +4, B +5 a hole spread over the nine; with strokes H 0, A ~4, B ~8 the net decides
  const spread = (n) => PARS.map((_, i) => (i < n % 9 ? 1 : 0) + Math.floor(n / 9));
  await play(H, id, spread(2)); await play(A, id, spread(4));
  r = await play(B, id, spread(5));
  const res = (r.challenge || {}).result || {};
  say(r.challenge && r.challenge.status === 'done', `all three cards in: settled, "${res.line}"`);
  out.push(`      standings (net): ${(res.standings || []).map((s) => `${st.names[s.p]} ${s.net} (gross ${s.gross})`).join(' · ')}`);
  const cs = { H: await cash(H), A: await cash(A), B: await cash(B), C: await cash(C) };
  say(cs.H + cs.A + cs.B === 3000 && cs.C === 1000, `money: ${JSON.stringify(cs)} · the three in the field still hold $3,000 between them, C untouched`);
  // ---- 2. skins, $10 a hole, handicaps off: H wins holes 1-2, A hole 3, ties after, B wins the last
  const before = { H: await cash(H), A: await cash(A), B: await cash(B) };            // (before the invite takes the host's stake)
  r = await post(H.token, 'invite', { to: [A.id, B.id], format: 'skins', stake: 10, tier: 1, hcp: 'off' });
  const sid = r.challenge.id;
  await post(A.token, 'accept', { id: sid }); await post(B.token, 'accept', { id: sid }); await post(H.token, 'start', { id: sid });
  const z = [0, 0, 0, 0, 0, 0, 0, 0, 0], set = (a, k, v) => { const c = a.slice(); c[k] = v; return c; };
  await play(H, sid, set(set(set(set(set(set(set(z, 0, -1), 1, -1), 2, 1), 3, 0), 4, 0), 5, 0), 8, 1));
  await play(A, sid, set(set(set(z, 0, 0), 2, -1), 8, 1));
  r = await play(B, sid, set(z, 8, -1));
  const sr = (r.challenge || {}).result || {}, after = { H: await cash(H), A: await cash(A), B: await cash(B) };
  const d = { H: after.H - before.H, A: after.A - before.A, B: after.B - before.B };
  say(sr.kind === 'played', `skins settled: "${sr.line}" · by hole ${JSON.stringify((sr.skins || {}).byHole)}`);
  say(d.H + d.A + d.B === 0 && d.H === -30 && d.A === -60 && d.B === 90, `skins money moves ${JSON.stringify(d)} (want H −30: 2 skins of $30 less $90 in; A −60; B +90: 6 carried skins) and adds up to nothing`);
  // ---- 3. a forfeit: two play, the third forfeits; the forfeiter's stake stays in the pot
  const b3 = { H: await cash(H), A: await cash(A), B: await cash(B) };
  r = await post(H.token, 'invite', { to: [A.id, B.id], format: 'stroke', stake: 50, tier: 1, hcp: 'off' });
  const fid = r.challenge.id;
  await post(A.token, 'accept', { id: fid }); await post(B.token, 'accept', { id: fid }); await post(H.token, 'start', { id: fid });
  await play(H, fid, z); r = await post(B.token, 'forfeit', { id: fid }); say(r.status === 200 && r.challenge.status === 'open', `B forfeits; it waits for A (${r.challenge && r.challenge.status})`);
  r = await play(A, fid, spread(3));
  const a3 = { H: await cash(H), A: await cash(A), B: await cash(B) };
  say(a3.H - b3.H === 100 && a3.A - b3.A === -50 && a3.B - b3.B === -50, `H wins the $150 pot: moves H ${a3.H - b3.H}, A ${a3.A - b3.A}, B ${a3.B - b3.B} · "${r.challenge && r.challenge.result.line}"`);
  // ---- 4. called off before it starts: every stake back
  r = await post(H.token, 'invite', { to: [A.id, B.id], format: 'stroke', stake: 40, tier: 1, hcp: 'off' });
  const cid = r.challenge.id, b4 = { H: await cash(H), A: await cash(A) };
  await post(A.token, 'accept', { id: cid });
  r = await post(H.token, 'cancel', { id: cid });
  say(r.status === 200 && r.challenge.status === 'closed' && (await cash(H)) === b4.H + 40 && (await cash(A)) === b4.A, `called off: closed, the host's and A's $40 back (H ${await cash(H) - b4.H}, A ${await cash(A) - b4.A} vs after accepting)`);
  // ---- 5. a list from a player's side: the others' cards hidden while it's open
  r = await post(H.token, 'invite', { to: [A.id, B.id], format: 'stroke', stake: 5, tier: 1, hcp: 'off' });
  const lid = r.challenge.id;
  await post(A.token, 'accept', { id: lid }); await post(H.token, 'start', { id: lid }); await play(H, lid, z);
  const la = (await post(A.token, 'list')).challenges.find((c) => c.id === lid);
  say(la && la.cards[H.id] === true && la.holes[H.id] === 9, `A's list: H's card shows only as in (${JSON.stringify(la && la.cards)}), holes ${JSON.stringify(la && la.holes)}`);
  // ---- 6. the head-to-head records (user request, 2026-11-20): each settled invitational's history line has a result
  // against every other player in it (vs), the two sides agree, and the money against each adds up to the line's net
  const hist = async (p) => (((await post(p.token, 'load', {}, '/api/profile')).career || {}).history || []).filter((h) => h.inv);
  const HL = { H: await hist(H), A: await hist(A), B: await hist(B) }, ids = { H: H.id, A: A.id, B: B.id };
  const vsOf = (k, cid, o) => ((HL[k].find((h) => h.ch === cid) || {}).vs || []).find((v) => v.id === ids[o]);
  const flip = { won: 'lost', lost: 'won', halved: 'halved' };
  for (const [cid, what] of [[id, 'stroke play'], [sid, 'skins'], [fid, 'the forfeit']]) {
    const pairs = [['H', 'A'], ['H', 'B'], ['A', 'B']].map(([a, b2]) => [a, b2, vsOf(a, cid, b2), vsOf(b2, cid, a)]);
    const agree = pairs.every(([, , x, y]) => x && y && flip[x.r] === y.r && x.net === -y.net);
    const sums = ['H', 'A', 'B'].every((k) => { const l = HL[k].find((h) => h.ch === cid); return l && Math.abs(l.vs.reduce((s, v) => s + v.net, 0) - l.net) <= 1; });
    say(agree && sums, `${what}: ${pairs.map(([a, b2, x]) => `${a} ${x ? x.r : '?'} vs ${b2} (${x ? x.net : '?'})`).join(' · ')} · both sides agree ${agree}, money adds up ${sums}`);
  }
  say(vsOf('B', sid, 'H').r === 'won' && vsOf('H', sid, 'A').r === 'won' && vsOf('H', fid, 'B').r === 'won' && vsOf('A', fid, 'B').r === 'won',
    'skins: B (+$90) beat both, H (−$30) beat A (−$60) · the forfeit: B lost to both who finished');
  // a visitor to B's trophy room gets the same records, rebuilt from the challenge records (not B's own history)
  const room = await post(H.token, 'showcase', { name: B.id }, '/api/profile');
  const rl = ((room.player || {}).history || []).filter((h) => h.inv);
  const rv = (cid, o) => ((rl.find((h) => h.ch === cid) || {}).vs || []).find((v) => v.id === ids[o]);
  say(rl.length === 3 && rv(sid, 'H').r === 'won' && rv(fid, 'A').r === 'lost' && rv(id, 'H').r === vsOf('B', id, 'H').r,
    `B's trophy room for a visitor: ${rl.length} invitational lines with records (skins vs H ${rv(sid, 'H') && rv(sid, 'H').r}, the forfeit vs A ${rv(fid, 'A') && rv(fid, 'A').r})`);
  // ---- 7. the Tour's course (COURSE4_PLAN.md, 2026-11-27): open to friends without the circuit (user request
  // 2026-12-06: friends play any course); two on the Tour play a stroke-play invitational on Blackwater's pars, and a
  // career saved on tier 4 stays on tier 4
  r = await post(H.token, 'invite', { to: [A.id], format: 'stroke', stake: 10, tier: 4, hcp: 'off' });
  say(r.status === 200 && r.challenge && r.challenge.tier === 4, `tier 4 with nobody on the Tour: friends can still play it (${r.status} ${r.error || ''})`);
  if (r.challenge) await post(H.token, 'cancel', { id: r.challenge.id });
  const T1 = await mk('Tp' + tag, 2, 4), T2 = await mk('Tq' + tag, 6, 4);
  if (!T1.token || !T2.token) return out.concat('sign-ups for the Tour refused (rate limit?)').join('\n');
  const t4 = ((await post(T1.token, 'load', {}, '/api/profile')).career || {});
  say(t4.tier === 4 && t4.tierMax === 4, `a career saved on the Tour stays there: tier ${t4.tier}, open to ${t4.tierMax}`);
  r = await post(T1.token, 'invite', { to: [T2.id], format: 'stroke', stake: 20, tier: 4, hcp: 'off' });
  const tid = r.challenge && r.challenge.id;
  say(r.status === 200, `a tier 4 invitational between two Tour players: ${r.status} ${r.error || ''}`);
  await post(T2.token, 'accept', { id: tid }); await post(T1.token, 'start', { id: tid });
  const P4 = [4, 4, 4, 3, 5, 4, 3, 5, 4];
  const play4 = async (p, over) => { for (let i = 0; i < 9; i++) await post(p.token, 'hole', { id: tid, i, strokes: P4[i] + over, putts: 2, pen: 0 }); return post(p.token, 'submit', { id: tid, card: P4.map((x) => ({ strokes: x + over, putts: 2, pen: 0 })) }); };
  r = await post(T1.token, 'hole', { id: tid, i: 4, strokes: 1, putts: 0, pen: 0 });
  say(r.status === 400, `a 1 on the 5th (a par 5 on Blackwater, a par 3 at the muni) is refused: "${r.error}"`);
  await play4(T1, 0); r = await play4(T2, 1);
  say(r.challenge && r.challenge.status === 'done' && /Tp/.test(r.challenge.result.line || ''), `settled on Blackwater's pars: "${r.challenge && r.challenge.result.line}"`);
  return out.join('\n');
})()
