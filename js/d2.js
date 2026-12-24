/* The Phylax D2 page: the scroll tour of the prototype.

   The chapters scroll beside a sticky stage. As each chapter reaches the reading line it becomes the
   current one: the rail and the caption follow, and the stage shows it.

   The stage is the 3D model (js/d2-3d.js), loaded only when the tour comes near, where WebGL works
   and motion is welcome. Until it is ready, and wherever it cannot run (no WebGL, reduced motion, a
   failed load), the stage is a still render that changes with the chapter (data-still, from
   img/d2/render/). Without JavaScript the first still stays. */
(function () {
  var root = document.documentElement;
  root.classList.add('d2-js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = window.matchMedia('(max-width: 900px)');
  var script = document.currentScript && document.currentScript.src;

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function on(mq, fn) { if (mq.addEventListener) mq.addEventListener('change', fn); else mq.addListener(fn); }

  var tour = document.querySelector('.tour');
  if (!tour || !('IntersectionObserver' in window)) return reveal();
  var stage = tour.querySelector('.stage');
  var box = stage.querySelector('.d3-box');
  var stills = [].slice.call(box.querySelectorAll('.d3-still'));    // one for each theme; the page shows the right one
  var load = box.querySelector('.d3-load'), bar = load && load.querySelector('.d3-bar i');
  var ctl = stage.querySelector('.d3-ctl');
  var apartBtn = stage.querySelector('.d3-apart'), resetBtn = stage.querySelector('.d3-reset');
  var chapters = [].slice.call(tour.querySelectorAll('.chapter'));
  var rail = [].slice.call(document.querySelectorAll('.d2-rail a'));
  var railNav = document.querySelector('.d2-rail');
  var capN = stage.querySelector('.stage-n'), capT = stage.querySelector('.stage-t');
  var current = null, viewer = null, tops = [], heights = [], stillName = 'hero', noModel = false, asked = {};

  function info(ch) {
    return {
      view: ch.getAttribute('data-view') || 'home',
      parts: (ch.getAttribute('data-parts') || '').split(/\s+/).filter(Boolean),
      call: ch.getAttribute('data-call') || '',
      s: ch.getAttribute('data-s') || 'home',
      pick: asked.chapter === ch ? asked.s : '',
      kill: ch.hasAttribute('data-kill')
    };
  }

  // the still: the same picture element, pointed at another render
  function setStill(name) {
    if (!name || name === stillName || !stills.length) return;
    stillName = name;
    var base = box.getAttribute('data-stills'), w = name === 'hero' ? [900, 1800] : [800, 1600];
    var v = box.getAttribute('data-v-stills') ? '?v=' + box.getAttribute('data-v-stills') : '';
    stills.forEach(function (still) {
      var srcs = still.querySelectorAll('source'), img = still.querySelector('img');
      var light = still.classList.contains('on-light-only') ? '-light' : '';
      still.classList.add('swap');
      setTimeout(function () {
        [].forEach.call(srcs, function (s) {
          var ext = s.type.split('/')[1];
          s.srcset = w.map(function (x) { return base + name + '-' + x + light + '.' + ext + v + ' ' + x + 'w'; }).join(', ');
        });
        img.src = base + name + '-' + w[1] + light + '.jpg' + v;
        img.onload = function () { still.classList.remove('swap'); };
      }, 180);
    });
  }

  function show(ch) {
    if (ch === current) return;
    current = ch;
    chapters.forEach(function (c) { c.classList.toggle('active', c === ch); });
    var n = ch.getAttribute('data-i');
    rail.forEach(function (a) {
      var i = a.getAttribute('data-i');
      a.classList.toggle('on', i === n);
      a.classList.toggle('done', i < n);
    });
    capN.textContent = n;
    capT.textContent = ch.getAttribute('data-title') || '';
    if (asked.chapter === ch) asked.here = true; else if (asked.here) asked = {};      // it was seen: the next visit starts from the first screen
    if (viewer) { viewer.show(info(ch)); viewer.progress(progress(ch)); }
    else { setStill(ch.getAttribute('data-still')); if (noModel) setFlat(ch); }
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
  var queued = false;
  window.addEventListener('scroll', function () {
    if (queued || !viewer && !noModel) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; if (viewer && current) viewer.progress(progress(current)); else if (noModel) setFlat(current); });
  }, { passive: true });

  // which chapter is on the reading line: mid-screen on a wide screen, below the pinned stage on a phone
  var io = null;
  function watch() {
    if (io) io.disconnect();
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) show(e.target); });
    }, { rootMargin: narrow.matches ? '-62% 0px -30% 0px' : '-45% 0px -45% 0px' });
    chapters.forEach(function (c) { io.observe(c); });
  }
  measure();
  watch();
  show(chapters[0]);
  on(narrow, function () { watch(); measure(); });
  window.addEventListener('resize', measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(tour);

  if (railNav) new IntersectionObserver(function (e) {
    railNav.classList.toggle('show', e[e.length - 1].isIntersecting);
  }, { rootMargin: '-40% 0px -40% 0px' }).observe(tour);

  /* ---- where there is no 3D, the chapter's screen lies on the still, flat ---- */
  var flat = null, flatName = '';
  function setFlat(ch) {
    if (viewer || !ch) return;
    if (!flat) {
      flat = new Image(320, 240);
      flat.className = 'd3-flat';
      flat.decoding = 'async';
      flat.alt = '';
      flat.onerror = function () { flat.hidden = true; };
      flat.onload = function () { flat.hidden = false; };
      box.appendChild(flat);
    }
    var s = info(ch), all = s.s.split(' '), v = box.getAttribute('data-v-screens');
    var name = s.pick || all[Math.min(all.length - 1, Math.floor(progress(ch) * all.length))];
    if (s.kill && progress(ch) > .42) name = 'killed';
    if (name === flatName) return;
    flatName = name;
    flat.src = box.getAttribute('data-screens') + name + '.webp' + (v ? '?v=' + v : '');
  }
  function still() { noModel = true; setFlat(current); }

  /* ---- a tile that names one of its chapter's screens ---- */
  [].forEach.call(document.querySelectorAll('.sum-tile[data-s]'), function (a) {
    a.addEventListener('click', function () {
      var ch = document.querySelector(a.getAttribute('href'));
      asked = { chapter: ch, s: a.getAttribute('data-s') };
      if (current === ch) { current = null; show(ch); }
    });
  });

  /* ---- the 3D model, when the tour comes near ---- */
  function at(name) { var a = box.getAttribute(name); return a ? new URL(a, location.href).href : ''; }
  function canGL() {
    try { var c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); }
    catch (e) { return false; }
  }
  function start() {
    if (viewer) return;
    if (reduce.matches || !canGL()) { still(); return; }
    load.hidden = false;
    box.classList.add('loading');
    // the module's address comes from the page, with the build's ?v= on it, so a new page never runs an old copy
    var js = box.getAttribute('data-js') ? new URL(box.getAttribute('data-js'), location.href).href : new URL('d2-3d.js', script).href;
    import(js).then(function (m) {
      var v = m.mount(box, {
        url: box.getAttribute('data-model'), screens: box.getAttribute('data-screens'), narrow: narrow,
        theme: root.getAttribute('data-theme'),
        live: at('data-live'), sim: at('data-sim'),
        screensV: box.getAttribute('data-v-screens') || '',
        onProgress: function (f) { if (bar) bar.style.transform = 'scaleX(' + f.toFixed(3) + ')'; },
        onApart: function (a) { apartBtn.setAttribute('aria-pressed', a ? 'true' : 'false'); }
      });
      if (current) v.show(info(current));
      return v.ready;
    }).then(function (v) {
      viewer = v;
      viewer.theme(root.getAttribute('data-theme'));
      box.d3 = v;
      if (current) { viewer.show(info(current)); viewer.progress(progress(current)); }
      box.classList.remove('loading');
      box.classList.add('live');
      load.hidden = true;
      ctl.hidden = false;
      if (flat) { flat.remove(); flat = null; }
    }).catch(function () {
      box.classList.remove('loading');
      load.hidden = true;
      var c = box.querySelector('canvas');
      if (c) c.remove();
      still();
    });
  }
  document.addEventListener('themechange', function () { if (viewer) viewer.theme(root.getAttribute('data-theme')); });
  if (apartBtn) apartBtn.addEventListener('click', function () { if (viewer) viewer.apart(!viewer.isApart()); });
  if (resetBtn) resetBtn.addEventListener('click', function () { if (viewer) viewer.reset(); });

  /* ---- enlarge: the stage itself moves into a full-window dialog and back, so the model keeps its place ---- */
  var bigBtn = stage.querySelector('.d3-enlarge'), home = stage.parentNode, dialog = null, hint = box.querySelector('.d3-hint'), hintText = hint && hint.textContent;
  function shrink() {
    if (!dialog || !dialog.contains(stage)) return;
    home.appendChild(stage);
    home.style.minHeight = '';
    root.classList.remove('d3-open');
    bigBtn.setAttribute('aria-pressed', 'false');
    if (hint) hint.textContent = hintText;
    if (viewer) viewer.big(false);
    bigBtn.focus({ preventScroll: true });
  }
  function enlarge() {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'd3-big';
      dialog.setAttribute('aria-label', 'The Phylax D2 in 3D, enlarged');
      var note = document.querySelector('.fcc-note');
      if (note) { note = note.cloneNode(true); note.className = 'd3-fcc'; dialog.appendChild(note); }
      document.body.appendChild(dialog);
      dialog.addEventListener('close', shrink);
    }
    home.style.minHeight = home.offsetHeight + 'px';      // the page keeps its shape behind it
    dialog.insertBefore(stage, dialog.firstChild);
    root.classList.add('d3-open');
    bigBtn.setAttribute('aria-pressed', 'true');
    if (hint) hint.textContent = window.matchMedia('(pointer: coarse)').matches ? 'Drag to turn. Pinch to zoom.' : 'Drag to turn. Scroll to zoom. Shift and drag to move.';
    dialog.showModal();
    viewer.big(true);
    box.querySelector('canvas').focus({ preventScroll: true });
  }
  if (bigBtn && window.HTMLDialogElement) bigBtn.addEventListener('click', function () {
    if (!viewer) return;
    if (dialog && dialog.open) dialog.close(); else enlarge();
  });
  else if (bigBtn) bigBtn.hidden = true;
  [].forEach.call(stage.querySelectorAll('.d3-zoom'), function (b) {
    b.addEventListener('click', function () { if (viewer) viewer.zoom(b.getAttribute('data-z') === 'in' ? 1.5 : 1 / 1.5); });
  });
  var near = new IntersectionObserver(function (e) {
    if (e[e.length - 1].isIntersecting) { near.disconnect(); start(); }
  }, { rootMargin: '700px 0px' });
  near.observe(stage);
  on(reduce, function () { if (!reduce.matches) start(); });

  reveal();

  // card entrances where scroll-driven animations are missing
  function reveal() {
    if ((window.CSS && CSS.supports && CSS.supports('animation-timeline: view()')) || reduce.matches || !('IntersectionObserver' in window)) return;
    root.classList.add('reveal-js');
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io2.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    [].forEach.call(document.querySelectorAll('.reveal'), function (el) { io2.observe(el); });
  }
})();
