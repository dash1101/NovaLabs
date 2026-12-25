// The Phylax D1 simulator.
//
// sim/phylaxd1-sim.wasm is the Phylax D1 package for RPCortex v2, compiled to
// WebAssembly from the same C++ the device runs (RPCortex-v2/os/host/sim_wasm.cpp,
// built with build_sim.sh). This file is only the glass around it: it hands the
// module the time and the key presses, and draws the panel's memory to a canvas. The
// device is a picture with a button over every button in it (site/d1_shell.py), or, by
// the switch, a knob and two buttons drawn by the page.
//
// The address can say which parts the device has, as the part picker writes it (js/d1-build.js). The module is
// told once, before it starts, and leaves out what is not there by its own rules: nothing is hidden by this page.
//
// Nothing here draws the interface. The module owns every pixel; if a screen looks
// wrong, the bug is in the device's code and this page is showing it faithfully.
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var unit = $('sim');
  var WASM = unit.getAttribute('data-model');     // build.py adds the file's version to it

  var statusEl = $('status'), errEl = $('err'), stampEl = $('stamp');

  // The gestures, as the module numbers them (nova::Event).
  var EV = { cw: 1, ccw: 2, select: 3, back: 4, home: 5, selectHold: 6, homeHold: 7, backHold: 12, up: 8, down: 9, left: 10, right: 11 };
  var HOLD_MS = 600;       // the device's own threshold (HOLD_MS in novainput.h)
  var REPEAT_AFTER = 400, REPEAT_MS = 110;       // a control that moves keeps moving while it is held

  var x = null;            // the module's exports
  var netOn = true;
  var lastGen = -1, lastPanel = -1;
  var lastTs = 0, carry = 0;
  var raf = 0;

  function fail(msg) {
    errEl.hidden = false;
    errEl.textContent = 'The simulator could not start.\n' + msg;
    statusEl.textContent = '';
  }

  // ---- drawing -------------------------------------------------------------------

  // The panel's memory is 8 pages of 128 columns; a byte is a column, bit 0 the top
  // row of its page. It is drawn once, at 128 by 64, and every screen on the page is
  // that picture enlarged: a whole number of times, at least as large as it is shown,
  // so that all of the panel's pixels come out the same size.
  var small = document.createElement('canvas');
  small.width = 128; small.height = 64;
  var smallCtx = small.getContext('2d');
  var img = smallCtx.createImageData(128, 64);
  var screens = [].map.call(unit.parentNode.querySelectorAll('canvas[data-oled]'), function (el) {
    return { el: el, ctx: el.getContext('2d'), k: 0 };
  });

  function paint(s) {
    var k = s.k, c = s.ctx;
    if (!k) return;
    c.clearRect(0, 0, 128 * k, 64 * k);
    c.imageSmoothingEnabled = false;
    c.drawImage(small, 0, 0, 128 * k, 64 * k);
    if (k < 4) return;
    // The gaps between an OLED's pixels: only dimmed, because at four dots a pixel black ones
    // would take almost half of the light away.
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = 'rgba(0,0,0,' + Math.min(0.75, 0.1 * k) + ')';
    for (var i = 1; i < 128; i++) c.fillRect(i * k, 0, 1, 64 * k);
    for (i = 1; i < 64; i++) c.fillRect(0, i * k, 128 * k, 1);
    c.globalCompositeOperation = 'source-over';
  }

  function size(s) {
    var w = s.el.clientWidth * (window.devicePixelRatio || 1);
    var k = w ? Math.max(2, Math.min(10, Math.ceil(w / 128 - 0.05))) : 0;
    if (k === s.k) return;
    s.k = k;
    if (k) { s.el.width = 128 * k; s.el.height = 64 * k; }
    paint(s);
  }

  function draw() {
    var fb = new Uint8Array(x.memory.buffer, x.sim_fb(), 1024);
    var d = img.data;
    for (var col = 0; col < 128; col++) {
      for (var row = 0; row < 64; row++) {
        var o = (row * 128 + col) * 4;
        d[o] = 232; d[o + 1] = 246; d[o + 2] = 255;
        d[o + 3] = (fb[(row >> 3) * 128 + col] >> (row & 7)) & 1 ? 255 : 0;       // a dark pixel is the glass itself
      }
    }
    smallCtx.putImageData(img, 0, 0);
    screens.forEach(paint);
  }

  // Contrast, on/off and inversion are properties of the controller, not of the
  // picture, so they are applied to the glass and not baked into the pixels.
  function applyPanel(p) {
    var on = p & 1, inv = (p >> 1) & 1, contrast = (p >> 8) & 255;
    screens.forEach(function (s) {
      s.el.style.opacity = on ? (0.55 + 0.45 * Math.pow(contrast / 255, 0.35)).toFixed(2) : '0';
      s.el.style.filter = inv ? 'invert(1)' : 'none';
      s.el.style.backgroundColor = inv ? '#000' : '';
    });
  }

  // The page the device is on, for a screen reader.
  var named = null;
  function name() {
    var p = x.sim_title(), s = '', mem = new Uint8Array(x.memory.buffer);
    while (mem[p] && s.length < 40) s += String.fromCharCode(mem[p++]);
    if (s === named) return;
    named = s;
    screens.forEach(function (c) { if (c.el.hasAttribute('aria-label')) c.el.setAttribute('aria-label', 'The Phylax D1 screen: ' + (s || 'Home')); });
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (!x) return;
    if (!lastTs) lastTs = ts;
    // A hidden tab stops requestAnimationFrame; the gap on return is not time the
    // device spent running, so it is capped rather than replayed.
    var dt = Math.min(ts - lastTs, 100) + carry;
    lastTs = ts;
    var whole = Math.floor(dt);
    carry = dt - whole;
    var gen = x.sim_frame(whole);
    var panel = x.sim_panel();
    if (gen !== lastGen) { draw(); lastGen = gen; name(); }
    if (panel !== lastPanel) { applyPanel(panel); lastPanel = panel; }
  }

  // ---- the build -----------------------------------------------------------------

  var rules = window.D1Parts;
  var build = null;        // the choice, or null for the full build
  var why = '';             // what is wrong with it, in the rules' own words
  var broken = false;      // the address named a build that cannot be read, or cannot work

  // #board=pico2_w&parts=sh1106,dpad,cc1101. Anything in it that is unknown or cannot work means the full build.
  function readBuild() {
    build = null; broken = false;
    if (location.hash.indexOf('=') < 0) return;
    var r = rules.fromLink(location.hash), s = rules.solve(r.choice);
    if (r.odd || !s.ok) { broken = true; why = r.odd ? 'Part of this link is not known.' : s.problems[0].text; return; }
    // The module does not know a part whose software is still being written: it opens without it, and the page says so.
    var later = rules.coming(r.choice.parts), known = r.choice.parts.filter(function (id) { return later.indexOf(id) < 0; });
    // It has to have a screen and controls: the usual ones stand in for those. The pins are worked out again then.
    var stand = rules.starter().parts.filter(function (id) { return !known.some(function (o) { return rules.part[o].job === rules.part[id].job; }); });
    known = rules.inOrder(known.concat(stand));
    if (stand.length) {
      s = rules.solve({ board: r.choice.board, parts: known, pins: r.choice.pins });
      if (!s.ok) s = rules.solve({ board: r.choice.board, parts: known, pins: {} });
    }
    build = { choice: r.choice, parts: known, later: later, stand: stand, words: [r.choice.board].concat(known, s.moves.map(function (m) { return m[0] + '=' + m[1]; })).join(' ') };
  }

  function list(id, texts) {
    var ul = $(id);
    ul.textContent = '';
    texts.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
  }

  function showBuild() {
    var parts = build ? build.parts.map(function (id) { return rules.part[id]; }) : [];
    function of(job) { var p = parts.filter(function (o) { return o.job === job; })[0]; return p && p.id; }
    var board = build && rules.board[build.choice.board], next = parts.some(function (p) { return p.next; });
    var link = build ? rules.toLink(build.choice) : '';
    $('build').hidden = !build && !broken;
    $('build-say').textContent = build ? 'You are trying this build:' : why + ' So you see the full build.';
    list('build-parts', build ? [board.short].concat(parts.map(function (p) { return p.short; })) : []);
    $('build-parts').hidden = !build;
    $('build-warn').hidden = !next || !rules.data.next;
    $('build-warn').textContent = next ? rules.data.next : '';
    var later = build ? build.later.map(function (id) { return rules.part[id]; }) : [], own = build ? build.stand.map(function (id) {
      return 'the ' + rules.part[id].short.replace('Knob', 'knob') + ' in place of ' + rules.theOf(later.filter(function (p) { return p.job === rules.part[id].job; })[0]);
    }) : [];
    $('build-coming').hidden = !later.length;
    $('build-coming').textContent = later.length ? 'Not here: ' + later.map(function (p) { return p.short; }).join(', ') + '. ' + rules.data.coming[later.length > 1 ? 'more' : 'one'] +
      (own.length ? ' You have ' + own.join(' and ') + '.' : '') : '';
    $('build-change').href = $('build-change').href.split('#')[0] + link;
    $('build-change').textContent = build ? 'Change the parts' : 'Pick your parts';
    $('build-full').hidden = !build;
    $('about-full').hidden = !!build;
    $('about-build').hidden = !build;
    $('try-hold').hidden = !!build && !of('subghz');
    var not = parts.map(function (p) { return p.sim; }).filter(Boolean);
    if (build && of('input') === 'dpad' && of('screen') !== 'sh1106') not.unshift('The shell is drawn around the 1.3 inch screen. Yours has the same number of dots in another size.');
    if (not.length) not.unshift('Not everything can be shown on a page:');
    $('about-lead').textContent = not.shift() || '';
    list('about-not', not);
    unit.classList.toggle('is-build', !!build);
    unit.classList.toggle('is-knob', !!build && of('input') !== 'dpad');
    unit.classList.toggle('no-radio', !!build && build.choice.board === 'pico2');
    if (build) unit.setAttribute('data-screen', of('screen')); else unit.removeAttribute('data-screen');
    choose(!build || of('input') === 'dpad');
  }

  // Gives the module its parts. False when it does not know one of them.
  function fit(m) {
    if (!build) { m.sim_pad(isPad ? 1 : 0); return true; }
    var p = m.sim_text(), mem = new Uint8Array(m.memory.buffer);
    if (build.words.length > 255) return false;
    for (var i = 0; i < build.words.length; i++) mem[p + i] = build.words.charCodeAt(i);
    mem[p + i] = 0;
    return !!m.sim_fit();
  }

  // ---- input ---------------------------------------------------------------------

  function send(ev) { if (x) x.sim_key(ev); }

  // One control: a tap, and for some a hold, which is sent instead of the tap the way
  // the device treats OK and Home. o.repeats says whether it goes on while it is held,
  // asked each time. o.ok tells the module that OK is down, for the page that sends for
  // as long as it is. o.pressed is the drawing of the button held down.
  var controls = [];
  function control(id, tap, o) {
    o = o || {};
    var el = $(id), timer = 0, down = false, done = false;
    var c = {
      el: el,
      press: function () {
        if (down) return;
        down = true; done = false;
        el.classList.add('down');
        if (o.pressed) o.pressed.classList.add('on');
        if (o.ok && x) x.sim_hold(1);
        if (o.repeats) {
          send(tap); done = true;
          timer = setTimeout(function again() {
            if (o.repeats()) send(tap);
            timer = setTimeout(again, REPEAT_MS);
          }, REPEAT_AFTER);
        } else if (o.hold) {
          timer = setTimeout(function () { done = true; send(o.hold); }, HOLD_MS);
        } else if (o.late) {
          send(tap); done = true;                  // at once, and its hold as well
          timer = setTimeout(function () { send(o.late); }, HOLD_MS);
        }
      },
      release: function (cancelled) {
        if (!down) return;
        down = false;
        clearTimeout(timer);
        el.classList.remove('down');
        if (o.pressed) o.pressed.classList.remove('on');
        if (o.ok && x) x.sim_hold(0);
        if (!done && !cancelled) send(tap);
      }
    };
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
      c.press();
    });
    el.addEventListener('pointerup', function (e) {
      // Slid off before letting go: a change of mind, not a press.
      var r = el.getBoundingClientRect();
      c.release(e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    });
    el.addEventListener('pointercancel', function () { c.release(true); });
    // The mouse does not take the focus, or Enter would press this button again
    // rather than OK.
    el.addEventListener('mousedown', function (e) { e.preventDefault(); });
    // A long press on a phone opens a menu, which would cancel the hold.
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // Pressed by a screen reader: a click with no pointer and no key.
    el.addEventListener('click', function (e) { if (e.detail === 0 && !down) send(tap); });
    controls.push(c);
    return c;
  }

  function letGo() { controls.forEach(function (c) { c.release(true); }); held = {}; }
  var isPad = true;                                // which front is in front
  var choose;                                      // choose(true) is the D-pad, choose(false) the knob
  var held = {};                                   // physical key -> the control it holds

  function wireButtons() {
    var always = function () { return true; };
    // In a list right opens and left goes back. Held there, they must not do it twice.
    var sideways = function () { return x && x.sim_sideways(); };
    var drawn = function (n) { return unit.querySelector('.p-' + n); };
    var pad = {
      up: control('b-up', EV.up, { repeats: always, pressed: drawn('up') }),
      down: control('b-down', EV.down, { repeats: always, pressed: drawn('down') }),
      left: control('b-left', EV.left, { repeats: sideways, pressed: drawn('left') }),
      right: control('b-right', EV.right, { repeats: sideways, pressed: drawn('right') }),
      ok: control('b-ok', EV.select, { hold: EV.selectHold, ok: true, pressed: drawn('ok') }),
      back: control('b-back', EV.back, { late: EV.backHold, pressed: drawn('back') }),
      home: control('b-home', EV.home, { hold: EV.homeHold, pressed: drawn('home') })
    };
    var ccw = control('k-ccw', EV.ccw, { repeats: always });
    var cw = control('k-cw', EV.cw, { repeats: always });
    var knob = {
      up: ccw, left: ccw, down: cw, right: cw,
      ok: control('k-select', EV.select, { hold: EV.selectHold, ok: true }),
      back: control('k-back', EV.back, { late: EV.backHold }),
      home: control('k-home', EV.home, { hold: EV.homeHold })
    };
    var now = pad;

    // Two devices, one running software: changing over changes the front, and tells the
    // software which controls it has.
    function pick(which) {
      if (now === which) return;
      letGo();
      now = which;
      isPad = which === pad;
      if (x) x.sim_pad(isPad ? 1 : 0);
      $('pick-pad').setAttribute('aria-pressed', isPad ? 'true' : 'false');
      $('pick-knob').setAttribute('aria-pressed', isPad ? 'false' : 'true');
      $('view-pad').inert = !isPad;
      $('view-knob').inert = isPad;
      $('keys-pad').hidden = !isPad;
      $('keys-knob').hidden = isPad;
      $('ok-name').textContent = isPad ? 'OK' : 'the knob';
    }
    choose = function (toPad) { pick(toPad ? pad : knob); };
    $('pick-pad').addEventListener('click', function (e) { pick(pad); if (e.detail) e.currentTarget.blur(); });
    $('pick-knob').addEventListener('click', function (e) { pick(knob); if (e.detail) e.currentTarget.blur(); });

    var net = $('b-net');
    net.addEventListener('click', function (e) {
      netOn = !netOn;
      net.setAttribute('aria-pressed', netOn ? 'true' : 'false');
      net.textContent = netOn ? 'Wi-Fi: on' : 'Wi-Fi: off';
      if (x) x.sim_net(netOn ? 1 : 0);
      if (e.detail) net.blur();
    });
    $('b-reset').addEventListener('click', function (e) { letGo(); start(); if (e.detail) e.currentTarget.blur(); });

    // The knob, on the wheel. A notch of a mouse wheel is one step; a trackpad sends
    // many small moves, which are added up until they make one.
    var turned = 0;
    function wheel(e) {
      if (e.ctrlKey) return;                       // zooming the page
      e.preventDefault();
      turned += e.deltaMode ? e.deltaY * 40 : e.deltaY;
      if (Math.abs(turned) < 40) return;
      send(turned > 0 ? EV.cw : EV.ccw);
      turned = 0;
    }
    $('bezel').addEventListener('wheel', wheel, { passive: false });
    $('k-select').addEventListener('wheel', wheel, { passive: false });

    // The keyboard, while the simulator is on the screen.
    var KEYS = {
      ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
      Backspace: 'back', Escape: 'back', Enter: 'ok', ' ': 'ok', h: 'home', H: 'home'
    };
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var c = KEYS[e.key] && now[KEYS[e.key]];
      if (!c) return;
      var on = e.target && e.target.closest ? e.target.closest('a, button, input, textarea, select, summary') : null;
      if (on && KEYS[e.key] === 'ok') {
        // Reached with Tab: Enter is that button's, and a hold of it is a hold.
        c = controls.filter(function (k) { return k.el === on; })[0];
        if (!c) return;
      } else if (on && !unit.contains(on)) return;
      var r = unit.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      e.preventDefault();
      if (e.repeat || held[e.code]) return;
      held[e.code] = c;
      c.press();
    });
    window.addEventListener('keyup', function (e) {
      if (!held[e.code]) return;
      e.preventDefault();                          // or a focused button takes the space bar as a click too
      held[e.code].release(); delete held[e.code];
    });
    window.addEventListener('blur', letGo);
  }

  // ---- start ---------------------------------------------------------------------

  var bytes = null;

  function start() {
    lastGen = -1; lastPanel = -1; lastTs = 0; carry = 0;
    statusEl.textContent = 'Loading';
    var go = bytes ? Promise.resolve() : fetch(new URL(WASM, document.baseURI)).then(function (r) {
      if (!r.ok) throw new Error('Could not load the simulator (' + r.status + ').');
      return r.arrayBuffer();
    }).then(function (b) { bytes = b; });
    go.then(function () { return WebAssembly.instantiate(bytes, {}); }).then(function (r) {
      var m = r.instance.exports;
      m._initialize();
      if (!fit(m)) {
        build = null; broken = true;
        showBuild();
        return start();
      }
      // The visitor's local time as seconds, so the status bar shows their clock.
      var now = new Date();
      var local = Math.floor(now.getTime() / 1000) - now.getTimezoneOffset() * 60;
      if (!m.sim_init(local)) throw new Error('The software refused to start.');
      if (!netOn) m.sim_net(0);
      x = m;
      var p = m.sim_build(), s = '', mem = new Uint8Array(m.memory.buffer);
      while (mem[p]) s += String.fromCharCode(mem[p++]);
      stampEl.textContent = s;
      statusEl.textContent = '';
      errEl.hidden = true;
      if (!raf) raf = requestAnimationFrame(frame);
    }).catch(function (e) { fail(String(e && e.message || e)); });
  }

  if (typeof WebAssembly !== 'object') {
    fail('This browser has no WebAssembly.');
    return;
  }
  wireButtons();
  readBuild();
  showBuild();
  addEventListener('hashchange', function () {
    if (location.hash && location.hash.indexOf('=') < 0) {      // "Skip to content" and the like: the build stays in the address
      if (build) history.replaceState(null, '', rules.toLink(build.choice));
      return;
    }
    letGo();
    readBuild();
    showBuild();
    start();
  });
  function sizes() { screens.forEach(size); }
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(sizes);
    screens.forEach(function (s) { ro.observe(s.el); });
  } else window.addEventListener('resize', sizes);
  sizes();
  start();
})();
