// DRIVER OFF THE DECK (user request, 2026-12-09: "another lesson you could buy ... Hitting your driver while in the
// fairway ... only off the fairway, can't do out of the rough still, or the sand"). A local career buys it from the
// coach; before and after, the driver's fit and a stock drive's carry are read from each lie (not teed up), and the
// bag's warning on the fairway. Run on both sites: the arcade has no coach, so its driver off the deck stays as it was.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/driver-deck.js 0 deck<random>
//   node tools/test/probe.js "http://127.0.0.1:8090/arcade/index.html?nohome" - @tools/test/driver-deck.js 0 deck<random>
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, $ = (id) => document.getElementById(id), out = [];
  let fails = 0;
  const say = (ok, msg) => { if (!ok) fails++; out.push(`${ok ? 'ok  ' : 'FAIL'}  ${msg}`); };
  const YD = 0.9144, LIES = ['fairway', 'light', 'hardpan', 'fbunker', 'heavy'];
  // a centred, straight, stock full swing from this lie, not teed up: the fit and where it first comes down
  const read = (lie) => {
    const c = g.CLUBS[0], fit = g.clubFit(c, lie, false);
    const r = g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, { face: 0, ballPos: 0, stance: 0, traj: 0, spinCtl: 0 }, c,
      { lie, slope: 'flat', slopeDeg: { up: 0, side: 0 }, power: 5, dex: 5, composure: 5, perception: 5, badStreak: 0, teed: false, stock: true }, () => 0.5);
    const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: r.hla, spin: r.spin, axis: r.axis, release: r.release }, { x: 0, z: 0 }, 0);
    for (let k = 0; f.carry === null && f.phase !== 'stopped' && k < 20000; k++) g.stepFlight(f, 1 / 120);
    return { s: fit.s, mishit: fit.mishit, carry: Math.round(f.carry / YD), vla: r.vla };
  };
  const teedCarry = () => {
    const c = g.CLUBS[0];
    const r = g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, { face: 0, ballPos: 0, stance: 0, traj: 0, spinCtl: 0 }, c,
      { lie: 'fairway', slope: 'flat', slopeDeg: { up: 0, side: 0 }, power: 5, dex: 5, composure: 5, perception: 5, badStreak: 0, teed: true, stock: true }, () => 0.5);
    const f = g.createFlight({ ballSpeed: r.ballSpeed, vla: r.vla, dir: r.hla, spin: r.spin, axis: r.axis, release: r.release }, { x: 0, z: 0 }, 0.04);
    for (let k = 0; f.carry === null && f.phase !== 'stopped' && k < 20000; k++) g.stepFlight(f, 1 / 120);
    return Math.round(f.carry / YD);
  };
  const all = () => Object.fromEntries(LIES.map((l) => [l, read(l)]));
  const fmt = (m) => LIES.map((l) => `${l} ${m[l].s.toFixed(2)}/${m[l].carry}y`).join(', ');
  // the bag's driver row on a fairway lie off the tee
  const bagRow = () => {
    g.hp.on = true; g.hp.onTee = false; g.state.lie = 'fairway'; g.renderBag();
    const row = document.querySelector('#bag .bag-row[data-i="0"]') || document.querySelector('.bag-row[data-i="0"]');
    const r = row ? { txt: row.textContent, title: row.getAttribute('title') || '', risk: /risk/.test(row.className) } : null;
    g.hp.on = false; g.hp.onTee = true; g.renderBag();
    return r;
  };

  if (!g.COACH) {          // the arcade: no coach, nothing changes
    const m = all();
    say(m.fairway.s > 0.1 && m.light.s > m.fairway.s, `arcade: the driver off the deck is still a misfit (${fmt(m)}; teed ${teedCarry()}y)`);
    return out.join('\n') + `\n${fails} failed`;
  }

  g.openClubhouse(); await sleep(400);
  if (!g.career) { $('chName').value = 'TESTER'; g.createCareer(); await sleep(500); }
  const c = g.career;
  say(!!c && g.careerOn, `a career is on (${!!c}, careerOn ${g.careerOn}); its driver ${g.CLUBS[0].name} at ${g.CLUBS[0].loft}°`);
  say(c.unlocks.deck === false, `a new career hasn't learned it (unlocks.deck ${c.unlocks.deck})`);
  // an old save without the key: still locked
  delete c.unlocks.deck;
  const before = all(), teed = teedCarry(), rowB = bagRow();
  say(before.fairway.s > 0.1 && before.fairway.mishit > 0, `before: driver from the fairway is a misfit (s ${before.fairway.s.toFixed(2)}, ${Math.round(before.fairway.mishit * 100)}% mishit)`);
  say(!!rowB && rowB.risk && /Driver off the deck/.test(rowB.title), `before: the bag's driver row warns and points at the coach (${rowB && rowB.txt} · "${rowB && rowB.title.slice(-60)}")`);
  out.push(`      before: ${fmt(before)}; teed up ${teed}y`);

  // buy it from the coach
  c.cash = 5000;
  for (const k of Object.keys(g.COACH.unlocks)) c.unlocks[k] = false;
  g.openClubhouse(); await sleep(300); document.querySelector('#clubhouse [data-go="coach"]').click(); await sleep(300);
  const b = $('coList').querySelector('[data-learn="deck"]');
  const row = b && b.closest('.co-row');
  say(!!b && /Learn · \$500/.test(b.textContent) && /Driver off the deck/.test(row.textContent), `the coach lists it: "${row && row.textContent.replace(/\s+/g, ' ')}"`);
  const cash0 = c.cash; b.click(); await sleep(200);
  say(c.unlocks.deck === true && cash0 - c.cash === 500, `bought: unlocks.deck ${c.unlocks.deck}, paid $${cash0 - c.cash} · "${$('coMsg').textContent}"`);
  const draw = $('coList').querySelector('[data-learn="draw"]');
  say(/\$375/.test(draw.textContent), `the other shots now cost 50% more (the draw: ${draw.textContent})`);

  const after = all(), rowA = bagRow();
  out.push(`      after:  ${fmt(after)}; teed up ${teedCarry()}y`);
  say(after.fairway.s === 0 && after.fairway.mishit === 0, `after: clean from the fairway (s ${after.fairway.s}, carry ${before.fairway.carry} → ${after.fairway.carry} yds)`);
  say(after.fairway.carry > before.fairway.carry + 5 && after.fairway.carry <= teed + 1, `after: it carries about as far as off the tee (${after.fairway.carry} vs ${teed} teed)`);
  say(['light', 'hardpan', 'fbunker', 'heavy'].every((l) => after[l].s === before[l].s && after[l].carry === before[l].carry), `rough, hardpan and sand unchanged (${['light', 'hardpan', 'fbunker', 'heavy'].map((l) => `${l} ${after[l].s.toFixed(2)}`).join(', ')})`);
  say(!!rowA && !rowA.risk && !/⚠|✕/.test(rowA.txt), `after: the bag's driver row has no warning on the fairway (${rowA && rowA.txt})`);
  // the 3 wood was never short of the fairway's loft
  const w = g.CLUBS.findIndex((k) => /3 ?W|3 Wood/i.test(k.name));
  if (w > 0) {
    const keep = g.CLUBS[0]; g.CLUBS[0] = g.CLUBS[w]; const r3 = read('fairway'); g.CLUBS[0] = keep;
    say(g.clubFit(g.CLUBS[w], 'fairway', false).s === 0, `the ${g.CLUBS[w].name} (${g.CLUBS[w].loft}°) was and is clean from the fairway: carries ${r3.carry} yds from it`);
  }
  // out of the career (the range on its own): as it was
  c.unlocks.deck = false;
  say(read('fairway').s > 0.1, `unlearned again: a misfit again (s ${read('fairway').s.toFixed(2)})`);
  return out.join('\n') + `\n${fails} failed`;
})()
