/* The Phylax D2's own interface, on the 3D model's screen.

   This is the module the simulator page runs (d2-sim/d2-sim.wasm), at the panel's own 320 by 240, with
   nobody at the keys: each scene below presses them. It has two users:

     js/d2-3d.js          starts this file as a worker, away from the page's own thread, and puts the
                          pictures it sends on the model's screen
     site/d2_screens.py   imports it, runs every scene up to its picture, and saves that as the still in
                          img/d2/screens/

   So the still and the first moving picture of a scene are the same picture. A scene finds its way by
   the names on the screen: when an app moves or goes, the scene fails, says so, and the still stays. */

export const W = 320, H = 240;
const UP = 0, DOWN = 1, LEFT = 2, RIGHT = 3, OK = 4, HOME = 5;
const SET_THEME = 7, SET_UPRIGHT = 8, RED = 2, MIC_OPEN = 3;      // d2data.h, d2sound.h
const STEP = 16;

/* go: from the home screen to the picture. loop: what happens from there, over and over, until the visitor
   moves on; a scene without one does not move. When a loop ends the scene starts again. */
const turn = async (d, n, ms) => { for (let i = 0; i < n; i++) { await d.tap(RIGHT); await d.wait(ms); } };
const tag = (rights) => ({
  go: async (d) => { await d.open('Wireless', 'NFC'); for (let i = 0; i < rights; i++) await d.tap(RIGHT, 500); await d.wait(3400); },
  loop: async (d) => { await d.wait(2200); if (d.item() !== 'Emulate') await d.tap(RIGHT, 700); await d.tap(OK, 4200); await d.tap(OK, 900); await d.tap(LEFT, 2400); }
});
export const SCENES = {
  home: { go: (d) => d.wait(300), loop: async (d) => { await d.wait(1200); await turn(d, 6, 1300); } },
  wireless: { go: async (d) => { await d.open('Wireless'); await d.wait(300); }, loop: async (d) => { await d.wait(1000); await turn(d, 7, 1100); } },
  about: { go: async (d) => { await d.open('System', 'About'); await d.wait(400); } },
  wifi: {
    go: async (d) => { await d.open('Wireless', 'Wi-Fi'); await d.wait(2600); },
    loop: async (d) => { await d.wait(1800); await d.tap(DOWN, 700); await d.tap(DOWN, 700); await d.tap(UP, 500); await d.tap(UP, 900); await d.tap(OK, 4200); }
  },
  bluetooth: {
    go: async (d) => { await d.open('Wireless', 'Bluetooth'); await d.wait(2600); },
    loop: async (d) => { await d.wait(1600); for (let i = 0; i < 4; i++) await d.tap(DOWN, 900); await d.wait(1800); }
  },
  capture: { go: async (d) => { await d.open('Tools', 'Capture'); await d.tap(OK, 4200); }, loop: (d) => d.wait(45000) },
  subghz: {
    go: async (d) => { await d.open('Wireless', 'Sub-GHz'); await d.wait(4600); },
    loop: async (d) => { await d.wait(2400); await d.tap(OK, 3600); await d.tap(OK, 4200); }
  },
  lora: { go: async (d) => { await d.open('Messages'); await d.row('Radio'); await d.tap(OK, 2200); d.expect('LoRa'); }, loop: (d) => d.wait(45000) },
  nfc: {                                                          // reads a card, then opens and closes its details
    go: async (d) => { await d.open('Wireless', 'NFC'); await d.wait(3400); await d.tap(RIGHT, 500); await d.tap(RIGHT, 700); },
    loop: async (d) => { await d.wait(2200); await d.tap(OK, 4200); await d.tap(OK, 2400); }
  },
  lf: tag(1),
  ibutton: tag(2),
  gps: { go: async (d) => { await d.open('Apps', 'Maps'); await d.wait(3400); await d.tap(OK, 400); for (let i = 0; i < 7; i++) await d.tap(RIGHT, 200); await d.tap(OK, 1000); d.expect('Maps settings'); await d.row('GPS'); await d.tap(OK, 4200); d.expect('GPS'); }, loop: async (d) => { await d.wait(4200); await d.tap(RIGHT, 4200); await d.tap(LEFT, 400); } },
  ir: {
    go: async (d) => { await d.open('Wireless', 'Infrared'); await d.wait(400); await d.tap(OK, 900); d.expect('Remote'); },
    loop: async (d) => { await d.wait(1500); await d.tap(OK, 1500); await d.tap(DOWN, 600); await d.tap(OK, 700); await d.tap(OK, 700); await d.tap(OK, 1500); await d.tap(RIGHT, 700); await d.tap(OK, 1900); }
  },
  battery: { go: async (d) => { await d.open('Sensors', 'Battery'); await d.wait(1600); await d.tap(RIGHT, 1200); } },
  files: {
    go: async (d) => { await d.open('Tools', 'Files'); await d.wait(500); },
    loop: async (d) => { await d.wait(1300); await d.tap(OK, 1800); await d.tap(UP, 500); await d.tap(OK, 900); for (let i = 0; i < 3; i++) await d.tap(DOWN, 650); await d.wait(1200); }
  },
  store: { go: async (d) => { await d.open('Tools', 'App Store'); await d.wait(900); }, loop: async (d) => { await d.wait(1500); for (let i = 0; i < 5; i++) await d.tap(DOWN, 900); await d.wait(1500); } },
  memo: {
    go: async (d) => { await d.speaker(); await d.open('Messages'); await d.row('Juniper'); await d.tap(OK, 900); d.press(OK); await d.wait(3400); },
    loop: async (d) => { await d.wait(2600); d.lift(OK); await d.wait(2600); }
  },
  messages: {
    go: async (d) => { await d.open('Messages'); await d.row('Juniper'); await d.tap(OK, 1500); d.expect('Juniper'); },
    loop: async (d) => { await d.wait(1600); await d.tap(OK, 700); await d.type('On my way. Bringing the map.', 95); await d.wait(700); await d.type('\n', 0); await d.wait(9000); }
  },
  map: {
    go: async (d) => { await d.open('Apps', 'Maps'); await d.wait(4200); },
    loop: async (d) => {
      await d.wait(1200);
      for (const k of [RIGHT, UP, LEFT, DOWN]) { d.press(k); await d.wait(900); d.lift(k); await d.wait(1100); }
      await d.wait(1200);
    }
  },
  wardrive: { go: async (d) => { await d.open('Sensors', 'Wardrive'); await d.tap(OK, 9000); }, loop: (d) => d.wait(45000) },
  tailnet: { go: async (d) => { await d.open('System', 'Settings'); await d.row('Tailnet'); await d.tap(OK, 3000); d.expect('Tailnet'); }, loop: async (d) => { await d.wait(1800); for (let i = 0; i < 3; i++) await d.tap(DOWN, 900); await d.wait(2400); } },
  shell: {
    go: async (d) => { await d.open('Tools', 'Shell'); await d.wait(400); await d.type('uptime\nps\n', 60); await d.wait(700); },
    loop: async (d) => { await d.wait(1500); await d.type('wifi\n', 140); await d.wait(1500); await d.type('meminfo\n', 140); await d.wait(4200); }
  },
  browser: {
    go: async (d) => { await d.open('Apps', 'Browser'); await d.wait(900); },
    loop: async (d) => { await d.wait(1500); for (let i = 0; i < 6; i++) await d.tap(DOWN, 700); await d.wait(1500); }
  },
  // the game, played by the D-pad: along, turn, and let it drop
  stack: {
    go: async (d) => { await d.open('Apps', 'Signal Stack'); await d.wait(400); await d.tap(OK, 700); await play(d, PLAN); },
    loop: async (d) => { await play(d, PLAN.slice().reverse()); await d.wait(2500); }
  },
  quick: { go: async (d) => { await d.hold(HOME, 620); await d.wait(700); }, loop: async (d) => { await d.wait(1200); await d.tap(LEFT, 350); await d.tap(LEFT, 350); await d.tap(LEFT, 900); await d.tap(RIGHT, 350); await d.tap(RIGHT, 350); await d.tap(RIGHT, 1200); await d.tap(DOWN, 900); await d.tap(DOWN, 900); await d.tap(RIGHT, 900); await d.wait(1500); } },
  killed: { go: async (d) => { await d.open('Wireless', 'Sub-GHz'); await d.wait(800); d.radios(false); await d.wait(900); } }
};
const PLAN = [-4, 3, -1, 4, 1, -3, 2, -2];
async function play(d, moves) {
  for (const m of moves) {
    for (let i = 0; i < Math.abs(m); i++) await d.tap(m < 0 ? LEFT : RIGHT, 90);
    await d.hold(DOWN, 900); await d.wait(300);
  }
}

