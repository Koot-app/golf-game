// Runs in the page (tools/sounds/cut.js starts it through the probe): decodes the recording at window.__file, finds
// each strike in it, and returns every one cut out as a small WAV (base64), with the numbers to judge it by.
(async () => {
  const done = (o) => 'SOUNDCUT ' + JSON.stringify(o);
  const r = await fetch(window.__file); if (!r.ok) return done({ error: `no such file on the dev server: ${window.__file}` });
  let buf; try { buf = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await r.arrayBuffer()); } catch (e) { return done({ error: `the browser can't decode it (${e.message || e})` }); }
  const sr = buf.sampleRate, n = buf.length, ch = buf.numberOfChannels, C = [...Array(ch)].map((_, i) => buf.getChannelData(i));
  const d = new Float32Array(n); for (const c of C) for (let i = 0; i < n; i++) d[i] += c[i] / ch;          // mono
  const ms = (t) => Math.round(t / 1000 * sr);
  const top = (a, b) => { let p = 0; for (let i = Math.max(0, a); i < Math.min(n, b); i++) { const v = Math.abs(d[i]); if (v > p) p = v; } return p; };
  // the level in 5 ms steps, and the strikes: a step that jumps to four times the 35 ms before it, a quarter of the
  // file's loudest or more, and 300 ms or more after the last one
  const W = ms(5), L = []; for (let i = 0; i < n; i += W) L.push(top(i, i + W));
  const loudest = Math.max(...L), sorted = [...L].sort((a, b) => a - b), floor = sorted[Math.floor(L.length * 0.2)];
  const hits = []; for (let j = 8; j < L.length; j++) if (L[j] > loudest * 0.25 && L[j] > 4 * Math.max(1e-5, ...L.slice(j - 8, j - 1)) && (!hits.length || j - hits[hits.length - 1] > 60)) hits.push(j);
  const takes = hits.map((j, k) => {
    // the loudest sample of this strike, and its first: back from the loudest, in half-milliseconds, while the level
    // holds above a tenth of it (what comes before is the club's swish: the game can't play that ahead of the strike)
    let p = j * W, pk = 0; for (let i = Math.max(0, j * W - ms(5)); i < Math.min(n, j * W + ms(15)); i++) if (Math.abs(d[i]) > pk) { pk = Math.abs(d[i]); p = i; }
    const H = ms(0.5); let on = p - (p % H); for (let i = on - H; i > p - ms(15) && i >= 0; i -= H) { if (top(i, i + H) < pk * 0.1) break; on = i; }
    const start = Math.max(0, on - H);
    // its end: once 50 ms pass below 2% of the strike (or twice the recording's floor), 600 ms at most, the next strike at the latest
    const thr = Math.max(pk * 0.02, floor * 2), limit = Math.min(n, start + ms(600), k + 1 < hits.length ? hits[k + 1] * W - ms(60) : n);
    let end = limit, quiet = 0; for (let i = p; i < limit; i += W) { quiet = top(i, i + W) < thr ? quiet + 1 : 0; if (quiet >= 10) { end = i + W; break; } }
    end = Math.min(n, Math.max(end, start + ms(150)));
    const len = end - start, out = new Int16Array(len), gain = 0.89 / pk, fadeOut = Math.min(ms(40), len >> 1);
    for (let i = 0; i < len; i++) {
      let g = gain; if (i < H) g *= i / H; if (i >= len - fadeOut) g *= 0.5 - 0.5 * Math.cos(Math.PI * (len - i) / fadeOut);
      out[i] = Math.round(Math.max(-1, Math.min(1, d[start + i] * g)) * 32767);
    }
    // was it too loud for the phone: a sample at the limit in any channel
    let clipped = 0; for (const c of C) for (let i = start; i < end; i++) if (Math.abs(c[i]) >= 0.985) clipped++;
    const wav = new DataView(new ArrayBuffer(44 + len * 2)), str = (o, s) => { for (let i = 0; i < s.length; i++) wav.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); wav.setUint32(4, 36 + len * 2, true); str(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
    wav.setUint32(24, sr, true); wav.setUint32(28, sr * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); str(36, 'data'); wav.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) wav.setInt16(44 + i * 2, out[i], true);
    let bin = ''; const u8 = new Uint8Array(wav.buffer); for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
    return { atMs: Math.round(start / sr * 1000), peak: +pk.toFixed(3), clipped, before: +(top(start - ms(50), start) / pk).toFixed(3), ms: Math.round(len / sr * 1000), wav: btoa(bin) };
  });
  return done({ file: window.__file, seconds: +(n / sr).toFixed(2), sampleRate: sr, channels: ch, floor: +floor.toFixed(4), takes });
})()
