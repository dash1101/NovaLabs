/* The Nova D2 page.
   The opening picture: the device puts itself together, then its screen moves slowly through a
   few apps. The tour: as each chapter reaches the reading line, the drawing lights that chapter's
   parts, a callout moves to them, and the screen crossfades to the matching app.
   The drawing is concept art from nd_art.py, written in by site/d2_art.py.
   Replay puts the drawing together again and reruns the chapter on screen, without scrolling.
   With reduced motion nothing moves or cycles; the highlights and screens still change. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = window.matchMedia('(max-width: 900px)');
  function later(list, fn, ms) { list.push(setTimeout(fn, reduce.matches ? 0 : ms)); }
  function showScreen(list, name) {
    list.forEach(function (s) {
      var on = s.getAttribute('data-s') === name;
      s.classList.toggle('on', on);
      s.setAttribute('opacity', on ? '1' : '0');
    });
  }

  /* ---- the opening picture ---- */
  var hero = document.querySelector('.d2-hero-art');
  if (hero) {
    var hScreens = [].slice.call(hero.querySelectorAll('.nd-scr'));
    var order = hScreens.map(function (s) { return s.getAttribute('data-s'); });
    var hi = 0, cycle = 0, heroVisible = true;
    if (!reduce.matches) {
      hero.classList.add('assemble');
      setTimeout(function () { hero.classList.remove('assemble'); }, 2600);
    }
    var tick = function () {
      if (reduce.matches || !heroVisible || document.hidden) return;
      hi = (hi + 1) % order.length;
      showScreen(hScreens, order[hi]);
    };
    var startCycle = function () { clearInterval(cycle); if (!reduce.matches) cycle = setInterval(tick, 3200); };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { heroVisible = e[0].isIntersecting; }).observe(hero);
    }
    setTimeout(startCycle, 2200);
  }

  /* ---- the tour ---- */
  var tour = document.querySelector('.tour');
  if (!tour || !('IntersectionObserver' in window)) return;
  var stage = tour.querySelector('.stage');
  var svg = stage.querySelector('.nd-svg');
  var parts = [].slice.call(svg.querySelectorAll('.nd-part[data-k]'));
  var screens = [].slice.call(svg.querySelectorAll('.nd-scr'));
  var chapters = [].slice.call(tour.querySelectorAll('.chapter'));
  var rail = [].slice.call(document.querySelectorAll('.d2-rail a'));
  var railNav = document.querySelector('.d2-rail');
  var capN = stage.querySelector('.stage-n'), capT = stage.querySelector('.stage-t');
  var call = stage.querySelector('.nd-call'), ring = call.querySelector('.nd-ring');
  var tip = call.querySelector('.nd-tip'), tipT = call.querySelector('.nd-tip-t');
  var current = null, timers = [];
  var vb = [];

  // phones get a tighter frame: less antenna, more screen
  function frame() {
    var v = svg.getAttribute(narrow.matches ? 'data-vb-narrow' : 'data-vb');
    svg.setAttribute('viewBox', v);
    vb = v.split(/\s+/).map(Number);
    if (current) place(current);
  }

  // the callout: a ring round the lit parts and a label beside it, in % of the drawing
  function place(ch) {
    var label = ch.getAttribute('data-call');
    var keys = (ch.getAttribute('data-ring') || ch.getAttribute('data-parts') || '').split(/\s+/);
    var on = parts.filter(function (p) { return p.classList.contains('on') && keys.indexOf(p.getAttribute('data-k')) >= 0; });
    if (!stage.classList.contains('xray')) {
      on = on.filter(function (p) { return !p.closest('.nd-inside'); });
      var front = on.filter(function (p) { return p.closest('.nd-front'); });
      if (front.length) on = front;      // the D-pad and keys, not the power button on the far side
    }
    else {
      var inner = on.filter(function (p) { return p.closest('.nd-inside'); });
      if (inner.length) on = inner;
    }
    if (!label || !on.length) { call.classList.remove('show'); return; }
    // parts far apart (the NFC coil behind the screen and its chip by the D-pad) would make the
    // ring a frame round the whole device: ring the smallest one instead
    if (on.length > 1) {
      var bx = on.map(function (p) { return p.getBBox(); });
      var l = Math.min.apply(null, bx.map(function (b) { return b.x; }));
      var r = Math.max.apply(null, bx.map(function (b) { return b.x + b.width; }));
      if (r - l > vb[2] * .45) {
        var k = 0;
        bx.forEach(function (b, i) { if (b.width * b.height < bx[k].width * bx[k].height) k = i; });
        on = [on[k]];
      }
    }
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    on.forEach(function (p) {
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
    timers.forEach(clearTimeout); timers = [];
    var want = (ch.getAttribute('data-parts') || '').split(/\s+/).filter(Boolean);
    parts.forEach(function (p) { p.classList.toggle('on', want.indexOf(p.getAttribute('data-k')) >= 0); });
    chapters.forEach(function (c) { c.classList.toggle('active', c === ch); });
    stage.classList.toggle('lit', want.length > 0);
    stage.classList.toggle('xray', ch.hasAttribute('data-xray'));
    stage.classList.remove('killed', 'booting');
    var n = ch.getAttribute('data-i');
    rail.forEach(function (a) {
      var i = a.getAttribute('data-i');
      a.classList.toggle('on', i === n);
      a.classList.toggle('done', i < n);
    });
    capN.textContent = n;
    capT.textContent = ch.getAttribute('data-title') || '';

    showScreen(screens, ch.getAttribute('data-s') || 'home');
    if (ch.hasAttribute('data-kill')) {
      stage.setAttribute('data-kill', '');
      later(timers, function () { stage.classList.add('killed'); showScreen(screens, 'killed'); }, 1100);
    } else {
      stage.removeAttribute('data-kill');
    }
    if (ch.hasAttribute('data-boot')) {
      showScreen(screens, 'boot');
      void stage.offsetWidth;            // restart the bar
      stage.classList.add('booting');
      later(timers, function () { stage.classList.remove('booting'); showScreen(screens, 'home'); }, 2600);
    }
    place(ch);
  }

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
  frame();
  watch();
  show(chapters[0]);
  var onNarrow = function () { frame(); watch(); };
  if (narrow.addEventListener) narrow.addEventListener('change', onNarrow); else narrow.addListener(onNarrow);

  if (railNav) new IntersectionObserver(function (e) {
    railNav.classList.toggle('show', e[0].isIntersecting);
  }, { rootMargin: '-40% 0px -40% 0px' }).observe(tour);

  // Replay: the drawing puts itself together again and the chapter on screen runs its own
  // sequence again (the kill switch, the boot bar). The page stays where it is.
  var replay = stage.querySelector('.replay'), assembleTimer = 0;
  if (replay) replay.addEventListener('click', function () {
    if (!reduce.matches) {
      clearTimeout(assembleTimer);
      stage.classList.remove('assemble');
      void stage.offsetWidth;            // restart the animations
      stage.classList.add('assemble');
      assembleTimer = setTimeout(function () { stage.classList.remove('assemble'); }, 2600);
    }
    var ch = current || chapters[0];
    current = null;
    show(ch);
  });

  // card entrances where scroll-driven animations are missing
  if (!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()')) && !reduce.matches) {
    document.documentElement.classList.add('reveal-js');
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io2.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    [].forEach.call(document.querySelectorAll('.reveal'), function (el) { io2.observe(el); });
  }
})();
