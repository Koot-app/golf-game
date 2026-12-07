// The tier 4 course, Blackwater National (HOLES_T4 in index.html): the longest and the hardest (COURSE4_PLAN.md,
// user request 2026-11-27). Traced from the user's GPS-app screenshots of a real course's back nine, holes 10 to 18
// from the black tees (the game's holes 1 to 9). The screenshots are kept out of the repo (tools/course/shots/t4/,
// git-ignored); the real club's name is never used. The trace is in screenshot pixels; trace-lib.js explains the fields.
//   node tools/course/t4-trace.js          (rewrites HOLES_T4 in index.html)
//   node tools/course/t4-trace.js --print  (prints it instead)
// yds sets each hole's scale (the app's aiming line is that long); on the par 3s the app measured from a marker, so yds
// is that distance and back moves the tee to the card's yardage. Green and bunker sizes come from the green close-ups,
// scaled by matching their bunkers to the overview's. The green slopes are made up where nothing better was known (the
// app's green maps were not available): back to front, falling toward the water beside a green; the 3rd, 5th, 7th, 8th
// and 9th follow the user's notes on the real holes and the course's own hole guide (2026-12-03). terrain: each hole's
// ground, from the same notes (makeTerrain explains the fields). Bunker depths are before the tier's x1.3
// (TIERS[4].bunkerDepth). AUDITED 2026-12-03 against the screenshots with tools/course/overlay.js (the trace drawn
// over them): the 1st, 5th and 9th greens were traced too small, the 2nd's and 7th's ponds too, the creek off the 8th
// tee and the marsh pinching its fairway were missing, and the creeks on the 4th and 7th stopped short.
// ROUGH SHORT OF THE GREENS (user, 2026-12-05: "there appears to be rough in front of the greens, so we can add this
// in"). On the screenshots no fairway runs into its green: each ends in a rounded top, then a band of rough: 12 yds on
// the 1st, 8.5 on the 3rd, 19.5 on the 5th, 18 on the 6th (then an apron of fairway up to the green, beside the pond),
// 10 on the 8th and 14 on the 9th, measured on the green close-ups (the overviews blur the fairway's top); on the 4th
// the fairway stops at the creek. Each is a gap from the fairway's end to the green, with a narrow station at the end
// to round it off. The game's collar (the green x 1.3: 6 to 8 yds deep on these greens) is far deeper than a real one,
// so the fairway's end is set that much further back: the band of rough is as long as on the photo, measured to the
// collar. In a gap the mown corridor is light rough, heavy beyond it.
const { kidney, egg, build } = require('./trace-lib');
const H = [
  // real hole 10
  { yds: 434, par: 4, hcp: 6, desc: 'Dogleg right round a stand of trees to a two-lobed green', ob: 40, wind: [10, 300], stimp: 11.5, halfWidth: 17, firstCut: 6, treeGap: 4,
    ref: [[452, 1556], [260, 900], [459, 401]],
    path: [[452, 1556], [400, 1380], [330, 1180], [280, 1020], [262, 900], [278, 780], [310, 680], [355, 590], [400, 510], [453, 438]],
    stations: [[[355, 1260], 35, 40], [[318, 1150], 45, 48], [[290, 1060], 50, 50], [[268, 950], 50, 52], [[263, 880], 50, 50], [[275, 790], 45, 45], [[300, 700], 45, 45], [[340, 615], 45, 42], [[373, 557], 42, 39], [[381, 542], 15, 15], [[420, 485], 32, 30]],
    gaps: [[[381, 542], [453, 438]]],                           // the rough short of the green (see ROUGH SHORT OF THE GREENS, below)
    terrain: { profile: [[0, 0], [1, 2.5]], table: 0.8, roll: 0.35, note: 'fairly flat, a slight climb the whole way between mounds, to an elevated green' },
    green: { c: [457, 438], rx: 20, rz: 22, rot: -0.375, shape: [[2, -0.3, 0], [4, -0.15, 0]] }, pinOff: [2, -13],            // two lobes 32 yds across with a 22-yd waist, 51 yds long, the back one right
    surface: '{ tilt: { x: -0.005, z: -0.015 }, bumps: [{ x: 1, z: 0, amp: 3, sigma: 4 }, { x: 5, z: -12, amp: -2, sigma: 4 }] }',      // back to front, a ridge across the waist
    bunkers: [{ c: [442, 353], rx: 4.2, rz: 4.8, rot: 0, type: 'bunker', depth: 4, note: 'behind the back lobe' },
      { c: [417, 432], rx: 4.5, rz: 7, rot: 0.37, type: 'bunker', depth: 4.5, note: 'left, in the waist' },
      { c: [507, 450], rx: 4.5, rz: 8, rot: -0.8, type: 'bunker', depth: 4.5, note: 'right, in the waist' },
      // (the chain of four down the left of the corner, measured again 2026-12-05: its top was traced a third too small and its third was missing)
      { c: [271, 721], rx: 6.4, rz: 4.8, rot: 0.35, type: 'fbunker', depth: 3, note: 'left edge past the corner: the kidney at the top' },
      { c: [272, 752], rx: 3.5, rz: 4, rot: 0, type: 'fbunker', depth: 3, note: 'left edge past the corner' },
      { c: [257, 782], rx: 5, rz: 3.7, rot: 0, type: 'fbunker', depth: 3, note: 'left edge at the corner: the third of the chain' },
      { c: [235, 804], rx: 5, rz: 6.8, rot: 0, type: 'fbunker', depth: 3, note: 'left rough at the corner' }],
    groves: [{ c: [395, 900], rx: 16, rz: 35, rot: 0 }] },      // the trees the hole bends round
  // real hole 11
  { yds: 352, par: 4, hcp: 10, desc: 'Tee shot up the right, then a short iron over the pond', ob: 40, wind: [8, 200], stimp: 12, halfWidth: 17, firstCut: 6, treeGap: 4,
    ref: [[462, 1568], [623, 776], [458, 400]],
    path: [[462, 1568], [480, 1400], [510, 1200], [545, 1000], [590, 850], [623, 776], [600, 680], [540, 540], [471, 410]],
    stations: [[[478, 1420], 40, 45], [[495, 1300], 50, 50], [[515, 1180], 55, 55], [[540, 1050], 55, 55], [[570, 920], 55, 55], [[610, 800], 55, 55], [[618, 735], 45, 45], [[616, 708], 32, 32]],
    terrain: { roll: 0.3, note: 'fairly flat' },
    gaps: [[[616, 708], [490, 440]]],                           // the pond: no fairway on the line to the green
    // (user request 2026-12-05: "it's missing a very narrow strip of fairway to the right side of the water. Which runs
    //  all the way up to the green side bunkers". The fairway carries on up the right of the pond: about 10 yds wide
    //  between the water and the trees, then opening, as the pond's bank swings away to the left, into the patch short
    //  right of the green, level with the lower bunker. Traced from the overview and the green close-up together (the
    //  app's yardage bubble hides the middle of it in the one, its buttons in the other). The half-widths are yards as
    //  played, 0.85 of the traced like the course's other fairways; it starts inside the main fairway's right half)
    lanes: [{ pts: [[632, 805], [645, 765], [656, 733], [663, 706], [669, 665], [667, 610], [657, 576], [644, 545], [637, 512], [634, 478], [637, 458], [640, 447], [640, 442]],
      w: [2, 6, 7.5, 6.5, 5, 6, 7.5, 11.5, 14, 15, 14, 12.5, 0.5], level: true, note: 'the strip of fairway up the right of the pond, to the greenside bunkers' }],
    green: { c: [471, 410], rx: 19, rz: 16.5, rot: 0, shape: kidney(-30, 0.03, 0.04) }, pinOff: [-4, -3],
    surface: '{ tilt: { x: -0.008, z: -0.014 }, bumps: [{ x: -6, z: -4, amp: 3, sigma: 5 }] }',      // falls toward the pond, front right
    bunkers: [{ c: [509, 337], rx: 3.1, rz: 3.9, rot: 0, type: 'bunker', depth: 4, note: 'the pot behind' },
      { c: [547, 395], rx: 4.5, rz: 4, rot: 0, type: 'bunker', depth: 4, note: 'right, the upper lobe' },
      { c: [561, 435], rx: 5.5, rz: 5.5, rot: 0, type: 'bunker', depth: 4, note: 'right, the lower lobe' }],
    water: [{ c: [519, 540], rx: 12.5, rz: 20, rot: 0.3 }, { c: [589.5, 634.5], rx: 15, rz: 18, rot: 0.6 }],       // the pond between the fairway and the green: 80 yds of it on the diagonal, the lower end the wider
    trees: [{ c: [494, 249], h: 18 }, { c: [507, 621], h: 16 }] },
  // real hole 12
  { yds: 455, par: 4, hcp: 4, desc: 'Long and narrow between the trees, out of bounds left', ob: 34, wind: [11, 160], stimp: 11.5, halfWidth: 17, firstCut: 6, treeGap: 3,
    ref: [[464, 1568], [568, 938], [460, 390]],
    path: [[464, 1568], [480, 1400], [505, 1200], [540, 1050], [568, 938], [560, 800], [530, 650], [500, 540], [470, 411]],
    stations: [[[485, 1380], 35, 40], [[500, 1250], 40, 45], [[520, 1120], 45, 50], [[548, 1010], 50, 52], [[568, 938], 52, 52], [[562, 820], 52, 48], [[540, 700], 48, 44], [[515, 600], 44, 40], [[498, 526], 40, 38], [[494, 511], 14, 14], [[480, 470], 30, 30]],
    gaps: [[[494, 511], [470, 411]]],                           // the rough short of the green
    terrain: { cant: [0.04, 0.3, 0.8], roll: 0.25, note: 'fairly flat along it, but the fairway tilts: it falls to the left, toward the out of bounds, and takes a good drive with it' },
    green: { c: [470, 411], rx: 14, rz: 25, rot: 0.05, shape: egg(-90, 0.05) }, pinOff: [-4, -8],             // long and narrow, no sand at all
    surface: '{ tilt: { x: -0.017, z: 0.009 }, bumps: [{ x: 4, z: -12, amp: 3, sigma: 4 }, { x: -4, z: 2, amp: -3, sigma: 4.5 }] }',      // falls sharply to the right and away over the back (the hole guide): the only safe miss is short
    bunkers: [] },
  // real hole 13: yds is to the middle from the app's marker; back puts the tee on the card's 199
  { yds: 188, back: 11, par: 3, hcp: 12, desc: 'Long par 3 over the creek that wraps round the green', ob: 40, wind: [9, 20], stimp: 12, halfWidth: 14, firstCut: 6, treeGap: 4,
    ref: [[470, 1525], [462, 435]],
    path: [[470, 1525], [467, 1300], [466, 1000], [464, 800], [462, 435]],
    stations: [[[467, 1300], 55, 55], [[466, 1000], 110, 95], [[465, 800], 115, 90], [[464, 650], 100, 90], [[463, 600], 60, 60]],
    gaps: [[[463, 581], [462, 435]]],                           // no fairway past the creek: rough from it to the green
    terrain: { profile: [[0, 0], [0.36, -2.5], [0.62, -2.5], [0.95, -5.5], [1, -5.5]], note: 'down into a valley: off the tee to the first creek, level across it, then down again to the green on the valley floor, the creek round it' },
    green: { c: [462, 435], rx: 16.5, rz: 14, rot: 0, shape: kidney(-130, 0.06, 0.07) }, pinOff: [3, -2],
    surface: '{ tilt: { x: -0.007, z: -0.016 }, bumps: [{ x: -5, z: -5, amp: 3, sigma: 4 }] }',      // back to front, toward the creek on the right
    bunkers: [{ c: [419, 528], rx: 5.7, rz: 4.9, rot: -0.2, type: 'bunker', depth: 4.5, note: 'front left, above the creek' }],
    water: [{ c: [450, 1145], rx: 20, rz: 1.5, rot: 0.05 },      // the creek off the tee (not in play)
      { c: [376, 585], rx: 12.6, rz: 1.5, rot: 0.197 }, { c: [513, 564], rx: 11.2, rz: 1.5, rot: 0.11 },      // in front of the green
      { c: [589, 470], rx: 1.5, rz: 15, rot: 0 }, { c: [571, 329], rx: 1.5, rz: 10, rot: 0.32 }, { c: [503, 250], rx: 9.5, rz: 1.5, rot: -0.3 }] },   // round its right and back (it runs on behind the back left under the trees, out of bounds; the left side is open)
  // real hole 14: the tee is below the screenshot, 247 yds back from the first target along the line
  { yds: 577, par: 5, hcp: 8, desc: 'Long par 5 down a tree-lined corridor to a green pinched by sand', ob: 36, wind: [10, 190], stimp: 12, halfWidth: 16, firstCut: 6, treeGap: 3,
    ref: [[452, 1853], [575, 1192], [546, 715], [461, 303]],
    path: [[452, 1853], [490, 1650], [540, 1400], [575, 1192], [565, 1000], [546, 800], [546, 715], [520, 560], [490, 420], [457, 314]],
    stations: [[[500, 1600], 30, 35], [[530, 1450], 40, 42], [[560, 1300], 48, 55], [[575, 1192], 48, 58], [[568, 1050], 46, 56], [[555, 900], 46, 52], [[546, 760], 44, 48], [[535, 640], 40, 40], [[510, 520], 34, 32], [[499, 454], 30, 29], [[496, 438], 11, 11], [[478, 385], 26, 26]],
    gaps: [[[496, 438], [457, 314]]],                           // the rough short of the green
    terrain: { profile: [[0, 0], [1, 5]], roll: 0.25, note: 'slightly uphill the whole way' },
    green: { c: [464, 317], rx: 13, rz: 21, rot: 0.19, shape: [[1, 0.16, 96], [2, 0.16, 221], [3, 0.16, 18]] }, pinOff: [1, -4],             // a slanted oblong, its back corner left and its belly right, a foot at the front (fitted to the close-up)
    surface: '{ tilt: { x: 0.004, z: -0.013 }, tiers: [{ x: 0, z: 0, ang: -Math.PI / 2, rise: 7, width: 5 }], bumps: [{ x: 2, z: 10, amp: -2, sigma: 4 }] }',      // two tiers, the back one higher, and steep back to front: no putting from above the hole
    bunkers: [{ c: [430, 330], rx: 4.5, rz: 10, rot: 0.72, type: 'bunker', depth: 4.5, note: 'left, the long one' },
      { c: [505, 364], rx: 4.5, rz: 8, rot: -0.48, type: 'bunker', depth: 4.5, note: 'right, pinching the front' },
      { c: [439, 463], rx: 5.2, rz: 4.9, rot: 0, type: 'bunker', depth: 4, note: 'the pot 45 yds short left' }] },
  // real hole 15
  { yds: 481, par: 4, hcp: 2, desc: 'The hardest hole: long, straight and tight, a pond front right', ob: 36, wind: [12, 10], stimp: 12, halfWidth: 17, firstCut: 6, treeGap: 3,
    ref: [[464, 1602], [523, 991], [459, 343]],
    path: [[464, 1602], [475, 1400], [495, 1200], [523, 991], [515, 800], [495, 600], [478, 450], [464, 350]],
    stations: [[[478, 1380], 30, 35], [[490, 1250], 38, 40], [[505, 1120], 45, 48], [[520, 1000], 50, 52], [[518, 880], 48, 50], [[510, 760], 45, 45], [[500, 640], 42, 42], [[488, 540], 40, 38], [[485, 512], 38, 36], [[483, 495], 13, 13], [[477, 446], 14, 14], [[472, 410], 22, 22]],
    gaps: [[[483, 495], [477, 447]]],                           // the rough short of the green; past it an apron of fairway, 16 yds wide, runs up to the green beside the pond
    terrain: { roll: 0.3, note: 'the notes give no rise or fall: gently rolling' },
    green: { c: [464.5, 350], rx: 14.5, rz: 17, rot: 0.3, shape: [[4, 0.05, 180]] }, pinOff: [-2, -3],
    surface: '{ tilt: { x: -0.008, z: -0.017 }, bumps: [{ x: -5, z: -5, amp: 4, sigma: 3.5 }, { x: 5, z: 2, amp: -4, sigma: 3.5 }, { x: -3, z: 7, amp: -3, sigma: 3.5 }] }',      // heavily contoured, falling to the pond
    bunkers: [{ c: [415, 360], rx: 4.3, rz: 4.3, rot: 0, type: 'bunker', depth: 4, note: 'left, the small one' },
      { c: [431, 405], rx: 9.8, rz: 6.3, rot: -0.33, type: 'bunker', depth: 4.5, note: 'front left, the big one' },
      { c: [523.5, 349], rx: 7.5, rz: 3.8, rot: -0.7, type: 'bunker', depth: 4, note: 'right' }],
    water: [{ c: [543, 426], rx: 13, rz: 10, rot: 0 }],         // the pond front right
    fescue: [{ c: [568, 398], rx: 12, rz: 9 }] },                // and the marsh behind it
  // real hole 16: yds is to the middle from the app's marker (205); back -5 puts the tee on the card's 200
  { yds: 205, back: -5, par: 3, hcp: 18, desc: 'Par 3 over the creek, the pond waiting short right', ob: 40, wind: [9, 240], stimp: 12, halfWidth: 14, firstCut: 6, treeGap: 4,
    ref: [[470, 1535], [462, 420]],
    path: [[470, 1535], [468, 1300], [466, 1000], [464, 720], [462, 420]],
    stations: [[[468, 1300], 60, 60], [[467, 1150], 90, 80], [[466, 950], 110, 90], [[465, 800], 120, 90], [[464, 720], 100, 80]],
    gaps: [[[464, 716], [463, 530]]],                            // the creek and the pond: no fairway to the green
    terrain: { table: 0.8, roll: 0.2, note: 'an elevated green, sand round it, the pond below its front right: the long bunker lies on the bank between them' },
    green: { c: [469.7, 440], rx: 17.2, rz: 14.9, rot: 0.22, shape: [[4, 0.06, 0]] }, pinOff: [-1, -4],       // a rounded diamond
    surface: '{ tilt: { x: -0.007, z: -0.021 }, bumps: [{ x: 5, z: -4, amp: 3, sigma: 4 }] }',      // sharply back to front (a putt down it is treacherous), toward the pond, front right
    bunkers: [{ c: [366, 494], rx: 3.2, rz: 2.8, rot: 0, type: 'bunker', depth: 4, note: 'left' },
      { c: [421, 542], rx: 3.7, rz: 3.2, rot: 0, type: 'bunker', depth: 4, note: 'front left' },
      { c: [525.5, 511], rx: 10, rz: 3.2, rot: 0.81, type: 'bunker', depth: 4.5, note: 'front right, the long one between the green and the pond' },
      { c: [607, 451.5], rx: 3, rz: 2.7, rot: 0, type: 'bunker', depth: 4, note: 'right' }],
    water: [{ c: [590, 601], rx: 18.5, rz: 11, rot: 0.22 }, { c: [478, 628], rx: 8, rz: 4.5, rot: 0.22 }, { c: [602, 538], rx: 7, rz: 8, rot: 0 },    // the pond front right, 46 yds across: its body, its tapered left end, and its arm up the right of the long bunker
      { c: [542, 708], rx: 21.7, rz: 1.5, rot: 0.04 },                                                  // the creek across the front, below the pond (as far as the out of bounds)
      { c: [382, 667], rx: 9.7, rz: 1.5, rot: -0.66 }, { c: [318, 643.5], rx: 4.6, rz: 1.5, rot: 0.39 }] },   // and its bend up the left
  // real hole 17: the tee marker is at the bottom edge of the screenshot
  { yds: 603, par: 5, hcp: 14, desc: 'The longest hole: marsh left, sand right, a long green between bunkers', ob: 42, wind: [11, 330], stimp: 11.5, halfWidth: 18, firstCut: 6, treeGap: 4,
    ref: [[470, 1915], [427, 1247], [418, 762], [469, 347]],
    path: [[470, 1915], [455, 1600], [430, 1400], [427, 1247], [420, 1000], [418, 850], [418, 762], [432, 600], [450, 480], [460, 361]],
    terrain: { profile: [[0, 0], [0.5, 4], [1, 4]], roll: 0.25, note: 'slightly uphill through the first half, then level' },
    stations: [[[455, 1590], 40, 40], [[440, 1450], 14, 50], [[432, 1375], 12, 52], [[428, 1300], 32, 55], [[426, 1225], 60, 45], [[425, 1150], 70, 42], [[420, 1000], 70, 45], [[418, 850], 65, 45], [[420, 720], 60, 45], [[432, 600], 55, 45], [[440, 545], 58, 45], [[446, 505], 40, 26], [[449, 486], 37, 23], [[451, 471], 12, 8], [[456, 420], 30, 28]],
    gaps: [[[451, 471], [460, 361]]],                           // the rough short of the green (the fairway's last 60 yds are 20 yds wide on the close-up, left of the line: they were traced at 33)
    green: { c: [460, 361], rx: 14, rz: 25, rot: -0.12, shape: egg(90, 0.08) }, pinOff: [3, -5],             // long, a foot at the front left
    surface: '{ tilt: { x: -0.006, z: -0.013 }, bumps: [{ x: 0, z: -12, amp: 3, sigma: 4 }, { x: -2, z: 2, amp: -3, sigma: 4.5 }, { x: -5, z: 14, amp: 2, sigma: 4 }] }',      // back to front, rolling, and falling to the right: care with a pin on that side
    bunkers: [{ c: [437.6, 284], rx: 6, rz: 5, rot: 0, type: 'bunker', depth: 4, note: 'the pot behind' },
      { c: [412, 323.6], rx: 4.5, rz: 7.3, rot: 0.2, type: 'bunker', depth: 4.5, note: 'the S down the left: upper' },
      { c: [416.5, 370.4], rx: 4.1, rz: 6.8, rot: -0.2, type: 'bunker', depth: 4.5, note: 'the S down the left: lower' },
      { c: [517, 351.7], rx: 4.5, rz: 8, rot: -0.35, type: 'bunker', depth: 4.5, note: 'the long one down the right: upper' },
      { c: [496, 399.5], rx: 4.5, rz: 8, rot: -0.6, type: 'bunker', depth: 4.5, note: 'the long one down the right: lower' },
      { c: [499.7, 490], rx: 5, rz: 5.5, rot: 0, type: 'bunker', depth: 4, note: 'the pot short right' },
      { c: [465, 1062], rx: 5, rz: 10, rot: 0.2, type: 'fbunker', depth: 3, note: 'the long one right of the second landing: upper' },
      { c: [480, 1125], rx: 5, rz: 10, rot: 0, type: 'fbunker', depth: 3, note: 'the long one right of the second landing: lower' },
      { c: [456, 1082], rx: 4.5, rz: 4, rot: 0, type: 'fbunker', depth: 3, note: 'its elbow, jutting into the fairway (missing until 2026-12-05)' },
      { c: [486, 1203], rx: 5, rz: 15, rot: -0.06, type: 'fbunker', depth: 3, note: 'and its tail down the right edge (traced 6 yds wide; it is 11)' },
      { c: [372, 1179], rx: 4.8, rz: 9.5, rot: 0, type: 'fbunker', depth: 3, note: 'left of the first landing' }],
    water: [{ c: [433.5, 1607], rx: 22.5, rz: 1.5, rot: -0.05 }, { c: [517.5, 1601.5], rx: 11, rz: 1.5, rot: 0.3 }],      // the creek the tee shot crosses, 120 yds out (it runs on both ways, out of bounds)
    fescue: [{ c: [255, 1320], rx: 25, rz: 40 }, { c: [375, 1410], rx: 17, rz: 30 }] },      // the marsh down the left, pinching the fairway to a neck 165-220 yds out (the ponds beyond it are out of bounds)
  // real hole 18
  { yds: 382, par: 4, hcp: 16, desc: 'Short closing hole: the fairway narrows to a neck between the bunkers, houses right', ob: 55, wind: [8, 120], stimp: 12, halfWidth: 18, firstCut: 6, treeGap: 12,
    ref: [[460, 1550], [549, 1013], [463, 429]],
    // (user, 2026-12-05: "the fairway needs to get very narrow and be heavily protected by bunkers, which I don't think
    //  we're quite close enough there yet". Measured again on the screenshot, brightened under the app's yardage bubble:
    //  the fairway is 48 yds wide at the first landing, then steps in from the left to a neck 24 yds wide (20 as played)
    //  from 240 yds out, down to 16 at its top. It ran 36 yds wide through there, with the big left bunker inside it;
    //  that bunker lies on its left edge, and a long S of sand down its right edge was missing, hidden under the bubble.
    //  The sand beside the neck is set 5 px (1.7 yds) nearer the line than on the photo: what the fairway loses each
    //  side at 0.85, so the sand is as close to the fairway's edge as on the ground, 1 to 4 yds. ob was 34, 27 yds as
    //  played, which left the outer bunkers beyond the stakes; 55 is 44, a few yards outside the furthest sand)
    path: [[460, 1550], [480, 1350], [515, 1150], [549, 1013], [549, 900], [547, 814], [545, 742], [533, 690], [519, 634], [511, 590], [495, 520], [475, 470], [458, 439]],
    stations: [[[478, 1380], 35, 40], [[495, 1260], 45, 55], [[520, 1130], 55, 65], [[549, 1013], 75, 68], [[549, 950], 79, 43], [[549, 880], 78, 38], [[548, 856], 75, 37], [[548, 832], 38, 36], [[547, 814], 35, 36],
      [[546, 778], 35, 36], [[545, 742], 34, 37], [[538, 706], 38, 40], [[528, 670], 39, 40], [[519, 634], 32, 31], [[513, 607], 30, 30], [[512, 596], 27, 27], [[508, 579], 8, 12], [[495, 520], 22, 22]],
    gaps: [[[508, 579], [458, 439]]],                           // the rough short of the green
    terrain: { profile: [[0, 0], [1, 6]], roll: 0.25, note: 'uphill the whole way' },
    green: { c: [469.2, 436.1], rx: 12.8, rz: 27.5, rot: 0.32, shape: [[1, 0.2, 163], [2, 0.2, 264], [3, 0.09, 145], [4, 0.12, 267]] }, pinOff: [-2, -5],       // a long diagonal, the back lobe the bigger, fitted to the close-up: 55 yds from end to end (the photo measures 56-59, the notes say 50)
    surface: '{ tilt: { x: 0.003, z: -0.008 }, tiers: [{ x: 4.3, z: 7.7, ang: -2.07, rise: 5, width: 5 }, { x: -4.9, z: -8.9, ang: -2.07, rise: 5, width: 5 }], bumps: [{ x: -8, z: -14, amp: -2, sigma: 4 }] }',      // three tiers up its length, the back the highest
    bunkers: [{ c: [503, 386], rx: 4, rz: 12.5, rot: 0.48, type: 'bunker', depth: 4.5, note: 'right, the long one' },
      { c: [390, 439.4], rx: 4, rz: 9.4, rot: 0.48, type: 'bunker', depth: 4.5, note: 'left' },
      { c: [446, 495], rx: 4.2, rz: 7, rot: 0.76, type: 'bunker', depth: 4, note: 'front left' },
      { c: [552.6, 550], rx: 4.2, rz: 5.7, rot: 0, type: 'bunker', depth: 3.5, note: 'short right' },
      { c: [457.8, 607], rx: 3.7, rz: 5, rot: 0, type: 'fbunker', depth: 3, note: 'in the approach' },
      { c: [480, 703], rx: 5.2, rz: 5.8, rot: 0, type: 'fbunker', depth: 3, note: 'the big cross on the left edge of the neck: its top' },
      { c: [452, 752], rx: 5.8, rz: 4.8, rot: 0, type: 'fbunker', depth: 3, note: 'the big cross: its left arm' },
      { c: [485, 749], rx: 7, rz: 9, rot: 0.1, type: 'fbunker', depth: 3, note: 'the big cross: its middle' },
      { c: [491, 800], rx: 7.6, rz: 8, rot: 0, type: 'fbunker', depth: 3, note: 'the big cross: its foot' },
      { c: [574, 624], rx: 6.5, rz: 5.8, rot: 0, type: 'fbunker', depth: 3, note: 'the S down the right edge of the neck, 47 yds of it: its head' },
      { c: [589, 665], rx: 4.5, rz: 7.5, rot: 0.45, type: 'fbunker', depth: 3, note: 'the S: its bend' },
      { c: [602, 717], rx: 4.8, rz: 10, rot: 0, type: 'fbunker', depth: 3, note: 'the S: its tail' },
      { c: [596, 771], rx: 2.5, rz: 2.5, rot: 0, type: 'fbunker', depth: 3, note: 'the pot below it' },
      { c: [601, 846], rx: 5.1, rz: 8.2, rot: -0.1, type: 'fbunker', depth: 3, note: 'the right-hand cluster, where the fairway steps in' },
      { c: [653, 837], rx: 6, rz: 9.5, rot: 0.25, type: 'fbunker', depth: 3, note: 'the right-hand cluster' },
      { c: [614, 913], rx: 7.5, rz: 9.6, rot: 0, type: 'fbunker', depth: 3, note: 'the right-hand cluster' }] },
];
// (width: the fairways are set up at 0.85 of the traced width. As traced they averaged 38 yds across in the landing
// zone, wider than the muni's 31; the hardest course shouldn't play wider than the first: about 32. Hawthorne is 1.06.
// User request 2026-12-07, "marginally wider": 0.85 → 0.935 (+10%), about 29.7 → 32.7 yds, still the narrowest of the
// four; and the light rough "a little wider" too, firstCut 5 → 6 on every hole. Then the same day, "a little wider
// too": another 10%, 1.03.)
build('HOLES_T4', H, { width: 1.03 });
