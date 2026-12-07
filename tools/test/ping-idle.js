// THE IDLE PING (user request, 2026-12-06): the once-a-minute "still here" ping stops after PING_IDLE_MS (5 minutes)
// with no mouse, key or touch, because a tab left open and showing cost about 340 Upstash commands an hour. The first
// input after that pings at once. Checks: a ping goes while active; none after 5 idle minutes; the next input sends one
// at once; more input right after sends no extra.
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/ping-idle.js ""
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true; const g = window.__golf, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const pings = []; const of = window.fetch;
  window.fetch = (url, o) => { try { if (/api\/profile/.test(url) && o && JSON.parse(o.body).action === 'ping') pings.push(Date.now()); } catch { /* not JSON */ } return of(url, o); };
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = 'P' + (Date.now() % 1e9); $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return 'sign-up failed: ' + $('chErr').textContent;
  say(g.PING_IDLE_MS === 300000, `idle after ${g.PING_IDLE_MS / 60000} minutes`);
  let n = pings.length; g.lastInput = Date.now(); await g.pingNow(); await sleep(300);
  say(pings.length - n === 1, `active: the ping goes (${pings.length - n})`);
  n = pings.length; g.lastInput = Date.now() - 6 * 60000; await g.pingNow(); await sleep(300);
  say(pings.length - n === 0, `6 minutes with no input: no ping (${pings.length - n})`);
  n = pings.length; document.body.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })); await sleep(500);
  say(pings.length - n === 1, `the first input after that pings at once (${pings.length - n})`);
  say(Date.now() - g.lastInput < 2000, 'and counts as input');
  n = pings.length; document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true })); await sleep(500);
  say(pings.length - n === 0, `more input straight after: no extra ping (${pings.length - n})`);
  return out.join('\n');
})()
