// The caddie's reads on chips and putts, and their tiers (user request 2026-12-04: "have the caddy give tips for
// chipping and putting as well ... the more expensive the caddy is, more accurate in their reads and their advice").
// Run: node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/caddie-reads.js "" <profile>
// 1. putts: the caddie's line and pace, rolled as a pure stroke, by caddie (a 5 reads it exact)
// 2. chips: landing where the caddie says against where the game first puts the marker, by caddie
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, S = g.state, YD = 0.9144, FT = 0.3048, out = [];
  let bad = 0;
  const ok = (c, msg) => { out.push(`${c ? 'ok  ' : 'FAIL'}  ${msg}`); if (!c) bad++; };
  window.confirm = () => true;
  $('chName').value = 'CR' + (Date.now() % 1e4); g.createCareer(); await sleep(400);
  document.querySelector('#clubhouse button[data-go="range"]')?.click(); await sleep(400);
  document.body.classList.remove('home-on');
  const IDS = ['scooter', 'lefty', 'marisol', 'walt', 'finch'];
  // spots: on each of a few holes, putts from 6–35 ft round the pin, chips from 10–30 yds short of it
  const spots = [];
  for (const tier of [2, 3, 4]) for (const h of [0, 2, 4, 6, 8]) spots.push({ tier, h });
  const rollPutt = (gr, aimDeg, flatFt) => {
    const q = g.createPutt(gr, Math.sqrt(2 * g.rollDecel(gr.stimp) * flatFt * FT), aimDeg, g.PUTT.skidPureFt * Math.min(2, Math.max(0.3, flatFt / 20)));
    for (let n = 0; q.phase === 'roll' && n < 12000; n++) g.stepPutt(q, 1 / 120);
    return q;
  };
  // ---- 1. PUTTS
  out.push('1. PUTTS: the marker where the caddie says, a pure stroke to it (holed / within 3 ft)');
  const putt = Object.fromEntries(IDS.map((id) => [id, { holed: 0, near: 0, n: 0 }])), solve = { holed: 0, n: 0 };
  let decelSame = true;
  for (const sp of spots) {
    g.setCourse(sp.tier); g.selectHole(sp.h); g.enterHole(); await sleep(50);
    for (const [ft, ang] of [[6, 30], [12, 200], [20, 110], [30, 300]]) {
      const pin = g.hole.pin, a = ang * Math.PI / 180;
      g.hp.ball = { x: pin.x + Math.cos(a) * ft * FT, z: pin.z + Math.sin(a) * ft * FT }; g.hp.onTee = false; g.hp.strokes = 2 + ft;
      g.setupNextShot(); await sleep(20);
      if (!(S.mode === 'putt')) continue;
      const gr = g.green;
      if (Math.abs(gr.decel - g.rollDecel(gr.stimp)) > 1e-6) decelSame = false;
      const s = g.puttSolve(gr), q0 = rollPutt(gr, s.aim, s.flat);
      solve.n++; if (q0.holed) solve.holed++;
      for (const id of IDS) {
        g.career.caddie = id;
        const t = g.caddiePuttTalk(g.CADDIES.find((c) => c.id === id));
        if (Math.abs(t.markFt - s.flat) > 0.01 || Math.abs(t.aimDeg - s.aim) > 0.01) putt[id].off = (putt[id].off || 0) + 1;
        // as the player plays it: the marker where the caddie says (markFt), a pure stroke to it. (2026-12-04: it was
        // rolled 1.5 ft firmer than the caddie said, which hid that the marker advice died at the lip)
        const q = rollPutt(gr, t.aimDeg, t.markFt);
        const left = Math.hypot(q.p.x - gr.hole.x, q.p.z - gr.hole.z) / FT;
        putt[id].n++; if (q.holed) putt[id].holed++; if (q.holed || left <= 3) putt[id].near++;
      }
    }
  }
  ok(decelSame, 'a hole\'s green slows the ball as the stroke\'s pace assumes (green.decel = rollDecel(stimp))');
  ok(solve.n >= 40 && solve.holed / solve.n >= 0.95, `the solver's own line and pace hole ${solve.holed} of ${solve.n} putts`);
  for (const id of IDS) out.push(`   ${id.padEnd(8)} holed ${String(putt[id].holed).padStart(2)} of ${putt[id].n} · within 3 ft ${putt[id].near}`);
  // (user request 2026-12-04: every caddie has a margin of error, the top ones a little)
  ok(putt.finch.off >= putt.finch.n * 0.9, `even a 5 (Finch) is a little off: ${putt.finch.off} of ${putt.finch.n} reads aren't exact`);
  ok(putt.finch.holed / putt.finch.n >= 0.85, 'but a 5 still holes most of them');
  ok(putt.scooter.holed < putt.walt.holed && putt.walt.holed <= putt.finch.holed, 'the dearer the caddie, the more of their reads go in (Scooter < Walt <= Finch)');
  // ---- 2. CHIPS
  out.push('2. CHIPS: landing where the caddie says, a stock chip (ft from the hole, median)');
  const chip = Object.fromEntries(IDS.map((id) => [id, []])), base = [];
  for (const sp of spots) {
    g.setCourse(sp.tier); g.selectHole(sp.h); g.enterHole(); await sleep(50);
    for (const yd of [10, 16, 22, 30]) {
      const P = g.pathPoint(g.hole.length - yd * YD);
      g.hp.ball = { x: P.x, z: P.z }; g.hp.onTee = false; g.hp.strokes = 1 + yd;
      g.setupNextShot(); await sleep(20);
      if (S.mode !== 'chip' || S.lie === 'bunker' || S.lie === 'fbunker') continue;
      const gr = g.green;
      const fin = (m, a) => {
        S.markDist = m; S.aim = a; g.readChipMarker(true);
        const r = g.chipRead;
        if (!r || !r.reach) return null;
        const f = g.runChip(gr, { ...g.chipLaunch(r.bsTrue), dir: a }, g.windVector(S.windMph, S.windDir - (g.hp.frame ? g.hp.frame.beta * 180 / Math.PI : 0)));
        return f.holed ? 0 : Math.hypot(f.p.x - gr.hole.x, f.p.z - gr.hole.z) / FT;
      };
      const m0 = S.markDist, a0 = S.aim, d0 = fin(m0, a0);
      if (d0 === null) continue;
      base.push(d0);
      for (const id of IDS) {
        g.career.caddie = id;
        S.markDist = m0; S.aim = a0; g.readChipMarker(true);
        const t = g.caddieChipTalk(g.CADDIES.find((c) => c.id === id));
        const d = t && t.sugg ? fin(t.sugg.m, t.sugg.a) : null;
        chip[id].push(d === null ? d0 : d);
      }
    }
  }
  const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
  out.push(`   the marker where the game puts it: ${med(base).toFixed(1)} ft (${base.length} chips)`);
  for (const id of IDS) out.push(`   ${id.padEnd(8)} ${med(chip[id]).toFixed(1)} ft`);
  ok(base.length >= 15, `enough chips (${base.length})`);
  ok(med(chip.finch) < med(base) * 0.6, 'Finch\'s spot finishes well closer than the starting marker');
  ok(med(chip.scooter) >= med(chip.finch), 'Scooter\'s spot is no closer than Finch\'s');
  out.push(bad ? `${bad} FAILED` : 'all passed');
  return out.join('\n');
})()
