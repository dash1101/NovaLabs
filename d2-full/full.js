// The Phylax D2 on a phone's whole screen, and nothing else. The device is the simulator's own page: its markup and its
// script are taken from ../d2-sim/ as they are, so a newer simulator is here without a change to this folder.
// This file has the layouts, the thumbs, and the small menu. It keeps nothing: what is chosen stands in the address.

const $ = (id) => document.getElementById(id);
const frame = $('frame'), body = document.body, SIM = new URL('../d2-sim/', import.meta.url);
const UP = 0, DOWN = 1, LEFT = 2, RIGHT = 3, OK = 4;
const SET_VIBRATE = 2, SET_UPRIGHT = 8;                       // as in d2-sim/d2.js
const LONG = 119.6, SHORT = 54.6;                             // the case, mm: hardware/phylax-d2, case_report.txt of 2026-12-24
const asked = new URLSearchParams(location.search);
const number = (name, lo, hi) => { const v = parseFloat(asked.get(name)); return v >= lo && v <= hi ? v : 0; };
const state = {
  view: ['actual', 'fit', 'comfort'].includes(asked.get('view')) ? asked.get('view') : 'actual',
  mm: number('mm', 4, 9.5), inch: number('inch', 3, 20),      // how large a millimetre is here: measured, or from the screen's diagonal
  buzz: asked.get('vibration') !== 'off', tones: asked.get('sound') === 'on', pixels: asked.get('picture') === 'pixels',
};
const installed = matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;      // it has the whole screen already
let d2 = null, stands = innerHeight > innerWidth, sharp = 0;  // sharp: the picture's width in the phone's own pixels, in Comfort

function keep() {
  const q = new URLSearchParams();
  if (state.view !== 'actual') q.set('view', state.view);
  if (state.mm) q.set('mm', state.mm.toFixed(2)); else if (state.inch) q.set('inch', state.inch);
  if (!state.buzz) q.set('vibration', 'off');
  if (state.tones) q.set('sound', 'on');
  if (state.pixels) q.set('picture', 'pixels');
  const s = q.toString();
  try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); } catch { /* the address stays as it was */ }
}

// --- how large a millimetre is ------------------------------------------------------------------------
// A browser does not say. Two phones are known by their screens; for the others it is Android's usual 160 to an inch until
// somebody measures. The diagonal is taken in the page's own pixels, so that a zoomed display comes out right.
const across = () => Math.hypot(Math.max(screen.width, 1), Math.max(screen.height, 1));
function known() {
  const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), dpr = devicePixelRatio;
  const is = (v, w) => Math.abs(v - w) <= 6;
  if (is(a * dpr, 720) && is(b * dpr, 1560)) return 5.83;                                        // Galaxy A10e, 720 x 1560
  if (is(a * dpr, 1440) && is(b * dpr, 3120)) return 6.9;                                        // Galaxy S26 Ultra at its full resolution
  return 0;
}
const perMm = () => { const inch = state.inch || known(); return state.mm || (inch ? across() / (inch * 25.4) : 160 / 25.4); };

// --- where everything goes ----------------------------------------------------------------------------
const put = (o) => { for (const k in o) frame.style.setProperty('--' + k, o[k].toFixed(3) + 'px'); };
const spot = (el, x, y, size) => { el.style.setProperty('--cx', x + 'px'); el.style.setProperty('--cy', y + 'px'); el.style.setProperty('--size', size + 'px'); };
const mid = (at, half, lo, hi) => (hi - lo < 2 * half ? (lo + hi) / 2 : Math.min(Math.max(at, lo + half), hi - half));      // in the middle, but clear of the notch
let small = '', guess = false;                                                       // what is to be said of the size

