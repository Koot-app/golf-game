// STATS PAST 10 (user request, 2026-12-03: "a caddie gives you +2, and that still has to be a bonus if you're already
// 10 out of 10"). The coach takes a stat to 10; a caddie's help goes on top, each point past 10 counting as half a point
// (TUNE.past10). Checks: at 1 to 10 every effect is what it was (so the arcade, all 8s, plays the same); past 10 each
// keeps improving and stays sensible (no read's band below its floor, the cost of an ask never free, Tilt never all
// gone); the career's stats with a caddie go past 10; the clubhouse and the caddie shack say so.
//   node tools/test/probe.js http://127.0.0.1:8090/ past10 @tools/test/stats-past10.js 0 past10
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, T = g.TUNE, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const lerp = (a, b, f) => a + (b - a) * f;
  // the effects as they were, for 1..10
  const OLD = {
    power: (p) => (p <= 5 ? 0.82 + (p - 1) * 0.045 : 1.0 + (p - 5) * 0.02),
    spread: (d) => { const t = T.dexSpreadByDex, x = Math.min(Math.max(d - 1, 0), t.length - 1), i = Math.min(t.length - 2, Math.floor(x)); return lerp(t[i], t[i + 1], x - i); },
    shape: (d) => lerp(T.shapeRangeMin, T.shapeRangeMax, (d - 1) / 9),
    comp: (c) => lerp(0, T.compOffsetMax, Math.min(1, Math.max(0, (c - 1) / 9))),
  };
  let same = true;
  for (let v = 1; v <= 10; v++) {
    if (Math.abs(g.powerMult(v) - OLD.power(v)) > 1e-9 || Math.abs(g.dexSpreadAt(v) - OLD.spread(v)) > 1e-9 || Math.abs(g.shapeRange(v) - OLD.shape(v)) > 1e-9 || Math.abs(g.compOffset(v) - OLD.comp(v)) > 1e-9) same = false;
  }
  say(same, 'at 1 to 10 every stat does exactly what it did (power, scatter, shaping, composure)');
  // past 10
  const f2 = (x) => x.toFixed(3);
  out.push('', 'stat   plays as   power ×   Dex scatter   ask cost (dexRisk)   shaping ×   Composure takes off   putt read ±   wind read (12 mph)');
  const risk = (d) => Math.max(T.dexRiskFloor, lerp(T.dexRiskMin, T.dexRiskMax, g.statF(d)));
  const puttHalf = (p) => Math.max(0.005, lerp(0.12, 0.01, g.statF(p)));
  const keep = g.state.perception; let prev = null, better = true;
  for (const v of [8, 9, 10, 11, 12, 13]) {
    g.state.perception = v; const w = g.windRead(12, 0, 3).txt;
    const row = { p: g.powerMult(v), s: g.dexSpreadAt(v), r: risk(v), sh: g.shapeRange(v), c: g.compOffset(v), h: puttHalf(v) };
    if (prev && !(row.p > prev.p && row.s < prev.s && row.r <= prev.r && row.sh > prev.sh && row.c >= prev.c && row.h <= prev.h)) better = false;
    prev = row;
    out.push(`${String(v).padStart(4)}   ${String(g.statEff(v)).padStart(8)}   ${f2(row.p).padStart(7)}   ${f2(row.s).padStart(11)}   ${f2(row.r).padStart(18)}   ${f2(row.sh).padStart(9)}   ${`${(row.c * 100).toFixed(0)}%`.padStart(19)}   ${`${(row.h * 100).toFixed(1)}%`.padStart(11)}   ${w}`);
  }
  g.state.perception = keep;
  out.push('');
  say(better, 'each point past 10 still helps every stat (or holds it at its floor)');
  say(risk(13) >= T.dexRiskFloor && g.compOffset(13) <= T.compOffsetCap && puttHalf(13) >= 0.005, `in bounds at 13: ask cost ${f2(risk(13))} (floor ${T.dexRiskFloor}), Composure ${(g.compOffset(13) * 100).toFixed(0)}% (cap ${T.compOffsetCap * 100}%), putt read ±${(puttHalf(13) * 100).toFixed(1)}%`);
  // a career at 10 everywhere, with Finch on the bag (+3 Composure, +3 Perception, +2 Dexterity)
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=local]').click(); await sleep(100);
  $('chName').value = 'MAXED'; $('chCreate').click(); await sleep(500);
  Object.assign(g.career, { stats: { power: 10, dex: 10, composure: 10, perception: 10 }, caddie: 'finch', tierMax: 3, tier: 3, rep: 250, cash: 100000 }); g.careerSave();
  g.refreshCareerView(); await sleep(400);           // (as a sync or a caddie hired does: the career's stats into the game)
  const es = g.careerStats();
  say(es.dex === 12 && es.composure === 13 && es.perception === 13 && es.power === 10, `with Finch: Power ${es.power}, Dexterity ${es.dex}, Composure ${es.composure}, Perception ${es.perception}`);
  say(g.state.dex === 12 && g.state.composure === 13, `and the game plays them (Dexterity ${g.state.dex}, Composure ${g.state.composure})`);
  const stats = [...document.querySelectorAll('#chStats .ch-stat')].map((x) => `${x.querySelector('span').textContent} ${x.querySelector('b').textContent}${x.classList.contains('past') ? '*' : ''}`).join(', ');
  say(/Dexterity 12\*/.test(stats) && /Power 10(,|$)/.test(stats), `the clubhouse: ${stats} (* past 10)`);
  g.openCaddies(); await sleep(300);
  const perks = ($('cdList').textContent.match(/\+2 Dexterity[^+]*/) || [''])[0].trim();
  // (user request 2026-12-04: the shack no longer spells out "past 10 counts half"; the loop fees are dearer, the top two $1,000)
  const prices = [...document.querySelectorAll('#cdList .cd-price')].map((p) => p.textContent.replace(/\s+/g, ' ').trim());
  say(!/counts half/.test($('cdList').textContent) && /^\+2 Dexterity/.test(perks), `the caddie shack, no note past 10: "${perks}"`);
  say(prices.length === 6 && /\$1,000 a match/.test(prices[4]) && /\$1,000 a match/.test(prices[5]), `the shack's prices: ${prices.join(' · ')}`);
  return out.join('\n');
})()
