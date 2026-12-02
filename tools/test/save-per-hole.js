// UPSTASH USE (user request, 2026-12-02): during a signed-in career match, each shot's hole progress is written on this
// PC but goes to the server only when the hole is finished (it went after every shot: ~8 Upstash commands each). Checks:
// shots mid-hole send no save; finishing the hole sends one; a hidden tab still sends what's waiting at once; and the
// progress written on this PC mid-hole is there to resume from.
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/save-per-hole.js 0 saveperhole
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true; const g = window.__golf, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  // count the career saves sent to the server
  const saves = []; const of = window.fetch;
  window.fetch = (url, o) => { try { if (/api\/profile/.test(url) && o && JSON.parse(o.body).action === 'save') saves.push(Date.now()); } catch { /* not JSON */ } return of(url, o); };
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = 'S' + (Date.now() % 1e9); $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return 'sign-up failed: ' + $('chErr').textContent;
  g.career.cash = 1000; g.careerSave(); await sleep(2500);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); await sleep(100);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', key: 'KeyJ', bubbles: true })); await sleep(300);
  document.querySelector('[data-go=match]').click(); await sleep(300);
  document.querySelector('.cm-npc[data-i="0"]').click(); await sleep(200);
  $('cmGo').click(); await sleep(600); $('riStart').click(); await sleep(800);
  const m = g.career.match; m.toss = 'me'; if (g.tossOpen) g.closeToss();
  await sleep(6000);                                         // (the match's start and the tee toss are saved: let those go)
  const n0 = saves.length;
  // five shots on hole 1, each ending as a real stroke does (setupNextShot)
  const pin = g.hole.pin;
  for (let k = 1; k <= 5; k++) { g.hp.strokes = k; g.hp.onTee = false; g.hp.ball = { x: pin.x * (0.15 * k), z: pin.z * (0.15 * k) }; g.setupNextShot(); await sleep(1600); }
  const mid = saves.length - n0;
  const kept = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('golfCareer_p_')) || '{}') || '{}');
  const cur = ((kept.c || kept).match || {}).cur;
  say(mid === 0, `five shots mid-hole: ${mid} saves sent to the server`);
  say(!!cur && cur.strokes === 5, `...but kept on this PC to resume from: hole ${cur ? cur.i + 1 : '?'}, ${cur ? cur.strokes : '?'} strokes`);
  g.npc.done = true; g.hp.strokes = 6; g.hp.putts = 2; g.finishHole(); await sleep(2500);
  const after = saves.length - n0;
  say(after === 1, `the hole finished: ${after} save sent`);
  // a shot on hole 2, then the tab is hidden: what's waiting goes at once
  g.scorecardNext(); await sleep(800);
  g.hp.strokes = 1; g.hp.onTee = false; g.hp.ball = { x: g.hole.pin.x * 0.4, z: g.hole.pin.z * 0.4 }; g.setupNextShot(); await sleep(1600);
  const b4 = saves.length;
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  document.dispatchEvent(new Event('visibilitychange')); await sleep(800);
  say(saves.length - b4 === 1, `a shot on hole 2, then the tab hidden: ${saves.length - b4} save sent at once`);
  return out.join('\n');
})()
