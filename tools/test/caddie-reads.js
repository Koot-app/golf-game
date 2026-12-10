// THE CADDIE'S TIPS, GENERAL (user request 2026-12-10: "Right now it's too accurate ... more general ... the pin is
// uphill from here, the pin's downhill ... help the player rather than direct them ... in chipping right now, it's
// too good. In putting, it's probably too good"). A caddie's tips say what the shot is like, in words: never a number
// to set (no yards, feet or inches, no club, no marker). Their tier still shows in how often the words are right.
// Run: node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/caddie-reads.js "" <profile>
// 1. putts: no numbers; the break's side and size and the slope against the solver's, by caddie
// 2. chips: no numbers; uphill or downhill to the pin against the green's own heights
// 3. full shots on the hill courses: no numbers; the pin uphill or downhill against the ground; the green's trouble
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, S = g.state, YD = 0.9144, FT = 0.3048, INCH = 0.0254, out = [];
  let bad = 0;
  const ok = (c, msg) => { out.push(`${c ? 'ok  ' : 'FAIL'}  ${msg}`); if (!c) bad++; };
  window.confirm = () => true;
  $('chName').value = 'CR' + (Date.now() % 1e4); g.createCareer(); await sleep(400);
  document.querySelector('#clubhouse button[data-go="range"]')?.click(); await sleep(400);
  document.body.classList.remove('home-on');
  const IDS = ['scooter', 'lefty', 'marisol', 'walt', 'finch'], C = (id) => g.CADDIES.find((c) => c.id === id);
  const text = (t) => [t.head, ...t.rows.filter(Boolean).flatMap((r) => r.c.filter(Boolean).map((x) => x.t))].join(' · ');
  const numbers = (t) => /\d/.test(text(t));
  const spots = [];
  for (const tier of [2, 3, 4]) for (const h of [0, 2, 4, 6, 8]) spots.push({ tier, h });
  const cat = (x, th) => (Math.abs(x) < th[0] ? 0 : Math.sign(x) * (Math.abs(x) < th[1] ? 1 : Math.abs(x) < th[2] ? 2 : 3));

  // ---- 1. PUTTS
  out.push('1. PUTTS: the break\'s side and size, and up or downhill, as the caddie words it against the true read');
  const P = Object.fromEntries(IDS.map((id) => [id, { n: 0, side: 0, size: 0, slope: 0 }]));
  let pn = 0, pNum = 0, sample = '';
  for (const sp of spots) {
    g.setCourse(sp.tier); g.selectHole(sp.h); g.enterHole(); await sleep(50);
    for (const [ft, ang] of [[6, 30], [12, 200], [20, 110], [30, 300]]) {
      const pin = g.hole.pin, a = ang * Math.PI / 180;
      g.hp.ball = { x: pin.x + Math.cos(a) * ft * FT, z: pin.z + Math.sin(a) * ft * FT }; g.hp.onTee = false; g.hp.strokes = 2 + ft;
      g.setupNextShot(); await sleep(20);
      if (S.mode !== 'putt') continue;
      const gr = g.green, s = g.puttSolve(gr), D = Math.hypot(gr.hole.x, gr.hole.z), hd = Math.atan2(gr.hole.x, -gr.hole.z) * 180 / Math.PI;
      const trueIn = Math.tan((s.aim - hd) * Math.PI / 180) * D / INCH, trueUp = (s.flat - g.PUTT.diePastFt - D / FT) / Math.max(D / FT, 3);
      pn++;
      for (const id of IDS) {
        g.career.caddie = id;
        const t = g.caddiePuttTalk(C(id)), r = t.read;
        if (numbers(t)) { pNum++; sample = sample || text(t); }
        P[id].n++;
        if (Math.abs(trueIn) >= 4 && Math.sign(r.aimIn) === Math.sign(trueIn)) P[id].side++;
        if (cat(r.aimIn, [1.5, 4, 10]) === cat(trueIn, [1.5, 4, 10])) P[id].size++;
        if (cat(r.up, [0.05, 0.15, 9]) === cat(trueUp, [0.05, 0.15, 9])) P[id].slope++;
      }
      if (sp.tier === 3 && sp.h === 2 && ft === 20) { g.career.caddie = 'finch'; out.push(`   e.g. a 20-footer, Finch: "${text(g.caddiePuttTalk(C('finch')))}"`); }
    }
  }
  ok(pn >= 40, `${pn} putts read`);
  ok(pNum === 0, `no numbers in any putt tip${sample ? ` (e.g. "${sample}")` : ''}`);
  for (const id of IDS) out.push(`   ${id.padEnd(8)} break size right ${P[id].size} of ${P[id].n} · up/downhill right ${P[id].slope} of ${P[id].n}`);
  const bigBreaks = P.finch.n ? Object.values(P).map((x) => x.side) : [];
  ok(P.finch.size >= P.finch.n * 0.85 && P.finch.slope >= P.finch.n * 0.85, 'a 5 (Finch) words almost every putt right');
  ok(P.scooter.size + P.scooter.slope < P.finch.size + P.finch.slope, 'a 1 (Scooter) gets more of them wrong than Finch');
  ok(bigBreaks.every((x) => x === bigBreaks[bigBreaks.length - 1]), `a big break (4 in or more) is never called the wrong way, by anyone (${bigBreaks.join(' / ')})`);

  // ---- 2. CHIPS
  out.push('2. CHIPS: uphill or downhill to the pin, against the green\'s heights over the last few metres');
  const K = Object.fromEntries(IDS.map((id) => [id, { n: 0, right: 0 }]));
  let cn = 0, cNum = 0, cSample = '';
  for (const sp of spots) {
    g.setCourse(sp.tier); g.selectHole(sp.h); g.enterHole(); await sleep(50);
    for (const yd of [10, 16, 22, 30]) {
      const Pp = g.pathPoint(g.hole.length - yd * YD);
      g.hp.ball = { x: Pp.x, z: Pp.z }; g.hp.onTee = false; g.hp.strokes = 1 + yd;
      g.setupNextShot(); await sleep(20);
      if (S.mode !== 'chip') continue;
      const gr = g.green, H = gr.hole, D = Math.hypot(H.x, H.z), ux = H.x / D, uz = H.z / D, run = Math.min(4, Math.max(1, D * 0.5));
      const trueGrade = (gr.h(H.x, H.z) - gr.h(H.x - ux * run, H.z - uz * run)) / run * 100;
      const rx = -uz, rz = ux, trueCross = (gr.h(H.x - ux * 0.6 + rx * 1.2, H.z - uz * 0.6 + rz * 1.2) - gr.h(H.x - ux * 0.6 - rx * 1.2, H.z - uz * 0.6 - rz * 1.2)) / 2.4 * 100;
      cn++;
      for (const id of IDS) {
        g.career.caddie = id;
        const t = g.caddieChipTalk(C(id));
        if (!t) continue;
        if (numbers(t)) { cNum++; cSample = cSample || text(t); }
        K[id].n++;
        if (cat(t.read.grade, [1.2, 3, 5]) === cat(trueGrade, [1.2, 3, 5])) K[id].right++;
        if (cat(t.read.cross, [1.2, 3, 5]) === cat(trueCross, [1.2, 3, 5])) K[id].brk = (K[id].brk || 0) + 1;
      }
      if (cn === 3) { g.career.caddie = 'finch'; out.push(`   e.g. a ${yd}-yd chip, Finch: "${text(g.caddieChipTalk(C('finch')))}"`); }
    }
  }
  ok(cn >= 15, `${cn} chips read`);
  ok(cNum === 0, `no numbers in any chip tip${cSample ? ` (e.g. "${cSample}")` : ''}`);
  for (const id of IDS) out.push(`   ${id.padEnd(8)} the run in (flat / slightly / up or down) right ${K[id].right} of ${K[id].n} · the break right ${K[id].brk || 0} of ${K[id].n}`);
  ok(K.finch.right >= K.finch.n * 0.85 && (K.finch.brk || 0) >= K.finch.n * 0.85, 'Finch words almost every chip\'s green right');
  ok(K.scooter.right + (K.scooter.brk || 0) <= K.finch.right + (K.finch.brk || 0), 'Scooter gets no more of them right than Finch');

  // ---- 3. FULL SHOTS
  out.push('3. FULL SHOTS: the pin up or downhill (hill courses), the green\'s trouble, no numbers');
  let fn = 0, fNum = 0, fSample = '', elevN = 0, elevRight = 0, greenN = 0, greenTrouble = 0;
  for (const tier of [3, 4]) for (let h = 0; h < 9; h++) {
    g.setCourse(tier); g.selectHole(h); g.enterHole(); await sleep(50);
    for (const yd of [70, 90, 115, 140, 160, 180, 200]) {
      if (g.hole.length < yd * YD + 20) continue;
      const Pp = g.pathPoint(g.hole.length - yd * YD);
      g.hp.ball = { x: Pp.x, z: Pp.z }; g.hp.onTee = false; g.hp.strokes = 1;
      g.setupNextShot(); await sleep(20);
      if (S.mode !== 'range') continue;
      g.career.caddie = 'finch';
      const c = C('finch'), su = g.setup(), club = g.CLUBS[S.club];
      const { wind, elev, pin } = g.caddieShotTalk(c, su, club), L = g.caddieLieTalk(c, su, club);
      const t = { head: L.head, rows: [L.row, wind, elev, pin] };
      fn++;
      if (numbers(t)) { fNum++; fSample = fSample || text(t); }
      const dh = g.groundH(g.hole.pin.x, g.hole.pin.z) - g.groundH(g.hp.ball.x, g.hp.ball.z);
      if (elev && pin && pin.ic === '🚩' && Math.abs(dh) >= 4) {
        elevN++;
        const said = elev.c.filter(Boolean).map((x) => x.t).join(' ');
        if ((dh > 0 && /uphill/.test(said) && /longer/.test(said)) || (dh < 0 && /downhill/.test(said) && /shorter/.test(said))) elevRight++;
        if (elevN === 1) out.push(`   e.g. ${yd} yds, the pin ${dh.toFixed(1)} m ${dh > 0 ? 'above' : 'below'}: "${text(t)}"`);
      }
      if (pin && pin.ic === '🚩') { greenN++; if (pin.c.some((x) => x && /^(Sand|Water|OB) /.test(x.t))) greenTrouble++; }
    }
  }
  ok(fn >= 20, `${fn} full shots read`);
  ok(fNum === 0, `no numbers in any full-shot tip${fSample ? ` (e.g. "${fSample}")` : ''}`);
  ok(elevN >= 3 && elevRight === elevN, `the pin 4 m or more up or down: Finch says uphill / downhill and plays longer / shorter, ${elevRight} of ${elevN}`);
  ok(greenN >= 10 && greenTrouble >= greenN * 0.3, `going at the pin: the green's surrounds read (${greenTrouble} of ${greenN} name sand, water or OB by it)`);
  // a flat course: no elevation row
  g.setCourse(1); g.selectHole(0); g.enterHole(); await sleep(50);
  const P0 = g.pathPoint(g.hole.length - 120 * YD); g.hp.ball = { x: P0.x, z: P0.z }; g.hp.onTee = false; g.setupNextShot(); await sleep(20);
  if (!g.hole.terr) ok(!g.caddieShotTalk(C('finch'), g.setup(), g.CLUBS[S.club]).elev, 'a flat course: no uphill or downhill row');
  out.push(bad ? `${bad} FAILED` : 'all passed');
  return out.join('\n');
})()