class Gone extends Error {}
const dec = new TextDecoder();

/* One D2, switched on. `base`: the folder of the simulator. With `slow` time passes as tick() says; without it
   a scene runs as fast as it can. */
export class Device {
  static async on(base, mod) {
    const d = new Device();
    d.base = base; d.seed = 7; d.t = 0; d.slow = false; d.waits = null; d.gone = false; d.changed = false;
    d.want = false; d.wav = null; d.at = 0; d.takes = 0;
    const mem = (p, n) => new Uint8Array(d.sim.memory.buffer, p, n);
    const own = {
      random: (p, n) => { const m = mem(p, n); for (let i = 0; i < n; i++) { d.seed = Math.imul(d.seed, 1103515245) + 12345 >>> 0; m[i] = d.seed >>> 16; } },
      mic: (open) => { d.want = !!open; if (open) d.sim.sim_mic(MIC_OPEN); },
      web_open: () => -1, web_read: () => -1
    };
    const imports = {};
    // no files, no console, no network; and a newer module's wishes this file does not know yet
    for (const i of WebAssembly.Module.imports(mod)) if (i.kind === 'function') (imports[i.module] ||= {})[i.name] = i.module === 'd2' && own[i.name] || (() => 0);
    d.sim = (await WebAssembly.instantiate(mod, imports)).exports;
    d.sim._initialize?.();
    d.sim.sim_clock(2026, 12, 22, 2, 12, 4, 31, -300);
    d.sim.sim_setting_put(SET_THEME, RED);
    d.sim.sim_setting_put(SET_UPRIGHT, 0);
    d.sim.sim_start(1, 1, 0);
    await d.wait(100);
    return d;
  }
  text(p) { const m = new Uint8Array(this.sim.memory.buffer); let e = p; while (m[e]) e++; return dec.decode(m.slice(p, e)); }
  title() { return this.text(this.sim.sim_title()); }
  item() { return this.text(this.sim.sim_item()); }
  pixels(to) { const n = W * H * 4, from = new Uint8Array(this.sim.memory.buffer, this.sim.sim_pixels(), n); if (!to) return from.slice(); to.set(from); return to; }

