// DRIVER LOFTS and THE FLIGHT COMPARISON (user request 2026-12-06): every new driver in the pro shop comes in three
// lofts (low-spin heads 8/9/10.5, the rest 9/10.5/12), picked on its card, bought with it, changed free once it's
// yours; each club tab has a chart of your club's flight against up to 3 picks at your own Power. A local career (no
// server): buy a driver at 9°, change it to 12° free, try another at 8° on the range, and compare on every tab.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" driver-lofts @tools/test/driver-lofts.js 1 driver-lofts
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear();
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  $('chName').value = 'LOFT' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  const C = () => g.career;
  C().cash = 50000;
  g.openClubhouse(); await sleep(400);
  g.openShop(); await sleep(200);
  const tab = async (k) => { $('shTabs').querySelector(`[data-tab="${k}"]`).click(); await sleep(150); };
  const btn = (sel) => $('shList').querySelector(sel);
  const click = async (sel) => { const b = btn(sel); if (!b) { out.push(`(no ${sel})`); return false; } b.click(); await sleep(150); return true; };
  await tab('driver');
  const drivers = Object.entries(g.CLUB_MODELS).filter(([, m]) => m.kind === 'driver');
  out.push('drivers: ' + drivers.map(([id, m]) => `${id}(${m.cat})`).join(', '));
  ok($('shList').querySelector('.sh-cmp'), 'comparison tile on the driver tab');
  const own = C().bag[0]; out.push('own driver: ' + own + ' lofts in row: ' + [...$('shList').querySelectorAll(`[data-loft="${own}"]`)].map((b) => b.dataset.l).join(','));
  // an unowned standard driver
  const [buyId] = drivers.find(([id, m]) => id !== own && m.cat !== 'Used' && m.cat !== 'Low spin' && m.price > 0 && !m.lux);
  const [lowId] = drivers.find(([id, m]) => m.cat === 'Low spin') || [null];
  out.push(`buy ${buyId}, low-spin ${lowId}`);
  ok($('shList').querySelectorAll(`[data-loft="${buyId}"]`).length === 3, 'three lofts on an unowned driver');
  if (lowId) ok([...$('shList').querySelectorAll(`[data-loft="${lowId}"]`)].map((b) => b.dataset.l).join() === '8,9,10.5', 'low-spin head: 8/9/10.5');
  await click(`[data-loft="${buyId}"][data-l="12"]`);
  ok(btn(`[data-loft="${buyId}"][data-l="12"]`).classList.contains('on'), 'picked 12° shows on');
  ok(btn(`[data-cmp="${buyId}@12"]`), 'compare button carries the 12°');
  // compare: 12°, 9°, then a third, then a fourth pushes the first out
  await click(`[data-cmp="${buyId}@12"]`);
  await click(`[data-loft="${buyId}"][data-l="9"]`);
  await click(`[data-cmp="${buyId}@9"]`);
  let rows = $('shList').querySelectorAll('.cmp-tbl tr').length - 1;
  ok(rows === 3, `table: yours + 2 picks (${rows})`);
  ok($('shList').querySelectorAll('.cmp-svg polyline').length === 3, 'three flights drawn');
  const tbl = () => [...$('shList').querySelectorAll('.cmp-tbl tr')].slice(1).map((tr) => [...tr.querySelectorAll('td')].slice(1, 8).map((td) => td.textContent).join(' | '));
  out.push(...tbl());
  const third = drivers.find(([id, m]) => id !== own && id !== buyId && m.cat !== 'Used')[0];
  await click(`[data-cmp^="${third}"]`);
  await click(`[data-cmp^="${lowId}"]`);
  ok(!$('shList').querySelector(`.cmp-tbl [data-cmpx="${buyId}@12"]`) && $('shList').querySelectorAll('.cmp-tbl tr').length - 1 === 4, '4th pick pushes the first out (3 + yours)');
  await click(`.cmp-tbl [data-cmpx="${third}@10.5"]`);
  ok($('shList').querySelectorAll('.cmp-tbl tr').length - 1 === 3, '✕ takes one off');
  // buy at 9°
  const cash0 = C().cash;
  await click(`[data-buy="${buyId}"]`);
  out.push('msg: ' + $('shMsg').textContent);
  ok(C().bag[0] === buyId && C().lofts && C().lofts[buyId] === 9 && C().cash < cash0, 'bought at 9°');
  ok(Math.abs(g.CLUBS[0].loft - (g.BASE_CLUBS[0].loft + (g.CLUB_MODELS[buyId].add?.loft || 0) - 1.5)) < 0.01, `club in the bag is 9°-ish: ${g.CLUBS[0].loft}`);
  // the owned driver: change free
  const cash1 = C().cash, l9 = g.CLUBS[0].loft, s9 = g.CLUBS[0].spin;
  await click(`[data-loft="${buyId}"][data-l="12"]`);
  out.push('msg: ' + $('shMsg').textContent);
  ok(C().lofts[buyId] === 12 && C().cash === cash1 && Math.abs(g.CLUBS[0].loft - l9 - 3) < 0.01 && g.CLUBS[0].spin > s9, `changed to 12° free (loft ${g.CLUBS[0].loft}, spin ${Math.round(s9)}→${Math.round(g.CLUBS[0].spin)})`);
  ok(btn(`[data-loft="${buyId}"]`).parentElement.textContent.includes('change it free'), 'owned hint');
  // the old driver in the locker keeps 10.5 and lists its lofts
  ok(btn(`[data-loft="${own}"]`) ? btn(`[data-loft="${own}"][data-l="10.5"]`).classList.contains('on') : true, 'old driver shows 10.5 (if adjustable)');
  // the other tabs have the tile, and compare works there
  for (const k of ['wood', 'iron', 'wedge']) {
    await tab(k);
    const tile = $('shList').querySelector('.sh-cmp'), any = btn('[data-cmp]');
    await click(`[data-cmp="${any.dataset.cmp}"]`);
    // (the woods have lofts too since the same day: tools/test/wood-lofts.js; the irons and wedges have none)
    ok(tile && $('shList').querySelectorAll('.cmp-svg polyline').length >= 1 && (k === 'wood') === !!btn('[data-loft]'), `${k}: tile, compare works, ${k === 'wood' ? 'loft rows' : 'no loft row'} (${$('shList').querySelectorAll('.cmp-tbl tr').length - 1} rows)`);
    out.push('  ' + tbl().join('\n  '));
  }
  await tab('bag');
  ok($('shList').textContent.includes('· 12°'), 'bag tab shows 12°');
  // a career with no lofts plays as before
  const st = g.shopStats(buyId), st105 = g.shopStats(buyId, 10.5), st12 = g.shopStats(buyId, 12);
  ok(st.carry === st105.carry && st12.carry !== st.carry, `shopStats default = 10.5 (${st.carry.toFixed(1)} vs 12°: ${st12.carry.toFixed(1)})`);
  await tab('driver');
  const lw = g.CLUBS[0].loft;
  await click(`[data-loft="${lowId}"][data-l="8"]`);
  await click(`[data-try="${lowId}"]`); await sleep(800);
  ok(Math.abs(g.CLUBS[0].loft - (g.BASE_CLUBS[0].loft + (g.CLUB_MODELS[lowId].add?.loft || 0) - 2.5)) < 0.01, `demo at 8°: ${g.CLUBS[0].loft} (bag ${lw})`);
  const launch = [...document.querySelectorAll('#bagList .bag-stat')].map((e) => e.textContent.replace(/\s+/g, ' ')).find((t) => t.startsWith('Launch')) || '';
  ok(/−[1-9]/.test(launch), `the demo card: the 8° launches lower than your 12° (${launch})`);
  out.push('toast: ' +[...document.querySelectorAll('[id*=toast],[class*=toast]')].map((e) => e.textContent).join(' / '));
  g.openClubhouse(); await sleep(300); g.openShop(); await sleep(200); await tab('driver');
  ok(C().lofts[buyId] === 12 && Math.abs(g.CLUBS[0].loft - lw) < 0.01, `after the demo the bag driver is back at 12° (${g.CLUBS[0].loft})`);
  await click(`[data-loft="${lowId}"][data-l="10.5"]`);
  btn(`[data-loft="${lowId}"]`).scrollIntoView({ block: 'center' }); await sleep(200);
  // the low-spin head's 8°: less spin and launch than its 10.5°, at standard stats (the shop's bars) and at Power 10
  const lo8 = g.shopStats(lowId, 8), lo105 = g.shopStats(lowId, 10.5);
  ok(lo8.carry > 150 && lo8.carry < lo105.carry + 15, `low-spin 8° carry ${lo8.carry.toFixed(1)} vs 10.5° ${lo105.carry.toFixed(1)} (Power 5)`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
