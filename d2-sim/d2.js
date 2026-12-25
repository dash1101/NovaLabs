// The page's end of the Phylax D2's interface: keys and time in, pictures out.
// Everything that looks like the device's software is in d2-sim.wasm; nothing is drawn here.

import { voice } from './voice.js';
import { sites } from './web.js';

const UP = 0, DOWN = 1, LEFT = 2, RIGHT = 3, OK = 4, HOME = 5, BACK = 6, POWER = 7;
const SET_VIBRATE = 2, SET_THEME = 7, SET_UPRIGHT = 8, SET_LIGHT = 11;       // d2data.h
const $ = (id) => document.getElementById(id);
const device = $('device'), stage = $('stage'), lcd = $('lcd'), dpad = $('dpad'), wait = $('wait');
const ctx = lcd.getContext('2d', { alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// One of two on a page (two.html): 1 holds this D2, 2 is Juniper's. 0: on its own.
const AS = +(new URLSearchParams(location.search).get('as') || 0);
let sim = null, sound = null, scale = 3, image = null, small = null, last = 0, radios = true, title = '', lit = -1, bright = -1, dark = false, upright = false, kept = 0;

// --- the module ----------------------------------------------------------------------------
async function load() {
  const res = await fetch(new URL('d2-sim.wasm', import.meta.url));
  if (!res.ok) throw new Error('d2-sim.wasm: ' + res.status);
  const mod = await WebAssembly.compile(await res.arrayBuffer());
  const imports = { d2: { ask: (p, n) => os?.postMessage({ ask: new Uint8Array(sim.memory.buffer, p, n).slice() }), keys: (p, n) => os?.postMessage({ keys: new Uint8Array(sim.memory.buffer, p, n).slice() }),
    random: (p, n) => crypto.getRandomValues(new Uint8Array(sim.memory.buffer, p, n)),
    air: (p, n, us) => window.d2?.out?.(new Uint8Array(sim.memory.buffer, p, n).slice(), us),
    nfc: (p, n) => window.d2?.nfcOut?.(new Uint8Array(sim.memory.buffer, p, n).slice()),
    web_open: (p, n) => net.open(dec.decode(new Uint8Array(sim.memory.buffer, p, n))),
    web_read: (p, cap) => net.read(new Uint8Array(sim.memory.buffer, p, cap)),
    web_close: () => net.close(),
    now: () => performance.now(), date: (zone) => zone ? -new Date().getTimezoneOffset() : Date.now(),
    mic: (open) => sound?.mic(open) } };
  // WASI, answered with nothing: there are no files here and no console.
  for (const i of WebAssembly.Module.imports(mod)) if (i.module !== 'd2') (imports[i.module] ||= {})[i.name] = () => 0;
  const inst = await WebAssembly.instantiate(mod, imports);
  inst.exports._initialize?.();
  return inst.exports;
}
const dec = new TextDecoder(), enc = new TextEncoder();
const net = sites({ fetch: (...a) => fetch(...a), onLine: () => navigator.onLine !== false });      // for the browser on the D2
const text = (at) => { const m = new Uint8Array(sim.memory.buffer); let e = at; while (m[e]) e++; return new TextDecoder().decode(m.subarray(at, e)); };

// --- RPCortex, under the interface --------------------------------------------------------------------
// The real one, on a thread of its own (os.js), fetched once the first picture is up. The page
// only carries bytes between the two. It needs JSPI; without that the interface has its samples.
const STARTING = 1, RUNNING = 2, STOPPED = 3;
const canRun = !AS && typeof WebAssembly.Suspending === 'function' && typeof WebAssembly.promising === 'function' && typeof Worker === 'function';
let os = null, chip = null;                      // chip: the storage as it last was, for a new start after a hang
function hand(bytes, to) {
  const at = sim.sim_os_buffer(), room = sim.sim_os_room();
  for (let i = 0; i < bytes.length; i += room) {
    const part = bytes.subarray(i, i + room);
    new Uint8Array(sim.memory.buffer, at, part.length).set(part);
    to(part.length);
  }
}
function startOs() {
  os?.terminate();
  sim.sim_os(STARTING);
  const w = os = new Worker(new URL('os.js', import.meta.url), { type: 'module' });
  const from = chip, at = performance.now();
  w.postMessage({ begin: from });
  const stop = (why) => {
    if (w !== os) return;
    console.warn('RPCortex stopped:', why);
    if (from && chip === from && performance.now() - at < 8000) chip = null;       // it cannot start from that: the next one is new
    os.terminate(); os = null; sim.sim_os(STOPPED);
  };
  w.onerror = (e) => stop(e.message || 'it did not load');
  w.onmessage = ({ data: m }) => {
    if (w !== os) return;
    if (m.out) for (const b of m.out) hand(b, sim.sim_os_out);
    if (m.said) for (const l of m.said) hand(typeof l === 'string' ? enc.encode(l) : l, sim.sim_os_said);
    if (m.chip) chip = m.chip;
    if (m.reboot) sim.sim_os(STARTING);
    if (m.up) { sim.sim_os(RUNNING); $('osstamp').textContent = m.up; }
    if (m.stopped) stop(m.stopped);
  };
}

// --- the map files ---------------------------------------------------------------------------------------
// Maps asks for them by name when it is opened, and not before: the two are 720 KB.
let fetching = '';
async function mapFile(name) {
  fetching = name;
  try {
    const res = await fetch(new URL('map/' + name, import.meta.url));
    if (!res.ok) throw new Error(res.status);
    const bytes = new Uint8Array(await res.arrayBuffer()), at = sim.sim_file_room(bytes.length);
    if (!at) throw new Error('no memory');
    new Uint8Array(sim.memory.buffer, at, bytes.length).set(bytes);
    sim.sim_file_here(at, bytes.length);
    fetching = '';
  } catch (e) {
    console.warn(name + ':', e.message);
    setTimeout(() => { fetching = ''; }, 5000);           // and again, as long as it is wanted
  }
}

function setClock() {
  const d = new Date();
  sim.sim_clock(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getDay(), d.getHours(), d.getMinutes(), d.getSeconds(), -d.getTimezoneOffset());
}

// --- what is kept: the theme, light or dark, and how it is held --------------------------------
// Light or dark follows the site's own button (ds/theme-head.js) until somebody picks one on the device.
// A browser may refuse storage, or throw when it is only looked at. Then nothing is kept.
const KEEP = 'phylax-d2';
function recall() {
  try { const v = JSON.parse(localStorage.getItem(KEEP)); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
let mine = true, wiped = 0;                        // mine: it is still the device the page opened
let picked = false, given = 0;                     // given: what the page last put
const siteLight = () => (document.documentElement.dataset.theme === 'light' ? 1 : 0);
function follow() { if (!sim || picked) return; given = siteLight(); if (sim.sim_setting(SET_LIGHT) !== given) sim.sim_setting_put(SET_LIGHT, given); }
// One of two may have a look of its own, 'dark' or 'light': the case and the screen. '' follows the page, as at first.
let look = '';
function wearIt() {
  const root = document.documentElement, to = look || window.siteTheme?.theme || 'dark';
  if (root.dataset.theme !== to) { root.dataset.theme = to; document.dispatchEvent(new Event('themechange')); }
  if (window.frameElement) window.frameElement.style.colorScheme = look;       // else the browser puts a sheet behind a frame of the other kind
}
const setLook = (v) => { look = v === 'light' || v === 'dark' ? v : ''; picked = false; wearIt(); follow(); };
document.addEventListener('themechange', () => { wearIt(); follow(); });
if (AS) { try { setLook(new URLSearchParams(parent.location.search).get(AS === 1 ? 'left' : 'right')); } catch { /* somebody else's page around it */ } }
function remember() {
  if (AS || !mine) return;                         // a device set up for the fun of it leaves nothing; two on a page are not the one somebody has set up
  try { localStorage.setItem(KEEP, JSON.stringify({ theme: sim.sim_setting(SET_THEME), upright: sim.sim_setting(SET_UPRIGHT), light: picked ? sim.sim_setting(SET_LIGHT) : undefined })); } catch { /* not kept */ }
}

// As the page opens it: what was chosen here before, else red, as light as the site, and upright on a phone.
function dress() {
  const v = AS ? {} : recall();
  picked = false;
  sim.sim_setting_put(SET_THEME, v.theme ?? 2);                       // red until one is chosen: THEME_FIRST
  if (v.light >= 0) { picked = true; sim.sim_setting_put(SET_LIGHT, v.light); } else follow();
  sim.sim_setting_put(SET_UPRIGHT, (v.upright ?? (!AS && tall.matches)) ? 1 : 0);        // a phone starts with the device's own shape
}

// --- the case, turned with the picture -----------------------------------------------------------
// Upright the whole device stands on its right end: a quarter turn clockwise.
const ARMS = ['Up', 'Right', 'Down', 'Left'];               // as they point, clockwise, from the top
// A phone held upright has the device's own shape, so there the case always stands. With the picture held sideways it is the
// phone that gets turned: the whole face, a quarter turn clockwise, as it lies in two hands once the phone is on its side.
const phone = matchMedia('(max-width: 700px) and (orientation: portrait), (max-height: 480px) and (orientation: landscape) and (pointer: coarse)');
const tall = matchMedia('(max-width: 700px) and (orientation: portrait)');
function face(held, move) {
  const was = device.getBoundingClientRect(), stood = device.classList.contains('up'), up = held || (tall.matches && !AS);
  upright = held;
  stage.classList.toggle('side', up && !held);
  stage.classList.toggle('up', up);
  device.classList.toggle('up', up);
  words();
  [UP, RIGHT, DOWN, LEFT].forEach((k, i) => dpad.querySelector(`[data-key="${k}"]`).setAttribute('aria-label', ARMS[(i + (held ? 1 : 0)) % 4]));
  if (scale === 1) view(1, life);
  if (!move || stood === up || calm.matches || !device.animate) return;
  // From where it lay to where it stands, in one move, on the compositor alone.
  const now = device.getBoundingClientRect();
  const dx = was.left + was.width / 2 - now.left - now.width / 2, dy = was.top + was.height / 2 - now.top - now.height / 2;
  const s = up ? was.width / now.height : was.height / now.width;
  const at = up ? 90 : 0, from = up ? 0 : 90;
  device.animate([{ transform: `translate(${dx}px, ${dy}px) rotate(${from}deg) scale(${s})` }, { transform: `rotate(${at}deg)` }],
    { duration: 460, easing: 'cubic-bezier(.3, .1, .2, 1)' });
}
function words() {
  $('flipword').textContent = upright ? 'Hold it sideways' : 'Hold it upright';
  $('words').textContent = stage.classList.contains('side') ? 'Turn your phone on its side, top to the left.' : '';
}
// Turning the phone itself turns the picture with it, as a phone does. What was chosen by hand comes back with the phone.
let before = null;
tall.addEventListener('change', () => {
  if (!sim || AS) return;
  if (phone.matches && !tall.matches && upright) { before = 1; sim.sim_setting_put(SET_UPRIGHT, 0); }
  else if (tall.matches && before) { before = null; sim.sim_setting_put(SET_UPRIGHT, 1); }
  face(upright, false);
  if (scrollY > 0 || !tall.matches) setTimeout(() => device.scrollIntoView({ block: 'center' }), 250);
});
function flip() { stopShow(); before = null; sim.sim_setting_put(SET_UPRIGHT, upright ? 0 : 1); remember(); }

// --- the picture ------------------------------------------------------------------------------
let life = false;
function view(s, real = false) {
  scale = s;
  life = real; stage.classList.toggle('life', real);
  image = new ImageData(320 * s, 240 * s);
  if (s === 1) {
    // Whole blocks of display pixels first, then a smooth fit: the panel's pixels stay
    // square and even at any size.
    const k = Math.max(2, Math.ceil(lcd.clientWidth * devicePixelRatio / 320));
    small = document.createElement('canvas'); small.width = 320; small.height = 240;
    lcd.width = 320 * k; lcd.height = 240 * k;
  } else { small = null; lcd.width = 960; lcd.height = 720; }
  $('v3').setAttribute('aria-pressed', s === 3); $('v1').setAttribute('aria-pressed', s === 1 && !life); $('life').setAttribute('aria-pressed', life);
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
  if (sim.sim_pulses() !== pulses) { pulses = sim.sim_pulses(); tap(); }
  const b = sim.sim_bright();
  if (b !== bright) { bright = b; lcd.style.filter = b === 80 ? '' : `brightness(${(0.42 + b * 0.00725).toFixed(3)})`; }
  const off = !!sim.sim_dark(), t = off ? 'Screen off' : text(sim.sim_title());
  if (t !== title) { title = t; $('live').textContent = t; lcd.setAttribute('aria-label', `The Phylax D2's screen: ${t || 'locked'}`); }
  dark = off;
  if (!!sim.sim_upright() !== upright) face(!upright, true);
  if (sim.sim_os_again()) startOs();
  const want = sim.sim_file_want();
  if (want && !fetching) mapFile(text(want));
  // The device was erased, by its own factory reset or for the setup: RPCortex under it is a new one, too. Its choices are not kept.
  if (sim.sim_wiped() !== wiped) { wiped = sim.sim_wiped(); mine = false; if (canRun) { chip = null; startOs(); } }
  if (sim.sim_kept() !== kept) { kept = sim.sim_kept(); if (sim.sim_setting(SET_LIGHT) !== given) picked = true; remember(); }
}

function tick(now) {
  requestAnimationFrame(tick);
  const ms = last ? Math.min(100, now - last) : 16;
  last = now;
  const whole = Math.round(ms + carry); carry = ms + carry - whole;
  // Frames from the other page's D2 are as long on their way as they would be on the air, by this page's own clock.
  for (const f of coming) f.left -= whole;
  while (coming.length && coming[0].left <= 0) { const f = coming.shift().bytes; new Uint8Array(sim.memory.buffer, sim.sim_wire(), f.length).set(f); sim.sim_air(f.length); }
  if (sim.sim_frame(whole)) show();
  sound.frame(whole);
  around();
  if (!begun) { begun = true; if (canRun) setTimeout(startOs, 60); }
}
let carry = 0, begun = false;
const coming = [];

// --- the keys --------------------------------------------------------------------------------------
// The buttons are named by their place on the case held sideways, which is what the module
// is told. A direction as one sees it, from a computer's keyboard, is asked for with arm().
const arm = (k) => (k <= RIGHT ? sim.sim_arm(k) : k);
const holders = new Map();                       // button -> how many things hold it down
function paint(k, on) {
  if (k <= OK) dpad.classList.toggle('p' + k, on);
  else document.querySelector(`[data-key="${k}"]`)?.classList.toggle('on', on);
}
// A phone can be felt: the module counts what the motor would do for a key.
const tap = () => { if (sim.sim_setting(SET_VIBRATE) && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(7); };
let pulses = 0;
function down(k) {
  if (!sim) return;
  const n = holders.get(k) || 0;
  holders.set(k, n + 1);
  if (n) return;
  paint(k, true);
  sim.sim_button(k, 1);
  if (k === OK) device.classList.remove('ask');
}
function up(k) {
  const n = holders.get(k) || 0;
  if (!n) return;
  holders.set(k, n - 1);
  if (n > 1) return;
  paint(k, false);
  sim.sim_button(k, 0);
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
  b.addEventListener('click', (e) => { if (e.detail === 0) { stopShow(); down(k); setTimeout(() => up(k), 70); } else b.blur(); });      // clicked: Enter is for what is being typed, not this button again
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
  // In the Shell, Ctrl+C stops what runs, as at any terminal, unless there is something to copy.
  const inShell = sim && canRun && text(sim.sim_title()) === 'Shell' && !e.target.closest?.('button, a, input');
  if (inShell && (e.ctrlKey && e.key === 'c' && getSelection().isCollapsed || e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey)) {
    e.preventDefault(); stopShow(); sim.sim_type(e.key === 'c' ? 3 : 9); return;
  }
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
  if (e.key.toLowerCase() === 't' && !e.repeat) { flip(); return; }
  if (e.key === ' ' && e.target === document.body) k = OK;
  if (k === undefined) return;
  e.preventDefault();
  if (e.repeat || byKey.has(e.code)) return;
  stopShow();
  k = arm(k);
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
  if (btn.dataset.try !== 'setup') ready();
  sim.sim_battery(87, 0);
  sim.sim_tour(0);                                         // a tour somebody left standing would lie over it
  device.classList.remove('ask');
  const alive = () => me === show_no;
  const hold = async (seen, ms) => { if (!alive()) return; const k = arm(seen); down(k); await sleep(ms); if (alive()) up(k); };
  if (sim.sim_asleep()) { await hold(POWER, 1300); await sleep(3500); }     // from Standby or deep sleep, where the one before left it
  const tap = async (k, after = 330) => { await hold(k, 95); await sleep(after); };
  const type = async (s) => { for (const c of s) { if (!alive()) return; sim.sim_type(c === '\n' ? 10 : c.charCodeAt(0)); await sleep(c === '\n' ? 900 : 85); } };
  // From wherever it is to the home screen's row called `name`, and in.
  const open = async (...names) => {
    if (sim.sim_dark()) await tap(OK, 300);
    if (text(sim.sim_title()) === '') await tap(OK, 380);              // locked, or starting
    if (text(sim.sim_title()) === '') await tap(OK, 380);
    await tap(HOME, 330);
    for (let i = 0; i < 2 && alive() && text(sim.sim_title()) !== 'Home'; i++) { await sleep(400); await tap(HOME, 330); }      // the first one put a menu away
    for (const n of names) {
      for (let i = 0; i < 9 && alive() && text(sim.sim_item()) !== n; i++) await tap(RIGHT, 200);
      await sleep(160);
      await tap(OK, 460);
    }
  };
  // Down a list, or up it, to the line of that name.
  const row = async (name, way = DOWN) => { await sleep(300); for (let i = 0; i < 24 && alive() && text(sim.sim_item()) !== name; i++) await tap(way, 150); await sleep(200); };
  if (!radios) { setRadios(true); await sleep(300); }
  await steps({ tap, row, hold, type, open, sleep: async (ms) => { if (alive()) await sleep(ms); }, alive });
  if (alive()) { showing = null; btn.setAttribute('aria-pressed', false); }
}

// A demonstration needs the device as this page opens it. Whoever has set a code, or is in the middle of the setup, gets that one back.
function ready() {
  const r = sim.sim_ready();
  if (!r) return;
  dress(); mine = true; wiped = sim.sim_wiped(); kept = sim.sim_kept();
  if (r > 1 && canRun) { chip = null; startOs(); }
}
const TRY = {
  setup: async (d) => { sim.sim_fresh(); },      // the visitor does the rest; it stays in this page's memory
  tour: async (d) => { await d.open(); if (d.alive()) sim.sim_tour(1); },        // the visitor does the rest: five steps on the device's own screen
  subghz: async (d) => { await d.open('Wireless', 'Sub-GHz'); await d.sleep(1400); await d.tap(OK, 2400); await d.tap(OK, 300); },
  nfc: async (d) => { await d.open('Wireless', 'NFC'); await d.sleep(2500); await d.tap(RIGHT, 300); await d.tap(OK, 1800); await d.tap(OK, 200); },
  messages: async (d) => { await d.open('Messages'); await d.row('Juniper'); await d.tap(OK, 800); await d.tap(OK, 600); await d.type('See you at the bridge.\n'); },
  memo: async (d) => { await d.open('Messages'); await d.row('Juniper'); await d.tap(OK, 900); await d.hold(OK, 700); },
  pair: async (d) => { await d.open('Messages'); await d.row('New message', UP); await d.tap(RIGHT, 300); await d.tap(OK, 700); await d.tap(OK, 300); },
  ring: async (d) => { await d.open('Messages'); await d.row('Juniper'); await d.tap(OK, 800); await d.tap(RIGHT, 700); await d.row('Ring them'); await d.tap(OK, 300); },
  tasks: async (d) => {                          // a script that never ends, started for real and stopped for real
    const item = () => text(sim.sim_item());
    if (canRun) { await d.open('Tools', 'Shell'); await d.sleep(300); await d.type('cd\nbg script scripts/stuck.rps\n'); await d.sleep(900); }
    if (!d.alive()) return;
    down(HOME); await d.sleep(90); down(BACK); await d.sleep(90); up(BACK); up(HOME);      // Home and Back together, from anywhere
    await d.sleep(2600);
    for (let i = 0; i < 12 && d.alive() && item() !== (canRun ? 'script' : 'counter'); i++) await d.tap(DOWN, 260);
    await d.sleep(900); await d.tap(OK, 1100); await d.tap(OK, 700); await d.tap(RIGHT, 500); await d.tap(OK, 300);
  },
  remote: async (d) => { 
    await d.open('Wireless', 'Infrared'); await d.sleep(500); await d.tap(OK, 700);
    // The remote is a file: its keys are there when it has come.
    for (let i = 0; i < 30 && d.alive() && text(sim.sim_item()) !== 'Power'; i++) await d.sleep(120);
    if (!d.alive() || text(sim.sim_title()) !== 'Remote') return;
    await d.sleep(400); await d.tap(OK, 1100); await d.tap(DOWN, 350); await d.tap(OK, 1100); await d.tap(RIGHT, 350); await d.tap(OK, 500);
  },
  game: async (d) => { await d.open('Apps', 'Signal Stack'); await d.sleep(400); await d.tap(OK, 300); },
  shell: async (d) => { await d.open('Tools', 'Shell'); await d.sleep(300); await d.type(canRun ? 'cd\nls\nps\n' : 'ls\nps\necho hello\n'); },
  web: async (d) => { await d.open('Apps', 'Browser'); await d.sleep(500); await d.row('https://lakes.example/heron.html'); await d.tap(OK, 1500); for (let i = 0; i < 9; i++) await d.tap(DOWN, 420); },
  weather: async (d) => { await d.open('Apps', 'Weather'); await d.sleep(2600); await d.tap(DOWN, 500); await d.tap(OK, 1200); for (let i = 0; i < 8; i++) await d.tap(RIGHT, 260); await d.sleep(900); await d.tap(BACK, 500); await d.tap(UP, 400); await d.tap(LEFT, 400); await d.tap(OK, 900); await d.tap(OK, 300); },
  store: async (d) => {
    await d.open('Tools', 'App Store');
    const item = () => text(sim.sim_item()), title = () => text(sim.sim_title());
    for (let i = 0; i < 40 && d.alive() && !item(); i++) await d.sleep(300);          // the list comes over the network
    for (let i = 0; i < 24 && d.alive() && item() && item() !== 'calc'; i++) await d.tap(DOWN, 130);
    if (!d.alive() || item() !== 'calc') return;
    await d.sleep(500); await d.tap(OK, 900);
    if (item() === 'installed') { await d.tap(HOME); return; }
    await d.tap(OK, 1100);
    if (d.alive() && title() === 'Password') await d.type('demo\n');
    for (let i = 0; i < 40 && d.alive() && item() !== 'installed'; i++) await d.sleep(250);
    if (!d.alive() || item() !== 'installed') return;
    await d.sleep(1500);
    await d.open('Tools', 'Shell'); await d.sleep(300); await d.type('calc 6*7\n');
  },
  switch: async (d) => { await d.open('Wireless', 'Sub-GHz'); await d.sleep(1300); if (d.alive()) setRadios(false); await d.sleep(3400); if (d.alive()) setRadios(true); },
  friend: async (d) => {                         // Juniper shares where she is and walks; then the map, at her, and the way there
    if (!radios) setRadios(true);
    await d.open('Messages'); await d.row('Juniper'); await d.tap(OK, 700);
    if (!d.alive()) return;
    sim.sim_friend(1); await d.sleep(2600); await d.tap(UP, 700); await d.tap(OK, 1800);
    if (!d.alive() || text(sim.sim_title()) !== 'Maps') return;
    await d.sleep(2200); await d.tap(OK, 700); await d.tap(OK, 1500); if (d.alive() && text(sim.sim_title()) === 'Person') await d.tap(OK, 300);
  },
  power: async (d) => { await d.hold(POWER, 900); },
  standby: async (d) => {                        // everything closes but LoRa; then Juniper writes, and the message wakes it
    if (!radios) setRadios(true);
    await d.open(); await d.hold(POWER, 900); await d.sleep(500);
    await d.tap(DOWN, 500); await d.tap(OK, 1800); await d.tap(RIGHT, 400); await d.tap(OK, 7500);
    if (!d.alive()) return;
    sim.sim_says(); await d.sleep(9000);
    if (d.alive() && sim.sim_dark()) await d.tap(RIGHT, 900);
    await d.tap(DOWN, 300);
  },
  saver: async (d) => {                          // 20 percent: battery saver comes on by itself, and its page says what it does
    await d.open(); sim.sim_battery(20, 0); await d.sleep(3800);
    await d.open('System', 'Settings'); await d.row('Battery saver'); await d.tap(OK, 1600);
    for (let i = 0; i < 6; i++) await d.tap(DOWN, 500);
  },
  santa: async () => { if (!radios) setRadios(true); sim.sim_santa(); },      // he rings in the Holiday theme; the rest is the visitor's
  sos: async () => { if (!radios) setRadios(true); sim.sim_sos(1); },      // Juniper's comes in; the rest is the visitor's
  lock: async (d) => {                           // locked and dark, a message comes, and Down shows what the lock screen says of it: who, never what
    if (!radios) setRadios(true);
    await d.open(); await d.tap(POWER, 900);
    if (!d.alive()) return;
    sim.sim_says(); await d.sleep(3200); if (d.alive() && sim.sim_dark()) await d.tap(RIGHT, 900);
    await d.tap(DOWN, 300);                      // OK opens it, or asks for the code first: the visitor's
  },
  gps: async (d) => { await d.open('Apps', 'Maps'); await d.sleep(900); await d.tap(OK, 500); await d.tap(LEFT, 300); await d.tap(OK, 600); await d.row('GPS'); await d.tap(OK, 1700); await d.tap(RIGHT, 200); },
  pictures: async (d) => { await d.open('Tools', 'Files'); await d.sleep(500); await d.row('pictures'); await d.tap(OK, 500); await d.row('lagoon-evening.jpg'); await d.tap(OK, 400); await d.tap(OK, 2600); await d.tap(OK, 1500); await d.tap(OK, 1500); await d.tap(LEFT, 500); await d.tap(LEFT, 1500); await d.tap(BACK, 900); await d.tap(RIGHT, 1500); },
  pdf: async (d) => { await d.open('Tools', 'Files'); await d.sleep(500); await d.row('documents'); await d.tap(OK, 500); await d.row('kestrel-point-station.pdf'); await d.tap(OK, 400); await d.tap(OK, 2600); await d.tap(DOWN, 1200); await d.tap(OK, 1400); await d.tap(OK, 3000); await d.tap(BACK, 900); await d.tap(RIGHT, 1600); await d.tap(DOWN, 300); },
  drive: async (d) => { await d.open('Apps', 'Maps'); await d.sleep(900); await d.tap(OK, 500); await d.tap(LEFT, 300); await d.tap(LEFT, 300); await d.tap(OK, 700); await d.row('sample-drive-1.wigle.csv'); await d.tap(OK, 600); await d.tap(RIGHT, 300); await d.tap(OK, 600); },
};
function begin(b) {
  const r = device.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) device.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  return run(b, TRY[b.dataset.try]);
}
for (const b of document.querySelectorAll('[data-try]')) b.addEventListener('click', (e) => {
  if (!sim) return;
  if (e.detail) b.blur();                         // clicked, not reached with Tab: the next Enter is for the screen
  if (showing === b) { stopShow(); return; }
  begin(b);
});

// --- sound: the question before the microphone, and the button for the tones ----------------------------
const micask = {
  ask: (can) => { $('micyes').hidden = !can; $('micask').hidden = false; (can ? $('micyes') : $('micsample')).focus({ preventScroll: true }); },
  hide: () => { $('micask').hidden = true; if (document.activeElement?.closest?.('#micask')) document.activeElement.blur(); },
  said: (t) => { $('micsaid').textContent = t; },
};
for (const [id, what] of [['micyes', 'mic'], ['micsample', 'sample'], ['micno', 'no']]) $(id).addEventListener('click', () => { micask.hide(); sound?.answer(what); });
$('sound').addEventListener('click', (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); $('soundword').textContent = on ? 'Tones on' : 'Tones off'; sound?.loud(on); if (e.detail) e.currentTarget.blur(); });
for (const w of ['pointerdown', 'keydown']) addEventListener(w, () => sound?.hear(), { passive: true });

// --- a wardrive from this computer, and one back to it. Nothing leaves the page. -----------------------------------
const OWN = { idle: $('ownsaid')?.textContent };
const own = (t, bad = false) => { $('ownsaid').textContent = t || OWN.idle; $('ownsaid').classList.toggle('bad', bad); };
async function bring(file) {
  if (!sim) return;
  if (file.size > 4e6) return own('That file is too long: 1 MB at most, about 8,000 lines.', true);
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {                // WiGLE's app packs what it exports
    try {
      const r = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), parts = []; let n = 0;
      for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); if ((n += value.length) > 1e6) { r.cancel(); break; } }
      bytes = new Uint8Array(n); n = 0; for (const p of parts) { bytes.set(p, n); n += p.length; }
    } catch { return own('That packed file could not be opened.', true); }
  }
  const name = new TextEncoder().encode(file.name.slice(0, 200) + '\0'), at = sim.sim_file_room(name.length + bytes.length);
  if (!at) return own('There is no memory for it.', true);
  const m = new Uint8Array(sim.memory.buffer, at, name.length + bytes.length); m.set(name); m.set(bytes, name.length);
  const r = sim.sim_bring(at, name.length, bytes.length);
  if (r) { sim.sim_file_drop(at); return own(['', 'That is not a WiGLE file or a GPS track.', 'That file is too long: 1 MB at most, about 8,000 lines.', 'One at a time, please.'][r], true); }
  stopShow(); own('Reading it in this page.');
  while (sim.sim_bringing() >= 0) await sleep(60);
  sim.sim_file_drop(at); await sleep(600);
  own(sim.sim_brought() ? `${file.name} is on the map. It has not left this page.` : 'It could not be kept: the pretend chip is full. A shorter file may fit.', !sim.sim_brought());
}
$('ownfile')?.addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) bring(f); });
$('ownlabel')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); $('ownfile').click(); } });
// A picture or a PDF from this computer: the device's own reader has it, in this page's memory, and one before it is let go.
let lent = 0;
async function showPicture(file) {
  if (!sim) return;
  if (file.size > 64e6) return own('That file is too long: 64 MB at most here.', true);
  const bytes = new Uint8Array(await file.arrayBuffer()), name = new TextEncoder().encode([...file.name].slice(0, 60).join('') + '\0'), at = sim.sim_file_room(name.length + bytes.length);
  if (!at) return own('There is no memory for it.', true);
  const m = new Uint8Array(sim.memory.buffer, at, name.length + bytes.length); m.set(name); m.set(bytes, name.length);
  stopShow(); sim.sim_show(at, name.length, bytes.length);
  if (lent) sim.sim_file_drop(lent);
  lent = at; own(`${file.name} is on the screen. It has not left this page.`);
  if (tall.matches) device.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
}
$('ownpic')?.addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) showPicture(f); });
$('ownpiclabel')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); $('ownpic').click(); } });
$('ownsave')?.addEventListener('click', async (e) => {
  if (e.detail) e.currentTarget.blur();
  if (!sim) return;
  sim.sim_fetch(); let n = -1;
  for (let i = 0; i < 100 && (n = sim.sim_fetched()) < 0; i++) await sleep(60);
  if (n <= 0) return own('That drive could not be read.', true);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([new Uint8Array(sim.memory.buffer, sim.sim_fetched_at(), n).slice()], { type: 'text/csv' })); a.download = text(sim.sim_fetched_name());
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  own(`${a.download}: made up, like all the simulator hears. Please do not upload it to WiGLE.`);
});

