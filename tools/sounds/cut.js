// THE GAME'S SOUNDS, cut from the player's own recordings (user request, 2026-12-05).
//
//   node tools/sounds/cut.js <name> [--file Recording.m4a] [--at ms --len ms [--fade ms]] [--take N] [--url http://127.0.0.1:8090]
//
// Reads a phone recording in sounds/raw/ (<name>.*, or --file; .m4a, .wav, .mp3 ...; sounds/raw/ is git-ignored, the
// recordings have voices on them) and writes sounds/<name>.wav, the small mono WAV the game plays: faded in over half a
// millisecond and out at its end, and set to the same loudness as the others (-1 dB).
//   --at, --len    the cut, by hand: from exactly --at (ms into the recording) for --len ms, faded out over --fade (40).
//                  The game plays a sound at the instant of its event (the club meeting the ball), so --at is where the
//                  strike itself starts: the swish before it is left out.
//   neither        the tool finds each strike itself. One in the recording becomes sounds/<name>.wav; several each go
//                  to sounds/raw/takes/<name>-<N>.wav to listen to, and --take N then makes that one sounds/<name>.wav.
// The table says how good a cut is: "clipped" was too loud for the phone (it will sound crunchy: record from further
// away); "before" is how loud the 50 ms ahead of the cut were against its loudest (the club's swish, or the background);
// "floor" is the recording's background against it (a high one hisses once it is made louder).
//
// THE CUTS AS MADE (found by looking at each recording's level in half-millisecond steps):
//   node tools/sounds/cut.js driver     --file driver.m4a    --at 424   --len 273      (as first cut; not re-cut since)
//   node tools/sounds/cut.js long-iron  --file LongIron.m4a  --at 559.5 --len 190
//   node tools/sounds/cut.js short-iron --file shortIron.m4a --at 625   --len 130 --fade 60
//   node tools/sounds/cut.js chip       --file Chip.m4a      --at 328   --len 110 --fade 50
//   node tools/sounds/cut.js hole       --file Hole.m4a      --at 1445  --len 1075 --fade 120
//   node tools/sounds/cut.js putt       --file Putt.m4a      --at 305.5 --len 80  --fade 50
// (the short iron's first sound is the ball, 12 ms before its loudest, the turf; the hole's cut starts with the ball
// tipping over the lip, 60 ms before it lands in the cup)
//
// THE CROWD (user's recordings, 2026-12-07), long clips, so at 22 kHz (--rate) into sounds/crowd/ (--dir: the arcade
// build copies only sounds/*.wav, and the arcade has no gallery), faded in (--fadein) as they start mid-sound:
//   node tools/sounds/cut.js ambient-1 --file Ambientcheer.m4a   --at 100 --len 8500  --fade 60   --fadein 60 --rate 22050 --dir crowd
//   node tools/sounds/cut.js ambient-2 --file Ambientcheer2.m4a  --at 450 --len 12000 --fade 60   --fadein 60 --rate 22050 --dir crowd
//   node tools/sounds/cut.js groan     --file badshot.m4a        --at 0   --len 6800  --fade 1500 --fadein 20 --rate 22050 --dir crowd
//   node tools/sounds/cut.js intro     --file GolfCrowdIntro.m4a --at 450 --len 9050  --fade 1500 --fadein 60 --rate 22050 --dir crowd
//   node tools/sounds/cut.js roar      --file Longputtgood.m4a   --at 150 --len 12000 --fade 2500 --fadein 60 --rate 22050 --dir crowd
// (GolfCrowdIntro.m4a is a copy of "Golf crowd intro.m4a": the dev server doesn't serve a name with a space in it. The
// starts skip each recording's silent lead-in; the roar's recording runs 16 s without dying down, so it's cut at 12.)
// THE APPLAUSE for a decent shot (user's recording, 2026-12-09), the gallery's (only with the crowd watching), at 22 kHz;
// the claps from 1.15 s, dying away by 5.85 (after that only the room and a knock or two):
//   node tools/sounds/cut.js applause  --file Applause.m4a       --at 1150 --len 4700 --fade 1300 --fadein 80 --rate 22050 --dir crowd
// (Applause.m4a is a copy of "Applause .m4a", for the same reason as the intro's.)
//   --rate Hz      resample to this rate (Chrome's own resampler, through an OfflineAudioContext)
//   --fadein ms    fade in over this long (default half a millisecond)
//   --dir name     write sounds/<name>/<sound>.wav
//
// There is no ffmpeg here, so the decoding is done by Chrome: the dev server (node tools/test/devserver.js 8090) must
// be running, and the probe (tools/test/probe.js) loads the game's page and runs tools/sounds/cut-page.js in it.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..'), RAW = path.join(ROOT, 'sounds', 'raw'), args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const name = args.find((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--')));
if (!name || !/^[a-z0-9-]+$/.test(name)) { console.log('usage: node tools/sounds/cut.js <name> [--file Recording.m4a] [--at ms --len ms [--fade ms]] [--take N] [--url http://127.0.0.1:8090]   (name: lower case, e.g. driver)'); process.exit(1); }
const all = fs.existsSync(RAW) ? fs.readdirSync(RAW).filter((f) => fs.statSync(path.join(RAW, f)).isFile()) : [];
const file = opt('--file') ? all.find((f) => f.toLowerCase() === opt('--file').toLowerCase()) : all.find((f) => f.toLowerCase().startsWith(name + '.'));
if (!file) { console.log(opt('--file') ? `no such recording in sounds/raw/: ${opt('--file')}` : `no recording: put ${name}.m4a (or .wav) in sounds/raw/, or name it with --file`); process.exit(1); }
const url = (opt('--url') || 'http://127.0.0.1:8090').replace(/\/$/, '');
const cut = opt('--at') !== null ? { at: +opt('--at'), len: +opt('--len') || 250, fade: +opt('--fade') || 40, fadeIn: +opt('--fadein') || 0, rate: +opt('--rate') || 0 } : null;
const DIR = opt('--dir') || '';
if (DIR && !/^[a-z0-9-]+$/.test(DIR)) { console.log('--dir: one folder under sounds/, lower case'); process.exit(1); }
let out;
try {
  out = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'test', 'probe.js'), `${url}/?nohome`, '-', '@' + path.join(__dirname, 'cut-page.js'), `window.__file=${JSON.stringify('/sounds/raw/' + file)};window.__cut=${JSON.stringify(cut)}`, 'sounds'],
    { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
} catch (e) { console.log('the probe failed: ' + e.message); process.exit(1); }
const line = out.split('\n').find((l) => l.startsWith('SOUNDCUT '));
if (!line) { console.log(`no answer from the page: is the dev server running at ${url}?\n` + out.slice(0, 400)); process.exit(1); }
const res = JSON.parse(line.slice(9));
if (res.error) { console.log(res.error); process.exit(1); }
console.log(`sounds/raw/${file}: ${res.seconds} s, ${res.sampleRate} Hz, ${res.channels === 1 ? 'mono' : res.channels + ' channels'}, ${cut ? 'cut by hand' : `${res.takes.length} strike${res.takes.length === 1 ? '' : 's'} found`}`);
if (!res.takes.length) { console.log('nothing cut'); process.exit(1); }
console.log(' take   at (ms)   length   level   loudest at   before   floor');
res.takes.forEach((t, i) => console.log(`${String(i + 1).padStart(5)} ${t.atMs.toFixed(1).padStart(9)} ${(t.ms + ' ms').padStart(8)} ${t.peak.toFixed(2).padStart(7)} ${(t.peakInMs.toFixed(1) + ' ms').padStart(12)} ${(Math.round(t.before * 100) + '%').padStart(8)} ${(Math.round(t.floor * 100) + '%').padStart(7)}   ${t.clipped ? `clipped (${t.clipped} samples at the limit): leave it out` : t.peak < 0.05 ? 'very quiet: it will hiss once made louder' : 'clean'}`));
const write = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(t.wav, 'base64')); console.log(`wrote ${path.relative(ROOT, p).replace(/\\/g, '/')} (${(fs.statSync(p).size / 1024).toFixed(0)} KB)`); };
const pick = +opt('--take') || (res.takes.length === 1 ? 1 : 0);
if (res.takes.length > 1) res.takes.forEach((t, i) => write(path.join(RAW, 'takes', `${name}-${i + 1}.wav`), t));
if (pick) { if (!res.takes[pick - 1]) { console.log(`no take ${pick}`); process.exit(1); } write(path.join(ROOT, 'sounds', DIR, `${name}.wav`), res.takes[pick - 1]); }
else console.log(`listen to the takes in sounds/raw/takes/, then: node tools/sounds/cut.js ${name} --take N`);
