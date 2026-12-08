// MODELS (user request 2026-12-08: the golfer's parts and the trees from Blender, models/*.glb): the page loaded them
// and draws them. The golfer's head, chest, belly, hips, shoes and hands are the models' parts (not the old spheres and
// lathes); every hole's trees are pines, firs and broadleaves, each kind its own InstancedMesh, every tree an instance
// of its kind's, and only broadleaves use their own outline for a ball (the conifers keep the cone they were). And the
// props (models/props.glb): the flagsticks and flags, the flag downwind, the tee's washer and bench, the grass tufts.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" models @tools/test/models.js "''" models
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, out = [], say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const P = g.golfer.parts;
  const tris = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return n; };
  say(P.head.children.some((m) => m.name === 'cap') && P.chest.name === 'shirt' && P.chest.children.some((m) => m.name === 'trim'), `the golfer's parts are the models': head ${tris(P.head)} triangles, chest ${tris(P.chest)}, shoe ${tris(P.footL)}`);
  say(!P.belt.visible && !P.collar.visible && P.hips.children.some((m) => m.name === 'belt'), 'the hips carry the belt, the chest its collar (the old ones hidden)');
  say(P.chest.material.flatShading && P.chest.scale.x === 1, 'flat-shaded, at their own size');
  const kinds = {}, slots = {};
  for (let hi = 0; hi < g.HOLES.length; hi++) {
    g.selectHole(hi); g.enterHole(); await sleep(30);
    for (const t of g.holeTrees) { kinds[t.kind] = (kinds[t.kind] || 0) + 1; (slots[t.kind] = slots[t.kind] || new Set()).add(`${hi}:${t.slot}`); }
  }
  const total = Object.values(kinds).reduce((a, b) => a + b, 0);
  say(['pine', 'fir', 'broad'].every((k) => kinds[k] > total * 0.15) && !kinds.cone, `every hole's trees, ${total} in all: ${Object.entries(kinds).map(([k, n]) => `${k} ${Math.round(100 * n / total)}%`).join(' · ')}`);
  say(Object.keys(kinds).every((k) => slots[k].size === kinds[k]), 'each tree its own instance of its kind');
  // the outlines: a pine's is the cone; a broadleaf's is its own, narrow low down, wide in the middle
  const T = { x: 0, z: 0, y: 0, h: 15, r: 4.5 }, at = (kind, u, f) => !!g.treePart({ ...T, kind }, f * T.r, u * T.h, 0);
  const cone = (u) => 1 - (u - 0.28) / 0.72;
  say(at('pine', 0.5, cone(0.5) * 0.98) && !at('pine', 0.5, cone(0.5) * 1.02), 'a pine is caught by the cone, exactly as before');
  say(at('broad', 0.62, 0.8) && !at('broad', 0.62, 0.84) && !at('broad', 0.4, 0.6) && at('broad', 0.3, 0.05), 'a broadleaf by its own crown: wide at 62% up, narrow at 40%, the trunk below');
  // PROPS (models/props.glb): the flagsticks and flags are the models', the flag flies downwind and droops in a calm,
  // the tee has its washer and bench, and the grass tufts stand only in the rough and fescue, never near sand or water
  const PM = g.MODELS.props;
  say(!!PM && ['prop_pole', 'prop_flag', 'prop_marker', 'prop_tuft', 'prop_washer', 'prop_bench'].every((n) => PM[n]), `models/props.glb loaded: ${PM ? Object.keys(PM).join(', ') : 'no'}`);
  g.selectHole(0); g.enterHole(); await sleep(50);
  const F = g.holeFlag, V = new g.THREE.Vector3();
  say(!!F && F.geometry.attributes.color && g.pinFlag.geometry.attributes.color && g.pinPole.geometry.attributes.color, 'the hole\'s flag and the green views\' flag and pole are the models (their own shading)');
  const flies = [];
  for (const [mph, dir] of [[12, 0], [12, 90], [12, 200], [20, 300]]) {
    g.state.windMph = mph; g.state.windDir = dir; g.animateFlags(performance.now());
    const w = { x: -Math.sin(dir * Math.PI / 180), z: Math.cos(dir * Math.PI / 180) };          // (windVector: the way it blows)
    V.set(1, 0, 0).applyQuaternion(F.quaternion);
    flies.push(V.x * w.x + V.z * w.z);
  }
  say(flies.every((c) => c > 0.999), `the flag flies downwind (its free end along the wind: ${flies.map((c) => c.toFixed(3)).join(', ')})`);
  g.state.windMph = 0; g.animateFlags(performance.now()); const calm = g.flagUni.uWind.value;
  g.state.windMph = 25; g.animateFlags(performance.now()); const gale = g.flagUni.uWind.value;
  say(calm === 0 && gale === 1, `it hangs in a calm (${calm}) and flies straight out in a gale (${gale})`);
  const teeHas = g.PROP_TEE.map(([name, x, z]) => { let k = 0; g.scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && Math.abs(o.position.x - x) < 1e-6 && Math.abs(o.position.z - z) < 1e-6) k++; }); return `${name.slice(5)} ${k} parts`; });
  say(teeHas.every((t) => !/ 0 parts/.test(t)), `by the tee: ${teeHas.join(', ')}`);
  let bad = 0, n = 0, worst = '';
  const M = new g.THREE.Matrix4(), P0 = new g.THREE.Vector3();
  for (let hi = 0; hi < g.HOLES.length; hi++) {
    g.selectHole(hi); g.enterHole(); await sleep(20);
    const tm = g.holeTufts; if (!tm) { bad++; worst = `hole ${hi + 1}: none`; continue; }
    for (let i = 0; i < tm.count; i += 7) {
      tm.getMatrixAt(i, M); P0.setFromMatrixPosition(M); n++;
      const s = g.surfaceAt(P0.x, P0.z), h = g.hole;
      const near = h.bunkers.some((b) => g.inEllipse(b, P0.x, P0.z, 1.2) < 1) || h.water.some((w) => g.inEllipse(w, P0.x, P0.z, 1.1) < 1);
      if (!['light', 'heavy', 'fescue'].includes(s) || near) { bad++; worst = `hole ${hi + 1}: one on ${s}${near ? ' by sand or water' : ''}`; }
    }
  }
  say(bad === 0 && n > 3000, `${n} grass tufts checked over every hole, all in the rough or fescue and clear of sand and water${worst ? ` (${worst})` : ''}`);
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.length}`);
  return out.join('\n');
})()
