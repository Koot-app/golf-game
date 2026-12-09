// HIS STROKES WHILE YOU'RE IN A GREEN VIEW (user report 2026-12-09: "Sometimes it depicts him hovering in the air.
// Sometimes it depicts another green above the existing green that he's hitting on"). Putting or chipping, the world is
// a stage set for your eye (your own contoured green, the course sunk below it); the cut to a rival out on the course
// showed it from outside. A career rival match on the muni's 1st (a hill: the ground is at different heights), your
// ball on the green or just off it, and a stroke of his staged from 130 yds, from 24 yds and on the green:
//   - he stands on the ground you see (the first surface straight down from above him), and his ball lies on it
//   - while he plays from off the green, your green view is away and the course's own green is shown; his putt from
//     the green is played on your green view, as before
//   - when his turn ends your green view is back, the camera with you, and his ball at rest lies on what you see
//   - from the fairway (no green view) nothing changed
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/npc-green-view.js "window.__x=1" npcgreen
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`), YD = 0.9144;
  $('chName').value = 'NGV' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  g.career.cash = 5000; g.careerSave();
  g.openClubhouse(); await sleep(300); g.openMatchPicker(); await sleep(400); g.teeOffMatch(); await sleep(800); $('riStart').click(); await sleep(2500);
  if (!g.round.match) return 'the match did not start';
  for (let i = 0; i < 30 && !g.round.match.toss; i++) await sleep(100);
  await sleep(300); g.round.match.toss = 'me'; try { g.closeToss(); } catch { /* none */ }
  await sleep(1500);
  for (let i = 0; i < 100 && g.npc.busy; i++) await sleep(100);
  const n = g.npc, h = g.hole, pin = h.pin, L = g.pathNear(pin.x, pin.z).s, T = g.THREE, F = () => g.oppFigure();
  // the ground the eye sees at a spot: the first solid surface straight down from 60 m above it (not him, not a ball or a pole)
  const rc = new T.Raycaster(); rc.camera = g.camera;
  const seen = (p) => {
    rc.set(new T.Vector3(p.x, p.y + 60, p.z), new T.Vector3(0, -1, 0));
    const hit = rc.intersectObjects(g.scene.children, true).find((x) => {
      if (!x.object.isMesh || x.object.isInstancedMesh) return false;
      for (let o = x.object; o; o = o.parent) { if (!o.visible || (g.oppShown && o === F().T)) return false; }
      const m = x.object.material, ty = x.object.geometry.type;
      return !(m && m.transparent) && ty !== 'SphereGeometry' && ty !== 'CylinderGeometry';
    });
    return hit ? hit.point.y : null;
  };
  const greenView = () => g.beads.parent.visible;        // (your contoured green and all that's drawn on it)
  const where = { full: () => g.pathPoint(L - 130 * YD), chip: () => g.pathPoint(L - 24 * YD), putt: () => ({ x: pin.x - 5, z: pin.z + 4 }) };
  const mineAt = { putt: () => ({ x: pin.x + 2.5, z: pin.z + 3 }), chip: () => g.pathPoint(L - 16 * YD), full: () => g.pathPoint(L - 90 * YD) };
  // one stroke of his, with you in the view `me`: what's seen while he plays, and after
  async function play(me, his) {
    for (let i = 0; i < 200 && (n.busy || g.npcTurn); i++) await sleep(50);
    const from = where[his](), to = his === 'putt' ? { x: pin.x - 0.4, z: pin.z + 0.3 } : { x: pin.x - 3, z: pin.z + 2 };
    Object.assign(n, { done: false, holed: false });
    n.plan[n.k] = { ...(n.plan[n.k] || n.plan[n.plan.length - 1]), type: his, tee: false, ob: false, holed: false, from: { x: from.x, z: from.z }, to }; n.pos = { x: from.x, z: from.z };
    n.plan.length = n.k + 1;
    const m = mineAt[me](); g.hp.ball = { x: m.x, z: m.z }; g.hp.strokes = 2; g.hp.onTee = false; g.setupNextShot(); await sleep(300);
    if (!n.anim) { g.npcTakeTurns(); await sleep(200); }
    const a = n.anim; if (!a || !a.tr) return null;
    await sleep(900);
    const fig = F().T.position.clone(), gF = seen(fig), view = greenView(), camHim = g.camera.position.distanceTo(fig);
    const bl = g.npcBall.position.clone(), gB = seen(bl);
    g.npcHurry();
    for (let i = 0; i < 300 && (n.busy || g.npcTurn); i++) await sleep(50);
    await sleep(250);
    const rest = g.npcBall.position.clone(), gR = seen(rest);
    return { mode: g.state.mode, hover: gF === null ? 99 : fig.y - gF, ball: gB === null ? 99 : bl.y - gB, view, camHim, viewAfter: greenView(), restOff: gR === null ? 99 : rest.y - gR, camMe: g.camera.position.length(), turn: g.npcTurn };
  }
  const line = (r) => `he's ${r.hover.toFixed(2)} m off the ground you see, his ball ${r.ball.toFixed(2)}; the camera ${r.camHim.toFixed(1)} m from him`;
  const after = (r) => `after: your green view ${r.viewAfter ? 'back' : 'NOT back'}, the camera ${r.camMe.toFixed(1)} m from your ball, his ball at rest ${r.restOff.toFixed(2)} m off what you see`;
  const grounded = (r) => r && Math.abs(r.hover) < 0.06 && r.ball > -0.02 && r.ball < 0.08;
  const home = (r) => r.viewAfter && !r.turn && r.camMe < 25 && r.restOff > -0.03 && r.restOff < 0.08;
  let r = await play('putt', 'full');
  ok(grounded(r) && !r.view && r.camHim < 8, `you putting, he plays from 130 yds: ${r ? line(r) : 'no stroke'}; the course as it is (your green view ${r && r.view ? 'STILL UP' : 'away'})`);
  ok(r && home(r), `  ${r ? after(r) : ''}`);
  r = await play('putt', 'chip');
  ok(grounded(r) && !r.view, `you putting, he chips from 24 yds: ${r ? line(r) : 'no stroke'}; your green view ${r && r.view ? 'STILL UP' : 'away'}`);
  ok(r && home(r), `  ${r ? after(r) : ''}`);
  r = await play('chip', 'full');
  ok(grounded(r) && !r.view, `you chipping, he plays from 130 yds: ${r ? line(r) : 'no stroke'}; your green view ${r && r.view ? 'STILL UP' : 'away'}`);
  ok(r && home(r), `  ${r ? after(r) : ''}`);
  r = await play('chip', 'chip');
  ok(grounded(r) && !r.view, `you chipping, he chips from 24 yds: ${r ? line(r) : 'no stroke'}; your green view ${r && r.view ? 'STILL UP' : 'away'}`);
  ok(r && home(r), `  ${r ? after(r) : ''}`);
  r = await play('putt', 'putt');
  ok(grounded(r) && r.view, `you putting, he putts from the green: ${r ? line(r) : 'no stroke'}; on your green view (${r && r.view ? 'up' : 'AWAY'}), its contours under his putt`);
  ok(r && home(r), `  ${r ? after(r) : ''}`);
  r = await play('full', 'full');
  ok(grounded(r) && !r.view && !r.viewAfter, `you on the fairway, he plays from 130 yds: ${r ? line(r) : 'no stroke'} (no green view: as it was)`);
  return out.join('\n');
})()
