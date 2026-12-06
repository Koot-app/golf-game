// FAIRWAY WOOD LOFTS (user request 2026-12-06): every wood the pro shop sells is adjustable in each club it goes in,
// around that club's loft (the 3 wood ±1.5°, the hybrids ±1°), kept by model and slot (career.lofts['f-…#2']). A local
// career: the card's rows, picking a loft before buying, buying at it, changing yours free, the chart's picks by club and
// loft, a used wood with no choice, and a driver's loft untouched.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" wood-lofts @tools/test/wood-lofts.js 1 wood-lofts
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear();
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  $('chName').value = 'WLOFT' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  const C = () => g.career;
  C().cash = 50000;
  g.openClubhouse(); await sleep(400); g.openShop(); await sleep(200);
  const tab = async (k) => { $('shTabs').querySelector(`[data-tab="${k}"]`).click(); await sleep(150); };
  const btn = (sel) => $('shList').querySelector(sel);
  const click = async (sel) => { const b = btn(sel); if (!b) { out.push(`(no ${sel})`); return false; } b.click(); await sleep(150); return true; };
  await tab('wood');
  const W = 'f-qi4d', lofts = (i) => [...$('shList').querySelectorAll(`[data-loft="${W}"][data-slot="${i}"]`)].map((b) => +b.dataset.l);
  ok(lofts(1).join() === '13.5,15,16.5' && lofts(2).join() === '16,17,18' && lofts(3).join() === '18.5,19.5,20.5', `lofts by club: ${lofts(1)} | ${lofts(2)} | ${lofts(3)}`);
  ok(!$('shList').querySelector('[data-loft="h-xr"]'), 'a used hybrid has no loft choice');
  // pick 18° for the 2 hybrid: the buy button says it, and the compare chip carries it
  await click(`[data-loft="${W}"][data-slot="2"][data-l="18"]`);
  ok(btn(`[data-buy="${W}"][data-slots="2"]`).textContent.includes('2 Hybrid 18°'), `the buy button: "${btn(`[data-buy="${W}"][data-slots="2"]`).textContent}"`);
  ok(btn(`[data-cmp="${W}@18#2"]`) && btn(`[data-cmp="${W}@15#1"]`), 'each club\'s Compare carries its loft');
  // compare the 2 hybrid at 16 and at 18
  await click(`[data-cmp="${W}@18#2"]`);
  await click(`[data-loft="${W}"][data-slot="2"][data-l="16"]`);
  await click(`[data-cmp="${W}@16#2"]`);
  const rows = () => [...$('shList').querySelectorAll('.cmp-tbl tr')].slice(1);
  out.push(...rows().map((tr) => '  ' + [...tr.children].slice(1, 8).map((td) => td.textContent).join(' | ')));
  const r = (L) => rows().find((tr) => tr.textContent.includes(`${L}°`) && tr.textContent.includes('2 Hybrid'));
  const num = (tr, c) => +tr.children[c].textContent.match(/^\d+/)[0];
  ok(r(16) && r(18) && num(r(18), 4) > num(r(16), 4), `18° flies higher than 16° (apex ${r(18) && num(r(18), 4)} vs ${r(16) && num(r(16), 4)})`);
  // buy it for the 2 hybrid at 16°
  await click(`[data-buy="${W}"][data-slots="2"]`);
  out.push('msg: ' + $('shMsg').textContent);
  ok(C().bag[2] === W && C().lofts[`${W}#2`] === 16 && Math.abs(g.CLUBS[2].loft - 16) < 0.01, `bought, 2 hybrid at 16° (club loft ${g.CLUBS[2].loft})`);
  // yours: change it free; the 3 wood slot still picks its own
  const cash = C().cash, spin0 = g.CLUBS[2].spin;
  await click(`[data-loft="${W}"][data-slot="2"][data-l="18"]`);
  out.push('msg: ' + $('shMsg').textContent);
  ok(C().lofts[`${W}#2`] === 18 && C().cash === cash && Math.abs(g.CLUBS[2].loft - 18) < 0.01 && g.CLUBS[2].spin > spin0, `changed to 18° free (spin ${Math.round(spin0)} → ${Math.round(g.CLUBS[2].spin)})`);
  ok(btn(`[data-loft="${W}"][data-slot="1"][data-l="15"]`).classList.contains('on') && !C().lofts[`${W}#1`], 'the 3 wood slot keeps its own loft');
  ok(btn(`[data-cmp="${W}@18#2"]`) === null && [...$('shList').querySelectorAll('.sh-loft button.cmp')].some((b) => b.disabled && b.textContent.includes('yours')), 'your own club: "yours on the chart"');
  await tab('bag');
  ok($('shList').textContent.includes('fairway / hybrid · 18°'), 'the bag tab shows 18°');
  // drivers untouched
  await tab('driver');
  ok([...$('shList').querySelectorAll('[data-loft="d-qi4d"]')].map((b) => b.dataset.l).join() === '9,10.5,12', 'drivers keep their three lofts');
  await tab('wood');
  btn(`[data-loft="${W}"]`).scrollIntoView({ block: 'center' }); await sleep(200);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
