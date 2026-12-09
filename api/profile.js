// Player profiles (MULTIPLAYER_PLAN.md, M1): sign up / sign in with a name and password, and keep each profile's career
// on the server so it follows the player between computers.
//
//   POST /api/profile  { action, ... }   (signed-in actions send  Authorization: Bearer <session token>)
//     signup  { name, password, career }  -> { token, name, career, ver }
//     login   { name, password }          -> { token, name, career, ver }
//     logout                              -> { ok }
//     load                                -> { career, ver }
//     save    { career, ver }             -> { ver }   or 409 { career, ver } when the server has a newer copy
//     players                             -> { players: [{ name, tierMax, cash, rep, handicap, rounds }] }
//     roster  (no session)                -> { players: [{ name, tierMax, cash, handicap, rounds, last, admin }] }  for the sign-in screen
//     showcase { name }                   -> { player: { name, trophies, titles, tierMax, rounds, history, showcase, cards } }  their trophy room
//     buyshow { owner, key, price }       -> { ok, price, cash }  buy (and destroy) a trophy or framed scorecard off their wall
//                                            (only a win the challenge records confirm, and only at the price the buyer saw)
//     ping                                -> { ver }  "still here" (the game sends it every 2 minutes while played); the
//                                            career's version, so a game can pick up a change made on the server (a gift)
//   THE TROPHY RACE (user request 2026-12-05; _career.js TROPHY_BASE): one owner a piece a season, prices compounding weekly
//     trophies                            -> { owners: { <piece>: [names] }, week, start }  who owns what this season
//     buytrophy  { id, price }            -> { ok, price, cash }  buy a piece no one owns, at this week's price (the price
//                                            the buyer saw: another one is refused with 409 and the price now)
//     selltrophy { id, price }            -> { ok, price, cash }  sell one of yours back to the shop for 75% of this week's
//                                            price; it goes back on sale
//   COURSE RECORDS (career only, user request 2026-12-02; a plaque in each clubhouse):
//     records (no session)                -> { records: { 1: { name, gross, par, scores, date, fees, n } | null, ... 4 } }
//     record  { tier, scores: [9] }       -> { record: true, prev } a new record (fewer strokes than the one on the
//                                            plaque; a tie leaves it with whoever made it first) or { record: false, rec }
//     greenfee { tier, amount, match }    -> { paid: true, to } the green fee of a rival match, or of a friend round
//                                            (each player's, 2026-12-03; match = p<challenge>), to the course's record
//                                            holder (once per match); { paid: false } if there's none, or it's you
//     recordclear { tier }  (ADMIN ONLY)  -> { ok }  takes a record off the plaque (a fake one)
//   ADMIN ONLY (the admin page, user request 2026-12-01; refused with 403 for anyone else, whatever the page shows):
//     members                             -> { members: [{ id, name, admin, created, lastLogin, lastSeen, lastPlayed,
//                                            online, cash, tierMax, rounds, handicap }], now, records }  (records: the
//                                            course records, as `records` below, so the page can clear a fake one)
//     gift    { name, amount, note }      -> { ok, name, cash }  money into a player's career, with a line in its history
//                                            (sale: 'gift', so no trophy or record ever counts it as a win)
//     season  { next }                    -> { season }  when the next season starts (ms; 0 = none planned)
//   SEASONS (user request 2026-12-02, _career.js): login / signup / load / records return { season: { no, start, next } },
//   ping returns { season: no }. A career from a season that has ended is started over the first time the server sees
//   it (readCareer here, updateCareer in _redis.js); a save of one is refused with 409 and the new season's career.
//
// Presence: golf:seen:<id> = the time of this profile's last signed-in request (any action, the minute's ping too);
// golf:user:<id> gets lastLogin (each sign-in or sign-up) and lastLogout. "Online" = seen in the last ONLINE_MS and not
// signed out since. Gifts are logged in golf:admin:gifts (a sorted set by time).
//
// Admin profiles (api/_admins.js) have a reserved name and a credential in the server's environment (GOLF_ADMIN_<ID>);
// their first sign-in creates them. Nobody else can sign up with an admin's name or become an admin.
// login / load also return { admin: true | false } for the admin rights to come.
//
// Keys: golf:user:<id> (hash: name, salt, hash, created), golf:players (set of ids), golf:sess:<token> (-> id, 30 days from its last use),
// golf:career:<id> (hash: data = career JSON, ver). <id> = the name lower-cased.
//
// Nothing here is sensitive (a game among friends), but passwords are still hashed (scrypt, per-user salt) because
// people reuse passwords. Saves are compare-and-set on `ver`, so a copy that's out of date never overwrites a newer one.

const crypto = require('crypto');
const { redis, mget, readBody, clientIp, rateLimit, sessionId, sessionValue, tokenOf, SESSION_S, CAS, updateCareer, getSeason, setNextSeason } = require('./_redis');
const { isAdmin, adminCred } = require('./_admins');
const { arr, num, tierOf, plain, goodRounds, handicapOf, normCareer, outcomeFor, invPairs, COURSES, seasonOf, freshCareer, recKey, FRESH,
  TROPHY_BASE, troStart, troWeek, troPrice, troSell, unbringTrophies } = require('./_career');
const FORMATS = ['match', 'stroke', 'skins'];
const ID_RE = /^[a-z0-9 _-]{3,12}$/;                // a profile id: the name lower-cased

