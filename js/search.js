// The search of the whole site: the button in the nav, "/" or Ctrl K.
//
// It reads docs/search.json (made by site/build.py: pages, guides, the D2's features, the D1's parts) when it is first
// opened, and looks through it in the page. What is typed stays in this page: it is not sent, kept or counted.
(function () {
  'use strict';
  var btn = document.querySelector('.find');
  if (!btn || !window.fetch || !window.HTMLDialogElement || !btn.getAttribute('data-index')) return;
  var home = new URL(btn.getAttribute('data-index'), document.baseURI);
  var KINDS = { feature: 'Phylax D2 features', page: 'Pages', guide: 'Docs', d1feature: 'Phylax D1 features', part: 'Phylax D1 parts' };
  var TRY = ['Messages', 'GPS', 'Remote', 'Walkie talkie', 'Install', 'SOS'];
  var pages = null, loading = null, vocab = null, at = -1, box, input, list, say;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  // "wi-fi" and "wi fi" are "wifi"
  function flat(s) { return s.toLowerCase().replace(/(\w)-(?=\w)/g, '$1').replace(/\bwi fi\b/g, 'wifi'); }

  function load() {
    if (!loading) loading = fetch(home).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (j) {
      vocab = Object.create(null);
      j.forEach(function (p) {
        p.y = p.y || 'guide';
        p.head = flat(p.t + ' ' + p.n); p.about = flat(p.d + ' ' + p.k + ' ' + p.g);
        p.s.forEach(function (s) { s.h = flat(s[1] + (s[3] ? ' ' + s[3] : '')); s.x = flat(s[2]); });
        (p.head + ' ' + p.about + ' ' + p.s.map(function (s) { return s.h; }).join(' ')).split(/[^\w]+/).forEach(function (w) { if (w.length > 2) vocab[w] = 1; });
      });
      pages = j;
    }).catch(function () { loading = null; });
    return loading;
  }

  // ---- finding ------------------------------------------------------------------

  // Words of a question that say nothing about the answer.
  var SMALL = /^(an?|the|is|are|am|my|me|it|its|to|do|does|did|how|what|why|where|when|which|can|cant|i|im|in|on|of|for|and|or|with|this|that|be|not|use|phylax)$/;

  function words(q) {
    var w = flat(q).replace(/[^\w.+#\/ -]+/g, ' ').split(/\s+/).filter(function (w, i, all) { return w.length > 1 || /\d/.test(w) || (w && all.join('').length === 1); });
    // "sub ghz", "i button", "blue tooth": written as one word here
    for (var i = 0; i + 1 < w.length; i++) if (w[i].length > 1 && w[i + 1].length > 2 && vocab[w[i] + w[i + 1]]) w.splice(i, 2, w[i] + w[i + 1]);
    var some = w.filter(function (x) { return !SMALL.test(x); });
    return some.length ? some : w;
  }

  // How well a word fits a text: 0 not there, 1 somewhere, 2 the start of a word, 3 a whole word.
  function fit(text, w) {
    var i = text.indexOf(w), best = 0;
    for (var n = 0; i >= 0 && n < 40; n++) {
      var a = !i || /\W/.test(text[i - 1]), z = i + w.length >= text.length || /\W/.test(text[i + w.length]);
      best = Math.max(best, a && z ? 3 : a ? 2 : 1);
      if (best === 3) break;
      i = text.indexOf(w, i + 1);
    }
    // in the middle of a word only counts for longer ones: "age" is not looking for "message"
    return best === 1 && w.length < 4 ? 0 : best;
  }

  // How many letters are wrong, missing, too many or swapped; more than `most` is as good as different.
  function off(a, b, most) {
    if (Math.abs(a.length - b.length) > most) return 9;
    var before = [], last = [], i, j;
    for (j = 0; j <= b.length; j++) last[j] = j;
    for (i = 1; i <= a.length; i++) {
      var row = [i], least = i;
      for (j = 1; j <= b.length; j++) {
        row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
        least = Math.min(least, row[j]);
      }
      if (least > most) return 9;
      before = last; last = row;
    }
    return last[b.length];
  }
  // The word somebody may have meant, for one that is nowhere: "mesages", "blutooth".
  function meant(w) {
    if (w.length < 4 || /\d/.test(w)) return w;
    if (pages.some(function (p) { return fit(p.head, w) || fit(p.about, w) || p.s.some(function (s) { return fit(s.h, w) || fit(s.x, w); }); })) return w;
    var most = w.length < 8 ? 1 : 2, best = w, least = most + 1;
    for (var v in vocab) {
      var d = off(w, v, most);
      if (d >= least && v.length > w.length) d = off(w, v.slice(0, w.length), most) + .5;      // still typing
      if (v[0] !== w[0]) d += .6;
      if (d < least) { least = d; best = v; }
    }
    return best;
  }

  function match(ws, spare) {
    var out = [], here = (/\/docs\/(\w+)\//.exec(location.pathname) || [])[1];
    pages.forEach(function (p) {
      var best = null;
      p.s.forEach(function (s, si) {
        var score = 0, gone = 0;
        for (var i = 0; i < ws.length; i++) {
          var one = 9 * fit(p.head, ws[i]) + 6 * fit(s.h, ws[i]) + 5 * fit(p.about, ws[i]) + 2 * fit(s.x, ws[i]);
          if (!one) { if (++gone > spare) return; score -= 40; continue; }
          score += one;
        }
        if (!si) score += 1;                        // the top of a page, when nothing else decides
        if (here && p.in === here) score += 8;      // the guides being read come first when the rest is about equal
        if (!best || score > best.score) best = { score: score, p: p, s: s };
      });
      if (best) out.push(best);
    });
    return out.sort(function (a, b) { return b.score - a.score; });
  }

  // [the words looked for, the results by kind]. The kind with the best result comes first.
  function find(q) {
    var ws = words(q).map(meant), all = ws.length ? match(ws, 0) : [], kinds = [];
    if (!all.length && ws.length > 1) all = match(ws, ws.length - 1);
    if (all.length) all = all.filter(function (r) { return r.score > all[0].score / 4 || r.score > 14; });
    all.forEach(function (r) {
      var k = kinds.filter(function (x) { return x.y === r.p.y; })[0];
      if (!k) kinds.push(k = { y: r.p.y, all: [] });
      if (k.all.length < 5) k.all.push(r);
    });
    return [ws, kinds];
  }

  // ---- showing ------------------------------------------------------------------

  // Text with the matches marked. Built from text nodes only.
  function mark(to, text, ws) {
    var low = text.toLowerCase(), pos = 0;
    while (pos < text.length) {
      var i = -1, len = 0;
      ws.forEach(function (w) { var j = low.indexOf(w, pos); if (j >= 0 && (i < 0 || j < i || (j === i && w.length > len))) { i = j; len = w.length; } });
      if (i < 0) break;
      to.appendChild(document.createTextNode(text.slice(pos, i)));
      to.appendChild(el('mark', '', text.slice(i, i + len)));
      pos = i + len;
    }
    to.appendChild(document.createTextNode(text.slice(pos)));
  }
  // A few words around the first match.
  function snippet(to, text, ws) {
    var low = text.toLowerCase(), i = -1;
    ws.forEach(function (w) { var j = low.indexOf(w); if (j >= 0 && (i < 0 || j < i)) i = j; });
    var from = Math.max(0, i - 40);
    if (from) from = text.indexOf(' ', from) + 1;
    var part = text.slice(from, from + 130);
    if (from + 130 < text.length) part = part.slice(0, part.lastIndexOf(' ')) + ' ...';
    mark(to, (from ? '... ' : '') + part, ws);
  }

  function empty(line) {
    var e = el('div', 's-empty'), t = el('div', 's-tries');
    e.appendChild(el('p', '', line));
    TRY.forEach(function (w) {
      var b = el('button', '', w);
      b.type = 'button';
      b.addEventListener('click', function () { input.value = w; show(); input.focus(); });
      t.appendChild(b);
    });
    e.appendChild(t);
    return e;
  }

  function none() { at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }

  function show() {
    var q = input.value.trim(), body = box.querySelector('.s-list'), old = box.querySelector('.s-empty');
    if (old) old.remove();
    none();
    list.textContent = '';
    list.hidden = true;
    if (!q) { say.textContent = ''; box.insertBefore(empty('Pages, docs, features and parts. For example:'), body); return; }
    if (!pages) {
      load().then(function () {
        if (pages) show();
        else { var e = el('div', 's-empty', 'The search could not be loaded. Are you online?'); if (!box.querySelector('.s-empty')) box.insertBefore(e, body); }
      });
      return;
    }
    var r = find(q), ws = r[0], n = 0;
    r[1].forEach(function (k) {
      var g = el('div'), h = el('p', 's-kind', KINDS[k.y]);
      h.id = 's-' + k.y;
      g.setAttribute('role', 'group');
      g.setAttribute('aria-labelledby', h.id);
      g.appendChild(h);
      k.all.forEach(function (f) {
        var a = el('a'), t = el('strong'), x = el('span');
        a.href = new URL(f.p.u, home) + (f.s[0] ? '#' + f.s[0] : '');
        a.id = 's-hit-' + n++;
        a.setAttribute('role', 'option');
        a.setAttribute('aria-selected', 'false');
        a.tabIndex = -1;
        mark(t, f.p.n + (f.s[1] ? ': ' + f.s[1] : ''), ws);
        a.appendChild(t);
        if (f.p.g && k.y !== 'part') a.appendChild(el('small', '', f.p.g));
        snippet(x, f.s[1] && f.s[2] || f.p.d || f.s[2], ws);
        a.appendChild(x);
        g.appendChild(a);
      });
      list.appendChild(g);
    });
    if (!n) box.insertBefore(empty('Nothing found for "' + q + '". Try fewer words, or one of these:'), body);
    else { list.hidden = false; input.setAttribute('aria-expanded', 'true'); pick(0); body.scrollTop = 0; }
    say.textContent = !n ? 'Nothing found' : n === 1 ? '1 result' : n + ' results';
  }

  function pick(i) {
    var all = list.querySelectorAll('a');
    if (!all.length) return;
    at = (i + all.length) % all.length;
    all.forEach(function (a, n) { a.setAttribute('aria-selected', n === at ? 'true' : 'false'); });
    input.setAttribute('aria-activedescendant', all[at].id);
    if (at) all[at].scrollIntoView({ block: 'nearest' }); else box.querySelector('.s-list').scrollTop = 0;
  }

  function make() {
    box = el('dialog', 's-box');
    box.setAttribute('aria-label', 'Search this site');
    box.innerHTML = '<div class="s-top"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.4 15.4l5.100 5.1"/></svg>' +
      '<input type="search" id="s-q" placeholder="Search" aria-label="Search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" role="combobox" aria-expanded="false" aria-controls="s-hits" aria-autocomplete="list">' +
      '<button type="button">Close</button></div><div class="s-list"><div id="s-hits" role="listbox" aria-label="Results" hidden></div></div>' +
      '<p class="s-keys" aria-hidden="true"><span>&uarr; &darr; choose</span><span>Enter open</span><span>Esc close</span></p><p class="vh" role="status"></p>';
    input = box.querySelector('input'); list = box.querySelector('#s-hits'); say = box.querySelector('[role=status]');
    document.body.appendChild(box);
    input.addEventListener('input', show);
    box.querySelector('.s-top button').addEventListener('click', function () { box.close(); });
    box.addEventListener('click', function (e) {
      if (e.target === box) { box.close(); return; }                // beside it
      var a = e.target.closest('#s-hits a');
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      box.close();                                                  // the link goes on: a guide may open without a page load
      var u = new URL(a.href);
      if (u.pathname === location.pathname && u.hash.length > 1) setTimeout(function () {      // on this very page: the keyboard goes along
        var to = document.getElementById(decodeURIComponent(u.hash.slice(1)));
        if (to) { if (!to.hasAttribute('tabindex')) { to.tabIndex = -1; to.style.outline = 'none'; } to.focus({ preventScroll: true }); }
      }, 80);                                                       // after the page has shown it (js/d2-features.js)
    });
    // no key of the search reaches the page under it: the simulators listen for them
    box.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.select(); input.focus(); return; }
      if (e.target !== input || e.isComposing) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); pick(at + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); pick(at < 0 ? -1 : at - 1); }
      else if (e.key === 'Escape') { e.preventDefault(); box.close(); }      // a search field would only empty itself first
      else if (e.key === 'Enter') { var all = list.querySelectorAll('a'); if (all.length && !list.hidden) { e.preventDefault(); all[Math.max(at, 0)].click(); } }
    });
    box.addEventListener('keyup', function (e) { e.stopPropagation(); });
    show();
  }

  function open() {
    if (!box) make();
    if (box.open) return;
    load();
    box.showModal();                                                // when it closes, the browser puts the focus back
    input.focus();
    input.select();
  }
  btn.addEventListener('click', open);
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-find]')) open(); });
  document.addEventListener('keydown', function (e) {
    var t = e.target, k = e.key;
    if (e.defaultPrevented || e.altKey || document.querySelector('dialog[open]')) return;
    if (t && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range)$/.test(t.type)))) return;
    if (k === '/' && !e.ctrlKey && !e.metaKey || (e.ctrlKey || e.metaKey) && !e.shiftKey && k.toLowerCase() === 'k') { e.preventDefault(); open(); }
  });

  // An address of a question opens its answer.
  function answer() { var d = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (d && d.tagName === 'DETAILS') d.open = true; }
  addEventListener('hashchange', answer);
  answer();
})();
