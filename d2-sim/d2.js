// The page's end of the Phylax D2's interface: keys and time in, pictures out.
// Everything that looks like the device's software is in d2-sim.wasm; nothing is drawn here.

const UP = 0, DOWN = 1, LEFT = 2, RIGHT = 3, OK = 4, HOME = 5, BACK = 6, POWER = 7;
const $ = (id) => document.getElementById(id);
const device = $('device'), lcd = $('lcd'), dpad = $('dpad'), wait = $('wait');
const ctx = lcd.getContext('2d', { alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let sim = null, scale = 3, image = null, small = null, last = 0, radios = true, title = '', lit = -1, bright = -1, dark = false;

// --- the module ----------------------------------------------------------------------------
async function load() {
  const res = await fetch(new URL('d2-sim.wasm', import.meta.url));
  if (!res.ok) throw new Error('d2-sim.wasm: ' + res.status);
  const mod = await WebAssembly.compile(await res.arrayBuffer());
  const imports = {};
  // WASI, answered with nothing: there are no files here and no console.
  for (const i of WebAssembly.Module.imports(mod)) (imports[i.module] ||= {})[i.name] = () => 0;
  const inst = await WebAssembly.instantiate(mod, imports);
  inst.exports._initialize?.();
  return inst.exports;
}
const text = (at) => { const m = new Uint8Array(sim.memory.buffer); let e = at; while (m[e]) e++; return new TextDecoder().decode(m.subarray(at, e)); };

function setClock() {
  const d = new Date();
  sim.sim_clock(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getDay(), d.getHours(), d.getMinutes(), d.getSeconds(), -d.getTimezoneOffset());
}

// --- the picture ------------------------------------------------------------------------------
function view(s) {
  scale = s;
  image = new ImageData(320 * s, 240 * s);
  if (s === 1) {
    // Whole blocks of display pixels first, then a smooth fit: the panel's pixels stay
    // square and even at any size.
    const k = Math.max(2, Math.ceil(lcd.clientWidth * devicePixelRatio / 320));
    small = document.createElement('canvas'); small.width = 320; small.height = 240;
    lcd.width = 320 * k; lcd.height = 240 * k;
  } else { small = null; lcd.width = 960; lcd.height = 720; }
  $('v3').setAttribute('aria-pressed', s === 3); $('v1').setAttribute('aria-pressed', s === 1);
  if (sim) sim.sim_scale(s);
}
function show() {
  const n = image.width * image.height * 4;
  image.data.set(new Uint8ClampedArray(sim.memory.buffer, sim.sim_pixels(), n));
  if (small) {
    small.getContext('2d').putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, lcd.width, lcd.height);
  } else ctx.putImageData(image, 0, 0);
}

const LIGHT = ['', '252 176 40', '255 48 40', '45 224 200', '80 150 255', '50 225 140', '225 90 255', '255 255 255'];
function around() {
  const l = sim.sim_led();
  if (l !== lit) {
    lit = l;
    $('led').style.setProperty('--on', l ? 1 : 0);
    if (l) $('led').style.setProperty('--c', LIGHT[l]); else $('led').style.removeProperty('--c');
  }
  const b = sim.sim_bright();
  if (b !== bright) { bright = b; lcd.style.filter = b === 80 ? '' : `brightness(${(0.42 + b * 0.00725).toFixed(3)})`; }
  const off = !!sim.sim_dark(), t = off ? 'Screen off' : text(sim.sim_title());
  if (t !== title) { title = t; $('live').textContent = t; lcd.setAttribute('aria-label', `The Phylax D2's screen: ${t || 'locked'}`); }
  dark = off;
}

function tick(now) {
  requestAnimationFrame(tick);
  const ms = last ? Math.min(100, now - last) : 16;
  last = now;
  const whole = Math.round(ms + carry); carry = ms + carry - whole;
  if (sim.sim_frame(whole)) show();
  around();
}
let carry = 0;

// --- the keys --------------------------------------------------------------------------------------
const holders = new Map();                       // key -> how many things hold it down
function paint(k, on) {
  if (k <= OK) dpad.classList.toggle('p' + k, on);
  else document.querySelector(`[data-key="${k}"]`)?.classList.toggle('on', on);
}
function down(k) {
  if (!sim) return;
  const n = holders.get(k) || 0;
  holders.set(k, n + 1);
  if (n) return;
  paint(k, true);
  sim.sim_key(k, 1);
  if (k === OK) device.classList.remove('ask');
  if (sim.sim_setting(2) && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(7);
}
function up(k) {
  const n = holders.get(k) || 0;
  if (!n) return;
  holders.set(k, n - 1);
  if (n > 1) return;
  paint(k, false);
  sim.sim_key(k, 0);
}

let sliding = null;                              // the finger on the cross, and the arm it is on
for (const b of document.querySelectorAll('[data-key]')) {
  const k = +b.dataset.key;
  let held = false;
  const press = (e) => {
    if (e.button || held) return;
    stopShow();
    b.setPointerCapture?.(e.pointerId);
    held = true;
    if (k <= RIGHT) sliding = { id: e.pointerId, k };
    down(k);
  };
  const let_go = () => {
    if (!held) return;
    held = false;
    if (k <= RIGHT && sliding) { up(sliding.k); sliding = null; } else up(k);
  };
  b.addEventListener('pointerdown', press);
  b.addEventListener('pointerup', let_go);
  b.addEventListener('pointercancel', let_go);
  b.addEventListener('lostpointercapture', let_go);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  // Reached with Tab and pressed from a keyboard or a screen reader: a click with no pointer.
  b.addEventListener('click', (e) => { if (e.detail === 0) { stopShow(); down(k); setTimeout(() => up(k), 70); } });
}

// A thumb slides from one arm to the next without being lifted.
dpad.addEventListener('pointermove', (e) => {
  if (!sliding || e.pointerId !== sliding.id) return;
  const at = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.dpad .b');
  const k = at ? +at.dataset.key : -1;
  if (k < 0 || k > RIGHT || k === sliding.k) return;
  up(sliding.k); sliding.k = k; down(k);
});

function setRadios(on) {
  radios = on;
  $('radio').setAttribute('aria-checked', on);
  $('radioword').textContent = on ? 'on' : 'off';
  if (sim) sim.sim_switch(on ? 1 : 0);
}
$('radio').addEventListener('click', () => { stopShow(); setRadios(!radios); });

const MAP = { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT, Enter: OK, Escape: BACK, Home: HOME };
const LETTER = { h: HOME, p: POWER };
const byKey = new Map();                          // what each physical key is holding
addEventListener('keydown', (e) => {
  if (!sim || e.ctrlKey || e.metaKey || e.altKey) return;
  const onPage = e.target.closest?.('button, a, input');
  if (onPage && (e.key === 'Enter' || e.key === ' ')) return;         // that button's own key
  const typing = sim.sim_typing();
  if (typing && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter')) {
    e.preventDefault();
    stopShow();
    if (e.repeat && e.key === 'Enter') return;
    sim.sim_type(e.key === 'Backspace' ? 8 : e.key === 'Enter' ? 10 : e.key.charCodeAt(0));
    return;
  }
  let k = MAP[e.key];
  if (k === undefined && e.key === 'Backspace') k = BACK;
  if (k === undefined) k = LETTER[e.key.toLowerCase()];
  if (e.key.toLowerCase() === 'r' && !e.repeat) { stopShow(); setRadios(!radios); return; }
  if (e.key === ' ' && e.target === document.body) k = OK;
  if (k === undefined) return;
  e.preventDefault();
  if (e.repeat || byKey.has(e.code)) return;
  stopShow();
  byKey.set(e.code, k);
  down(k);
});
addEventListener('keyup', (e) => { const k = byKey.get(e.code); if (k !== undefined) { byKey.delete(e.code); up(k); } });
function letAllGo() { for (const [c, k] of byKey) { byKey.delete(c); up(k); } }
addEventListener('blur', letAllGo);
document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) letAllGo(); });