$('flip').addEventListener('click', (e) => {
  if (e.detail) e.currentTarget.blur();
  if (!sim) return;
  flip();
  if (tall.matches && !AS) setTimeout(() => (stage.classList.contains('side') ? device : stage).scrollIntoView({ block: stage.classList.contains('side') ? 'center' : 'start', behavior: calm.matches ? 'auto' : 'smooth' }), 120);
});
$('v3').addEventListener('click', () => view(3));
$('v1').addEventListener('click', () => view(1));
$('life').addEventListener('click', () => { view(1, true); device.scrollIntoView({ block: 'center' }); });
let sized = 0;
addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { if (scale === 1) view(1, life); }, 200); });

// --- opened at an app, from the address: ?open=maps, or at something to try: ?try=memo ----------------
// Only the names in this table, and those of the buttons, do anything. The way there is by the names on the screen, as
// somebody with the keys would go: through the folders at once, and further in with keys one can see. After the folders:
// '>Lock' goes down a list to that line and opens it, '<' goes up and opens it; '=' and '^' only go there, down and up; a number is a key.
// Where a line is not found it stops, and the page it stopped at is as good a start as any.
const AT = {
  wifi: ['Wireless', 'Wi-Fi'], bluetooth: ['Wireless', 'Bluetooth'], subghz: ['Wireless', 'Sub-GHz'], lora: ['Messages', '>Radio'],
  nfc: ['Wireless', 'NFC'], '125khz': ['Wireless', '125 kHz'], infrared: ['Wireless', 'Infrared'], messages: ['Messages'],
  maps: ['Apps', 'Maps'], browser: ['Apps', 'Browser'], weather: ['Apps', 'Weather'], notes: ['Apps', 'Notes'], stack: ['Apps', 'Signal Stack'],
  gps: ['Apps', 'Maps', OK, LEFT, OK, '>GPS'], wardrive: ['Sensors', 'Wardrive'], battery: ['Sensors', 'Battery'],
  files: ['Tools', 'Files'], store: ['Tools', 'App Store'], shell: ['Tools', 'Shell'], tailnet: ['System', 'Settings', '>Tailnet'], capture: ['Tools', 'Capture'],
  settings: ['System', 'Settings'], tasks: ['System', 'Task Manager'], about: ['System', 'About'], quick: [],
  music: ['Apps', 'Music'], directions: ['Apps', 'Maps', OK, LEFT, OK, '>Spoken directions'], route: ['Apps', 'Maps', OK, RIGHT, RIGHT, RIGHT, OK, OK, DOWN, OK, OK], lightning: ['Apps', 'Weather', DOWN, DOWN, DOWN, DOWN, LEFT, OK], together: ['Apps', 'Clock', RIGHT, RIGHT, DOWN, DOWN, RIGHT, OK],
  clock: ['Apps', 'Clock'], timer: ['Apps', 'Clock', RIGHT, RIGHT], calculator: ['Apps', 'Calculator'], addons: ['Sensors', 'Add-ons'], alerts: ['System', 'Alerts'],
  chat: ['Messages', '>Juniper'], group: ['Messages', '>Night hike'], room: ['Messages', '>Trail'], person: ['Messages', '>Juniper', RIGHT],
  share: ['Messages', '>Juniper', RIGHT, '>Share my position'], contacts: ['Messages', '^New message', RIGHT, OK],
  sensors: ['Apps', 'Weather', '>Outside'], hours: ['Apps', 'Weather', '>Hours'], ibutton: ['Wireless', 'NFC', RIGHT, RIGHT],
  remotes: ['Tools', 'Files', '>infrared'], badusb: ['Tools', 'Files', '>badusb'], health: ['Sensors', 'Battery', RIGHT],
  theme: ['System', 'Settings', '>Theme'], light: ['System', 'Settings', '=Light mode'], wallpaper: ['System', 'Settings', '>Home picture'],
  upright: ['System', 'Settings', '=Upright'], sound: ['System', 'Settings', '>Sound'], tones: ['System', 'Settings', '>Sound', '>Ringing sound'],
  quiet: ['System', 'Settings', '>Sound', '=Quiet hours'], feel: ['System', 'Settings', '=Vibration'], listen: ['System', 'Settings', '=Listen only'],
  lock: ['System', 'Settings', '>Lock'], ssh: ['System', 'Settings', '>Lock', '=Computers may log in'], sos: ['System', 'Settings', '>SOS'],
  rules: ['System', 'Settings', '<Radio rules'], computers: ['System', 'Settings', '<Computers'], backup: ['System', 'Settings', '<Backup'],
  reset: ['System', 'Settings', '<Factory reset'],
  replies: ['Messages', '>Juniper', OK], writing: ['System', 'Settings', '>Writing'], units: ['System', 'Settings', '=Units'],
};
const query = new URLSearchParams(AS ? '' : location.search), asked = query.get('open'), wish = query.get('try');
const demo = wish !== null && Object.hasOwn(TRY, wish) ? [...document.querySelectorAll('[data-try]')].find((b) => b.dataset.try === wish) : null;
const way = !demo && asked !== null && Object.hasOwn(AT, asked) ? AT[asked] : null;
const folders = (way || []).filter((name, i) => i < 2 && typeof name === 'string' && !/^[<>=^]/.test(name)), further = (way || []).slice(folders.length);
function goThere() {
  const pass = (ms) => { for (let t = 0; t < ms; t += 16) sim.sim_frame(16); };
  const press = (k, ms, after) => { sim.sim_key(k, 1); pass(ms); sim.sim_key(k, 0); pass(after); };
  pass(100);
  if (asked === 'quick') { press(HOME, 620, 300); return true; }
  for (const name of folders) {
    const from = sim.sim_screen();
    for (let i = 0; i < 14 && text(sim.sim_item()) !== name; i++) press(RIGHT, 48, 240);
    if (text(sim.sim_item()) !== name) { press(HOME, 48, 300); return false; }
    press(OK, 48, 460);
    if (sim.sim_screen() === from) return false;
  }
  return true;
}
// What a page shows may come from the card a moment later, so this part goes with the clock. Any key of the visitor's ends it.
async function goFurther(d) {
  const item = () => text(sim.sim_item());
  for (const step of further) {
    await d.sleep(260);
    if (typeof step === 'number') { await d.tap(step, 200); continue; }
    const name = step.slice(1), k = '<^'.includes(step[0]) ? UP : DOWN;
    for (let i = 0; i < 25 && d.alive() && !item(); i++) await d.sleep(120);
    for (let i = 0; i < 30 && d.alive() && item() !== name; i++) await d.tap(k, 40);
    if (!d.alive() || item() !== name) return;
    await d.sleep(260);
    if ('<>'.includes(step[0])) await d.tap(OK, 400);
  }
}