function layout() {
  const W = innerWidth, H = innerHeight, tall = H > W;
  stands = d2 ? !!d2.sim.sim_setting(SET_UPRIGHT) : tall;
  const turn = stands === tall ? 0 : tall ? 90 : -90, w = turn ? H : W, h = turn ? W : H;
  frame.style.width = w + 'px'; frame.style.height = h + 'px';
  frame.style.transform = `translate(-50%, -50%) rotate(${turn}deg)`;
  const cs = getComputedStyle($('probe')), at = ['Top', 'Right', 'Bottom', 'Left'].map((s) => parseFloat(cs['padding' + s]) || 0), first = turn === 90 ? 1 : turn ? 3 : 0;
  const [it, ir, ib, il] = [0, 1, 2, 3].map((n) => at[(n + first) % 4]);
  body.classList.toggle('stands', stands);
  body.classList.toggle('comfort', state.view === 'comfort');
  const mm = perMm();
  put({ it, ir, ib, il, mm });
  sharp = 0; small = ''; guess = state.view === 'actual' && !state.mm && !state.inch && !known();
  if (state.view === 'comfort') comfort(w, h, it, ir, ib, il);
  else {
    const bw = stands ? SHORT : LONG, bh = stands ? LONG : SHORT, edge = 14;        // the long way it keeps off the edges, where Android has its gestures
    const l = stands ? il : Math.max(il, edge), r = stands ? ir : Math.max(ir, edge), t = stands ? Math.max(it, edge) : it, b = stands ? Math.max(ib, edge) : ib;
    let u = Math.min((w - l - r) / (bw + (stands ? 2.4 : .2)), (h - t - b) / (bh + (stands ? .2 : 2.4)));
    if (state.view === 'actual') {
      if (mm <= Math.min((w - il - ir) / bw, (h - it - ib) / bh)) u = mm;
      else small = 'There is no room here for the actual size' + (full() || installed ? '.' : ' beside the browser\u2019s bars. Full screen is in the menu.');
    }
    const x = mid(w / 2, u * bw / 2, l, w - r), y = mid(h / 2, u * bh / 2, t, h - b);
    put({ u, x: x - u * LONG / 2, y: y - u * SHORT / 2 });
    if (stands) grip(w / 2, it); else grip(x - u * LONG * .15, 0);
  }
  const from = state.mm ? 'measured' : state.inch || known() ? `from a screen of ${state.inch || known()} inches across` : 'only estimated: measure with a card';
  $('sizesaid').textContent = state.view === 'comfort' ? 'The actual size is ' + from + '.' : small ? small + ' It is shown smaller.' : `The D2's front is ${LONG} x ${SHORT} mm. The size here is ${from}.`;
  paper();
}

// The screen as large as it goes, in whole or half pixels of the phone for each of the panel's; the keys beside it, or under it.
function comfort(w, h, it, ir, ib, il) {
  const dpr = devicePixelRatio || 1, el = Math.max(il, 14), er = Math.max(ir, 14), step = state.pixels ? 1 : 2, side = 116;
  const size = (sw, sh) => { const k = Math.min(sw * dpr / 320, sh * dpr / 240); return Math.max(.5, Math.floor(k * step + .02) / step); };
  let k;
  if (stands) {
    const top = Math.max(it, 22), low = Math.max(ib, 18);
    k = size(h - top - low - 214, w - il - ir);
    const sh = 320 * k / dpr, y = top + sh, room = h - y - low - 48, half = Math.min((w - el - er) / 2, 220), dpad = Math.min(half - 6, room - 8, 210);
    const lx = el + half / 2, rx = w - er - half / 2, cy = y + 48 + Math.min(room, 300) / 2;
    put({ sx: w / 2, sy: top + sh / 2, dx: lx, dy: cy, du: dpad / 25.2, rx: lx, ry: y + 26, px: rx, py: y + 26, lx: w / 2, ly: y + 52 });
    keys(rx, cy - 40, cy + 42, half, 74);
    grip(w / 2, y + 6);
  } else {
    k = size(w - el - er - 2 * side, h - it - ib);
    const sw = 320 * k / dpr, x = mid(w / 2, sw / 2, el + side, w - er - side), left = x - sw / 2 - el, right = w - er - x - sw / 2, dpad = Math.min(left - 6, h * .6, 210);
    const lx = el + (left - 6) / 2, rx = w - er - (right - 6) / 2, cy = h * .57;
    put({ sx: x, sy: it + (h - it - ib) / 2, dx: lx, dy: cy, du: dpad / 25.2, rx: lx, ry: it + 54, px: rx, py: it + 34, lx: rx, ly: it + 74 });
    keys(rx, h * .48, h * .48 + Math.min(118, h * .33), right - 6, Math.min(94, h * .25));
    grip(lx, 0);
  }
  sharp = 320 * k;
  put({ sw: sharp / dpr, sh: sharp * .75 / dpr });
}
function keys(x, y1, y2, wide, big) {
  const s = Math.min(64, (wide - 10) / 2);
  spot($('bigok'), x, y1, big);
  for (const [key, side] of [['.round.back', -1], ['.round.home', 1]]) { const el = document.querySelector('#device ' + key); if (el) spot(el, x + side * (s / 2 + 5), y2, s); }
}
const grip = (x, y) => put({ gx: x, gy: y });

