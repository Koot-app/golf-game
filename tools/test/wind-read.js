// WIND READ (user request, 2026-12-01): Perception reads the wind's strength as a band, as it reads a lie or a green.
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" windread @tools/test/wind-read.js "window.__per=3" windread
// 1. For Perception 1/3/5/8/10 and winds of 4/10/15/25 mph, over 400 holes (seeds): the band's typical width, how far its
//    middle sits from the truth, and that the truth is always inside it (it must be: the read blurs, it doesn't lie).
// 2. A hole at __per (default 3) in a 15 mph wind: what the dial, the top bar and the caddie tips say, and a screenshot.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 80 && !window.__golf; i++) await sleep(200);
  const g = window.__golf, st = g.state, out = [], $ = (id) => document.getElementById(id);
  const per0 = st.perception;
  let bad = 0;
  for (const per of [1, 3, 5, 8, 10]) {
    st.perception = per;
    const cells = [4, 10, 15, 25].map((mph) => {
      let w = 0, off = 0, exact = 0; const eg = [];
      for (let k = 0; k < 400; k++) {
        const r = g.windRead(mph, (k * 37) % 360, k);
        if (!(r.lo <= mph && mph <= r.hi)) bad++;
        w += r.hi - r.lo; off += Math.abs(r.mid - mph); if (r.exact) exact++;
        if (k < 3) eg.push(r.txt);
      }
      return `${mph} mph: ${eg.join(', ')} · avg width ${(w / 400).toFixed(1)} · middle off ${(off / 400).toFixed(1)} · exact ${Math.round(exact / 4)}%`;
    });
    out.push(`Perception ${per}: ${cells.join('  |  ')}`);
  }
  out.push(bad ? `FAIL: the truth was outside the band ${bad} times` : 'ok: the truth is always inside the band');
  // the same hole, wind and session read the same every time (no averaging it out shot after shot)
  st.perception = 3;
  const a = g.windRead(15, 40, 2).txt, b = g.windRead(15, 40, 2).txt;
  out.push(a === b ? `ok: stable for a hole (${a})` : `FAIL: the read changed (${a} vs ${b})`);
  // on a hole
  st.perception = window.__per || 3;
  if (g.setCourse) g.setCourse(window.__tier || 2);
  g.selectHole(window.__hole || 0); g.enterHole(); await sleep(800);
  st.windMph = 15; st.windDir = 30; await sleep(1500);
  out.push(`on hole ${(window.__hole || 0) + 1}, Perception ${st.perception}, true wind 15 mph: dial "${$('wdMph').textContent} mph · ${$('wdWords').textContent} · ${$('wdLevel').textContent}" · top bar "${$('tbWind') ? $('tbWind').textContent : '—'}" · windRead ${g.windRead().txt}`);
  return out.join('\n');           // (Perception left at __per for the screenshot; it was ${per0})
})()
