# Chipping audit — findings

An audit of the chip shots' flight and landing (2026-12-03), asked for after the flop was found to carry too far: "a
flop shot should just be very open club face, high trajectory, and pretty much stop or roll backwards when it lands",
with one constraint: a flop must still get out of any deep bunker. It follows the layout of `SWING_AUDIT_FINDINGS.md`
and `PUTTING_AUDIT_FINDINGS.md`.

**Summary.**

- The flop flew like a slightly higher High Soft chip that happened to go 46–55 yds (C1), and ran on 1–2 yds after
  landing (C2). Both fixed 2026-12-03.
- Every other chip has a cliff in its roll: at certain lengths a 1% longer backswing finishes up to 6 yds SHORTER, and
  More spin can roll further than Normal (C3). **Open**: the fix changes how far every chip and every approach rolls on
  a green, so it is waiting for a decision.
- The rest measured sound: launch angles, spin, the carry-to-roll ladder from 7 iron to lob wedge, the lies, the wind
  (C4, nothing to fix).

**How it was tested.** `tools/test/chip-audit.js` calls `computeImpact`, `createChip` and `stepChip` directly: a stock
strike (no scatter) from flat ground to a flat Stimp 11.5 green, no wind, Power 5 unless it says otherwise
(`window.__power = 8` is the arcade bag). No hand is assumed.

```
node tools/test/probe.js "http://127.0.0.1:8090/?nohome" - "@tools/test/chip-audit.js" 0 chip-audit
```

Sections: A by backswing, B by carry (the same landing spot played each way), C out of sand, D the flop off every lie,
E the runners, F a 1% backswing sweep (does more swing always finish further), G wind, H spin control.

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
| Lob Wedge High Soft (unchanged) | 42° | 3.3 yds | 3.3 yds |

Into a 10 mph wind a 15 yd flop now finishes a few inches behind where it landed.

**The constraint: a flop still gets out of every bunker.** `tools/test/bunker-audit.js` plays a lob wedge flop from
every square metre of every bunker (the suggested landing spot, a stock strike). See the results at the end of this
file.

**Side effect, left alone.** A cut or hook-spin flop kicks sideways on landing by at most half the speed it has left,
so with less speed left it kicks less at the same backswing (a 60% lob wedge flop swung 10° across: 0.84 yds before,
0.33 now, though that flop is also 9 yds shorter). At the same carry it is about the same for hook spin and half for
cut spin. The skills challenge's cut and hook-spin flops still pass (`tools/test/skills.js`).

## C3. More backswing can finish shorter: a cliff in every chip's roll — OPEN

A 1% backswing sweep (section F). Each line is one cliff: the swing that finishes furthest before it, the next 1%, and
the swing that first beats it again.

| Chip | Just before | 1% more | Not beaten until |
|---|---|---|---|
| Pitching Wedge low | 29% finishes 38.5 yds | 30%: 32.7 yds | 35% |
| Pitching Wedge stock | 27%: 34.1 yds | 28%: 29.0 | 33% |
| Gap Wedge stock | 25%: 26.0 yds | 26%: 21.9 | 30% |
| Sand Wedge stock | 24%: 19.1 yds | 25%: 16.7 | 28% |
| Sand Wedge high | 21%: 13.6 yds | 22%: 12.5 | 24% |
| Lob Wedge stock | 23%: 14.1 yds | 24%: 12.9 | 26% |
| Lob Wedge high | 20%: 10.0 yds | 21%: 9.5 | 22% |

There is a second, smaller one at 8–11% backswing on the stock and low chips (a 1.5–2 yd carry). The flops have none.

**Why.** After each bounce the ball either bounces again (if it leaves the ground faster than 0.7 m/s) or starts to
roll. Every bounce takes its full share of the ball's speed along the ground however small the bounce is. So the swing
that is just long enough to earn one more tiny hop loses a quarter to a third of its rolling speed all at once.

**What it does in play.** The cliffs sit right where chips are played: a sand wedge chip that carries 9–10 yds, a
pitching wedge runner that carries 15. Either side of one, the same landing spot rolls out very differently (the sand
wedge: 10.0 yds of roll at 24%, 6.8 at 25%). The landing read's "flat roll" is computed from the same physics so it
shows the right number for the swing it expects, but a swing 1% off that can finish 2–6 yds from where the read says.
It is also why More spin can roll further than Normal: a sand wedge stock chip carrying 10 yds rolls 6.8 yds on Normal
and 8.9 on More (section H), because More needs a 1% longer swing that sits on the other side of the cliff.

**Proposed fix (not applied).** Make a bounce's cost grow with the bounce: nothing at 0.7 m/s (where it would have
started rolling anyway), all of it by about 2 m/s. That removes the cliff exactly. It also changes distances: chips
just past a cliff would roll further than they do now, up to the level just before it (the sand wedge's 10 yd chip
about 10 yds of roll instead of 6.8, which is nearer the 1:1 its notes describe), and full shots onto a green, which
land by the same rule, would run a little further (their last bounce costs less). So the roll-out numbers tuned in the
swing audit (S8.1) would need checking and probably `CHIP.fastDrag` re-tuning. The same cliff exists where a full shot
lands on a fairway (`stepFlight`'s own bounce), outside this audit.

## C4. Measured and sound

- **Launch.** Stock chips launch at 24° (pitching wedge), 27°, 31°, 35° (lob wedge); High Soft adds 5°; the low runner
  takes 3–6° off. A flop is now 23° above the same club's High Soft (it was 14–15°).
- **Spin.** A 10 yd sand wedge chip leaves at 3,000 rpm, a 30 yd pitch at 5,700, a full swing at 9,700. The flop spins
  half as much for its swing (`flopSpin`, the 2026-11-20 fix), which at the longer swing it now needs is about what the
  same carry's stock chip has (4,350 against 3,270 rpm at 10 yds).
- **Carry to roll** (a 25% swing): 7 iron low 1 : 3.7, 9 iron low 2.8, pitching wedge low 2.1, stock 1.7, gap wedge
  1.4, sand wedge 0.7, lob wedge 0.5, flop 0.05. In order all the way down (the step from gap wedge to sand wedge is a
  C3 cliff).
- **The same landing spot** (10 yds): pitching wedge low peaks at 3 ft and rolls 23 yds; sand wedge stock 5 ft and 6.8;
  lob wedge High Soft 7 ft and 3.3; lob wedge flop 16 ft and 0.5. Each step is higher, steeper and shorter.
- **Lies.** From light rough a 10 yd flop needs 57% and rolls 0.9 yds; from heavy rough 66% and 1.5; from sand 76% and
  0.1. Rough takes spin, so it runs more: as it should.
- **Wind** (10 mph, a 15 yd carry): into it a sand wedge chip loses 0.3 yds of carry and a flop 1.7; across, the flop
  drifts 1.2 yds, the low runner 1.3 (it rolls sideways too). High shots feel it most, as the tips say.

---

## Bunker check for C1 and C2

`tools/test/bunker-flop.js` on the deepest bunkers in the game, the two 6.5 ft ones on Hawthorne's 8th (the hole of
the 2026-12-01 report "even a flop couldn't get out"): the flop stays in from 0 of 182 spots in one and 0 of 130 in the
other. The higher launch helps here: out of sand a lob wedge's flop now leaves at 68°, and no bunker face is steeper
than 40° (`BUNKER.flopFaceDeg`).

The full `bunker-audit.js` runs over Hawthorne and Blackwater (a lob wedge flop from every square metre of every
bunker) were still running when this was written; their "LW flop" column has to read 100% everywhere.
