// The Phylax D1 part picker (d1-parts.html): the page. The rules and the address are in js/d1-build.js.
(function () {
  'use strict';

  var B = window.D1Parts, D = B.data, PART = B.part, BOARD = B.board, JOB = B.job;
  var solve = B.solve, commands = B.commands, shopping = B.shopping, movable = B.movable, the = B.the;
  var toLink = B.toLink, fromLink = B.fromLink, starter = B.starter, inOrder = B.inOrder;
  var HEADER = D.header.filter(function (h) { return typeof h === 'number'; }).sort(function (a, b) { return a - b; });
  var KEPT = 'kept by the software';

  var app = document.getElementById('d1p');
  var docs = app.getAttribute('data-docs'), NS = 'http://www.w3.org/2000/svg';
  var state, odd = false;

  function $(id) { return document.getElementById(id); }
  // el('p.note', {id: 'x'}, 'text', child): text always goes in as text, never as HTML
  function el(tag, attrs) {
    var t = tag.split('.'), n = document.createElement(t[0]);
    if (t.length > 1) n.className = t.slice(1).join(' ');
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'on') Object.keys(attrs.on).forEach(function (e) { n.addEventListener(e, attrs.on[e]); });
      else if (attrs[k] === true) n.setAttribute(k, '');
      else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) add(n, arguments[i]);
    return n;
  }
  function add(n, c) {
    if (Array.isArray(c)) c.forEach(function (x) { add(n, x); });
    else if (c != null && c !== false) n.appendChild(typeof c === 'object' ? c : document.createTextNode(c));
  }
  function put(id, kids) { var n = $(id); n.textContent = ''; add(n, kids); }
  function has(id) { return state.parts.indexOf(id) >= 0; }
  function soon() { return B.coming(state.parts).map(function (id) { return PART[id]; }); }
  function names(ps) { return ps.length > 1 ? ps.map(function (p) { return p.short; }).join(', ').replace(/, ([^,]*)$/, ' and $1') : ps.length ? ps[0].title : ''; }
  function headerPin(g) { return D.header.indexOf(g); }
  function money(low, high) { return '$' + low + ' to $' + high; }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more); }

  // The parts for sale of one kind, as one row with a check mark; more than one kind gets a small choice under it.
  function choose(job, id) {
    state.parts = inOrder(state.parts.filter(function (o) { return PART[o].job !== job && !(id && PART[id].includes === o); }).concat(id || []));
    Object.keys(state.pins).forEach(function (s) {
      if (!state.parts.some(function (o) { return !PART[o].coming && PART[o].pins.indexOf(s) >= 0; })) delete state.pins[s];
    });
    changed();
  }

  function buildChoices() {
    function board(b) {
      return el('label.d1p-row', {}, el('input', { type: 'radio', name: 'd1p-board', value: b.id, on: { change: function () { state.board = b.id; changed(); } } }),
        el('span.d1p-t', {}, el('b', {}, b.title), el('small', {}, b.text || 'Does not work today')));
    }
    put('d1p-boards', D.boards.filter(function (b) { return b.runs; }).map(board));
    put('d1p-others', D.boards.filter(function (b) { return !b.runs; }).map(board));
    put('d1p-next', D.next || []);
    put('d1p-sets', D.sets.map(function (s) {
      return el('button.d1p-set', { type: 'button', 'data-set': s.id, on: { click: function () {
        state.parts = setParts(s).parts;
        state.pins = {};
        changed();
      } } }, el('b', {}, s.title), el('small', {}, s.text));
    }));
    put('d1p-groups', D.groups.map(function (g) {
      return el('fieldset.d1p-group', {}, el('legend', {}, g.title), D.jobs.filter(function (j) { return j.group === g.id; }).map(row));
    }));
  }

  // A set with the controls that are chosen now.
  function setParts(s) {
    var own = state.parts.filter(function (id) { return PART[id].job === 'input'; });
    return B.most(starter().parts.filter(function (id) { return PART[id].job !== 'input'; }).concat(own), s.parts);
  }

  // The two kinds of controls, as small pictures.
  var ART = {
    knob: [['circle', { cx: 32, cy: 32, r: 25, 'class': 'a-body' }], ['circle', { cx: 32, cy: 32, r: 17, 'class': 'a-part' }], ['path', { d: 'M32 19v9', 'class': 'a-line' }]],
    dpad: [['path', { d: 'M24 7h16v17h17v16H40v17H24V40H7V24h17z', 'class': 'a-body' }], ['circle', { cx: 32, cy: 32, r: 7.5, 'class': 'a-red' }],
      ['path', { d: 'M28.5 16l3.5-4 3.5 4zM28.5 48l3.5 4 3.5-4zM16 28.5L12 32l4 3.5zM48 28.5l4 3.5-4 3.5z', 'class': 'a-mark' }]],
    keys: [['rect', { x: 14, y: 11, width: 84, height: 42, rx: 6, 'class': 'a-body' }]]
  };
  for (var k = 0; k < 27; k++) ART.keys.push(['rect', { x: 20 + k % 9 * 8.2, y: 19 + Math.floor(k / 9) * 9.4, width: 6, height: 6.6, rx: 1.5, 'class': k === 26 ? 'a-red' : 'a-part' }]);
  function art(name) {
    var svg = document.createElementNS(NS, 'svg');
    function put(tag, a) {
      var n = document.createElementNS(NS, tag);
      Object.keys(a).forEach(function (k) { n.setAttribute(k, a[k]); });
      svg.appendChild(n);
    }
    svg.setAttribute('viewBox', '0 0 112 64');
    svg.setAttribute('aria-hidden', 'true');
    ART[name].forEach(function (x) { put(x[0], x[1]); });
    if (name !== 'keys') [18, 46].forEach(function (y) { put('circle', { cx: 91, cy: y, r: 10, 'class': 'a-body' }); put('circle', { cx: 91, cy: y, r: 6, 'class': 'a-part' }); });
    return svg;
  }

  function row(j) {
    var kinds = D.parts.filter(function (p) { return p.job === j.slug; }), several = kinds.length > 1;
    var small = el('small', { id: 'does-' + j.slug });
    var title = several ? j.title : kinds[0].title, dev = kinds.filter(function (p) { return p.coming; }), all = dev.length === kinds.length;
    var pics = several && kinds.every(function (p) { return ART[p.art]; });
    var kindsBox = several && el('span.d1p-kinds' + (pics ? '.d1p-pics' : ''), { role: 'group', 'aria-label': 'Which ' + title }, kinds.map(function (p) {
      return el('label', {}, el('input', { type: 'radio', name: 'd1p-' + j.slug, value: p.id, on: { change: function () { choose(j.slug, p.id); } } }), el('span', {}, pics && art(p.art), pics ? el('b', {}, p.pick) : p.pick, p.coming && el('em.d1p-dev', {}, D.coming.badge), pics && D.next && !p.next && !p.coming && el('small', {}, 'Recommended for now')));
    }));
    // What can be looked at but not used yet says so here, before anybody opens a card.
    var line = el('small.d1p-devline', { id: 'dev-' + j.slug, hidden: !all }, D.coming.one);
    if (j.required) return el('div.d1p-row.d1p-fixed', { 'data-job': j.slug }, el('i', { 'aria-hidden': 'true' }), el('span.d1p-t', {}, el('b', {}, title), el('em', {}, 'always'), small, line, kindsBox, j.slug === 'input' && D.next && el('span.d1p-next', { id: 'd1p-next-pick' }, D.next)));
    return el('div.d1p-part', { 'data-job': j.slug },
      el('label.d1p-row', {}, el('input', { type: 'checkbox', value: j.slug, on: { change: function (e) { choose(j.slug, e.target.checked ? kinds[0].id : null); } } }),
        el('span.d1p-t', {}, el('b', {}, title), all && el('em.d1p-dev', {}, D.coming.badge), small, line,
          !!dev.length && !all && el('small.d1p-also', { id: 'also-' + j.slug }, D.coming.badge + ': ' + dev.map(function (p) { return p.pick; }).join(', ')))), kindsBox);
  }

  function syncChoices() {
    app.querySelectorAll('input[name=d1p-board]').forEach(function (i) { i.checked = i.value === state.board; });
    if (!BOARD[state.board].runs) $('d1p-more').open = true;
    D.jobs.forEach(function (j) {
      var box = app.querySelector('#d1p-groups [data-job="' + j.slug + '"]'), kinds = D.parts.filter(function (p) { return p.job === j.slug; });
      var on = kinds.filter(function (p) { return has(p.id); })[0];
      box.hidden = kinds.every(function (p) { return state.parts.some(function (o) { return PART[o].includes === p.id; }); });
      var check = box.querySelector('input[type=checkbox]');
      if (check) check.checked = !!on;
      box.querySelectorAll('input[type=radio]').forEach(function (r) { r.checked = !!on && r.value === on.id; });
      var pick = box.querySelector('.d1p-kinds');
      if (pick) pick.hidden = !on;
      $('does-' + j.slug).textContent = (on || kinds[0]).does;
      $('dev-' + j.slug).hidden = !(on || kinds[0]).coming;
      if ($('also-' + j.slug)) $('also-' + j.slug).hidden = !!on;
    });
    var leftOut = '';
    app.querySelectorAll('[data-set]').forEach(function (b) {
      var s = D.sets.filter(function (x) { return x.id === b.getAttribute('data-set'); })[0], m = setParts(s);
      var own = function (ids) { return ids.filter(function (id) { return !JOB[PART[id].job].required; }).join(); };
      var on = own(m.parts) === own(state.parts);
      b.setAttribute('aria-pressed', String(on));
      if (on && m.left.length) leftOut = 'The D-pad uses two more pins than the knob, so not everything fits. Left out: ' +
        m.left.map(function (id) { return JOB[PART[id].job].the; }).join(', ') + '.';
    });
    if ($('d1p-left-out').textContent !== leftOut) $('d1p-left-out').textContent = leftOut;
    var pad = state.parts.some(function (id) { return PART[id].next; });
    if ($('d1p-next-pick')) $('d1p-next-pick').classList.toggle('on', pad);
    app.setAttribute('data-next', pad ? 'yes' : 'no');
  }

  // The Pico from above, with the pins of the chosen parts lit. The same drawing as in the wiring guide.
  function drawing(res) {
    var by = {}, bad = {}, two = {}, row = 27, top = 46, h = top + 19 * row + 40;
    D.signals.forEach(function (s) { if (s in res.pins && res.used.indexOf(s) >= 0) by[res.pins[s]] = s; });
    res.problems.forEach(function (p) { p.signals.forEach(function (s) { if (s in res.pins) { bad[res.pins[s]] = 1; two[res.pins[s]] = { twice: 'two parts want this pin', plan: 'two parts want this pin', adc: 'cannot measure', group: 'not in one group' }[p.code]; } }); });
    var power = {};
    state.parts.forEach(function (id) { PART[id].wires.forEach(function (w) { if (D.power[w[1]]) power[w[1]] = 1; }); });
    function s(tag, attrs, text) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      if (text != null) n.textContent = text;
      return n;
    }
    var svg = s('svg', { viewBox: '0 0 400 ' + h, role: 'img', 'aria-labelledby': 'd1p-svg-t' });
    svg.appendChild(s('title', { id: 'd1p-svg-t' }, 'The ' + BOARD[state.board].title + ' seen from above, USB port at the top. The lit pins are the ones your parts use. The wiring list below says the same in words.'));
    svg.appendChild(s('rect', { 'class': 'usb', x: 180, y: 2, width: 40, height: 22, rx: 3 }));
    svg.appendChild(s('rect', { 'class': 'pcb', x: 136, y: 14, width: 128, height: h - 22, rx: 9 }));
    function one(n, left, y) {
      var v = D.header[n], gpio = typeof v === 'number', sig = gpio ? by[v] : null, kind, role = '';
      if (gpio) {
        kind = sig ? D.kind[sig] || 'io' : 'none';
        if (sig) role = sig === 'sda' || sig === 'scl' ? shared(sig) : role1(sig);
        else if (res.free.indexOf(v) >= 0) { kind = 'free'; role = 'free'; }
        else if (res.kept[v]) { kind = 'kept'; role = 'for ' + keeper(res.kept[v]); }
        else if (res.aside.indexOf(v) >= 0) { kind = 'kept'; role = KEPT; }
      } else {
        kind = { GND: 'gnd', '3V3': 'v3', VBUS: 'v5' }[v] || 'none';
        role = { '3V3': '3.3 V for the parts', VBUS: power['5V'] ? '5 V from USB' : '', VSYS: power.VSYS ? 'battery power in' : '' }[v] || '';
        if ((v === 'VBUS' && !power['5V'])) kind = 'none';
        if (v === 'VSYS' && power.VSYS) kind = 'v5';
      }
      if (gpio && bad[v]) { kind = 'bad'; role = two[v] || 'taken'; }
      var px = left ? 143 : 257, side = left ? 1 : -1, near = left ? 'start' : 'end', far = left ? 'end' : 'start';
      svg.appendChild(s('rect', { 'class': 'k-' + kind, x: px - 6, y: y - 6, width: 12, height: 12, rx: 3 }));
      svg.appendChild(s('text', { 'class': 'n', x: px + 12 * side, y: y + 4, 'text-anchor': near }, n));
      svg.appendChild(s('text', { 'class': 'g' + (kind === 'none' || kind === 'kept' ? ' d1p-off' : ''), x: px + 28 * side, y: y + 4, 'text-anchor': near }, gpio ? 'GP' + v : v));
      if (role) svg.appendChild(s('text', { 'class': 'r' + (kind === 'free' ? ' f' : kind === 'kept' ? ' d1p-kept' : kind === 'bad' ? ' d1p-badt' : ''), x: px - 13 * side, y: y + 4, 'text-anchor': far }, role));
    }
    for (var i = 0; i < 20; i++) { one(i + 1, true, top + i * row); one(40 - i, false, top + i * row); }
    return svg;
  }

  // The two data wires that many parts share: who is on them.
  function shared(sig) {
    var on = state.parts.map(function (id) { return PART[id]; }).filter(function (p) { return p.pins.indexOf(sig) >= 0; });
    on.sort(function (a, b) { return (b.job === 'screen') - (a.job === 'screen'); });
    var all = on.map(function (p) { return JOB[p.job].label; }), text = all.join(', ');
    return (text.length > 16 ? all[0] + ' + ' + (all.length - 1) + ' more' : text) + ': ' + sig.toUpperCase();
  }

  // The part that a pin is kept for, when that part was not picked.
  function keeper(sig) { 
    if (/^spi_/.test(sig)) return 'a radio or a card';
    if (/^s(da|cl)$/.test(sig)) return 'I2C parts';
    return the(sig);
  }

  // What a wire is for, in two words. OK on a D-pad is the wire of a knob's press.
  function role1(sig) {
    var own = state.parts.map(function (id) { return PART[id]; }).filter(function (p) { return p.roles && p.roles[sig]; })[0];
    return own ? own.roles[sig] : D.role[sig] || sig;
  }

  function where(sig, res) {
    if (sig === null) return ['nothing', ''];
    if (sig === '?') return ['not decided yet', ''];
    if (sig.charAt(0) === '@') return [sig.slice(1) || 'transistor', ''];
    if (D.power[sig]) return [D.power[sig][1], sig === 'GND' ? 'any GND pin' : 'pin ' + D.power[sig][0]];
    return ['GPIO ' + res.pins[sig], 'pin ' + headerPin(res.pins[sig])];
  }

  function wires(p, res) {
    return el('div.prose', {}, el('div.wires', {}, el('table', {},
      el('caption.vh', {}, 'The wires of: ' + p.title),
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'On the part'), el('td'), el('th', { scope: 'col' }, 'On the Pico'), el('th', { scope: 'col' }, el('span.vh', {}, 'Note')))),
      el('tbody', {}, p.wires.map(function (w) {
        var to = where(w[1], res), real = w[1] && !/^[@?]/.test(w[1]);
        return el('tr' + (w[1] === null ? '.w-off' : ''), { style: '--w:var(--w-' + (D.color[w[1]] || 'plain') + ')' },
          el('td', {}, el('span.w-end', {}, w[0])), el('td.w-line', { 'aria-hidden': 'true' }, el('i')),
          el('td', {}, real ? [el('b', {}, to[0]), ' ', el('span.w-pin', {}, to[1])] : el('span.w-none', {}, to[0])), el('td.w-note', {}, w[2]));
      })))));
  }

  function picked() { var by = {}; state.parts.forEach(function (id) { by[PART[id].job] = PART[id]; }); return by; }

  function pinSelect(sig, res) {
    var usual = solve({ board: state.board, parts: state.parts, pins: {} }).pins[sig];
    function set(e) {
      if (+e.target.value === usual) delete state.pins[sig]; else state.pins[sig] = +e.target.value;
      changed();
    }
    return el('label.d1p-move', {}, el('span', {}, role1(sig)), el('select', { id: 'mv-' + sig, on: { change: set } }, HEADER.map(function (g) {
      var here = res.pins[sig] === g, who = D.signals.filter(function (s) { return s !== sig && res.pins[s] === g; })[0];
      var how = !who ? ' (free)' : res.kept[g] === who ? ' (kept for ' + keeper(who) + ')' : res.aside.indexOf(g) >= 0 ? ' (' + KEPT + ')'
        : ' (taken: ' + the(who, picked()).replace(/^the |^an? /, '') + ')';
      return el('option', { value: g, selected: here }, 'GPIO ' + g + ', pin ' + headerPin(g) + (g === usual ? ' (usual)' : how));
    })));
  }

  // Why a pin with nothing on it can still not be chosen.
  function keptNote(res) {
    return !res.next && el('p.d1p-keptnote', {}, 'Choose a pin that says free. Version ' + D.version + ' keeps the other ones for their own parts, also when you did not pick them.');
  }

  function badge(st) { return el('span.badge.' + (st.tone === 'ok' ? 'b-done' : 'b-part'), {}, st.head); }

  // Something to set before the part is used, with its commands.
  function before(p) {
    var b = p.before;
    return b && el('div.warn.d1p-before', {}, el('strong', {}, b.title), el('p', {}, b.text), b.lines.map(function (l) {
      return [el('p', {}, l[0] + ':'), el('pre.d1p-pre', { tabindex: '0', 'aria-label': 'Command: ' + l[0] }, el('code', {}, l[1]))];
    }), el('p', {}, b.end + ' ', el('a', { href: b.link[1], target: '_blank', rel: 'noopener' }, b.link[0]), '.'));
  }

  // How a part talks to the Pico, for one that has no guide yet.
  function talks(p, res) {
    var hex = p.addr.map(function (a) { return '0x' + a; }), n = p.undecided;
    var at = hex.length > 2 ? hex[0] + ' to ' + hex[hex.length - 1] : hex.join(' or ');
    return [el('p.d1p-volts', {}, el('b', {}, 'Connects by: '), { I2C: 'I2C, on SDA and SCL. Address ' + at, SPI: 'SPI', UART: 'a serial wire' }[p.bus] || 'one wire of its own', '.'),
      n ? el('p.d1p-volts', {}, el('b', {}, 'Pins: '), (n === 1 ? 'one pin is' : n + ' pins are') + ' not decided yet.') : null];
  }

  function card(p, res) {
    var own = p.coming ? [] : p.pins.filter(movable);
    return el('article.d1p-card.glass' + (p.coming ? '.d1p-soon' : ''), { id: 'w-' + p.id }, el('h3', {}, p.title), badge(p.status),
      p.coming ? [el('p', {}, D.coming.one), el('p.d1p-volts', {}, p.does)] : null,
      el('p.d1p-volts', {}, el('b', {}, 'Voltage: '), p.volts + '.'), p.coming ? talks(p, res) : null, before(p), wires(p, res),
      el('ul.d1p-tips', {}, p.tips.map(function (t) { return el('li', {}, t); })),
      p.status.text ? el('p.d1p-status', {}, p.status.text) : null,
      p.guide && el('p.d1p-foot', {}, el('a', { href: docs + p.guide }, 'More about this part')),
      own.length ? el('details', { id: 'mvd-' + p.id }, el('summary', {}, 'Use another pin'), own.map(function (s) { return pinSelect(s, res); }), keptNote(res)) : null);
  }

  function changed(quiet) {
    var focus = document.activeElement && document.activeElement.id, open = {};
    app.querySelectorAll('details[id^=mvd-]').forEach(function (d) { open[d.id] = d.open; });
    syncChoices();
    var res = solve(state), board = BOARD[state.board], buy = board.runs ? shopping(state) : null;
    var top = res.problems[0], more = res.problems.slice(1), say = res.ok ? 'These parts fit together.' : top.reason;
    var help = !res.ok && B.fix(state), hands = !PART[state.parts.filter(function (id) { return PART[id].job === 'input'; })[0]].coming;
    var cost = res.ok ? ' About ' + money(buy.low, buy.high) + '.' : '';
    var wait = soon(), who = wait.length > 1 ? 'the parts in development' : wait.length ? B.theOf(wait[0]) : '', still = wait.length > 1 ? D.coming.more : D.coming.one;
    put('d1p-coming', wait.length ? [el('strong', {}, D.coming.badge + ': ' + names(wait) + '.'), ' ' + still + (hands ? '' : ' It is all the controls this build has, so nobody can use the build until then.') + (res.ok ? ' \u201cTry this build\u201d opens ' + (!hands ? 'with the knob instead' + (wait.length > 1 ? ', and without the others.' : '.') : 'without ' + (wait.length > 1 ? 'them.' : 'it.')) : '')] : []);
    put('d1p-coming-wire', wait.length ? 'Do not wire up ' + who + ' yet. The pins can still change.' : []);
    put('d1p-coming-cmds', !hands ? 'There is nothing to type yet. This build has no controls until the software for ' + 'the small keyboard' + ' is there.' : wait.length ? 'There is nothing to type for ' + who + ' yet.' : []);
    put('d1p-coming-buy', wait.length ? 'Wait before you buy ' + who + '. The prices below do not count ' + (wait.length > 1 ? 'them.' : 'it.') : []);
    put('d1p-coming-sim', wait.length ? 'The simulator opens ' + (hands ? 'without ' + who : 'with the knob' + (wait.length > 1 ? ', and without ' : ' instead of ') + who) + ', because there is no software to show yet.' : []);
    app.setAttribute('data-ok', res.ok ? 'yes' : 'no');
    put('d1p-say', [el('strong', {}, say), ' ', res.ok ? B.count(res) + cost : top.help]);
    put('d1p-bar-t', [el('strong', {}, say), ' ', el('span', {}, res.ok ? res.used.length + ' of ' + HEADER.length + ' pins used.' + cost : top.help)]);
    $('d1p-look').textContent = res.ok ? 'See the result' : 'See more';

    put('d1p-why', res.ok ? [] : [board.runs ? null : el('p', {}, board.why),
      more.length ? el('details', { id: 'mvd-why' }, el('summary', { id: 'd1p-more-why' }, 'and ' + more.length + ' more'), el('ul', {}, more.map(function (p) { return el('li', {}, p.text); }))) : null,
      help && el('button.btn.btn-ghost', { type: 'button', on: { click: function () { state = help.choice; changed(); $('d1p-say').focus(); } } }, help.label)]);
    $('d1p-why').hidden = res.ok;
    put('d1p-notes', res.ok ? res.notes.map(function (n) { return el('li', {}, n); }) : []);
    $('d1p-notes').hidden = !res.ok || !res.notes.length;
    $('d1p-pic').hidden = !board.runs;
    put('d1p-svg', board.runs ? drawing(res) : []);
    $('d1p-odd').hidden = !odd;

    $('d1p-result').hidden = !board.runs;
    var picked = state.parts.map(function (id) { return PART[id]; });
    // A refused build shows no wiring to follow, only the parts whose pins can be put right.
    put('d1p-cards', res.ok ? picked.map(function (p) { return card(p, res); }) : board.runs ? picked.filter(function (p) {
      return p.pins.some(function (s) { return s in state.pins; });
    }).map(function (p) {
      return el('article.d1p-card.glass', {}, el('h3', {}, p.title), el('p.d1p-volts', {}, 'Choose a pin that is free.'), el('details', { id: 'mvd-' + p.id, open: true },
        el('summary', {}, 'Use another pin'), p.pins.filter(movable).map(function (s) { return pinSelect(s, res); }), keptNote(res)));
    }) : []);
    $('d1p-rest').hidden = !res.ok;
    app.querySelectorAll('[data-try]').forEach(function (a) { a.hidden = !res.ok; a.href = a.getAttribute('data-try') + toLink(state); });
    if (res.ok) {
      ['d1p-cmds-box', 'd1p-cmds-tried', 'd1p-cmds-copy', 'd1p-cmds-lead'].forEach(function (id) { $(id).hidden = !hands; });
      put('d1p-cmds', commands(state, res).join('\n'));
      var vibeOnly = !res.next && res.moves.some(function (m) { return m[0] === 'vibe'; }) && !has('motor');
      put('d1p-cmds-note', vibeOnly ? 'The pin for a vibration motor moves too, although you did not pick one. Otherwise the software would still use the battery\u2019s pin for it.' : '');
      put('d1p-before', picked.filter(function (p) { return p.before; }).map(function (p) { return [el('h3', {}, p.title), before(p)]; }));
      put('d1p-buy', buy.list.map(function (b) {
        return el('tr', {}, el('td', {}, b.what, b.note ? el('small', {}, b.note) : null), el('td', {}, b.find ? el('code', {}, b.find) : 'Any electronics kit'),
          el('td', {}, b.price ? [b.price, b.when ? el('small', {}, b.when) : null] : el('span.d1p-none', {}, 'no price')));
      }).concat(buy.wait.map(function (b) {
        return el('tr.d1p-later', {}, el('td', {}, b.what, el('small', {}, D.coming.badge + '. Wait before you buy.')), el('td', {}, b.find ? el('code', {}, b.find) : 'Any electronics kit'),
          el('td', {}, el('span.d1p-none', {}, 'wait')));
      })));
      put('d1p-total', ['About ' + money(buy.low, buy.high), el('small', {}, buy.open ? many(buy.open, 'thing', 'things') + ' without a price not counted' : 'before shipping and tax')]);
    }
    Object.keys(open).forEach(function (id) { if (open[id] && $(id)) $(id).open = true; });
    if (focus && $(focus) && document.activeElement !== $(focus)) $(focus).focus();
    if (!quiet) { odd = false; $('d1p-odd').hidden = true; history.replaceState(null, '', toLink(state)); }
  }

  // ---- copy, print, share ----------------------------------------------------------------

  function wiringText() {
    var res = solve(state);
    return [BOARD[state.board].title + ', Phylax D1 ' + (res.next && D.next ? 'with a D-pad. ' + D.next : D.version), ''].concat(state.parts.map(function (id) {
      var p = PART[id];
      return p.title + (p.coming ? ' (' + D.coming.badge.toLowerCase() + ')\n  ' + D.coming.one : '') + '\n' + p.wires.map(function (w) {
        var to = where(w[1], res);
        return '  ' + w[0] + ' -> ' + to[0] + (to[1] ? ' (' + to[1] + ')' : '') + (w[2] ? '. ' + w[2] : '');
      }).join('\n') + '\n' + (p.before ? '  ' + p.before.title + '. ' + p.before.text + '\n' + p.before.lines.map(function (l) { return '  ' + l[0] + ': ' + l[1] + '\n'; }).join('') + '  ' + p.before.end + ' ' + p.before.link[1] + '\n' : '');
    })).join('\n');
  }
  function buyText() {
    var b = shopping(state);
    return b.list.map(function (x) { return '- ' + x.what + (x.price ? ', ' + x.price : ', no price') + (x.find ? ' (search: ' + x.find + ')' : ''); }).join('\n') +
      (b.wait.length ? '\n\n' + D.coming.badge + ', wait before you buy:\n' + b.wait.map(function (x) { return '- ' + x.what; }).join('\n') : '') +
      '\n\nAbout ' + money(b.low, b.high) + '. Estimates from ' + D.when + ', US dollars, before shipping and tax' + (b.open ? ', without the things that have no price' : '') + '.';
  }
  var TEXT = {
    link: function () { return location.href.split('#')[0] + toLink(state); },
    wiring: wiringText, buy: buyText, cmds: function () { return commands(state, solve(state)).join('\n'); }
  };
  function copy(btn) {
    var text = TEXT[btn.getAttribute('data-copy')]();
    function done(ok) {
      $('d1p-copied').textContent = ok ? 'Copied.' : 'Your browser did not allow copying.';
      var was = btn.getAttribute('data-label') || btn.textContent;
      btn.setAttribute('data-label', was);
      btn.textContent = ok ? 'Copied' : 'Could not copy';
      clearTimeout(btn.timer);
      btn.timer = setTimeout(function () { btn.textContent = was; $('d1p-copied').textContent = ''; }, 1800);
    }
    function old() {
      var t = el('textarea', { readonly: true, style: 'position:fixed;top:0;opacity:0' });
      t.value = text;
      document.body.appendChild(t);
      t.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { /* said below */ }
      t.remove();
      btn.focus();
      done(ok);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { done(true); }, old); else old();
  }
  app.querySelectorAll('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { copy(b); }); });
  $('d1p-look').addEventListener('click', function () { $('d1p-say').focus({ preventScroll: true }); $('d1p-view').scrollIntoView(); });
  $('d1p-print').addEventListener('click', function () { window.print(); });
  // Paper is white: print the light page whatever is on the screen.
  var theme = null;
  addEventListener('beforeprint', function () { theme = document.documentElement.getAttribute('data-theme'); document.documentElement.setAttribute('data-theme', 'light'); });
  addEventListener('afterprint', function () { if (theme) document.documentElement.setAttribute('data-theme', theme); else document.documentElement.removeAttribute('data-theme'); });

  function read() {
    var r = fromLink(location.hash);
    state = r.choice;
    odd = r.odd;
    changed(true);
  }
  if (window.IntersectionObserver) new IntersectionObserver(function (es) {
    app.querySelector('.d1p-bar').classList.toggle('away', es[es.length - 1].isIntersecting);
  }, { rootMargin: '100000px 0px 0px 0px' }).observe($('d1p-say'));       // in sight, or already scrolled past
  put('d1p-left', D.left_out.map(function (p) { return el('li', {}, el('b', {}, p.title + '.'), ' ' + p.why); }));
  buildChoices();
  read();
  addEventListener('hashchange', function () {
    if (location.hash.indexOf('=') > 0) read();
    else history.replaceState(null, '', toLink(state));       // "Skip to content" and the like: keep the build in the address
  });
  app.hidden = false;
})();
