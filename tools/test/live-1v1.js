// LIVE 1v1 (user request, 2026-12-02): two players at once, strict turns. Run as two probes side by side, one per player
// (each its own Chrome, PROBE_PORT, and profile), the same TAG for both:
//   $env:PROBE_PORT=9361; node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/live-1v1.js "window.__ROLE='A'; window.__TAG='123'" liveA
//   $env:PROBE_PORT=9362; node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/live-1v1.js "window.__ROLE='B'; window.__TAG='123'" liveB
// A signs up, waits for B, sends B a live challenge from the Friends screen (⚡ Live on B's row: B is online) and waits in
// the box; B gets the invitation box and accepts; both go to the 1st tee. Then each plays nine holes, a simulated stroke
// whenever it's its turn (the ball moved on, as a real stroke ends), and checks it never plays out of turn: farther from
// the hole, after the honour on the tee. At the end both cards settle the match on the server.
// window.__LEAVE = 1: A leaves on the 2nd hole (H, confirmed): a forfeit, and B is taken back to Friends with the win.
// window.__DROP = ms: the dropout instead. B leaves after its first hole (the probe ends); A, once B has been gone that
// long, claims the match and wins it. Start the dev server with GOLF_LIVE_DROP_MS set to the same for this.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, ROLE = window.__ROLE, TAG = window.__TAG, DROP = window.__DROP || 0, out = [];
  const me = (ROLE === 'A' ? 'La' : 'Lb') + TAG, them = (ROLE === 'A' ? 'Lb' : 'La') + TAG;
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${ROLE}: ${t}`);
  g.LIVE.fast = 700; g.LIVE.slow = 4000; if (DROP) g.LIVE.dropMs = DROP;
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = me; $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return `${ROLE}: sign-up failed: ${$('chErr').textContent}`;
  g.career.cash = 1000; g.careerSave(); await sleep(2000);
  document.querySelector('#clubhouse .ch-menu [data-go=friends]').click(); await sleep(800);
  say($('frModes').children.length === 3, `the Friends screen's three ways to play: ${[...$('frModes').children].map((b) => b.querySelector('b').textContent).join(' | ')}`);
  if (ROLE === 'A') {
    for (let i = 0; i < 90 && !g.fr.players.some((p) => p.name === them); i++) { await sleep(1000); await g.loadFriends(true); }
    $('frModes').querySelector('[data-mode=live]').click(); await sleep(300);
    say(!!$('frList').querySelector('.fr-pickhint'), `pick a live friend: "${($('frList').querySelector('.fr-pickhint') || {}).textContent}"`);
    const btn = $('frList').querySelector(`button[data-act="live"][data-to="${them.toLowerCase()}"]`);
    say(btn && !btn.disabled, `${them} is online: ⚡ Live ${btn && !btn.disabled ? 'can be pressed' : 'is OFF'}`);
    btn.click(); await sleep(400);
    say($('chChal').classList.contains('live'), `the form: "${$('ccTitle').textContent}" · "${$('ccGo').textContent}"`);
    $('ccGo').click(); await sleep(2500);
    say($('liveBox').classList.contains('on'), `waiting: "${$('lbxTitle').textContent}" · "${$('lbxBody').textContent.slice(0, 70)}…"`);
  } else {
    let c = null;
    for (let i = 0; i < 120 && !c; i++) { await sleep(1000); await g.loadFriends(true); c = g.fr.list.find((x) => x.live && x.status === 'pending' && x.to === g.session.id); }
    if (!c) return out.concat(`FAIL  B: no live challenge came`).join('\n');
    g.liveInvited(c.id); await sleep(1500);
    say($('liveBox').classList.contains('on'), `the invitation: "${$('lbxTitle').textContent}" · "${$('lbxBody').textContent.slice(0, 80)}…"`);
    $('lbxBtns').querySelector('[data-lb=accept]').click();
  }
  for (let i = 0; i < 120 && !$('roundIntro').classList.contains('on'); i++) await sleep(500);
  say($('roundIntro').classList.contains('on'), `the preview: "${document.querySelector('#roundIntro .card-h span').textContent}" · button "${$('riStart').textContent}"`);
  $('riStart').click(); await sleep(1200);
  say(g.liveOn(), `on the 1st tee, live (the honour: ${g.round.pvp && g.round.pvp.toss === g.session.id ? 'mine' : 'theirs'})`);
  const id = g.round.pvp && g.round.pvp.id;
  // play: a stroke whenever it's my turn
  let bad = 0, strokes = 0, seq = [], gone = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 900000) {
    await sleep(200);
    if (!g.round.on || !g.round.pvp) break;
    if (g.round.over) break;
    if (DROP && ROLE === 'B' && g.hp.holeIdx >= 1) { gone = true; break; }      // B leaves (the probe ends: no forfeit sent)
    if (DROP && ROLE === 'A' && $('lvClaim').style.display !== 'none') { $('lvClaim').click(); await sleep(2500); break; }
    if (window.__LEAVE && ROLE === 'A' && g.hp.holeIdx >= 1 && !g.hp.done) { g.leaveHole(); await sleep(2500); break; }   // A leaves: a forfeit
    // (a screenshot: A waiting on the 2nd, once both have teed off there; B stops once it has seen A's tee shot, and
    // stays a few seconds so A, whoever had the honour, sees B's)
    if (window.__SHOT && g.hp.holeIdx >= 1 && g.npc.plan.length && g.hp.strokes && (ROLE === 'B' || g.lv.wait === 'shot')) { await sleep(ROLE === 'A' ? 1500 : 8000); return out.join('\n'); }
    if (window.__LEAVE && ROLE === 'B' && !g.liveOn()) break;                                                           // B: back to Friends
    if (g.npcTurn) { g.npcHurry(); continue; }
    if (g.hp.done) { if ($('scorecard').classList.contains('on')) { g.scorecardNext(); await sleep(800); } continue; }
    if (g.npc.starting || g.lv.wait || g.swing.active) continue;
    const pin = g.hole.pin, dMe = Math.hypot(pin.x - g.hp.ball.x, pin.z - g.hp.ball.z);
    const dThem = g.npc.holed ? -1 : Math.hypot(pin.x - g.npc.pos.x, pin.z - g.npc.pos.z);
    const myTee = !g.hp.strokes, theirTee = !g.npc.plan.length;
    if (!myTee && !theirTee && dThem > dMe + 0.05) { bad++; out.push(`      out of turn on hole ${g.hp.holeIdx + 1}: me ${dMe.toFixed(1)} m, them ${dThem.toFixed(1)} m`); }
    seq.push(`${g.hp.holeIdx + 1}:${Math.round(dMe)}`);
    g.hp.strokes++; strokes++;
    // (a poll while the ball is still out there, before R walks to it: it stays my stroke. 2026-12-08: it handed the turn
    // over and swallowed R, so the stroke never went and both players waited for ever)
    g.liveTakeTurns();
    if (g.npc.starting || g.lv.wait) { bad++; out.push(`      the turn went over mid-stroke on hole ${g.hp.holeIdx + 1} (wait=${g.lv.wait})`); g.npc.starting = false; g.lv.wait = null; }
    if (dMe < 20) { g.finishHole(); await sleep(400); continue; }
    // the two players get there differently (their scores differ on some holes)
    const k = ROLE === 'A' ? (dMe > 100 ? 0.3 : 0.1) : (dMe > 100 ? 0.25 + (g.hp.holeIdx % 3) * 0.1 : 0.05);
    const nb = { x: pin.x + (g.hp.ball.x - pin.x) * k + (ROLE === 'A' ? 1 : -1), z: pin.z + (g.hp.ball.z - pin.z) * k };
    g.hp.history.push({ a: g.hp.ball, b: nb }); g.hp.ball = nb; g.hp.onTee = false;
    g.setupNextShot(); await sleep(300);
  }
  if (gone) return out.concat(`ok    B: left after hole ${g.hp.holeIdx} (the probe ends here: no forfeit sent)`).join('\n');
  say(!bad, `${strokes} strokes, ${bad} out of turn · ${seq.length} of mine`);
  // the result: settled on the server, the same for both
  let ch = null;
  for (let i = 0; i < 60; i++) { await g.loadFriends(true); ch = g.fr.list.find((x) => x.id === id); if (ch && (ch.status === 'done' || ch.status === 'closed')) break; await sleep(1500); }
  const myCard = ch && ch.cards && ch.cards[g.session.id];
  const theirSeen = Array.from({ length: 9 }, (_, i) => { const s = g.lv.theirs.find((x) => x.i === i && x.h); return s ? s.n : '-'; });
  out.push(`      ${ROLE} card: ${Array.isArray(myCard) ? myCard.map((h) => h.strokes).join(',') : JSON.stringify(myCard)} · ${them}'s as I watched it: ${theirSeen.join(',')}`);
  say(ch && ch.status === 'done', `settled: ${ch ? ch.status : '?'} · "${ch && ch.result && ch.result.line}" · my net ${ch && ch.result && ch.result.net ? ch.result.net[g.session.id] : '?'}`);
  for (let i = 0; i < 30 && g.lv.polling; i++) await sleep(300);      // (its next poll sees it settled)
  say(!g.lv.polling && !$('liveBar').classList.contains('on'), `after: the polling ${g.lv.polling ? 'STILL ON' : 'stopped'}, the bar ${$('liveBar').classList.contains('on') ? 'STILL SHOWN' : 'hidden'}, the shared card ${$('scorecard').classList.contains('on') ? 'shown' : 'not shown'}`);
  return out.join('\n');
})()
