// THE TEE TOSS, ONE KEY (user request 2026-12-03: "it takes like 3 button strokes to clear that message. I want to
// clear it with space or with R, in 1 stroke"). A career match's first tee: one Space while the tee is still spinning
// closes it, the toss decided and said; then again with R once it has landed; and a held key (repeat) does nothing.
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/toss-key.js 0 tosskey
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true; const g = window.__golf, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const key = (code, repeat = false) => document.dispatchEvent(new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, repeat, bubbles: true, cancelable: true }));
  g.openHome && g.openHome(); await sleep(200);
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=local]').click(); await sleep(100);
  $('chName').value = 'TOSS'; $('chCreate').click(); await sleep(500);
  const start = async () => {
    g.career.cash = 1000; g.career.match = null; g.openMatchPicker(); await sleep(400); g.teeOffMatch(); await sleep(800); $('riStart').click();
    for (let i = 0; i < 40 && !g.tossOpen; i++) await sleep(50);
  };
  // 1. Space during the spin
  await start();
  say(g.tossOpen && !g.round.match.toss, `the toss is up and spinning (open ${g.tossOpen}, decided ${!!g.round.match.toss})`);
  await sleep(500);
  key('Space', true);
  say(g.tossOpen, 'a held key (repeat) leaves it');
  key('Space');
  await sleep(100);
  const t1 = $('toast').textContent;
  say(!g.tossOpen && !!g.round.match.toss && !$('teeToss').classList.contains('on'), `one Space mid-spin closes it, decided: ${g.round.match.toss}`);
  say(/honour|tees off first/.test(t1), `and says who has the honour: "${t1}"`);
  await sleep(2500);
  say(!g.tossOpen && !$('teeToss').classList.contains('on'), "the spin's own timer doesn't bring it back");
  // 2. R once it has landed
  g.quitRound && g.quitRound(); await sleep(300);
  await start();
  await sleep(2500);
  say(g.tossOpen && !!g.round.match.toss, `landed and waiting: ${g.round.match.toss}`);
  key('KeyR');
  await sleep(100);
  say(!g.tossOpen && !$('teeToss').classList.contains('on'), 'one R closes it');
  return out.join('\n');
})()
