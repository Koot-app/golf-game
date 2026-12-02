// THE RIVAL'S SHOT COUNT READS LIKE YOURS (user report, 2026-12-02: "it counts what shot I'm on, and the NPC how many
// shots he's done"). The shot counter's "Shot" is the shot you're on; his used to be the shots he had taken, so with both
// lying 1 it read 2 for you and 1 for him. Checks: his plan always adds up to his score for the hole (every course,
// every score from 1 to par + 5, 30 matches); on the 1st tee both read shot 1; after his tee shot he's on shot 2 (as you
// are after yours); holed, "holed in" his score, which is the score the scorecard gets.
//   node tools/test/probe.js http://127.0.0.1:8090/ npccount @tools/test/npc-count.js 0 npccount
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=local]').click(); await sleep(100);
  $('chName').value = 'COUNT'; $('chCreate').click(); await sleep(500);
  g.career.cash = 1000; g.careerSave();
  g.openMatchPicker(); await sleep(400);
  g.teeOffMatch(); await sleep(800);
  $('riStart').click(); await sleep(2500);
  const m = g.career.match;
  if (!m || !g.round.match) return 'the match did not start';
  // 1. his plan adds up to his score, whatever it is
  let bad = [], tried = 0;
  for (let s = 0; s < 30; s++) {
    const mm = { ...m, salt: 1000 + s };
    for (let i = 0; i < 9; i++) for (let S = 1; S <= g.HOLES[i].par + 5; S++) {
      const p = g.npcPlan(mm, i, S); tried++;
      if (p.length !== S || !p[p.length - 1].holed || p.slice(0, -1).some((x) => x.holed)) bad.push(`${i + 1}:${S}→${p.length}`);
    }
  }
  say(!bad.length, `his strokes always add up to his score (${tried} plans${bad.length ? `; wrong: ${bad.slice(0, 6).join(' ')}` : ''})`);
  // 2. the counters on the 1st tee, and after his tee shot
  try { g.closeToss(); } catch { /* */ }
  await sleep(500);
  const read = () => ({ me: $('hbShot').textContent, meL: $('hbShotL').textContent, him: $('hbNpcN').textContent, himL: $('hbNpcL').textContent });
  let r0 = read();
  say(r0.me === '1' && r0.him === '1' && /shot$/.test(r0.himL), `on the 1st tee: you "${r0.meL} ${r0.me}", him "${r0.himL} ${r0.him}"`);
  g.npc.fast = true; g.npcTakeTurns();
  for (let k = 0; k < 60 && !(g.npc.k >= 1 && !g.npc.anim); k++) await sleep(100);
  await sleep(300);
  const r1 = read();
  say(g.npc.k === 1 && r1.him === '2', `after his tee shot he's on shot ${r1.him} (strokes taken ${g.npc.k}), you on shot ${r1.me}`);
  // 3. holed: what he took, and the scorecard gets the same
  g.hp.strokes = 4; g.hp.putts = 2; g.hp.pen = 0;
  const hurry = setInterval(() => { g.npc.fast = true; }, 50);
  g.finishHole();                                    // you're done: he plays out (fast), then the card
  for (let k = 0; k < 600 && !g.round.scores[0]; k++) await sleep(100);
  clearInterval(hurry);
  await sleep(400);
  const S = m.holes[0] && m.holes[0].npc, r2 = read();
  say(g.npc.holed && /holed in/.test(r2.himL) && r2.him === String(S), `holed: "${r2.himL} ${r2.him}"; the scorecard has ${S}; his plan was ${g.npc.plan.length} strokes`);
  return out.join('\n');
})()
