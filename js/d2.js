/* The Nova D2 page: as each chapter reaches the middle of the screen, light its parts on
   the illustration and move the "camera" to them. Entrances are CSS scroll-driven
   animations where the browser has them; elsewhere an IntersectionObserver adds .in.
   With reduced motion the camera stays still and only the highlight changes. */
(function () {
  var tour = document.querySelector('.tour');
  if (!tour || !('IntersectionObserver' in window)) return;
  var stage = tour.querySelector('.stage');
  var cam = stage.querySelector('.cam');
  var cap = stage.querySelector('.stage-cap');
  var parts = [].slice.call(stage.querySelectorAll('[data-part]'));
  var chapters = [].slice.call(tour.querySelectorAll('.chapter'));
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var rail = [].slice.call(document.querySelectorAll('.d2-rail a'));
  var railNav = document.querySelector('.d2-rail');
  if (railNav) new IntersectionObserver(function (e) { railNav.classList.toggle('show', e[0].isIntersecting); }).observe(tour);
  var replay = stage.querySelector('.replay');
  if (replay) replay.addEventListener('click', function () {
    tour.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
  });
  var VW = 1200, VH = 700, current = null, killTimer = 0;

  function show(ch) {
    if (ch === current) return;
    current = ch;
    var want = (ch.getAttribute('data-parts') || '').split(/\s+/).filter(Boolean);
    parts.forEach(function (el) { el.classList.toggle('on', want.indexOf(el.getAttribute('data-part')) >= 0); });
    chapters.forEach(function (c) { c.classList.toggle('active', c === ch); });
    stage.classList.toggle('xray', ch.hasAttribute('data-xray'));
    stage.classList.toggle('lit', want.length > 0);
    stage.classList.toggle('booting', ch.hasAttribute('data-boot'));
    rail.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + ch.id); });
    clearTimeout(killTimer);
    stage.classList.remove('killed');
    if (ch.hasAttribute('data-kill')) {
      stage.setAttribute('data-kill', '');
      killTimer = setTimeout(function () { stage.classList.add('killed'); }, reduce.matches ? 0 : 900);
    } else {
      stage.removeAttribute('data-kill');
    }
    cap.textContent = ch.getAttribute('data-title') || '';

    var f = (ch.getAttribute('data-focus') || '0 0 1200 700').split(/\s+/).map(Number);
    var s = reduce.matches ? 1 : Math.max(1, Math.min(2.4, Math.min(VW / f[2], VH / f[3]) * 0.86));
    var tx = VW / 2 - (f[0] + f[2] / 2) * s;
    var ty = VH / 2 - (f[1] + f[3] / 2) * s;
    tx = Math.min(0, Math.max(VW - VW * s, tx));   // keep the device in the frame
    ty = Math.min(0, Math.max(VH - VH * s, ty));
    cam.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) show(e.target); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  chapters.forEach(function (c) { io.observe(c); });
  show(chapters[0]);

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
