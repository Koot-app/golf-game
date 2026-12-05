// THE GAME'S SOUNDS, cut from the player's own recordings (user request, 2026-12-05).
//
//   node tools/sounds/cut.js <name> [--take N] [--url http://127.0.0.1:8090]
//
// Reads sounds/raw/<name>.* (a phone recording: .m4a, .wav, .mp3 ...; sounds/raw/ is git-ignored, the recordings have
// voices on them) and finds each strike in it. Each is cut to start half a millisecond before the strike (the game plays
// it at the instant of impact), ended once it has rung out, faded at both ends, set to the same loudness (-1 dB) and
// saved as a small mono WAV.
//   - one strike in the recording: it becomes sounds/<name>.wav, the file the game plays
//   - several: each goes to sounds/raw/takes/<name>-<N>.wav to listen to; --take N then makes that one sounds/<name>.wav
// The table says which takes to leave out: "clipped" is a strike that was too loud for the phone (it will sound
// crunchy: record from further away), "before" is how loud the 50 ms ahead of the strike were against it (the club's
// swish, or a noisy background).
//
// There is no ffmpeg here, so the decoding is done by Chrome: the dev server (node tools/test/devserver.js 8090) must
// be running, and the probe (tools/test/probe.js) loads the game's page and runs tools/sounds/cut-page.js in it.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..'), RAW = path.join(ROOT, 'sounds', 'raw'), args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const name = args.find((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--')));
if (!name || !/^[a-z0-9-]+$/.test(name)) { console.log('usage: node tools/sounds/cut.js <name> [--take N] [--url http://127.0.0.1:8090]   (name: lower case, e.g. driver)'); process.exit(1); }
const file = fs.existsSync(RAW) && fs.readdirSync(RAW).find((f) => f.toLowerCase().startsWith(name + '.'));
if (!file) { console.log(`no recording: put ${name}.m4a (or .wav) in sounds/raw/`); process.exit(1); }
const url = (opt('--url') || 'http://127.0.0.1:8090').replace(/\/$/, '');
let out;
try {
  out = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'test', 'probe.js'), `${url}/?nohome`, '-', '@' + path.join(__dirname, 'cut-page.js'), `window.__file=${JSON.stringify('/sounds/raw/' + file)}`, 'sounds'],
    { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
} catch (e) { console.log('the probe failed: ' + e.message); process.exit(1); }
const line = out.split('\n').find((l) => l.startsWith('SOUNDCUT '));
if (!line) { console.log(`no answer from the page: is the dev server running at ${url}?\n` + out.slice(0, 400)); process.exit(1); }
const res = JSON.parse(line.slice(9));
if (res.error) { console.log(res.error); process.exit(1); }
console.log(`sounds/raw/${file}: ${res.seconds} s, ${res.sampleRate} Hz, ${res.channels === 1 ? 'mono' : res.channels + ' channels'}, ${res.takes.length} strike${res.takes.length === 1 ? '' : 's'}`);
if (!res.takes.length) { console.log('no strike found in it: nothing stands out from the background'); process.exit(1); }
console.log(' take   at (s)   length   level   before   ');
res.takes.forEach((t, i) => console.log(`${String(i + 1).padStart(5)} ${(t.atMs / 1000).toFixed(2).padStart(8)} ${(t.ms + ' ms').padStart(8)} ${t.peak.toFixed(2).padStart(7)} ${(Math.round(t.before * 100) + '%').padStart(8)}   ${t.clipped ? `clipped (${t.clipped} samples at the limit): leave it out` : t.peak < 0.05 ? 'very quiet: it will hiss once made louder' : 'clean'}`));
const write = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(t.wav, 'base64')); console.log(`wrote ${path.relative(ROOT, p).replace(/\\/g, '/')} (${(fs.statSync(p).size / 1024).toFixed(0)} KB)`); };
const pick = +opt('--take') || (res.takes.length === 1 ? 1 : 0);
if (res.takes.length > 1) res.takes.forEach((t, i) => write(path.join(RAW, 'takes', `${name}-${i + 1}.wav`), t));
if (pick) { if (!res.takes[pick - 1]) { console.log(`no take ${pick}`); process.exit(1); } write(path.join(ROOT, 'sounds', `${name}.wav`), res.takes[pick - 1]); }
else console.log(`listen to the takes in sounds/raw/takes/, then: node tools/sounds/cut.js ${name} --take N`);
