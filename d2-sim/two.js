// Two D2s on one page, each the whole simulator in a frame of its own (d2.js, `?as=`), and a pretend radio between them.
// The second one is Juniper: she is taken out of the first and goes on, with her keys, in the second.
const $ = (id) => document.getElementById(id);
const A = $('a'), B = $('b');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ready = async (f, what) => { for (let i = 0; i < 1200; i++) { const v = f.contentWindow?.[what]; if (v) return v; await sleep(50); } throw new Error('it did not start'); };
const UP = 0, DOWN = 1, RIGHT = 3, OK = 4, HOME = 5, POWER = 7;
let far = false, over = 0;

function carry(from, to, way) {
  from.out = (bytes, us) => {
    const say = $('between'), ms = us / 1000;
    say.dataset.way = ''; void say.offsetWidth; say.style.setProperty('--ms', `${Math.max(120, ms)}ms`); say.dataset.way = way;
    $('airsaid').textContent = `${bytes.length} bytes, ${(ms / 1000).toFixed(2)} s${far ? ', not heard' : ''}`;
    clearTimeout(over); over = setTimeout(() => { say.dataset.way = ''; $('airsaid').textContent = far ? 'Out of reach' : 'Nothing on the air'; }, Math.max(700, ms + 200));
    if (!far) to.air(bytes, us);
  };
}

const a = await ready(A, 'd2'), begin = await ready(B, 'd2begin');
begin(a.files());
const b = await ready(B, 'd2');
carry(a, b, 'right'); carry(b, a, 'left');
// Held back to back, their chips talk. What one says goes to the other when the one is done, never from within its call.
const chips = [];
const pass = () => { for (let i = 0; chips.length && i < 200; i++) { const [to, m] = chips.shift(); to.nfc(m); } };
const chip = (from, to) => { from.nfcOut = (m) => { chips.push([to, m]); if (chips.length === 1) queueMicrotask(pass); }; };
chip(a, b); chip(b, a);
const together = (on) => { chips.length = 0; $('pair').classList.toggle('held', on); $('airsaid').textContent = on ? 'Held together' : far ? 'Out of reach' : 'Nothing on the air'; for (const d of [a, b]) d.sim.sim_near(on ? 1 : 0); };
const lie = () => {
  const up = !!a.sim.sim_upright() || !!b.sim.sim_upright(), w = A.parentElement.clientWidth;
  $('pair').classList.toggle('up', up);
  $('pair').style.setProperty('--s', up ? Math.min(1, w / 560, innerHeight * 0.86 / 1120).toFixed(3) : Math.min(1, w / 940).toFixed(3));
};
setInterval(lie, 200); lie();

