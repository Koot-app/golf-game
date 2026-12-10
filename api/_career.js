// Shared career helpers for the API (Vercel doesn't deploy files starting with "_" as endpoints).
//
// A stored career is whatever a browser sent (api/profile.js save / signup), so the server never trusts its shape
// (audit 3.2: one player's save with `rounds: "xxx"` broke the sign-in list and Friends for everybody, and a career
// with `history: "x"` blocked a friend's payout). normCareer() repairs a career on its way in; the readers below cope
// with a bad one anyway (careers saved before this check).

const arr = (v) => (Array.isArray(v) ? v : []);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const tierOf = (v) => ([1, 2, 3, 4].includes(v) ? v : 1);          // (4: the Tour, COURSE4_PLAN.md)
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
// a short line of text with nothing that could be markup (for anything shown to other players; "&" stays, as in
// "3 & 2": without "<" it can't start a tag, and the page escapes it anyway)
const plain = (s) => String(s ?? '').replace(/[<>"'`\\]/g, '').slice(0, 200);
const strs = (a, n) => arr(a).filter((x) => typeof x === 'string').slice(-n);

// the handicap rounds that are well formed: { gross, par, tier, date } with numbers
const goodRounds = (c) => arr(c && c.rounds).filter((r) => obj(r) && Number.isFinite(r.gross) && Number.isFinite(r.par) && [1, 2, 3, 4].includes(r.tier) && Number.isFinite(r.date));

// a career's handicap (M2) — the same as handicapOf() in index.html: keep both alike
const HCP = { rating: { 1: 0, 2: 1.5, 3: 3, 4: 4.5 }, recent: 10, best: 4, factor: 0.96, min: 3 };
function handicapOf(c) {
  const r = goodRounds(c).slice(-HCP.recent);
  if (r.length < HCP.min) return null;
  const d = r.map((x) => x.gross - x.par - (HCP.rating[x.tier] || 0)).sort((a, b) => a - b).slice(0, HCP.best);
  return Math.round((d.reduce((a, b) => a + b, 0) / d.length) * HCP.factor * 10) / 10;
}

// repair a career's shape in place: the fields the server and other players read get the right types (bad entries are
// dropped, not refused, so a player's own game keeps saving)
function normCareer(c) {
  c.cash = num(c.cash); c.rep = num(c.rep);
  c.tier = tierOf(c.tier); c.tierMax = Math.max(c.tier, tierOf(c.tierMax));
  if (!obj(c.stats)) c.stats = {};
  for (const k of ['power', 'dex', 'composure', 'perception']) c.stats[k] = Number.isFinite(c.stats[k]) ? c.stats[k] : 1;
  if (!obj(c.bag)) c.bag = {};
  for (const k of ['out', 'putters', 'snapped', 'pvpSeen', 'saveIds']) c[k] = arr(c[k]);
  c.spares = arr(c.spares).filter(obj).slice(-60);          // (the clubs replaced in the pro shop, kept in the locker)
  // (audit 1.6: the server's own records in a career: the challenges holding a stake, and wall purchases not yet done)
  c.escrow = arr(c.escrow).filter((x) => typeof x === 'string').slice(-50);
  c.pendingBuys = arr(c.pendingBuys).filter(obj).slice(-20);
  c.history = arr(c.history).filter(obj);
  c.rounds = goodRounds(c);
  c.cards = arr(c.cards).filter((x) => obj(x) && typeof x.id === 'string' && Array.isArray(x.sc) && Array.isArray(x.pars));
  c.trophies = strs(c.trophies, 200);
  c.titles = arr(c.titles).filter(obj);
  c.season = seasonOf(c);                                   // (seasons: the season it belongs to, and the ones before it)
  c.past = arr(c.past).filter(obj).slice(-40);
  if (c.showcase !== undefined) {
    const s = obj(c.showcase) ? c.showcase : {};
    c.showcase = { ...s, hide: strs(s.hide, 300), cards: strs(s.cards, 100), destroyed: strs(s.destroyed, 300) };
  }
  return c;
}

// GRAND SLAM CHAMPION (user request 2026-12-09: winning all five invitationals in a row, the merchandise line, should
// put "some kind of title in your name"): how many times a career has done it (index.html slamsOf: the same). For
// good: a new season keeps it (freshCareer). A career from before the count: its line's count (merch.n).
const slamsOf = (c) => Math.min(99, Math.max(0, Math.floor(num(c && c.slams) || (obj(c && c.merch) ? num(c.merch.n) : 0))));
// a player's summary for the lists (audit 3.3: the sign-in screen and Friends read these, not the whole careers)
const summaryOf = (c, id) => ({
  id, name: plain(c.name).slice(0, 12), tierMax: tierOf(c.tierMax), cash: num(c.cash), rep: num(c.rep), handicap: handicapOf(c),
  rounds: goodRounds(c).length, last: num(c.stamp), trophies: strs(c.trophies, 40), season: seasonOf(c), slams: slamsOf(c),
});

// a settled challenge's result from one player's side: the word their history line starts with
const outcomeFor = (res, p) => (res.kind === 'refund' ? 'refunded' : !res.winner ? 'halved' : res.winner === p ? 'won' : res.kind === 'played' ? 'lost'
  : res.kind === 'expired' ? 'lost (out of time)' : 'lost (forfeit)');

// A settled friends invitational (api/challenge.js, kind 'inv') as head-to-head results (user request, 2026-11-20): one
// per other player in the field. You beat a player you finished ahead of (stroke play: the lower net total; skins: the
// more money), lose to one ahead of you, halve with one level; a forfeit (or running out of time) is behind everyone
// who finished. The money against each: (your net − theirs) ÷ the field, so the pairs add up to exactly what you won or
// lost (stroke play, winner takes all: the winner is a stake up on each player, two losers are level). Written into each
// player's history line as `vs` (api/challenge.js payOut), and rebuilt from the record for a visited trophy room
// (api/profile.js); index.html's h2h() and rivalItems() count them.
function invPairs(ch, who) {
  const F = arr(ch && ch.field), res = ch && ch.result;
  if (!res || res.kind === 'refund' || !F.includes(who) || !res.net) return [];
  const ff = (ch.forfeits && typeof ch.forfeits === 'object') ? ch.forfeits : {}, st = arr(res.standings);
  const metric = (p) => (ff[p] ? -Infinity : ch.format === 'skins' ? num(res.net[p]) : (() => { const s = st.find((x) => x && x.p === p); return s ? -num(s.net) : -Infinity; })());
  return F.filter((p) => p !== who).map((o) => {
    const a = metric(who), b = metric(o);
    return { id: o, name: plain((ch.names || {})[o] || o).slice(0, 12), r: a > b ? 'won' : a < b ? 'lost' : 'halved', net: Math.round((num(res.net[who]) - num(res.net[o])) / F.length) };
  });
}

// THE CAREER COURSES (course records, user request 2026-12-02): each circuit's course, its name, its pars (index.html
// HOLES, HOLES_T2..T4; the same as api/leaderboard.js PARS_BY_COURSE) and a rival match's green fee there (index.html
// MATCH.fee). Keep all three alike.
const COURSES = {
  1: { name: 'Rolling Pines Muni', pars: [5, 3, 4, 4, 3, 5, 4, 3, 4], fee: 10 },
  2: { name: 'Cedar Hollow Golf Club', pars: [4, 5, 4, 4, 3, 4, 3, 5, 4], fee: 60 },
  3: { name: 'Hawthorne Country Club', pars: [4, 4, 4, 5, 4, 3, 5, 3, 4], fee: 300 },
  4: { name: 'Blackwater National', pars: [4, 4, 4, 3, 5, 4, 3, 5, 4], fee: 1500 },
};

// ---- SEASONS (user request, 2026-12-02). Careers run in seasons; when a new one starts, every career starts over from
// the beginning (the profile, its name and password, its friends stay). golf:season (api/_redis.js getSeason) holds
// the season now and when the next one starts, which the admin page sets. Nothing runs at the moment it starts: each
// career is started over the first time the server touches it after that (a sign-in, a load, a save, a payout:
// api/_redis.js updateCareer), with a line for the season it finished in `past`. A career with no `season` is from
// season 1. The course records are per season (recKey).
const seasonOf = (c) => (c && Number.isInteger(c.season) && c.season > 0 ? c.season : 1);
// a new career's start: the same as index.html CAREER and newCareer() (keep them alike)
const FRESH = {
  cash: 150, rep: 0, tier: 1, stats: { power: 2, dex: 2, composure: 2, perception: 2 },
  bag: { 0: 'd-xr16', 3: 'h-xr', 5: 'i-ap1', 7: 'i-ap1', 9: 'i-ap1', 10: 'i-ap1', 12: 'w-sm6' }, putter: 'p-wh2',
};
// how a career finished its season, for the next one's `past` (held: the courses whose record it held at the end)
const seasonLine = (c, end, held) => ({
  season: seasonOf(c), end, tierMax: tierOf(c.tierMax), cash: Math.round(num(c.cash)), rep: num(c.rep), handicap: handicapOf(c),
  rounds: goodRounds(c).length, wins: arr(c.history).filter((h) => obj(h) && h.npc && num(h.net) > 0).length,
  trophies: strs(c.trophies, 400).length, titles: arr(c.titles).length, records: arr(held).filter((t) => COURSES[t]),
});
// the career this one becomes in season S (S = { no, start }): the start of the game, with the old one's look (seed),
// the results it has already seen (pvpSeen) and its past seasons
function freshCareer(old, S, held = []) {
  const now = Date.now();
  return {
    v: 1, name: old.name, seed: Number.isInteger(old.seed) ? old.seed : (Math.random() * 2 ** 31) >>> 0, season: S.no, slams: slamsOf(old),
    past: [...arr(old.past).filter(obj), seasonLine(old, S.start || now, held)].slice(-40),
    cash: FRESH.cash, rep: FRESH.rep, tier: FRESH.tier, tierMax: FRESH.tier, stats: { ...FRESH.stats },
    bag: { ...FRESH.bag }, snapped: [], putter: FRESH.putter, out: [], putters: [FRESH.putter], spares: [],
    unlocks: { draw: false, fade: false, stinger: false, high: false, flop: false, spin: false, deck: false },
    match: null, history: [], rounds: [], cards: [], pvpSeen: strs(old.pvpSeen, 200), trophies: [], titles: [],
    escrow: [], pendingBuys: [], created: now, stamp: now,
  };
}
// a course record's key in a season (season 1's are the ones from before seasons)
const recKey = (t, season = 1) => (season > 1 ? `golf:rec:s${season}:${t}` : `golf:rec:${t}`);

// ---- THE TROPHY RACE (user request, 2026-12-05: the trophy room's pieces count toward your wealth on the money list,
// "appreciate in value ... compound regardless of whether you bought them or whether they're in the for sale category
// still", and "only one player can own them. That way it's kind of a race"). Each piece has one owner a season (the
// server's list: api/profile.js troRegistry). Its price goes up TRO.rate every week of the season, compounding, for
// TRO.weeks weeks (the user's choices: 10% a week, stopping at 13; 15% from 2026-12-07), the same price for a piece on sale and one in a
// case. An owner can sell one back to the shop for TRO.sell of that week's price, and it goes back on sale. Season 1
// has no start date: its weeks count from TRO.s1 (Monday 7 December 2026, midnight US Eastern, as season 2's start).
// The same numbers and formula are in index.html (TROPHIES, troPrice): keep both alike.
const TROPHY_BASE = {
  ledger: [1250, 'match ledger'], gutta: [2000, 'gutta-percha ball'], mashie: [3750, 'hickory mashie'], persimmon: [6000, 'persimmon driver'],
  longnose: [9000, 'long-nose putter'], featherie: [15000, 'featherie ball'], flag: [22500, 'signed 18th-hole flag'], jug: [37500, 'silver claret jug'],
  blazer: [50000, 'champion\'s tartan blazer'], goldputter: [75000, 'golden putter'],
};
const TRO = { rate: 0.15, weeks: 13, sell: 0.75, s1: Date.UTC(2026, 11, 7, 5, 0, 0), week: 7 * 86400000 };
const troStart = (S) => (S && S.no > 1 && S.start > 0 ? S.start : TRO.s1);
const troWeek = (S, now = Date.now()) => Math.max(0, Math.min(TRO.weeks, Math.floor((now - troStart(S)) / TRO.week)));
const troPrice = (id, S, now = Date.now()) => (TROPHY_BASE[id] ? Math.round((TROPHY_BASE[id][0] * (1 + TRO.rate) ** troWeek(S, now)) / 10) * 10 : 0);
const troSell = (id, S, now = Date.now()) => Math.round((troPrice(id, S, now) * TRO.sell) / 10) * 10;
// a career brought from a PC to a new profile: its pieces go back to the shop, at what they cost (each piece has one
// owner, and only the server's list says who: one bought on a PC was never in the race)
function unbringTrophies(c) {
  if (!obj(c)) return c;
  const paid = obj(c.troPaid) ? c.troPaid : {}, own = strs(c.trophies, 200).filter((t) => TROPHY_BASE[t]);
  c.cash = num(c.cash) + own.reduce((s, t) => s + (num(paid[t]) || TROPHY_BASE[t][0]), 0);
  c.trophies = []; delete c.troPaid;
  return c;
}

module.exports = { arr, num, tierOf, plain, strs, goodRounds, HCP, handicapOf, normCareer, outcomeFor, summaryOf, slamsOf, invPairs, COURSES,
  seasonOf, FRESH, freshCareer, recKey, TROPHY_BASE, TRO, troStart, troWeek, troPrice, troSell, unbringTrophies };