// ---- the rivalry wall (index.html: rivalItems): a victory trophy per challenge won ("w-<challenge>") and, if its owner
// frames it, the scorecard ("s-<challenge>"). Anyone may buy one off the wall: the buyer pays the owner, and it's
// destroyed for good (career.showcase.destroyed). Price: twice what the win paid, at least $50 — the same in index.html.
//
// THE WALL IS THE SERVER'S RECORD, NOT THE OWNER'S WORD (audit 3.5): a career is whatever its owner's browser saved, so
// its history could claim wins that never happened, at any price. Every friend line other players see, and every piece
// on sale, comes from the challenge's own record (golf:ch:<id>, written only by api/challenge.js): it must be settled,
// this player must be in it, and the result and the money are the record's. Lines that don't check out are dropped.
const wallPrice = (h) => Math.max(50, Math.round(Math.abs(h.net || 0) * 2));
const CH_ID = /^[a-f0-9]{16}$/;
const getChs = async (ids) => (await mget(ids.map((x) => `golf:ch:${x}`))).map(parse);
// a settled challenge as one player's history line (the same line payOut writes), or null if it isn't theirs / settled
function lineFromRecord(ch, who) {
  if (!ch || ch.status !== 'done' || !ch.result || (ch.from !== who && ch.to !== who)) return null;
  const o = ch.from === who ? ch.to : ch.from, res = ch.result;
  return { friend: o, friendName: (ch.names || {})[o] || o, ch: ch.id, format: FORMATS.includes(ch.format) ? ch.format : 'match', stake: num(ch.stake),
    result: plain(`${outcomeFor(res, who)} · ${res.line}`), net: num((res.net || {})[who]), date: num(ch.finished) };
}
// a settled friends invitational as one player's history line, for the rivalry wall's records: `vs` is the result
// against each other player (invPairs, the same as payOut writes), or null if it isn't theirs / settled
function invLineFromRecord(ch, who) {
  if (!ch || ch.kind !== 'inv' || ch.status !== 'done' || !ch.result || !arr(ch.field).includes(who)) return null;
  return { inv: true, friend: null, friendName: null, ch: ch.id, format: FORMATS.includes(ch.format) ? ch.format : 'stroke', stake: num(ch.stake),
    result: plain(ch.result.line), net: num((ch.result.net || {})[who]), vs: invPairs(ch, who), date: num(ch.finished) };
}
// the friend lines of a career's history that check out against the records (one line per challenge or invitational)
async function verifiedFriendLines(c, who) {
  const ids = [...new Set(arr(c.history).filter((h) => h && (h.friend || h.inv) && CH_ID.test(String(h.ch || ''))).map((h) => h.ch))].slice(-200);
  return (await getChs(ids)).map((ch) => (ch && ch.kind === 'inv' ? invLineFromRecord(ch, who) : lineFromRecord(ch, who))).filter(Boolean);
}
// is this piece on the owner's wall right now (their own show / hide / frame choices; destroyed for good)?
function onWall(c, key) {
  const sc = c.showcase && typeof c.showcase === 'object' ? c.showcase : {};
  const m = /^([ws])-([a-f0-9]{16})$/.exec(key);
  if (!m || arr(sc.destroyed).includes(key)) return false;
  return m[1] === 'w' ? !arr(sc.hide).includes(key) : arr(sc.cards).includes(m[2]);
}
// a piece for sale: on the wall, and a win the record confirms → { price, label }, or null
async function wallItem(c, who, key) {
  if (!onWall(c, key)) return null;
  const [ch] = await getChs([key.slice(2)]), h = lineFromRecord(ch, who);
  if (!h || ch.result.winner !== who) return null;
  return { price: wallPrice(h), label: key[0] === 'w' ? `“Beat ${h.friendName}” trophy` : `framed scorecard vs ${h.friendName}` };
}

const NAME_RE = /^[A-Za-z0-9 _-]{3,12}$/;
// (SESSION_S, 30 days from a session's last use, lives in _redis.js with sessionId)
const MAX_CAREER = 250000;                 // bytes of career JSON
// (the compare-and-set script CAS lives in _redis.js)

const idOf = (name) => String(name).trim().toLowerCase();
// (a career's handicap, handicapOf, lives in _career.js with the other career readers)
const hashPw = (pw, salt) => new Promise((resolve, reject) => crypto.scrypt(String(pw), salt, 32, (e, k) => (e ? reject(e) : resolve(k.toString('hex')))));
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
// a career's trophy-room pieces (ids), for the profile list's bragging rights
const tro = (c) => (Array.isArray(c.trophies) ? c.trophies.filter((x) => typeof x === 'string').slice(0, 40) : []);

// (sessionId lives in _redis.js)
async function newSession(id) {
  const token = crypto.randomBytes(32).toString('hex');
  await redis([['SET', `golf:sess:${token}`, sessionValue(id), 'EX', SESSION_S],      // (an admin's is tied to the current credential)
    ['SADD', `golf:sessions:${id}`, token]]);                                          // (the profile's sessions, audit 3.9)
  // (sessions that have run out drop off the list, now and then, so it doesn't grow with every sign-in)
  const [all] = await redis([['SMEMBERS', `golf:sessions:${id}`]]);
  if ((all || []).length > 20) {
    const live = await redis(all.map((t) => ['GET', `golf:sess:${t}`]));
    const dead = all.filter((_, i) => !live[i]);
    if (dead.length) await redis(dead.map((t) => ['SREM', `golf:sessions:${id}`, t]));
  }
  return token;
}
// a new profile: its name, salt, hash and creation time, all at once, unless the name is taken by a profile that has a
// password (one with a name but no password was left half-made, and can be claimed). 1 = made, 0 = taken.
const SIGNUP = `if redis.call('HSETNX', KEYS[1], 'name', ARGV[1]) == 0 and redis.call('HEXISTS', KEYS[1], 'hash') == 1 then return 0 end
redis.call('HSET', KEYS[1], 'name', ARGV[1], 'salt', ARGV[2], 'hash', ARGV[3], 'created', ARGV[4])
return 1`;
// ---- AUDIT 3.7: passwords. Their length is up to the player (any length from 1 to 128: the user's decision, 2026-11-20).
// Every profile name is public, so wrong guesses are limited per profile as well as per address: PW_FAILS wrong ones in
// an hour, then that profile can't be signed in to until the hour is up (whoever is guessing, from wherever).
// `password` changes a password.
const PW_MIN = 1, PW_FAILS = 10, PW_WINDOW_S = 3600;
const pwMatches = async (pw, user) => crypto.timingSafeEqual(Buffer.from(await hashPw(pw, user.salt), 'hex'), Buffer.from(user.hash, 'hex'));
async function pwLocked(id) {
  const [n, ttl] = await redis([['GET', `golf:rl:pwfail:${id}`], ['TTL', `golf:rl:pwfail:${id}`]]);
  return +n >= PW_FAILS ? `Too many wrong passwords for this profile — try again in ${Math.max(1, Math.ceil((+ttl || PW_WINDOW_S) / 60))} minutes` : '';
}
const pwFailed = (id) => redis([['SET', `golf:rl:pwfail:${id}`, 0, 'EX', PW_WINDOW_S, 'NX'], ['INCR', `golf:rl:pwfail:${id}`]]);
const userOf = async (id) => {
  const [u] = await redis([['HGETALL', `golf:user:${id}`]]);
  const user = {};
  if (Array.isArray(u)) for (let i = 0; i < u.length; i += 2) user[u[i]] = u[i + 1];      // (Upstash returns [k, v, k, v])
  else if (u && typeof u === 'object') Object.assign(user, u);
  return user;
};
// ---- AUDIT 3.3: limits. Sign-ups per address per day and for everyone per day (the dev server raises these for its
// tests), and per-player limits on the calls a signed-in player makes.
const SIGNUPS_PER_IP = +process.env.GOLF_SIGNUPS_PER_IP || 5;
const SIGNUPS_PER_DAY = +process.env.GOLF_SIGNUPS_PER_DAY || 300;
// (no limit on ping, user request 2026-12-02: the counter cost 2 Upstash commands a ping, a third of it, and a refused
// ping costs as much as an allowed one, so it never saved anything)
const PER_MIN = { save: 120, load: 60, players: 30, showcase: 60, buyshow: 20, password: 10, members: 30, gift: 30, record: 10, greenfee: 10, recordclear: 10, season: 10,
  trophies: 30, buytrophy: 20, selltrophy: 20 };
