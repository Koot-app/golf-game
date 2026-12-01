# Course 4 plan: a fourth course, traced from screenshots

Written 2026-11-27 as a handoff. The reader is whoever builds it (possibly another model) and has none of the
conversation.

**Status: built 2026-11-27, all five stages, with the four defaults in section 3** (holes 10 to 18, arcade and career,
"Blackwater National" and "The Tour", invented green slopes). Where the build differs from the plan:

- **Fairway width 0.85** (stage 5 revisited decision 6, as the plan allowed): as traced the landing zones averaged 38
  yds, wider than the muni's 31. At 0.85 they are 32 (Hawthorne 27).
- **Green slopes about 40% steeper** than first written, to average 1.6% like Hawthorne's. The greens are large, as
  traced (906 sq yds on average against Hawthorne's 529).
- **A lay-up rule for the club suggestion** (`wetOnLine` in `suggestClub`): hole 2's pond starts 270 yds out, inside a
  stock drive, and the tee always suggested the driver. A club whose ball would come down or finish in water on the line
  is no longer suggested unless the shot is at the pin. No earlier course has water there, so nothing else changes.
- **The invitationals' field** (`tourField`): the twelve rivals for tiers 1 to 3 as before, all sixteen at the new
  Blackwater Championship, so the old events keep their fields and seeded scores.
- **The tier cards are two by two**, and Hawthorne's description no longer says "the hardest test".
- Tests: `tools/test/course-t4.js` (stage 2), `tools/test/career-t4.js` (stage 4), a tier 4 section in `inv-api.js`,
  course 4 in `arcade.js`, `arcade-site.js` and `course-compare.js`.

## 1. What was asked

The user pasted 20 GPS-app screenshots of a real course and asked for a plan to "create this golf course and add it to
the game". There are ten hole overviews (holes 9 to 18, from the black tees) and ten close-ups of the same holes'
greens. The two earlier traced courses (Cedar Hollow, tier 2, and Hawthorne, tier 3) were built the same way, so this
one goes through the same pipeline.

Standing rules from the user that apply here:

- Recreate the layout as closely as the engine allows, but **never put the real club's name in the game**. The course
  gets a made-up name.
- The repo is public. **The screenshots must not be committed.** They are saved locally in `tools/course/shots/t4/`,
  which `.gitignore` now excludes.
- The courses must get harder from the first to the last. Until now "the third course is the hardest"; a fourth course
  this long becomes the new hardest (see section 3).
- Edit the trace file and regenerate. Never hand-edit a generated `HOLES_Tn` block in `index.html`.
- Every `index.html` change needs `node tools/arcade/build.js` and the rebuilt `arcade/` committed with it. Commit
  only when the user asks.

## 2. The source material

Files in `tools/course/shots/t4/` (1080 x 2340 phone screenshots; the Read tool shows them at 923 x 2000, which is the
pixel space `trace-lib.js` expects):

- `h09.jpg` to `h18.jpg`: the hole overviews, tee at the bottom, with the app's aiming line and yardages.
- `g09.jpg` to `g18.jpg`: the green close-ups (green outline, greenside bunkers, water by the green).

What the app's header says for each hole (black tees):

| Hole | Par | Yards | Handicap | Aiming line legs (yds) |
|---|---|---|---|---|
| 9 | 4 | 380 | 9 | 191, 183 |
| 10 | 4 | 434 | 6 | 244, 185 |
| 11 | 4 | 352 | 10 | 239, 118 |
| 12 | 4 | 455 | 4 | 246, 205 |
| 13 | 3 | 199 | 12 | 188 to the middle (175 front, 202 back) |
| 14 | 5 | 577 | 8 | 228, 175, 155 |
| 15 | 4 | 481 | 2 | 237, 239 |
| 16 | 3 | 200 | 18 | 205 to the middle (192 front, 217 back) |
| 17 | 5 | 603 | 14 | 259, 178, 154 |
| 18 | 4 | 382 | 16 | 183, 188 |

Not supplied: green slopes (the app's "Green Maps" are behind its paywall), elevation, the other tees' yardages, a
course guide. Section 6 says what to do about each.

## 3. Decisions

The first four are the user's to confirm. Each has a default so the build can start; the stages in section 7 are
ordered so that a different answer changes little.

1. **Which nine holes.** Ten were supplied and the game plays nine. **Default: holes 10 to 18** (the back nine: par 36,
   3,683 yds, finishing by the clubhouse). In the game they are Hole 1 to Hole 9. Hole 9's screenshots stay in the
   folder unused. The alternative is 9 to 17 (par 36, 3,681 yds).
2. **Where it sits in the game.** **Default: both.** It becomes arcade course 4 with its own Top 10 (stage 3), and a
   fourth career circuit above Hawthorne (stage 4). The arcade part is small and worth shipping first. If the user
   wants arcade only, stop after stage 3.
3. **The name.** Default: **Blackwater National** (short name "Blackwater"), circuit name **"The Tour"** (the game is
   Back Nine Tour, and this is a back nine). Any name works; it appears in `TIERS[4].course` and a few strings.
4. **Green slopes.** Default: invented, in the style of section 6.4. If the user can supply the green maps or describe
   the slopes, use those instead.

Defaults that are mine, not the user's:

5. **Tees.** Played from the black tees as traced (3,683 yds, against Hawthorne's 3,329). No `back` shift.
6. **Fairway width.** As traced (`build('HOLES_T4', H)` with no `width` option). The difficulty comes from length,
   water and wind, so the fairways don't need Hawthorne's 0.78 squeeze. Revisit after `course-compare` (stage 5).
7. **Set-up numbers.** `TIERS[4]`: `stimpAdd: 3, windMult: 1.4, obMult: 0.8, treeMult: 1.5, bunkerDepth: 1.3`. Starting
   values, tuned in stage 5.

## 4. How a traced course works today

Read these before starting; all line numbers are as of 2026-11-27 and will drift.

- `tools/course/trace-lib.js` (72 lines) documents the trace fields in its header and exports `build(name, H, opts)`
  plus the green-outline helpers `kidney(at, a2, a3)`, `egg(at, a)`, `peanut(a)`. `build` scales each hole so the
  length of `ref` (the app's aiming line, in pixels) equals `yds`, turns every pixel point into yards from the tee,
  and writes the block into `index.html` between `      const HOLES_T4 = [` and
  `      // (end of HOLES_T4: generated by tools/course)`. Both marker lines must exist first. It throws if a pin is
  too near its green's edge.
- `tools/course/t3-trace.js` is the best model to copy: it has the tee below the screenshot (its hole 7), a creek as a
  thin `water` ellipse with `fescue` round it, `gaps` in the fairway, single `trees`, and `treeGap`.
- `index.html`, about lines 10230 to 10510: the `HOLES`, `HOLES_T2`, `HOLES_T3` blocks and the comment that explains a
  hole's fields.
- `index.html`, `TIERS` (about line 10818), `holesFor`, `useCourse`, `variantDef`, `setCourse`: how a course is
  selected. `variantDef` has an `indexOf` chain over `HOLES_BASE`, `HOLES_T2`, `HOLES_T3` that must gain `HOLES_T4`.
- `seatGreensideBunkers` (about line 10539) loops over `[...HOLES, ...HOLES_T2, ...HOLES_T3]`; add `...HOLES_T4`.
- Checking tools (need the dev server: `node tools/test/devserver.js 8090`):
  - `node tools/test/probe.js "http://127.0.0.1:8090/?nohome" t4-map @tools/test/course-map.js "window.__tier = 4" map`
    draws the nine holes as a contact sheet in `tools/test/out/t4-map.png`; `window.__only = i` draws one hole large.
  - `tools/test/course-compare.js` measures every course on the same numbers. It loops over `[1, 2, 3]`; add 4.

## 5. Reading of each hole

Read from the screenshots, tee at the bottom. Pixel points are in the 923 x 2000 display space and are **starting
values: open each image and correct them** before relying on them. "Left" and "right" are as the player sees them.

**Hole 10 (game hole 1), par 4, 434, hcp 6.** `ref` about `[[452, 1556], [260, 900], [459, 401]]`. The fairway runs up
and to the left past a hedge by the tee, then bends right to the green: a dogleg right round a block of trees on the
inside corner. A cart path follows the left edge. Two bunkers in the left rough past the landing area (about
`[268, 715]` and `[232, 800]`). The green is two lobes with a waist (`peanut`), the long axis roughly toward the
fairway, with three bunkers: back left, left in the waist, right in the waist (see `g10.jpg`). Maintenance buildings
on the right are not modelled.

**Hole 11 (game hole 2), par 4, 352, hcp 10.** `ref` about `[[462, 1568], [623, 776], [458, 400]]`. The fairway runs up
the right side between tree lines. The second shot is 118 yds back to the left, over the left half of a pond that sits
between the end of the fairway and the green (centre about `[560, 570]`, long axis up the hole; `g11.jpg` shows it
reaching the green's front right edge). The green is a rounded oval. One bunker right of it, a pot bunker behind. A
`gaps` entry ends the fairway at the pond.

**Hole 12 (game hole 3), par 4, 455, hcp 4.** `ref` about `[[464, 1570], [568, 938], [460, 390]]`. Long and narrow
between two tree lines, drifting right off the tee and back left to the green. No bunkers at all. An open hay field
lies beyond the trees on the left for the whole hole: treat it as out of bounds with a low `ob`, and consider a strip
of `fescue` along the left of the landing area. The green is a long oval, deeper than wide (`egg`), in a clearing.

**Hole 13 (game hole 4), par 3, 199, hcp 12.** Tee about `[470, 1528]`, green centre about `[462, 435]`; `ref` is the
straight line and `yds` is 199 (the app's 188 is to the middle from where the marker stood; use the card). A creek
crosses the hole twice: once about 80 yds from the tee (not in play) and again immediately in front of the green,
then wraps round the green's right side and behind it (`g13.jpg`). Build the second creek from three or four thin
`water` ellipses following the curve. One bunker front left. Trees both sides. The green is nearly round with a
tongue at the front.

**Hole 14 (game hole 5), par 5, 577, hcp 8.** The tee is below the screenshot. Visible points: first target about
`[575, 1192]`, second target `[546, 715]`, green `[461, 303]`; the line leaves the bottom of the picture near
`[480, 1690]`. Place the tee as section 6.1 describes. A dead-straight corridor between tall tree lines, the fairway
narrowing toward the green. `g14.jpg`: a narrow green set at an angle (long axis back left to front right), pinched by
a bunker left and a bunker right, with a pot bunker about 45 yds short on the left. A pond far to the right at the
second landing area is out of play; leave it out or place it for looks.

**Hole 15 (game hole 6), par 4, 481, hcp 2.** `ref` about `[[464, 1602], [523, 991], [459, 343]]`. The hardest hole:
long, straight, tree-lined on both sides. `g15.jpg`: an oblong green with a small bunker left, a large one front left,
one right, and a pond front right about 15 yds from the green's edge, with marsh behind it. Model the marsh as
`fescue` round the pond.

**Hole 16 (game hole 7), par 3, 200, hcp 18.** Tee about `[470, 1535]`, green centre `[462, 420]`. A creek crosses about
70 yds short of the green and feeds a pond that sits front right, close to the green (`g16.jpg`). Bunkers: a long one
front right between the pond and the green, two front left, a small one right. The green is a rounded diamond.

**Hole 17 (game hole 8), par 5, 603, hcp 14.** The tee is below the screenshot. Visible points: first target about
`[427, 1247]`, second target `[418, 762]`, green `[469, 347]`. Three ponds line the left side from the first landing
area to the second (`x` under about 230, `y` from 520 to 1180), with marsh below them: water left all the way. Fairway
bunkers: a long one on the right between the targets (about `[468, 1070]`) and one left of the first target
(`[372, 1175]`). `g17.jpg`: a long green with a foot at the front left, a pot bunker behind, an S-shaped bunker down
the left (build from two or three ellipses), a long diagonal bunker down the right, a pot bunker short right.

**Hole 18 (game hole 9), par 4, 382, hcp 16.** `ref` about `[[460, 1550], [549, 1013], [463, 429]]`. Short, and covered
in sand: a cluster of three on the right of the landing area, a big multi-lobed one in the middle left about 100 yds
short of the green (two or three ellipses), more down the left, and three round the green. Houses on the right are
out of bounds (a low `ob`). `g18.jpg`: a long green set on a diagonal with a waist (`peanut`), a long bunker right, one
left, one front left.

Stroke index, from the handicaps (lowest handicap = stroke index 1; `build` works this out, but the server needs it
typed in, see stage 3): game holes 1 to 9 have **SI `[3, 5, 2, 6, 4, 1, 9, 7, 8]`** and **pars
`[4, 4, 4, 3, 5, 4, 3, 5, 4]`**.

## 6. Tracing rules and known gaps

1. **A tee below the screenshot (holes 14 and 17).** `build` sets the scale from the whole `ref` line, so the tee must
   be a point in it. Work out the scale from the visible legs (their app yardages over their pixel length), give the
   first leg `yds` minus the other legs' yardages (hole 14: 577 − 330 = 247; hole 17: 603 − 332 = 271), and put the
   tee that far back along the direction the line leaves the picture. `t3-trace.js` hole 7 did the same.
2. **Scale check.** After `build`, its console line for each hole prints yards per pixel and tee-to-green yards. On
   the par 3s the tee-to-green figure must be within a few yards of the app's "Mid" number. The app's legs usually sum
   to a few yards under the card; that is expected.
3. **Green size and bunkers come from the close-ups.** The close-ups have no scale of their own. Get it from the
   overview: measure the green's length there, convert with that hole's yards per pixel, and size everything in the
   close-up by proportion. Bunkers are plain ellipses; long or bent ones are two or three overlapping ellipses.
4. **Green slopes are invented** unless the user supplies them. Keep to how the other courses write `surface`
   (`tilt`, `bumps`, `tiers`). Default to back-to-front tilts of 0.008 to 0.016, with the tilt toward any water beside
   the green, one two-tier green (hole 14's long narrow one), and bolder contours on the two hardest holes (12, 15).
   Say in the trace file's header that the slopes are made up.
5. **Water.** Ponds are `water` ellipses and creeks are chains of thin ones. This course has far more water than any
   other (holes 11, 13, 15, 16, 17), and two greens with water wrapped round them. Check the drop flow on each
   (`openWaterDrop`): a ball that goes in past the green on hole 13 must get a sensible drop, not one in the creek.
6. **Not modelled, tell the user:** elevation (the ground is flat), cart paths, buildings, the bridge on 13, tree
   density differing side to side. Holes that are hard in life because they play uphill are just long here.
7. **The pin** must sit well inside the green (`build` throws above 0.55 of the way to the edge). On the two-lobe
   greens put it in a lobe, not the waist.

## 7. Build order

Each stage ends with a check. Don't start the next until it passes.

**Stage 1: the trace and a playable course.**
- Add the two marker lines for `HOLES_T4` to `index.html` after the `HOLES_T3` block, with an empty array between.
- Write `tools/course/t4-trace.js` modelled on `t3-trace.js`: nine hole objects in game order (real hole 10 first),
  `build('HOLES_T4', H)`. Trace `path` down the middle of the fairway, `stations` every 60 to 100 px with left and
  right half-widths, then the green, bunkers, water, fescue.
- Add `TIERS[4]` (section 3, with `holes: HOLES_T4`), `HOLES_T4` to `variantDef`'s `indexOf` chain and to
  `seatGreensideBunkers`.
- Check: `node tools/course/t4-trace.js` runs clean; the contact sheet (`window.__tier = 4`) matches each overview by
  eye, hole by hole, with `window.__only`; the lint passes; no page errors from the probe.

**Stage 2: play every hole.**
- With a probe, start each hole on course 4 and confirm: the tee shot has fairway to land on at 230 to 270 yds; each
  par 4 can be reached in two and each par 5 in three with the arcade bag (all stats 8); the par 3s can be reached
  with a club in the bag; `suggestClub` and the caddie's line don't aim into water; water drops work on 11, 13, 15, 16
  and 17; the greenside bunkers sit clear of their greens after seating.
- If hole 6 (481) or hole 3 (455) can't be reached in two with the arcade bag, shorten that hole's `yds` rather than
  the whole course, and record it in the trace file.
- Check: a full nine-hole round played through by probe finishes with a scorecard and no errors.

**Stage 3: the arcade.**
- `ARCADE` (about line 18234): add `{ id: 4, tier: 4, name: TIERS[4].course, short: '…', stars: 4, blurb: '…' }`. The
  home screen's course picker and the star display were laid out for three; fit a fourth at 1600, 1280 and phone
  widths. No money words in the blurb (it shows on the arcade site).
- `api/leaderboard.js`: add course 4 to `PARS_BY_COURSE` (`[4, 4, 4, 3, 5, 4, 3, 5, 4]`). Its Redis key becomes
  `golf:lb:9h:c4` through the existing `keyOf`. `arcade/api/leaderboard.js` is generated by `tools/arcade/build.js`.
- Tests: extend `tools/test/arcade.js` and `tools/test/arcade-site.js` (both list the courses) to cover course 4.
- Check: both pass on 8090 and on the arcade server (`node tools/test/devserver.js 8091 arcade`); a round on course 4
  posts to its own board and not to another course's.

**Stage 4: the career circuit.** Everything that lists tiers 1 to 3 must learn 4. Found by search on 2026-11-27;
search again for `[1, 2, 3]`, `tierMax`, `tier: 3` and `TIERS[3]` before trusting this list.
- `index.html`: `CAREER.tiers[4]`; `renderTiers` (`[1, 2, 3].map`, and its grid is three cards wide); `tierReqs(4)`
  and the join branch in `tierClick` (it is written for tier 3 only: `data-join="3"`, `TIERS[3].entry`); the friends
  forms (four places filter or map `[1, 2, 3]`); `MATCH.fee[4]` and `MATCH.rep.win[4]`; four new rivals in `NPCS` with
  `tier: 4`; `LUX_QUIP[4]`; an invitational for the tier in the tournaments list (next to the Hawthorne ones); a
  trophy for opening the circuit (next to `resort` and `member`); `HCP.rating[4]`; `CH_LOBBY[4]` and `CH_SHOP[4]`
  with a fourth lobby scene and shop theme in `chScene` (each course has its own, built 2026-11-21: same floor plan,
  the menu signs hang at fixed spots).
- Server: `api/_career.js` (`tierOf` and `goodRounds` accept `[1, 2, 3]`; `HCP.rating` must match the client's);
  `api/challenge.js` (`SI_BY_TIER[4] = [3, 5, 2, 6, 4, 1, 9, 7, 8]`, `PARS_BY_TIER[4]`, and two
  `[1, 2, 3].includes(tier)` checks).
- Suggested numbers, to be tuned with `tools/test/econ-sim.js`: opens at reputation 320 (the top rank's threshold)
  with a $25,000 membership and a title at Hawthorne; match fee $1,500; reputation for a win 50; `HCP.rating[4]` 4.5.
- A saved career with `tier: 4` loaded by an older client or the server must not break: `tierOf` clamps unknown tiers
  to 1 today, so deploy the server change with the client.
- Tests: `tools/test/match-rules.js`, `inv-api.js`, `inv-ui.js`, `pvp-round.js`, `regress-handicap.js`, `sec-api.js`
  all still pass; add a tier 4 challenge to the API test.
- Check: a new career can't see tier 4 open; an admin-boosted career can join, play a match there, and a friend
  challenge on course 4 settles with the right strokes.

**Stage 5: difficulty and finish.**
- Add tier 4 to `tools/test/course-compare.js` and run it. Course 4 must be the longest and have the most water. It
  should be no easier than Hawthorne on green speed and wind. Its fairways may be wider. Tune `TIERS[4]` and, if
  needed, a `width` option, then update the comment in `course-compare.js` that says the third course is the hardest.
- Update the memory notes and any comments that say "three courses".
- Rebuild `arcade/`, run the lint and the full test set, and wait for the user to ask for the commit.

## 8. Pitfalls

- `build` rewrites `index.html` in place. Run it with `--print` first.
- `HOLES` is spliced in place by `useCourse`; anything that caches hole data by index must be cleared the way
  `holeGeomCache` is.
- The arcade board for course 1 uses the bare key; courses above 1 get `_c<id>` (client) and `:c<id>` (server). Don't
  renumber existing courses.
- The friends forms only offer a course both players have open (`tierMax`), so course 4 can't be used in a challenge
  until stage 4 is in.
- Stroke index and pars are typed twice (generated in `index.html`, typed in `api/challenge.js` and
  `api/leaderboard.js`). If the trace's `hcp` or `par` values change, change the server's too.