// Things to see: the same keys, pressed for you.
const at = (d, title) => d.text(d.sim.sim_title()) === title;
const tap = async (d, k, after = 420) => { d.down(d.arm(k)); await sleep(95); d.up(d.arm(k)); await sleep(after); };
async function talk(d, name) {
  if (at(d, name)) return;
  for (let i = 0; i < 3 && !d.text(d.sim.sim_title()); i++) await tap(d, OK);
  await tap(d, HOME, 500);
  for (let i = 0; i < 9 && d.text(d.sim.sim_item()) !== 'Messages'; i++) await tap(d, RIGHT, 220);
  await tap(d, OK, 700); await d.row(name); await sleep(250); await tap(d, OK, 700);
}
// Nothing has gone across for two seconds.
const quiet = async (ms) => { let t = Date.now(); const end = t + ms; while (Date.now() < end && Date.now() - t < 2000) { if ($('between').dataset.way) t = Date.now(); await sleep(50); } };
// Down to the line where one writes: a memo that was played, or another button, may have left the choice further up.
const write = async (d) => { for (let i = 0; i < 60 && d.text(d.sim.sim_item()) !== 'Write'; i++) await tap(d, DOWN, 60); };
const until = async (f, ms) => { for (let i = 0; i < ms / 50 && !f(); i++) await sleep(50); };
// Down a list to the line of that name, and OK.
const line = async (d, name, after = 700) => { await d.row(name); await sleep(300); await tap(d, OK, after); };
async function app(d, ...names) {
  for (let i = 0; i < 3 && !d.text(d.sim.sim_title()); i++) await tap(d, OK);
  await tap(d, HOME, 500);
  for (const n of names) { for (let i = 0; i < 14 && d.text(d.sim.sim_item()) !== n; i++) await tap(d, RIGHT, 220); await tap(d, OK, 700); }
}
let parted = false;              // they have forgotten each other, and pairing them again was not finished
const steps = {
  // Juniper shares where she is with Fern, and walks. Fern opens the map from the line in the chat, and sets off to her.
  walk: async () => {
    await talk(a, 'Juniper'); await talk(b, 'Fern');
    await write(b); await tap(b, RIGHT, 700); await line(b, 'Share my position');
    if (b.text(b.sim.sim_item()) === 'Stop sharing') { await tap(b, OK, 900); await line(b, 'Share my position'); }      // again: it is to be the last line
    await line(b, '1 hour', 900);
    b.sim.sim_stroll(1);
    await app(b, 'Apps', 'Maps');
    await quiet(12000);                                               // what the buttons before sent goes first
    await write(a); await tap(a, UP, 700); await tap(a, OK, 2500);
    if (!at(a, 'Maps')) return;
    await tap(a, OK, 800); await tap(a, OK, 1800); await tap(a, OK, 600);
  },
  // They know each other already, so they forget each other first. Then the page for it on both, back to back, and yes on both.
  touch: async () => {
    const TITLE = 'Touch to pair', here = (d, k) => d.text(d.sim.sim_item()) === k;
    together(false);
    for (const d of [a, b]) { for (let i = 0; i < 3 && !d.text(d.sim.sim_title()); i++) await tap(d, OK); await tap(d, HOME, 400); d.sim.sim_forget(); }
    parted = true;
    for (const d of [a, b]) { await app(d, 'Messages'); await tap(d, UP, 300); await tap(d, RIGHT, 300); await tap(d, OK, 600); await line(d, TITLE); }
    await sleep(1800); a.sound.hear(); together(true);
    try {
      await until(() => here(a, 'Not the same') && here(b, 'Not the same'), 12000);
      if (!here(a, 'Not the same') || !here(b, 'Not the same')) return;
      await sleep(3500);
      for (const d of [a, b]) { await tap(d, RIGHT, 300); await tap(d, OK, 500); }
      await until(() => here(a, 'Done') && here(b, 'Done'), 4000); parted = !here(a, 'Done') || !here(b, 'Done'); await sleep(800);
    } finally { together(false); }
  },
  say: async () => {
    await talk(b, 'Fern'); await talk(a, 'Juniper'); await tap(a, OK, 600);
    for (const c of 'Moon is up. Are you near?') { a.sim.sim_type(c.charCodeAt(0)); await sleep(75); }
    await sleep(500); a.sim.sim_type(10); await sleep(2400);
    await tap(b, OK, 600);
    for (const c of 'Ten minutes away') { b.sim.sim_type(c.charCodeAt(0)); await sleep(75); }
    await sleep(400); b.sim.sim_type(10); await sleep(1500);
  },
  memo: async () => {
    await talk(b, 'Fern'); await talk(a, 'Juniper');
    a.down(OK); await sleep(700);
    if (!A.contentDocument.getElementById('micask').hidden) { a.up(OK); A.contentDocument.getElementById('micsample').click(); await sleep(900); a.down(OK); }
    await sleep(6500); a.up(OK);
    await until(() => a.text(a.sim.sim_item()) === 'Listen', 8000); await sleep(1200);
    if (a.text(a.sim.sim_item()) !== 'Listen') return;
    await tap(a, RIGHT, 700); await tap(a, OK, 700);
    await sleep(3000); b.sound.hear(); await tap(b, UP, 600); await tap(b, OK, 6700);
  },
};
// Fern chooses Juniper for it, once; then Power held, SOS, Loud, Yes, and OK held for five seconds. Stopping it is left to the visitor.
let chosen = false;
steps.sos = async () => {
  if (!chosen) { chosen = true; await app(a, 'System', 'Settings'); await line(a, 'SOS'); await line(a, 'Juniper', 900); }
  await app(b, 'Apps', 'Clock');
  const hold = async (k, ms) => { a.down(k); await sleep(ms); a.up(k); await sleep(700); };
  await hold(POWER, 900); for (let i = 0; i < 3; i++) await tap(a, DOWN, 260);
  await tap(a, OK, 1800); await tap(a, RIGHT, 300); await tap(a, OK, 1200); await tap(a, RIGHT, 300); await tap(a, OK, 700); await hold(OK, 5400); await sleep(3000);
};
let busy = false;
const DO = ['say', 'memo', 'walk', 'touch', 'sos'];
for (const id of DO) $(id).addEventListener('click', async () => {
  if (busy) return;
  busy = true; for (const i of DO) $(i).disabled = true; $(id).setAttribute('aria-pressed', true);
  try { if (parted && id !== 'touch') await steps.touch(); if (!parted || id === 'touch') await steps[id](); } finally { busy = false; for (const i of DO) $(i).disabled = false; $(id).setAttribute('aria-pressed', false); }
});
$('far').addEventListener('click', (e) => { far = !far; $('far').setAttribute('aria-pressed', far); $('between').classList.toggle('cut', far); $('airsaid').textContent = far ? 'Out of reach' : 'Nothing on the air'; });
for (const id of [...DO, 'far']) $(id).disabled = false;
// By script: two.look('left', 'dark'), two.look('right', 'light'), '' to follow the page. In the address: ?left=dark&right=light
const look = (side, v) => (side === 'left' ? a : b).look(v);
window.two = { a, b, steps, look, tap, line, app, talk, together };