  // `ms` pass. Null, or the file the map asks for.
  step(ms) {
    if (this.want && this.wav) {                    // the sample sentence, into the microphone
      if (this.takes !== this.sim.sim_mic_takes()) { this.takes = this.sim.sim_mic_takes(); this.at = 0; }
      const n = ms * 8, p = new Int16Array(this.sim.memory.buffer, this.sim.sim_wire(), n);
      p.fill(0); p.set(this.wav.subarray(this.at, this.at + n)); this.at += n;
      this.sim.sim_mic_put(n);
    }
    this.t += ms;
    if (this.sim.sim_frame(ms)) this.changed = true;
    const w = this.sim.sim_file_want?.();
    return w ? this.text(w) : null;
  }
  async file(name) {
    const r = await fetch(this.base + 'map/' + name);
    if (!r.ok) throw new Error(name + ': ' + r.status);
    const b = new Uint8Array(await r.arrayBuffer()), at = this.sim.sim_file_room(b.length);
    new Uint8Array(this.sim.memory.buffer, at, b.length).set(b);
    this.sim.sim_file_here(at, b.length);
  }
  async speaker() {
    const r = await fetch(this.base + 'sample.wav');
    if (!r.ok) throw new Error('sample.wav: ' + r.status);
    this.wav = new Int16Array((await r.arrayBuffer()).slice(44));
  }

  async wait(ms) {
    if (this.gone) throw new Gone();
    if (this.slow) { const until = this.t + ms; await new Promise((ok, no) => { this.waits = { until, ok, no }; }); return; }
    for (let t = 0; t < ms; t += STEP) {
      const f = this.step(STEP);
      if (f) await this.file(f);
      if (this.gone) throw new Gone();
      if (this.each) this.each(this);
    }
  }
  // slow time: called by the clock, with what has passed
  tick(ms) {
    for (; ms > 0; ms -= STEP) { const f = this.step(STEP); if (f && !this.asking) { this.asking = true; this.file(f).then(() => { this.asking = false; }, () => {}); } }
    const w = this.waits;
    if (w && this.t >= w.until) { this.waits = null; w.ok(); }
  }
  leave() { this.gone = true; const w = this.waits; this.waits = null; if (w) w.no(new Gone()); }

