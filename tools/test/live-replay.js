// LIVE 1v1: THE OTHER PLAYER'S BODY, SWING AND BALL (user request 2026-12-08: "in the live 1v1 you saw the players'
// bodies and swing just as you see it on your own PC", each player in their own outfit). Two probes, as live-1v1.js;
// here each plays real strokes (a swing fed frame by frame: the backswing over ~0.7 s, then through the ball) whenever
// it's their turn, walks to the ball (R), and watches the other's: their figure shows in their outfit, their recorded
// swing and ball play in real time (not sped up), and their ball finishes where their stroke did.
//   $env:PROBE_PORT=9361; node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/live-replay.js "window.__ROLE='A'; window.__TAG='123'" lrA
//   $env:PROBE_PORT=9362; node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/live-replay.js "window.__ROLE='B'; window.__TAG='123'" lrB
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
  // a real stroke: the backswing over frames (so the recording sees it), then through the ball as debugSwing does
  const realSwing = async (back) => {
    g.state.view = 'address'; await sleep(800);
    g.beginSwing(true);
    const cal = g.state.cal, top = -back * cal.swingPx; let x = 0;
    for (let i = 1; i <= 24; i++) { const u = 0.5 - 0.5 * Math.cos(Math.PI * i / 24), nx = top * u; g.swingSample(nx - x, 0, performance.now()); x = nx; await sleep(30); }
    await sleep(150);
    const vT = g.tempoTarget(back, cal), L = Math.abs(top), W = g.TUNE.speedWindowMs, disc = L * L - vT * L * W;
    const T = disc > 0 ? (L + Math.sqrt(disc)) / vT : L / vT, n = Math.max(32, Math.round(T / 2));
    let t = performance.now();
    for (let i = 1; i <= n + 6 && g.swing.phase !== 'through'; i++) { const nx = top + L * (i / n) ** 2; g.swingSample(nx - x, 0, t += T / n); x = nx; }
    g.endSwing('silent');
  };
  const hex = (c) => '#' + c.toString(16).padStart(6, '0');
  const t0 = Date.now(), seen = [];
  let mine = 0, cur = null;
  while (Date.now() - t0 < 300000 && (mine < 2 || seen.filter((s) => s.done).length < 2)) {
    await sleep(100);
    if (!g.liveOn()) { out.push(`      ${ROLE}: the match ended`); break; }
    const a = g.npc.anim;
    if (cur && cur.a !== a) { cur.done = true; cur.secs = (performance.now() - cur.at) / 1000; const p = g.npc.pos, to = cur.a.st.to; cur.end = Math.hypot(p.x - to.x, p.z - to.z); cur = null; }
    if (a && a.tr && !cur) { cur = { a, at: performance.now(), shown: 0, shirt: null, done: false }; seen.push(cur); }
    if (cur && g.oppShown) { cur.shown++; cur.shirt = hex(g.oppFigure().g.parts.chest.material.color.getHex()); }
    // (window.__SNAP = s: stop s seconds into watching their first stroke, for the probe's screenshot of it)
    if (window.__SNAP && cur && (performance.now() - cur.at) / 1000 >= window.__SNAP) return out.concat(`      ${ROLE}: stopped ${window.__SNAP} s into their stroke for a picture`).join('\n');
    if (g.npcTurn || g.npc.starting || g.lv.wait || g.swing.active || g.hp.done || mine >= 4) continue;
    // my turn: a real stroke
    await realSwing(0.85); mine++;
    for (let i = 0; i < 120 && !(g.shot && g.shot.done); i++) await sleep(100);
    await sleep(900);
    const R = g.liveRecNow(), ps = R ? R.p.filter((_, j) => j % 3 === 0) : [], ys = R ? R.b.filter((_, j) => j % 3 === 2) : [];
    say(R && R.hit > 0 && Math.min(...ps) < -500 && Math.max(...ps) > 500 && R.b.length > 30,
      `my stroke ${mine} recorded: ${ps.length} poses (s ${Math.min(...ps) / 1000} … ${Math.max(...ps) / 1000}), the strike at ${R && R.hit}, ${ys.length} ball points, apex ${(Math.max(0, ...ys) / 100).toFixed(1)} m`);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', bubbles: true })); await sleep(2500);
    if (!g.liveOn()) { out.push(`      ${ROLE}: the match ended`); break; }      // (the other has left: their part is done)
    say(!Object.keys(g.lv.trOut).length && g.liveRecNow() && g.liveRecNow().sent, `my stroke ${mine} sent with its recording (${g.round.pvp.shots.length} shots in)`);
  }
  const theirs = g.oppLook();
  for (const [k, s] of seen.entries()) {
    const T = s.a.tr, ys = T.b.filter((_, j) => j % 3 === 2), real = (Math.max(T.p.length / 3, T.hit + T.b.length / 3)) / T.hz;
    say(s.done && s.shown > 5 && s.shirt === theirs.shirt && s.secs > real * 0.85 && s.end < 0.05 && (T.putt || Math.max(...ys) > 300),
      `their stroke ${k + 1} as they played it: their figure shown (${s.shown} looks, shirt ${s.shirt}, their outfit's ${theirs.shirt}), ${s.secs ? s.secs.toFixed(1) : '?'} s for ${real.toFixed(1)} s recorded, apex ${(Math.max(0, ...ys) / 100).toFixed(1)} m, finished ${s.end !== undefined ? s.end.toFixed(2) : '?'} m from their ball`);
  }
  say(seen.length >= 2 && mine >= 2, `${mine} strokes of mine, ${seen.length} of theirs watched`);
  const myLook = g.outfitOf(g.career.seed);
  say(hex(g.golfer.parts.chest.material.color.getHex()) === myLook.shirt && theirs.shirt !== myLook.shirt, `my figure in my outfit (${myLook.shirt}, ${myLook.pants}, cap ${myLook.cap}); theirs in another shirt (${theirs.shirt})`);
  // (B leaves, a forfeit ends it: after a wait, as A may still be watching B's last stroke)
  if (ROLE === 'B') { await sleep(16000); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH', bubbles: true })); await sleep(2000); }     // (B leaves: a forfeit ends it)
  else await sleep(8000);
  return out.join('\n');
})()