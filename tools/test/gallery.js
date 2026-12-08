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
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
