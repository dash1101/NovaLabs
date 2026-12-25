// A Phylax D1 built from chosen parts: the rules, and the choice as an address. The part picker (d1-parts.html) and the
// simulator (d1-sim.html) both use it, so a build means the same on both.
//
// The page carries its data in <script id="d1p-data">, put together by site/d1_parts.py from the pin tables, the
// software's own table of parts and the price list. No pin, part or price is written in this file.
//
// solve() takes a choice and gives back every pin, or the reasons why it cannot work. Nothing here touches the page,
// and site/test_d1_parts.py runs every combination through it.
(function () {
  'use strict';

  var D = JSON.parse(document.getElementById('d1p-data').textContent);
  var HEADER = D.header.filter(function (h) { return typeof h === 'number'; }).sort(function (a, b) { return a - b; });
  var PART = {}, JOB = {}, BOARD = {}, OWNER = {}, LATER = {};
  D.parts.forEach(function (p) { PART[p.id] = p; });
  D.jobs.forEach(function (j) { JOB[j.slug] = j; });
  D.boards.forEach(function (b) { BOARD[b.id] = b; });
  // Whose wire is it? A part whose software is still being written ("coming") owns nothing in the software people have,
  // so it is kept apart: it changes no pin and no command of a build without it.
  D.parts.forEach(function (p) { var o = p.coming ? LATER : OWNER; p.pins.forEach(function (s) { (o[s] = o[s] || {})[p.job] = 1; }); });

  // ---- the rules ----------------------------------------------------------------

  // Which pin can do what on an RP2350, the same rules as "d1 pins check".
  function i2c(g) { return { bus: (g >> 1) % 2, role: g % 2 }; }                    // role 0 SDA, 1 SCL
  function spi(g) { return { bus: (g >> 3) % 2, role: g % 4 }; }                    // role 0 MISO, 2 SCK, 3 MOSI
  function uart(g) { return { bus: (((g >> 2) + 1) >> 1) & 1, role: g % 4 }; }      // role 0 TX, 1 RX
  function adc(g) { return g >= 26 && g <= 28; }

  function jobOf(sig) { var o = Object.keys(OWNER[sig] || LATER[sig] || {}); return o.length === 1 ? JOB[o[0]] : null; }
  // What a wire belongs to, in words. `picked` is job -> part: a D-pad has a name of its own.
  function the(sig, picked) {
    var j = jobOf(sig), p = j && picked && picked[j.slug];
    return p && p.the && p.pins.indexOf(sig) >= 0 ? p.the : j ? j.the : D.set_aside[sig] || 'a wire that several parts share';
  }
  function theOf(p) { return p.the || JOB[p.job].the; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // A wire of a part's own can go to another pin. Wires that parts share, and the two of the GPS, have to stay
  // where they are: they only work in groups, and no other complete group is free.
  function movable(sig) {
    return !!OWNER[sig] && !!jobOf(sig) && ['sda', 'scl', 'gps_tx', 'gps_rx'].indexOf(sig) < 0;
  }

  // Does this build have the wire from a part that can use another pin? A coming part stays where the software means to have it.
  function wired(ids, sig) { return ids.some(function (id) { return !PART[id].coming && PART[id].pins.indexOf(sig) >= 0; }); }
  function mayMove(ids, sig) { return movable(sig) && wired(ids, sig); }
  function coming(ids) { return ids.filter(function (id) { return PART[id].coming; }); }

  // An address for every part on SDA and SCL, no two the same: { part: address }, or the two parts that cannot both have one.
  function addresses(parts) {
    var on = parts.filter(function (p) { return p.addr && p.addr.length; }), got = {}, by = {}, clash = null;
    function seat(p, seen) {
      return p.addr.some(function (a) {
        if (seen[a]) return false;
        seen[a] = 1;
        if (by[a] && !seat(by[a], seen)) return false;
        by[a] = p;
        got[p.id] = a;
        return true;
      });
    }
    on.forEach(function (p) { if (!clash && !seat(p, {})) clash = [by[p.addr[0]], p]; });
    return { got: got, clash: clash };
  }

  // choice: { board: id, parts: [part id], pins: { signal: GPIO chosen by hand } }
  function solve(choice) {
    var board = BOARD[choice.board], out = { ok: false, problems: [], pins: {}, moves: [], none: [], used: [], free: [], kept: {}, aside: [], open: 0, undecided: 0, coming: [], addr: {}, notes: [], next: false };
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

    // Every pin the software counts as taken, whether its part is there or not: up to 1.9.0 it cannot be told that a
    // part is missing (D.says). The next version can, and a build that needs it may use the pins of a missing part.
    // Of the two kinds of controls only the chosen one ever has pins. What was moved by hand comes on top.
    var next = D.says || parts.some(function (p) { return p.next; });
    var base = {}, pins = {}, hand = {};
    [D.profiles[board.profile], next ? D.next_pins : {}].forEach(function (from) { Object.keys(from).forEach(function (s) { base[s] = from[s]; }); });
    Object.keys(base).forEach(function (s) { if (needs[s] || !OWNER[s] || (!next && !OWNER[s].input)) pins[s] = base[s]; });
    function name(s) { return the(s, jobs); }
    Object.keys(choice.pins || {}).forEach(function (s) {
      if (wired(choice.parts, s)) { pins[s] = choice.pins[s]; hand[s] = 1; }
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
          if (to === undefined) no('pins', 'There are not enough free pins. ' + cap(name(s)) + ' has to make room for the battery level, and there is no pin left for it.', [s]);
          else pins[s] = to;
        });
      }
    }
    // The parts that have no pin of their own yet.
    D.signals.forEach(function (s) {
      if (!needs[s] || s in pins || s === 'battery') return;
      var to = free(D.suggest[s]);
      if (to === undefined) no('pins', 'There are not enough free pins. None is left for ' + name(s) + '.', [s]);
      else pins[s] = to;
    });

    // Then the same questions the device asks.
    var seen = {};
    D.signals.forEach(function (s) {
      if (!(s in pins)) return;
      var g = pins[s];
      if (HEADER.indexOf(g) < 0) {
        no('reserved', 'GPIO ' + g + ' is not a pin you can use on this board. ' + cap(name(s)) + ' needs another one.', [s]);
        return;
      }
      if (g in seen) {
        var late = hand[s] || !hand[seen[g]] ? s : seen[g], first = late === s ? seen[g] : s;
        var a = name(late), b = name(first);
        var text = a === b ? 'GPIO ' + g + ' cannot do two jobs, and two wires of ' + a + ' want it.'
          : 'GPIO ' + g + ' cannot do two jobs. ' + cap(a) + ' would go there, and it is already the pin for ' + b + '.';
        if (a !== b && !needs[first]) text += ' You did not pick that part, but ' + (next ? 'the software' : 'version ' + D.version) + ' keeps the pin for it all the same.';
        no('twice', text, [late, first]);
        return;
      }
      seen[g] = s;
    });
    if ('sda' in pins && (i2c(pins.sda).bus !== i2c(pins.scl).bus || i2c(pins.sda).role !== 0 || i2c(pins.scl).role !== 1))
      no('group', 'SDA and SCL have to be two neighbors, with SDA on the even number.', ['sda', 'scl']);
    var c = spi(pins.spi_sck), o = spi(pins.spi_mosi), m = spi(pins.spi_miso);
    if ('spi_sck' in pins && (c.bus !== o.bus || c.bus !== m.bus || c.role !== 2 || o.role !== 3 || m.role !== 0))
      no('group', 'The three wires that the radios and the card slot share have to come from the same group of pins.', ['spi_sck', 'spi_mosi', 'spi_miso']);
    var t = uart(pins.gps_tx), r = uart(pins.gps_rx);
    if ('gps_tx' in pins && (t.bus !== r.bus || t.role !== 0 || r.role !== 1))
      no('group', 'The two wires of the GPS have to be a pair that belongs to the same serial port.', ['gps_tx', 'gps_rx']);
    if ('battery' in pins && !adc(pins.battery))
      no('adc', 'GPIO ' + pins.battery + ' cannot measure a voltage, so it cannot show the battery level. Only GPIO 26, 27 and 28 can.', ['battery']);

    out.pins = pins;
    out.used = D.signals.filter(function (s) { return needs[s] && s in pins; });
    out.free = HEADER.filter(function (g) { return !at(g).length; });
    // Every pin that is not used is one of three: free for anything, kept by the software for a part that was not picked
    // (that part can still be added), or set aside for something that is no part here. Used, open and set aside make
    // up the whole board.
    Object.keys(pins).forEach(function (s) {
      if (needs[s]) return;
      // Nobody can have it: another part does its job, or its part's other wire went to a part that is no such part.
      var j = jobOf(s), lent = j && (jobs[j.slug] || D.jobs.some(function (o) {
        return o !== j && jobs[o.slug] && jobs[o.slug].pins.some(function (w) { return jobOf(w) === j; });
      }));
      if ((OWNER[s] || LATER[s]) && !lent) out.kept[pins[s]] = s; else out.aside.push(pins[s]);
    });
    // Parts whose software is still being written: some of their pins may not be decided yet, and are only counted.
    out.coming = coming(choice.parts);
    parts.forEach(function (p) { out.undecided += p.undecided || 0; });
    out.open = out.free.length + Object.keys(out.kept).length - out.undecided;
    if (out.open < 0) {
      var few = parts.filter(function (p) { return p.undecided; });
      no('pins', 'There are not enough free pins. ' + cap(few.map(function (p) { return theOf(p); }).join(' and ')) + (few.length > 1 ? ' need ' : ' needs ') + out.undecided + ' more, and only ' + (out.open + out.undecided) + (out.open + out.undecided === 1 ? ' is' : ' are') + ' open.');
      out.open = 0;
    }
    parts.forEach(function (p, i) {
      parts.slice(i + 1).forEach(function (q) {
        var same = p.pins.filter(function (s) { return q.pins.indexOf(s) >= 0 && (p.coming || q.coming) && p.job !== q.job && jobOf(s); });
        if (!same.length && ((p.not_with || []).indexOf(q.id) >= 0 || (q.not_with || []).indexOf(p.id) >= 0))
          no('plan', 'The way it looks today, ' + theOf(p) + ' and ' + theOf(q) + ' will not fit together. That can still change.', []);
        if (same.length) no('twice', cap(theOf(p)) + ' and ' + theOf(q) + ' do not fit together. They want the same pins.', same);
      });
    });
    var a = addresses(parts);
    out.addr = a.got;
    if (a.clash) no('address', cap(theOf(a.clash[0])) + ' and ' + theOf(a.clash[1]) + ' do not fit together. They have the same address on SDA and SCL, and neither can use another one.', ['sda', 'scl']);
    out.moves = D.signals.filter(function (s) { return s in pins && pins[s] !== base[s]; }).map(function (s) { return [s, pins[s]]; });
    // Whose pins were given to somebody else: the software has to be told that those parts are not there.
    out.next = next;
    out.none = D.jobs.filter(function (j) {
      return (!jobs[j.slug] || jobs[j.slug].coming) && D.parts.some(function (p) {
        return !p.coming && p.job === j.slug && p.pins.some(function (s) { return !(s in pins) && s in base && at(base[s]).length; });
      });
    }).map(function (j) { return j.slug; });
    out.notes = (D.notes || []).filter(function (n) {
      return n['if'].every(function (k) { return k.indexOf('board:') ? jobs[k] : k.slice(6) === board.id; });
    }).map(function (n) { return n.text; });
    parts.forEach(function (p) {
      var usual = p.addr && p.addr[0];
      if (p.coming && usual && out.addr[p.id] !== usual) out.notes.push('Another part has the usual address of ' + theOf(p) + '. Set it to 0x' + out.addr[p.id] + '.');
      if (p.undecided) out.notes.push('Not every pin is decided yet: ' + theOf(p) + ' needs ' + p.undecided + ' more.');
    });
    if (out.coming.length && parts.filter(function (p) { return p.pins.indexOf('sda') >= 0; }).length > 5) out.notes.push(D.many_i2c);
    out.ok = !out.problems.length;
    return out;
  }

  // The pins of a build that works, in words. The numbers add up to all the pins there are.
  function count(res) {
    return res.used.length + ' of ' + HEADER.length + ' pins used, ' + (res.undecided ? res.undecided + ' more not decided yet, ' : '') + (res.open || 'none') + ' open for more parts' +
      (res.aside.length ? ', ' + res.aside.length + ' kept by the software' : '') + '.';
  }

  // The most of `extra` that fits beside a screen and the controls: a D-pad leaves fewer pins than a knob. The parts
  // without a pin of their own go first. Gives the parts, and what was left out.
  function most(basic, extra) {
    var parts = basic.concat(extra), left = [], base = D.profiles[D.boards[0].profile];
    var loose = D.signals.filter(function (s) { return !(s in base); });
    while (loose.length && !solve({ board: D.boards[0].id, parts: parts, pins: {} }).ok) {
      var s = loose.shift();
      parts = parts.filter(function (id) {
        var out = extra.indexOf(id) >= 0 && PART[id].pins.indexOf(s) >= 0;
        if (out) left.push(id);
        return !out;
      });
    }
    return { parts: inOrder(parts), left: left };
  }

  // What to type on the device. A part whose software is still being written gets no command at all. Only commands of the released version, or of the next one for a build that needs it.
  function commands(choice, res) {
    var d1 = res.next ? 'phylaxd1 ' : 'd1 ';
    function id(job) { return choice.parts.filter(function (id) { return PART[id].job === job; })[0]; }
    return (PART[id('screen')].coming ? [] : [d1 + 'display ' + id('screen')])
      .concat(res.next ? [d1 + 'input ' + PART[id('input')].art] : [])
      .concat(res.none.map(function (j) { return d1 + 'parts ' + j + ' none'; }))
      .concat(res.moves.map(function (m) { return d1 + 'pins set ' + m[0] + ' ' + m[1]; }))
      .concat([d1 + 'pins check', d1 + 'service restart']);
  }

  // What to buy, each thing once, and what the things with a known price come to.
  function shopping(choice) {
    var seen = {}, list = [], wait = [], low = 0, high = 0, open = 0;
    var from = [BOARD[choice.board]].concat(choice.parts.map(function (id) { return PART[id]; }), [{ buy: D.base }]);
    from.sort(function (a, b) { return !!a.coming - !!b.coming; });       // what a working part needs too is bought for that one
    from.forEach(function (f) {
      f.buy.forEach(function (b) {
        if (seen[b.name]) return;
        seen[b.name] = 1;
        if (f.coming) { wait.push(b); return; }
        list.push(b);
        if (b.price) { low += b.low; high += b.high; } else open++;
      });
    });
    return { list: list, wait: wait, low: low, high: high, open: open };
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
    var c = starter(), odd = hash.length > 600, q = {};
    if (!odd) hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('='), k = kv.slice(0, i), v;
      if (!kv) return;
      if (['board', 'parts', 'pins'].indexOf(k) < 0 || k in q) { odd = true; return; }
      try { v = decodeURIComponent(kv.slice(i + 1)); } catch (e) { odd = true; return; }
      q[k] = v;
    });
    if ('board' in q) { if (Object.prototype.hasOwnProperty.call(BOARD, q.board)) c.board = q.board; else odd = true; }
    var said = {};
    (q.parts || '').split(',').forEach(function (id) {
      if (!id) return;
      if (!Object.prototype.hasOwnProperty.call(PART, id)) { odd = true; return; }
      if (said[PART[id].job]) odd = true;               // two for one job: the last one stays
      said[PART[id].job] = 1;
      var had = c.parts.filter(function (o) { return PART[o].job === PART[id].job; })[0];
      c.parts = c.parts.filter(function (o) { return o !== had; }).concat(id);
    });
    c.parts = inOrder(c.parts);
    (q.pins || '').split(',').forEach(function (kv) {
      if (!kv) return;
      var m = /^(\w+):(\d{1,2})$/.exec(kv);
      var fits = m && D.signals.indexOf(m[1]) >= 0 && mayMove(c.parts, m[1]);
      if (fits && !(m[1] in c.pins)) c.pins[m[1]] = +m[2]; else odd = true;
    });
    return { choice: c, odd: odd };
  }

  window.D1Parts = { data: D, part: PART, board: BOARD, job: JOB, the: the, inOrder: inOrder, solve: solve, addresses: addresses, count: count, coming: coming, mayMove: mayMove, theOf: theOf, most: most, commands: commands, shopping: shopping, movable: movable, toLink: toLink, fromLink: fromLink, starter: starter };
})();
