// The picture of the device over the drawn one (face.css). Loaded after the page works without it.
const device = document.getElementById('device'), dpad = document.getElementById('dpad'), radio = document.getElementById('radio');
const wide = matchMedia('(min-width: 701px)');
// each key's cut-out, mm from the picture's top left corner: circle(radius at x y) or inset
const round = (x, y, r) => `circle(calc(var(--u) * ${r}) at calc(var(--u) * ${x}) calc(var(--u) * ${y}))`;
const poly = (...p) => `polygon(${p.map(([x, y]) => `calc(var(--u) * ${x}) calc(var(--u) * ${y})`).join(',')})`;
const KX = 90.7, KY = 63.8;          // the D-pad's middle in the picture
const arm = (x0, y0, x1, y1) => poly([KX + x0, KY + y0], [KX + x1, KY + y0], [KX + x1, KY + y1], [KX + x0, KY + y1]);
const cuts = {
  0: arm(-4.4, -12, 4.4, -3.7), 1: arm(-4.4, 3.7, 4.4, 12), 2: arm(-12, -4.4, -3.7, 4.4), 3: arm(3.7, -4.4, 12, 4.4),
  4: round(KX, KY, 3.9) };
let started = false, ready = false;
// the picture is the device's true shape: always on a wide page, and upright on a phone
const fits = () => wide.matches || device.classList.contains('up');
const wear = () => device.classList.toggle('photo', ready && fits());
const root = document.documentElement, load = (f) => { const i = new Image(); i.src = new URL(`face/${f}.webp`, import.meta.url); return i.decode(); };
const NAMES = ['face', 'face-down', 'face-off'], sets = {};
// a theme's three pictures, asked for once, and only when that theme shows
const set = (light) => sets[light] ??= Promise.all(NAMES.map((n) => load(n + (light ? '-light' : ''))));
// the body follows the page's theme when its pictures are in; without the light ones it stays dark
async function dress() {
  const light = root.dataset.theme === 'light';
  let ok = light;
  try { await set(light); } catch { sets[light] = undefined; ok = false; }
  if (light === (root.dataset.theme === 'light')) device.classList.toggle('light', ok);
  return ok || !light;
}
async function start() {
  if (started || !fits()) return;
  started = true;
  try { if (!await dress()) await set(false); } catch { started = false; return; }
  const layer = (cut, cls = '') => { const d = document.createElement('div'); d.className = 'press ' + cls; d.style.clipPath = cut; device.prepend(d); return d; };
  for (const k in cuts) { const l = layer(cuts[k]); new MutationObserver(() => l.classList.toggle('on', dpad.classList.contains('p' + k))).observe(dpad, { attributeFilter: ['class'] }); }
  for (const [q, cut] of [['.home', round(101.6, 52.8, 5.3)], ['.back', round(101.6, 74.2, 5.3)]]) {
    const l = layer(cut), el = device.querySelector(q); new MutationObserver(() => l.classList.toggle('on', el.classList.contains('on'))).observe(el, { attributeFilter: ['class'] }); }
  const off = layer(`inset(calc(var(--u) * 28) calc(var(--u) * 40) calc(var(--u) * 54) calc(var(--u) * 76))`, 'off');
  const sw = () => off.classList.toggle('on', radio.getAttribute('aria-checked') === 'false');
  new MutationObserver(sw).observe(radio, { attributeFilter: ['aria-checked'] }); sw();
  ready = true; wear();
  document.addEventListener('themechange', dress);
  dress();
}
const again = () => { wear(); start(); };
wide.addEventListener('change', again);
new MutationObserver(again).observe(device, { attributeFilter: ['class'] });
start();

// the site's menu slides in when the mouse reaches the top edge, and away again below it
const peek = document.getElementById('peek');
if (peek) {
  let away = 0;
  const show = (on) => { clearTimeout(away); if (on) peek.classList.add('on'); else away = setTimeout(() => peek.classList.remove('on'), 350); };
  let over = false;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const now = e.clientY < (over ? peek.offsetHeight + 12 : 18);
    if (now !== over) show(over = now);
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { if (over) show(over = false); });
}
