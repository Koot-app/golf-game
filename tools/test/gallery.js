// THE GALLERY (user request 2026-12-07): the Blackwater Championship's holes are lined with a crowd behind gallery
// ropes, with a grandstand behind the 9th green. Checks: no crowd in a rival match at Blackwater; in the Championship,
// every hole has its crowd, nobody on the fairway, the light rough, a green, in sand or water or out of bounds; the
// people round the ball step aside; and what it costs to draw: frames timed with the crowd shown and hidden.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" gallery @tools/test/gallery.js "window.__x=1" gallery
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  $('chName').value = 'GAL' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  const C = g.career;
  Object.assign(C, { cash: 500000, rep: 500, tierMax: 4, tier: 4, history: [{ tour: 'classic', format: 'stroke', stake: 0, place: 2, result: '2nd in the Classic', net: 0, date: 1 }] });     // (a top 3 in the Classic opens it: IN ORDER) g.careerSave();
  // a rival match at Blackwater: no crowd
  g.openClubhouse(); await sleep(300); g.openMatchPicker(); await sleep(400); g.teeOffMatch(); await sleep(800); $('riStart').click(); await sleep(2500);
  ok(g.round.match && g.HOLE && !g.galleryOn() && g.galleryInfo().people === 0, `a rival match (${g.TIERS[g.round.match.tier].course}): no crowd`);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH', bubbles: true })); await sleep(800);
  if (C.match) { C.match = null; g.careerSave(); }
  // the Championship
  g.openClubhouse(); await sleep(300); g.openTours(); await sleep(400);
  const btn = document.querySelector('button[data-tour="blackwater"]');
  ok(!!btn && !btn.disabled, 'the Blackwater Championship is open to enter');
  btn.click(); await sleep(1200);
  const pre = g.galleryInfo();
  ok(!pre.on && pre.people === 0, 'the course preview: no crowd yet');
  $('riStart').click(); await sleep(3000);
  ok(g.round.tour && g.round.tour.id === 'blackwater' && g.galleryOn(), 'teed off in the Championship: the gallery is on');
  const counts = [], bad = [];
  for (let i = 0; i < 9; i++) {
    g.selectHole(i); await sleep(300);
    const P = g.gallery.people;
    counts.push(`${i + 1}: ${P.length}${g.gallery.stand ? ' + stand' : ''}`);
    const kinds = {};
    for (const p of P) {
      const s = g.surfaceAt(p.x, p.z); kinds[s] = (kinds[s] || 0) + 1;
      if (['tee', 'fairway', 'green', 'bunker', 'fbunker', 'water', 'ob'].includes(s)) bad.push(`${i + 1}: ${s} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
    }
    counts[i] += ` (${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')})`;
    if (i === 8) ok(!!g.gallery.stand, `the 9th has its grandstand (${g.gallery.people.filter((p) => g.gallery.stand && p.y > g.gallery.stand.y0 + 0.1).length} in it)`);
  }
  ok(counts.every((c) => +c.split(': ')[1].split(' ')[0] >= 600), `every hole lined:\n     ${counts.join('\n     ')}`);
  ok(bad.length === 0, `nobody on the fairway, the first cut, a green, sand or water${bad.length ? ': ' + bad.slice(0, 5).join('; ') : ''}`);
  // the people round the ball step aside
  g.selectHole(0); await sleep(400);
  const near = g.gallery.people.filter((p) => Math.hypot(p.x, p.z) < 5);
  ok(near.every((p) => p.away), `on the tee: the ${near.length} within 5 m of the ball stand aside, ${g.galleryInfo().shown} in view of ${g.galleryInfo().people}`);
  // the cost: frames with the crowd and without (this machine's GPU, headless)
  const frames = async (ms) => { let n = 0, t0 = performance.now(); await new Promise((res) => { const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); return (performance.now() - t0) / n; };
  g.selectHole(4); await sleep(500);
  g.galleryShow(true); await frames(800); const withC = await frames(3000), rw = g.galleryInfo().render;
  g.galleryShow(false); await frames(800); const without = await frames(3000), ro = g.galleryInfo().render;
  g.galleryShow(true);
  out.push(`INFO the 5th (${g.galleryInfo().people} people): ${withC.toFixed(1)} ms a frame with the crowd (${rw.triangles} triangles, ${rw.calls} draw calls), ${without.toFixed(1)} ms without (${ro.triangles}, ${ro.calls})`);
  ok(withC < without * 1.5 + 2, 'the crowd costs little to draw');
  // THE CROWD'S FIGURES (user request 2026-12-08: "let's make assets for the crowd"): Blender's people
  // (models/crowd.glb), four kinds near the camera and a plain stand-in further off, everyone in view drawn once; each
  // faces the play in front of them; chipping, the people round the green stand on the chip ground, not under it
  const MC = g.MODELS.crowd, names = [...g.FIGS.kinds, g.FIGS.far];
  ok(!!MC && names.every((n) => MC[n] && MC[n][0].geo.attributes.color), `models/crowd.glb loaded: ${MC ? names.map((n) => `${n.slice(6)} ${MC[n] ? MC[n][0].geo.index.count / 3 : '-'}`).join(', ') + ' triangles' : 'no'}`);
  g.galleryLOD(true);
  const inf = g.galleryInfo(), K = g.gallery.kinds, L = g.gallery.lodAt, M4 = new g.THREE.Matrix4(), V3 = new g.THREE.Vector3();
  ok(inf.drawn.reduce((a, b) => a + b, 0) === inf.shown && inf.drawn.every((n) => n > 0), `everyone in view drawn once: ${inf.drawn.join(' / ')} (cap, arms folded, sun hat, umbrella / the far stand-in) of ${inf.shown}`);
  let farOff = 0;
  for (let k = 0; k < 4; k++) for (let i = 0; i < K[k].count; i++) { K[k].getMatrixAt(i, M4); V3.setFromMatrixPosition(M4); if (Math.hypot(V3.x - L.x, V3.z - L.z) > g.FIGS.near + 0.01) farOff++; }
  ok(farOff === 0, `the full figures are all within ${g.FIGS.near} m of the camera (${farOff} not)`);
  let turned = 0, worstA = 0;
  g.gallery.people.forEach((p, i) => {
    const m = g.gallery.M, fx = m[i * 16 + 8], fz = m[i * 16 + 10], tx = p.fx - p.x, tz = p.fz - p.z;
    const a = Math.acos(Math.max(-1, Math.min(1, (fx * tx + fz * tz) / Math.hypot(fx, fz) / Math.hypot(tx, tz))));
    worstA = Math.max(worstA, a); if (a > g.FIGS.jitter + 0.01) turned++;
  });
  ok(turned === 0, `each faces the play in front of them, give or take ${g.FIGS.jitter} radians (the most: ${worstA.toFixed(2)})`);
  { const G = g.hole.green, l = Math.hypot(G.x, G.z);
    g.hp.ball = { x: G.x - G.x / l * 30, z: G.z - G.z / l * 30 }; g.hp.onTee = false; g.setupNextShot(); await sleep(1500);
    const dy = g.gallery.dy, P = g.gallery.people, raised = dy ? [...dy].filter((d) => d > 0).length : 0;
    let wrong = 0;
    for (let k = 0; k < 5; k++) for (let i = 0; i < K[k].count; i++) {
      K[k].getMatrixAt(i, M4); V3.setFromMatrixPosition(M4);
      const j = P.findIndex((p) => Math.abs(p.x - V3.x) < 1e-3 && Math.abs(p.z - V3.z) < 1e-3);
      if (j < 0 || Math.abs(V3.y - (P[j].y + (dy ? dy[j] : 0))) > 1e-3) wrong++;
    }
    ok(raised > 100 && wrong === 0, `chipping 30 m short of the 5th: ${raised} people round the green up on the chip ground (up to ${dy ? Math.max(...dy).toFixed(1) : 0} m), drawn there${wrong ? `; ${wrong} drawn wrong` : ''}`);
  }
  // THE CHAMPION'S GALLERY (user request 2026-12-07): once you've won the Championship, every invitational and friend
  // round has the crowd, as a status symbol; never a rival match
  const R = g.round, was = { tour: R.tour, pvp: R.pvp, match: R.match };
  R.tour = { id: 'muniopen' }; R.pvp = null; R.match = null;
  const before = [g.galleryOn()]; R.tour = null; R.pvp = { id: 'test' }; before.push(g.galleryOn());
  ok(!before[0] && !before[1], 'not yet the champion: no crowd at the Muni Open or in a friend round');
  C.titles = [...(C.titles || []), { id: 'blackwater', date: Date.now(), score: 30 }];
  R.tour = { id: 'muniopen' }; R.pvp = null; const after = [g.galleryOn()]; R.tour = null; R.pvp = { id: 'test' }; after.push(g.galleryOn());
  R.pvp = null; R.match = { npc: 'x' }; after.push(g.galleryOn());
  ok(after[0] && after[1] && !after[2], `the champion: a crowd at the Muni Open (${after[0]}) and in a friend round (${after[1]}), none in a rival match (${after[2]})`);
  Object.assign(R, was);
  // a real Muni Open on Rolling Pines, as the champion
  g.leaveHole(); await sleep(800);
  C.tour = null; C.invAt = 0; g.careerSave();                     // (THE RUN: back at its first event)
  g.openClubhouse(); await sleep(300); g.openTours(); await sleep(400);
  const mb = document.querySelector('button[data-tour="muniopen"]');
  if (!mb || mb.disabled) ok(false, `the Muni Open can be entered (${mb ? 'disabled' : 'no button'}: ${$('toList').textContent.slice(0, 120)})`);
  else {
    mb.click(); await sleep(1200); $('riStart').click(); await sleep(3000);
    ok(g.round.tour && g.round.tour.id === 'muniopen' && g.galleryOn(), `the champion tees off in the Muni Open (${g.TIERS[g.round.tour.tier].course}): the gallery is on`);
    const mc = [], mbad = [];
    for (let i = 0; i < 9; i++) {
      g.selectHole(i); await sleep(300);
      const P = g.gallery.people;
      mc.push(`${i + 1}: ${P.length}${g.gallery.stand ? ' + stand' : ''}`);
      for (const p of P) { const s = g.surfaceAt(p.x, p.z); if (['tee', 'fairway', 'green', 'bunker', 'fbunker', 'water', 'ob'].includes(s)) mbad.push(`${i + 1}: ${s}`); }
    }
    ok(mc.every((c) => +c.split(': ')[1].split(' ')[0] >= 300), `every Rolling Pines hole lined:\n     ${mc.join('\n     ')}`);
    ok(mbad.length === 0, `nobody on the fairway, a green, sand or water at Rolling Pines${mbad.length ? ': ' + mbad.slice(0, 5).join('; ') : ''}`);
  }
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