// presence (the admin page): how long "seen" is kept, how recent counts as online (the game pings every 2 minutes while
// played, 2026-12-06 for the free tier: two pings and a bit; = api/challenge.js), and the largest single gift
const SEEN_S = 180 * 24 * 3600, ONLINE_MS = 270000, GIFT_MAX = 1000000;
const signedIn = (id) => redis([['HSET', `golf:user:${id}`, 'lastLogin', String(Date.now())], ['SET', `golf:seen:${id}`, String(Date.now()), 'EX', SEEN_S]]);
// A small summary of each player (golf:sum:<id>), for the sign-in screen and Friends lists, so they no longer read every
// player's whole career (up to 200 of them, each up to 250,000 characters) on every call. Written with each save here,
// and by updateCareer (payouts, wall sales); a player without one yet gets it worked out once from their career.
const { summaryOf, slamsOf } = require('./_career');
const putSummary = (id, c) => redis([['SET', `golf:sum:${id}`, JSON.stringify(summaryOf(c, id))]]);
// (a summary from a season that has ended reads as a new career: its player hasn't been back since it started)
const seasonSum = (s, S) => (s && (s.season || 1) < S.no ? { ...s, tierMax: 1, cash: FRESH.cash, rep: 0, handicap: null, rounds: 0, trophies: [], season: S.no } : s);
async function summaries(ids) {
  const S = await getSeason();
  return (await rawSummaries(ids)).map((s) => seasonSum(s, S));
}
async function rawSummaries(ids) {
  const rows = await mget(ids.map((p) => `golf:sum:${p}`));     // (one command for all: free-tier budget, 2026-12-06)
  const out = rows.map(parse);
  const missing = ids.filter((_, i) => !out[i]);
  if (missing.length) {
    const cs = await redis(missing.map((p) => ['HGET', `golf:career:${p}`, 'data']));
    for (let k = 0; k < missing.length; k++) {
      const c = parse(cs[k]);
      if (!c || typeof c !== 'object') continue;
      try { const s = summaryOf(c, missing[k]); out[ids.indexOf(missing[k])] = s; await putSummary(missing[k], c); } catch { /* a bad career: skipped */ }
    }
  }
  return out;
}
// ---- AUDIT 1.6: wall purchases that didn't finish. refundBuy gives a pending purchase's money back (and takes its
// "bought" line out), once: it does nothing if the record is gone. settleBuys runs on the buyer's load: a purchase
// pending for more than a minute is cleared if the owner's side went through, and refunded if it didn't.
const refundBuy = (id, key, when) => updateCareer(id, (c) => {
  const p = (c.pendingBuys || []).find((x) => x && x.key === key && x.when === when);
  if (!p) return false;
  c.cash = (c.cash || 0) + num(p.price);
  c.pendingBuys = c.pendingBuys.filter((x) => x !== p);
  c.history = (c.history || []).filter((h) => !(h && h.sale === 'bought' && h.key === key && h.date === when));
});
async function settleBuys(id, c) {
  for (const p of arr(c && c.pendingBuys)) {
    if (!p || Date.now() - num(p.when) < 60000) continue;
    try {
      const [od] = await redis([['HGET', `golf:career:${idOf(p.owner || '')}`, 'data']]);
      const oc = parse(od), sold = !!oc && arr(oc.history).some((h) => h && h.sale === 'sold' && h.key === p.key && h.date === p.when);
      if (sold) await updateCareer(id, (x) => { const left = (x.pendingBuys || []).filter((q) => !(q && q.key === p.key && q.when === p.when)); if (left.length === (x.pendingBuys || []).length) return false; x.pendingBuys = left; });
      else await refundBuy(id, p.key, p.when);
    } catch { /* next load */ }
  }
}
// a career the client sent: an object of a sensible size, named after the profile, with its fields repaired to the
// right types (normCareer, audit 3.2)
function cleanCareer(c, name) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  normCareer(c);
  c.name = name;
  const s = JSON.stringify(c);
  return s.length <= MAX_CAREER ? s : null;
}
// a profile's career and its version, started over first if its season has ended (seasons): { career, ver }
async function readCareer(id) {
  let [[data, ver]] = await redis([['HMGET', `golf:career:${id}`, 'data', 'ver']]);
  const c = parse(data);
  if (c && typeof c === 'object' && seasonOf(c) < (await getSeason()).no) {
    try { await updateCareer(id, () => false); } catch { /* next time */ }
    [[data, ver]] = await redis([['HMGET', `golf:career:${id}`, 'data', 'ver']]);
  }
  return { career: parse(data), ver: +ver || 0 };
}
// a career a new profile brings (or a first save): this season's, or, if it's from a season that has ended (a career
// kept on this PC only), the start of this one
function forSeason(c, S) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return c;
  if (c.season !== undefined && seasonOf(c) < S.no) return freshCareer(normCareer(c), S);
  c.season = S.no;
  return c;
}
// someone else's career as others see it: last season's reads as a new one until they're back
const seasonal = (c, S) => (c && typeof c === 'object' && seasonOf(c) < S.no ? freshCareer(normCareer(c), S) : c);

// ---- COURSE RECORDS (user request, 2026-12-02). Each career course has a record: the fewest strokes for a full nine
// holes there in a career round (a rival match, an invitational, a friend challenge), on a plaque in that course's
// clubhouse. Whoever holds it collects the green fee of every rival match anyone else plays there: the player's game
// pays it as usual (index.html startMatch) and tells the server, which adds it to the holder's career (updateCareer,
// so their game merges it in as server money, as it does a gift). One history line a course a day, added to as more
// fees come in (a popular record can't grow a career past its size limit while its holder is away).
// golf:rec:<tier> = { data: JSON { id, name, gross, par, scores, date, fees, n }, ver } (compare-and-set on ver, with the
// career's CAS script). fees / n: what the holder has collected since the record was set (kept when they lower it).
// Like the leaderboard, a round is the browser's word: the checks stop impossible ones, and the admin can clear a record.
// (seasons: each season has its own records, recKey(tier, season) in _career.js; season 1's are golf:rec:<tier>)
const REC_TIERS = [1, 2, 3, 4];
const recOut = (r) => (r && typeof r === 'object' && ID_RE.test(String(r.id)) ? { id: r.id, name: plain(r.name).slice(0, 12), gross: num(r.gross), par: num(r.par),
  scores: arr(r.scores).filter(Number.isInteger).slice(0, 9), date: num(r.date), fees: num(r.fees), n: num(r.n) } : null);
async function getRecords(season) {
  const rows = await redis(REC_TIERS.map((t) => ['HGET', recKey(t, season), 'data']));
  return Object.fromEntries(REC_TIERS.map((t, i) => [t, recOut(parse(rows[i]))]));
}
// change a record: fn(current or null) returns the new one, or false to leave it; retried if another write got in first
async function updateRecord(t, season, fn) {
  const key = recKey(t, season);
  for (let tries = 0; tries < 6; tries++) {
    const [[data, ver]] = await redis([['HMGET', key, 'data', 'ver']]);
    const cur = recOut(parse(data)), next = fn(cur);
    if (next === false) return { changed: false, rec: cur };
    const [n] = await redis([['EVAL', CAS, 1, key, String(+ver || 0), JSON.stringify(next)]]);
    if (n !== -1) return { changed: true, rec: next, prev: cur };
  }
  throw new Error('Busy — try again');
}
// a profile's circuit, from its summary (the most it has played to: no record or green fee on a course it can't reach);
// -1 if its career is from a season that has ended (a round from last season counts for nothing in this one)
const tierMaxOf = async (id, S) => { const [s] = await redis([['GET', `golf:sum:${id}`]]); const o = parse(s); return !o ? 1 : (o.season || 1) < S.no ? -1 : tierOf(o.tierMax); };
const sameDay = (a, b) => new Date(a).toISOString().slice(0, 10) === new Date(b).toISOString().slice(0, 10);
const FEES_PER_DAY = 60;                    // green fees one player can send in a day (a rival match takes minutes)

