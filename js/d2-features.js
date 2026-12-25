// The features pages of the Phylax D2 and D1: the buttons that show one group of cards. Without this file all cards are there
// and the buttons are not (css: .f-bar).
(function () {
  'use strict';
  var bar = document.getElementById('f-bar'), all = document.getElementById('f-all'), say = document.getElementById('f-say');
  if (!bar || !all) return;
  var chips = [].slice.call(bar.querySelectorAll('button')), groups = [].slice.call(all.querySelectorAll('.f-group'));

  function show(id) {
    var n = 0;
    groups.forEach(function (g) {
      var here = 0;                                 // "free" goes through all groups: what needs no extra part
      [].forEach.call(g.querySelectorAll('.f-card'), function (c) { c.hidden = id === 'free' && !c.hasAttribute('data-free'); if (!c.hidden) here++; });
      g.hidden = id === 'free' ? !here : !!id && g.id !== id;
      if (!g.hidden) n += here;
    });
    chips.forEach(function (c) { c.setAttribute('aria-pressed', c.value === id ? 'true' : 'false'); });
    return n;
  }
  bar.addEventListener('click', function (e) {
    var c = e.target.closest('button');
    if (!c) return;
    var n = show(c.value);
    say.textContent = n + (n === 1 ? ' feature' : ' features');
    c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    // from far down the page back to where the cards begin
    var top = all.getBoundingClientRect().top - bar.getBoundingClientRect().bottom;
    if (top < 0) scrollBy({ top: top, behavior: 'instant' });
  });

  // An address that names a card or a group shows it, whatever was chosen before.
  function go() {
    var id = decodeURIComponent(location.hash.slice(1)), el = id && document.getElementById(id);
    if (!el || !all.contains(el)) return;
    if (el.closest('.f-group').hidden || el.hidden) { show(''); el.scrollIntoView({ behavior: 'instant' }); }
  }
  addEventListener('hashchange', go);
})();
