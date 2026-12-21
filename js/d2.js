/* The Phylax D2 page, played like a short film as it scrolls.

   The opening: the drawing is a stack of layers (the board, the antennas, the body, the glass, the
   keys). On a wide screen the opening pins while it scrolls, the layers come together and the radios
   power on; on a phone the same thing plays once on load. The pointer tilts it a little.

   The tour: as each chapter reaches the reading line, the drawing lights that chapter's parts, a
   callout moves to them, and the screen crossfades to the matching app. Some chapters also play a
   scene tied to how far the chapter has scrolled: a key fob's signal, a LoRa message hopping home, an
   NFC card being read, satellites locking, the kill switch, the phone of the companion app. Those
   pieces live in two layers over the drawing (site/d2_art.py writes them): .nd-live holds the screens
   whose contents move, .nd-world the things around the device.

   Everything that moves is a transform or an opacity. Replay puts the drawing together again and
   replays the chapter's scene without scrolling. With reduced motion nothing moves or loops: each
   scene shows its finished state and the opening is shown assembled. */
(function () {
  var root = document.documentElement;
  root.classList.add('d2-js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = window.matchMedia('(max-width: 900px)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(q, a, b) { return clamp((q - a) / (b - a)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function inout(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function out(x) { return 1 - Math.pow(1 - x, 3); }
  function on(mq, fn) { if (mq.addEventListener) mq.addEventListener('change', fn); else mq.addListener(fn); }
  function showScreen(list, name) {
    list.forEach(function (s) {
      var v = s.getAttribute('data-s') === name;
      s.classList.toggle('on', v);
      s.setAttribute('opacity', v ? '1' : '0');
    });
  }
  // write only what changed: most frames change little
  function setT(el, v) { if (el && el._t !== v) { el._t = v; el.setAttribute('transform', v); } }
  function setO(el, v) { v = Math.round(v * 1000) / 1000; if (el && el._o !== v) { el._o = v; el.style.opacity = v; } }
  function setS(el, v) { if (el && el._s !== v) { el._s = v; el.style.transform = v; } }
  function setText(el, v) { if (el && el.textContent !== v) el.textContent = v; }
  function nums(s) { return (s || '').split(',').map(Number); }
  function restart(el, cls) { el.classList.remove(cls); el.getBoundingClientRect(); el.classList.add(cls); }

  // one animation frame for everything: scroll, resize, the pointer and the loops ask for it
  var jobs = [], queued = false;
  function request() { if (!queued) { queued = true; requestAnimationFrame(run); } }
  function run(now) {
    queued = false;
    var again = false;
    jobs.forEach(function (j) { if (j(now)) again = true; });
    if (again) request();
  }
  window.addEventListener('scroll', request, { passive: true });

  /* ---- the film: plays muted while it is on screen, never with reduced motion (it has controls) ---- */
  [].forEach.call(document.querySelectorAll('video.d2-video'), function (v) {
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !reduce.matches) { v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else if (!e.isIntersecting && !v.paused) v.pause();
      });
    }, { threshold: .4 }).observe(v);
  });

  /* ---- the opening (the layered drawing; the page opens on a render now, so this only runs if the
     drawing's d2-hero markers are put back in site/pages/d2.html) ---- */
  var hero = document.querySelector('.d2-hero-art');
  if (hero) (function () {
    var track = document.querySelector('.d2-open-track');
    var open = hero.closest('.d2-open');
    var stack = hero.querySelector('.ndh-stack');
    var L = {};
    [].forEach.call(hero.querySelectorAll('.ndh-l'), function (l) { L[l.getAttribute('data-l')] = l; });
    var shadow = hero.querySelector('.ndh-shadow');
    var off = hero.querySelector('.ndh-off');
    var bar = hero.querySelector('.nd-bootbar');
    var screens = [].slice.call(hero.querySelectorAll('.nd-scr'));
    var order = screens.map(function (s) { return s.getAttribute('data-s'); }).filter(function (n) { return n !== 'boot'; });
    var start = 0, span = 1, t0 = performance.now() + 250;
    var lastP = -1, lastTilt = '', powered = null, visible = true, hi = 0, cycle = 0, swept = false;
    var tilt = { x: 0, y: 0, tx: 0, ty: 0 };

    // where each layer waits before it comes in: y and depth, and the slice of progress it moves in
    var parts = { board: [4, -60, .04, .55], ant: [-15, 30, .34, .8], body: [0, 0, 0, .5], glass: [-5, 70, .14, .62],
                  keys: [-9, 125, .24, .7], fx: [0, 0, 0, 0] };

    function measure() {
      if (!track) return;
      // the opening sticks once the top of its track reaches the sticky offset under the nav
      start = track.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(open).top) || 0);
      span = Math.max(1, track.offsetHeight - open.offsetHeight);
    }
    function scrub() { return !reduce.matches && !narrow.matches && track && track.offsetHeight > open.offsetHeight + 40; }
    function progress(now) {
      if (reduce.matches) return 1;
      if (scrub()) return clamp((window.scrollY - start) / span / .88);
      return inout(clamp((now - t0) / 2600));
    }
    function power(p) {
      var v = p >= .9 ? 'on' : p >= .72 ? 'boot' : 'off';
      if (v === powered) return;
      powered = v;
      hero.classList.toggle('on', v === 'on');
      if (v === 'on') {
        showScreen(screens, order[hi]);
        startCycle();
        if (!swept && !reduce.matches) { swept = true; restart(hero, 'sweep-go'); }
      } else {
        clearInterval(cycle);
        showScreen(screens, 'boot');
      }
      setO(off, v === 'off' ? 1 : 0);
    }
    function apply(p, k) {
      var m = narrow.matches ? .6 : 1;
      Object.keys(parts).forEach(function (n) {
        var c = parts[n], l = out(seg(p, c[2], c[3]));
        var y = c[0] * m * (1 - l), z = c[1] * m * (1 - l);
        setS(L[n], l >= 1 ? '' : 'translate3d(0,' + y.toFixed(2) + '%,' + z.toFixed(1) + 'px)');
      });
      setO(L.board, 1 - seg(p, .42, .6));
      var e = inout(seg(p, 0, .78));
      var rx = lerp(narrow.matches ? 16 : 26, 0, e) + tilt.y * 5, rz = lerp(narrow.matches ? -4 : -7, 0, e), ry = tilt.x * 7;
      var sc = lerp(.92, 1, e);
      var v = (Math.abs(rx) + Math.abs(ry) + Math.abs(rz) < .02 && sc > .9999) ? '' :
        'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
      setS(stack, v);
      setO(shadow, lerp(.25, 1, e));
      if (bar) setS(bar, 'scaleX(' + seg(p, .74, .88).toFixed(3) + ')');
      power(p);
    }
    function tick() {
      if (reduce.matches || !visible || document.hidden || powered !== 'on') return;
      hi = (hi + 1) % order.length;
      showScreen(screens, order[hi]);
    }
    function startCycle() { clearInterval(cycle); if (!reduce.matches) cycle = setInterval(tick, 3200); }

    jobs.push(function (now) {
      if (!visible && lastP === 1) return false;
      var p = progress(now);
      tilt.x += (tilt.tx - tilt.x) * .08; tilt.y += (tilt.ty - tilt.y) * .08;
      if (Math.abs(tilt.tx - tilt.x) < .002) tilt.x = tilt.tx;
      if (Math.abs(tilt.ty - tilt.y) < .002) tilt.y = tilt.ty;
      var tk = tilt.x.toFixed(3) + ',' + tilt.y.toFixed(3);
      if (p !== lastP || tk !== lastTilt) { apply(p, tk); lastP = p; lastTilt = tk; }
      var moving = tilt.x !== tilt.tx || tilt.y !== tilt.ty;
      return moving || (!scrub() && !reduce.matches && p < 1);
    });

    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) {
      visible = e[0].isIntersecting;
      hero.classList.toggle('seen', visible);
    }).observe(hero);

    // a gentle tilt toward the pointer, on a mouse only
    open.addEventListener('pointermove', function (ev) {
      if (!fine.matches || reduce.matches) return;
      var r = stack.getBoundingClientRect();
      tilt.tx = clamp((ev.clientX - r.left) / r.width) * 2 - 1;
      tilt.ty = -(clamp((ev.clientY - r.top) / r.height) * 2 - 1);
      request();
    });
    open.addEventListener('pointerleave', function () { tilt.tx = 0; tilt.ty = 0; request(); });

    measure();
    window.addEventListener('resize', function () { measure(); lastP = -1; request(); });
    on(reduce, function () { lastP = -1; powered = null; request(); });
    on(narrow, function () { measure(); lastP = -1; request(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); request(); });
    request();
  })();

  /* ---- the tour ---- */
  var tour = document.querySelector('.tour');
  if (!tour || !('IntersectionObserver' in window)) return;
  var stage = tour.querySelector('.stage');
  var svg = stage.querySelector('.nd-svg');
  var cam = stage.querySelector('.nd-cam');
  var live = stage.querySelector('.nd-live');
  var world = stage.querySelector('.nd-world');
  var glows = [].slice.call(stage.querySelectorAll('.nd-glow span'));
  var device = svg.querySelector('.nd-device');
  var parts = [].slice.call(device.querySelectorAll('.nd-part[data-k]'));
  var screens = [].slice.call(svg.querySelectorAll('.nd-scr'));
  var chapters = [].slice.call(tour.querySelectorAll('.chapter'));
  var rail = [].slice.call(document.querySelectorAll('.d2-rail a'));
  var railNav = document.querySelector('.d2-rail');
  var capN = stage.querySelector('.stage-n'), capT = stage.querySelector('.stage-t');
  var call = stage.querySelector('.nd-call'), ring = call.querySelector('.nd-ring');
  var tip = call.querySelector('.nd-tip'), tipT = call.querySelector('.nd-tip-t');
  var current = null, scene = null, vb = [], tops = [], heights = [], stageVisible = true;
  var replayAt = -1, replayFrom = 0;

  function lv(name) { return live && live.querySelector('.lv[data-lv="' + name + '"]'); }
  function sc(name) { return world && world.querySelector('.sc[data-sc="' + name + '"]'); }
  function fitOf(el) { return nums(el.getAttribute(narrow.matches ? 'data-fit-n' : 'data-fit-w')); }
  function applyFit(el) {
    var f = fitOf(el);
    setT(el, 'translate(' + f[0] + ' ' + f[1] + ') scale(' + f[2] + ')');
    return f;
  }
  function through(f, p) { return [f[0] + f[2] * p[0], f[1] + f[2] * p[1]]; }
  function quad(a, c, b, t) {
    var u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  }
  function bend(a, b, h) { return [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - h]; }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* the scenes: each knows its pieces, lays them out for the frame, and draws itself at progress q */
  var S = {};

  function menuScene(name, pressName) {
    var g = lv(name === 'dpad' ? 'menu' : name), frames = g ? [].slice.call(g.querySelectorAll('.lv-f')) : [];
    var w = pressName && sc(pressName), idx = -1;
    return {
      lv: g, sc: w, still: .3,
      render: function (q) {
        var i = Math.min(frames.length - 1, Math.floor(seg(q, .06, .8) * frames.length));
        if (i === idx) return;
        var first = idx < 0;
        idx = i;
        frames.forEach(function (f, k) {
          setO(f, k === i ? 1 : 0);
          setS(f, 'translateX(' + (k === i ? 0 : k < i ? -18 : 18) + 'px)');
        });
        if (w && !first && !reduce.matches) restart(w, 'tap');
      },
      leave: function () { idx = -1; }
    };
  }
  S.menu = menuScene('menu');
  S.dpad = menuScene('dpad', 'dpad');

  S.pcap = (function () {
    var g = lv('pcap'), bars = g ? [].slice.call(g.querySelectorAll('.lv-bar')) : [], count = g && g.querySelector('.lv-count');
    return {
      lv: g,
      render: function (q) {
        bars.forEach(function (b, i) {
          var h = out(seg(q, .04 + i * .011, .3 + i * .011));
          setS(b, 'scaleY(' + Math.max(.02, h).toFixed(3) + ')');
        });
        setText(count, fmt(Math.round(12480 * out(seg(q, .04, .72)))));
      }
    };
  })();

  S.subghz = (function () {
    var g = lv('subghz'), w = sc('subghz');
    var fob = w.querySelector('.w-fob'), fit = w.querySelector('.w-fit'), clip = g.querySelector('.lv-wclip');
    var head = g.querySelector('.lv-head'), rssi = g.querySelector('.lv-rssi');
    return {
      lv: g, sc: w,
      layout: function () {
        applyFit(fit);
        w.style.setProperty('--d', w.getAttribute(narrow.matches ? 'data-d-n' : 'data-d-w') + 'px');
      },
      render: function (q) {
        var e = out(seg(q, 0, .24));
        setT(fob, 'translate(' + (24 * (1 - e)).toFixed(2) + ' 0)');
        setO(fob, e);
        w.classList.toggle('press', q > .26 && q < .42);
        w.classList.toggle('go', q > .27);
        var r = seg(q, .3, .78);
        setT(clip, 'translate(16 0) scale(' + r.toFixed(3) + ' 1) translate(-16 0)');
        setT(head, 'translate(' + (288 * r).toFixed(1) + ' 0)');
        setO(head, r > 0 && r < 1 ? 1 : 0);
        setText(rssi, Math.round(lerp(-91, -48, out(seg(q, .3, .55)))) + ' dBm');
      }
    };
  })();

  S.lora = (function () {
    var g = lv('lora'), w = sc('lora'), fit = w.querySelector('.w-fit'), pkt = w.querySelector('.w-pkt');
    var trail = w.querySelector('.w-trail'), arrive = w.querySelector('.w-arrive'), msg = g.querySelector('.lv-msg');
    var a, b, c, ca, cb;
    return {
      lv: g, sc: w,
      layout: function () {
        var f = applyFit(fit);
        a = through(f, nums(w.getAttribute('data-p0')));
        b = through(f, nums(w.getAttribute('data-p1')));
        c = nums(w.getAttribute(narrow.matches ? 'data-p2-n' : 'data-p2-w'));
        ca = bend(a, b, 6); cb = bend(b, c, narrow.matches ? 5 : 9);
        trail.setAttribute('d', 'M' + a + 'Q' + ca + ' ' + b + 'Q' + cb + ' ' + c);
        arrive.setAttribute('cx', c[0]); arrive.setAttribute('cy', c[1]);
      },
      render: function (q) {
        var t = seg(q, .14, .6), p;
        if (t < .45) p = quad(a, ca, b, out(t / .45));
        else if (t < .55) p = b;
        else p = quad(b, cb, c, inout((t - .55) / .45));
        setT(pkt, 'translate(' + p[0].toFixed(2) + ' ' + p[1].toFixed(2) + ')');
        setO(pkt, t > 0 && t < 1 ? 1 : 0);
        setO(trail, .5 * seg(q, .04, .16));
        w.classList.toggle('arr', t >= 1);
        var e = out(seg(q, .6, .72));
        setT(msg, 'translate(0 ' + (12 * (1 - e)).toFixed(2) + ')');
        setO(msg, e);
      }
    };
  })();

  S.nfc = (function () {
    var g = lv('nfc'), w = sc('nfc'), fit = w.querySelector('.w-fit'), card = w.querySelector('.w-card');
    var ok = g.querySelector('.lv-ok'), wait = g.querySelector('.lv-wait');
    var type = g.querySelector('.lv-type'), uid = g.querySelector('.lv-uid');
    var bytes = (uid.textContent || '').split(' '), typeText = type.textContent;
    return {
      lv: g, sc: w,
      layout: function () { applyFit(fit); },
      render: function (q) {
        var e = out(seg(q, 0, .34));
        setT(card, 'translate(' + (56 * (1 - e)).toFixed(2) + ' ' + (-20 * (1 - e)).toFixed(2) + ') rotate(' + lerp(14, -6, e).toFixed(2) + ')');
        setO(card, seg(q, 0, .12));
        w.classList.toggle('go', q > .3);
        var r = seg(q, .36, .62);
        setO(ok, r >= 1 ? 1 : 0);
        setO(wait, r >= 1 ? 0 : 1);
        setText(type, r > .15 ? typeText : '');
        setText(uid, bytes.slice(0, Math.ceil(r * bytes.length)).join(' '));
      }
    };
  })();

  S.gps = (function () {
    var g = lv('gps'), w = sc('gps');
    var sats = [].slice.call(w.querySelectorAll('.w-sat')), beams = [].slice.call(w.querySelectorAll('.w-beam'));
    var locks = [].slice.call(w.querySelectorAll('.w-lock')), dots = [].slice.call(g.querySelectorAll('.lv-sat'));
    var fix = g.querySelector('.lv-fix'), count = g.querySelector('.lv-n'), to = nums(w.getAttribute('data-to'));
    return {
      lv: g, sc: w,
      layout: function () {
        sats.forEach(function (s, i) {
          var v = nums(s.getAttribute(narrow.matches ? 'data-n' : 'data-w'));
          setT(s, 'translate(' + v[0] + ' ' + v[1] + ') rotate(' + v[2] + ') scale(' + v[3] + ')');
          [beams[i], locks[i]].forEach(function (l) {
            l.setAttribute('x1', v[0]); l.setAttribute('y1', v[1]); l.setAttribute('x2', to[0]); l.setAttribute('y2', to[1]);
          });
        });
      },
      render: function (q) {
        sats.forEach(function (s, i) {
          var th = .1 + .14 * i, l = seg(q, th, th + .07);
          setO(locks[i], l);
          setO(beams[i], .55 * (1 - l) + .12);
          setO(s.querySelector('.w-sled'), l);
        });
        var n = 0;
        dots.forEach(function (d, i) {
          var v = seg(q, .08 + i * .06, .13 + i * .06);
          if (v > 0) n++;
          setO(d, v);
        });
        setText(count, n + ' in view');
        var f = q < .3 ? ['No fix', '#fcc44a'] : q < .56 ? ['2D', '#5b9bff'] : ['3D', '#3ddc97'];
        setText(fix, f[0]);
        if (fix.getAttribute('fill') !== f[1]) fix.setAttribute('fill', f[1]);
      }
    };
  })();

  S.kill = (function () {
    var w = sc('kill'), fit = w.querySelector('.w-fit'), killed = null;
    return {
      sc: w,
      layout: function () { applyFit(fit); },
      render: function (q) {
        var k = q > .42;
        if (k === killed) return;
        killed = k;
        stage.classList.toggle('killed', k);
        w.classList.toggle('killed', k);
        showScreen(screens, k ? 'killed' : 'subghz');
      },
      leave: function () { killed = null; stage.classList.remove('killed'); w.classList.remove('killed'); }
    };
  })();

  S.store = (function () {
    var g = lv('store'), cur = g.querySelector('.lv-cur'), prog = g.querySelector('.lv-prog');
    var inst = g.querySelector('.lv-inst'), done = g.querySelector('.lv-done'), rows = [0, 36, 88, 124];
    return {
      lv: g,
      render: function (q) {
        var i = Math.min(3, Math.floor(seg(q, .04, .56) * 4));
        setS(cur, 'translateY(' + rows[i] + 'px)');
        var p = seg(q, .58, .84);
        setT(prog, 'translate(48 0) scale(' + p.toFixed(3) + ' 1) translate(-48 0)');
        setO(prog, p >= 1 ? 0 : 1);
        setO(inst, p >= 1 ? 0 : 1);
        setO(done, p >= 1 ? 1 : 0);
      }
    };
  })();

  S.link = (function () {
    var w = sc('link'), phone = w.querySelector('.w-phone'), path = w.querySelector('.w-link');
    var clipR = w.querySelector('.w-linkclip'), lockP = w.querySelector('.w-lockp'), lockB = w.querySelector('.w-lockb');
    var pks = [].slice.call(w.querySelectorAll('.w-pk'));
    var L = null, f = 0, reveal = 0, raf = false;
    function layout() {
      var n = narrow.matches;
      // where the device goes (its origin and scale) and where the phone stands, in the drawing's units
      var d = n ? [-2, 13, .6] : [-4, -3.5, .6], ph = n ? [87, -15, .5] : [84, -24, .68];
      var a = [d[0] + d[2] * 118, d[1] + d[2] * 30], b = [ph[0] - .8, ph[1] + 108 * ph[2] * .5];
      var c = bend(a, b, n ? 6 : 10);
      path.setAttribute('d', 'M' + a + 'Q' + c + ' ' + b);
      clipR.setAttribute('x', a[0] - 1);
      L = { d: d, ph: ph, a: a, b: b, c: c, m: quad(a, c, b, .5), n: n };
      setT(lockP, 'translate(' + L.m[0].toFixed(2) + ' ' + L.m[1].toFixed(2) + ') scale(' + (n ? .6 : .85) + ')');
    }
    function camera(k) {
      var d = L.d, x = vb[0], y = vb[1];
      var tx = (d[0] - x * (1 - d[2])) / vb[2] * 100 * k, ty = (d[1] - y * (1 - d[2])) / vb[3] * 100 * k;
      setS(cam, k <= 0 ? '' : 'translate(' + tx.toFixed(3) + '%,' + ty.toFixed(3) + '%) scale(' + lerp(1, d[2], k).toFixed(4) + ')');
    }
    function packets(now) {
      pks.forEach(function (p, i) {
        var ph = ((now || 0) / 2400 + i / 3) % 1, t = i % 2 ? 1 - ph : ph;
        if (reduce.matches) { t = [.3, .7, .5][i]; ph = .5; }
        var pt = quad(L.a, L.c, L.b, t);
        setT(p, 'translate(' + pt[0].toFixed(2) + ' ' + pt[1].toFixed(2) + ')');
        setO(p, reveal >= 1 ? Math.sin(Math.PI * ph) : 0);
      });
    }
    // packets keep moving while the link is up and in view, and stop otherwise
    jobs.push(function (now) {
      if (!raf || !L) return false;
      packets(now);
      return raf;
    });
    return {
      sc: w, still: .5,
      layout: function () { layout(); camera(f); },
      render: function (q) {
        f = inout(seg(q, 0, .2)) * (1 - inout(seg(q, .84, 1)));
        camera(f);
        var n = L.n;
        setT(phone, 'translate(' + (L.ph[0] + (n ? 0 : 58 * (1 - f))).toFixed(2) + ' ' + (L.ph[1] + (n ? 50 * (1 - f) : 0)).toFixed(2) +
          ') scale(' + L.ph[2] + ')');
        setO(phone, seg(f, 0, .5));
        reveal = seg(q, .18, .38) * (1 - seg(q, .78, .86));
        setT(clipR, 'translate(' + L.a[0] + ' 0) scale(' + reveal.toFixed(3) + ' 1) translate(' + (-L.a[0]) + ' 0)');
        var s = out(seg(q, .3, .42)) * (1 - seg(q, .78, .84));
        setO(lockB, s);
        setT(lockB, 'scale(' + lerp(.6, 1, s).toFixed(3) + ')');
        var want = reveal >= 1 && !reduce.matches && stageVisible;
        if (want && !raf) { raf = true; request(); }
        raf = want;
        if (!want) packets(0);
      },
      leave: function () { raf = false; f = 0; camera(0); }
    };
  })();

  S.ptt = { lv: lv('ptt') };

  S.boot = (function () {
    var g = lv('boot'), bar = g.querySelector('.lv-boot'), swept = false;
    return {
      lv: g,
      render: function (q) {
        setT(bar, 'translate(100 0) scale(' + seg(q, .05, .44).toFixed(3) + ' 1) translate(-100 0)');
        setO(g, 1 - seg(q, .5, .54));
        if (q > .62 && !swept) { swept = true; if (!reduce.matches) restart(live, 'sweep-go'); }
        if (q < .5) swept = false;
      },
      leave: function () { g.style.opacity = ''; g._o = undefined; swept = false; }
    };
  })();

  function setScene(name) {
    var next = (name && S[name]) || null;
    if (next === scene) return;
    if (scene) {
      if (scene.lv) scene.lv.classList.remove('on');
      if (scene.sc) scene.sc.classList.remove('on');
      if (scene.leave) scene.leave();
    }
    scene = next;
    if (!scene) return;
    if (scene.layout) scene.layout();
    if (scene.lv) scene.lv.classList.add('on');
    if (scene.sc) scene.sc.classList.add('on');
  }

  // phones get a tighter frame: less antenna, more screen
  function frame() {
    var v = svg.getAttribute(narrow.matches ? 'data-vb-narrow' : 'data-vb');
    [svg, live, world].forEach(function (s) { if (s) s.setAttribute('viewBox', v); });
    vb = v.split(/\s+/).map(Number);
    stage.classList.toggle('narrow', narrow.matches);
    if (scene && scene.layout) scene.layout();
    if (current) place(current);
  }

  // the callout: a ring round the lit parts and a label beside it, in % of the drawing
  function place(ch) {
    var label = ch.getAttribute('data-call');
    var keys = (ch.getAttribute('data-ring') || ch.getAttribute('data-parts') || '').split(/\s+/);
    var lit = parts.filter(function (p) { return p.classList.contains('on') && keys.indexOf(p.getAttribute('data-k')) >= 0; });
    if (!stage.classList.contains('xray')) {
      lit = lit.filter(function (p) { return !p.closest('.nd-inside'); });
      var front = lit.filter(function (p) { return p.closest('.nd-front'); });
      if (front.length) lit = front;      // the D-pad and keys, not the power button on the far side
    }
    else {
      var inner = lit.filter(function (p) { return p.closest('.nd-inside'); });
      if (inner.length) lit = inner;
    }
    if (!label || !lit.length) { call.classList.remove('show'); return; }
    // parts far apart (the NFC coil behind the screen and its chip by the D-pad) would make the
    // ring a frame round the whole device: ring the smallest one instead
    if (lit.length > 1) {
      var bx = lit.map(function (p) { return p.getBBox(); });
      var l = Math.min.apply(null, bx.map(function (b) { return b.x; }));
      var r = Math.max.apply(null, bx.map(function (b) { return b.x + b.width; }));
      if (r - l > vb[2] * .45) {
        var k = 0;
        bx.forEach(function (b, i) { if (b.width * b.height < bx[k].width * bx[k].height) k = i; });
        lit = [lit[k]];
      }
    }
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    lit.forEach(function (p) {
      var b = p.getBBox();
      if (!b.width && !b.height) return;
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
    });
    if (!isFinite(x0)) { call.classList.remove('show'); return; }
    var pad = 1.6;
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    // keep the ring inside the frame (the antennas run off the top on phones)
    x0 = Math.max(x0, vb[0] + .5); y0 = Math.max(y0, vb[1] + .5);
    x1 = Math.min(x1, vb[0] + vb[2] - .5); y1 = Math.min(y1, vb[1] + vb[3] - .5);
    function px(x) { return ((x - vb[0]) / vb[2] * 100).toFixed(2) + '%'; }
    function py(y) { return ((y - vb[1]) / vb[3] * 100).toFixed(2) + '%'; }
    ring.style.left = px(x0); ring.style.top = py(y0);
    ring.style.width = ((x1 - x0) / vb[2] * 100).toFixed(2) + '%';
    ring.style.height = ((y1 - y0) / vb[3] * 100).toFixed(2) + '%';
    tipT.textContent = label;
    // the label goes above the ring if there is room, otherwise below; centred, kept in frame
    var cx = (x0 + x1) / 2;
    var above = (y0 - vb[1]) / vb[3] > 0.14;
    tip.classList.toggle('below', !above);
    tip.style.top = above ? py(y0) : py(y1);
    var fx = (cx - vb[0]) / vb[2];
    tip.style.left = (fx * 100).toFixed(2) + '%';
    tip.style.setProperty('--shift', fx < .22 ? '-12%' : fx > .78 ? '-88%' : '-50%');
    call.classList.add('show');
  }

  function show(ch) {
    if (ch === current) return;
    current = ch;
    var want = (ch.getAttribute('data-parts') || '').split(/\s+/).filter(Boolean);
    parts.forEach(function (p) { p.classList.toggle('on', want.indexOf(p.getAttribute('data-k')) >= 0); });
    chapters.forEach(function (c) { c.classList.toggle('active', c === ch); });
    stage.classList.toggle('lit', want.length > 0);
    stage.classList.toggle('xray', ch.hasAttribute('data-xray'));
    if (ch.hasAttribute('data-kill')) stage.setAttribute('data-kill', ''); else stage.removeAttribute('data-kill');
    var n = ch.getAttribute('data-i');
    rail.forEach(function (a) {
      var i = a.getAttribute('data-i');
      a.classList.toggle('on', i === n);
      a.classList.toggle('done', i < n);
    });
    capN.textContent = n;
    capT.textContent = ch.getAttribute('data-title') || '';
    var tone = ch.getAttribute('data-tone') || 'blue';
    glows.forEach(function (g) { g.classList.toggle('on', g.getAttribute('data-tone') === tone); });

    showScreen(screens, ch.getAttribute('data-s') || 'home');
    setScene(ch.getAttribute('data-scene'));
    if (n === '00' && !reduce.matches) restart(live, 'sweep-go');
    place(ch);
    draw(performance.now(), true);
  }

  // how far the current chapter has crossed the reading line, from cached positions
  function measure() {
    tops = chapters.map(function (c) { return c.getBoundingClientRect().top + window.scrollY; });
    heights = chapters.map(function (c) { return c.offsetHeight; });
  }
  function progress(ch) {
    var i = chapters.indexOf(ch);
    if (i < 0 || !heights[i]) return 0;
    var line = window.innerHeight * (narrow.matches ? .66 : .5);
    return clamp((window.scrollY + line - tops[i]) / heights[i]);
  }
  var lastQ = -1;
  function draw(now, force) {
    if (!scene || !scene.render || !current) return false;
    var q;
    if (reduce.matches) q = scene.still != null ? scene.still : 1;
    else {
      q = progress(current);
      if (replayAt >= 0) {
        var k = (now - replayAt) / 2200;
        if (k >= 1.3) replayAt = -1;
        else {
          var top = Math.max(replayFrom, .72);
          q = k < 1 ? top * inout(clamp(k)) : lerp(top, q, inout(clamp((k - 1) / .3)));
        }
      }
    }
    if (!force && q === lastQ) return replayAt >= 0;
    lastQ = q;
    scene.render(q);
    return replayAt >= 0;
  }
  jobs.push(function (now) { return draw(now, false); });

  // which chapter is on the reading line: mid-screen on a wide screen, below the pinned
  // drawing on a phone
  var io = null;
  function watch() {
    if (io) io.disconnect();
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) show(e.target); });
    }, { rootMargin: narrow.matches ? '-62% 0px -30% 0px' : '-45% 0px -45% 0px' });
    chapters.forEach(function (c) { io.observe(c); });
  }
  measure();
  frame();
  watch();
  show(chapters[0]);
  on(narrow, function () { frame(); watch(); measure(); lastQ = -1; request(); });
  on(reduce, function () { lastQ = -1; request(); });
  window.addEventListener('resize', function () { measure(); lastQ = -1; request(); });
  if (window.ResizeObserver) new ResizeObserver(function () { measure(); request(); }).observe(tour);

  new IntersectionObserver(function (e) {
    stageVisible = e[0].isIntersecting;
    stage.classList.toggle('seen', stageVisible);
    lastQ = -1; request();
  }).observe(stage);

  if (railNav) new IntersectionObserver(function (e) {
    railNav.classList.toggle('show', e[0].isIntersecting);
  }, { rootMargin: '-40% 0px -40% 0px' }).observe(tour);

  // Replay: the drawing puts itself together again and the chapter's scene plays again from the
  // start, up to where the page is. The page stays where it is.
  var replay = stage.querySelector('.replay'), assembleTimer = 0;
  if (replay) replay.addEventListener('click', function () {
    var ch = current || chapters[0];
    if (!reduce.matches) {
      clearTimeout(assembleTimer);
      stage.classList.remove('assemble');
      void stage.offsetWidth;            // restart the animations
      stage.classList.add('assemble');
      assembleTimer = setTimeout(function () { stage.classList.remove('assemble'); }, 2600);
      replayFrom = progress(ch);
      replayAt = performance.now();
    }
    current = null;
    show(ch);
    request();
  });

  // card entrances where scroll-driven animations are missing
  if (!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()')) && !reduce.matches) {
    root.classList.add('reveal-js');
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io2.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    [].forEach.call(document.querySelectorAll('.reveal'), function (el) { io2.observe(el); });
  }
})();
