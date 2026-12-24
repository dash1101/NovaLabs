// RPCortex itself, for the page: the OS as one WebAssembly module (d2-os.wasm), on a thread of its
// own, so that nothing it does can hold up the picture. os/host/shellsim says what in it is real.
//
// It waits for keys and switches between its tasks with ordinary blocking calls. Those are imported
// through JSPI (WebAssembly.Suspending): the stack that calls is parked until the promise settles.
// A browser without JSPI never gets as far as loading this file (d2.js).
//
// From the page: {begin: the chip's bytes, or null for a new one} first, then {keys: bytes}
// {ask: 'a line'}. To it: {up: stamp} {out: bytes} {said: [lines, some as bytes]} {chip: bytes} {stopped: why}.

let bytes = null, gen = 0, x = null, SP = null, resumes, saved, lastTurn = 0;
let scratch = new Uint32Array(8), flashCopy = null, restarted = false, muted = false;
const keys = [], asked = [], enc = new TextEncoder(), dec = new TextDecoder();
let said = [], waiter = null, begin;
const begun = new Promise((r) => { begin = r; });

class Restart { constructor(how) { this.how = how; } }

function wake() { const w = waiter; waiter = null; w?.(); }
onmessage = (e) => {
  if (e.data.begin !== undefined) { flashCopy = e.data.begin; restarted = !!flashCopy; begin(); return; }
  if (e.data.keys) keys.push(...e.data.keys);
  if (e.data.ask !== undefined) asked.push(typeof e.data.ask === 'string' ? enc.encode(e.data.ask) : e.data.ask);          // bytes: a picture that is saved is no text
  wake();
};

// One turn of this thread's event loop, sooner than setTimeout(0) gives one.
const chan = new MessageChannel(), turns = [];
chan.port1.onmessage = () => turns.shift()?.();
const macrotask = (f) => { turns.push(f); chan.port2.postMessage(0); };

const mem = (p, n) => new Uint8Array(x.memory.buffer, p, n);
const str = (p, n) => dec.decode(mem(p, n));
const cstr = (p) => { const m = new Uint8Array(x.memory.buffer); let e = p; while (m[e]) e++; return dec.decode(m.subarray(p, e)); };
const flash = () => { const p = x.sim_flash_ptr(); return mem(p, x.sim_flash_size()); };       // asked for first: it grows the memory

// What was printed and said since the last turn goes out in one message.
let printed = [];
function hand_over() {
  if (printed.length) { postMessage({ out: printed }); printed = []; }
  if (said.length) { postMessage({ said }); said = []; }
}

// The page keeps a copy of the chip, so that a new start after this thread hung has the files.
let copied = 0, copiedAt = 0;
function copy_chip() {
  const n = x.sim_flash_changes(), now = performance.now();
  if (n === copied || now - copiedAt < 400) return;
  copied = n; copiedAt = now;
  const chip = flash().slice();
  postMessage({ chip }, [chip.buffer]);
}

