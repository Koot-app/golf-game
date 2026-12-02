// SEASONS, the server (user request, 2026-12-02): careers run in seasons, the admin page sets when the next one starts,
// and then every career starts over (the profile stays). Runs its own dev server on a spare port with a throwaway admin
// password (GOLF_ADMIN_KEETO), as admin-page.js does:
//   node tools/test/seasons.js
// Checks: season 1 until a date is set, with season 2 on 4 January 2027 by default; only the admin sets the date; a
// date already past starts the next season at once; then each career starts over the first time the server touches it
// (a load, a gift), with how its season finished in `past`; a save of last season's career is refused with the new
// one; the course records start empty; challenges from last season are called off with nothing paid; others see a
// player who hasn't been back as a new career; a round from last season can't set a record; a career brought from
// last season into a new profile starts over too.
const { spawn } = require('child_process'), crypto = require('crypto'), path = require('path');
const PORT = 8094, BASE = `http://127.0.0.1:${PORT}/api`, PW = 'test-admin-pw-' + crypto.randomBytes(4).toString('hex');
const salt = crypto.randomBytes(16).toString('hex'), hash = crypto.scryptSync(PW, salt, 32).toString('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${msg}`); if (!c) fails++; };
async function call(action, body = {}, token = null, api = 'profile') {
  const r = await fetch(`${BASE}/${api}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ action, ...body }) });
  let data = {}; try { data = await r.json(); } catch { /* */ }
  return { status: r.status, data };
}
const MUNI = [5, 3, 4, 4, 3, 5, 4, 3, 4];
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, 'devserver.js'), String(PORT)], { env: { ...process.env, GOLF_ADMIN_KEETO: `${salt}:${hash}` }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${PORT}/`); break; } catch { await sleep(100); } }
    // ---- season 1, with season 2 set for 4 January 2027 (midnight US Eastern) until the admin changes it
    let rs = await call('records');
    ok(rs.data.season && rs.data.season.no === 1 && rs.data.season.next === Date.UTC(2027, 0, 4, 5), `season 1 now; season 2 starts ${rs.data.season && new Date(rs.data.season.next).toISOString()}`);
    const big = (name) => ({ name, cash: 5000, tier: 3, tierMax: 3, rep: 90, seed: 4242, stats: { power: 6, dex: 5, composure: 5, perception: 5 }, trophies: ['t1', 't2'], pvpSeen: ['x1'],
      history: [{ npc: 'n1', net: 300, date: 1 }, { npc: 'n2', net: 200, date: 2 }], titles: [{ id: 'muni-champ', date: 3 }], rounds: [] });
    const A = await call('signup', { name: 'Ann', password: 'a', career: big('Ann') });
    const B = await call('signup', { name: 'Ben', password: 'b', career: big('Ben') });
    const C = await call('signup', { name: 'Cal', password: 'c', career: big('Cal') });
    const D = await call('signup', { name: 'Dee', password: 'd', career: big('Dee') });
    ok([A, B, C, D].every((x) => x.status === 200 && x.data.career.season === 1), `four players sign up in season 1 (${[A, B, C, D].map((x) => x.status).join(', ')})`);
    const ta = A.data.token, tb = B.data.token, tc = C.data.token, td = D.data.token;
    const rec = await call('record', { tier: 1, scores: MUNI }, ta);
    ok(rec.data.record, `Ann sets the muni record (${rec.data.rec && rec.data.rec.gross})`);
    // two challenges Ann → Ben: one waiting for an answer, one accepted (both entries held)
    const ch1 = await call('create', { to: 'ben', format: 'match', stake: 100, tier: 1 }, ta, 'challenge');
    const ch2 = await call('create', { to: 'ben', format: 'stroke', stake: 200, tier: 1 }, ta, 'challenge');
    const acc = await call('accept', { id: ch2.data.challenge && ch2.data.challenge.id }, tb, 'challenge');
    ok(ch1.status === 200 && ch2.status === 200 && acc.status === 200 && ch1.data.challenge.season === 1, `two challenges, one accepted (${ch1.status}, ${ch2.status}, ${acc.status})`);
    let la = await call('load', {}, ta);
    ok(la.data.career.cash === 4700 && la.data.career.escrow.length === 2, `Ann's entries held: cash ${la.data.career.cash}`);
    // ---- only the admin sets the date
    const adm = await call('login', { name: 'keeto', password: PW });
    ok(adm.status === 200 && adm.data.admin && adm.data.season && adm.data.season.no === 1, `the admin signs in (season ${adm.data.season && adm.data.season.no})`);
    const tk = adm.data.token;
    const n1 = await call('season', { next: Date.now() + 86400000 }, ta), n0 = await call('season', { next: Date.now() + 86400000 });
    ok(n1.status === 403 && n0.status === 401, `a member can't set it (${n1.status}); signed out can't (${n0.status})`);
    const bad = [await call('season', { next: 'soon' }, tk), await call('season', { next: Date.now() + 5 * 365 * 86400000 }, tk), await call('season', { next: -5 }, tk)];
    ok(bad.every((x) => x.status === 400), `bad dates refused (${bad.map((x) => x.status).join(', ')})`);
    const later = Date.now() + 10 * 86400000, s1 = await call('season', { next: later }, tk);
    rs = await call('records');
    ok(s1.status === 200 && rs.data.season.no === 1 && rs.data.season.next === later, `the admin moves season 2 to ${new Date(later).toISOString()}: everyone sees it`);
    const off = await call('season', { next: 0 }, tk);
    ok(off.status === 200 && off.data.season.next === 0, 'and can take the date off');
    // ---- season 2 starts now (a date already past)
    const s2 = await call('season', { next: Date.now() - 1000 }, tk);
    ok(s2.status === 200 && s2.data.season.no === 2 && s2.data.season.next === 0, `a date just past: season ${s2.data.season && s2.data.season.no} has begun`);
    // others see a player who hasn't been back as a new career (Ben, before he loads)
    const pl = await call('players', {}, ta), ben = (pl.data.players || []).find((p) => p.name === 'Ben');
    ok(ben && ben.cash === 150 && ben.tierMax === 1 && ben.handicap === null, `Ben in the friends list before he's back: $${ben && ben.cash}, circuit ${ben && ben.tierMax}`);
    const vis = await call('showcase', { name: 'Ben' }, ta);
    ok(vis.status === 200 && vis.data.player.tierMax === 1 && vis.data.player.trophies.length === 0, `his trophy room reads as a new career (${vis.data.player && vis.data.player.trophies.length} trophies)`);
    // Ann loads: her career starts over, with season 1 in `past`
    const verWas = la.data.ver;
    la = await call('load', {}, ta);
    const c = la.data.career, p = (c.past || [])[0] || {};
    ok(la.data.season.no === 2 && c.season === 2 && c.cash === 150 && c.tierMax === 1 && c.tier === 1 && c.rep === 0, `Ann's career started over: season ${c.season}, $${c.cash}, circuit ${c.tierMax}`);
    ok(c.stats.power === 2 && c.history.length === 0 && c.trophies.length === 0 && c.titles.length === 0 && c.escrow.length === 0 && c.match === null, 'stats 2, no history, trophies, titles, entries or match');
    ok(c.seed === 4242 && c.pvpSeen.includes('x1') && c.name === 'Ann', 'her look (seed), the results she has seen and her name kept');
    ok(p.season === 1 && p.cash === 4700 && p.tierMax === 3 && p.wins === 2 && p.trophies === 2 && p.titles === 1 && p.records.join() === '1', `season 1 in her past: ${JSON.stringify(p)}`);
    ok(la.data.ver === verWas + 1, `one write (ver ${verWas} → ${la.data.ver})`);
    // her PC saves last season's career: refused, with the new one
    const old = { ...big('Ann'), season: 1 };
    const sv = await call('save', { career: old, ver: la.data.ver }, ta);
    ok(sv.status === 409 && sv.data.career.season === 2 && sv.data.career.cash === 150, `a save of last season's career is refused (${sv.status}), with the new one ($${sv.data.career && sv.data.career.cash})`);
    // (one with no season at all, from a game page loaded before seasons: season 1, so refused too)
    const { season: _, ...noSeason } = old;
    const sv0 = await call('save', { career: noSeason, ver: la.data.ver }, ta);
    ok(sv0.status === 409, `a save with no season (an old page) is refused too (${sv0.status})`);
    const sv2 = await call('save', { career: { ...c, cash: 175 }, ver: la.data.ver }, ta);
    ok(sv2.status === 200, `a save of this season's career goes through (${sv2.status})`);
    // the course records start empty; the new season's go on their own plaque
    rs = await call('records');
    ok(rs.data.records[1] === null && rs.data.season.no === 2, `the muni plaque is empty in season 2 (${JSON.stringify(rs.data.records[1])})`);
    // Cal hasn't been back: his round from last season can't set a record, or pay a green fee
    const rc = await call('record', { tier: 1, scores: MUNI }, tc), gf = await call('greenfee', { tier: 1, amount: 10, match: 'm1-1' }, tc);
    ok(rc.status === 409 && gf.status === 409, `Cal's round from last season: no record (${rc.status}), no green fee (${gf.status})`);
    const ra = await call('record', { tier: 1, scores: MUNI.map((x) => x + 1) }, ta);
    ok(ra.data.record && ra.data.rec.gross === 44, `Ann sets season 2's muni record (${ra.data.rec && ra.data.rec.gross})`);
    // last season's challenges are called off, nothing paid or given back
    const lb = await call('list', {}, tb, 'challenge');
    const mine = (lb.data.challenges || []).filter((x) => [ch1.data.challenge.id, ch2.data.challenge.id].includes(x.id));
    ok(mine.length === 2 && mine.every((x) => x.status === 'closed' && x.result.kind === 'season'), `both challenges called off: ${mine.map((x) => `${x.status} "${x.result && x.result.line}"`).join(', ')}`);
    const lbb = await call('load', {}, tb), la2 = await call('load', {}, ta);
    ok(lbb.data.career.cash === 150 && la2.data.career.cash === 175, `nothing paid back: Ben $${lbb.data.career.cash}, Ann $${la2.data.career.cash}`);
    const acc2 = await call('accept', { id: ch1.data.challenge.id }, tb, 'challenge');
    ok(acc2.status === 400, `accepting one now is refused (${acc2.status} ${acc2.data.error})`);
    // a gift to Dee, who hasn't been back: her career starts over first, then the gift goes in
    const g = await call('gift', { name: 'Dee', amount: 50 }, tk), ld = await call('load', {}, td);
    ok(g.status === 200 && ld.data.career.cash === 200 && ld.data.career.past.length === 1 && ld.data.career.history.length === 1, `a gift to Dee lands in season 2: $${ld.data.career.cash}, past ${ld.data.career.past.length}`);
    // a new profile bringing last season's career (kept on a PC) starts over; a brand-new one is this season's
    const E = await call('signup', { name: 'Eve', password: 'e', career: { ...big('Eve'), season: 1 } });
    const F = await call('signup', { name: 'Fay', password: 'f', career: { name: 'Fay', cash: 150, tier: 1 } });
    ok(E.data.career.season === 2 && E.data.career.cash === 150 && E.data.career.past.length === 1 && F.data.career.season === 2, `Eve brings last season's career: $${E.data.career.cash}, past ${E.data.career.past.length}; Fay's is season ${F.data.career.season}`);
    // the next one: a date after season 2 began
    const s3bad = await call('season', { next: Date.now() - 86400000 }, tk), at3 = Date.now() + 30 * 86400000, s3 = await call('season', { next: at3 }, tk);
    rs = await call('records');
    ok(s3bad.status === 400 && s3.status === 200 && rs.data.season.no === 2 && rs.data.season.next === at3, `season 3: not before season 2 began (${s3bad.status}); set for ${new Date(at3).toISOString()}`);
    const pg = await call('ping', {}, ta), mb = await call('members', {}, tk);
    ok(pg.data.season === 2 && mb.data.season && mb.data.season.no === 2, `ping and the admin's list say season 2 (${pg.data.season}, ${mb.data.season && mb.data.season.no})`);
  } catch (e) { ok(false, `threw: ${e.stack}`); }
  srv.kill();
  console.log(fails ? `${fails} FAILED` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
