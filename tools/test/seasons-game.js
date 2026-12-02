// SEASONS, in the game (user request, 2026-12-02): the clubhouse says when the next season starts; when it begins the
// career starts over (the server's for a profile, here for one on this PC only), the game says so once, and the trophy
// room lists the past season. Needs a dev server with a throwaway admin password, and that password:
//   node -e "const c=require('crypto'),s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync('pw-test',s,32).toString('hex'))"
//   (PowerShell) $env:GOLF_ADMIN_KEETO='<that>'; node tools/test/devserver.js 8095
//   node tools/test/probe.js http://127.0.0.1:8095/ shot.png @tools/test/seasons-game.js "window.__APW='pw-test'" seasons
// (a fresh server each run: it leaves the season moved on.) Ends on the clubhouse lobby, with the season line.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id);
  for (let i = 0; i < 50 && !window.__golf; i++) await sleep(200);
  localStorage.clear(); window.confirm = () => true;
  const g = window.__golf, out = [];
  const say = (ok, t) => out.push(`${(ok ? 'ok' : 'FAIL').padEnd(5)} ${t}`);
  const api = async (body, tok) => { const r = await fetch('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: JSON.stringify(body) }); let d = {}; try { d = await r.json(); } catch { } return { status: r.status, data: d }; };
  let toasts = [];
  new MutationObserver(() => { const t = document.querySelector('#toast, .toast'); if (t && t.textContent && toasts[toasts.length - 1] !== t.textContent) toasts.push(t.textContent); }).observe(document.body, { subtree: true, childList: true, characterData: true });
  // a profile, in season 1, a good way into its career
  const A = 'Sa' + (Date.now() % 100000);
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=new]').click(); await sleep(100);
  $('chName').value = A; $('siPw').value = 'testpass1'; $('chCreate').click(); await sleep(1500);
  if (!g.session) return `sign-up failed: ${$('chErr').textContent}`;
  say(g.career.season === 1 && g.season && g.season.no === 1, `a new profile's career is season ${g.career.season}`);
  Object.assign(g.career, { cash: 3000, tierMax: 2, tier: 2 }); g.careerSave(); await sleep(2000);
  say(!g.sync.dirty, 'saved to the server');
  await g.loadRecords(true); await sleep(300);
  say(/Season 1/.test($('chSeason').textContent) && /Season 2 starts .*2027.*every career starts over/.test($('chSeason').textContent), `the clubhouse: "${$('chSeason').textContent}"`);
  // the admin starts season 2 now
  const adm = await api({ action: 'login', name: 'keeto', password: window.__APW });
  if (adm.status !== 200) return `the admin can't sign in (${adm.status}): start the dev server with GOLF_ADMIN_KEETO and pass __APW`;
  const s2 = await api({ action: 'season', next: Date.now() - 1000 }, adm.data.token);
  say(s2.data.season && s2.data.season.no === 2, `the admin starts season 2 (${s2.status})`);
  // the game hears of it (the records it fetches with the clubhouse, or the minute's ping) and loads the new career
  toasts = [];
  await g.loadRecords(true); await sleep(1800);
  const c = g.career, p = (c.past || [])[0] || {};
  say(c.season === 2 && c.cash === 150 && c.tierMax === 1 && c.tier === 1, `the career started over: season ${c.season}, $${c.cash}, circuit ${c.tierMax}`);
  say(p.season === 1 && p.cash === 3000 && p.tierMax === 2, `season 1 in its past: $${p.cash}, circuit ${p.tierMax}`);
  const st = toasts.find((t) => /Season 2 has begun/.test(t)) || '';
  say(/starts over/.test(st) && /season 1: Cedar Hollow Golf Club, finished with \$3,000/.test(st), `the notice: "${st.replace(/\n/g, ' / ')}"`);
  say(/Season 2 has begun/.test($('chMsg').textContent), 'and the clubhouse message');
  say(/Season 2/.test($('chSeason').textContent) && !/starts/.test($('chSeason').textContent), `the season line: "${$('chSeason').textContent}"`);
  toasts = []; g.noticeSeason(); await sleep(200);
  say(!toasts.some((t) => /Season 2 has begun/.test(t)) && g.career.seasonSeen === 2, 'said once');
  // the trophy room's past seasons
  document.querySelector('#chSpots [data-go=trophy], .ch-menu [data-go=trophy]').click(); await sleep(400);
  const tr = $('trList').textContent;
  say(/Past seasons/.test(tr) && /Season 1.*Cedar Hollow Golf Club, finished with \$3,000/.test(tr), `the trophy room: "${(tr.match(/Past seasons.*?\$3,000/) || [''])[0]}"`);
  // the server agrees, and a save of the old career can't come back
  const ld = await api({ action: 'load' }, g.session.token);
  say(ld.data.career.season === 2 && ld.data.career.cash === 150, `the server's copy: season ${ld.data.career.season}, $${ld.data.career.cash}`);
  // a career on this PC only starts over too, when the game learns of the new season
  g.career.season = 2; document.getElementById('chSwitch').click(); await sleep(600);
  $('hmGuest').click(); await sleep(150); document.querySelector('[data-h=career]').click(); await sleep(200);
  document.querySelector('#siTabs [data-si=local]').click(); await sleep(100);
  $('chName').value = 'LOCAL'; $('chCreate').click(); await sleep(500);
  say(!g.session && g.career && g.career.name === 'LOCAL' && g.career.season === 2, `a new career on this PC only is season ${g.career && g.career.season}`);
  Object.assign(g.career, { season: 1, cash: 777, tierMax: 3 }); delete g.career.seasonSeen; g.careerSave();
  toasts = [];
  g.checkSeason(); await sleep(400);
  say(g.career.season === 2 && g.career.cash === 150 && g.career.past.length === 1 && g.career.past[0].cash === 777, `last season's, on this PC: started over ($${g.career.cash}, past $${g.career.past[0] && g.career.past[0].cash})`);
  say(toasts.some((t) => /Season 2 has begun/.test(t) && /Hawthorne/.test(t)), 'and told');
  return out.join('\n');
})()