// --- the picture ----------------------------------------------------------------------------------------
// The canvas is as large as the interface draws, 960 x 720 or the panel's own 320 x 240, and the style sheet makes it larger.
let drawn = 0;
function paper() {
  if (!d2) return;
  const want = state.pixels ? 1 : 3, lcd = $('lcd');
  if (drawn !== want) { drawn = want; d2.view(want); }
  if (lcd.width !== 320 * want) { lcd.width = 320 * want; lcd.height = 240 * want; d2.sim.sim_scale(want); }
  const k = (sharp || lcd.offsetWidth * devicePixelRatio) / 320;
  frame.style.setProperty('--draw', want === 1 && (k >= 2.5 || k % 1 === 0) ? 'pixelated' : 'auto');
}

// --- the thumbs -----------------------------------------------------------------------------------------
// One round field over the whole cross: OK in the middle, else the arm on that side, and a thumb slides from arm to arm.
// Every finger has its own key, so two on the cross do not take each other's away.
function thumbs() {
  const cross = document.createElement('div'), on = new Map();
  cross.id = 'thumb';
  $('dpad').appendChild(cross);
  const place = (e) => {
    const r = cross.getBoundingClientRect(), a = e.clientX - r.left - r.width / 2, b = e.clientY - r.top - r.height / 2;
    const [x, y] = innerHeight > innerWidth ? [b, -a] : [a, b];                     // the cross lies along the phone, as the case does
    return { x, y, far: Math.hypot(x, y) / ($('dpad').offsetWidth / 25.2) };
  };
  const arm = ({ x, y }, was) => {
    const lean = was === undefined ? 1 : was <= DOWN ? 1.35 : 1 / 1.35;             // a little past the diagonal before it changes
    return Math.abs(y) * lean > Math.abs(x) ? (y < 0 ? UP : DOWN) : x < 0 ? LEFT : RIGHT;
  };
  const release = (id) => { const k = on.get(id); if (k === undefined) return; on.delete(id); d2.up(k); };
  cross.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.button || !d2 || on.has(e.pointerId)) return;
    try { cross.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    const p = place(e), k = p.far < 4.3 ? OK : arm(p);
    on.set(e.pointerId, k); d2.down(k); felt();
  });
  cross.addEventListener('pointermove', (e) => {
    const was = on.get(e.pointerId);
    if (was === undefined || was === OK) return;                                    // OK held is OK, wherever the thumb rolls
    const p = place(e);
    if (p.far < 3) return;
    const k = arm(p, was);
    if (k !== was) { d2.up(was); on.set(e.pointerId, k); d2.down(k); felt(); }
  });
  for (const w of ['pointerup', 'pointercancel', 'lostpointercapture']) cross.addEventListener(w, (e) => release(e.pointerId));
  const big = $('bigok'), others = [...document.querySelectorAll('[data-key]')].filter((b) => !b.closest('#dpad'));
  for (const b of [...others, $('radio')]) b.addEventListener('pointerdown', () => { if (b === big) b.classList.add('on'); felt(); });
  for (const w of ['pointerup', 'pointercancel', 'lostpointercapture']) big.addEventListener(w, () => big.classList.remove('on'));
  // Away to another app, or a menu over it: nothing stays pressed.
  return () => { for (const id of [...on.keys()]) release(id); for (const b of others) b.dispatchEvent(new Event('pointercancel')); };
}
let letGo = () => {};

// A key is felt when it goes down, and not again when the interface moves for it a moment later.
let feltAt = -1000, can = true;
const motor = typeof navigator.vibrate === 'function' ? navigator.vibrate.bind(navigator) : null;
function shake(ms) {
  if (!motor || !state.buzz) return false;
  let did = false;
  try { did = motor(ms); } catch { /* no */ }
  if (did) can = true; else if (navigator.userActivation?.hasBeenActive) can = false;
  return did;
}
function felt() { if (d2 && d2.sim.sim_setting(SET_VIBRATE)) { feltAt = performance.now(); shake(12); } }
if (motor) try { navigator.vibrate = (ms) => (performance.now() - feltAt < 150 ? true : shake(typeof ms === 'number' ? Math.max(ms, 12) : ms)); } catch { /* the simulator's own, then */ }

