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
  // STAT LESSONS (user request, 2026-12-03: the 8th, 9th and 10th points are the endgame's money sink): the coach's
  // price at every level; one point short of the money the button is off; with it, exactly that much is paid
  const c = g.career, open = async () => { g.openClubhouse(); await sleep(200); document.querySelector('#clubhouse [data-go="coach"]').click(); await sleep(200); };
  const btn = () => $('coList').querySelector('[data-lesson="power"]'), ladder = [];
  let sum = 0, ok = true;
  for (let lv = 2; lv <= 9; lv++) {
    c.stats.power = lv; c.cash = 0; await open();
    const price = Number(btn().textContent.replace(/.*\$/, '').replace(/,/g, '')), off0 = btn().disabled;
    c.cash = price - 1; await open(); const off1 = btn().disabled;
    c.cash = price + 7; await open(); btn().click(); await sleep(120);
    const paid = price + 7 - c.cash;
    ladder.push(`${lv}→${lv + 1} $${price.toLocaleString('en-US')}`); sum += price;
    if (!(off0 && off1 && paid === price && c.stats.power === lv + 1)) { ok = false; ladder.push(`(FAIL at ${lv}: off with $0 ${off0}, off $1 short ${off1}, paid ${paid}, now ${c.stats.power})`); }
  }
  await open();
  out.push(`${ok && btn().disabled && /Maxed/.test(btn().textContent) ? 'ok  ' : 'FAIL'}  lessons: ${ladder.join(' · ')} · 2 to 10 costs $${sum.toLocaleString('en-US')} a stat, $${(sum * 4).toLocaleString('en-US')} for all four · at 10: "${btn().textContent}"`);
  out.push('heading: ' + $('coList').querySelector('.sh-cat').textContent);
  return out.join('\n');
})()
