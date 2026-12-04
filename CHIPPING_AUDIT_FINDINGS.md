# Chipping audit — findings

An audit of the chip shots' flight and landing (2026-12-03), asked for after the flop was found to carry too far: "a
flop shot should just be very open club face, high trajectory, and pretty much stop or roll backwards when it lands",
with one constraint: a flop must still get out of any deep bunker. It follows the layout of `SWING_AUDIT_FINDINGS.md`
and `PUTTING_AUDIT_FINDINGS.md`.

**Summary.**

- The flop flew like a slightly higher High Soft chip that happened to go 46–55 yds (C1), and ran on 1–2 yds after
  landing (C2). Both fixed 2026-12-03.
- Every other chip had a cliff in its roll: at certain lengths a 1% longer backswing finished up to 6 yds SHORTER, and
  More spin could roll further than Normal (C3). Fixed 2026-12-03 on the user's go-ahead: more swing now always
  finishes further, and the rolls sit in the middle of where they used to jump between.
- The rest measured sound: launch angles, spin, the carry-to-roll ladder from 7 iron to lob wedge, the lies, the wind
  (C4, nothing to fix).
- Afterwards, by request: the chipping swing has its own scale. A full backswing in chip mode is at most 60% of the
  club's full swing, about half its full carry, instead of all of it, and the swing guide fits the landing spot, so the
  LANDING band sits well back and is up to four times as wide (C5, C6).

**How it was tested.** `tools/test/chip-audit.js` calls `computeImpact`, `createChip` and `stepChip` directly: a stock
strike (no scatter) from flat ground to a flat Stimp 11.5 green, no wind, Power 5 unless it says otherwise
(`window.__power = 8` is the arcade bag). No hand is assumed.

```
node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - "@tools/test/chip-audit.js" 0 chip-audit
```

Sections: A by backswing, B by carry (the same landing spot played each way), C out of sand, D the flop off every lie,
E the runners, F a 1% backswing sweep (does more swing always finish further), G wind, H spin control.

**Backswing percentages in C1 to C4** are as they were measured, when a chip's 100% was the club's full swing. Since
C5 a stock, low or High Soft chip's percentage is that number divided by 0.6 (a "25% swing" is now 42%); the shot
itself, and every yardage here, is the same. The flop's percentages are unchanged.

---

## C1. The flop carried 46–55 yds and flew barely higher than a High Soft chip — fixed 2026-12-03

**Was.** The flop added 10° of loft (`flopLoft`) and kept 68% of the ball speed (`flopSpeed`), and every launch in the
game was capped at 55°. A lob wedge's flop launched at 55° and a sand wedge's at 50°, against 40° and 36° for their
High Soft chips. At a full backswing the lob wedge carried 44 yds and the sand wedge 53 (46 and 55 at 110%): the whole
45 yd chipping range.

**Now.** `flopLoft` 20, `flopSpeed` 0.58, and a flop may launch up to `flopVlaMax` 70°. No other shot changed.

| Lob Wedge flop | launch | carry at 50% | at 100% | at 110% | apex of a 10 yd carry | backswing for 10 yds |
|---|---|---|---|---|---|---|
| before | 55° | 15.2 yds | 44.2 | 45.9 | 11 ft | 40% |
| after | 63° | 9.6 yds | 28.4 | 29.5 | 16 ft | 51% |

| Sand Wedge flop | launch | carry at 50% | at 100% | at 110% |
|---|---|---|---|---|
| before | 50° | 18.3 yds | 53.1 | 55.1 |
| after | 59° | 12.2 yds | 35.7 | 37.1 |

- The Power stat moves the top end: at Power 2 the lob wedge's flop tops out at 24 yds, at Power 8 (the arcade bag) 32,
  at Power 10 34. The sand wedge's: 32, 41, 43.
