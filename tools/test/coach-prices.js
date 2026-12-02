// COACH SHOT PRICES (user request, 2026-12-01): each shot learned makes every shot still to learn COACH.shotStep (50%)
// of its own price dearer, so the order is a choice. A local career with plenty of cash learns the shots in two
// different orders and prints what each cost; the coach screen's prices and its heading are checked against shotPrice.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" coach @tools/test/coach-prices.js 0 coach<random>
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, $ = (id) => document.getElementById(id), out = [];
  g.openClubhouse(); await sleep(400);
  if (!g.career) { $('chName').value = 'TESTER'; g.createCareer(); await sleep(500); }
  const run = async (order) => {
    const c = g.career;
    if (!c) return 'no career';
    for (const k of Object.keys(c.unlocks)) c.unlocks[k] = false;
    c.cash = 100000;
    g.openClubhouse(); await sleep(300); document.querySelector('#clubhouse [data-go="coach"]').click(); await sleep(300);
    const paid = [];
    for (const k of order) {
      const b = $('coList').querySelector(`[data-learn="${k}"]`), shown = b.textContent;
      const before = c.cash; b.click(); await sleep(150);
      paid.push(`${k} ${shown.replace('Learn · ', '')} (paid $${before - c.cash})`);
    }
    return paid.join(' → ');
  };
  out.push('cheap first:  ' + await run(['draw', 'fade', 'stinger', 'high', 'spin', 'flop']));
  out.push('dear first:   ' + await run(['flop', 'spin', 'high', 'stinger', 'fade', 'draw']));
  out.push('heading after 2: ' + await (async () => { await run(['draw', 'fade']); return [...$('coList').querySelectorAll('.sh-cat')].map((e) => e.textContent).join(' | '); })());
  out.push('message: ' + $('coMsg').textContent);
  return out.join('\n');
})()