// It is not a touch screen, and somebody will touch it.
let nudged = 0;
lcd.addEventListener('pointerdown', () => {
  device.classList.remove('ask'); void device.offsetWidth; device.classList.add('ask');
  clearTimeout(nudged);
  $('nudge').innerHTML = '<span>It is not a touch screen. Use the red keys.</span>';
  $('nudge').classList.add('on');
  nudged = setTimeout(() => { $('nudge').classList.remove('on'); device.classList.remove('ask'); }, 3200);
});

// --- things to try: the same keys, pressed for you, slowly enough to follow ----------------------------
let show_no = 0, showing = null;
function stopShow() { if (!showing) return; show_no++; showing.setAttribute('aria-pressed', false); showing = null; for (const k of [...holders.keys()]) while (holders.get(k)) up(k); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(btn, steps) {
  stopShow();
  const me = ++show_no;
  showing = btn; btn.setAttribute('aria-pressed', true);
  device.classList.remove('ask');
  const alive = () => me === show_no;
  const hold = async (k, ms) => { if (!alive()) return; down(k); await sleep(ms); if (alive()) up(k); };
  const tap = async (k, after = 330) => { await hold(k, 95); await sleep(after); };
  const type = async (s) => { for (const c of s) { if (!alive()) return; sim.sim_type(c === '\n' ? 10 : c.charCodeAt(0)); await sleep(c === '\n' ? 900 : 85); } };
  // From wherever it is to the home screen's row called `name`, and in.
  const open = async (...names) => {
    if (sim.sim_dark()) await tap(OK, 300);
    if (text(sim.sim_title()) === '') await tap(OK, 380);              // locked, or starting
    if (text(sim.sim_title()) === '') await tap(OK, 380);
    await tap(HOME, 330);
    for (const n of names) {
      for (let i = 0; i < 9 && alive() && text(sim.sim_item()) !== n; i++) await tap(RIGHT, 200);
      await sleep(160);
      await tap(OK, 460);
    }
  };
  if (!radios) { setRadios(true); await sleep(300); }
  await steps({ tap, hold, type, open, sleep: async (ms) => { if (alive()) await sleep(ms); }, alive });
  if (alive()) { showing = null; btn.setAttribute('aria-pressed', false); }
}

const TRY = {
  subghz: async (d) => { await d.open('Wireless', 'Sub-GHz'); await d.sleep(1400); await d.tap(OK, 2400); await d.tap(OK, 300); },
  nfc: async (d) => { await d.open('Wireless', 'NFC'); await d.sleep(2500); await d.tap(RIGHT, 300); await d.tap(OK, 1800); await d.tap(OK, 200); },
  lora: async (d) => { await d.open('Wireless', 'LoRa'); await d.sleep(500); await d.tap(OK, 500); await d.type('See you at the bridge.\n'); },
  shell: async (d) => { await d.open('Tools', 'Shell'); await d.sleep(300); await d.type('ls\n'); await d.type('wifi\n'); await d.type('echo hello\n'); },
  switch: async (d) => { await d.open('Wireless', 'Sub-GHz'); await d.sleep(1300); if (d.alive()) setRadios(false); await d.sleep(3400); if (d.alive()) setRadios(true); },
  gps: async (d) => { await d.open('Sensors', 'GPS'); await d.sleep(1700); await d.tap(RIGHT, 200); },
};
for (const b of document.querySelectorAll('[data-try]')) b.addEventListener('click', () => {
  if (!sim) return;
  if (showing === b) { stopShow(); return; }
  const r = device.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) device.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  run(b, TRY[b.dataset.try]);
});

$('v3').addEventListener('click', () => view(3));
$('v1').addEventListener('click', () => view(1));
let sized = 0;
addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { if (scale === 1) view(1); }, 200); });

// --- go ---------------------------------------------------------------------------------------------------
try {
  sim = await load();
  view(3);
  setClock();
  sim.sim_start(3, calm.matches ? 0 : 1, 1);
  $('stamp').textContent = text(sim.sim_stamp());
  device.dataset.ready = '1';
  device.classList.add('ask');
  requestAnimationFrame(tick);
  // for the tests and the recording
  window.d2 = { sim, text, down, up, setRadios, view };
} catch (err) {
  wait.textContent = location.protocol === 'file:' ? 'Open this page from a web server: python3 -m http.server' : 'This browser cannot run it.';
  console.error(err);
}