// --- awake, and the whole screen ------------------------------------------------------------------------
let lock = null, asking = false, used = 0;
async function awake() {
  used = performance.now();
  if (lock || asking || document.hidden || !navigator.wakeLock) return;
  asking = true;
  try { const l = lock = await navigator.wakeLock.request('screen'); l.addEventListener('release', () => { if (lock === l) lock = null; }); } catch { lock = null; }
  asking = false;
}
setInterval(() => { if (lock && performance.now() - used > 600000) { lock.release().catch(() => {}); lock = null; } }, 30000);      // ten minutes on a table: the phone may sleep
const full = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
async function whole(on) {
  const el = document.documentElement;
  try {
    if (!on) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const ask = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!ask) return;
    await ask.call(el, { navigationUI: 'hide' });
  } catch { return; }
  try { await screen.orientation.lock('landscape'); } catch { /* it follows the phone instead */ }
}

// --- the menu -------------------------------------------------------------------------------------------
const SHEETS = ['opening', 'menu', 'card'];
let told = 0;
function tell(t) { $('toast').textContent = t; clearTimeout(told); if (t) told = setTimeout(() => { $('toast').textContent = ''; }, 5000); }
const shown = () => SHEETS.some((id) => !$(id).hidden);
function open(id) {
  for (const s of SHEETS) $(s).hidden = s !== id;
  body.classList.toggle('covered', !!id);
  $('holder').inert = $('bigok').inert = !!id;
  $('grip').setAttribute('aria-expanded', id === 'menu');
  if (id) letGo();
  document.activeElement?.blur?.();
  if (id === 'menu') { marks(); $('menu').scrollTop = 0; $('views').firstElementChild.focus({ preventScroll: true }); }
}
function marks() {
  const press = (b, on) => b.setAttribute('aria-pressed', !!on);
  for (const b of document.querySelectorAll('[data-view]')) press(b, b.dataset.view === state.view);
  for (const b of document.querySelectorAll('[data-inch]')) press(b, !state.mm && +b.dataset.inch === (state.inch || known()));
  press($('measure'), state.mm);
  press($('buzz'), state.buzz && motor && can);
  $('buzzsaid').hidden = !!motor && can;
  press($('tones'), state.tones); press($('pixels'), state.pixels); press($('whole'), full());
  $('whole').hidden = installed || !(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  $('install').hidden = !window.installer;
}
window.offerInstall = marks;
function change() { keep(); layout(); marks(); picture(); }
const said = () => { if (small || guess) tell(small || 'This size is only estimated. Choose your phone in the menu, or measure with a card.'); };
const back = () => { open(''); said(); };
function start(view) {
  if (view) state.view = view;
  open(''); awake(); change();
  if (state.tones) tones();
  if (installed) back(); else whole(true).then(() => setTimeout(() => { layout(); said(); }, 400));
}
function tones() { const b = $('sound'); if (b && (b.getAttribute('aria-pressed') === 'true') !== state.tones) b.click(); }
const click = (id, f) => $(id).addEventListener('click', f);
click('opening', (e) => start(e.target.closest('[data-view]')?.dataset.view));
click('grip', () => open($('menu').hidden ? 'menu' : ''));
click('views', (e) => { const v = e.target.closest('[data-view]')?.dataset.view; if (v) { state.view = v; change(); back(); } });
for (const b of document.querySelectorAll('[data-inch]')) b.addEventListener('click', () => { state.mm = 0; state.inch = +b.dataset.inch; state.view = 'actual'; change(); });
click('buzz', () => { state.buzz = !state.buzz; if (state.buzz) shake(25); change(); });
click('tones', () => { state.tones = !state.tones; tones(); change(); });
click('pixels', () => { state.pixels = !state.pixels; change(); });
click('turn', () => { d2?.sim.sim_setting_put(SET_UPRIGHT, stands ? 0 : 1); layout(); open(''); });
click('whole', () => whole(!full()));
click('install', async () => { const p = window.installer; window.installer = null; try { await p.prompt(); } catch { /* not now */ } marks(); });
click('again', () => location.reload());
click('shut', back);
click('menu', (e) => { if (e.target === $('menu')) back(); });
const measured = (v) => { state.mm = Math.min(9.5, Math.max(4, v)); $('mm').value = state.mm; keep(); layout(); };
click('measure', () => { $('mm').value = perMm(); open('card'); });
$('mm').addEventListener('input', () => measured(+$('mm').value));
click('less', () => measured(perMm() - .03));
click('more', () => measured(perMm() + .03));
click('carddone', () => { state.mm = perMm(); state.view = 'actual'; change(); back(); });
for (const s of SHEETS) $(s).addEventListener('keydown', (e) => { if (e.key === 'Escape' && s !== 'opening') back(); e.stopPropagation(); });      // the arrows are the slider's here, not the device's

// --- a page that holds still ----------------------------------------------------------------------------
for (const w of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'dblclick']) document.addEventListener(w, (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('.sheet')) e.preventDefault(); }, { passive: false });
let was = innerHeight > innerWidth, sized = 0;
function resized() {
  const tall = innerHeight > innerWidth;
  if (tall !== was) { was = tall; letGo(); d2?.sim.sim_setting_put(SET_UPRIGHT, tall ? 1 : 0); }                    // the phone was turned: the picture goes with it
  layout();
  clearTimeout(sized); sized = setTimeout(layout, 260);                              // once more when Android has settled
}
addEventListener('resize', resized);
for (const w of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(w, () => { resized(); marks(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); else { if (!shown()) awake(); resized(); } });
addEventListener('pagehide', () => letGo());
for (const w of ['pointerdown', 'keydown']) addEventListener(w, () => { if (d2 && !shown()) awake(); }, { passive: true });

// --- the simulator, as it is ----------------------------------------------------------------------------
// The device's body is a picture, loaded only where it is seen: Comfort has none.
let faced = false;
function picture() { if (!d2 || faced || state.view === 'comfort') return; faced = true; import(new URL('face.js', SIM).href).catch(() => { faced = false; }); }

async function begin() {
  const res = await fetch(SIM);
  if (!res.ok) throw new Error('d2-sim: ' + res.status);
  const page = new DOMParser().parseFromString(await res.text(), 'text/html');
  for (const e of page.querySelectorAll('main [src]')) e.setAttribute('src', new URL(e.getAttribute('src'), SIM).href);
  const rest = document.createElement('div'); rest.hidden = true;
  $('holder').append(document.adoptNode(page.getElementById('stage')));
  rest.append(...[...page.querySelectorAll('main, footer')].map((e) => document.adoptNode(e)));      // not shown: the script looks for its places in them
  frame.append(rest);
  // This page keeps nothing in the browser. The simulator is made for a browser that refuses, too: its choices then last until it is closed.
  try { Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('nothing is kept here'); } }); } catch { /* it keeps the device's theme, then */ }
  $('device').animate = undefined;                                                   // the turn is this page's
  letGo = thumbs();
  layout();
  await import(new URL('d2.js', SIM).href);
  if (!window.d2) throw new Error('it did not start');
  d2 = window.d2;
  d2.sim.sim_setting_put(SET_UPRIGHT, innerHeight > innerWidth ? 1 : 0);
  layout(); marks(); picture();
  if (state.tones && !shown()) tones();                       // tapped before it was here
  const seen = $('micsaid');
  if (seen) new MutationObserver(() => tell(seen.textContent)).observe(seen, { childList: true });
  // Home and OK together turn the picture on the device itself; and the simulator may size its canvas again.
  (function look() { requestAnimationFrame(look); if (!!d2.sim.sim_setting(SET_UPRIGHT) !== stands) layout(); if ($('lcd').width !== 320 * drawn) paper(); })();
}
// Where it cannot run there is no picture of the device either: the notice has gone with the opening.
function bare() { for (const id of ['opening', 'holder', 'bigok', 'grip']) $(id).style.display = 'none'; }
layout(); marks();
if (!window.simCheck || simCheck.can) begin().catch((e) => { console.error(e); bare(); window.simCheck?.failed(); });
else bare();
