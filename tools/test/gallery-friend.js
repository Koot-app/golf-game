// THE CHAMPION'S GALLERY FOR FRIENDS (user request 2026-12-08: "the crowd ... because you've won that championship
// invitational ... your friends should be able to see it"). B holds the Blackwater Championship's title, A doesn't;
// A sends B a live 1v1 (as live-1v1.js), and on the 1st tee both have the gallery out: B for its own title, A because
// the server noted B as a champion at the accept (ch.champs), with the tee toast saying whose it is. Two probes:
//   $env:PROBE_PORT=9361; node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/gallery-friend.js "window.__ROLE='A'; window.__TAG='123'" gfA
//   $env:PROBE_PORT=9362; node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/gallery-friend.js "window.__ROLE='B'; window.__TAG='123'" gfB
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
  g.career.cash = 1000; if (ROLE === 'B') g.career.titles = [{ id: 'blackwater', date: Date.now(), score: 31 }]; g.careerSave(); await sleep(2000);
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
  await sleep(1500);
  const pc = g.round.pvp || {}, info = g.galleryInfo(), toastTxt = $('toast').textContent;
  say(info.on && info.people > 0, `the gallery is out on my screen: ${info.people} people (my own title: ${ROLE === 'B' ? 'yes' : 'no'})`);
  if (ROLE === 'A') {
    say(JSON.stringify(pc.champs) === JSON.stringify([them]), `the champions in the round, from the server: ${JSON.stringify(pc.champs)}`);
    say(/gallery's out for/.test(toastTxt) && toastTxt.includes(them), `the tee toast: "${toastTxt.replace(/\n/g, ' / ')}"`);
  } else say(!(pc.champs || []).length && !/gallery's out for/.test(toastTxt), `no one else's gallery to name: ${JSON.stringify(pc.champs)}`);
  await sleep(ROLE === 'A' ? 4000 : 6000);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH', bubbles: true })); await sleep(2500);      // (leave: a forfeit, ends the match)
  return out.join('\n');
})()