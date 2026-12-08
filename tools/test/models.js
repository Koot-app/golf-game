// MODELS (user request 2026-12-08: the golfer's parts and the trees from Blender, models/*.glb): the page loaded them
// and draws them. The golfer's head, chest, belly, hips, shoes and hands are the models' parts (not the old spheres and
// lathes); every hole's trees are pines, firs and broadleaves, each kind its own InstancedMesh, every tree an instance
// of its kind's, and only broadleaves use their own outline for a ball (the conifers keep the cone they were).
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
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.length}`);
  return out.join('\n');
})()
