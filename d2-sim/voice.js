// Sound for the D2 on the page: what its speaker plays, and a microphone, or a sample sentence in its place.
//
// Nothing here sends anything anywhere. The microphone is asked for only after a button in the page's own
// question was pressed, and let go when the memo's page is left. Sound in is turned into the 8000
// samples a second the device records, and handed to the module; that is where it stays.

const NONE = 0, SHUT = 1, ASKING = 2, OPEN = 3, REFUSED = 4;          // d2sound.h, Mic
const RATE = 8000;

export function voice(sim, el) {
  // --- out ---------------------------------------------------------------------------------------
  let out = null, next = 0, loud = false;
  const hear = () => {                                              // a browser lets a page sound only after a key or a tap
    if (!out) { try { out = new AudioContext({ sampleRate: RATE }); } catch { try { out = new AudioContext(); } catch { return; } } }
    if (out.state === 'suspended') out.resume();
  };
  // Music: the sample songs, on their own queue. Its volume is in the samples already.
  let songNext = 0, high = null;                                    // of its own: the other has a telephone's 8,000 samples a second
  function song(ms) {
    if (!sim.sim_song_n) return;
    const n = sim.sim_song_n(ms);
    if (!n || !out) { songNext = 0; return; }
    if (!high) { try { high = new AudioContext(); } catch { return; } }
    if (high.state === 'suspended') high.resume();
    if (high.state !== 'running') return;
    const pcm = new Int16Array(sim.memory.buffer, sim.sim_song(), n), b = high.createBuffer(1, n, 22050), to = b.getChannelData(0);
    for (let i = 0; i < n; i++) to[i] = pcm[i] / 32768;
    const s = high.createBufferSource(); s.buffer = b; s.connect(high.destination);
    if (songNext < high.currentTime + 0.01) songNext = high.currentTime + 0.12;
    s.start(songNext); songNext += n / 22050;
  }
  function frame(ms) {
    song(ms);
    const n = sim.sim_heard_n();
    // A memo is heard whenever it is played; so is a sample one chooses by (5); the tones and
    // clicks (Chats::Play, 3 and 4) only when somebody has turned the sound on.
    if (n > 0 && out && out.state === 'running' && (loud || sim.sim_playing() < 3 || sim.sim_playing() >= 5)) {
      const pcm = new Int16Array(sim.memory.buffer, sim.sim_heard(), n), b = out.createBuffer(1, n, RATE), to = b.getChannelData(0);
      const quiet = sim.sim_playing() === 7 || sim.sim_playing() === 8 ? 32768 * 5 : 32768;       // an SOS is as loud as a D2 goes: not in somebody's headphones
      for (let i = 0; i < n; i++) to[i] = pcm[i] / quiet;
      const s = out.createBufferSource(); s.buffer = b; s.connect(out.destination);
      if (next < out.currentTime + 0.01) next = out.currentTime + 0.07;
      s.start(next); next += n / RATE;
    }
    feed(ms);
  }

  // --- in ------------------------------------------------------------------------------------------
  let how = '', stream = null, ctx = null, gen = 0, sample = null, at = 0, takes = 0;     // how: 'mic', 'sample', or nothing chosen yet
  const give = (pcm) => {
    for (let i = 0; i < pcm.length; i += 4000) { const p = pcm.subarray(i, i + 4000); new Int16Array(sim.memory.buffer, sim.sim_wire(), p.length).set(p); sim.sim_mic_put(p.length); }
  };
  // A sample sentence starts with the take, and is followed by silence.
  function feed(ms) {
    if (how !== 'sample' || !sample || !wanted) return;
    if (takes !== sim.sim_mic_takes()) { takes = sim.sim_mic_takes(); at = 0; }
    const n = ms * RATE / 1000 | 0, p = new Int16Array(n);
    p.set(sample.subarray(at, at + n)); at += n;
    give(p);
  }
  // Any rate down to 8 kHz: a low-pass as long as it has to be, then every so-manieth place.
  function shrink(rate, done) {
    const step = rate / RATE, half = Math.ceil(step * 8), taps = new Float32Array(half * 2 + 1);
    let sum = 0; for (let i = -half; i <= half; i++) { const x = i / step * 0.92, w = 0.5 + 0.5 * Math.cos(Math.PI * i / (half + 1)); sum += taps[i + half] = w * (i ? Math.sin(Math.PI * x) / (Math.PI * x) : 1); }
    for (let i = 0; i < taps.length; i++) taps[i] /= sum;
    let have = new Float32Array(0), pos = 0;
    return (c) => {
      const all = new Float32Array(have.length + c.length); all.set(have); all.set(c, have.length);
      const o = [];
      while (Math.floor(pos) + taps.length <= all.length) { let v = 0; const k = Math.floor(pos); for (let i = 0; i < taps.length; i++) v += all[k + i] * taps[i]; o.push(Math.max(-32768, Math.min(32767, Math.round(v * 32767)))); pos += step; }
      const cut = Math.min(all.length, Math.floor(pos)); have = all.slice(cut); pos -= cut;
      if (o.length) done(Int16Array.from(o));
    };
  }
  let wanted = false;
  async function listen() {
    const me = ++gen;
    sim.sim_mic(ASKING);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
      if (me !== gen) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s; ctx = new AudioContext(); await ctx.audioWorklet.addModule(new URL('tap.js', import.meta.url));
      if (me !== gen) return drop();
      const node = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0 }), to = shrink(ctx.sampleRate, give);
      node.port.onmessage = ({ data }) => { if (me === gen) to(data); };
      ctx.createMediaStreamSource(s).connect(node);
      sim.sim_mic(OPEN); el.said('The microphone is on. The sound stays in this page.');
    } catch (e) { console.warn('microphone:', e.name, e.message); if (me === gen) { drop(); how = ''; sim.sim_mic(REFUSED); el.said('No microphone. The sample sentence works without one.'); } }
  }
  function drop() { gen++; stream?.getTracks().forEach((t) => t.stop()); stream = null; ctx?.close(); ctx = null; }
  async function useSample() {
    sim.sim_mic(ASKING);
    try {
      sample ||= new Int16Array((await (await fetch(new URL('sample.wav', import.meta.url))).arrayBuffer()).slice(44));
      how = 'sample'; if (wanted) sim.sim_mic(OPEN); el.said('A computer voice says a sample sentence while OK is held.');
    } catch { how = ''; sim.sim_mic(REFUSED); }
  }
  // The memo's page is there (or gone): the module says so.
  function mic(open) {
    wanted = !!open;
    if (!open) { drop(); el.hide(); el.said(''); if (how) sim.sim_mic(NONE); return; }
    if (how === 'sample') return useSample();
    if (how === 'mic') { if (!stream) listen(); return; }
    sim.sim_mic(ASKING); el.ask(!!navigator.mediaDevices?.getUserMedia);
  }
  const answer = (what) => {
    el.hide(); hear();
    if (what === 'mic') { how = 'mic'; listen(); } else if (what === 'sample') useSample(); else sim.sim_mic(REFUSED);
  };
  return { frame, mic, answer, hear, loud: (on) => { loud = on; if (on) hear(); } };
}
