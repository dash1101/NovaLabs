// The Phylax D1 part picker (d1-parts.html).
//
// The page carries its data in <script id="d1p-data">, put together by site/d1_parts.py from the pin tables, the
// software's own table of parts and the price list. No pin, part or price is written in this file.
//
// The first half is the rules: solve() takes a choice and gives back every pin, or the reasons why it cannot work.
// It touches nothing on the page, and site/test_d1_parts.py runs every combination through it.
(function () {
  'use strict';

  var D = JSON.parse(document.getElementById('d1p-data').textContent);
  var HEADER = D.header.filter(function (h) { return typeof h === 'number'; }).sort(function (a, b) { return a - b; });
  var PART = {}, JOB = {}, BOARD = {}, OWNER = {};
  D.parts.forEach(function (p) { PART[p.id] = p; });
  D.jobs.forEach(function (j) { JOB[j.slug] = j; });
  D.boards.forEach(function (b) { BOARD[b.id] = b; });
  D.parts.forEach(function (p) { p.pins.forEach(function (s) { (OWNER[s] = OWNER[s] || {})[p.job] = 1; }); });

  // ---- the rules ----------------------------------------------------------------

  // Which pin can do what on an RP2350, the same rules as "d1 pins check".
  function i2c(g) { return { bus: (g >> 1) % 2, role: g % 2 }; }                    // role 0 SDA, 1 SCL
  function spi(g) { return { bus: (g >> 3) % 2, role: g % 4 }; }                    // role 0 MISO, 2 SCK, 3 MOSI
  function uart(g) { return { bus: (((g >> 2) + 1) >> 1) & 1, role: g % 4 }; }      // role 0 TX, 1 RX
  function adc(g) { return g >= 26 && g <= 28; }

  function jobOf(sig) { var o = Object.keys(OWNER[sig] || {}); return o.length === 1 ? JOB[o[0]] : null; }
  function the(sig) { var j = jobOf(sig); return j ? j.the : D.set_aside[sig] || 'a wire that several parts share'; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // A wire of a part's own can go to another pin. Wires that parts share, and the two of the GPS, have to stay
  // where they are: they only work in groups, and no other complete group is free.
  function movable(sig) {
    return !!jobOf(sig) && ['sda', 'scl', 'gps_tx', 'gps_rx'].indexOf(sig) < 0;
  }

  // choice: { board: id, parts: [part id], pins: { signal: GPIO chosen by hand } }
  function solve(choice) {
    var board = BOARD[choice.board], out = { ok: false, problems: [], pins: {}, moves: [], used: [], free: [], notes: [] };
    function no(code, text, sigs) { out.problems.push({ code: code, text: text, signals: sigs || [] }); }

    if (!board) { no('board', 'The picker does not know this board.'); return out; }
    if (!board.runs) { no(board.code, board.why); return out; }

    var parts = choice.parts.map(function (id) { return PART[id]; }), jobs = {}, needs = {};
    if (parts.indexOf(undefined) >= 0) { no('part', 'The picker does not know one of these parts.'); return out; }
    parts.forEach(function (p) {
      if (jobs[p.job]) no('job', 'Only one part can be ' + JOB[p.job].the + ', and there are two here.');
      jobs[p.job] = p;
      p.pins.forEach(function (s) { needs[s] = 1; });
    });
    D.jobs.forEach(function (j) { if (j.required && !jobs[j.slug]) no('job', 'A Phylax D1 needs ' + j.the + '.'); });

    // Every pin the software counts as taken, whether its part is there or not: this version cannot be told that a
    // part is missing. What was moved by hand comes on top.
    var base = D.profiles[board.profile], pins = {}, hand = {};
    Object.keys(base).forEach(function (s) { pins[s] = base[s]; });
    Object.keys(choice.pins || {}).forEach(function (s) {
      if (needs[s]) { pins[s] = choice.pins[s]; hand[s] = 1; }
    });
    function at(g) { return Object.keys(pins).filter(function (s) { return pins[s] === g; }); }
    function free(want) {
      var f = HEADER.filter(function (g) { return !at(g).length; });
      return f.indexOf(want) >= 0 ? want : f[0];
    }

    // The battery level needs a pin that can measure, and all of those have a job. One that can work anywhere makes room.
    if (needs.battery && !('battery' in pins && !hand.battery)) {
      var tries = hand.battery ? [pins.battery] : [D.suggest.battery].concat(HEADER.filter(adc).reverse());
      delete pins.battery;
      var spot = tries.filter(function (g) {
        return at(g).every(function (s) { return (s === 'vibe' || s === 'buzzer') && !hand[s]; });
      })[0];
      if (spot === undefined && !hand.battery) {
        no('pins', 'There are not enough pins that can measure a voltage. Only GPIO 26, 27 and 28 can, and all three are taken.', ['battery']);
      } else {
        if (spot === undefined) spot = tries[0];
        var out_of_the_way = adc(spot) ? at(spot).filter(function (s) { return (s === 'vibe' || s === 'buzzer') && !hand[s]; }) : [];
        pins.battery = spot;
        out_of_the_way.forEach(function (s) {
          var to = free(D.suggest[s]);
          if (to === undefined) no('pins', 'There are not enough free pins. ' + cap(the(s)) + ' has to make room for the battery level, and there is no pin left for it.', [s]);
          else pins[s] = to;
        });
      }
    }
    // The parts that have no pin of their own yet.
    D.signals.forEach(function (s) {
      if (!needs[s] || s in pins || s === 'battery') return;
      var to = free(D.suggest[s]);
      if (to === undefined) no('pins', 'There are not enough free pins. None is left for ' + the(s) + '.', [s]);
      else pins[s] = to;
    });

    // Then the same questions the device asks.
    var seen = {};
    D.signals.forEach(function (s) {
      if (!(s in pins)) return;
      var g = pins[s];
      if (HEADER.indexOf(g) < 0) {
        no('reserved', 'GPIO ' + g + ' is not a pin you can use on this board. ' + cap(the(s)) + ' needs another one.', [s]);
        return;
      }
      if (g in seen) {
        var late = hand[s] || !hand[seen[g]] ? s : seen[g], first = late === s ? seen[g] : s;
        var a = the(late), b = the(first);
        var text = a === b ? 'GPIO ' + g + ' cannot do two jobs, and two wires of ' + a + ' want it.'
          : 'GPIO ' + g + ' cannot do two jobs. ' + cap(a) + ' would go there, and it is already the pin for ' + b + '.';
        if (a !== b && !needs[first]) text += ' You did not pick that part, but version ' + D.version + ' keeps the pin for it all the same.';
        no('twice', text, [late, first]);
        return;
      }
      seen[g] = s;
    });
    if (i2c(pins.sda).bus !== i2c(pins.scl).bus || i2c(pins.sda).role !== 0 || i2c(pins.scl).role !== 1)
      no('group', 'SDA and SCL have to be two neighbors, with SDA on the even number.', ['sda', 'scl']);
    var c = spi(pins.spi_sck), o = spi(pins.spi_mosi), m = spi(pins.spi_miso);
    if (c.bus !== o.bus || c.bus !== m.bus || c.role !== 2 || o.role !== 3 || m.role !== 0)
      no('group', 'The three wires that the radios and the card slot share have to come from the same group of pins.', ['spi_sck', 'spi_mosi', 'spi_miso']);
    var t = uart(pins.gps_tx), r = uart(pins.gps_rx);
    if (t.bus !== r.bus || t.role !== 0 || r.role !== 1)
      no('group', 'The two wires of the GPS have to be a pair that belongs to the same serial port.', ['gps_tx', 'gps_rx']);
    if ('battery' in pins && !adc(pins.battery))
      no('adc', 'GPIO ' + pins.battery + ' cannot measure a voltage, so it cannot show the battery level. Only GPIO 26, 27 and 28 can.', ['battery']);

    out.pins = pins;
    out.used = D.signals.filter(function (s) { return needs[s] && s in pins; });
    out.free = HEADER.filter(function (g) { return !at(g).length; });
    out.moves = D.signals.filter(function (s) { return s in pins && pins[s] !== base[s]; }).map(function (s) { return [s, pins[s]]; });
    out.notes = D.notes.filter(function (n) {
      return n['if'].every(function (k) { return k.indexOf('board:') ? jobs[k] : k.slice(6) === board.id; });
    }).map(function (n) { return n.text; });
    out.ok = !out.problems.length;
    return out;
  }

  // What to type on the device. Only commands of the released version.
  function commands(choice, res) {
    var screen = choice.parts.filter(function (id) { return PART[id].job === 'screen'; })[0];
    return ['d1 display ' + screen]
      .concat(res.moves.map(function (m) { return 'd1 pins set ' + m[0] + ' ' + m[1]; }))
      .concat(['d1 pins check', 'd1 service restart']);
  }

  // What to buy, each thing once, and what the things with a known price come to.
  function shopping(choice) {
    var seen = {}, list = [], low = 0, high = 0, open = 0;
    var from = [BOARD[choice.board]].concat(choice.parts.map(function (id) { return PART[id]; }), [{ buy: D.base }]);
    from.forEach(function (f) {
      f.buy.forEach(function (b) {
        if (seen[b.name]) return;
        seen[b.name] = 1;
        list.push(b);
        if (b.price) { low += b.low; high += b.high; } else open++;
      });
    });
    return { list: list, low: low, high: high, open: open };
  }

  // ---- the choice in the address ----------------------------------------------------
  // #board=pico2_w&parts=ssd1309,ec11,cc1101&pins=led:2. It stays in the browser: the part after # is never sent.

  function starter() {
    return { board: D.boards[0].id, parts: D.jobs.filter(function (j) { return j.required; }).map(function (j) { return first(j.slug).id; }), pins: {} };
  }
  function first(job) { return D.parts.filter(function (p) { return p.job === job; })[0]; }
  function inOrder(ids) { return D.parts.filter(function (p) { return ids.indexOf(p.id) >= 0; }).map(function (p) { return p.id; }); }

  function toLink(c) {
    var pins = Object.keys(c.pins).map(function (s) { return s + ':' + c.pins[s]; });
    return '#board=' + c.board + '&parts=' + inOrder(c.parts).join(',') + (pins.length ? '&pins=' + pins.join(',') : '');
  }
  // Gives the choice, and whether something in the link had to be left out.
  function fromLink(hash) {
    var c = starter(), odd = false, q = {};
    hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('='), v;
      if (i < 1) return;
      try { v = decodeURIComponent(kv.slice(i + 1)); } catch (e) { odd = true; return; }
      q[kv.slice(0, i)] = v;
    });
    if ('board' in q) { if (Object.prototype.hasOwnProperty.call(BOARD, q.board)) c.board = q.board; else odd = true; }
    (q.parts || '').split(',').forEach(function (id) {
      if (!id) return;
      if (!Object.prototype.hasOwnProperty.call(PART, id)) { odd = true; return; }
      var had = c.parts.filter(function (o) { return PART[o].job === PART[id].job; })[0];
      if (had && !JOB[PART[id].job].required) odd = true;               // two for one job: the last one stays
      c.parts = c.parts.filter(function (o) { return o !== had; }).concat(id);
    });
    c.parts = inOrder(c.parts);
    (q.pins || '').split(',').forEach(function (kv) {
      if (!kv) return;
      var m = /^(\w+):(\d{1,2})$/.exec(kv);
      var fits = m && D.signals.indexOf(m[1]) >= 0 && movable(m[1]) && c.parts.some(function (id) { return PART[id].pins.indexOf(m[1]) >= 0; });
      if (fits) c.pins[m[1]] = +m[2]; else odd = true;
    });
    return { choice: c, odd: odd };
  }

  window.D1Parts = { data: D, solve: solve, commands: commands, shopping: shopping, movable: movable, toLink: toLink, fromLink: fromLink, starter: starter };

  // ---- the page -----------------------------------------------------------------------

  var app = document.getElementById('d1p');
  if (!app) return;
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
  function headerPin(g) { return D.header.indexOf(g); }
  function money(low, high) { return '$' + low + ' to $' + high; }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more); }

  // The parts for sale of one kind, as one row with a check mark; more than one kind gets a small choice under it.
  function choose(job, id) {
    state.parts = inOrder(state.parts.filter(function (o) { return PART[o].job !== job; }).concat(id || []));
    Object.keys(state.pins).forEach(function (s) {
      if (!state.parts.some(function (o) { return PART[o].pins.indexOf(s) >= 0; })) delete state.pins[s];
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
    put('d1p-sets', D.sets.map(function (s) {
      return el('button.d1p-set', { type: 'button', 'data-set': s.id, on: { click: function () {
        state.parts = inOrder(starter().parts.concat(s.parts));
        state.pins = {};
        changed();
      } } }, el('b', {}, s.title), el('small', {}, s.text));
    }));
    put('d1p-groups', D.groups.map(function (g) {
      return el('fieldset.d1p-group', {}, el('legend', {}, g.title), D.jobs.filter(function (j) { return j.group === g.id; }).map(row));
    }));
  }

  function row(j) {
    var kinds = D.parts.filter(function (p) { return p.job === j.slug; }), several = kinds.length > 1;
    var small = el('small', { id: 'does-' + j.slug });
    var title = several ? { screen: 'OLED screen', gps: 'GPS' }[j.slug] || j.label : kinds[0].title;
    var kindsBox = several && el('span.d1p-kinds', { role: 'group', 'aria-label': 'Which ' + title }, kinds.map(function (p) {
      return el('label', {}, el('input', { type: 'radio', name: 'd1p-' + j.slug, value: p.id, on: { change: function () { choose(j.slug, p.id); } } }), el('span', {}, p.pick));
    }));
    if (j.required) return el('div.d1p-row.d1p-fixed', { 'data-job': j.slug }, el('i', { 'aria-hidden': 'true' }), el('span.d1p-t', {}, el('b', {}, title), el('em', {}, 'always'), small, kindsBox));
    return el('div.d1p-part', { 'data-job': j.slug },
      el('label.d1p-row', {}, el('input', { type: 'checkbox', value: j.slug, on: { change: function (e) { choose(j.slug, e.target.checked ? kinds[0].id : null); } } }),
        el('span.d1p-t', {}, el('b', {}, title), small)), kindsBox);
  }

  function syncChoices() {
    app.querySelectorAll('input[name=d1p-board]').forEach(function (i) { i.checked = i.value === state.board; });
    if (!BOARD[state.board].runs) $('d1p-more').open = true;
    D.jobs.forEach(function (j) {
      var box = app.querySelector('#d1p-groups [data-job="' + j.slug + '"]'), kinds = D.parts.filter(function (p) { return p.job === j.slug; });
      var on = kinds.filter(function (p) { return has(p.id); })[0];
      var check = box.querySelector('input[type=checkbox]');
      if (check) check.checked = !!on;
      box.querySelectorAll('input[type=radio]').forEach(function (r) { r.checked = !!on && r.value === on.id; });
      var pick = box.querySelector('.d1p-kinds');
      if (pick) pick.hidden = !on;
      $('does-' + j.slug).textContent = (on || kinds[0]).does;
    });
    app.querySelectorAll('[data-set]').forEach(function (b) {
      var s = D.sets.filter(function (x) { return x.id === b.getAttribute('data-set'); })[0];
      var own = state.parts.filter(function (id) { return !JOB[PART[id].job].required; });
      b.setAttribute('aria-pressed', String(own.length === s.parts.length && s.parts.every(has)));
    });
  }

  // The Pico from above, with the pins of the chosen parts lit. The same drawing as in the wiring guide.
  function drawing(res) {
    var by = {}, bad = {}, row = 27, top = 46, h = top + 19 * row + 40;
    D.signals.forEach(function (s) { if (s in res.pins && res.used.indexOf(s) >= 0) by[res.pins[s]] = s; });
    res.problems.forEach(function (p) { p.signals.forEach(function (s) { if (s in res.pins) bad[res.pins[s]] = 1; }); });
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
        if (sig) role = sig === 'sda' || sig === 'scl' ? (has('pn532') ? D.role[sig] : 'Screen: ' + sig.toUpperCase()) : D.role[sig];
        else if (res.free.indexOf(v) >= 0) { kind = 'free'; role = 'free'; }
      } else {
        kind = { GND: 'gnd', '3V3': 'v3', VBUS: 'v5' }[v] || 'none';
        role = { '3V3': '3.3 V for the parts', VBUS: power['5V'] ? '5 V from USB' : '', VSYS: power.VSYS ? 'battery power in' : '' }[v] || '';
        if ((v === 'VBUS' && !power['5V'])) kind = 'none';
        if (v === 'VSYS' && power.VSYS) kind = 'v5';
      }
      if (gpio && bad[v]) { kind = 'bad'; role = 'two parts want this pin'; if (at1(v)) role = 'does not work here'; }
      var px = left ? 143 : 257, side = left ? 1 : -1, near = left ? 'start' : 'end', far = left ? 'end' : 'start';
      svg.appendChild(s('rect', { 'class': 'k-' + kind, x: px - 6, y: y - 6, width: 12, height: 12, rx: 3 }));
      svg.appendChild(s('text', { 'class': 'n', x: px + 12 * side, y: y + 4, 'text-anchor': near }, n));
      svg.appendChild(s('text', { 'class': 'g' + (kind === 'none' ? ' d1p-off' : ''), x: px + 28 * side, y: y + 4, 'text-anchor': near }, gpio ? 'GP' + v : v));
      if (role) svg.appendChild(s('text', { 'class': 'r' + (kind === 'free' ? ' f' : kind === 'bad' ? ' d1p-badt' : ''), x: px - 13 * side, y: y + 4, 'text-anchor': far }, role));
    }
    function at1(g) { return D.signals.filter(function (x) { return res.pins[x] === g; }).length < 2; }
    for (var i = 0; i < 20; i++) { one(i + 1, true, top + i * row); one(40 - i, false, top + i * row); }
    return svg;
  }

  function where(sig, res) {
    if (sig === null) return ['nothing', ''];
    if (sig.charAt(0) === '@') return [sig.slice(1) || 'transistor', ''];
    if (D.power[sig]) return [D.power[sig][1], sig === 'GND' ? 'any GND pin' : 'pin ' + D.power[sig][0]];
    return ['GPIO ' + res.pins[sig], 'pin ' + headerPin(res.pins[sig])];
  }

  function wires(p, res) {
    return el('div.prose', {}, el('div.wires', {}, el('table', {},
      el('caption.vh', {}, 'The wires of: ' + p.title),
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'On the part'), el('td'), el('th', { scope: 'col' }, 'On the Pico'), el('th', { scope: 'col' }, el('span.vh', {}, 'Note')))),
      el('tbody', {}, p.wires.map(function (w) {
        var to = where(w[1], res), real = w[1] && w[1].charAt(0) !== '@';
        return el('tr' + (w[1] === null ? '.w-off' : ''), { style: '--w:var(--w-' + (D.color[w[1]] || 'plain') + ')' },
          el('td', {}, el('span.w-end', {}, w[0])), el('td.w-line', { 'aria-hidden': 'true' }, el('i')),
          el('td', {}, real ? [el('b', {}, to[0]), ' ', el('span.w-pin', {}, to[1])] : el('span.w-none', {}, to[0])), el('td.w-note', {}, w[2]));
      })))));
  }

  function pinSelect(sig, res) {
    var usual = solve({ board: state.board, parts: state.parts, pins: {} }).pins[sig];
    function set(e) {
      if (+e.target.value === usual) delete state.pins[sig]; else state.pins[sig] = +e.target.value;
      changed();
    }
    return el('label.d1p-move', {}, el('span', {}, D.role[sig] || sig), el('select', { id: 'mv-' + sig, on: { change: set } }, HEADER.map(function (g) {
      var here = res.pins[sig] === g, who = D.signals.filter(function (s) { return s !== sig && res.pins[s] === g; })[0];
      return el('option', { value: g, selected: here }, 'GPIO ' + g + ', pin ' + headerPin(g) + (g === usual ? ' (usual)' : who ? ' (taken: ' + the(who).replace(/^the |^an? /, '') + ')' : ' (free)'));
    })));
  }

  function badge(st) { return el('span.badge.' + (st.tone === 'ok' ? 'b-done' : 'b-part'), {}, st.head); }

  // Something to set before the part is used, with its commands.
  function before(p) {
    var b = p.before;
    return b && el('div.warn.d1p-before', {}, el('strong', {}, b.title), el('p', {}, b.text), b.lines.map(function (l) {
      return [el('p', {}, l[0] + ':'), el('pre.d1p-pre', { tabindex: '0', 'aria-label': 'Command: ' + l[0] }, el('code', {}, l[1]))];
    }), el('p', {}, b.end + ' ', el('a', { href: b.link[1], target: '_blank', rel: 'noopener' }, b.link[0]), '.'));
  }

  function card(p, res) {
    var own = p.pins.filter(movable);
    return el('article.d1p-card.glass', { id: 'w-' + p.id }, el('h3', {}, p.title), badge(p.status),
      el('p.d1p-volts', {}, el('b', {}, 'Voltage: '), p.volts + '.'), before(p), wires(p, res),
      el('ul.d1p-tips', {}, p.tips.map(function (t) { return el('li', {}, t); })),
      p.status.text ? el('p.d1p-status', {}, p.status.text) : null,
      el('p.d1p-foot', {}, el('a', { href: docs + p.guide }, 'More about this part')),
      own.length ? el('details', { id: 'mvd-' + p.id }, el('summary', {}, 'Use another pin'), own.map(function (s) { return pinSelect(s, res); })) : null);
  }

  function changed(quiet) {
    var focus = document.activeElement && document.activeElement.id, open = {};
    app.querySelectorAll('details[id^=mvd-]').forEach(function (d) { open[d.id] = d.open; });
    syncChoices();
    var res = solve(state), board = BOARD[state.board], buy = board.runs ? shopping(state) : null;
    var say = res.ok ? 'These parts fit together.' : 'This cannot work.';
    var short = res.ok ? many(res.used.length, 'pin', 'pins') + ' used, ' + (res.free.length || 'none') + ' free. About ' + money(buy.low, buy.high) + '.' : '';
    app.setAttribute('data-ok', res.ok ? 'yes' : 'no');
    put('d1p-say', [el('strong', {}, say), ' ', res.ok ? short : null]);
    put('d1p-bar-t', [el('strong', {}, say), ' ', el('span', {}, res.ok ? short : 'See why.')]);

    put('d1p-why', res.ok ? [] : [res.problems.map(function (p) { return el('p', {}, p.text); }),
      el('button.btn.btn-ghost', { type: 'button', on: { click: function () {
        if (board.runs) state.pins = {}; else state.board = D.boards[0].id;
        changed();
        $('d1p-say').focus();
      } } }, board.runs ? 'Put the pins back' : 'Use a Pico 2 W instead')]);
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
        el('summary', {}, 'Use another pin'), p.pins.filter(movable).map(function (s) { return pinSelect(s, res); })));
    }) : []);
    $('d1p-rest').hidden = !res.ok;
    if (res.ok) {
      put('d1p-cmds', commands(state, res).join('\n'));
      var vibeOnly = res.moves.some(function (m) { return m[0] === 'vibe'; }) && !has('motor');
      put('d1p-cmds-note', vibeOnly ? 'The pin for a vibration motor moves too, although you did not pick one. Otherwise the software would still use the battery\u2019s pin for it.' : '');
      put('d1p-before', picked.filter(function (p) { return p.before; }).map(function (p) { return [el('h3', {}, p.title), before(p)]; }));
      put('d1p-buy', buy.list.map(function (b) {
        return el('tr', {}, el('td', {}, b.what, b.note ? el('small', {}, b.note) : null), el('td', {}, b.find ? el('code', {}, b.find) : 'Any electronics kit'),
          el('td', {}, b.price ? [b.price, b.when ? el('small', {}, b.when) : null] : el('span.d1p-none', {}, 'no price')));
      }));
      put('d1p-total', ['About ' + money(buy.low, buy.high), el('small', {}, buy.open ? many(buy.open, 'thing', 'things') + ' without a price not counted' : 'before shipping and tax')]);
    }
    Object.keys(open).forEach(function (id) { if (open[id] && $(id)) $(id).open = true; });
    if (focus && $(focus) && document.activeElement !== $(focus)) $(focus).focus();
    if (!quiet) { odd = false; $('d1p-odd').hidden = true; history.replaceState(null, '', toLink(state)); }
  }

  // ---- copy, print, share ----------------------------------------------------------------

  function wiringText() {
    var res = solve(state);
    return [BOARD[state.board].title + ', Phylax D1 ' + D.version, ''].concat(state.parts.map(function (id) {
      var p = PART[id];
      return p.title + '\n' + p.wires.map(function (w) {
        var to = where(w[1], res);
        return '  ' + w[0] + ' -> ' + to[0] + (to[1] ? ' (' + to[1] + ')' : '') + (w[2] ? '. ' + w[2] : '');
      }).join('\n') + '\n' + (p.before ? '  ' + p.before.title + '. ' + p.before.text + '\n' + p.before.lines.map(function (l) { return '  ' + l[0] + ': ' + l[1] + '\n'; }).join('') + '  ' + p.before.end + ' ' + p.before.link[1] + '\n' : '');
    })).join('\n');
  }
  function buyText() {
    var b = shopping(state);
    return b.list.map(function (x) { return '- ' + x.what + (x.price ? ', ' + x.price : ', no price') + (x.find ? ' (search: ' + x.find + ')' : ''); }).join('\n') +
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
