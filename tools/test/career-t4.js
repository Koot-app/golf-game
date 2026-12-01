// THE TOUR (COURSE4_PLAN.md, stage 4): the fourth circuit, at Blackwater National. A new career sees it locked with its
// requirements; once they're met (reputation 320, a member at Hawthorne, a title won there, $25,000) it can be joined:
// the card is paid for, the Tour's clubhouse and rivals take over, a match is played on its course, the trophy room
// has a Tour card, and the Tour's championship has sixteen rivals while the other events keep their twelve.
// Full game only (the arcade has no career).
//   node tools/test/probe.js http://127.0.0.1:8090/ - @tools/test/career-t4.js 0 t4career
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true; const g = window.__golf, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  if (!document.body.classList.contains('home-on')) { g.openHome(); await sleep(300); }
  document.querySelector('[data-h=career]').click(); await sleep(300);
  $('chName').value = 'TOUR'; g.createCareer(); await sleep(500);
  const card = () => [...document.querySelectorAll('#chTiers .ch-tier')][3];
  say(/Tier 4/.test(card().textContent) && card().classList.contains('locked'), `a new career: tier 4 locked · "${card().querySelector('b').textContent}"`);
  say(card().querySelectorAll('li.no').length === 4 && !card().querySelector('[data-join]'), `its requirements: ${[...card().querySelectorAll('li')].map((l) => l.textContent).join(' | ')}`);
  // three of the four met: still no button
  Object.assign(g.career, { rep: 330, tierMax: 3, tier: 3, cash: 30000, titles: [] });
  g.renderTiers(); await sleep(50);
  say(!card().querySelector('[data-join]'), `rep 330, a member, $30,000 but no Hawthorne title: no Join button (${[...card().querySelectorAll('li.no')].map((l) => l.textContent).join(', ')})`);
  g.career.titles = [{ id: 'hawthorne', date: Date.now(), score: 34 }];
  g.renderTiers(); await sleep(50);
  const join = card().querySelector('[data-join="4"]');
  say(!!join, `with a Hawthorne title: "${join ? join.textContent : 'no button'}"`);
  join.click(); await sleep(400);
  say(g.career.tier === 4 && g.career.tierMax === 4 && g.career.cash === 5000, `joined: tier ${g.career.tier}, open to ${g.career.tierMax}, cash $${g.career.cash} · "${$('chMsg').textContent}"`);
  say($('chRoomName').textContent === g.CH_LOBBY[4], `the clubhouse: "${$('chRoomName').textContent}"`);
  say(/The Tour/.test($('chRank').textContent), `the rank line: "${$('chRank').textContent}"`);
  const tc = g.earnedList().find((t) => t.id === 'tourcard');
  say(!!tc && tc.got(g.career), `the trophy room: "${tc && tc.name}" earned`);
  // the Tour's rivals and its fee
  const riv = g.tierNpcs();
  say(riv.length === 4 && riv.every((n) => n.tier === 4), `rivals: ${riv.map((n) => `${n.first} "${n.nick}" ${n.last} (${n.skill >= 0 ? '+' : ''}${n.skill}/hole)`).join(', ')} · match fee $${g.MATCH.fee[4]}`);
  document.querySelector('#clubhouse .ch-menu [data-go=shop]').click(); await sleep(300);
  say($('chRoomName').textContent === g.CH_SHOP[4], `the pro shop: "${$('chRoomName').textContent}"`);
  g.openClubhouse(); await sleep(300);
  // a match on the Tour: its course
  document.querySelector('#clubhouse .ch-menu [data-go=match]').click(); await sleep(400);
  const pick = $('clubhouse').classList.contains('match');
  say(pick, `the match picker is open: rivals listed ${document.querySelectorAll('#clubhouse .cm-npc').length}`);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true })); await sleep(800);
  const intro = document.querySelector('#roundIntro .card-h span');
  if (document.getElementById('roundIntro').classList.contains('on')) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true })); await sleep(800); }
  say(!!g.round.match && g.round.match.tier === 4, `a match: ${g.round.match ? `vs ${g.round.match.npc}, tier ${g.round.match.tier}` : 'NOT STARTED'}${intro ? ` · preview "${intro.textContent}"` : ''}`);
  say(g.HOLES.map((h) => h.par).join(',') === '4,4,4,3,5,4,3,5,4' && /stand of trees/.test(g.HOLE.desc), `on its course: pars ${g.HOLES.map((h) => h.par).join(',')} · hole 1 "${g.HOLE.desc}" stimp ${g.HOLE.stimp} wind ${g.HOLE.wind.mph}`);
  // the invitationals' fields
  const T = (id) => g.TOURS.find((x) => x.id === id);
  say(g.tourField(T('blackwater')).length === 16 && g.tourField(T('hawthorne')).length === 12 && g.tourField(T('muniopen')).length === 12, `fields: Blackwater ${g.tourField(T('blackwater')).length}, Hawthorne ${g.tourField(T('hawthorne')).length}, Muni Open ${g.tourField(T('muniopen')).length}`);
  const st = g.tourStandings({ id: 'blackwater', tier: 4, no: 1, salt: 12345, holes: [] }, 9);
  say(st.length === 17, `a Blackwater Championship leaderboard after 9 holes: ${st.slice(0, 4).map((r) => `${r.name} ${r.toPar > 0 ? '+' : ''}${r.toPar || 'E'}`).join(', ')} … (${st.length} rows)`);
  return out.join('\n');
})()
