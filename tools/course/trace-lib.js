// Shared by the course traces (t2-trace.js, t3-trace.js, t4-trace.js): turns a trace in screenshot pixels into a HOLES_Tn block
// and writes it into index.html between "const HOLES_Tn = [" and its "(end of HOLES_Tn ...)" line.
//
// A hole in a trace (pixels of the 923 x 2000 screenshot as displayed, except sizes given in yards):
//   yds, par, hcp, desc, ob, wind [mph, from], stimp, halfWidth, firstCut   as in HOLES
//   ref       the app's own aiming line (tee -> targets -> green): its length IS the scorecard yardage `yds`, which
//             sets the scale
//   back      yards the tee is moved straight back from the traced one (a longer set of tees)
//   path      the centre line, down the middle of the fairway
//   stations  [point on the line, left px, right px]: the fairway's half-widths there, square to the line
//   lightTo   [point on the line, left yds, right yds]: the first cut reaches at least this far from the line there
//             (yards, not scaled), between the first and last: the fairway narrows inside a corridor that doesn't
//   gaps      [[from point, to point], ...]: no fairway between them
//   green     { c, rx, rz, rot, shape }; pinOff [x, z] yards from its centre (+z = toward the tee)
//   surface   the greenSurface, as source text
//   bunkers   [{ c, rx, rz, rot, type, depth, note }]; a greenside bunker that wraps round the green: { arc: [from,
//             to], rx: rz: its half-width (yds), rot: 0, type: 'bunker', depth, fall } (no c: it goes round the green's
//             middle, from bearing `from` to `to` in degrees, 0 = straight up the screenshot, + = clockwise; the game
//             sets its radius so a collar clears the green: seatGreensideBunkers). fall: the collar falls into the sand
//             by this share of the depth, in place of a lip (a ball off the green runs in). low: true: a greenside
//             bunker down on the skirt's ground below the green, not on the green's level complex (terrain.skirt)
//   water / groves / fescue / heavyRough   [{ c, rx, rz, rot }];  trees [{ c, h }] single trees, h metres tall
//             (a tree may give r, its canopy's radius in metres, in place of 0.3 x h: a tall slender one; and
//             at: [x, z] yards from the tee, +x right and -z up the hole, in place of c: what teeWall() makes)
//   teeAim    [lo, hi] degrees: from the tee the aim the game offers stays between these bearings (0 = straight up
//             the screenshot, negative = left): a tee shut in by trees with one gap, teeWall()
//   tallTrees [{ c, rx, rz, rot, k }]: the trees in that ellipse k times as tall (no wider)
//   treeGap   metres between the first cut and the tree line (default 7)
//   lanes     [{ pts: [point, ...], w }]: a second route to the green, fairway w yards either side of its line
//             (rough: true: open light rough in place of fairway, the out of bounds as far past it; w may be a list,
//             one half-width for each point: the lane's width changes along it; level: true: the rough's bank at the
//             sides of the hole starts at this lane's first cut, not under it)
//   terrain   the hole's ground (makeTerrain's def.terrain): { tee: [m, yds], rise: [yds, m], profile: [[f, m], ...],
//             cant: [slope, f0, f1], roll: m, table: m, skirt: [[deg, m, yds], ...] } (makeTerrain explains them)
const fs = require('fs'), path = require('path');
// green outlines: radius x (1 + sum amp*cos(k*theta - phase)); theta from the green's own +x (0 right, 90 the far side)
const kidney = (at, a2 = 0.08, a3 = 0.09) => [[2, -a2, (2 * at + 720) % 360], [3, -a3, (3 * at + 1080) % 360]];   // a bite out of the edge at `at` degrees
const egg = (at, a = 0.1) => [[1, -a, (at + 360) % 360], [3, a, (3 * at + 1080) % 360]];                           // the narrow end at `at`
const peanut = (a = 0.24) => [[2, -a, 0]];                                                                          // a waist across the middle
const len = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
const n1 = (v) => { const r = Math.round(v * 2) / 2; return Object.is(r, -0) ? 0 : r; }, n0 = (v) => { const r = Math.round(v); return Object.is(r, -0) ? 0 : r; };
const shapeStr = (sh) => `[${sh.map(([k, a, ph]) => `[${k}, ${a}, ${n0(ph)}]`).join(', ')}]`;
const inShape = (g, x, z) => {                               // inEllipse with the shape, in yards (the pin check)
  const X = x, Y = -z, c = Math.cos(g.rot), s = Math.sin(g.rot), u = (X * c + Y * s) / g.rx, v = (-X * s + Y * c) / g.rz, th = Math.atan2(v, u);
  let R = 1; for (const [k, a, ph] of g.shape) R += a * Math.cos(k * th - ph * Math.PI / 180);
  return (u * u + v * v) / (R * R);
};
// A tee shut in by trees, with one gap to play through (Cedar Hollow's 2nd, user request 2026-12-05: "very tall trees
// you can't go over lining the tee box, so you have to shoot between these two trees, and it's quite narrow"). A
// horseshoe round the front of the tee, in two rings: an outer ring of very tall slender trees, which a wood, a hybrid
// or a long iron is still far below when it gets there, and an inner ring of small ones, whose canopies fill the space
// under the tall ones' (a tree's canopy starts 28% of the way up: without them a low ball flies through between the
// trunks). Neighbours' canopies overlap; the gap is `half` degrees either side of the bearing `deg`, measured to the
// canopies' edges, and the two tall trees beside it are the gateposts. Returns `trees` entries (at: yards from the tee).
//   deg, half   the gap: its middle's bearing (0 = straight up the screenshot, negative = left) and its half-width
//   span        how far round each side the wall runs, degrees from the gap's middle
//   tall, low   { d: metres from the tee, h: [from, to] metres tall, r: the canopy's radius in metres }
// (a cone's canopy narrows to its tip, so two neighbours leave a notch between their tops: with the centres 1.2 radii
//  apart it opens 57% of the way up, 17-19 m above the ground for these, higher than a 6 iron hit High 2 is by then.
//  At 1.4 radii and 5.5 m a 6 iron at full power got through one; tools/test/tee-wall.js)
function teeWall({ deg, half, span = 100, tall = { d: 33, h: [30, 34], r: 6 }, low = { d: 26, h: [10, 12], r: 3.2 } }) {
  const YD = 0.9144, D = Math.PI / 180, out = [], frac = (v) => v - Math.floor(v), rnd = (i, k) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
  [tall, low].forEach((ring, ri) => {
    const first = half + Math.asin(ring.r / ring.d) / D, step = 2 * Math.asin(0.6 * ring.r / ring.d) / D;      // (centres 1.2 radii apart)
    for (const side of [-1, 1]) for (let a = first, i = 0; a <= span; a += step, i++) {
      const post = i === 0, k = i * 2 + (side > 0 ? 1 : 0) + ri * 50;
      const d = ring.d + (post ? 0 : (rnd(k, 1) - 0.5) * 1.6), b = (deg + side * a) * D;                       // (the rest stand a little in or out)
      const h = post && ri === 0 ? ring.h[1] : ring.h[0] + (ring.h[1] - ring.h[0]) * rnd(k, 2);                // (the gateposts the tallest)
      out.push({ at: [Math.round(d * Math.sin(b) / YD * 10) / 10, Math.round(-d * Math.cos(b) / YD * 10) / 10], h: Math.round(h * 2) / 2, r: ring.r });
    }
  });
  return out;
}
// opts.width: every fairway half-width x this (a course set up tighter than it was traced)
function build(name, H, opts = {}) {
  const W = opts.width || 1;
  const order = H.map((h, i) => [h.hcp, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);          // handicap 1..17 -> stroke index 1..9
  const I = '        ', out = [];
  H.forEach((h, i) => {
    const s = h.yds / len(h.ref);
    let [tx, ty] = h.path[0], pts = h.path;
    if (h.back) {                                            // the tee straight back, on the line of the first leg
      const [bx, by] = h.path[1], d = Math.hypot(tx - bx, ty - by), k = h.back / s / d;
      tx += (tx - bx) * k; ty += (ty - by) * k; pts = [[tx, ty], ...h.path.slice(1)];
    }
    const P = (p) => [n0((p[0] - tx) * s), n0((p[1] - ty) * s)], g = P(h.green.c);
    if (inShape(h.green, h.pinOff[0], h.pinOff[1]) > 0.55) throw new Error(`hole ${i + 1}: the pin is too near the green's edge (${inShape(h.green, h.pinOff[0], h.pinOff[1]).toFixed(2)})`);
    const el = (o) => { const c = P(o.c); return `{ x: ${c[0]}, z: ${c[1]}, rx: ${o.rx}, rz: ${o.rz}${o.rot ? `, rot: ${o.rot}` : ''} }`; };
    const L = [];
    L.push(`${I}{`);
    L.push(`${I}  name: 'Hole ${i + 1}', par: ${h.par}, si: ${order.indexOf(i) + 1}, desc: '${h.desc}', ob: ${h.ob}, wind: { mph: ${h.wind[0]}, from: ${h.wind[1]} }, stimp: ${h.stimp},`);
    L.push(`${I}  path: [${pts.map((p) => `[${P(p).join(', ')}]`).join(', ')}],          // ${n0(len(pts) * s)} yds along the fairway, ${n0(Math.hypot(h.green.c[0] - tx, h.green.c[1] - ty) * s)} from tee to green`);
    L.push(`${I}  halfWidth: ${W === 1 ? h.halfWidth : n1(h.halfWidth * W)}, firstCut: ${h.firstCut},${h.treeGap !== undefined ? ` treeGap: ${h.treeGap},` : ''}`);
    L.push(`${I}  fairway: [${h.stations.map(([p, l, r]) => `[${P(p).join(', ')}, ${n1(l * s * W)}, ${n1(r * s * W)}]`).join(', ')}],`);
    if (h.lightTo) L.push(`${I}  lightTo: [${h.lightTo.map(([p, l, r]) => `[${P(p).join(', ')}, ${l}, ${r}]`).join(', ')}],`);
    if (h.gaps) L.push(`${I}  fairwayGaps: [${h.gaps.map(([a, b]) => `[[${P(a).join(', ')}], [${P(b).join(', ')}]]`).join(', ')}],`);
    if (h.lanes) L.push(`${I}  lanes: [${h.lanes.map((l) => `{ pts: [${l.pts.map((p) => `[${P(p).join(', ')}]`).join(', ')}], w: ${Array.isArray(l.w) ? `[${l.w.join(', ')}]` : l.w}${l.rough ? ', rough: true' : ''}${l.level ? ', level: true' : ''} }`).join(', ')}],${h.lanes[0].note ? `        // ${h.lanes.map((l) => l.note).join('; ')}` : ''}`);
    const arr = (v) => (Array.isArray(v) ? `[${v.map(arr).join(', ')}]` : v);
    if (h.teeAim) L.push(`${I}  teeAim: [${h.teeAim.join(', ')}],        // from the tee the aim offered stays inside the gap in the trees`);
    if (h.terrain) L.push(`${I}  terrain: { ${Object.entries(h.terrain).filter(([k]) => k !== 'note').map(([k, v]) => `${k}: ${arr(v)}`).join(', ')} },${h.terrain.note ? `        // ${h.terrain.note}` : ''}`);
    L.push(`${I}  green: { x: ${g[0]}, z: ${g[1]}, rx: ${h.green.rx}, rz: ${h.green.rz}, rot: ${h.green.rot}, shape: ${shapeStr(h.green.shape)} }, pin: [${g[0] + h.pinOff[0]}, ${g[1] + h.pinOff[1]}],`);
    L.push(`${I}  greenSurface: ${h.surface},`);
    L.push(`${I}  bunkers: [`);
    for (const b of h.bunkers) {
      // (an arc bunker, arc: [from, to] bearings round the green, at its middle; fall: the collar falling into it)
      const c = b.arc ? g : P(b.c), more = `${b.arc ? `, arc: { a0: ${b.arc[0]}, a1: ${b.arc[1]} }` : ''}${b.fall ? `, fall: ${b.fall}` : ''}${b.low ? ', low: true' : ''}`;
      L.push(`${I}    { x: ${c[0]}, z: ${c[1]}, rx: ${b.rx}, rz: ${b.rz}, rot: ${b.rot}, type: '${b.type}', depth: ${b.depth}${more} },        // ${b.note}`);
    }
    L.push(`${I}  ],`);
    L.push(`${I}  hardpan: [], water: [${(h.water || []).map(el).join(', ')}],${h.groves ? ` groves: [${h.groves.map(el).join(', ')}],` : ''}`
      + `${h.fescue ? ` fescue: [${h.fescue.map(el).join(', ')}],` : ''}${h.heavyRough ? ` heavyRough: [${h.heavyRough.map(el).join(', ')}],` : ''}${h.trees ? ` trees: [${h.trees.map((t) => { const c = t.at || P(t.c); return `{ x: ${c[0]}, z: ${c[1]}, h: ${t.h}${t.r ? `, r: ${t.r}` : ''} }`; }).join(', ')}],` : ''}`
      + `${h.tallTrees ? ` tallTrees: [${h.tallTrees.map((t) => el(t).replace(/ }$/, `, k: ${t.k} }`)).join(', ')}],` : ''}`);
    L.push(`${I}},`);
    out.push(L.join('\n'));
    console.error(`hole ${i + 1}: ${s.toFixed(4)} yd/px · line ${n0(len(pts) * s)} yds · tee to green ${n0(Math.hypot(h.green.c[0] - tx, h.green.c[1] - ty) * s)}`);
  });
  const start = `      const ${name} = [`, endLine = `      // (end of ${name}: generated by tools/course)`;
  const block = `${start}\n${out.join('\n')}\n      ];\n${endLine}`;
  if (process.argv.includes('--print')) { console.log(block); return; }
  const file = path.join(__dirname, '..', '..', 'index.html'), src = fs.readFileSync(file, 'utf8');
  const a = src.indexOf(start), b = src.indexOf(endLine);
  if (a < 0 || b < a) throw new Error(`markers for ${name} not found in index.html`);
  fs.writeFileSync(file, src.slice(0, a) + block.replace(/\n/g, src.includes('\r\n') ? '\r\n' : '\n') + src.slice(b + endLine.length));
  console.error(`${name} written to index.html`);
}
module.exports = { kidney, egg, peanut, build, teeWall };
