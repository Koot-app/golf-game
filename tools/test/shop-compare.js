// THE PRO SHOP'S COMPARISON CHARTS, beyond the drivers (user requests 2026-12-06): the putters tab (where the misses
// finish, holed from 6, 12 and 25 ft, with your own stroke once you've putted PUTT_HIST.own times), and the woods and
// wedges picked for a slot ("Compare as": a hybrid as a 2 or a 3 hybrid, not only as a 3 wood), each against your club
// in the same slot. A local career (no server).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" shop-compare @tools/test/shop-compare.js 1 shop-compare
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear();
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  $('chName').value = 'CMP' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  g.openClubhouse(); await sleep(400); g.openShop(); await sleep(200);
  const tab = async (k) => { $('shTabs').querySelector(`[data-tab="${k}"]`).click(); await sleep(150); };
  const btn = (sel) => $('shList').querySelector(sel);
  const click = async (sel) => { const b = btn(sel); if (!b) { out.push(`(no ${sel})`); return false; } b.click(); await sleep(150); return true; };
  const rows = () => [...$('shList').querySelectorAll('.cmp-tbl tr')].slice(1);
  const table = () => rows().map((tr) => '  ' + [...tr.children].slice(1, 8).map((td) => td.textContent).join(' | '));

  // ---- the woods: a pick per slot
  await tab('wood');
  const C = g.career, woods = Object.entries(g.CLUB_MODELS).filter(([, m]) => m.kind === 'wood'), slots = g.SHOP.slots.wood;
  out.push('your woods: ' + slots.map((i) => `${g.CLUBS[i].name}=${C.bag[i] || '-'}`).join(', '));
  const [pick] = woods.find(([id, m]) => m.price > 0 && !m.lux && !slots.some((i) => C.bag[i] === id));
  // (a wood's chips carry its loft as well since the wood lofts: 'f-…@17#2')
  const chips = [...$('shList').querySelectorAll(`[data-cmp^="${pick}"]`)].map((b) => b.dataset.cmp).filter((k) => /#\d+$/.test(k));
  ok(chips.length === 3 && !btn(`.sh-btns [data-cmp^="${pick}"]`), `a Compare for each club, no single button (${chips.join(', ')})`);
  for (const k of chips.slice(1)) await click(`[data-cmp="${k}"]`);          // as the 2 hybrid and the 3 hybrid
  const t = table(); out.push(...t);
  const mine = slots.filter((i) => C.bag[i] && chips.slice(1).some((k) => k.endsWith(`#${i}`)));
  ok(rows().length === 2 + mine.length, `2 picks + yours in each of their slots you carry (${mine.length})`);
  ok(t.some((l) => l.includes('2 Hybrid')) && t.some((l) => l.includes('3 Hybrid')), 'the rows name the club each is flown as');
  const carry = (s) => +rows().find((tr) => tr.textContent.includes(g.CLUB_MODELS[pick].name) && tr.textContent.includes(s)).children[2].textContent.match(/^\d+/)[0];
  ok(carry('2 Hybrid') > carry('3 Hybrid'), `the 2 hybrid carries further than the 3 (${carry('2 Hybrid')} vs ${carry('3 Hybrid')})`);
  if (mine.length) ok(/[+−]\d/.test(rows().find((tr) => !tr.classList.contains('yours') && tr.textContent.includes(g.CLUBS[mine[0]].name)).textContent), 'a pick in a slot you carry has ± against yours');
  await click(`.cmp-tbl [data-cmpx="${chips[1]}"]`);
  ok(!btn(`[data-cmp="${chips[1]}"]`).classList.contains('on'), '✕ takes a slot pick off');

  // ---- the wedges: the same
  await tab('wedge');
  const wpick = Object.entries(g.CLUB_MODELS).find(([id, m]) => m.kind === 'wedge' && m.price > 0 && !m.lux && !g.SHOP.slots.wedge.some((i) => C.bag[i] === id))[0];
  await click(`[data-cmp="${wpick}#13"]`);
  ok(table().some((l) => l.includes('Lob Wedge')), 'a wedge picked as the lob wedge');
  out.push(...table());

  // ---- the putters
  await tab('putter');
  ok(btn('.sh-cmp .cmp-empty'), 'putters: empty until a pick');
  for (const id of ['p-spider', 'p-oz1', 'p-newport']) await click(`[data-cmp="${id}"]`);
  ok(rows().length === 4 && $('shList').querySelector('.cmp-svg circle.cup'), 'putters: yours + 3, the hole drawn');
  ok(rows()[0].querySelector('i').style.background && $('shList').querySelectorAll('.cmp-svg circle[fill="none"]').length > 0, 'putters: your colour, and your misses drawn (rings)');
  ok(btn('.cmp-h span').textContent.includes('an ordinary stroke'), 'an ordinary stroke before you have putted');
  out.push(...table());
  const holed12 = () => rows().map((tr) => +tr.children[3].textContent.match(/^\d+/)[0]);
  // a steady rhythm with a wandering line: the mallets (Spider, OZ.1) should hole more than the blade (Newport)
  for (let k = 0; k < 12; k++) g.recordPutt({ thetaMouse: (k % 2 ? 1 : -1) * 2.5, excursion: 0.06, tempo: 1, sigma: 1.5, miss: 0 });
  await tab('iron'); await tab('putter');
  ok(/with your stroke \(your last \d+ putts\)/.test(btn('.cmp-h span').textContent), 'your own stroke after enough putts');
  let h = holed12(); out.push('  wandering line, holed from 12 ft (yours, Spider, OZ.1, Newport): ' + h.join(' / '));
  ok(h[1] > h[3] && h[2] >= h[3], 'a wandering line: the mallets hole more');
  // a straight line with a shaky rhythm: the blade should
  for (let k = 0; k < 40; k++) g.recordPutt({ thetaMouse: 0.2 * (k % 3 - 1), excursion: 0.01, tempo: 1 + (k % 2 ? 0.3 : -0.3), sigma: 1.5, miss: 0 });
  await tab('iron'); await tab('putter');
  h = holed12(); out.push('  shaky rhythm: ' + h.join(' / '));
  ok(h[3] > h[1] && h[3] > h[2], 'a shaky rhythm: the blade holes more');
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