// --- the browser's network, asked for an address and nothing else ------------------------------------------
//
// The package index is kept in the browser's cache as it comes, with the day. When it cannot be
// fetched, that one is given instead, and the interface is told how old it is (D, d2live.cpp).
const kept = (url) => /\/index\.json$/.test(url) && typeof caches !== 'undefined';
// A hotel's login page is an answer too. Only a list of packages is kept, or given for one.
function is_list(body) { try { const v = JSON.parse(dec.decode(body)); return Array.isArray(v.packages) && v.packages.length > 0; } catch { return false; } }
async function keep(url, body) { try { await (await caches.open('phylax-d2')).put(url, new Response(body.slice(), { headers: { 'x-when': String(Date.now()) } })); } catch { /* not kept */ } }
async function kept_one(url) {
  try {
    const r = await (await caches.open('phylax-d2')).match(url);
    if (!r) return null;
    const d = new Date(+r.headers.get('x-when')), two = (n) => String(n).padStart(2, '0');
    said.push(`D\t${['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()]} ${d.getDate()}, ${two(d.getHours())}:${two(d.getMinutes())}`);
    return new Uint8Array(await r.arrayBuffer());
  } catch { return null; }
}
let net = null;
// `at` is where a redirect ended, under the name RPC Studio's bridge gives it (httpclient.cpp): `browse` needs it for the page's links.
const answer = (code, word, type, len, at) => enc.encode(`HTTP/1.1 ${code} ${word}\r\nContent-Type: ${type}\r\nContent-Length: ${len}\r\n${at ? `X-RPC-Final-URL: ${at}\r\n` : ''}Connection: close\r\n\r\n`);
// A browser says only that it failed. Asked again without a wish to read the answer, a site that is there
// answers: so it is the one that does not let another page read it, and not the network. Where it is about
// this page and not about the site, the words say so.
const local = (h) => h === 'localhost' || h === '[::1]' || h.endsWith('.localhost') || /^127\./.test(h);
async function why_not(url, signal) {
  const u = new URL(url);
  if (location.protocol === 'https:' && u.protocol === 'http:' && !local(u.hostname)) return 'A browser reads no http address from an https page. Try https. On a board, RPCortex reads both.';
  try {
    await fetch(url, { mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal });
    return 'That site answers, but does not let other web pages read it. On a board, RPCortex can.';
  } catch { return signal.aborted ? '' : 'No answer: no site of that name, or nothing there that listens.'; }
}
const LIMIT = 4 << 20;
function http_start(p, n) {
  http_stop();
  const [how, url] = str(p, n).split(' ');
  if (navigator.onLine === false && !kept(url)) return -1;
  const stop = new AbortController(), me = { parts: [], got: 0, done: false, why: '', stop };
  net = me;
  const late = setTimeout(() => stop.abort(), 25000);
  (async () => {
    try {
      const r = await fetch(url, { method: how, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache', signal: stop.signal });
      const body = new Uint8Array(await r.arrayBuffer());
      if (body.length > LIMIT) throw new Error('It is over 4 MB, too big for here.');
      const good = r.ok && kept(url) && is_list(body);
      if (good) { keep(url, body); said.push('D\t'); }
      const old = kept(url) && !good ? await kept_one(url) : null;
      me.parts.push(old ? answer(200, 'OK', 'application/json', old.length) : answer(r.status, r.statusText || 'OK', r.headers.get('content-type') || 'application/octet-stream', how === 'HEAD' ? r.headers.get('content-length') || 0 : body.length, r.redirected ? r.url : ''), old || body);
    } catch (err) {
      const old = kept(url) ? await kept_one(url) : null;
      if (old) me.parts.push(answer(200, 'OK', 'application/json', old.length), old);
      else me.why = stop.signal.aborted ? 'No answer in 25 seconds.' : !(err instanceof TypeError) ? String(err.message)
        : navigator.onLine === false ? 'The browser is offline.' : await why_not(url, stop.signal) || 'No answer in 25 seconds.';
    }
    clearTimeout(late); me.done = true; wake();
  })();
  return 0;
}
function http_read(p, cap) {
  if (!net) return -2;
  const b = net.parts[0];
  if (!b) return !net.done ? -1 : net.why ? -2 : 0;
  const n = Math.min(cap, b.length);
  mem(p, n).set(b.subarray(0, n));
  if (n === b.length) net.parts.shift(); else net.parts[0] = b.subarray(n);
  return n || http_read(p, cap);
}
function http_stop() { if (net && !net.done) net.stop.abort(); net = null; }
function put(p, cap, b) { const n = Math.min(cap, b.length); mem(p, n).set(b.subarray(0, n)); return n; }

function imports(g) {
  const live = () => g === gen;
  // Wait up to `us`; a key or a question ends it early when `early`. The OS's idle task asks to be
  // woken every millisecond, as a chip can afford to be; with nothing to do, here it is every tenth.
  const waitFor = (us, early) => new Promise((resolve) => {
    let done = false;
    const fin = () => { if (done || !live()) return; done = true; if (waiter === fin) waiter = null; lastTurn = performance.now(); resolve(); };
    hand_over(); copy_chip();
    let ms = Math.max(0, us / 1000);
    if (early) {
      if (keys.length || asked.length) { macrotask(fin); return; }
      waiter = fin;
      if (ms >= 1 && ms < 10) ms = 10;
    }
    if (ms < 1) macrotask(fin); else setTimeout(fin, ms);
  });
  const handoff = (to) => {
    const go = () => {
      if (!live()) return;
      const r = resumes.get(to);
      if (r) { resumes.delete(to); r(); return; }
      SP.value = to;                                                   // never run before: on its own stack
      enter(g, () => WebAssembly.promising(x.sim_ctx_enter)(to));
    };
    if (performance.now() - lastTurn > 25) { lastTurn = performance.now(); hand_over(); macrotask(go); } else queueMicrotask(go);
  };
  const S = (f) => new WebAssembly.Suspending(f);
  return {
    wasi_snapshot_preview1: {
      fd_write(fd, iovs, n, nwritten) {
        const dv = new DataView(x.memory.buffer);
        let total = 0;
        for (let i = 0; i < n; i++) {
          const p = dv.getUint32(iovs + i * 8, true), len = dv.getUint32(iovs + i * 8 + 4, true);
          if (len && !muted && (fd === 1 || fd === 2)) printed.push(mem(p, len).slice());
          total += len;
        }
        dv.setUint32(nwritten, total, true);
        return 0;
      },
      fd_fdstat_get(fd, buf) {
        const dv = new DataView(x.memory.buffer);
        dv.setUint8(buf, 2); dv.setUint16(buf + 2, 0, true);           // a character device: the console
        dv.setBigUint64(buf + 8, 0xffffffffn, true); dv.setBigUint64(buf + 16, 0xffffffffn, true);
        return 0;
      },
      fd_seek: () => 70, fd_close: () => 0,
      proc_exit() { throw new Restart(2); },
    },
    rpcsim: {
      now_us: () => performance.now() * 1000,
      epoch_ms: () => Date.now(),
      key: () => (keys.length ? keys.shift() : -1),
      wait: S((us) => waitFor(us, true)),
      sleep: S((us) => waitFor(us, false)),
      breathe: S(() => new Promise((r) => { hand_over(); copy_chip(); macrotask(() => { if (live()) { lastTurn = performance.now(); r(); } }); })),
      ctx_switch: S((from, to) => {
        saved.set(from, SP.value);
        const p = new Promise((r) => resumes.set(from, r));
        handoff(to);
        return p.then(() => { SP.value = saved.get(from); });
      }),
      ctx_forget(h) { resumes.delete(h); saved.delete(h); },
      restart(how) { throw new Restart(how); },
      rand: () => crypto.getRandomValues(new Uint32Array(1))[0],
      module_bytes: () => bytes.size,
      scratch_get: (i) => scratch[i],
      scratch_set(i, v) { scratch[i] = v >>> 0; },
      restarted: () => (restarted ? 1 : 0),
      tz_minutes: () => -new Date().getTimezoneOffset(),
      mute(on) { muted = !!on; },
      svc_recv(p, cap) { if (!asked.length) return 0; const n = put(p, cap - 1, asked.shift()); mem(p + n, 1)[0] = 0; return 1; },
      svc_send(p, n) { said.push(mem(p, n).slice()); },                  // as bytes: a file may be a picture
      http_start, http_read, http_stop,
      http_why: (p, cap) => put(p, cap, enc.encode(net?.why || '')),
    },
  };
}

// One stack of the OS. Whichever ends, by `reboot` or by a fault, ends this start: the others are
// parked and never woken.
function enter(g, call) {
  let p;
  try { p = call(); } catch (e) { p = Promise.reject(e); }
  p.then(() => { if (g === gen) stopped('It returned from its main loop.'); }, (e) => {
    if (g !== gen) return;
    if (e instanceof Restart && e.how === 0) {                         // `reboot` keeps what a board keeps
      flashCopy = flash().slice(); restarted = true;
      start().catch((err) => stopped(String(err)));
      return;
    }
    if (!(e instanceof Restart)) console.error(e);
    stopped(e instanceof Restart ? 'It stopped itself.' : String(e?.message || e));
  });
}
function stopped(why) { gen++; hand_over(); postMessage({ stopped: why }); }

async function start() {
  const g = ++gen;
  keys.length = 0; asked.length = 0; waiter = null; muted = false; resumes = new Map(); saved = new Map(); http_stop();
  if (restarted) postMessage({ reboot: 1 });
  const inst = await WebAssembly.instantiate(bytes.mod, imports(g));
  if (g !== gen) return;
  x = inst.exports; SP = x.__stack_pointer;
  x._initialize();
  if (flashCopy) flash().set(flashCopy);
  copied = x.sim_flash_changes();
  lastTurn = performance.now();
  postMessage({ up: cstr(x.sim_stamp()) });
  enter(g, () => WebAssembly.promising(x.sim_main)());
}

(async () => {
  const r = await fetch(new URL('d2-os.wasm', import.meta.url));
  if (!r.ok) throw new Error('d2-os.wasm: ' + r.status);
  const b = await r.arrayBuffer();
  bytes = { size: b.byteLength, mod: await WebAssembly.compile(b) };
  await begun;
  await start();
})().catch((e) => stopped(String(e?.message || e)));
