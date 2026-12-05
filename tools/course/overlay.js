// A trace drawn over the screenshot it was traced from, to audit it by eye: the centre line, the fairway's edges at
// the stations (as traced, before the course's width factor), the green's outline and pin, the bunkers, water, fescue,
// groves, single trees, lanes and the out-of-bounds lines. Writes a probe script; the dev server serves the screenshots
// (tools/course/shots/, git-ignored: they are not in the repo).
//   node tools/course/overlay.js t4 | Out-File -Encoding utf8 overlay-t4.js      (anywhere outside the repo)
//   $env:PROBE_SIZE = "923x2000"; node tools/test/probe.js "http://127.0.0.1:8090/?nohome&oh=0" overlay-1 "@overlay-t4.js"
//   $env:PROBE_SIZE = "1000x1000"; node tools/test/probe.js "http://127.0.0.1:8090/?nohome&oh=0&ox=455&oy=420&ow=300" green-1 "@overlay-t4.js"
// (the shots land in tools/test/out/, git-ignored too)
// URL parameters: oh = hole index (0-8); ox, oy, ow = centre and width (screenshot px) of the part to show, zoomed to
// the window (default: the whole screenshot); bare = 1 leaves the trace off (the screenshot alone, same framing);
// og = 1 shows the green close-up (shots/<course>/g<n>.jpg) instead, alone: its scale is its own.
// The screenshot for hole i is shots/<course>/h<first + i>.jpg (first: the real hole number of the game's hole 1).
const fs = require('fs'), path = require('path');
const course = process.argv[2] || 't4', FIRST = { t4: 10 }[course] || 1;
// (the out-of-bounds line is drawn where the game plays it: the trace's ob times the course's TIERS obMult. Drawn at the
// trace's own figure it sat a quarter too wide on Blackwater, and sand that lay beyond the stakes looked in bounds)
const OB_MULT = { t3: 0.8, t4: 0.8 }[course] || 1;
const lib = require('./trace-lib');
let H = null;
const src = fs.readFileSync(path.join(__dirname, `${course}-trace.js`), 'utf8');
new Function('require', 'process', src)((m) => (m === './trace-lib' ? { ...lib, build: (name, holes) => { H = holes; } } : require(m)), { argv: [] });
const len = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
const holes = H.map((h, i) => ({ ...h, ob: h.ob * OB_MULT, s: h.yds / len(h.ref), img: `/tools/course/shots/${course}/h${String(FIRST + i).padStart(2, '0')}.jpg`, gimg: `/tools/course/shots/${course}/g${String(FIRST + i).padStart(2, '0')}.jpg` }));
process.stdout.write(`(async () => {
  const HOLES = ${JSON.stringify(holes)};
  const q = new URLSearchParams(location.search), h = HOLES[Number(q.get('oh') || 0)], og = q.get('og'), bare = q.get('bare') || og;
  const cv = document.createElement('canvas'); cv.width = innerWidth; cv.height = innerHeight; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:999999;background:#000';
  document.body.appendChild(cv);
  const c = cv.getContext('2d'), img = new Image();
  c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
  await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('no screenshot at ' + img.src)); img.src = og ? h.gimg : h.img; });
  const IW = 923, IH = IW * img.height / img.width;                  // the trace's pixels: the screenshot 923 wide
  const ow = Number(q.get('ow') || 0), k = ow ? cv.width / ow : Math.min(cv.width / IW, cv.height / IH);
  const ox = ow ? Number(q.get('ox')) : IW / 2, oy = ow ? Number(q.get('oy')) : IH / 2;
  c.translate(cv.width / 2, cv.height / 2); c.scale(k, k); c.translate(-ox, -oy);
  c.drawImage(img, 0, 0, IW, IH);
  if (bare) return 'bare';
  const s = h.s, px = (yd) => yd / s, lw = (w) => { c.lineWidth = w / k; };
  const line = (pts, col, w = 2, dash = null) => { c.strokeStyle = col; lw(w); c.setLineDash(dash ? dash.map((d) => d / k) : []); c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.setLineDash([]); };
  // an ellipse as the game has it: rot anticlockwise on the screen, radii in yards; shape = the green's outline terms
  const ell = (o, col, w = 2, shape = null, dash = null) => {
    const pts = [], cs = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0);
    for (let a = 0; a <= 360; a += 4) {
      const th = a * Math.PI / 180; let R = 1; if (shape) for (const [kk, amp, ph] of shape) R += amp * Math.cos(kk * th - ph * Math.PI / 180);
      const u = px(o.rx) * R * Math.cos(th), v = px(o.rz) * R * Math.sin(th);
      pts.push([o.c[0] + u * cs - v * sn, o.c[1] - (u * sn + v * cs)]);
    }
    line(pts, col, w, dash);
  };
  // the tee (moved back along the first leg) and the centre line
  let P = h.path.map((p) => p.slice());
  if (h.back) { const [tx, ty] = P[0], [bx, by] = P[1], d = Math.hypot(tx - bx, ty - by), kk = h.back / s / d; P[0] = [tx + (tx - bx) * kk, ty + (ty - by) * kk]; }
  const tangentAt = (p) => { let best = 0, bd = Infinity; for (let i = 0; i < P.length; i++) { const d = Math.hypot(P[i][0] - p[0], P[i][1] - p[1]); if (d < bd) { bd = d; best = i; } } const a = P[Math.max(0, best - 1)], b = P[Math.min(P.length - 1, best + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  line(h.ref, 'rgba(255,255,255,.55)', 1, [6, 6]);
  line(P, '#ffffff', 1.5);
  // (left / right of the way the hole runs: the tangent t, left = t turned anticlockwise on the screen)
  const edge = (side) => h.stations.map(([p, l, r]) => { const [tx, ty] = tangentAt(p), w = side < 0 ? l : r; return [p[0] + side * (-ty) * w, p[1] + side * tx * w]; });
  line(edge(-1), '#ffe14a', 1.5); line(edge(1), '#ffe14a', 1.5);
  for (const [p] of h.stations) { c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(p[0], p[1], 2.5 / k, 0, 7); c.fill(); }
  if (h.gaps) for (const g of h.gaps) line(g, '#ff5ad1', 3, [4, 4]);
  for (const side of [-1, 1]) line(P.map((p) => { const [tx, ty] = tangentAt(p); return [p[0] + side * (-ty) * px(h.ob), p[1] + side * tx * px(h.ob)]; }), '#ff4040', 1, [8, 6]);
  for (const l of h.lanes || []) {
    line(l.pts, '#ffe14a', 1.5, [3, 3]);
    // (a lane with a width for each point: its two edges, as the game has them)
    if (Array.isArray(l.w)) for (const side of [-1, 1]) line(l.pts.map((p, i) => { const a = l.pts[Math.max(0, i - 1)], b = l.pts[Math.min(l.pts.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + side * -(b[1] - a[1]) / d * px(l.w[i]), p[1] + side * (b[0] - a[0]) / d * px(l.w[i])]; }), '#ffe14a', 1.5);
  }
  for (const w of h.water || []) ell(w, '#35b6ff', 2);
  for (const f of h.fescue || []) ell(f, '#ff5ad1', 1.5, null, [5, 4]);
  for (const g of h.groves || []) ell(g, '#39ff6a', 1.5, null, [5, 4]);
  for (const t of h.trees || []) { c.strokeStyle = '#39ff6a'; lw(2); c.beginPath(); c.arc(t.c[0], t.c[1], px(4), 0, 7); c.stroke(); }
  for (const b of h.bunkers) ell(b, b.type === 'fbunker' ? '#ffa23a' : '#ff7a1a', 2);
  ell(h.green, '#33fff0', 2, h.green.shape);
  const pin = [h.green.c[0] + px(h.pinOff[0]), h.green.c[1] + px(h.pinOff[1])];
  c.fillStyle = '#ff2020'; c.beginPath(); c.arc(pin[0], pin[1], 3 / k, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(P[0][0], P[0][1], 3 / k, 0, 7); c.fill();
  // a 50-yard scale bar, bottom left of the view
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fff'; c.fillRect(20, cv.height - 24, px(50) * k, 4); c.font = 'bold 14px sans-serif'; c.fillText('50 yds', 20, cv.height - 30);
  return 'hole ' + (Number(q.get('oh') || 0) + 1) + ': ' + s.toFixed(4) + ' yd/px';
})()
`);
