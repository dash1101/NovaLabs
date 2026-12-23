// The Phylax D1 simulator.
//
// sim/phylaxd1-sim.wasm is the Phylax D1 package for RPCortex v2, compiled to
// WebAssembly from the same C++ the device runs (RPCortex-v2/os/host/sim_wasm.cpp,
// built with build_sim.sh). This file is only the glass around it: it hands the
// module the time and the key presses, and draws the panel's memory to a canvas.
//
// Nothing here draws the interface. The module owns every pixel; if a screen looks
// wrong, the bug is in the device's code and this page is showing it faithfully.
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var unit = $('sim');
  var WASM = unit.getAttribute('data-model');     // build.py adds the file's version to it

  var canvas = $('oled');
  var ctx = canvas.getContext('2d');
  var bezel = $('bezel'), statusEl = $('status'), errEl = $('err'), stampEl = $('stamp');
  var img = ctx.createImageData(128, 64);

  // The gestures, as the module numbers them (nova::Event).
  var EV = { cw: 1, ccw: 2, select: 3, back: 4, home: 5, selectHold: 6, homeHold: 7 };
  var HOLD_MS = 600;       // the device's own threshold (HOLD_MS in novainput.h)
  var REPEAT_AFTER = 400, REPEAT_MS = 110;       // a turn button that is held keeps turning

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
  // row of its page.
  var ON = [214, 238, 255];

  function draw() {
    var fb = new Uint8Array(x.memory.buffer, x.sim_fb(), 1024);
    var d = img.data;
    for (var col = 0; col < 128; col++) {
      for (var row = 0; row < 64; row++) {
        var lit = (fb[(row >> 3) * 128 + col] >> (row & 7)) & 1;
        var o = (row * 128 + col) * 4;
        d[o] = lit ? ON[0] : 4;
        d[o + 1] = lit ? ON[1] : 8;
        d[o + 2] = lit ? ON[2] : 14;
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // Contrast, on/off and inversion are properties of the controller, not of the
  // picture, so they are applied to the glass and not baked into the pixels.
  function applyPanel(p) {
    var on = p & 1, inv = (p >> 1) & 1, contrast = (p >> 8) & 255;
    canvas.style.opacity = on ? (0.5 + 0.5 * contrast / 255).toFixed(2) : '0';
    canvas.style.filter = inv ? 'invert(1)' : 'none';
    bezel.classList.toggle('off', !on);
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
    if (gen !== lastGen) { draw(); lastGen = gen; }
    if (panel !== lastPanel) { applyPanel(panel); lastPanel = panel; }
  }

  // ---- input ---------------------------------------------------------------------

  function send(ev) { if (x) x.sim_key(ev); }

  // One control: a tap, and for some a hold, which is sent instead of the tap the
  // way the device treats Select and Home. Turning repeats while it is held.
  function control(id, tap, hold, repeats) {
    var el = $(id), timer = 0, down = false, done = false;
    var c = {
      press: function () {
        if (down) return;
        down = true; done = false;
        el.classList.add('down');
        if (repeats) {
          send(tap); done = true;
          timer = setTimeout(function again() { send(tap); timer = setTimeout(again, REPEAT_MS); }, REPEAT_AFTER);
        } else if (hold) {
          timer = setTimeout(function () { done = true; send(hold); }, HOLD_MS);
        }
      },
      release: function (cancelled) {
        if (!down) return;
        down = false;
        clearTimeout(timer);
        el.classList.remove('down');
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
    // rather than the knob.
    el.addEventListener('mousedown', function (e) { e.preventDefault(); });
    // A long press on a phone opens a menu, which would cancel the hold.
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // Reached with Tab, or pressed by a screen reader: a click with no pointer.
    el.addEventListener('click', function (e) { if (e.detail === 0) send(tap); });
    return c;
  }

  function wireButtons() {
    var ccw = control('b-ccw', EV.ccw, 0, true);
    var cw = control('b-cw', EV.cw, 0, true);
    var back = control('b-back', EV.back);
    var select = control('b-select', EV.select, EV.selectHold);
    var home = control('b-home', EV.home, EV.homeHold);

    var net = $('b-net');
    net.addEventListener('click', function (e) {
      netOn = !netOn;
      net.setAttribute('aria-pressed', netOn ? 'true' : 'false');
      net.textContent = netOn ? 'Wi-Fi: on' : 'Wi-Fi: off';
      if (x) x.sim_net(netOn ? 1 : 0);
      if (e.detail) net.blur();
    });
    $('b-reset').addEventListener('click', function (e) { start(); if (e.detail) e.currentTarget.blur(); });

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
    bezel.addEventListener('wheel', wheel, { passive: false });
    $('b-select').addEventListener('wheel', wheel, { passive: false });

    // The keyboard, while the simulator is on the screen.
    var KEYS = {
      ArrowUp: ccw, ArrowLeft: ccw, ArrowDown: cw, ArrowRight: cw,
      Backspace: back, Escape: back, Enter: select, ' ': select, h: home, H: home
    };
    var held = {};                                 // physical key -> the control it holds
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var c = KEYS[e.key];
      if (!c) return;
      var on = e.target && e.target.closest ? e.target.closest('a, button, input, textarea, select, summary') : null;
      if (on && (c === select || !unit.contains(on))) return;       // that element's own key
      var r = unit.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      e.preventDefault();
      if (e.repeat || held[e.code]) return;
      held[e.code] = c;
      c.press();
    });
    window.addEventListener('keyup', function (e) {
      if (held[e.code]) { held[e.code].release(); delete held[e.code]; }
    });
    window.addEventListener('blur', function () {
      for (var k in held) held[k].release(true);
      held = {};
    });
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
  start();
})();
