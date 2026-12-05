// The tier 2 course, Cedar Hollow (HOLES_T2 in index.html), traced from the user's GPS-app screenshots (2026-11-20).
// The trace is in screenshot pixels; trace-lib.js explains the fields, scales each hole so the app's aiming line is the
// scorecard yardage, and writes the block into index.html.
//   node tools/course/t2-trace.js          (rewrites HOLES_T2 in index.html)
//   node tools/course/t2-trace.js --print  (prints it instead)
const { kidney, egg, peanut, build, teeWall } = require('./trace-lib');
const H = [
  { yds: 315, par: 4, hcp: 13, desc: 'Straight down a tree-lined chute', ob: 36, wind: [6, 20], stimp: 11, halfWidth: 17, firstCut: 8,
    terrain: { rise: [20, 0.8], roll: 0.2, note: 'flat and open; up into the green from 10-20 yds short' },
    ref: [[552, 1525], [490, 860], [462, 397]],
    path: [[552, 1525], [520, 1190], [495, 1000], [490, 860], [485, 650], [475, 520], [462, 397]],
    stations: [[[520, 1190], 45, 35], [[508, 1100], 68, 55], [[495, 1000], 70, 68], [[490, 860], 65, 65], [[487, 750], 62, 60], [[485, 650], 58, 50], [[482, 585], 45, 34], [[480, 555], 28, 24], [[477, 520], 38, 36], [[470, 470], 30, 30]],
    green: { c: [462, 397], rx: 13, rz: 14.5, rot: 0.15, shape: kidney(-45, 0.07, 0.09) }, pinOff: [-2, 3],
    surface: '{ tilt: { x: -0.006, z: -0.010 }, bumps: [{ x: -4, z: 3, amp: 4, sigma: 4 }, { x: 4, z: -5, amp: -3, sigma: 4 }] }',
    bunkers: [{ c: [455, 322], rx: 10, rz: 6, rot: 0.1, type: 'bunker', depth: 3.5, note: 'behind the green' },
      { c: [568, 770], rx: 5, rz: 5, rot: 0, type: 'fbunker', depth: 2.5, note: 'right edge of the landing zone' }] },
  // (user request 2026-12-05: "very tall trees you can't go over lining the tee box, so you have to shoot between these
  //  two trees, and it's quite narrow ... the tee box to be raised about 10 or 20 feet up above the fairway. So kind of
  //  like a tabletop tee box ... realistically hitting a driver or a 3-wood ... there's no way you're getting over the
  //  trees". The tee 4.5 m (15 ft) up, level on top with a bank falling away in front of it (it was 3.5 m, falling
  //  gently over 80 yds); a horseshoe of 30-34 m trees round the front of it, teeWall, with one gap 8 degrees either
  //  side of the app's own line to the corner (38 degrees left): about 10 yds between the two gateposts, 36 yds out.
  //  The gap looks down the chute, so the drive over the inside of the dogleg is gone. teeAim: the aim offered from
  //  the tee stays inside the gap)
  { yds: 467, par: 5, hcp: 9, desc: 'Off a raised tee through a gap in the tall trees, then right between the ponds', ob: 45, wind: [9, 200], stimp: 11, halfWidth: 20, firstCut: 8,
    terrain: { tee: [4.5, 36], rise: [50, 0.8], roll: 0.3, note: 'a tabletop tee 15 ft above the chute, the fairway flat, a little up the last 50 yds' },
    trees: teeWall({ deg: -38, half: 8 }), teeAim: [-42, -34],
    ref: [[432, 1535], [92, 1100], [220, 605], [463, 381]],
    path: [[432, 1535], [270, 1380], [140, 1260], [105, 1100], [130, 950], [180, 790], [222, 610], [340, 490], [463, 381]],
    stations: [[[150, 1290], 12, 12], [[135, 1250], 50, 50], [[105, 1100], 70, 75], [[130, 950], 80, 85], [[180, 790], 65, 70], [[210, 670], 45, 55], [[219, 628], 26, 30], [[223, 604], 7, 7],
      [[263, 559], 7, 7], [[277, 545], 20, 20], [[340, 490], 38, 38], [[400, 435], 36, 34], [[440, 402], 26, 24]],
    gaps: [[[224, 601], [262, 561]]],                         // rough between the lay-up and the approach, at the ponds
    green: { c: [463, 381], rx: 13.5, rz: 11.5, rot: 0, shape: kidney(-115, 0.08, 0.08) }, pinOff: [3, 3],
    surface: '{ tilt: { x: 0.007, z: -0.006 }, tiers: [{ x: 0, z: 0, ang: -0.7, rise: 4, width: 5 }], bumps: [{ x: 5, z: 3, amp: -3, sigma: 4 }] }',
    bunkers: [{ c: [447, 330], rx: 5, rz: 4, rot: 0, type: 'bunker', depth: 3, note: 'behind, left' },
      { c: [440, 437], rx: 9, rz: 6, rot: 0.3, type: 'bunker', depth: 3.5, note: 'front left' },
      { c: [24, 912], rx: 4, rz: 6, rot: 0.1, type: 'fbunker', depth: 2.5, note: 'left of the fairway' },
      { c: [12, 990], rx: 3.5, rz: 4.5, rot: 0, type: 'fbunker', depth: 2.5, note: 'left of the fairway, the second' }],
    water: [{ c: [175, 470], rx: 14, rz: 24 }, { c: [338, 637], rx: 24, rz: 17 }] },
  { yds: 377, par: 4, hcp: 5, desc: 'Dogleg right', ob: 50, wind: [8, 300], stimp: 11.5, halfWidth: 20, firstCut: 8,
    terrain: { roll: 0.8, note: 'flat, gently rolling throughout' },
    ref: [[478, 1530], [238, 866], [478, 414]],
    path: [[478, 1530], [380, 1340], [240, 1170], [225, 1000], [232, 866], [262, 760], [300, 660], [360, 570], [425, 480], [478, 414]],
    stations: [[[300, 1245], 12, 12], [[240, 1170], 75, 65], [[225, 1000], 90, 75], [[232, 866], 80, 75], [[262, 760], 55, 60], [[295, 670], 34, 38], [[322, 628], 18, 18], [[368, 558], 40, 40], [[430, 475], 36, 36], [[458, 440], 24, 24]],
    green: { c: [478, 414], rx: 10.5, rz: 17, rot: -0.15, shape: egg(-90, 0.1) }, pinOff: [-1, -6],
    surface: '{ tilt: { x: -0.008, z: -0.008 }, bumps: [{ x: 3, z: 4, amp: 4, sigma: 4.5 }, { x: -4, z: -5, amp: -3, sigma: 4 }] }',
    bunkers: [{ c: [415, 407], rx: 4.5, rz: 5, rot: 0, type: 'bunker', depth: 3, note: 'left' },
      { c: [532, 445], rx: 8.5, rz: 8, rot: 0.2, type: 'bunker', depth: 4, note: 'right, the big one' },
      { c: [110, 915], rx: 7, rz: 13, rot: 0.1, type: 'fbunker', depth: 2.5, note: 'left of the landing zone' },
      // (user notes 2026-12-05: "we're missing one bunker ... about 75 yards out from the green ... on the right-hand side")
      { c: [368, 631], rx: 5, rz: 8, rot: -0.59, type: 'fbunker', depth: 2.5, note: 'right of the approach, 75 yds out (user notes)' }],
    water: [{ c: [310, 1485], rx: 31, rz: 17 }],
    // (user request 2026-12-05: "make the trees taller near the tee box ... almost impossible to get over the trees and
    // cut them on this hole") the trees inside the dogleg, from the tee to the second leg, where a cut at the green flies
    tallTrees: [{ c: [440, 1110], rx: 45, rz: 125, rot: 0, k: 2.2 }] },
  { yds: 334, par: 4, hcp: 11, desc: 'Straightaway, the fairway opening to the right', ob: 40, wind: [12, 10], stimp: 11, halfWidth: 16, firstCut: 7,
    terrain: { tee: [2.5, 100], rise: [150, 2.5], roll: 0.3, note: 'a slightly elevated tee onto a lower fairway, uphill the last 150 yds' },
    ref: [[463, 1525], [412, 914], [450, 408]],
    path: [[463, 1525], [440, 1100], [412, 914], [420, 700], [440, 560], [450, 408]],
    stations: [[[440, 1100], 8, 8], [[428, 1020], 40, 40], [[412, 914], 42, 58], [[415, 800], 35, 75], [[420, 700], 35, 90], [[432, 610], 37, 88], [[440, 555], 22, 82], [[446, 500], 6, 72], [[449, 458], 0, 55]],
    green: { c: [450, 408], rx: 11.5, rz: 12.5, rot: 0, shape: kidney(-135, 0.07, 0.08) }, pinOff: [3, -2],
    surface: '{ tilt: { x: 0.004, z: -0.011 }, bumps: [{ x: -5, z: 2, amp: 3, sigma: 4 }] }',
    bunkers: [{ c: [397, 432], rx: 3.5, rz: 6.5, rot: 0, type: 'bunker', depth: 3, note: 'left' },
      { c: [443, 472], rx: 5, rz: 6, rot: 0.2, type: 'bunker', depth: 3.5, note: 'front, on the line' },
      { c: [383, 778], rx: 4, rz: 4, rot: 0, type: 'fbunker', depth: 2, note: 'left edge of the fairway' }] },
  { yds: 163, par: 3, hcp: 1, desc: 'Narrow par 3 to a long green, sand both sides', ob: 34, wind: [7, 90], stimp: 12, halfWidth: 7, firstCut: 6,
    terrain: { roll: 0.2, note: 'generally flat' },
    ref: [[603, 1415], [478, 440]],
    path: [[603, 1415], [560, 1050], [520, 790], [500, 620], [478, 440]],
    stations: [[[522, 800], 28, 24], [[513, 740], 50, 38], [[504, 650], 45, 24], [[496, 590], 35, 20], [[489, 545], 30, 26]],
    green: { c: [478, 440], rx: 10, rz: 16, rot: 0.2, shape: [...peanut(0.2), [3, 0.05, 90]] }, pinOff: [-1, 6],
    surface: '{ tilt: { x: -0.005, z: -0.009 }, tiers: [{ x: 0, z: -1, ang: -Math.PI / 2, rise: 4, width: 4 }], bumps: [{ x: 3, z: 6, amp: -3, sigma: 3.5 }] }',
    bunkers: [{ c: [357, 375], rx: 3, rz: 4.2, rot: 0, type: 'bunker', depth: 3.5, note: 'back left' },
      { c: [386, 560], rx: 3, rz: 6, rot: 0.2, type: 'bunker', depth: 4, note: 'front left' },
      { c: [580, 490], rx: 2.6, rz: 6, rot: -0.1, type: 'bunker', depth: 3.5, note: 'right' }] },
  { yds: 359, par: 4, hcp: 15, desc: 'Between the ponds, then bending left', ob: 45, wind: [10, 160], stimp: 11.5, halfWidth: 19, firstCut: 7,
    terrain: { rise: [100, 1.8], roll: 0.6, note: 'some undulation, slightly uphill the last 100 yds' },
    ref: [[372, 1430], [565, 1013], [469, 522]],
    path: [[372, 1430], [440, 1330], [505, 1270], [535, 1150], [562, 1013], [540, 850], [500, 680], [469, 522]],
    stations: [[[482, 1298], 10, 10], [[505, 1270], 50, 48], [[535, 1150], 72, 68], [[562, 1013], 56, 40], [[550, 920], 66, 52], [[540, 850], 74, 50], [[520, 760], 72, 48], [[500, 680], 58, 50], [[490, 640], 42, 42], [[482, 590], 45, 40], [[475, 556], 34, 34]],
    green: { c: [469, 522], rx: 11.5, rz: 14.5, rot: 0, shape: peanut(0.24) }, pinOff: [1, -7],
    surface: '{ tilt: { x: 0.006, z: -0.008 }, bumps: [{ x: -3, z: -3, amp: 4, sigma: 4 }, { x: 4, z: 5, amp: -3, sigma: 4 }] }',
    bunkers: [{ c: [430, 497], rx: 3.5, rz: 4.5, rot: 0, type: 'bunker', depth: 3, note: 'left' },
      { c: [505, 545], rx: 4, rz: 5, rot: 0, type: 'bunker', depth: 3, note: 'front right' }],
    water: [{ c: [452, 1010], rx: 16, rz: 33 }, { c: [650, 985], rx: 17, rz: 30 }] },
  { yds: 180, par: 3, hcp: 3, desc: 'Long par 3 to an angled green', ob: 38, wind: [9, 330], stimp: 12, halfWidth: 12, firstCut: 7,
    terrain: { roll: 0.5, note: 'flat with light contouring' },
    ref: [[540, 1490], [441, 417]],
    path: [[540, 1490], [525, 1000], [500, 800], [470, 600], [441, 417]],
    stations: [[[506, 855], 20, 20], [[500, 800], 85, 55], [[485, 700], 105, 75], [[472, 620], 80, 60], [[466, 585], 32, 32], [[460, 545], 24, 30], [[452, 492], 18, 26]],
    green: { c: [441, 417], rx: 10, rz: 14, rot: 0.55, shape: egg(-90, 0.09) }, pinOff: [-2, -4],
    surface: '{ tilt: { x: -0.007, z: -0.006 }, tiers: [{ x: 0, z: 0, ang: 0, rise: 4, width: 5 }], bumps: [{ x: -6, z: 3, amp: -3, sigma: 4 }] }',
    bunkers: [{ c: [522, 383], rx: 4.5, rz: 11, rot: 0.84, type: 'bunker', depth: 4, note: 'back right, a long one along the green' },
      { c: [385, 537], rx: 8.5, rz: 9, rot: -0.2, type: 'bunker', depth: 4, note: 'front left' }],
    water: [{ c: [390, 1265], rx: 18, rz: 33 }] },
  { yds: 455, par: 5, hcp: 17, desc: 'Par 5 bending round a stand of trees', ob: 48, wind: [11, 190], stimp: 11, halfWidth: 16, firstCut: 8,
    terrain: { roll: 0.25, note: 'flat' },
    ref: [[447, 1625], [468, 971], [393, 602], [447, 457]],      // (the app's line cuts the corner over the trees)
    path: [[447, 1625], [450, 1300], [468, 971], [545, 830], [592, 700], [585, 575], [535, 485], [447, 457]],
    stations: [[[449, 1440], 10, 10], [[450, 1380], 35, 45], [[450, 1300], 32, 65], [[458, 1150], 30, 62], [[466, 1000], 55, 60], [[505, 900], 45, 45], [[545, 830], 45, 42], [[592, 700], 45, 30], [[585, 575], 42, 35], [[535, 485], 40, 35], [[490, 468], 30, 30]],
    green: { c: [447, 457], rx: 11, rz: 13, rot: 0.3, shape: kidney(180, 0.07, 0.08) }, pinOff: [2, -3],
    surface: '{ tilt: { x: 0.005, z: -0.010 }, bumps: [{ x: 3, z: -4, amp: 3, sigma: 4 }, { x: -4, z: 5, amp: -3, sigma: 4 }] }',
    bunkers: [{ c: [420, 875], rx: 6, rz: 6, rot: 0, type: 'fbunker', depth: 3, note: 'inside the corner: guards the cut' },
      { c: [530, 1060], rx: 4.5, rz: 10, rot: 0.1, type: 'fbunker', depth: 2.5, note: 'right of the landing zone' },
      { c: [395, 455], rx: 4, rz: 4, rot: 0, type: 'bunker', depth: 3, note: 'left of the green' }],
    // (user notes 2026-12-03: a central strip of trees splits the fairway about 150 yds out; the left route narrow)
    lanes: [{ pts: [[478, 920], [455, 860], [430, 790], [408, 700], [400, 610], [410, 530], [432, 487]], w: 6, note: 'the narrow left route' }],
    groves: [{ c: [480, 660], rx: 13, rz: 52, rot: 0 }] },      // the strip of trees between the two routes
  { yds: 327, par: 4, hcp: 7, desc: 'Carry the pond, then bend left', ob: 42, wind: [8, 240], stimp: 11.5, halfWidth: 18, firstCut: 7,
    terrain: { rise: [50, 0.8], roll: 0.25, note: 'flat, a very slight rise the last 50 yds' },
    ref: [[472, 1555], [657, 815], [467, 393]],
    path: [[472, 1555], [560, 1250], [610, 1000], [657, 815], [600, 600], [520, 470], [467, 393]],
    stations: [[[566, 1215], 10, 10], [[575, 1170], 32, 32], [[592, 1100], 32, 32],
      [[642, 868], 50, 85], [[657, 815], 67, 78], [[630, 710], 85, 72], [[600, 600], 95, 55], [[560, 535], 62, 45], [[538, 498], 30, 28], [[510, 455], 22, 22]],
    gaps: [[[598, 1085], [641, 876]]],                          // the pond
    green: { c: [467, 393], rx: 11.5, rz: 12, rot: 0, shape: kidney(-30, 0.1, 0.1) }, pinOff: [-3, 2],
    surface: '{ tilt: { x: -0.006, z: -0.012 }, bumps: [{ x: -3, z: 3, amp: 4, sigma: 4 }] }',
    bunkers: [{ c: [535, 402], rx: 3.5, rz: 4, rot: 0, type: 'bunker', depth: 3, note: 'right' },
      { c: [455, 452], rx: 4, rz: 3.5, rot: 0, type: 'bunker', depth: 3, note: 'front left' },
      { c: [640, 512], rx: 10, rz: 6, rot: 0.1, type: 'fbunker', depth: 2.5, note: 'right of the approach' }],
    water: [{ c: [660, 977], rx: 50, rz: 26 }] },                // (about 100 x 52 yds: the carry off the tee)
];
build('HOLES_T2', H);
