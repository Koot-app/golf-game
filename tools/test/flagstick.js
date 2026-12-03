// THE FLAGSTICK (user request, 2026-12-03): on approaches and chips the pin is in and the ball can hit it; putting it
// isn't in play. On a flat green, Stimp 11:
//  - rolling at the cup dead centre and a little off it, at speeds from 0.5 to 4 m/s: holed or not, with the stick
//    (a chip's or an approach's roll) and without (a putt's);
//  - a ball in the air flying into the stick a metre up: it bounces back off it; and one dropping onto the stick just
//    above the cup, going slowly: it falls in.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/flagstick.js
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const D = 3, hole = { x: 0, z: -D }, decel = g.rollDecel(11);
  const green = { decel, stimp: 11, hole, h: () => 0, grad: () => ({ x: 0, z: 0 }), surfAt: () => 'green', drag: () => 1 };
  // a ball rolled from D m out, off by `off` m to the side, reaching the cup at vh m/s (on line): holed? hit the stick?
  const roll = (vh, off, pin) => {
    const v0 = Math.sqrt(vh * vh + 2 * decel * D), q = g.createPutt(green, v0, 0);
    q.p.x = off; q.pin = pin;
    for (let k = 0; k < 20000 && q.phase === 'roll'; k++) g.stepPutt(q, 1 / 240);
    return { holed: !!q.holed, hit: q.flagHit || 0, past: Math.hypot(q.p.x - hole.x, q.p.z - hole.z) };
  };
  const SPEEDS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];
  out.push('   at the cup     ' + SPEEDS.map((s) => `${s} m/s`.padEnd(9)).join(''));
  const row = (label, off, pin) => {
    const r = SPEEDS.map((s) => roll(s, off, pin));
    out.push(`   ${label.padEnd(15)}` + r.map((x) => (x.holed ? (x.hit ? 'IN (pin)' : 'in') : x.hit ? `out ${x.past.toFixed(1)}m` : 'missed').padEnd(9)).join(''));
    return r;
  };
  const c0 = row('centre, no pin', 0, false), c1 = row('centre, pin', 0, true);
  const o1 = row('3 cm off, pin', 0.03, true), o0 = row('3 cm off, no pin', 0.03, false);
  row('5 cm off, pin', 0.05, true);
  out.push('');
  const fastest = (r) => { let m = 0; r.forEach((x, i) => { if (x.holed) m = SPEEDS[i]; }); return m; };
  say(fastest(c1) > fastest(c0), `with the pin in, a square hit drops faster: up to ${fastest(c1)} m/s (without: ${fastest(c0)} m/s)`);
  say(!c1[c1.length - 1].holed && c1[c1.length - 1].hit, `too hard and it rebounds out (4 m/s: ${c1[c1.length - 1].past.toFixed(1)} m away)`);
  say(c1.some((x) => x.hit), 'the rolling ball touches the stick');
  // in the air
  const air = (y, vz, vy, from = 1.5) => {
    const f = g.createChip(green, { ballSpeed: 1, vla: 0, dir: 0, spin: 0, axis: 0, release: 0 }, { x: 0, z: 0 });
    f.p.x = 0; f.p.y = y; f.p.z = hole.z + from; f.v.x = 0; f.v.y = vy; f.v.z = vz;
    let hitAt = null;
    for (let k = 0; k < 20000 && f.phase !== 'stopped' && f.phase !== 'holed'; k++) { g.stepChip(f, 1 / 240); if (f.flagHit && !hitAt) hitAt = { y: f.p.y, vz: f.v.z }; }
    return { f, hitAt };
  };
  const a = air(1.0, -12, 0);
  say(a.hitAt && a.hitAt.vz > 0 && !a.f.holed, `flying into it a metre up at 12 m/s: hit at ${a.hitAt ? a.hitAt.y.toFixed(2) : '-'} m, bounced back (${a.hitAt ? a.hitAt.vz.toFixed(1) : '-'} m/s), finished ${a.f.holed ? 'holed' : `${Math.hypot(a.f.p.x - hole.x, a.f.p.z - hole.z).toFixed(1)} m away`}`);
  const b = air(0.15, -4, -0.3, 0.4);
  say(b.hitAt && b.f.holed, `coming in low and hitting it just above the cup: hit at ${b.hitAt ? b.hitAt.y.toFixed(2) : '-'} m, ${b.f.holed ? 'fell in' : 'stayed out'}`);
  const c = air(3.0, -12, 0);
  say(!c.hitAt, 'over the top of the stick (3 m up): no hit');
  return out.join('\n');
})()
