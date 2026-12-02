// THE ADMIN PAGE's server side (user request, 2026-12-01): members (sign-in, seen, online), gifts, and that nobody but the
// admin can use either. Runs its own dev server on a spare port with a throwaway admin password (GOLF_ADMIN_KEETO), so
// the real one is never needed:
//   node tools/test/admin-page.js
const { spawn } = require('child_process'), crypto = require('crypto'), path = require('path');
const PORT = 8093, BASE = `http://127.0.0.1:${PORT}/api/profile`, PW = 'test-admin-pw-' + crypto.randomBytes(4).toString('hex');
const salt = crypto.randomBytes(16).toString('hex'), hash = crypto.scryptSync(PW, salt, 32).toString('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${msg}`); if (!c) fails++; };
async function call(action, body = {}, token = null) {
  const r = await fetch(BASE, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ action, ...body }) });
  let data = {}; try { data = await r.json(); } catch { /* */ }
  return { status: r.status, data };
}
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, 'devserver.js'), String(PORT)], { env: { ...process.env, GOLF_ADMIN_KEETO: `${salt}:${hash}` }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${PORT}/`); break; } catch { await sleep(100); } }
    const a = await call('signup', { name: 'Alice', password: 'a', career: { name: 'Alice', cash: 100, history: [] } });
    const b = await call('signup', { name: 'Bob', password: 'b', career: { name: 'Bob', cash: 50, history: [] } });
    ok(a.status === 200 && b.status === 200, `two members signed up (${a.status}, ${b.status})`);
    const adm = await call('login', { name: 'keeto', password: PW });
    ok(adm.status === 200 && adm.data.admin === true, `the admin signs in with the test password (${adm.status}, admin ${adm.data.admin})`);
    // nobody else may use the admin calls
    const m1 = await call('members', {}, a.data.token), g1 = await call('gift', { name: 'Bob', amount: 500 }, a.data.token), g0 = await call('gift', { name: 'Bob', amount: 500 });
    ok(m1.status === 403 && g1.status === 403 && g0.status === 401, `a member can't list or gift (${m1.status}, ${g1.status}); signed out can't (${g0.status})`);
    // the list
    await call('logout', {}, b.data.token);
    const m = await call('members', {}, adm.data.token), by = (n) => (m.data.members || []).find((x) => x.name === n);
    ok(m.status === 200 && by('Alice') && by('Bob') && by('Keeto'), `the admin sees every member (${(m.data.members || []).map((x) => x.name).join(', ')})`);
    ok(by('Alice').online && !by('Bob').online, `Alice online (seen ${Date.now() - by('Alice').lastSeen} ms ago), Bob offline after signing out`);
    ok(by('Alice').lastLogin > 0 && by('Bob').lastLogin > 0 && by('Alice').cash === 100, `sign-in times kept; Alice's cash ${by('Alice').cash}`);
    ok(by('Keeto').admin && !by('Alice').admin, 'the admin is marked');
    // a gift
    const bad = [await call('gift', { name: 'Alice', amount: 0 }, adm.data.token), await call('gift', { name: 'Alice', amount: 2.5 }, adm.data.token), await call('gift', { name: 'Alice', amount: 5000000 }, adm.data.token), await call('gift', { name: 'Nobody', amount: 5 }, adm.data.token)];
    ok(bad.map((x) => x.status).join() === '400,400,400,404', `bad gifts refused (${bad.map((x) => x.status).join(', ')})`);
    const g = await call('gift', { name: 'Alice', amount: 750, note: 'Welcome <b>aboard</b>!' }, adm.data.token);
    ok(g.status === 200 && g.data.cash === 850, `gift of $750 → Alice's cash ${g.data.cash}`);
    const ld = await call('load', {}, a.data.token), line = (ld.data.career.history || []).find((h) => h.sale === 'gift');
    ok(ld.data.career.cash === 850 && line && line.net === 750 && line.otherName === 'Keeto' && !/[<>]/.test(line.note), `in her career: cash ${ld.data.career.cash}, line "${line && line.result}"`);
    // her game saves an old copy: the server's compare-and-set refuses it (409), so the gift can't be overwritten
    const sv = await call('save', { career: { name: 'Alice', cash: 100, history: [] }, ver: 1 }, a.data.token);
    ok(sv.status === 409 && sv.data.career.cash === 850, `an out-of-date save from her PC is refused (${sv.status}) and gets the server's copy back`);
    // the ping says the career moved on
    const p = await call('ping', {}, a.data.token);
    ok(p.status === 200 && p.data.ver === ld.data.ver, `ping returns the career's version (${p.data.ver})`);
    // the course records (user request, 2026-12-02): the admin's list carries them, and only the admin clears one
    const rc = await call('record', { tier: 1, scores: [5, 3, 4, 4, 3, 5, 4, 3, 4] }, a.data.token);
    const m2 = await call('members', {}, adm.data.token);
    ok(rc.data.record && m2.data.records && m2.data.records[1] && m2.data.records[1].name === 'Alice', `Alice's 35 is on the muni's plaque, and in the admin's list (${m2.data.records && m2.data.records[1] && m2.data.records[1].gross})`);
    const c1 = await call('recordclear', { tier: 1 }, a.data.token), c2 = await call('recordclear', { tier: 1 }, adm.data.token), rs = await call('records');
    ok(c1.status === 403 && c2.status === 200 && rs.data.records[1] === null, `a member can't clear it (${c1.status}); the admin can (${c2.status}), and it's gone (${JSON.stringify(rs.data.records[1])})`);
  } catch (e) { ok(false, `threw: ${e.message}`); }
  srv.kill();
  console.log(fails ? `${fails} FAILED` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
