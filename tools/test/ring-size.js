// THE RING BY THE CLUB (user request 2026-12-07: "scale the ring size for how forgiving the club is. For the full swing
// clubs. But I just want it marginally"). A full swing's ring is TUNE.contactFree × the club's ringK, from its
// forgiveness (the pro shop's Forgiveness number) held to ringMin–ringMax; chips and putts are as they were. Checks
// every model's size, a club with no model, the contact penalty at a miss between two sizes, chips, the telemetry's
// "ring widths", and a career bag (the starter set, then max-forgiveness irons).
//   node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - @tools/test/ring-size.js "''" ring-size
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, T = g.TUNE, out = [], ok = (c, m) => out.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const pc = (k) => `${k >= 1 ? '+' : ''}${((k - 1) * 100).toFixed(1)}%`;
  // every model's ring, by kind (in its kind's test slot)
  const slot = { driver: 0, wood: 1, iron: 7, wedge: 12 }, ks = {};
  for (const [id, m] of Object.entries(g.CLUB_MODELS)) {
    const k = g.modelMods(m, slot[m.kind]).ringK;
    (ks[m.kind] = ks[m.kind] || []).push([id, k, g.shopStats ? g.shopStats(id).forgive : 0]);
  }
  for (const [kind, list] of Object.entries(ks)) {
    list.sort((a, b) => a[1] - b[1]);
    out.push(`  ${kind}: ${list.map(([id, k]) => `${id} ${pc(k)}`).join(' · ')}`);
  }
  const all = Object.values(ks).flat();
  ok(all.every(([, k]) => k >= T.ringMin && k <= T.ringMax), `every model's ring between ${pc(T.ringMin)} and ${pc(T.ringMax)}`);
  ok(all.every(([, , f], i, a) => a.every(([, k2, f2]) => (f2 > f + 0.01) <= (k2 >= a[i][1] - 1e-9))), 'a more forgiving club never has a smaller ring');
  const K = (id) => all.find(([x]) => x === id)[1];
  ok(K('i-qimax') > 1.1 && K('i-wmb') < 0.99 && K('d-g440k') > K('d-xr16') && K('w-cb12') > K('w-vokey'), `the extremes: max-forgiveness irons ${pc(K('i-qimax'))}, blades ${pc(K('i-wmb'))}, drivers ${pc(K('d-xr16'))} to ${pc(K('d-g440k'))}`);
  ok(Math.max(...all.map(([, k]) => k)) <= 1.12 + 1e-9 && Math.min(...all.map(([, k]) => k)) >= 0.94 - 1e-9, 'marginal: at most +12%, at least −6%');
  // a club with no model, and a chip
  ok(g.ringOf(g.BASE_CLUBS[7]) === T.contactFree && g.ringOf({ ringK: 1.1 }, true) === T.contactFree, `no model: the old ring (${T.contactFree}); a chip: the old ring whatever the club`);
  // the contact penalty: a miss just outside the old ring, inside the max-forgiveness iron's
  const C7 = { ...g.BASE_CLUBS[7] }, Q7 = { ...C7, ...g.modelMods(g.CLUB_MODELS['i-qimax'], 7) }, B7 = { ...C7, ...g.modelMods(g.CLUB_MODELS['i-wmb'], 7) };
  const su = { face: 0, ballPos: 0, stance: 0, traj: 0, spinCtl: 0 }, en = { lie: 'fairway', slope: 'flat', power: 5, dex: 5, composure: 5, badStreak: 0, teed: false };
  const cx = (club, miss) => g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss }, su, club, en, () => 0.5).cx.contact;
  const m = T.contactFree * 1.05;
  ok(cx(C7, m) > 0 && cx(Q7, m) === 0, `a miss of ${m.toFixed(4)}: the base 7 iron pays ${cx(C7, m).toFixed(3)}, the max-forgiveness 7 iron nothing`);
  ok(cx(B7, T.contactFree * 0.995) > 0 && cx(C7, T.contactFree * 0.995) === 0, `just inside the old ring: free for the base club, a blade pays ${cx(B7, T.contactFree * 0.995).toFixed(3)}`);
  ok(cx(C7, T.contactFull) === T.cxContact && cx(Q7, T.contactFull) === T.cxContact, 'the full penalty is still at the same distance');
  ok(g.computeImpact({ bs: 1, ds: 1, thetaMouse: 0, sigma: 0, lateSign: 1, vImpact: 1, vPeak: 1, miss: 0 }, su, Q7, en, () => 0.5).ring === g.ringOf(Q7), 'the shot carries its ring size');
  // a career: the starter set, then the max-forgiveness irons, on the range
  $('chName').value = 'RING' + (Date.now() % 1e4); g.createCareer(); await sleep(500);
  g.openClubhouse(); await sleep(300);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', bubbles: true })); await sleep(600);
  const C = g.career, iron = 7;
  g.setClub(iron); await sleep(100);
  const r0 = g.ringOf(g.CLUBS[iron]);
  for (const i of Object.keys(C.bag)) if (g.CLUB_MODELS[C.bag[i]] && g.CLUB_MODELS[C.bag[i]].kind === 'iron') C.bag[i] = 'i-qimax';
  g.applyCareerClubs(); g.renderBag(); await sleep(100);
  const r1 = g.ringOf(g.CLUBS[iron]);
  ok(Math.abs(r1 / T.contactFree - K('i-qimax')) < 1e-9 && r1 > r0, `in the bag: the starter 7 iron's ring ${pc(r0 / T.contactFree)}, the max-forgiveness set's ${pc(r1 / T.contactFree)}`);
  // the telemetry counts ring widths in this club's ring
  const tel = g.debugSwing({ back: 1, miss: 0 }); await sleep(300);
  out.push(`  (a scripted swing: miss ${tel && tel.sw ? tel.sw.miss.toFixed(4) : '?'}, ring ${tel && tel.res ? tel.res.ring.toFixed(4) : '?'}: "${$('tmPass').textContent}")`);
  ok(tel && tel.res && tel.res.ring === r1, 'a real swing is judged on the club\'s ring');
  out.push(`${out.filter((l) => l.startsWith('FAIL')).length} failed of ${out.filter((l) => /^(PASS|FAIL)/.test(l)).length}`);
  return out.join('\n');
})()