// ---- THE TROPHY RACE (user request 2026-12-05; the prices and the rules: _career.js TROPHY_BASE). golf:tro:s<season> is
// a hash, one field a piece: a JSON list of its owners [{ id, name, paid, at }], one owner for a piece bought in the race.
// Season 1's pieces bought before the race (in the careers, more than one owner for some) are put in once, the first
// time the list is read (the field `_seeded`); they keep them, and a piece with any owner isn't for sale.
// A career is whatever its owner's browser saved, so the list isn't the only word: an owner counts while their career
// still has the piece (their summary; one who started over or sold it has let it go), or for TRO_GRACE after the buy
// (between the claim here and the payment in their career).
const troKey = (S) => `golf:tro:s${S.no}`;
const TRO_GRACE = 60000;
// a piece's owners, changed only if they're still what was read ('' = none; a new value of '' takes the field away)
const TRO_SET = `-- trophy race: compare and set
local cur = redis.call('HGET', KEYS[1], ARGV[1]) or ''
if cur ~= ARGV[2] then return 0 end
if ARGV[3] == '' then redis.call('HDEL', KEYS[1], ARGV[1]) else redis.call('HSET', KEYS[1], ARGV[1], ARGV[3]) end
return 1`;
// the time the prices go by (the dev server moves it, GOLF_TRO_CLOCK, to test the weeks; never set on the live site)
const troNow = () => Date.now() + (+process.env.GOLF_TRO_CLOCK || 0);
const hobj = (u) => {
  const o = {};
  if (Array.isArray(u)) for (let i = 0; i < u.length; i += 2) o[u[i]] = u[i + 1];      // (Upstash returns [k, v, k, v])
  else if (u && typeof u === 'object') Object.assign(o, u);
  return o;
};
// the list this season: { <piece>: { raw, owners, live } } (live: the owners who count, above)
async function troRegistry(S) {
  const key = troKey(S);
  let [raw] = await redis([['HGETALL', key]]);
  if (!hobj(raw)._seeded) {                                  // (once a season: the pieces already in the careers)
    const [ids] = await redis([['SMEMBERS', 'golf:players']]);
    const list = (ids || []).slice(0, 500), sums = await summaries(list), add = {};
    sums.forEach((s, i) => { if (s) for (const t of arr(s.trophies)) if (TROPHY_BASE[t] && !(add[t] || []).some((o) => o.id === list[i])) (add[t] = add[t] || []).push({ id: list[i], name: plain(s.name).slice(0, 12), paid: TROPHY_BASE[t][0], at: 0 }); });
    await redis([...Object.entries(add).map(([t, o]) => ['HSETNX', key, t, JSON.stringify(o)]), ['HSET', key, '_seeded', '1']]);
    [raw] = await redis([['HGETALL', key]]);
  }
  const reg = {}, now = Date.now();
  for (const [t, v] of Object.entries(hobj(raw))) {
    if (!TROPHY_BASE[t]) continue;
    const owners = arr(parse(v)).filter((o) => o && ID_RE.test(String(o.id)));
    reg[t] = { raw: v, owners, live: [] };
  }
  const who = [...new Set(Object.values(reg).flatMap((e) => e.owners.map((o) => o.id)))].slice(0, 60);
  const sums = await summaries(who), has = Object.fromEntries(who.map((p, i) => [p, new Set(arr(sums[i] && sums[i].trophies))]));
  for (const [t, e] of Object.entries(reg)) e.live = e.owners.filter((o) => (has[o.id] && has[o.id].has(t)) || now - num(o.at) < TRO_GRACE);
  return reg;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const send = (code, obj) => res.status(code).json(obj);
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(405, { error: 'Method not allowed' }); }
  try {
    const b = await readBody(req);
    const action = b && b.action;

    if (action === 'signup' || action === 'login') {
      if (!(await rateLimit(`golf:rl:auth:${clientIp(req)}`, 10, 60))) return send(429, { error: 'Too many tries — wait a minute' });
      const name = String(b.name || '').trim(), id = idOf(name), pw = String(b.password || '');
      if (!NAME_RE.test(name)) return send(400, { error: 'Names are 3–12 letters, numbers, spaces, - or _' });
      // a reserved admin name (in any capitals): only its credential from the environment signs in; nobody can sign it up
      if (isAdmin(id)) {
        const admin = adminCred(id);
        if (!admin) return send(action === 'signup' ? 409 : 503, { error: action === 'signup' ? 'That name is reserved' : 'Admin sign-in isn\'t set up on this server' });
        if (pw.length > 128) return send(401, { error: 'Wrong password' });
        const h = await hashPw(pw, admin.salt);
        if (!crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(admin.hash, 'hex'))) return send(action === 'signup' ? 409 : 401, { error: action === 'signup' ? 'That name is reserved' : 'Wrong password' });
        // first sign-in (or sign-up) creates the profile; its career comes from the client (or a fresh one on the next save)
        await redis([['HSETNX', `golf:user:${id}`, 'name', admin.name], ['SADD', 'golf:players', id]]);
        const S = await getSeason();
        const data = action === 'signup' ? cleanCareer(unbringTrophies(forSeason(b.career, S)), admin.name) : null;     // (pieces bought on a PC: refunded)
        if (data) await redis([['HSETNX', `golf:career:${id}`, 'data', data], ['HSETNX', `golf:career:${id}`, 'ver', 1]]);
        const { career: cd, ver: cv } = await readCareer(id);
        if (cd && data) await putSummary(id, cd);
        await signedIn(id);
        return send(200, { token: await newSession(id), name: admin.name, career: cd, ver: cv, admin: true, season: S });
      }
      // (a password's length is up to the player: anything from 1 to 128 characters)
      if (!pw || pw.length > 128) return send(action === 'signup' ? 400 : 401, { error: action === 'signup' ? (pw ? 'Passwords are at most 128 characters' : 'Type a password') : 'Wrong password' });

      if (action === 'signup') {
        // (audit 3.3: a few new profiles a day from one address, and a ceiling for everyone)
        if (!(await rateLimit(`golf:rl:signup:${clientIp(req)}`, SIGNUPS_PER_IP, 86400))) return send(429, { error: 'Too many new profiles from here today — try again tomorrow' });
        if (!(await rateLimit('golf:rl:signup:all', SIGNUPS_PER_DAY, 86400))) return send(429, { error: 'No more new profiles today — try again tomorrow' });
        const S = await getSeason(), data = cleanCareer(unbringTrophies(forSeason(b.career, S)), name);     // (pieces bought on a PC: refunded)
        if (!data) return send(400, { error: 'No career to save' });
        const salt = crypto.randomBytes(16).toString('hex'), hash = await hashPw(pw, salt);
        // the name and the password in one step (audit 2.9: they were two, and if the second failed the name was taken
        // for good with no password to sign in with). A name left half-made that way is free to sign up again.
        const [fresh] = await redis([['EVAL', SIGNUP, 1, `golf:user:${id}`, name, salt, hash, String(Date.now())]]);
        if (!fresh) return send(409, { error: 'That name is taken' });
        await redis([
          ['SADD', 'golf:players', id],
          ['HSET', `golf:career:${id}`, 'data', data, 'ver', 1],
        ]);
        await putSummary(id, JSON.parse(data));
        await signedIn(id);
        return send(200, { token: await newSession(id), name, career: JSON.parse(data), ver: 1, season: S });
      }

      const [u] = await redis([['HGETALL', `golf:user:${id}`]]);
      const user = {};
      if (Array.isArray(u)) for (let i = 0; i < u.length; i += 2) user[u[i]] = u[i + 1];      // (Upstash returns [k, v, k, v])
      else if (u && typeof u === 'object') Object.assign(user, u);
      if (!user.hash) return send(401, { error: 'No profile with that name' });
      const locked = await pwLocked(id);
      if (locked) return send(429, { error: locked });
      if (!(await pwMatches(pw, user))) { await pwFailed(id); return send(401, { error: 'Wrong password' }); }
      const { career, ver } = await readCareer(id);
      await signedIn(id);
      return send(200, { token: await newSession(id), name: user.name, career, ver, admin: false, season: await getSeason() });
    }

    // the sign-in screen's list of profiles (no session needed; nothing private: name, handicap, cash, circuit)
    if (action === 'roster') {
      if (!(await rateLimit(`golf:rl:roster:${clientIp(req)}`, 60, 60))) return send(429, { error: 'Too many requests — wait a minute' });
      const [ids] = await redis([['SMEMBERS', 'golf:players']]);
      const list = (ids || []).slice(0, 200);
      const sums = await summaries(list);                    // (audit 3.3: the summaries, not the whole careers)
      const noSum = list.filter((_, i) => !sums[i]);
      const names = noSum.length ? await redis(noSum.map((p) => ['HGET', `golf:user:${p}`, 'name'])) : [];
      const players = list.map((p, i) => {
        const s = sums[i];
        if (s) return NAME_RE.test(String(s.name)) ? { name: s.name, tierMax: s.tierMax, cash: s.cash, handicap: s.handicap, rounds: s.rounds, last: s.last, admin: isAdmin(p), trophies: s.trophies, slams: s.slams || 0 } : null;
        const n = names[noSum.indexOf(p)];                   // (an admin who hasn't played yet: a name and nothing else)
        return NAME_RE.test(String(n)) ? { name: n, tierMax: 1, cash: null, handicap: null, rounds: 0, last: 0, admin: isAdmin(p) } : null;
      }).filter(Boolean);
      return send(200, { players });
    }

    // the four course records, for the clubhouse plaques (no session: a career on this PC only sees them too)
    if (action === 'records') {
      if (!(await rateLimit(`golf:rl:records:${clientIp(req)}`, 60, 60))) return send(429, { error: 'Too many requests — wait a minute' });
      const S = await getSeason();                           // (and the season: a career on this PC only starts over too)
      return send(200, { records: await getRecords(S.no), season: S });
    }

    // ---- everything else needs a session
    const id = await sessionId(req);
    if (!id) return send(401, { error: 'Not signed in' });
    if (PER_MIN[action] && !(await rateLimit(`golf:rl:${action}:${id}`, PER_MIN[action], 60))) return send(429, { error: 'Too many requests — wait a minute' });
    // presence: this profile did something signed in, now (the admin page's "last seen" and "online")
    await redis([['SET', `golf:seen:${id}`, String(Date.now()), 'EX', SEEN_S]]);

    if (action === 'logout') {
      const tok = tokenOf(req);
      await redis([['DEL', `golf:sess:${tok}`], ['SREM', `golf:sessions:${id}`, tok], ['HSET', `golf:user:${id}`, 'lastLogout', String(Date.now())]]);
      return send(200, { ok: true });
    }
    if (action === 'ping') {                                 // still here (the seen time above); the career's version
      // (and a live 1v1 waiting for an answer from you, api/challenge.js: the game shows the invitation)
      // (and the season now: a game whose career is from one that has ended loads the new one)
      const [v, inv] = await redis([['HGET', `golf:career:${id}`, 'ver'], ['GET', `golf:liveinv:${id}`]]);
      return send(200, { ver: +v || 0, liveInvite: inv || null, season: (await getSeason()).no });
    }
    // ---- ADMIN ONLY: the server checks the session's profile is an admin (api/_admins.js), whatever the page shows
    if (action === 'members' || action === 'gift' || action === 'season') {
      if (!isAdmin(id)) return send(403, { error: 'Admins only' });
      if (action === 'season') {                             // when the next season starts (0: none planned)
        const next = b.next;
        if (next !== 0 && !(Number.isFinite(next) && next > (await getSeason(true)).start && next < Date.now() + 3 * 365 * 86400000)) return send(400, { error: 'Pick a date after this season started, within three years' });
        return send(200, { season: await setNextSeason(next ? Math.round(next) : 0) });
      }
      if (action === 'members') {
        const [ids] = await redis([['SMEMBERS', 'golf:players']]);
        const list = (ids || []).slice(0, 500);
        const sums = await summaries(list);
        const users = list.length ? await redis(list.map((p) => ['HMGET', `golf:user:${p}`, 'name', 'created', 'lastLogin', 'lastLogout'])) : [];
        const seen = await mget(list.map((p) => `golf:seen:${p}`));
        const now = Date.now();
        const members = list.map((p, i) => {
          const [name, created, lastLogin, lastLogout] = Array.isArray(users[i]) ? users[i] : [], s = sums[i] || {}, sn = +seen[i] || 0;
          const nm = NAME_RE.test(String(name)) ? name : s.name;
          if (!NAME_RE.test(String(nm))) return null;
          return {
            id: p, name: nm, admin: isAdmin(p), created: +created || 0, lastLogin: +lastLogin || 0, lastSeen: sn, lastPlayed: num(s.last),
            online: sn > 0 && now - sn < ONLINE_MS && sn > (+lastLogout || 0),
            cash: Number.isFinite(s.cash) ? s.cash : null, tierMax: s.tierMax || 1, rounds: s.rounds || 0, handicap: s.handicap ?? null,
          };
        }).filter(Boolean);
        const S = await getSeason();                         // (and the course records, to clear a fake one; and the season)
        return send(200, { members, now, records: await getRecords(S.no), season: S });
      }
      // a gift: whole dollars into the player's career (updateCareer: compare-and-set, so a save from their PC at the same
      // moment can't lose it; their game merges it in as server money, like a payout), with a line in their history
      const to = idOf(b.name || ''), amount = b.amount;
      if (!ID_RE.test(to)) return send(400, { error: 'Who is it for?' });
      if (!Number.isInteger(amount) || amount < 1 || amount > GIFT_MAX) return send(400, { error: `A gift is whole dollars, $1 to $${GIFT_MAX.toLocaleString('en-US')}` });
      const note = plain(b.note).trim().slice(0, 80), [byName] = await redis([['HGET', `golf:user:${id}`, 'name']]);
      const by = NAME_RE.test(String(byName)) ? byName : id, when = Date.now(), gid = crypto.randomBytes(6).toString('hex');
      const c = await updateCareer(to, (x) => {
        x.cash = (x.cash || 0) + amount;
        x.history = [...(x.history || []), { sale: 'gift', gift: gid, other: id, otherName: by, net: amount, note,
          result: `a gift of $${amount.toLocaleString('en-US')} from ${by}${note ? `: ${note}` : ''}`, date: when }];
      });
      await redis([['ZADD', 'golf:admin:gifts', String(when), JSON.stringify({ gid, by: id, to, amount, note, when })]]);
      return send(200, { ok: true, name: c.name, cash: c.cash });
    }
    // ---- COURSE RECORDS (see getRecords above)
    if (action === 'record' || action === 'greenfee' || action === 'recordclear') {
      const t = b.tier;
      if (!COURSES[t]) return send(400, { error: 'Which course?' });
      const C = COURSES[t], S = await getSeason();
      if (action === 'recordclear') {                        // admin only: a record that can't be real comes off
        if (!isAdmin(id)) return send(403, { error: 'Admins only' });
        await redis([['DEL', recKey(t, S.no)]]);
        return send(200, { ok: true, records: await getRecords(S.no) });
      }
      const tm = await tierMaxOf(id, S);
      if (tm < 0) return send(409, { error: 'A new season has begun: that round was last season\'s' });
      // a course not open to this player counts only from a friend round there (friends play any course: user request
      // 2026-12-06): a challenge of theirs on this course, named by the green fee's key (p<challenge>) or the record's ch
      const cid = action === 'greenfee' ? String(b.match || '').replace(/^p/, '') : String(b.ch || '');
      const friendRound = async () => { if (!CH_ID.test(cid)) return false; const [ch] = await getChs([cid]); return !!ch && ch.tier === t && (ch.from === id || ch.to === id || arr(ch.players).includes(id)); };
      if (tm < t && !(await friendRound())) return send(403, { error: 'You haven\'t played that course' });
      const [nm] = await redis([['HGET', `golf:user:${id}`, 'name']]), name = NAME_RE.test(String(nm)) ? nm : id;
      if (action === 'record') {
        // a full nine there, believable: no hole better than two under its par, the round no better than one under a hole
        const sc = b.scores, P = C.pars, par = P.reduce((a, x) => a + x, 0);
        if (!Array.isArray(sc) || sc.length !== P.length || !sc.every((s, i) => Number.isInteger(s) && s >= Math.max(1, P[i] - 2) && s <= 40)) return send(400, { error: 'Bad scorecard' });
        const gross = sc.reduce((a, x) => a + x, 0);
        if (gross < par - P.length) return send(400, { error: 'That score isn\'t possible' });
        const r = await updateRecord(t, S.no, (cur) => (cur && cur.gross <= gross ? false
          : { id, name, gross, par, scores: sc, date: Date.now(), fees: cur && cur.id === id ? cur.fees : 0, n: cur && cur.id === id ? cur.n : 0 }));
        return send(200, r.changed ? { record: true, rec: recOut(r.rec), prev: r.prev ? { name: r.prev.name, gross: r.prev.gross, mine: r.prev.id === id } : null } : { record: false, rec: r.rec });
      }
      // a green fee: whole dollars, no more than the course's fee (less if they were short of it and raked bunkers for the
      // rest), once per match (its key), and a day's worth at most
      const amount = b.amount, match = String(b.match || '');
      if (!Number.isInteger(amount) || amount < 1 || amount > C.fee || !/^[a-z0-9-]{1,40}$/.test(match)) return send(400, { error: 'Bad green fee' });
      const [rec] = await redis([['HGET', recKey(t, S.no), 'data']]), holder = recOut(parse(rec));
      if (!holder || holder.id === id) return send(200, { paid: false, self: !!holder });
      const [fresh] = await redis([['SET', `golf:fee:${id}:${t}:${match}`, '1', 'EX', 2 * 86400, 'NX']]);
      if (!fresh) return send(200, { paid: false, dup: true });
      if (!(await rateLimit(`golf:rl:feeday:${id}`, FEES_PER_DAY, 86400))) return send(429, { error: 'That\'s a lot of golf for one day' });
      const now = Date.now();
      try {
        await updateCareer(holder.id, (c) => {
          c.cash = (c.cash || 0) + amount;
          const h = c.history || [], i = h.map((x, k) => (x && x.sale === 'fee' && x.tier === t ? k : -1)).filter((k) => k >= 0).pop();
          const line = i !== undefined && sameDay(h[i].date, now) ? h[i] : null;
          const n = (line ? num(line.n) : 0) + 1, net = (line ? num(line.net) : 0) + amount;
          const out = { sale: 'fee', fee: line ? line.fee : crypto.randomBytes(6).toString('hex'), tier: t, other: id, otherName: name, n, net, last: now, date: line ? line.date : now,
            result: `${n} green fee${n > 1 ? 's' : ''} at ${C.name} (your course record), the latest from ${name}` };
          c.history = line ? h.map((x, k) => (k === i ? out : x)) : [...h, out];
        });
      } catch (e) {                                          // (the holder's career is gone: the fee stays with the club)
        if (e.status === 404) return send(200, { paid: false });
        await redis([['DEL', `golf:fee:${id}:${t}:${match}`]]);      // (so the game can send it again)
        throw e;
      }
      try { await updateRecord(t, S.no, (cur) => (cur && cur.id === holder.id ? { ...cur, fees: cur.fees + amount, n: cur.n + 1 } : false)); } catch { /* only the plaque's tally */ }
      return send(200, { paid: true, to: holder.name, gross: holder.gross });
    }
    if (action === 'load') {
      let { career: pc, ver } = await readCareer(id);        // (a new season: started over first)
      if (pc && arr(pc.pendingBuys).length) {                // a wall purchase left half-done: settle it first (audit 1.6)
        await settleBuys(id, pc);
        ({ career: pc, ver } = await readCareer(id));
      }
      return send(200, { career: pc, ver, admin: isAdmin(id), season: await getSeason() });
    }
    if (action === 'save') {
      // a career from a season that has ended (this PC played on past the start, or was offline): refused, with the new
      // season's career, which the game takes in place of its own (index.html mergeServer)
      const S = await getSeason();
      if (b.career && typeof b.career === 'object' && seasonOf(b.career) < S.no) {
        const cur = await readCareer(id);
        return send(409, { error: 'A new season has begun', career: cur.career, ver: cur.ver, season: S });
      }
      if (b.career && typeof b.career === 'object') b.career.season = S.no;
      const [name] = await redis([['HGET', `golf:user:${id}`, 'name']]);
      const data = cleanCareer(b.career, name || id);
      // (audit 2.6: a career over the size limit says so, and the game shows it, not "offline")
      if (!data && b.career && typeof b.career === 'object' && !Array.isArray(b.career)) return send(413, { error: 'This career is too big to save online' });
      if (!data || !Number.isInteger(b.ver) || b.ver < 0) return send(400, { error: 'Bad save' });
      const [ver] = await redis([['EVAL', CAS, 1, `golf:career:${id}`, String(b.ver), data]]);
      if (ver === -1) {
        const [[cur, cv]] = await redis([['HMGET', `golf:career:${id}`, 'data', 'ver']]);
        return send(409, { error: 'There is a newer copy', career: parse(cur), ver: +cv || 0 });
      }
      await putSummary(id, b.career);                       // (b.career is the cleaned career just stored)
      return send(200, { ver });
    }
    // another player's trophy room, to visit from Friends: what's on show and what it takes to work out their earned
    // trophies (circuit, titles, recent rounds for the handicap, and the history lines the trophies look at). Their
    // rivalry trophies come with their own show / hide choices (career.showcase.hide). Nothing private (no cash, no bag).
    if (action === 'showcase') {
      const who = idOf(b.name || '');
      const [[data]] = await redis([['HMGET', `golf:career:${who}`, 'data']]);
      const c = seasonal(parse(data), await getSeason());   // (not back since a new season began: a new career)
      if (!c) return send(404, { error: 'No player with that name' });
      // only clean values go out (audit 3.1: a career is whatever its owner's browser saved, and a visitor's page shows
      // these): ids and names that match the profile rules, a known format, finite numbers, plain short text
      // the friend lines (the rivalry wall: records and wins) come from the challenge records, never from the career
      // (audit 3.5); the others (hustler wins and big scores, for their earned trophies) are the career's own
      const own = arr(c.history).filter((h) => h && typeof h === 'object' && !h.friend && !h.inv && !h.sale &&((h.npc && num(h.net) > 0) || num(h.net) >= 1000))
        .slice(-200).map((h) => ({ npc: h.npc ? 1 : 0, friend: null, friendName: null, ch: null, format: FORMATS.includes(h.format) ? h.format : 'match', stake: num(h.stake), result: plain(h.result), net: num(h.net), date: num(h.date) }));
      const hist = [...own, ...(await verifiedFriendLines(c, who))].sort((x, y) => x.date - y.date).slice(-300);
      // the framed scorecards: the settled challenges themselves (both cards), for whoever looks at the wall
      const sc = c.showcase && typeof c.showcase === 'object' ? c.showcase : {}, strs = (a, n) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, n) : []);
      const cids = strs(sc.cards, 20).filter((x) => /^[a-f0-9]{16}$/.test(x));
      const chs = await mget(cids.map((x) => `golf:ch:${x}`));
      const cards = {};
      chs.map(parse).forEach((ch) => {
        if (!ch || ch.status !== 'done' || (ch.from !== who && ch.to !== who) || !ch.result) return;
        cards[ch.id] = { id: ch.id, from: ch.from, to: ch.to, names: ch.names, format: ch.format, stake: ch.stake, tier: ch.tier, strokes: ch.strokes, cards: ch.cards, finished: ch.finished,
          result: { kind: ch.result.kind, winner: ch.result.winner, loser: ch.result.loser, line: ch.result.line, net: ch.result.net } };
      });
      return send(200, { player: {
        name: c.name, trophies: tro(c), titles: arr(c.titles).filter((x) => x && typeof x === 'object').slice(-40).map((x) => ({ id: String(x.id || '').slice(0, 40), date: num(x.date), score: num(x.score) })), tierMax: tierOf(c.tierMax), slams: slamsOf(c),
        rounds: goodRounds(c).slice(-10).map((r) => ({ gross: r.gross, par: r.par, tier: r.tier, date: r.date })),
        history: hist, showcase: { hide: strs(sc.hide, 300), cards: cids, destroyed: strs(sc.destroyed, 300) }, cards,
        // their gear, for "their bag" (the clubs and models, the putter, the caddie and the stats; still no cash)
        gear: {
          bag: Object.fromEntries(Object.entries(c.bag || {}).filter(([k, v]) => /^\d{1,2}$/.test(k) && typeof v === 'string').slice(0, 16)),
          out: (c.out || []).filter(Number.isInteger).slice(0, 16), snapped: (c.snapped || []).filter(Number.isInteger).slice(0, 16),
          putter: typeof c.putter === 'string' ? c.putter : null, putters: strs(c.putters, 12), caddie: typeof c.caddie === 'string' ? c.caddie : null,
          // (their drivers' and woods' lofts: model id (a wood's with #slot) → degrees, as set in the pro shop)
          lofts: Object.fromEntries(Object.entries(c.lofts && typeof c.lofts === 'object' ? c.lofts : {}).filter(([k, v]) => /^[a-z0-9-]{1,40}(#\d{1,2})?$/.test(k) && Number.isFinite(v) && v >= 6 && v <= 25).slice(0, 24)),
          // (the spares: clubs they've replaced, in their locker; the page shows only model ids it knows)
          spares: arr(c.spares).filter((s) => s && Number.isInteger(s.i) && s.i >= 0 && s.i < 16 && typeof s.id === 'string' && /^[a-z0-9-]{1,40}$/.test(s.id)).slice(0, 60)
            .map((s) => ({ i: s.i, id: s.id, snapped: !!s.snapped })),
          stats: c.stats && typeof c.stats === 'object' ? { power: +c.stats.power || 1, dex: +c.stats.dex || 1, composure: +c.stats.composure || 1, perception: +c.stats.perception || 1 } : null,
          seed: Number.isInteger(c.seed) ? c.seed : 0,
        },
      } });
    }
    // buy something off another player's rivalry wall: the buyer pays the owner, and the piece is destroyed for good
    if (action === 'buyshow') {
      const owner = idOf(b.owner || ''), key = String(b.key || '');
      if (!owner || owner === id) return send(400, { error: 'You can\'t buy your own' });
      const [[od]] = await redis([['HMGET', `golf:career:${owner}`, 'data']]);
      const oc = seasonal(parse(od), await getSeason()), it = oc && (await wallItem(oc, owner, key));      // (on the wall, and a win the record confirms)
      if (!it) return send(404, { error: 'That isn\'t on their wall any more' });
      const price = it.price, ownerName = oc.name, when = Date.now();
      // the price the buyer agreed to (audit 1.7): if it isn't the server's, nothing is bought
      if (b.price !== price) return send(409, { error: `The price has changed: it's $${price} now. Have another look.`, price });
      // (audit 1.6: the buyer's payment and a record of the purchase (pendingBuys) are one write; then the owner is paid
      // (one write, which does nothing if their "sold" line is there already); then the record is cleared. A request
      // that dies part-way is settled on the buyer's next load: done on the owner's side → cleared, not → money back.)
      const buyer = await updateCareer(id, (c) => {
        if ((c.cash || 0) < price) throw Object.assign(new Error(`You need ${'$' + price} to buy it`), { status: 400 });
        c.cash -= price;
        c.pendingBuys = [...(c.pendingBuys || []), { key, owner, price, when }];
        c.history = [...(c.history || []), { sale: 'bought', key, other: owner, otherName: ownerName, net: -price, result: `bought and destroyed ${ownerName}'s ${it.label}`, date: when }];
      });
      try {
        await updateCareer(owner, (c) => {
          if ((c.history || []).some((h) => h && h.sale === 'sold' && h.key === key && h.date === when)) return false;     // done already
          if (!onWall(c, key)) throw Object.assign(new Error('Someone just bought it'), { status: 409 });     // (or it was just taken down)
          const s = c.showcase || {};
          c.showcase = { ...s, destroyed: [...(s.destroyed || []), key], cards: (s.cards || []).filter((x) => `s-${x}` !== key) };
          c.cash = (c.cash || 0) + price;
          c.history = [...(c.history || []), { sale: 'sold', key, other: id, otherName: buyer.name, net: price, result: `${buyer.name} bought and destroyed your ${it.label}`, date: when }];
        });
      } catch (e) {                                          // give the buyer their money back
        await refundBuy(id, key, when);
        throw e;
      }
      const done = await updateCareer(id, (c) => {           // the purchase went through: its record is cleared
        const left = (c.pendingBuys || []).filter((p) => !(p.key === key && p.when === when));
        if (left.length === (c.pendingBuys || []).length) return false;
        c.pendingBuys = left;
      });
      return send(200, { ok: true, price, cash: done.cash });
    }
    // ---- THE TROPHY RACE (troRegistry above): who owns what; buy a piece no one owns; sell one of yours back
    if (action === 'trophies' || action === 'buytrophy' || action === 'selltrophy') {
      const S = await getSeason(), now = troNow(), reg = await troRegistry(S);
      const owners = () => Object.fromEntries(Object.entries(reg).filter(([, e]) => e.live.length).map(([t, e]) => [t, e.live.map((o) => plain(o.name).slice(0, 12))]));
      if (action === 'trophies') return send(200, { owners: owners(), week: troWeek(S, now), start: troStart(S) });
      const t = String(b.id || ''), T = TROPHY_BASE[t];
      if (!T) return send(400, { error: 'Which piece?' });
      const e = reg[t], when = Date.now();
      if (action === 'buytrophy') {
        if (e && e.live.length) return send(409, { error: e.live.some((o) => o.id === id) ? 'It\'s in your case already' : `${e.live.map((o) => o.name).join(' and ')} own${e.live.length > 1 ? '' : 's'} it`, owners: owners() });
        const price = troPrice(t, S, now);
        if (b.price !== price) return send(409, { error: `The price has changed: it's $${price.toLocaleString('en-US')} this week`, price });
        const [nm] = await redis([['HGET', `golf:user:${id}`, 'name']]), name = NAME_RE.test(String(nm)) ? nm : id;
        // first, the piece (only if its owners are still the ones just read: whoever gets here first has it), then the money
        const mine = JSON.stringify([{ id, name, paid: price, at: when }]);
        const [ok] = await redis([['EVAL', TRO_SET, 1, troKey(S), t, e ? e.raw : '', mine]]);
        if (!ok) return send(409, { error: 'Someone just bought it', owners: owners() });
        try {
          const c = await updateCareer(id, (c) => {
            if (c.trophies.includes(t)) throw Object.assign(new Error('It\'s in your case already'), { status: 409 });
            if ((c.cash || 0) < price) throw Object.assign(new Error(`You need $${price.toLocaleString('en-US')} to buy it`), { status: 400 });
            c.cash -= price; c.trophies = [...c.trophies, t];
            c.troPaid = { ...(c.troPaid && typeof c.troPaid === 'object' ? c.troPaid : {}), [t]: price };
            c.history = [...(c.history || []), { sale: 'trophy', tro: t, net: -price, result: `bought the ${T[1]} for the trophy room`, date: when }];
          });
          return send(200, { ok: true, price, cash: c.cash });
        } catch (err) {                                      // (not paid for: back on sale)
          try { await redis([['EVAL', TRO_SET, 1, troKey(S), t, mine, '']]); } catch { /* the check lets it go anyway */ }
          throw err;
        }
      }
      // selling back: 75% of this week's price, and the piece is back on sale
      const price = troSell(t, S, now);
      if (b.price !== price) return send(409, { error: `The price has changed: the shop pays $${price.toLocaleString('en-US')} this week`, price });
      const c = await updateCareer(id, (c) => {
        if (!c.trophies.includes(t)) throw Object.assign(new Error('It isn\'t in your case'), { status: 404 });
        c.trophies = c.trophies.filter((x) => x !== t); c.cash = (c.cash || 0) + price;
        if (c.troPaid && typeof c.troPaid === 'object') { c.troPaid = { ...c.troPaid }; delete c.troPaid[t]; }
        c.history = [...(c.history || []), { sale: 'trophy', tro: t, net: price, result: `sold the ${T[1]} back to the shop`, date: when }];
      });
      // off the list (if this fails, the check above lets it go anyway: the career no longer has it)
      if (e) { const left = e.owners.filter((o) => o.id !== id); try { await redis([['EVAL', TRO_SET, 1, troKey(S), t, e.raw, left.length ? JSON.stringify(left) : '']]); } catch { /* as above */ } }
      return send(200, { ok: true, price, cash: c.cash });
    }
    if (action === 'players') {
      const [ids] = await redis([['SMEMBERS', 'golf:players']]);
      const list = (ids || []).slice(0, 200);
      // (online: for a live 1v1, the friend must be here now. One GET a player: the same "seen" the admin page reads)
      const [sums, seen] = await Promise.all([summaries(list), mget(list.map((p) => `golf:seen:${p}`))]), now = Date.now();
      const players = sums.map((s, i) => (s ? { ...s, online: +seen[i] > now - ONLINE_MS } : s)).filter((s) => s && NAME_RE.test(String(s.name)))     // (audit 3.3: the summaries)
        .map((s) => ({ name: s.name, tierMax: s.tierMax, cash: s.cash, rep: s.rep, handicap: s.handicap, rounds: s.rounds, trophies: s.trophies, online: s.online, slams: s.slams || 0 }));
      return send(200, { players });
    }
    if (action === 'password') {                             // change your password (audit 3.7)
      if (isAdmin(id)) return send(400, { error: 'The admin password is set on the server' });
      const locked = await pwLocked(id);
      if (locked) return send(429, { error: locked });
      const user = await userOf(id), old = String(b.old || '').slice(0, 128), pw = String(b.password || '');
      if (!user.hash || !(await pwMatches(old, user))) { await pwFailed(id); return send(401, { error: 'Your current password is wrong' }); }
      if (pw.length < PW_MIN || pw.length > 128) return send(400, { error: pw ? 'Passwords are at most 128 characters' : 'Type a new password' });
      const salt = crypto.randomBytes(16).toString('hex');
      await redis([['HSET', `golf:user:${id}`, 'salt', salt, 'hash', await hashPw(pw, salt)]]);
      // every other sign-in of this profile ends (audit 3.9): this one stays
      const tok = tokenOf(req), [all] = await redis([['SMEMBERS', `golf:sessions:${id}`]]);
      const others = (all || []).filter((t) => t !== tok);
      if (others.length) await redis([...others.map((t) => ['DEL', `golf:sess:${t}`]), ...others.map((t) => ['SREM', `golf:sessions:${id}`, t])]);
      return send(200, { ok: true, signedOut: others.length });
    }
    return send(400, { error: 'Unknown action' });
  } catch (e) {
    return send(e.status || 500, { error: e.status ? e.message : 'Profiles unavailable' });
  }
};