  press(k) { this.sim.sim_key(k, 1); }
  lift(k) { this.sim.sim_key(k, 0); }
  async hold(k, ms) { this.press(k); await this.wait(ms); this.lift(k); }
  async tap(k, after) { await this.hold(k, 64); await this.wait(after || 320); }
  async type(s, each) { for (const c of s) { this.sim.sim_type(c === '\n' ? 10 : c.charCodeAt(0)); await this.wait(each); } }
  radios(on) { this.sim.sim_switch(on ? 1 : 0); }
  expect(t) { if (this.title() !== t) throw new Error('expected ' + t + ', found ' + this.title()); }
  // along a folder to the app of that name, and in
  async open(...names) {
    for (const n of names) {
      const from = this.sim.sim_screen();
      for (let i = 0; i < 14 && this.item() !== n; i++) await this.tap(RIGHT, 240);
      if (this.item() !== n) throw new Error('there is no ' + n + ' in ' + this.title());
      await this.tap(OK, 460);
      if (this.sim.sim_screen() === from) throw new Error(n + ' did not open');
    }
  }
  async row(name) {
    for (let i = 0; i < 30 && this.item() !== name; i++) await this.tap(DOWN, 160);
    if (this.item() !== name) throw new Error('there is no line ' + name + ' in ' + this.title());
  }
}

export async function module(base) {
  const r = await fetch(base + 'd2-sim.wasm');
  if (!r.ok) throw new Error('d2-sim.wasm: ' + r.status);
  return WebAssembly.compile(await r.arrayBuffer());
}

/* ---- as a worker: {base}, then {scene}, {run}, {radios}; a picture's memory comes back as {back} ---- */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let base = '', mod = null, dev = null, name = '', run = true, last = 0, timer = 0, spare = [], turnNo = 0, radios = true;
  const FRAME = 33;
  const send = () => {
    if (!dev || !dev.live || !dev.changed || !spare.length) return;        // the page has not drawn the last two: this one can wait
    const b = spare.pop();
    dev.changed = false;
    dev.pixels(new Uint8Array(b));
    self.postMessage({ scene: name, picture: b, cut: dev.cut }, [b]);
    dev.cut = false;
  };
  const beat = () => {
    timer = 0;
    if (!run || !dev || !dev.live) return;
    const now = performance.now(), ms = Math.min(96, now - last);
    if (ms >= STEP) { const whole = ms - ms % STEP; last = now - ms % STEP; try { dev.tick(whole); send(); } catch (e) { fail(e); return; } }
    timer = setTimeout(beat, FRAME);
  };
  const begin = () => { if (!timer && run && dev && dev.live) { last = performance.now(); timer = setTimeout(beat, FRAME); } };
  const fail = (e) => { turnNo++; dev = null; self.postMessage({ scene: name, failed: String(e && e.message || e) }); };
  async function show(n) {
    const me = ++turnNo;                             // whoever asked last
    if (dev) { dev.leave(); dev = null; }
    name = n;
    const s = SCENES[n];
    if (!s || !s.loop) return;
    try {
      for (let again = false; me === turnNo; again = true) {
        const d = await Device.on(base, await (mod ||= module(base)));
        await s.go(d);
        if (me !== turnNo) return;
        if (!radios) d.radios(false);                // the switch stays as it is when a scene begins again
        d.slow = d.live = d.changed = true; d.cut = again;
        dev = d;
        begin();
        await s.loop(d);
        d.live = false;
      }
    } catch (e) { if (!(e instanceof Gone) && me === turnNo) fail(e); }
  }
  self.onmessage = ({ data: m }) => {
    if (m.base) { base = m.base; spare = [new ArrayBuffer(W * H * 4), new ArrayBuffer(W * H * 4)]; }
    if (m.back) spare.push(m.back);
    if (m.run !== undefined) { run = m.run; begin(); }
    if (m.scene !== undefined && m.scene !== name) { radios = true; show(m.scene); }
    if (m.radios !== undefined) { radios = m.radios; if (dev && dev.live) dev.radios(radios); }
  };
}