// --- go ---------------------------------------------------------------------------------------------------
try {
  sim = await load();
  sound = voice(sim, micask);
  if (AS) document.body.classList.add('half');
  if (AS === 2) {                                   // Juniper's files come from the other D2, which is not her any more
    const files = await new Promise((r) => { window.d2begin = r; });
    new Uint8Array(sim.memory.buffer, sim.sim_wire(), files.length).set(files); sim.sim_take(files.length);
  }
  view(3);
  setClock();
  if (canRun) sim.sim_os(STARTING);
  document.body.classList.add(canRun ? 'real' : 'samples');
  dress();
  sim.sim_start(3, calm.matches ? 0 : 1, AS || way || demo ? 0 : 1);
  const there = way ? goThere() : false;
  kept = sim.sim_kept();
  face(!!sim.sim_upright(), false);
  if (way) show();                                  // the last picture was drawn on the way, where nobody showed it
  $('stamp').textContent = text(sim.sim_stamp());
  device.dataset.ready = '1';
  device.classList.add('ask');
  requestAnimationFrame(tick);
  if (demo && getComputedStyle(demo).display !== 'none') begin(demo);
  else if (there && further.length) run(document.createElement('button'), goFurther);
  // for the tests and the recording
  const row = async (name, way = DOWN) => { for (let i = 0; i < 24 && text(sim.sim_item()) !== name; i++) { down(way); await sleep(95); up(way); await sleep(170); } };
  // for two.js: her files, and frames in; `out` is set by it
  const files = () => { const n = sim.sim_give(); return new Uint8Array(sim.memory.buffer, sim.sim_wire(), n).slice(); };
  const air = (bytes, us) => coming.push({ bytes, left: us / 1000 });
  const nfc = (bytes) => { new Uint8Array(sim.memory.buffer, sim.sim_wire(), bytes.length).set(bytes); sim.sim_nfc(bytes.length); };      // from the chip of the D2 held against this one
  window.d2 = { look: setLook, files, air, out: null, nfc, nfcOut: null, row, run, sound, sim, text, canRun, startOs, get os() { return os; }, down, up, arm, flip, setRadios, view };
} catch (err) {
  wait.textContent = location.protocol === 'file:' ? 'Open this page from a web server: python3 -m http.server' : 'This browser cannot run it.';
  console.error(err);
}