- Off other lies (lob wedge, 110%): light rough 25 yds, heavy rough 21, hardpan 28, sand 16.
- Out of sand a flop launches at 64° (sand wedge) to 68° (lob wedge); it was 55° with both, the cap.
- A flop set to a landing spot it cannot reach now says so in the top bar ("out of reach for a flop ... play a High
  Soft or a stock chip"); it said "take more club".

## C2. The flop ran on 1–2 yds after landing — fixed 2026-12-03

**Was.** A 10 yd lob wedge flop rolled 1.8 yds after it landed, a sand wedge's 2.3. `chipBounce` takes speed off a
landing ball by how steeply it comes down and by its spin times that steepness. A ball that comes down very steeply has
little speed along the ground left for its backspin to fight, so the spin should take a much larger share of it than a
rule in the steepness alone allows.

**Now.** On the first bounce of a steep landing (from a 50° descent, in full by 60°: `CHIP.gripFrom`, `gripFull`) the
ball keeps no more than a gripping ball does: 5/7 of its speed along the ground less 2/7 of its spin's surface speed.
The old rule already took more than that from anything fast or spinning hard, so only slow, steep landings changed:
the flop. Stock, High Soft and Low chips and full shots onto a green measure the same as before, to the decimal.

| 10 yd carry | comes down at | roll before | roll after |
|---|---|---|---|
| Lob Wedge flop | 65° (was 56°) | 1.8 yds | 0.5 yds |
| Sand Wedge flop | 61° (was 52°) | 2.3 yds | 1.0 yds |
| Lob Wedge flop out of sand | 70° (was 57°) | 1.7 yds | 0.1 yds |
| Lob Wedge flop, More spin (B) | 64° | — | 0.2 yds |
| Lob Wedge High Soft (unchanged by this; 3.7 after C3) | 42° | 3.3 yds | 3.3 yds |

Into a 10 mph wind a 15 yd flop now finishes a few inches behind where it landed.

**The constraint: a flop still gets out of every bunker.** `tools/test/bunker-audit.js` plays a lob wedge flop from
every square metre of every bunker (the suggested landing spot, a stock strike). See the results at the end of this
file.

**Side effect, left alone.** A cut or hook-spin flop kicks sideways on landing by at most half the speed it has left,
so with less speed left it kicks less at the same backswing (a 60% lob wedge flop swung 10° across: 0.84 yds before,
0.33 now, though that flop is also 9 yds shorter). At the same carry it is about the same for hook spin and half for
cut spin. The skills challenge's cut and hook-spin flops still pass (`tools/test/skills.js`).

## C3. More backswing could finish shorter: a cliff in every chip's roll — fixed 2026-12-03

**Was.** A 1% backswing sweep (section F). Each line is one cliff: the swing that finished furthest before it, the
next 1%, and the swing that first beat it again. The last column is the same three swings now.

| Chip | Just before | 1% more | Not beaten until | Now, the same three swings |
|---|---|---|---|---|
| Pitching Wedge low | 29% finished 38.5 yds | 30%: 32.7 yds | 35% | 33.5, 35.1, 40.6 yds |
| Pitching Wedge stock | 27%: 34.1 yds | 28%: 29.0 | 33% | 29.5, 31.2, 36.5 |
| Gap Wedge stock | 25%: 26.0 yds | 26%: 21.9 | 30% | 22.5, 23.7, 27.8 |
| Sand Wedge stock | 24%: 19.1 yds | 25%: 16.7 | 28% | 16.6, 17.9, 20.9 |
| Sand Wedge high | 21%: 13.6 yds | 22%: 12.5 | 24% | 12.1, 13.2, 14.9 |
| Lob Wedge stock | 23%: 14.1 yds | 24%: 12.9 | 26% | 12.6, 13.7, 15.4 |
| Lob Wedge high | 20%: 10.0 yds | 21%: 9.5 | 22% | 9.1, 10.0, 10.7 |

There was a second, smaller one at 8–11% backswing on the stock and low chips (a 1.5–2 yd carry), and bigger ones on
the low runners with an iron (a 7 iron lost 10 yds). The flops had none.

**Why.** After each bounce the ball either bounces again (if it leaves the ground faster than 0.7 m/s) or starts to
roll. Every bounce took its full share of the ball's speed along the ground however small the bounce was. So the swing
that was just long enough to earn one more tiny hop lost a quarter to a third of its rolling speed all at once.

**What it did in play.** The cliffs sat right where chips are played: a sand wedge chip that carries 9–10 yds, a
pitching wedge runner that carries 15. Either side of one, the same landing spot rolled out very differently (the sand
wedge: 10.0 yds of roll at 24%, 6.8 at 25%). The landing read's "flat roll" is computed from the same physics so it
showed the right number for the swing it expected, but a swing 1% off that could finish 2–6 yds from where the read
said. It was also why More spin could roll further than Normal: a sand wedge stock chip carrying 10 yds rolled 6.8 yds
on Normal and 8.9 on More, because More needs a 1% longer swing that sat on the other side of the cliff.

**Now** (`chipBounce`, `CHIP.hopFrom`, `CHIP.hopShare`). What the "one more bounce" takes is spread either side of the
line instead of landing all at once on the far side of it:

- a ball that only just starts rolling (it left its last bounce at nearly 0.7 m/s) pays up to 65% (`hopShare`) of
  what the bounce it just missed would have taken, growing from nothing for a ball that left the ground slowly;
- a bounce after the first costs by its size: 65% of its share when it is the smallest bounce there is, all of it
  once it is big enough to send the ball up for another one.

The two meet at the same price, so there is nothing left to fall off. A first bounce, and any later bounce big enough
to be followed by another, is exactly as it was. The first try made the small bounce free and nothing else: that
removed the cliffs too, but every chip then rolled as far as it used to just BEFORE its cliff (the sand wedge's 10 yd
chip 10.6 yds instead of 6.8, a 20 yd pitch a third further, full shots onto a green 8–10% further). The share is set
so the rolls sit in the middle of the old jumps instead.

- **More swing always finishes further**: all nine chips of section F, and the 7 and 9 iron runners.
- **Spin control is in order**: a sand wedge stock chip carrying 10 yds rolls 8.9 yds on Less, 8.0 on Normal, 6.6 on
  More (it was 7.5 / 6.8 / 8.9: More's 1% longer swing sat on the other side of the cliff).
- **The rolls, before and after** (yds of roll, Stimp 11.5; "before" jumps about because each number is on one side or
  the other of a cliff):

| Roll at a carry of | 5 yds | 10 | 15 | 20 | 30 | 40 |
|---|---|---|---|---|---|---|
| Pitching Wedge low, before | 15.0 | 23.1 | 22.0 | 17.3 | 17.1 | 16.2 |
| now | 15.5 | 19.9 | 18.9 | 19.2 | 18.2 | 16.9 |
| Pitching Wedge stock, before | 12.4 | 19.7 | 14.2 | 14.7 | 14.2 | 13.1 |
| now | 12.5 | 16.4 | 16.4 | 16.2 | 15.2 | 13.6 |
| Sand Wedge stock, before | 7.0 | 6.8 | 7.6 | 7.6 | 6.7 | 5.3 |
| now | 6.4 | 8.0 | 8.6 | 8.2 | 7.0 | 5.4 |
| Lob Wedge stock, before | 5.1 | 4.8 | 5.2 | 5.1 | 4.1 | 3.0 |
| now | 4.5 | 5.6 | 5.8 | 5.4 | 4.2 | 3.0 |
| Lob Wedge high, before | 3.6 | 3.3 | 3.4 | 3.1 | 2.3 | 1.5 |
| now | 2.9 | 3.7 | 3.6 | 3.2 | 2.3 | 1.5 |
| Lob Wedge flop (unchanged) | 0.4 | 0.5 | 0.5 | 0.6 | | |

- **Full shots onto a green** land by the same rule and came out within 3% of what they were, so the swing audit's
  roll-out (S8.1) needed no re-tuning: driver 18.2 → 17.7 yds, 3 wood 15.9 → 15.5, 5 iron 14.0 → 13.8, 7 iron 7.8 →
  7.6, pitching wedge 2.8, sand wedge 0.9 (Stimp 11, `tools/test/swing-fix3.js`).
- **The flop** is as C1 and C2 left it (0.5 yds of roll on a 10 yd carry, 0.1 out of sand).
- **The skills challenge**: the High and soft chip runs half a metre further than it did, which left its suggested
  landing only 0.5 m onto the green. Its hole is 6 m on instead of 5 (the landing is 1.5 m on); nothing else moved
  (`tools/test/skills.js`).

**Left alone.** The same cliff exists where a full shot lands on a fairway (`stepFlight`'s own bounce), outside this
audit.

## C4. Measured and sound

- **Launch.** Stock chips launch at 24° (pitching wedge), 27°, 31°, 35° (lob wedge); High Soft adds 5°; the low runner
  takes 3–6° off. A flop is now 23° above the same club's High Soft (it was 14–15°).
- **Spin.** A 10 yd sand wedge chip leaves at 3,000 rpm, a 30 yd pitch at 5,700, a full swing at 9,700. The flop spins
  half as much for its swing (`flopSpin`, the 2026-11-20 fix), which at the longer swing it now needs is about what the
  same carry's stock chip has (4,350 against 3,270 rpm at 10 yds).
- **Carry to roll** (a 25% swing, after C3): 7 iron low 1 : 3.8, 9 iron low 2.6, pitching wedge low 1.8, stock 1.4, gap
  wedge 1.1, sand wedge 0.8, lob wedge 0.6, flop 0.05. In even steps all the way down (before C3 it was 3.7, 2.8, 2.1,
  1.7, 1.4, 0.7, 0.5: the gap from gap wedge to sand wedge was a cliff).
- **The same landing spot** (10 yds, after C3): pitching wedge low peaks at 3 ft and rolls 20 yds; sand wedge stock
  5 ft and 8.0; lob wedge High Soft 7 ft and 3.7; lob wedge flop 16 ft and 0.5. Each step is higher, steeper and
  shorter.
- **Lies.** From light rough a 10 yd flop needs 57% and rolls 0.9 yds; from heavy rough 66% and 1.5; from sand 76% and
  0.1. Rough takes spin, so it runs more: as it should.
- **Wind** (10 mph, a 15 yd carry): into it a sand wedge chip loses 0.3 yds of carry and a flop 1.7; across, the flop
  drifts 1.2 yds, the low runner 1.3 (it rolls sideways too). High shots feel it most, as the tips say.

---

## Bunker check for C1, C2 and C3

`tools/test/bunker-flop.js` on the deepest bunkers in the game, the two 6.5 ft ones on Hawthorne's 8th (the hole of
the 2026-12-01 report "even a flop couldn't get out"): the flop stays in from 0 of 182 spots in one and 0 of 130 in the
other, measured after C1 and C2 and again after C3. The higher launch helps here: out of sand a lob wedge's flop now
leaves at 68°, and no bunker face is steeper than 40° (`BUNKER.flopFaceDeg`).

The full `bunker-audit.js` runs over Hawthorne and Blackwater, after C3 (a lob wedge flop from every square metre of
every bunker, the landing the game suggests, a stock strike): the "LW flop" column reads 100% in all 23 greenside
bunkers on Hawthorne (2,170 spots) and all 24 on Blackwater (1,638 spots), and there is no spot on either course that
no shot type gets out of.

---

## C5. The chipping swing's own scale — 2026-12-03, by request

**The request.** "If you're set up for chipping you shouldn't have the full yardage available to you for that club."

**Was.** A chip was the full swing played close to the green: a full backswing in chip mode was the club's whole
shot (a sand wedge's swing guide read 100% = 107 yds of carry, 116 with the arcade bag), so every chip was played in
the first quarter of the scale. A 10 yd sand wedge chip was a 25% backswing, and a yard of carry was about 1% of it.

**Now** (`CHIP.swing` 0.6, in `computeImpact`). In chip mode a full backswing is 60% of the club's full swing, which
is about half its full carry. A backswing of p% is exactly the shot that 0.6 × p% was: the launch, spin, carry and roll
of every chip at a given landing spot are unchanged, only the length of swing that gets it there.

| Stock chip, Power 5 | full swing | chipping 100% | chipping 50% | a 10 yd carry was | is now |
|---|---|---|---|---|---|
| Pitching Wedge | 86 mph | 52 mph, carry 62.8 + roll 9.8 yds | 16.9 + 16.4 | 23% | 38% |
| Gap (Approach) Wedge | 83 mph | 50 mph, 55.5 + 6.3 | 15.5 + 12.3 | 24% | 40% |
| Sand Wedge | 81 mph | 48 mph, 49.2 + 4.0 | 14.1 + 8.5 | 25% | 42% |
| Lob Wedge | 77 mph | 46 mph, 44.0 + 2.6 | 12.8 + 5.8 | 26% | 44% |

- **The flop is not scaled.** It is a long swing by nature and already loses its speed to the open face
  (`flopSpeed`): a lob wedge's flop still carries 28 yds at 100% and needs 51% for 10 yds, so C1, C2 and the bunker
  rule are untouched.
- **Reach.** Chipping takes over inside 45 yds of the pin, and 60% keeps all of that in reach with a sensible club. The
  club the game sets up now steps to more club (as far as the 9 iron) when its own would need more than 90% of a
  backswing to get to the pin: from heavy rough at the long end of the range it hands you the gap wedge instead of
  the sand wedge. `tools/test/chip-swing.js` walks 745 spots round Rolling Pines' first six greens: the suggested club gets to
  the pin from every one, asking for a median 43% from the fairway, 72% from heavy rough, 70% from sand.
- **Bunkers.** `bunker-audit.js` on Hawthorne's 4th, 8th and 12th (790 spots in eight greenside bunkers, the deepest in
  the game among them) with the scale on: the flop gets out from 100% of every bunker, no spot is left that no shot
  type gets out of, and the other columns are within a spot or two of the run before it (a sand wedge stock chip gets
  out from 90%, a career with only Low and Stock can't from 5%).
- **Past 100%** is still an overswing, with its risk, as on a full swing: it adds 3% of speed at 110%.
- **Shown in the game**: the swing guide's marks (25 / 50 / 75 / 100% and what each carries), the landing read's
  backswing and the tips. The how-to-play chipping slides that show the guide or the read were re-shot
  (`tutorial/chip-01`, `02`, `05`, `08a`, `09`).

## C6. The swing guide fits the landing spot — 2026-12-03, by request

**The request** (with a screenshot of a short chip: the LANDING band a sliver at about 40%, 100% off the screen): "I
don't want it to be so long. We can use the landing zone the user has decided on, and make a scale appropriate for
that distance. This will give us a larger landing indicator zone on the power bar."

**Now** (`CHIP.scaleSteps`, `CHIP.scaleFill`, `state.chipScale`, picked in `readChipMarker`). Like putting's Short /
Medium / Lag scales, but picked for every landing spot: the guide's 100% is the smallest of five steps (a quarter,
0.35, a half, 0.7 and all of C5's longest chip; for a flop, of its whole swing) whose 85% still covers the far end of
the landing read. So the band sits between about 55% and 85% of the way back, and is as wide as the steps allow. Each
step is a share of the swing's speed, so the same landing spot is the same shot on every scale: only the length of
the backswing (and so how fine it is) changes.

| Sand Wedge stock, landing at | 2 yds | 6 | 10 | 16 | 20 | 30 | 38 |
|---|---|---|---|---|---|---|---|
| the guide's 100% (share of a full swing) | 0.15 | 0.30 | 0.30 | 0.42 | 0.42 | 0.60 | 0.60 |
| the band (Perception 5) | 68–73% | 59–63% | 76–82% | 69–75% | 78–84% | 68–74% | 78–85% |
| how much wider than on C5's fixed scale | ×4.0 | ×2.0 | ×2.0 | ×1.4 | ×1.4 | ×1.0 | ×1.0 |

- On the course (745 spots round six greens, `tools/test/chip-swing.js`) the swing asked for went from a median 43%
  to 65% from the fairway; from rough and sand, where the chips are longer, it is about where it was (70–72%).
- **It makes short chips more precise.** A backswing that is 1% off now misses by a quarter to a half as many yards on
  a short chip. That is what a bigger band is; it also means chipping scores (the skills challenge's chipping
  shots and its board) come easier than before.
- Out of reach, the club suggestion and the bunkers are as C5 left them: the longest scale is unchanged, and the
  bunker audit on Hawthorne's 8th (the deepest bunkers) reads exactly as it did, the flop out from 100%.
- The how-to-play chipping slides were all re-shot (the shots in 07 and 08 had also moved with C3), and the marks on
  05, 07 and 08 moved to match.
