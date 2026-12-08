// Runs in the page (tools/sounds/cut.js starts it through the probe): decodes the recording at window.__file and
// returns what is cut from it as small WAVs (base64), with the numbers to judge each by.
//   window.__cut = { at, len, fade } (ms): one cut, from exactly there, that long, faded out over the last `fade`
//   no at: every strike the page can find in the recording, each cut where it starts and ended once it has rung out
(async () => {
  const done = (o) => 'SOUNDCUT ' + JSON.stringify(o), P = window.__cut || {};
  const r = await fetch(window.__file); if (!r.ok) return done({ error: `no such file on the dev server: ${window.__file}` });
  let buf; try { buf = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await r.arrayBuffer()); } catch (e) { return done({ error: `the browser can't decode it (${e.message || e})` }); }
  if (P.rate && P.rate !== buf.sampleRate) {          // (--rate: resampled by the browser, mono)
    const oc = new OfflineAudioContext(1, Math.ceil(buf.duration * P.rate), P.rate), s = oc.createBufferSource();
    s.buffer = buf; s.connect(oc.destination); s.start(); buf = await oc.startRendering();
  }
  const sr = buf.sampleRate, n = buf.length, ch = buf.numberOfChannels, C = [...Array(ch)].map((_, i) => buf.getChannelData(i));
  const d = new Float32Array(n); for (const c of C) for (let i = 0; i < n; i++) d[i] += c[i] / ch;          // mono
  const ms = (t) => Math.round(t / 1000 * sr), H = ms(0.5);
  const top = (a, b) => { let p = 0; for (let i = Math.max(0, a); i < Math.min(n, b); i++) { const v = Math.abs(d[i]); if (v > p) p = v; } return p; };
  const W = ms(5), L = []; for (let i = 0; i < n; i += W) L.push(top(i, i + W));          // the level in 5 ms steps
  const loudest = Math.max(...L), sorted = [...L].sort((a, b) => a - b), floor = sorted[Math.floor(L.length * 0.2)];
  let spans;
  if (P.at !== undefined) { const start = Math.min(n - 1, ms(P.at)); spans = [[start, Math.min(n, start + ms(P.len || 250))]]; }
  else {
    // the strikes: a step that jumps to four times the 35 ms before it and is a quarter of the file's loudest or more.
    // Of two within 300 ms the louder is the strike; with none that stands out so, the file's loudest moment is it.
    let cand = []; for (let j = 8; j < L.length; j++) if (L[j] > loudest * 0.25 && L[j] > 4 * Math.max(1e-5, ...L.slice(j - 8, j - 1))) cand.push(j);
    if (!cand.length) cand = [L.indexOf(loudest)];
    const hits = []; for (const j of cand.sort((a, b) => L[b] - L[a])) if (hits.every((k) => Math.abs(k - j) > 60)) hits.push(j);
    hits.sort((a, b) => a - b);
    spans = hits.map((j, k) => {
      // this strike's loudest sample, and its first: back from the loudest in half-milliseconds while the level holds a
      // quarter of the way up from what came before it (the club's swish, or the background) to the loudest; one dip
      // is passed over, two end it. (The game can't play the swish ahead of the strike: it is cut off.)
      let p = j * W, pk = 0; for (let i = Math.max(0, j * W - ms(5)); i < Math.min(n, j * W + ms(15)); i++) if (Math.abs(d[i]) > pk) { pk = Math.abs(d[i]); p = i; }
      const pre = []; for (let i = p - ms(45); i < p - ms(15); i += H) if (i >= 0) pre.push(top(i, i + H));
      const B = pre.length ? pre.sort((a, b) => a - b)[pre.length >> 1] : 0, T = B + 0.25 * (pk - B);
      let on = p - (p % H), dips = 0; for (let i = on - H; i > p - ms(15) && i >= 0; i -= H) { if (top(i, i + H) < T) { if (++dips > 1) break; } else { dips = 0; on = i; } }
      const start = Math.max(0, on - H);
      // its end: once 50 ms pass below 2% of the strike (or twice the recording's floor), 600 ms at most, the next strike at the latest
      const thr = Math.max(pk * 0.02, floor * 2), limit = Math.min(n, start + ms(600), k + 1 < hits.length ? hits[k + 1] * W - ms(60) : n);
      let end = limit, quiet = 0; for (let i = p; i < limit; i += W) { quiet = top(i, i + W) < thr ? quiet + 1 : 0; if (quiet >= 10) { end = i + W; break; } }
      return [start, Math.min(n, Math.max(end, start + ms(150)))];
    });
  }
  const takes = spans.map(([start, end]) => {
    // set to the same loudness (-1 dB), half a millisecond of fade in (no click), a fade out at the end
    const len = end - start, pk = top(start, end) || 1, out = new Int16Array(len), gain = 0.89 / pk, fadeOut = Math.min(ms(P.fade || 40), len >> 1), fadeIn = Math.max(H, Math.min(ms(P.fadeIn || 0), len >> 1));
    let at = start; for (let i = start; i < end; i++) if (Math.abs(d[i]) === pk) { at = i; break; }
    for (let i = 0; i < len; i++) {
      let g = gain; if (i < fadeIn) g *= fadeIn === H ? i / H : 0.5 - 0.5 * Math.cos(Math.PI * i / fadeIn); if (i >= len - fadeOut) g *= 0.5 - 0.5 * Math.cos(Math.PI * (len - i) / fadeOut);
      out[i] = Math.round(Math.max(-1, Math.min(1, d[start + i] * g)) * 32767);
    }
    // was it too loud for the phone: a sample at the limit in any channel
    let clipped = 0; for (const c of C) for (let i = start; i < end; i++) if (Math.abs(c[i]) >= 0.985) clipped++;
    const wav = new DataView(new ArrayBuffer(44 + len * 2)), str = (o, s) => { for (let i = 0; i < s.length; i++) wav.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); wav.setUint32(4, 36 + len * 2, true); str(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
    wav.setUint32(24, sr, true); wav.setUint32(28, sr * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); str(36, 'data'); wav.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) wav.setInt16(44 + i * 2, out[i], true);
    let bin = ''; const u8 = new Uint8Array(wav.buffer); for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
    return { atMs: +(start / sr * 1000).toFixed(1), peak: +pk.toFixed(3), peakInMs: +((at - start) / sr * 1000).toFixed(1), clipped, before: +(top(start - ms(50), start) / pk).toFixed(3), floor: +(floor / pk).toFixed(3), ms: Math.round(len / sr * 1000), wav: btoa(bin) };
  });
  return done({ file: window.__file, seconds: +(n / sr).toFixed(2), sampleRate: sr, channels: ch, takes });
})()
