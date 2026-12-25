/* The small cat on the pages people read. He is drawn above the page, no click ever touches him, and nothing in the
   layout knows about him. His pictures and his head are js/cat-art.js, fetched when the page is ready and idle; this file
   decides where he may be: on top of cards, pictures and section lines, only where the space above them is free, so he
   never stands in front of words. On a phone he comes now and then and stays in the upper part of the screen.
   A page of his own (data-cat-stay) keeps him on a phone too, and a tap calls him there; it can hand him a pretend device
   (the event cat-device, with on and signal), and he goes to the thing marked data-cat-home with it.
   The switch in the footer is on every page, he is only on those that name his pictures (data-src). "off" is the one
   thing kept in the browser, and only once somebody used the switch; "on" takes it away again. */
(function () {
  'use strict';
  var KEY = 'cat', SIZE = 1.5;
  var EDGES = '.glass,.panel,.cap-grid,.g-card,.g-path a,.link-card,.f-card,.render,.sec,.f-head,.foot,.faq-q,.tbl-wrap,.prose pre,.prose > h2,.prose img';
  var NEVER = '.nav,.g-side,.g-toc,.stage-wrap,.f-bar,.f-need,.tm-note,.fcc-note,.warn,form,dialog,[data-no-cat]';   // not on them
  var CLEAR = 'figcaption,.fcc-note,.warn,.tm-note,.stage-wrap,form,iframe,[data-no-cat]';                                       // and never in front of them
  var USEFUL = 'a,button,input,label,select,textarea,summary,[role=button]';

  var src = document.currentScript && document.currentScript.getAttribute('data-src'), button = document.querySelector('.cat-switch');
  if (!button) return;
  var on = true, cat = null, asked = false;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* storage is off: he is there */ }

  function label() { button.textContent = 'Cat: ' + (on ? 'on' : 'off'); }
  button.addEventListener('click', function () {
    on = !on; label();
    try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch (e) { /* then until the page closes */ }
    if (on) fetchHim(); else if (cat) { cat.leave(); cat = null; }
  });
  label(); button.classList.add('ready');
  if (!src || !window.ResizeObserver || !window.WeakMap) return;

  function fetchHim() {
    if (!src) return;
    if (window.CatEngine) { if (on && !cat) cat = start(); return; }
    if (asked) return;
    asked = true;
    var s = document.createElement('script');
    s.src = src;
    s.onload = function () { if (on && !cat) cat = start(); };
    s.onerror = function () { asked = false; };
    document.head.appendChild(s);
  }
  function idle() { if (on) (window.requestIdleCallback || function (f) { setTimeout(f, 300); })(fetchHim, { timeout: 4000 }); }
  if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });

  function start() {
    var E = window.CatEngine, art = window.CAT_ART, listeners = [], ids = new WeakMap(), count = 0;
    var less = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(hover: none), (pointer: coarse), (max-width: 700px)');
    var stays = !!document.querySelector('[data-cat-stay]'), touch = stays ? { matches: false } : small;
    var box = document.createElement('div'), pic = document.createElement('canvas'), ctx = pic.getContext('2d');
    var he = null, world = null, v = null, here = false, scrolled = window.scrollY;
    var timer = 0, frame = 0, settling = 0, visit = 0, move = null, until = 0, late = 0, wants = false;
    var device = { on: false, signal: 100 };
    var k = 0, px = 0, cell = { l: 0, r: 0, u: 0, d: 0 }, sheet = {}, kept = [], drawn = '', at = '';
    function now() { return performance.now(); }

    // ---- drawing: his pixels on the pixels of the screen ----
    Object.keys(art.frames).forEach(function (n) {
      var a = art.frames[n];
      cell.l = Math.max(cell.l, a.ax); cell.r = Math.max(cell.r, a.w - a.ax); cell.u = Math.max(cell.u, a.ay); cell.d = Math.max(cell.d, a.h - a.ay);
    });
    function size() {
      px = window.devicePixelRatio || 1; k = SIZE * px;
      if (Math.abs(k - Math.round(k)) < .04 * k) k = Math.round(k);
      cell.x = Math.ceil(cell.l * k); cell.y = Math.ceil(cell.u * k);          // the point between his feet, on a whole pixel
      pic.width = cell.x + Math.ceil(cell.r * k); pic.height = cell.y + Math.ceil(cell.d * k);
      pic.style.width = pic.width / px + 'px'; pic.style.height = pic.height / px + 'px';
      sheet = {}; kept = []; drawn = at = '';
    }
    // One picture. A pixel of the screen gets the average of what it covers, so 2x screens (3 to 1) stay sharp and on 1x
    // screens (3 to 2) every line keeps its weight. Made once, then kept.
    function picture(name, light) {
      var key = name + light;
      if (sheet[key]) return sheet[key];
      var a = art.frames[name], rows = E.pixels(art, name), col = E.colors(art, light), W = pic.width, H = pic.height, c, x, y, i, j;
      for (c in col) col[c] = [1, 3, 5].map(function (n) { return parseInt(col[c].substr(n, 2), 16); });
      var out = ctx.createImageData(W, H), d = out.data;
      for (y = 0; y < H; y++) {
        var y0 = (y - cell.y) / k + a.ay, y1 = y0 + 1 / k;
        if (y1 <= 0 || y0 >= a.h) continue;
        for (x = 0; x < W; x++) {
          var x0 = (x - cell.x) / k + a.ax, x1 = x0 + 1 / k, r = 0, g = 0, b = 0, s = 0;
          for (j = Math.max(0, Math.floor(y0 + 1e-6)); j < Math.min(a.h, y1 - 1e-6); j++) {
            for (i = Math.max(0, Math.floor(x0 + 1e-6)); i < Math.min(a.w, x1 - 1e-6); i++) {
              c = rows[j][i];
              if (c === '.') continue;
              var part = (Math.min(x1, i + 1) - Math.max(x0, i)) * (Math.min(y1, j + 1) - Math.max(y0, j)) * k * k;
              c = col[c]; r += c[0] * part; g += c[1] * part; b += c[2] * part; s += part;
            }
          }
          if (s > .01) { i = (y * W + x) * 4; d[i] = r / s; d[i + 1] = g / s; d[i + 2] = b / s; d[i + 3] = Math.min(255, 255 * s); }
        }
      }
      if (kept.length > 40) delete sheet[kept.shift()];
      kept.push(key);
      return (sheet[key] = out);
    }
    function draw() {
      if (!here || !v || !v.visible) { if (at !== 'none') { pic.style.visibility = 'hidden'; at = 'none'; } return; }
      var key = v.frame + v.light, low = move ? move.by : 0;
      if (key !== drawn) { ctx.putImageData(picture(v.frame, v.light), 0, 0); drawn = key; }
      var place = (Math.round(v.x * px) - cell.x) / px + 'px,' + (Math.round((v.y + low) * px) - cell.y) / px + 'px', is = place + '|' + low + v.veiled;
      if (is === at) return;
      pic.style.transform = 'translate(' + place + ')';
      pic.style.clipPath = low ? 'inset(0 0 ' + ((pic.height - cell.y) / px + low) + 'px 0)' : '';
      pic.style.opacity = v.veiled ? 0 : 1;
      pic.style.visibility = 'visible';
      at = is;
    }

    // ---- the page as he sees it, in places of the page: he scrolls along with the card he sits on ----
    function covered() {                               // the bars that stay at the top
      var y = 0;
      document.querySelectorAll('.nav,.f-bar').forEach(function (e) { var r = e.getBoundingClientRect(); if (r.height && r.top <= y + 2) y = Math.max(y, r.bottom); });
      return y;
    }
    function look(again) {
      var W = document.documentElement.clientWidth, H = window.innerHeight, X = window.scrollX, Y = window.scrollY, top = covered(), s = SIZE;
      var limit = touch.matches ? H * .68 : H, tall = E.TALL * s + 1, wide = (E.WIDE - E.FOOT) * s + 5, need = 2 * E.FOOT * s;
      var edges = [], things = [], quiet = [], ledges = [], soon = false;
      document.querySelectorAll(EDGES).forEach(function (e) {
        var r = e.getBoundingClientRect(), q;
        if (r.width < need || r.height < 8 || r.top - tall < top || r.top > limit || e.closest(NEVER)) return;
        q = e.closest('.rise,.reveal');                // not on a card that is still coming in
        if (q && (q.classList.contains('rise') || +getComputedStyle(q).opacity < .99)) { soon = true; return; }
        edges.push({ e: e, r: r });
      });
      function add(r) { if (r.width > 1 && r.height > 1) things.push(r); }
      function walk(e) {                               // the lines of text, pictures and buttons that are in the window
        for (var n = e.firstChild; n; n = n.nextSibling) {
          if (n.nodeType === 3) {
            if (!/\S/.test(n.data)) continue;
            var range = document.createRange(); range.selectNodeContents(n);
            [].forEach.call(range.getClientRects(), add);
          } else if (n.nodeType === 1 && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(n.tagName)) {
            var r = n.getBoundingClientRect();
            if (!r.width && !r.height && getComputedStyle(n).display !== 'contents') continue;
            if (r.width && (r.bottom < 0 || r.top > H)) continue;
            if (/^(IMG|svg|CANVAS|VIDEO|IFRAME|INPUT|BUTTON|SELECT|TEXTAREA|PRE)$/.test(n.tagName) || n.matches('.btn,.pill,.badge,.chip')) add(r);
            if (n.tagName === 'DETAILS' && !n.open) { if (n.querySelector('summary')) walk(n.querySelector('summary')); }
            else if (n.tagName !== 'svg') walk(n);
          }
        }
      }
      if (edges.length) document.querySelectorAll('main,.foot').forEach(walk);
      edges.forEach(function (g) {
        var r = g.r, c = getComputedStyle(g.e), y = r.top, pad = g.e.matches('.wrap') ? parseFloat(c.paddingLeft) || 0 : 0, room = Math.min(14 * s + 2, r.height);
        c = Math.min(parseFloat(c.borderTopLeftRadius) || 0, r.height / 2) * .7;       // round corners carry nobody
        var parts = [[Math.max(r.left + c + pad, 0), Math.min(r.right - c - pad, W)]];
        things.forEach(function (t) {
          if (t.top >= y - 1 && t.top < y + room) room = Math.max(0, t.top - y);
          if (t.top >= y - 1 || t.bottom - 3 <= y - tall) return;       // a line of text is a little lower than its letters
          var next = [], a = t.left - wide, b = t.right + wide;
          parts.forEach(function (p) {
            if (a >= p[1] || b <= p[0]) { next.push(p); return; }
            if (a > p[0]) next.push([p[0], a]);
            if (b < p[1]) next.push([b, p[1]]);
          });
          parts = next;
        });
        if (!ids.has(g.e)) ids.set(g.e, 'e' + (++count));
        parts.forEach(function (p) {
          if (p[1] - p[0] > need + 2) ledges.push({ id: ids.get(g.e), x0: p[0] + X, x1: p[1] + X, ox: Math.round(r.left + X), y: Math.round((y + Y) * px) / px, room: room });
        });
      });
      document.querySelectorAll(CLEAR).forEach(function (e) {
        var r = e.getBoundingClientRect();
        if (r.height && r.bottom > 0 && r.top < H) quiet.push({ x: r.left + X, y: r.top + Y, w: r.width, h: r.height, hard: true });
      });
      var home = document.querySelector('[data-cat-home]');
      world = { home: home && ids.get(home), bounds: { x: X, y: top + Y, w: W, h: H - top }, ledges: ledges, quiet: quiet, hidden: false, calm: false };
      he.look(world);
      he.open = he.open.filter(function (l) { return l.id !== 'floor'; });
      clearTimeout(late); late = soon && !again ? setTimeout(function () { settle(true); }, 900) : 0;
    }
    function seen() {                                  // is all of him in the window
      var b = world.bounds;
      return he.x >= b.x && he.x <= b.x + b.w && he.y - E.TALL * SIZE >= b.y && he.y <= b.y + b.h;
    }

    // ---- he comes up from behind an edge, and goes back down behind it ----
    function stop() { cancelAnimationFrame(frame); clearTimeout(timer); frame = timer = 0; move = null; }
    function slide(up) {
      var t0 = now(), all = E.TALL * SIZE, long = up ? 420 : 300;
      stop();
      move = { by: up ? all : 0 };
      frame = requestAnimationFrame(function go() {
        var t = Math.min(1, (now() - t0) / long);
        frame = 0; move.by = Math.max(0, Math.round((up ? all * (1 - t) * (1 - t) : all * t * t) / SIZE)) * SIZE;
        if (t < 1) { draw(); frame = requestAnimationFrame(go); return; }
        move = null;
        if (up) { draw(); kick(); } else gone();
      });
    }
    function gone() {
      stop(); here = false; draw();
      later(touch.matches ? 45000 + 45000 * Math.random() : 1200 + 1800 * Math.random());
    }
    function later(ms) { clearTimeout(visit); wants = false; visit = setTimeout(function () { visit = 0; wants = true; come(); }, ms); }
    function prices() { return /\/bom(\.html)?$/.test(location.pathname); }     // the guides change without a new page, and this one is not his
    function come(again) {                                  // to a free place in the window; if there is none, after the next scroll
      if (here || !wants || document.hidden || document.fullscreenElement || prices()) return;
      look(again);
      var p = he.p, spots = he.open.filter(function (l) { return !p || Math.abs(l.y - 20 - p.y) > 70 || p.x < l.lo - 60 || p.x > l.hi + 60; });
      if (!spots.length) return;
      var l = spots[Math.floor(Math.random() * spots.length)], t = now();
      wants = false; here = true;
      he.stand(l, l.lo + (l.hi - l.lo) * (.08 + .84 * Math.random())); he.dir = Math.random() < .5 ? 1 : -1;
      he.visible = true; he.gone = he.petted = false; he.t = t;
      he.rest(t, less.matches ? 'sleep' : 'sit');
      v = { frame: he.frame, x: he.x, y: he.y, visible: true, light: 1, veiled: false, next: null };
      until = t + 24000 + 12000 * Math.random();
      if (less.matches) still(); else slide(true);
    }
    function still() {                                 // less motion: awake while there is a device, asleep without; no steps between
      v.frame = device.on ? 'sit' : 'sleep0'; v.light = device.on ? 2 + Math.round(device.signal / 50) : 1; draw();
    }

    // ---- time: a timer only when he asks for one ----
    function tick() {
      timer = frame = 0;
      if (!here || move || document.hidden || less.matches) return;
      var t = now(), next;
      if (touch.matches && t > until && he.mode === 'rest' && !he.anim) return slide(false);
      v = he.step(t, world);
      if (he.mode === 'away' || he.id === 'floor') return gone();
      draw();
      next = v.next;
      if (touch.matches) next = Math.min(next === null ? 1e9 : next, Math.max(400, until - t));
      if (next === null) return;
      if (next <= 20) frame = requestAnimationFrame(tick); else timer = setTimeout(tick, next);
    }
    function kick() {
      if (!here || frame || move || less.matches) return;
      clearTimeout(timer); timer = 0;
      frame = requestAnimationFrame(tick);
    }
    function settle(again) {                                // the page has come to rest: look again
      settling = 0;
      if (document.hidden) return;
      if (!here) return come(again);
      look(again);
      if (less.matches) {                              // asleep where he is, unless the page changed under him
        if (seen() && !he.under()) { gone(); clearTimeout(visit); wants = true; come(); }
        return;
      }
      if (move) return;
      if (document.fullscreenElement || !he.open.length) return gone();
      if (he.mode === 'rest' && !(seen() && he.under())) return he.y > scrolled && he.y - 60 < scrolled + window.innerHeight ? slide(false) : gone();
      if (!seen()) return gone();
      kick();
    }
    function soon() {
      var d = window.scrollY - scrolled;
      scrolled = window.scrollY;
      if (d) { if (he.p) he.p.y += d; if (he.seen && he.seen !== he.p) he.seen.y += d; }     // the pointer stays on the screen
      clearTimeout(settling); settling = setTimeout(function () { settle(); }, 220);
    }
    function over(e) {
      if (!here || !v || !v.visible || move) return false;
      var a = art.frames[v.frame], r = E.pixels(art, v.frame)[Math.floor((e.pageY - v.y) * px / k + a.ay)], c = r && r[Math.floor((e.pageX - v.x) * px / k + a.ax)];
      return !!c && c !== '.';
    }
    function listen(t, n, f) { var o = { passive: true, capture: true }; t.addEventListener(n, f, o); listeners.push(function () { t.removeEventListener(n, f, o); }); }

    size();
    he = new E.Cat({ art: art, scale: SIZE, grid: 1 / px, seed: Date.now() % 1e9, own: !touch.matches });
    box.className = 'cat'; box.setAttribute('aria-hidden', 'true'); box.appendChild(pic);
    pic.style.visibility = 'hidden';
    document.body.appendChild(box);
    listen(document, 'pointermove', function (e) { if (e.pointerType !== 'touch' && !touch.matches && !less.matches) { he.pointer(e.pageX, e.pageY, now()); kick(); } });
    listen(document, 'click', function (e) {
      if (less.matches || !e.clientX && !e.clientY || !over(e) || e.target.closest && e.target.closest(USEFUL) || String(window.getSelection())) return;
      he.pet(now()); until += 6000; kick();
    });
    if (stays) listen(document, 'pointerup', function (e) {
      if (e.pointerType !== 'touch' || less.matches || over(e) || e.target.closest && e.target.closest(USEFUL)) return;
      he.call(e.pageX, e.pageY, now()); kick();
    });
    listen(document, 'cat-device', function (e) {
      device = e.detail; he.device(device, now());
      if (!here) { clearTimeout(visit); wants = true; come(); } else if (less.matches) still(); else kick();
    });
    listen(window, 'scroll', soon);
    listen(window, 'resize', function () { if ((window.devicePixelRatio || 1) !== px) { size(); he.grid = 1 / px; if (here) draw(); } soon(); });
    listen(document, 'toggle', soon); listen(document, 'fullscreenchange', soon);
    listen(document, 'guidechange', function () { if (here) gone(); soon(); });
    listen(document, 'visibilitychange', function () { if (document.hidden) stop(); else { draw(); soon(); } });
    function change() { if (here) gone(); soon(); }
    if (less.addEventListener) { less.addEventListener('change', change); listeners.push(function () { less.removeEventListener('change', change); }); }
    var high = 0, sizes = new ResizeObserver(function () { var h = document.body.offsetHeight; if (h !== high) { high = h; soon(); } });
    sizes.observe(document.body);
    later(touch.matches ? 2500 : 900);

    return {
      leave: function () {
        [settling, visit, late].forEach(clearTimeout); stop();
        listeners.forEach(function (f) { f(); }); sizes.disconnect(); box.remove(); here = false; sheet = {}; kept = [];
      }
    };
  }
}());
