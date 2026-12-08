// THE CABINET'S GOLD (user request 2026-12-07: "make the tracer arc of the golf shots be gold when you're using one of
// those limited edition clubs. Those are the members cabinet clubs"). The shot's tracer is gold when the club in your
// hands is a Luxury model (your own, or one out on a demo), pink otherwise; a cabinet putter's roll line follows. Looks
// only. A local career (no server): the starter driver, a cabinet driver, an iron, a cabinet wedge chipping, both
// putters, a hole on the course, and the pro shop's demos. Outside a career (and in the arcade build: set
// window.__arcade = 1) everything stays pink.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/lux-tracer.js "''" lux-tracer
//   node tools/test/probe.js "http://127.0.0.1:8090/arcade/index.html?nohome" - @tools/test/lux-tracer.js "window.__arcade=1"
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, S = g.state, T = g.TRACE, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const key = async (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); await sleep(150); };
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
  const last = () => g.trails[g.trails.length - 1];
  // one scripted swing with the club (or the putter) in hand: its tracer, or the roll line's colour
  const hit = async (back) => {
    if (!g.hp.on) { g.resetShot(); await sleep(120); }
    const n = g.trails.length, was = last();
    g.debugSwing({ back }); await sleep(300);
    if (S.mode === 'putt') { g.endSwing && g.endSwing('silent'); return { roll: g.rollTrail.material.color.getHex() }; }
    const t = last();
    return t && (t !== was || g.trails.length !== n) ? { t, core: t.core.material.color.getHex(), glow: t.glow.material.color.getHex(), line: t.line.material.color.getHex(), color: t.color } : {};
  };
  const pink = (r) => r.color === T.pink && r.core === T.pink && r.glow === T.pink && r.line === T.pink;
  const gold = (r) => r.color === T.lux && r.core === T.lux && r.glow === T.luxGlow && r.line === T.luxLine;
  const say = (r) => (r.roll !== undefined ? `line ${hex(r.roll)}` : r.t ? `core ${hex(r.core)} glow ${hex(r.glow)} line ${hex(r.line)}` : 'no tracer');

  // ---- outside a career (and the arcade): pink
  g.setMode('range'); await sleep(300);
  let r = await hit(1);
  ok(g.luxInHand() === false && pink(r), `no career: the driver's tracer is pink (${say(r)})`);
  g.setMode('putt'); await sleep(300);
  r = await hit(0.3);
  ok(r.roll === T.pink, `no career: a putt's roll line is pink (${say(r)})`);
  if (window.__arcade) {
    out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length} (the arcade build: no cabinet)`);
    return out.join('\n');
  }

  // ---- a career on the range
  $('chName').value = 'GOLD' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  const C = () => g.career;
  g.openClubhouse(); await sleep(300);
  await key('KeyJ'); await sleep(500);                       // out to the range
  ok(g.careerOn && S.mode === 'range' && !g.hp.on, `a career on the range (mode ${S.mode})`);
  const cab = Object.entries(g.CLUB_MODELS).filter(([, m]) => m.lux), cabId = (kind) => cab.find(([, m]) => m.kind === kind)[0];
  ok(cab.length >= 8 && cab.every(([, m]) => m.cat === 'Luxury'), `the cabinet: ${cab.length} club models, all "Luxury"`);
  const row = (i) => document.querySelector(`#bagList .bag-row[data-i="${i}"]`);
  g.setClub(0); await sleep(100);
  r = await hit(1);
  ok(!g.luxInHand() && pink(r), `the starter driver (${C().bag[0]}): pink (${say(r)})`);
  const first = r.t;
  // a cabinet driver in the bag
  C().bag[0] = cabId('driver'); g.applyCareerClubs(); g.renderBag(); await sleep(100);
  const carry0 = row(0) ? row(0).querySelector('b').textContent : '?';
  r = await hit(1);
  ok(g.luxInHand() && gold(r), `the cabinet driver (${C().bag[0]}): gold, with a paler glow and hairline (${say(r)})`);
  ok(row(0) && row(0).classList.contains('lux'), 'its row in the bag is the gold one');
  ok(first.core.material.color.getHex() === T.pink && first.core.material.opacity < 1, 'the earlier shot\'s tracer stays pink, dimmed');
  ok(r.t.lux === true && r.t.glow.material.opacity > 0.22, `the gold's glow is a little stronger (${r.t.glow.material.opacity})`);
  // an ordinary club beside it
  const iron = g.CLUBS.findIndex((c, i) => i > 3 && g.canUseClub(i) && !g.CLUB_MODELS[C().bag[i]]?.lux);
  g.resetShot(); await sleep(120); g.setClub(iron); await sleep(100);
  r = await hit(1);
  ok(S.club === iron && !g.luxInHand() && pink(r), `the ${g.CLUBS[iron].name} (${C().bag[iron]}): pink (${say(r)})`);
  // the cabinet's irons: the whole set
  const irons = Object.keys(C().bag).map(Number).filter((i) => C().bag[i] === C().bag[iron]);
  for (const i of irons) C().bag[i] = cabId('iron');
  g.applyCareerClubs(); g.renderBag(); await sleep(100);
  r = await hit(1);
  ok(g.luxInHand() && gold(r), `a cabinet iron (${C().bag[iron]}, ${irons.length} in the set): gold (${say(r)})`);
  // looks only: the cabinet driver's numbers are its model's, the tracer changes nothing
  ok(/\d/.test(carry0), `the bag still reads the driver's carry (${carry0})`);

  // ---- chipping with a cabinet wedge
  g.resetShot(); await sleep(120);
  g.setMode('chip'); await sleep(500);
  const wedge = S.club;
  r = await hit(0.25);
  ok(!g.luxInHand() && pink(r) && r.t.thin < 1, `a chip with the ${g.CLUBS[wedge].name} (${C().bag[wedge]}): pink, the slim tube (${say(r)})`);
  C().bag[wedge] = cabId('wedge'); g.applyCareerClubs(); g.renderBag(); await sleep(100);
  r = await hit(0.25);
  ok(g.luxInHand() && gold(r) && r.t.thin < 1, `a chip with a cabinet wedge (${C().bag[wedge]}): gold, the slim tube (${say(r)})`);

  // ---- putting
  g.resetShot(); await sleep(120);
  g.setMode('putt'); await sleep(500);
  r = await hit(0.3);
  ok(!g.luxInHand() && r.roll === T.pink, `the starter putter (${S.putter}): a pink roll line (${say(r)})`);
  const cabP = Object.keys(g.PUTTERS).find((k) => g.PUTTERS[k].lux);
  C().putters.push(cabP); C().putter = cabP; S.putter = cabP; g.resetShot(); await sleep(150);
  r = await hit(0.3);
  ok(g.luxInHand() && r.roll === T.lux, `a cabinet putter (${cabP}): a gold roll line (${say(r)})`);
  C().putter = C().putters[0]; S.putter = C().putters[0]; g.resetShot(); await sleep(150);
  r = await hit(0.3);
  ok(r.roll === T.pink, `back to the starter putter: pink again (${say(r)})`);

  // ---- on the course
  g.resetShot(); await sleep(120);
  g.setMode('range'); await sleep(300);
  g.selectHole(0); g.enterHole(); await sleep(900);
  g.setClub(0); S.view = 'address'; await sleep(300);
  r = await hit(1);
  ok(g.hp.on && g.luxInHand() && gold(r), `on a hole, the cabinet driver off the tee: gold (${say(r)})`);
  g.leaveHole(); await sleep(500);

  // ---- the pro shop's demos: a cabinet club out on a demo flies the cabinet's gold; any other demo keeps its own yellow;
  // and with an ordinary club on a demo in a cabinet club's slot, the shot is the demo's
  g.openClubhouse(); await sleep(400); g.openShop(); await sleep(250);
  $('shTabs').querySelector('[data-tab="driver"]').click(); await sleep(200);
  const mine = C().bag[0], otherCab = cab.find(([id, m]) => m.kind === 'driver' && id !== mine)[0];
  const plain = Object.entries(g.CLUB_MODELS).find(([id, m]) => m.kind === 'driver' && !m.lux && m.price > 0 && id !== mine)[0];
  const tryIt = async (id) => { const b = $('shList').querySelector(`[data-try="${id}"]`); if (!b) return false; b.click(); await sleep(900); return true; };
  if (await tryIt(plain)) {
    r = await hit(1);
    ok(!g.luxInHand() && r.color === T.demo && r.glow === T.demo, `an ordinary driver on a demo (${plain}), in the cabinet driver's slot: the demo's yellow (${say(r)})`);
    ok(row(0) === null || !row(0).classList.contains('lux'), 'and its row is not the gold one');
  } else ok(false, `no demo button for ${plain}`);
  g.resetShot(); await sleep(120);
  g.openClubhouse(); await sleep(400); g.openShop(); await sleep(250);
  $('shTabs').querySelector('[data-tab="driver"]').click(); await sleep(200);
  if (await tryIt(otherCab)) {
    r = await hit(1);
    ok(g.luxInHand() && gold(r), `a cabinet driver on a demo (${otherCab}): the cabinet's gold (${say(r)})`);
  } else ok(false, `no demo button for ${otherCab}`);
  ok(T.lux !== T.demo && T.lux !== T.pink, `three colours: pink ${hex(T.pink)}, a demo ${hex(T.demo)}, the cabinet ${hex(T.lux)}`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
