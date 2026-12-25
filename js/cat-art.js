// Made by site/cat_art.py. Do not edit by hand.
var CatEngine = (function () {
'use strict';
var FOOT = 24, WIDE = 27, TALL = 41;
var LIE = 21, HANG = 14;
function washing() {
var out = [['neck', 300]], lick = ['lick1', 'lick2', 'lick3', 'lick4'], i;
function add(list, ms) { list.forEach(function (n) { out.push(['w_' + n, ms]); }); }
add(['lift1', 'lift2', 'lift3'], 85); add(lick, 95); add(lick, 95);
for (i = 0; i < 2; i++) { add(['up1', 'up2', 'up3'], 80); add(['over1', 'over2', 'over3', 'over4', 'over5'], 95); add(lick, 95); }
add(['lift3', 'lift2', 'lift1'], 85);
return out.concat([['neck_shut', 200], ['neck', 320]]);
}
var MOVES = {
blink: [['*blink', 130]],
ears: [['sit_ear1', 90], ['sit_ear2', 420], ['sit_ear1', 90]],
listen: [['sit_ear2', 90], ['sit_listen', 900], ['sit_ear2', 90]],
wag: [['sit_wag1', 130], ['sit_wag2', 190], ['sit_wag1', 130], ['sit', 110], ['sit_wag3', 190]],
wash: washing(),
circle: [['riser1', 90], ['riser2', 90], ['turn1', 110], ['away1', 120], ['away2', 120], ['away3', 130], ['away4', 120], ['away5', 120], ['turn2', 110], ['downl1', 100], ['downl2', 110]],
seat: [['down>1', 75], ['down>2', 75]],
yawn: [['sit_sleepy', 420], ['sit_blink', 160], ['yawn', 900], ['sit_blink', 160], ['sit_sleepy', 500]],
tail: [['loaf_tail', 420]],
swing: [['lie_wag1', 150], ['lie_wag2', 260], ['lie_wag1', 150], ['lie', 130], ['lie_wag3', 260]],
doze: [['loaf_sleepy', 700], ['loaf_shut', 900]],
breath: [['sleep1', 520], ['sleep2', 900], ['sleep3', 520], ['sleep0', 900]],
flick: [['sleep_ear', 150]],
wake: [['sleep_ear', 170], ['loaf_shut', 220], ['loaf_alert', 420]],
petsit: [['sit_happy', 260], ['sit_happy2', 260], ['sit_happy', 260], ['sit_happy2', 260], ['sit_happy', 500]],
petloaf: [['loaf_happy', 1500]],
petlie: [['lie_happy', 1500]],
petsleep: [['loaf_happy', 1500], ['loaf_shut', 700]],
charge: [['sit_ear1', 120], ['sit_listen', 260], ['charge0', 130], ['charge1', 130], ['charge2', 130], ['charge3', 140], ['charge4', 170], ['charge5', 620], ['sit_alert', 240]]
};
function random(seed) {
var a = seed >>> 0;
return function () {
a = (a + 0x6D2B79F5) >>> 0;
var t = a;
t = Math.imul(t ^ (t >>> 15), t | 1);
t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function far(a, b) { var x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); }
function Cat(o) {
this.art = o.art;
this.s = o.scale || 2;
this.grid = o.grid || 1;
this.pace = o.pace || 1;
this.own = o.own !== false;
this.desk = !!o.desk;
this.alone = !!o.alone;
this.rnd = random(o.seed === undefined ? 1 : o.seed);
this.mode = 'new';
this.phase = 'sit';
this.frame = 'sit'; this.x = 0; this.y = 0; this.dir = 1;
this.id = null; this.off = 0; this.gait = 0; this.until = 0; this.moving = false;
this.p = null; this.seen = null; this.fast = false; this.moved = -1e9;
this.goal = null; this.anim = null; this.after = null;
this.on = false; this.light = 1; this.lightTo = 1; this.lightAt = 0;
this.petted = false; this.scene = false; this.stay = 0; this.over = null; this.t = null;
this.kept = false; this.due = null; this.leave = 0; this.easy = 0; this.slept = 0; this.last = null; this.was = null; this.arrived = null; this.halt = false;
this.setArt();
}
var D = Cat.prototype;
D.q = function (v) { return Math.round(v / this.grid) * this.grid; };
D.setArt = function () {
var f = this.art.frames, can = {};
Object.keys(MOVES).forEach(function (k) {
can[k] = MOVES[k].every(function (q) { return q[0].charAt(0) === '*' || f[q[0].replace('>', 'r')]; });
});
this.can = can;
};
D.span = function (a, b) { return (a + (b - a) * this.rnd()) * this.pace; };
D.pointer = function (x, y, now) {
var q = { x: x, y: y, t: now };
if (this.p) {
var d = far(q, this.p), dt = Math.max(8, now - this.p.t);
if (d < 1) return;
if (d > 60 * this.s && d / dt > 1.1 * this.s) this.fast = true;
}
this.p = q; this.moved = now;
};
D.call = function (x, y, now) {
this.p = { x: x, y: y, t: now }; this.moved = now; this.fast = true; this.called = true; this.stay = 0; this.kept = false; this.easy = 0;
if (this.due !== null) this.due = Math.max(this.due, now + 60000 * this.pace);
};
D.keep = function (on) { this.kept = !!on; if (on && this.goal && this.goal.kind !== 'quiet') this.halt = true; };
D.pet = function () { this.petted = true; };
D.device = function (m, now) {
var on = !!m.on;
if (on && !this.on) this.scene = true;
if (!on && this.on) { this.scene = false; this.fade = true; this.stay = 0; }
this.on = on;
var q = typeof m.signal === 'number' ? clamp(m.signal, 0, 100) : 100;
this.lightTo = on ? 2 + Math.round(q / 50) : 1;
this.lightAt = now;
};
D.look = function (w) {
var s = this.s, b = w.bounds, raw = [], open = [], i;
function use(l) {
var g = { id: l.id, x0: Math.max(l.x0, b.x), x1: Math.min(l.x1, b.x + b.w), y: l.y, ox: l.ox === undefined ? l.x0 : l.ox,
room: l.room || 0, refuge: !!l.refuge, tall: l.tall || 1e9, perch: !!l.perch, busy: !!l.busy };
g.t0 = Math.max(l.x0, g.ox + (l.ends || 0)); g.t1 = Math.min(l.x1, (l.wide ? g.ox + l.wide : l.x1) - (l.ends || 0));
g.lo = Math.ceil(g.x0 + FOOT * s); g.hi = Math.floor(g.x1 - FOOT * s);
return g;
}
var list = w.ledges || [];
for (i = 0; i < list.length && raw.length < 60; i++) {
var l = use(list[i]);
if (l.hi >= l.lo && l.y - TALL * s >= b.y && l.y <= b.y + b.h) raw.push(l);
}
if (!raw.some(function (l) { return !l.refuge; })) raw.push(use({ id: 'floor', x0: b.x, x1: b.x + b.w, y: b.y + b.h }));
var hard = (w.quiet || []).filter(function (q) { return q.hard; });
raw.forEach(function (l) {
var parts = [[l.lo, l.hi]];
hard.forEach(function (q) {
if (l.y <= q.y || l.y - TALL * s >= q.y + q.h) return;
var a = q.x - (WIDE + 3) * s, z = q.x + q.w + (WIDE + 3) * s, next = [];
parts.forEach(function (p) {
if (p[0] < a) next.push([p[0], Math.min(p[1], a)]);
if (p[1] > z) next.push([Math.max(p[0], z), p[1]]);
});
parts = next;
});
parts.forEach(function (p) {
var g = {}; for (var k in l) g[k] = l[k];
g.lo = p[0]; g.hi = p[1];
if (g.hi >= g.lo) open.push(g);
});
});
this.w = w; this.raw = raw; this.open = open;
};
function find(list, id, x) {
var best = null;
list.forEach(function (l) {
if (l.id === id && x >= l.lo - 1 && x <= l.hi + 1) best = l;
});
return best;
}
D.under = function () { return find(this.raw, this.id, this.x); };
D.blocked = function (x, y, soft, ease) {
var s = this.s, wide = (WIDE - (ease || 0)) * s, q = this.w.quiet || [];
for (var i = 0; i < q.length; i++) {
if (!q[i].hard && !soft) continue;
if (x + wide > q[i].x && x - wide < q[i].x + q[i].w && y > q[i].y && y - TALL * s < q[i].y + q[i].h) return q[i];
}
return null;
};
D.near = function (p) {
var s = this.s, me = this, best = null, cost = 1e18;
if (this.desk) return this.close(p);
this.open.forEach(function (l) {
if (l.refuge) return;
var x = clamp(p.x, l.lo, l.hi), up = l.y - p.y;
if (up > -30 * s && up < 70 * s) {
var side = (me.x <= p.x ? -1 : 1) * 32 * s;
x = p.x + side;
if (x < l.lo || x > l.hi) x = p.x - side;
if (x < l.lo || x > l.hi) {
x = l.id === me.id && me.x >= l.lo && me.x <= l.hi ? me.x : p.x - l.lo > l.hi - p.x ? l.lo : l.hi;
}
}
var c = Math.abs(p.x - x) + (up < 0 ? -1.7 * up : up);
if (l.id === me.id) c -= 50 * s;
if (c < cost) { cost = c; best = { id: l.id, x: x, off: x - l.ox }; }
});
return best;
};
D.close = function (p) {
var s = this.s, me = this, best = null, cost = 1e18, w = this.w;
this.open.forEach(function (l) {
if (l.refuge && (l.tall < TALL * s || p.y > l.y - l.tall)) return;
var xs = [clamp(p.x, l.lo, l.hi)], up = l.y - p.y;
(w.quiet || []).forEach(function (q) { xs.push(q.x - WIDE * s - 1, q.x + q.w + WIDE * s + 1); });
if (up > -30 * s && up < 70 * s) xs.push(p.x - 32 * s, p.x + 32 * s);
xs.forEach(function (x) {
x = Math.round(x);
if (x < l.lo || x > l.hi || !l.refuge && me.blocked(x, l.y, true)) return;
var c = Math.abs(p.x - x) + (up < 0 ? -1.4 * up : up) + (l.refuge ? 400 * s : 0) + (l.busy ? 150 * s : 0);
if (up > -30 * s && up < 70 * s && Math.abs(x - p.x) < 30 * s) c += 200 * s;
c += Math.abs(me.x - x) * .05 - (l.id === me.id ? 50 * s : 0);
if (c < cost) { cost = c; best = { id: l.id, x: x, off: x - l.ox }; }
});
});
return best;
};
D.perch = function (not) {
var s = this.s, me = this, best = null, cost = 1e18, here = this.under();
here = here && find(this.open, this.id, this.x) || here;
if (!here) return null;
this.open.forEach(function (l) {
if (!l.perch || l === here || l.id === not) return;
var in0 = clamp(me.x, l.lo, l.hi), x = null, k;
for (k = 0; k < 6 && x === null; k++) {
x = Math.round(l.lo + me.rnd() * (l.hi - l.lo));
if (k < 4 && l.hi - l.lo > 220 * s && Math.abs(x - in0) < 90 * s) x = null;
else if (me.blocked(x, l.y, true)) x = null;
}
if (x === null || !me.route(here, l)) return;
var c = .4 * (Math.abs(x - me.x) + Math.abs(l.y - me.y)) + me.rnd() * 500 * s + (l.busy ? 400 * s : 0) + (l.id === me.last ? 500 * s : 0);
if (c < cost) { cost = c; best = { id: l.id, x: x, off: x - l.ox }; }
});
return best;
};
D.clear = function (not) {
var s = this.s, me = this, best = null, cost = 1e18;
this.open.forEach(function (l) {
if (l.refuge && l.tall < 20 * s || l.id === not) return;
var n = Math.min(40, Math.ceil((l.hi - l.lo) / (20 * s)));
for (var i = 0; i <= n; i++) {
var x = Math.round(l.lo + (l.hi - l.lo) * (n ? i / n : .5));
if (!l.refuge && me.blocked(x, l.y, true)) continue;
var c = Math.abs(x - me.x) + 1.5 * Math.abs(l.y - me.y) + (l.refuge ? 1e6 : 0);
if (c < cost) { cost = c; best = { id: l.id, x: x, off: x - l.ox }; }
}
});
return best;
};
D.hop = function (a, b) {
var s = this.s, gap = Math.max(0, b.lo - a.hi, a.lo - b.hi), dy = Math.abs(a.y - b.y);
if (gap > 170 * s) return 0;
if (a.y - b.y > (this.desk ? this.w.bounds.h : Math.max(260 * s, .8 * this.w.bounds.h))) return 0;
return 40 * s + gap * 1.5 + dy * .5 + dy * dy / (260 * s);
};
D.route = function (from, to) {
var list = this.open.filter(function (l) { return !l.refuge || l === to; }), n = list.length, me = this;
var cost = [], first = [], at = [], done = [], i, k;
for (i = 0; i < n; i++) {
var c = list[i] === from ? 0 : this.hop(from, list[i]);
var same = list[i] === from;
cost[i] = same ? 1e18 : c ? c : 1e18; first[i] = i; done[i] = same;
at[i] = clamp(me.x, list[i].lo, list[i].hi);
cost[i] += Math.abs(at[i] - me.x);
}
for (k = 0; k < n; k++) {
var b = -1;
for (i = 0; i < n; i++) if (!done[i] && cost[i] < 1e17 && (b < 0 || cost[i] < cost[b])) b = i;
if (b < 0) return null;
if (list[b] === to) return list[first[b]];
done[b] = true;
for (i = 0; i < n; i++) {
if (done[i]) continue;
c = this.hop(list[b], list[i]);
if (!c) continue;
var x = clamp(at[b], list[i].lo, list[i].hi);
c += cost[b] + Math.abs(x - at[b]);
if (c < cost[i]) { cost[i] = c; first[i] = first[b]; at[i] = x; }
}
}
return null;
};
D.stand = function (l, x) { this.id = l.id; this.x = this.q(x); this.y = l.y; this.off = this.x - l.ox; };
D.play = function (name, now, after) {
if (!this.can[name]) { this.anim = null; if (after) after.call(this, now); return; }
this.anim = { list: MOVES[name], i: 0, until: now + MOVES[name][0][1], name: name };
this.after = after || null;
this.show();
};
D.show = function () {
var base = this.phase === 'sleep' ? 'sleep0' : this.phase, f = base;
if (this.anim) {
f = this.anim.list[this.anim.i][0].replace('>', this.face(this.dir));
if (f === '*blink') f = this.phase === 'sleep' ? 'sleep0' : base + '_blink';
}
this.frame = f;
};
D.rest = function (now, phase) {
this.mode = 'rest'; this.phase = phase || 'sit'; this.goal = null; this.anim = null; this.after = null;
this.seen = this.p; this.fast = false; this.called = false;
this.act = now + this.span(1400, 3200);
if (this.phase === 'sleep') this.slept = now;
this.change = this.phase === 'sleep' ? 1e18 : now + (this.phase === 'sit' ? this.span(13000, 21000) : this.span(14000, 26000));
if (this.phase === 'sit') this.washed = false;
this.breaths = 0; this.nap = false; this.show();
};
D.go = function (goal, now) {
if (this.scene) return;
this.goal = goal; this.anim = null; this.after = null;
if (this.mode === 'rest') {
this.mode = 'walk'; this.gait = 0; this.until = now; this.moving = false; this.rise = 2;
}
};
D.face = function (d) { return d > 0 ? 'r' : 'l'; };
D.leap = function (to, x, now, low) {
var s = this.s, g = (low ? 2600 : 2300) * s / 1e6, top = Math.min(this.y, to.y) - (low ? 5 : 13) * s;
var up = Math.sqrt(2 * (this.y - top) / g), down = Math.sqrt(2 * (to.y - top) / g);
this.mode = 'leap'; this.rise = 0;
this.air = { x: this.x, y: this.y, t: now, up: up, all: up + down, g: g, top: top, id: to.id, off: x - to.ox, y1: to.y, low: !!low };
if (x !== this.x) this.dir = x > this.x ? 1 : -1;
this.frame = 'leap' + this.face(this.dir);
};
D.fall = function (now) { this.mode = 'fall'; this.rise = 0; this.v = 0; this.t = now; this.goal = null; this.anim = null; this.after = null; this.frame = 'land' + this.face(this.dir); };
D.walk = function (now) {
var s = this.s, step = this.q(this.art.stride * s), here = this.under(), g = this.goal;
if (!here) return this.fall(now);
here = find(this.open, this.id, this.x) || here;
if (!g) return this.rest(now);
var to = null, me = this;
this.open.forEach(function (l) {
if (l.id !== g.id) return;
var x = clamp(l.ox + g.off, l.lo, l.hi);
if (!to || Math.abs(x - l.ox - g.off) < Math.abs(to.x - l.ox - g.off)) to = { l: l, x: x };
});
if (!to) { this.goal = null; return this.settleIn(now); }
var aim = to.x, hop = null;
if (to.l !== here && !(to.l.id === here.id && to.x >= here.lo && to.x <= here.hi)) {
hop = this.route(here, to.l);
if (!hop) return this.settleIn(now);
aim = clamp(this.x, Math.max(here.lo, hop.lo - 60 * s), Math.min(here.hi, hop.hi + 60 * s));
if (Math.max(here.lo, hop.lo - 60 * s) > Math.min(here.hi, hop.hi + 60 * s)) aim = hop.lo > here.hi ? here.hi : here.lo;
}
var d = aim - this.x, dir = d > 0 ? 1 : -1;
if (Math.abs(d) < step || (d > 0 ? this.x + step > here.hi : this.x - step < here.lo)) {
if (!hop) return this.settleIn(now);
var lead = to.x > this.x ? 1 : -1, x = clamp(this.x + lead * 26 * s, hop.lo, hop.hi);
if (Math.abs(x - this.x) < 8 * s) x = clamp(this.x - lead * 26 * s, hop.lo, hop.hi);
this.mode = 'wait'; this.frame = hop.y < this.y - 20 * s ? 'sit_alert' : 'stand' + this.face(x > this.x ? 1 : -1);
this.jump = { id: hop.id, off: x - hop.ox }; this.until = now + (hop.y < this.y ? 230 : 130);
return;
}
if (this.moving && dir !== this.dir) {
this.dir = dir; this.moving = false; this.frame = 'sit'; this.until = now + 110; return;
}
this.dir = dir;
if (this.rise && !this.moving) {
this.frame = 'rise' + this.face(dir) + (3 - this.rise); this.rise--; this.until = now + 65; return;
}
var left = Math.abs(d);
if (g.run && this.moving && this.gait % 4 === 3 && left > 95 * s) {
var x1 = this.x + dir * 42 * s;
if (x1 >= here.lo && x1 <= here.hi) { this.gait++; this.leap(here, x1, now, true); return; }
}
if (this.moving) { this.x += dir * step; this.off = this.x - here.ox; }
this.gait = (this.gait + 1) % 8; this.moving = true;
this.frame = 'walk' + this.face(dir) + this.gait;
this.until = now + (left < 14 * s ? 100 : left < 40 * s ? 67 : g.run && left > 95 * s ? 33 : g.kind === 'own' ? 67 : 50);
};
D.settleIn = function (now) {
var g = this.goal, l = this.under();
this.mode = 'rest'; this.phase = 'sit';
if (this.desk && g && g.kind === 'follow') this.easy = now + this.span(40000, 90000);
this.arrived = l && l.busy ? l.id : null;
if (g && g.kind === 'visit') {
this.stay = now + (l && l.busy ? this.span(15000, 30000) : this.span(40000, 120000)); this.last = this.id;
this.due = this.stay + this.span(60000, 150000);
}
if (l && l.refuge) { this.rest(now, l.tall >= TALL * this.s ? 'sit' : 'sleep'); return; }
this.rest(now);
this.play('seat', now);
if (g && g.kind === 'device') { this.stay = now + 25000 * this.pace; this.play('seat', now, function (t) { this.play('listen', t); }); }
};
D.idle = function (now) {
var a = this.anim, l = this.under();
if (a) {
while (now >= a.until) {
a.i++;
if (a.i >= a.list.length) {
var f = this.after; this.anim = null; this.after = null;
this.act = now + this.span(1800, 5200); this.show();
if (f) f.call(this, now);
return;
}
a.until = Math.max(a.until + a.list[a.i][1], now + 1);
}
this.show(); return;
}
if (now >= this.change) {
if (this.phase === 'sit') {
this.change = 1e18;
this.play('yawn', now, function (t) {
var u = this.under();
var lie = u && !u.busy && u.room >= HANG * this.s && this.x - LIE * this.s >= u.t0 && this.x + LIE * this.s <= u.t1;
var room = u && this.x - 26 * this.s >= u.x0 && this.x + 26 * this.s <= u.x1;
if (lie || !room || this.rnd() < .3) this.rest(t, lie ? 'lie' : 'loaf');
else this.play('circle', t, function (q) { this.rest(q, 'loaf'); });
});
} else if (this.phase !== 'sleep') {
this.change = 1e18;
this.play('doze', now, function (t) { this.rest(t, 'sleep'); this.act = t + 500; });
}
return;
}
if (now < this.act) return;
if (this.phase === 'sleep') {
if (this.breaths < 6) { this.breaths++; this.play('breath', now); if (this.anim) this.after = function (t) { this.act = t + 300; }; }
else if (this.alone && this.act < 1e17 && !this.nap) { this.nap = true; this.act = now + this.span(180000, 480000); }
else if (this.nap) { this.nap = false; this.play('wake', now, function (t) { this.rest(t); }); }
else this.act = 1e18;
return;
}
if (this.own && !this.kept && !this.on && now > this.moved + 6000 * this.pace && !(l && l.refuge) && this.rnd() < .13) {
var spots = this.open.filter(function (q) { return !q.refuge && !q.busy; });
if (spots.length) {
var q = spots[Math.floor(this.rnd() * spots.length)], x = Math.round(q.lo + this.rnd() * (q.hi - q.lo));
if (!this.blocked(x, q.y, true) && Math.abs(x - this.x) + Math.abs(q.y - this.y) > 60 * this.s) {
this.go({ id: q.id, x: x, off: x - q.ox, kind: 'own' }, now); return;
}
}
}
var r = this.rnd(), pick;
if (this.phase === 'sit') {
if (!this.washed && r < .45) { pick = 'wash'; this.washed = true; } else pick = r < .62 ? 'blink' : r < .74 ? 'ears' : r < .84 ? 'listen' : 'wag';
} else if (this.phase === 'lie') pick = r < .45 ? 'blink' : 'swing';
else pick = r < .6 ? 'blink' : 'tail';
this.act = now + this.span(1800, 5200);
this.play(pick, now);
};
D.isOver = function () {
var f = this.art.frames[this.frame], s = this.s, p = this.p;
if (!f || !p) return false;
var x = p.x - (this.x - f.ax * s), y = p.y - (this.y - f.ay * s);
return x >= 0 && y >= 0 && x < f.w * s && y < f.ay * s;
};
D.manners = function (now) {
var s = this.s, l = this.under(), g = null;
if (!l) return;
var busy = l.busy ? l.id : null;
if (busy && this.was !== busy && this.arrived !== busy) {
this.leave = now + this.span(5000, 9000);
if (this.phase === 'lie') this.rest(now);
}
if (!busy) { this.leave = 0; this.arrived = null; }
this.was = busy;
if (this.due === null) this.due = now + this.span(12000, 26000);
if (this.leave && now >= this.leave && !this.kept) {
this.leave = 0;
g = this.perch(l.id) || this.clear(l.id);
if (g) { g.kind = 'quiet'; g.run = Math.abs(g.x - this.x) > 150 * s; this.go(g, now); this.seen = this.p; this.easy = now + 9000; this.due = now + this.span(60000, 150000); return; }
}
if (l.refuge && this.phase !== 'sleep' && !this.kept && this.isOver() && now - this.moved > 600) {
var x = this.p.x + (this.x < this.p.x || this.p.x + 110 * s > l.hi ? -110 : 110) * s;
if (x < l.lo) x = this.p.x + 110 * s;
if (x <= l.hi) { this.go({ id: l.id, x: x, off: x - l.ox, kind: 'quiet' }, now); return; }
}
if (this.kept || !this.own || this.on || this.called || now < this.due || now < this.stay) return;
if (this.phase === 'sleep') {
if (now - this.moved < 300 && now > this.slept + 120000 * this.pace) this.play('wake', now, function (t) { this.rest(t); this.due = t + 1500; });
return;
}
if (this.anim) return;
g = this.perch(null);
if (g) {
g.kind = 'visit'; this.go(g, now);
} else this.due = now + this.span(20000, 40000);
};
D.sleepNow = function (now) {
this.rest(now, 'sleep'); this.breaths = 99; this.act = 1e18; this.change = 1e18;
};
D.appear = function (now) {
var s = this.s, best = null, me = this, px = this.p ? this.p.x : this.x;
this.open.forEach(function (l) { if (!l.refuge && (!best || l.y > best.y || (l.y === best.y && Math.abs(clamp(px, l.lo, l.hi) - px) < Math.abs(clamp(px, best.lo, best.hi) - px)))) best = l; });
if (!best) return false;
var x = Math.round(clamp(me.x, best.lo, best.hi)), c;
if (this.desk && this.blocked(x, best.y, true)) {
this.y = this.w.bounds.y + this.w.bounds.h; c = this.clear();
if (!c) return false;
best = null; this.open.forEach(function (l) { if (l.id === c.id && c.x >= l.lo && c.x <= l.hi) best = l; });
x = c.x;
}
this.x = x; this.y = this.w.bounds.y + this.w.bounds.h + 44 * s;
this.leap(best, x, now);
return true;
};
D.step = function (now, w) {
var s = this.s, b = w.bounds, l, me = this, dt, k;
this.look(w);
if (this.t === null) this.t = now;
while (this.light !== this.lightTo && now >= this.lightAt + 260) { this.light += this.light < this.lightTo ? 1 : -1; this.lightAt += 260; }
if (w.hidden) { this.mode = 'away'; this.visible = false; this.scene = false; this.goal = null; return this.view(now, null); }
if (w.calm) {
this.light = this.lightTo; this.scene = false;
l = this.mode === 'new' || this.mode === 'away' ? null : this.under();
if (l) this.stand(l, l.ox + this.off);
l = l && find(this.raw, this.id, this.x);
if (!l || this.blocked(this.x, this.y, true)) {
if (!l) {
this.open.forEach(function (q) { if (!q.refuge && (!l || q.y > l.y || (q.y === l.y && q.hi > l.hi))) l = q; });
if (l) this.stand(l, l.hi - 14 * s);
}
if (this.blocked(this.x, this.y, true)) {
var c = this.clear();
if (c) { this.id = c.id; this.x = c.x; this.y = this.under().y; this.off = c.off; } else { this.mode = 'away'; this.visible = false; return this.view(now, null); }
}
}
this.visible = true;
if (this.petted) { this.petted = false; this.rest(now, 'sleep'); this.play('petloaf', now); }
if (this.phase !== 'sleep' || this.mode !== 'rest' || !this.anim) this.sleepNow(now);
else if (now >= this.anim.until) this.sleepNow(now);
return this.view(now, this.anim ? this.anim.until - now : null);
}
if (this.mode === 'new' || this.mode === 'away') {
if (this.mode === 'new') { this.x = Math.round(b.x + b.w * (.35 + .3 * this.rnd())); this.gone = false; }
if (this.gone && now - this.moved > 400) return this.view(now, null);
this.gone = false;
if (!this.appear(now)) { if (this.desk) { this.mode = 'away'; this.visible = false; this.gone = true; } return this.view(now, null); }
this.visible = true;
}
if (this.mode === 'rest' || this.mode === 'walk' || this.mode === 'wait') {
var had = null;
this.raw.forEach(function (q) { if (q.id === me.id && !had) had = q; });
if (had) { this.x = this.q(had.ox + this.off); this.y = had.y; }
if (!this.under()) this.fall(now);
}
if (this.scene && (this.mode === 'rest' || this.mode === 'walk')) {
this.scene = false; this.rest(now); this.change = 1e18; this.stay = now + 6000;
this.play('charge', now, function (t) {
this.rest(t);
var h = null;
this.open.forEach(function (q) { if (q.id === me.w.home && !q.refuge && (!h || q.hi - q.lo > h.hi - h.lo)) h = q; });
if (h) { var x = Math.round(clamp(this.x, h.lo + (h.hi - h.lo) * .25, h.hi - (h.hi - h.lo) * .25)); this.go({ id: h.id, x: x, off: x - h.ox, kind: 'device', run: true }, t); }
});
}
if (this.mode === 'rest') {
l = this.under();
if (this.halt) this.halt = false;
if (this.fade) { this.fade = false; if (this.phase === 'sit') this.change = Math.min(this.change, now + 1500); }
if (this.petted && !(this.anim && this.anim.name === 'charge')) {
this.play(this.phase === 'sleep' ? 'petsleep' : 'pet' + this.phase, now);
this.seen = this.p;
}
this.petted = false;
var busy = this.anim && (this.anim.name === 'charge' || this.anim.name === 'wake' || this.anim.name.slice(0, 3) === 'pet');
if (!busy) {
var bad = this.blocked(this.x, this.y, now - this.moved > 2500, this.desk ? 4 : 0);
if (bad && !(l && l.refuge)) {
var go = this.clear();
if (go) { go.kind = 'quiet'; go.run = bad.hard; this.go(go, now); this.seen = this.p; } else { this.fall(now); this.gone = true; }
}
}
if (this.desk && this.mode === 'rest' && !busy) this.manners(now);
if (this.mode === 'rest' && !busy && this.p && now >= this.stay && !this.kept && !(this.desk && now < this.easy && !this.called && this.phase !== 'sleep')) {
var leash = (this.desk ? 240 : 45) * s, d = this.seen ? far(this.p, this.seen) : 1e9, g, need = this.phase !== 'sleep' ? leash : this.desk ? Math.min(900 * s, .5 * b.w) : Math.min(300 * s, .35 * b.w);
if (this.phase === 'sleep') {
if (this.called || (this.desk ? d > need && now > this.slept + 60000 * this.pace : this.fast || d > need)) {
var c1 = this.called; this.play('wake', now, function (t) { this.rest(t); this.seen = null; this.called = c1; }); }
else if (d > 20 * s && now > (this.flicked || -1e9) + 4000 && !this.anim) { this.flicked = now; this.play('flick', now); }
this.fast = false;
} else if (d > need || this.called) {
g = this.near(this.p);
if (g && (g.id !== this.id || Math.abs(g.x - this.x) > (this.called ? 8 : this.desk ? 160 : 45) * s)) {
g.kind = 'follow'; g.run = this.fast || Math.abs(g.x - this.x) > 150 * s; this.go(g, now);
} else if (this.called) { this.called = false; this.seen = this.p; }
}
}
if (this.mode === 'rest') this.idle(now);
}
if (this.halt && this.mode === 'walk') { this.halt = false; this.rest(now); this.play('seat', now); }
for (k = 0; k < 4 && this.mode === 'walk' && now >= this.until; k++) {
if (this.goal && this.goal.kind === 'follow' && this.p) {
g = this.near(this.p);
if (g && (g.id !== this.goal.id || Math.abs(g.x - this.goal.x) > 6 * s)) { g.kind = 'follow'; g.run = this.goal.run || Math.abs(g.x - this.x) > 150 * s; this.goal = g; }
} else if (this.goal && this.goal.kind === 'own' && this.p && (!this.seen || far(this.p, this.seen) > 120 * s)) {
g = this.near(this.p); if (g) { g.kind = 'follow'; g.run = this.fast; this.goal = g; }
}
this.walk(Math.max(this.until, now - 60));
if (this.mode === 'rest') { this.idle(now); break; }
}
if (this.mode === 'wait' && now >= this.until) {
l = null;
this.open.forEach(function (q) { if (q.id === me.jump.id && q.ox + me.jump.off >= q.lo - 1 && q.ox + me.jump.off <= q.hi + 1) l = q; });
if (l) this.leap(l, Math.round(l.ox + this.jump.off), now); else { this.mode = 'walk'; this.moving = false; this.until = now; this.walk(now); }
}
if (this.mode === 'leap') {
var a = this.air, to = null, t = now - a.t;
this.raw.forEach(function (q) { if (q.id === a.id && q.ox + a.off >= q.lo - 1 && q.ox + a.off <= q.hi + 1) to = q; });
if (!to) this.fall(now);
else if (t >= a.all) {
this.stand(to, to.ox + a.off);
this.mode = 'walk'; this.moving = a.low; this.frame = (a.low ? 'land' : 'stand') + this.face(this.dir);
if (a.low) this.gait = 0;
this.until = now + (a.low ? 48 : 130);
if (!this.goal) { this.goal = { id: this.id, off: this.off, x: this.x, kind: 'own' }; }
} else {
var v = t < a.up ? a.up - t : t - a.up;
this.x = this.q(a.x + (to.ox + a.off - a.x) * t / a.all);
this.y = this.q(a.top + a.g * v * v / 2 + (to.y - a.y1) * t / a.all);
this.frame = (t < a.all * .62 ? 'leap' : 'land') + this.face(this.dir);
}
}
if (this.mode === 'fall') {
dt = clamp(now - this.t, 0, 60);
this.v = Math.min(this.v + dt * 1000 * s / 1e6, 420 * s / 1000);
var y = this.y + this.v * dt;
if (this.gone) {
this.y = this.q(y);
if (this.y > b.y + b.h + 42 * s) { this.mode = 'away'; this.visible = false; return this.view(now, null); }
} else {
l = null;
this.raw.forEach(function (q) { if (!q.refuge && q.y >= me.y - 1 && me.x >= q.lo && me.x <= q.hi && (!l || q.y < l.y)) l = q; });
if (!l) {
var best = 1e18;
this.raw.forEach(function (q) { var c = Math.abs(clamp(me.x, q.lo, q.hi) - me.x) + Math.abs(q.y - me.y); if (!q.refuge && c < best) { best = c; l = q; } });
if (l) this.leap(l, Math.round(clamp(this.x, l.lo, l.hi)), now);
} else if (y >= l.y) {
this.stand(l, this.x); this.mode = 'walk'; this.moving = false; this.frame = 'stand' + this.face(this.dir);
this.goal = { id: l.id, off: this.off, x: this.x, kind: 'own' }; this.until = now + 160;
} else this.y = this.q(y);
}
}
this.t = now;
var next;
if (this.mode === 'leap' || this.mode === 'fall') next = 16;
else if (this.mode === 'rest') next = Math.max(1, (this.anim ? this.anim.until : Math.min(this.act, this.change)) - now);
else next = Math.max(1, this.until - now);
if (this.mode === 'rest') {
if ((w.quiet || []).length && now - this.moved <= 2500 && !(this.under() || {}).refuge) next = Math.min(next, this.moved + 2510 - now);
if (this.stay > now && !(this.desk && this.phase === 'sleep')) next = Math.min(next, this.stay - now);
if (this.leave > now) next = Math.min(next, this.leave - now);
}
return this.view(now, next > 1e15 ? null : next);
};
D.view = function (now, next) {
if (this.light !== this.lightTo) next = Math.min(next === null ? 1e9 : next, Math.max(1, this.lightAt + 260 - now));
var here = this.mode === 'rest' && this.visible, hover = here && this.isOver(), l = here ? this.under() : null;
if (!hover || (l && l.refuge)) this.over = null; else if (this.over === null) this.over = now;
var pet = this.over !== null && now - this.over >= 250;
if (this.over !== null && !pet) next = Math.min(next === null ? 1e9 : next, 251 - (now - this.over));
return { frame: this.frame, x: this.x, y: this.y, visible: !!this.visible, pettable: pet, light: this.light, next: next,
state: this.mode === 'rest' ? (this.anim ? this.anim.name : this.phase) : this.mode, phase: this.phase, mode: this.mode,
veiled: !!this.visible && !!this.blocked(this.x, this.y, false) };
};
function pixels(art, name) {
var f = art.frames[name];
return f.px.split('/').map(function (r) {
var out = '', n = '';
for (var i = 0; i < r.length; i++) {
var c = r.charAt(i);
if (c >= '0' && c <= '9') { n += c; continue; }
for (var k = n ? +n : 1; k > 0; k--) out += c;
n = '';
}
while (out.length < f.w) out += '.';
return out;
});
}
function mix(a, b, t) {
var out = '#';
for (var i = 1; i < 7; i += 2) {
var v = Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t);
out += (v < 16 ? '0' : '') + v.toString(16);
}
return out;
}
function colors(art, light) {
var p = {}, k, t = (light - 1) / 3;
for (k in art.palette) p[k] = art.palette[k];
p.C = mix(art.palette.C, art.palette.c, t);
p.t = mix(mix(art.palette.C, art.palette.c, .6), art.palette.c, t);
return p;
}
return { Cat: Cat, pixels: pixels, colors: colors, MOVES: MOVES, FOOT: FOOT, TALL: TALL, WIDE: WIDE };
})();
var CAT_ART = {
"palette":{"k":"#f3edee","s":"#cdc1c9","d":"#a08f9e","h":"#f3edee","o":"#3d313e","l":"#3d313e","e":"#2a202b","p":"#e58a94","w":"#ffffff","a":"#ee3b3b","A":"#96202a","y":"#ffc23d","C":"#2f9f9d","c":"#4df5e4","t":"#4df5e4","b":"#c98d55","B":"#8f5d36","q":"#e7b57d"},
"stride":3,
"frames":{
"walkr0":{"w":50,"h":41,"ax":26,"ay":41,"feet":[-20,5],"px":"27.2l/26.l2ko/3.l22.lkso15.2l/2.lto21.l2kso13.l2ko/.lw2to20.lkako11.2l3ko/.l3to20.lkakso9.lska2ko/lh3to19.l2kakso7l.lsk2ako/l3kso19.lk2a2ks7aosk3ako/l2k2so19.lk2a3ks6as2k2a2ko/l2kso20.lk2a13k2ako/l2kso19.la2ka13ka2ko/l2kso17.2lah17k2saol/l3ko16.l3a2k5e6k5e2s3ao/l3kso14.l3aAde2y4e4ke2C4ed3aAo/l3kso14.l3aAde2yw3e4ke2Cw3ed3aAo/.o2kso14.l3aAde2y4e4ke2C4ed3aAo/.l3ko14.l3aAde3yeye4ke3CeCed3aAo/.l3kso13.l3aAdke3ye6ke3Cesd3aAo/2.o3ko13.l3aAd2k3e8k3eksd3aAo/2.l3kso12.ld2Aa9k2p6k3so2Ao/2.l4ko.11l2kd2ea2k2a3ke2ke4k3so.2o/3.o4ko2h14k3eaA4k2e3k4so/4.o2kdh5k2s11kAa12s2o/4.lkdh6k2s10khk2A8aA2o/5.od8ks9kh4k8Ao/6.oh7k2s13k2s4k2yo/6.l7k3s13k2s3ks2yo/6.ld6k2s13k3s3ks2o/6.ld5k3s9kd2k3s3k2so/7.ok6s10kdk3sd3kso/7.l3ksd12sd3ksd3kso/7.l3ks2d12o3kso4so/8.o3ksdo10.l3kso4so/8.l3kso11.l3kso4so/7.ld4kso10.l3ksd3so/7.lsd4kso9.l3ksd3so/6.l2sd5kso8.l3ksd2so/6.l3sd5kso7.l3ksd3so/6.l4so5kso6.l3ks4o/5.l4so.2o3kso6.l3kso/5.l5so.l4kso5.l4kso"},
"walkr1":{"w":50,"h":41,"ax":26,"ay":41,"feet":[-15,2],"px":"27.2l/26.l2ko/26.lkso15.2l/2.2l22.l2kso13.l2ko/.l2to21.lkako11.2l3ko/lw3to20.lkakso9.lska2ko/lk3to19.l2kakso7l.lsk2ako/.o2kso19.lk2a2ks7aosk3ako/.l2kso19.lk2a3ks6as2k2a2ko/.l2kso19.lk2a13k2ako/.l2kso18.la2ka13ka2ko/.l2kso16.2lah17k2saol/.l3ko15.l3a2k5e6k5e2s3ao/.l3kso13.l3aAde2y4e4ke2C4ed3aAo/.l3kso13.l3aAde2yw3e4ke2Cw3ed3aAo/.l3kso13.l3aAde2y4e4ke2C4ed3aAo/.l3kso13.l3aAde3yeye4ke3CeCed3aAo/2.o2kso13.l3aAdke3ye6ke3Cesd3aAo/2.l3ko13.l3aAd2k3e8k3eksd3aAo/2.l3kso.8l4.o2Aa9k2p6k3so2Ao/2.l4kol2h6ko3lkd2ea2k2a3ke2ke4k3so.2o/3.o3kdh5k2s9k3eaA4k2e3k4so/4.okdh6k2s11kAa12s2o/5.od8ks11kh2A8aA2o/6.oh7k2s9kh3k8Ao/6.l7k3s8kh4k2s4k2yo/6.ld6k2s14k2s4k2yo/6.ld5k3s14k2s3k2so/7.ok6s14k3s3kso/7.l3ksd12kd2k3s4kso/7.l3ksd9s2kdhk3s6ko/7.l3ks2d10od3ksd2s2k3so/7.l3ksdo10.o3ks4o4so/7.l3ksdo10.l3kso3.o4so/7.l3kso11.l3kso3.l4so/7.l4kso9.lh2kso4.l4so/7.ld3kso9.l3kso4.l4so/6.lsd4kso8.l3kso4.l4so/6.l2sd4kso6.lh2kso5.l4so/7.4o3kso6.l3kso5.l5so/10.l4kso5.l4kso5.5o"},
"walkr2":{"w":48,"h":40,"ax":24,"ay":40,"feet":[-18,14],"px":"25.2l/24.l2ko/2.l21.lkso15.2l/.lto20.l2kso13.l2ko/lw2to19.lkako11.2l3ko/l3to19.lkakso9.lska2ko/l3to18.l2kakso7l.lsk2ako/l2kso18.lk2a2ks7aosk3ako/l2kso18.lk2a3ks6as2k2a2ko/l2kso18.lk2a13k2ako/l3ko17.la2ka13ka2ko/l3kso14.2lah17k2saol/l2k2so13.l3a2k5e6k5e2s3ao/l2kso13.l3aAde2y4e4ke2C4ed3aAo/l2kso13.l3aAde2yw3e4ke2Cw3ed3aAo/l2kso13.l3aAde2y4e4ke2C4ed3aAo/l2kso13.l3aAde3yeye4ke3CeCed3aAo/l3ko13.l3aAdke3ye6ke3Cesd3aAo/l3kso.8l3.l3aAd2k3e8k3eksd3aAo/l4kol2h6ko3ld2Aa9k2p6k3so2Ao/.o3kdh5k2s6kd2ea2k2a3ke2ke4k3so.2o/2.okdh6k2s9k3eaA4k2e3k4so/3.od8ks11kAa12s2o/4.oh7k2s9khk2A8aA2o/4.l7k3s8kh4k8Ao/4.ld6k2s14k2s4k2yo/4.ld5k3s14k2s3ks2yo/4.lhk6s9kd4k3s3ks2o/4.l3ksd12kd3k3s3k2so/4.l3ksd10s2kd2k3s5ko/4.l3ks3d10oh3ksds3k2so/3.lh3ksd2so8.l3ks4o4so/3.l3kso4so6.lh3kso2.l5so/3.l3kso5so5.l3kso4.o4so/4.o3kso4so4.lh3kso4.l5so/4.l3kso4so4.l3kso6.o4so/4.l4ksd4so2.lh2kso7.l5so/5.o3ks5o2.lh3kso8.o4so/5.l3kso6.l3kso9.l4so/5.l4kso5.l4kso8.l5so"},
"walkr3":{"w":48,"h":40,"ax":24,"ay":40,"feet":[-21,11],"px":"25.2l/24.l2ko/24.lkso15.2l/3.3l18.l2kso13.l2ko/2.lw2to17.lkako11.2l3ko/2.l3to17.lkakso9.lska2ko/2.l3to16.l2kakso7l.lsk2ako/.lh2kso16.lk2a2ks7aosk3ako/.l3kso16.lk2a3ks6as2k2a2ko/.l2k2so16.lk2a13k2ako/.l2kso16.la2ka13ka2ko/.l2kso14.2lah17k2saol/.l2kso13.l3a2k5e6k5e2s3ao/lh2kso12.l3aAde2y4e4ke2C4ed3aAo/l3kso12.l3aAde2yw3e4ke2Cw3ed3aAo/l3kso12.l3aAde2y4e4ke2C4ed3aAo/l2k2so12.l3aAde3yeye4ke3CeCed3aAo/l3ko13.l3aAdke3ye6ke3Cesd3aAo/l3kso12.l3aAd2k3e8k3eksd3aAo/l4ko.11lkd2Aa9k2p6k3so2Ao/.o4ko2h11kd2ea2k2a3ke2ke4k3so.2o/.l3kdh5k2s9k3eaA4k2e3k4so/2.okdh6k2s10khAa12s2o/3.od8ks9kh2k2A8aA2o/4.oh7k2s13k8Ao/4.l7k3s13k2s3ks2yo/4.ld6k2s13k3s3ks2yo/4.ld5k3s9kd2k3s3k2s2o/4.lhk6s10kdk3sd2k2so/4.l3ksd13sd3ksd3ko/4.l3kso4d9oh3kso4so/3.lh3kso4so7.l3ksol4so/3.l3kso.o4so5.lh3ksol4so/3.l3kso.l5so3.lh3kso.l4so/3.l3kso2.o5so.lh3kso3.o4so/3.l3kso3.o5soh3kso4.l4so/3.l2kso5.o4sd3kso5.l4so/3.l2kso6.o3sd4kso4.l4so/2.lh2kso6.l4sd4o5.l4so/2.l4kso6.5o9.l5so"},
"walkr4":{"w":49,"h":41,"ax":25,"ay":41,"feet":[-24,8],"px":"26.2l/25.l2ko/25.lkso15.2l/7.2l16.l2kso13.l2ko/6.l2to15.lkako11.2l3ko/5.lw2to15.lkakso9.lska2ko/4.lh3to14.l2kakso7l.lsk2ako/4.l2ktso14.lk2a2ks7aosk3ako/3.lhk2so15.lk2a3ks6as2k2a2ko/3.l2kso16.lk2a13k2ako/2.lhk2so15.la2ka13ka2ko/2.l2kso14.2lah17k2saol/2.l2kso13.l3a2k5e6k5e2s3ao/.lh2kso12.l3aAde2y4e4ke2C4ed3aAo/.l2k2so12.l3aAde2yw3e4ke2Cw3ed3aAo/.l2kso13.l3aAde2y4e4ke2C4ed3aAo/.l2kso13.l3aAde3yeye4ke3CeCed3aAo/.l2kso13.l3aAdke3ye6ke3Cesd3aAo/.l3ko13.l3aAd2k3e8k3eksd3aAo/.l3kso12.ld2Aa9k2p6k3so2Ao/.l4ko.11l2kd2ea2k2a3ke2ke4k3so.2o/2.o4ko2h14k3eaA4k2e3k4so/2.l3kdh5k2s11kAa12s2o/3.okdh6k2s10khk2A8aA2o/4.od8ks9kh4k8Ao/5.oh7k2s13k2s4k2yo/5.l7k3s13k2s3ks2yo/5.ld6k2s13k3s3ks2o/5.lh5k3s12k3sd2k2so/5.l2k6s11kd4sdk2so/4.lh3ksd15sd3ksdso/4.l3ks2o4d12o3ksdso/3.lh3kso.o4so8.lh2ksd2so/3.l3kso2.l4so8.l3ksd2so/2.lh3kso2.l5so7.l3ksd2so/2.l3kso4.o5so5.lh2ksd3so/.lh3kso4.l6so4.l3ksd3so/.l3kso6.o6so3.l4ksdso/.l3kso7.o6so3.4od2so/lh2kso9.2o4so5.l4so/l4kso9.l5so4.l5so"},
"walkr5":{"w":49,"h":41,"ax":25,"ay":41,"feet":[-11,5],"px":"26.2l/25.l2ko/25.lkso15.2l/6.3l16.l2kso13.l2ko/5.lw2to15.lkako11.2l3ko/5.l4to14.lkakso9.lska2ko/4.lhk2to14.l2kakso7l.lsk2ako/3.lh2kso15.lk2a2ks7aosk3ako/2.lh2k2so15.lk2a3ks6as2k2a2ko/2.l2k2so16.lk2a13k2ako/.lh2kso16.la2ka13ka2ko/.l2k2so14.2lah17k2saol/.l2kso14.l3a2k5e6k5e2s3ao/lh2kso13.l3aAde2y4e4ke2C4ed3aAo/l3kso13.l3aAde2yw3e4ke2Cw3ed3aAo/l3kso13.l3aAde2y4e4ke2C4ed3aAo/l3kso13.l3aAde3yeye4ke3CeCed3aAo/.o2kso13.l3aAdke3ye6ke3Cesd3aAo/.l3ko13.l3aAd2k3e8k3eksd3aAo/.l3kso.8l4.o2Aa9k2p6k3so2Ao/.l4kol2h6ko3lkd2ea2k2a3ke2ke4k3so.2o/2.o3kdh5k2s9k3eaA4k2e3k4so/3.okdh6k2s11kAa12s2o/4.od8ks11kh2A8aA2o/5.oh7k2s9kh3k8Ao/5.l7k3s8kh4k2s4k2yo/5.ld6k2s14k2s4k2yo/5.lh5k3s14k2s3k2so/5.l2k6s14k3sd2kso/4.lh3ksd16k4sd2kso/4.l3ks2o10s5k3s2ksd2so/3.lh3ksol4d8o4sd4ks2o/3.l3kso.l4so7.5od3kso/3.l3kso.l4so10.lsd3kso/2.lh2kso2.l4so10.lsd3kso/2.l3kso2.l5so9.l2sd3kso/2.l3kso3.o4so8.l3sd3kso/.lh2kso4.l5so7.l3sd3kso/.l4kso4.o5so6.l3sd3kso/2.5o6.o4so5.l4so4kso/13.l5so4.l5s5o"},
"walkr6":{"w":50,"h":40,"ax":26,"ay":40,"feet":[-14,11],"px":"27.2l/6.3l17.l2ko/5.lw2to16.lkso15.2l/5.l3to16.l2kso13.l2ko/4.lh3to16.lkako11.2l3ko/3.lh2kto17.lkakso9.lska2ko/3.l2k2so16.l2kakso7l.lsk2ako/2.lhk2so17.lk2a2ks7aosk3ako/2.l2kso18.lk2a3ks6as2k2a2ko/.lhk2so18.lk2a13k2ako/.l2kso18.la2ka13ka2ko/lh2kso16.2lah17k2saol/l3kso15.l3a2k5e6k5e2s3ao/l3kso14.l3aAde2y4e4ke2C4ed3aAo/.o2kso14.l3aAde2yw3e4ke2Cw3ed3aAo/.l3ko14.l3aAde2y4e4ke2C4ed3aAo/.l3kso13.l3aAde3yeye4ke3CeCed3aAo/.l4ko13.l3aAdke3ye6ke3Cesd3aAo/2.o3kso.8l3.l3aAd2k3e8k3eksd3aAo/2.l4kol2h6ko3ld2Aa9k2p6k3so2Ao/3.o3kdh5k2s6kd2ea2k2a3ke2ke4k3so.2o/4.okdh6k2s9k3eaA4k2e3k4so/5.od8ks11kAa12s2o/6.oh7k2s9khk2A8aA2o/6.l7k3s8kh4k8Ao/6.ld6k2s14k2s4k2yo/6.lh5k3s14k2s3ks2yo/6.l2k6s14k3s3ks2o/6.l3ksd16k3sd2k2so/5.lh3ksd10s4kd3sksd2so/5.l3ksos3d9o3sd3ksdso/5.l3ksd4so8.3od4kso/6.o3ksd2so11.lsd3kso/6.l4ksdso10.l2sd4kso/7.o3ksd2so9.l3sd3kso/7.l3ksd2so8.l4sd4kso/7.l4ksd2so6.l5s2o3kso/8.4od3so6.l4so.l4kso/11.l4so5.l5so2.o3kso/11.l5so4.l5so2.l4kso"},
"walkr7":{"w":50,"h":40,"ax":26,"ay":40,"feet":[-17,8],"px":"27.2l/4.2l20.l2ko/3.lwto19.lkso15.2l/3.l3to18.l2kso13.l2ko/2.lh3to18.lkako11.2l3ko/2.l2kto19.lkakso9.lska2ko/.lhk2so18.l2kakso7l.lsk2ako/.l2kso19.lk2a2ks7aosk3ako/lh2kso19.lk2a3ks6as2k2a2ko/l2k2so19.lk2a13k2ako/l2kso19.la2ka13ka2ko/l2kso17.2lah17k2saol/l3ko16.l3a2k5e6k5e2s3ao/l3kso14.l3aAde2y4e4ke2C4ed3aAo/l3kso14.l3aAde2yw3e4ke2Cw3ed3aAo/.o3ko14.l3aAde2y4e4ke2C4ed3aAo/.l3kso13.l3aAde3yeye4ke3CeCed3aAo/.l4ko13.l3aAdke3ye6ke3Cesd3aAo/2.o3kso12.l3aAd2k3e8k3eksd3aAo/2.l4ko.11lkd2Aa9k2p6k3so2Ao/3.o4ko2h11kd2ea2k2a3ke2ke4k3so.2o/4.o2kdh5k2s9k3eaA4k2e3k4so/4.lkdh6k2s10khAa12s2o/5.od8ks9kh2k2A8aA2o/6.oh7k2s13k8Ao/6.l7k3s13k2s3ks2yo/6.ld6k2s13k3s3ks2yo/6.ld5k3s9kd2k3sd2k2s2o/7.ok6s11kd4sdk2so/7.l3ksd13sd3ksd2so/7.l3ks3d12o3ksdso/7.l3ksd2so10.l3ksdso/8.o3ksdo11.ld3kso/8.l4kso10.lsd3kso/9.o4kso9.lsd3kso/9.ld4kso7.l2sd3kso/9.lsd4kso5.l4sd2kso/9.l2sd3kso5.l4sd3kso/8.l3sd4kso5.5o3kso/8.l4sd4o10.l4kso"},
"standr":{"w":50,"h":41,"ax":26,"ay":41,"feet":[-19,13],"px":"27.2l/26.l2ko/26.lkso15.2l/2.2l22.l2kso13.l2ko/.l2to21.lkako11.2l3ko/lw3to20.lkakso9.lska2ko/lk3to19.l2kakso7l.lsk2ako/.o2kso19.lk2a2ks7aosk3ako/.l2kso19.lk2a3ks6as2k2a2ko/.l2kso19.lk2a13k2ako/.l2kso18.la2ka13ka2ko/.l2kso16.2lah17k2saol/.l3ko15.l3a2k5e6k5e2s3ao/.l3kso13.l3aAde2y4e4ke2C4ed3aAo/.l3kso13.l3aAde2yw3e4ke2Cw3ed3aAo/.l3kso13.l3aAde2y4e4ke2C4ed3aAo/.l3kso13.l3aAde3yeye4ke3CeCed3aAo/2.o2kso13.l3aAdke3ye6ke3Cesd3aAo/2.l3ko13.l3aAd2k3e8k3eksd3aAo/2.l3kso.10l.ld2Aa9k2p6k3so2Ao/2.l4kol2h8ko2kd2ea2k2a3ke2ke4k3so.2o/3.o3kdh5k2s9k3eaA4k2e3k4so/4.okdh6k2s11kAa12s2o/5.od8ks10khk2A8aA2o/6.oh7k2s8kh4k8Ao/6.l7k3s13k2s4k2yo/6.ld6k2s14k2s3ks2yo/6.ld5k3s13k3s3ks2o/7.ok6s10kd2k3s3k2so/7.l3ksd11kdhk3sd3kso/7.l3ksd11sd3ksd4kso/7.l3ks2d11o3ks2o4so/7.l3ksdso9.l3ksol5so/7.l3ksdo10.l3kso.o4so/7.l3ksdo10.l3kso.l4so/7.l4kso9.lh2kso3.o4so/7.ld3kso9.l3kso3.l4so/7.ld4kso8.l3kso4.o4so/7.lsd4kso6.lh2kso5.l4so/6.l3sd3kso6.l3kso5.l4so/6.l3sd4kso5.l4kso4.l5so"},
"leapr":{"w":54,"h":41,"ax":29,"ay":41,"feet":[0,1],"px":"31.2l/30.l2ko/30.lkso15.2l/30.l2kso13.l2ko/30.lkako11.2l3ko/30.lkakso9.lska2ko/29.l2kakso7l.lsk2ako/29.lk2a2ks7aosk3ako/3.l25.lk2a3ks6as2k2a2ko/2.lto24.lk2a13k2ako/.lw2to22.la2ka13ka2ko/.l3to20.2lah17k2saol/lhktso19.l3a2k5e6k5e2s3ao/l2k2so18.l3aAde2y4e4ke2C4ed3aAo/l2kso19.l3aAde2yw3e4ke2Cw3ed3aAo/l2kso19.l3aAde2y4e4ke2C4ed3aAo/l2kso19.l3aAde3yeye4ke3CeCed3aAo/l2kso19.l3aAdke3ye6ke3Cesd3aAo/l3ko19.l3aAd2k3e8k3eksd3aAo/l4ko18.ld2Aa9k2p6k3so2Ao/.o4ko6.11lhkd2ea2k2a3ke2ke4k3so.2o/.l5kol3.l2h2ks11k3eaA4k2e3k4so/2.o6ko2l2h4ks11khAa12s2o/3.o6kd2h6ks12k2A8aA2o/4.os4kdh7k2s8kd4k8Ao/5.2o3sd8k2s8kd4k2s4k2yo/7.4o7k3s12k3sd2ks2yo/10.lh6k2s11k4sksdks2o/10.l6k3s11kd4ksdkso/9.lh2k6s5k8sd4ksdso/8.lh3ksd11s8o4ksdo.5l/7.lh3ks4d9o8.o4ksolh3kso/6.lh4ksd3so16.l11kso/5.lh4ksd3so18.o11kso/4.lh4ksd3so20.o7ks3o/3.lh4ksd3so22.od3ksdo/3.l4ksd3so24.6o/3.l4ksd3so/4.4od3so/7.l5so/8.5o"},
"landr":{"w":49,"h":40,"ax":24,"ay":40,"feet":[9,17],"px":"26.2l/4.2l19.l2ko/3.l2to18.lkso15.2l/2.lw3to17.l2kso13.l2ko/2.l4to17.lkako11.2l3ko/2.lk2to18.lkakso9.lska2ko/.lhk2so17.l2kakso7l.lsk2ako/.l2kso18.lk2a2ks7aosk3ako/.l2kso18.lk2a3ks6as2k2a2ko/lh2kso18.lk2a13k2ako/l3kso17.la2ka13ka2ko/l3kso15.2lah17k2saol/l3kso14.l3a2k5e6k5e2s3ao/l3kso13.l3aAde2y4e4ke2C4ed3aAo/l3kso13.l3aAde2yw3e4ke2Cw3ed3aAo/.o3ko13.l3aAde2y4e4ke2C4ed3aAo/.l4ko3.6l3.l3aAde3yeye4ke3CeCed3aAo/.l5ko.l2h2ksko3l3aAdke3ye6ke3Cesd3aAo/2.o5ko2h4ks3kd3aAd2k3e8k3eksd3aAo/3.o3kd2h6ks3kd2Aa9k2p6k3so2Ao/4.o2kdh7k2s3kd2ea2k2a3ke2ke4k3so.2o/5.osd8k2s6k3eaA4k2e3k4so/6.2o7k3s8kAa12s2o/7.ld6k2s8khk2A8aA2o/7.ld5k3s12k8Ao/8.ok6s8kd4k2s4k2yo/8.l3ksd10kd4k2s4k2yo/8.l3ksds13k3sd2k2so/8.l3ks4d4s5k5sd2kso/8.l3ksd3s6o3sd4ksd2ko/8.l3ks4do2l3.5o3ksd3so/9.o7ksdsol5.l4ksd2so/9.l7ksd3so5.o3ksd3so/9.l8ksd2so5.l4ksd2so/10.2o2kso3d4so5.o4ksd2so/12.3o.7o7.o3ksd2so/30.l4ksd2so/31.o4ksd2so/32.o3ksd2so/32.l4ksd2so"},
"riser1":{"w":46,"h":40,"ax":23,"ay":40,"feet":[-8,11],"px":"23.2l/22.l2ko/22.lkso15.2l/22.l2kso13.l2ko/22.lkako11.2l3ko/22.lkakso9.lska2ko/21.l2kakso7l.lsk2ako/21.lk2a2ks7aosk3ako/21.lk2a3ks6as2k2a2ko/21.lk2a13k2ako/20.la2ka13ka2ko/18.2lah17k2saol/17.l3a2k5e6k5e2s3ao/16.l3aAde2y4e4ke2C4ed3aAo/16.l3aAde2yw3e4ke2Cw3ed3aAo/16.l3aAde2y4e4ke2C4ed3aAo/16.l3aAde3yeye4ke3CeCed3aAo/16.l3aAdke3ye6ke3Cesd3aAo/16.l3aAd2k3e8k3eksd3aAo/2.2l13.o2Aa9k2p6k3so2Ao/.l2to12.ld2ea2k2a3ke2ke4k3so.2o/lw3to11.l3k3eaA4k2e3k4so/l4to12.o4kAa12s2o/.o2tkso11.l5k2A8aA2o/.l3kso10.2lo3kh2k8Ao/2.o3ko8.2lh9k2s3k2yso/2.l3kso5.2l2h5kd4k2s3k2yo/2.l2k2so4.l2h6ksd4k2s4kso/2.l2kso5.lh7k2s3k3s3k2so/.lh2kso4.lh9ksd4sd3kso/.l2k2so4.lh9k2s3ksd2k2so/lh2kso5.l10k2sd3ksdkso/l3kso5.l9k3sd3ksd2so/l4ko4.2l9k3sd3ksd2so/.o4ko3lh2d7k4sd3ksd2so/.l10kd6k5so3ksd3so/2.o8ksd2k8so.o3ksd2so/3.os4k3so5ksds2dsol3ksd2so/4.2o4s2ol5ks2d3sol3ksd2so/6.4o3.2o4ksd4so4ksd2so"},
"riser2":{"w":51,"h":40,"ax":24,"ay":40,"feet":[-10,13],"px":"28.2l/27.l2ko/27.lkso15.2l/27.l2kso13.l2ko/27.lkako11.2l3ko/27.lkakso9.lska2ko/26.l2kakso7l.lsk2ako/26.lk2a2ks7aosk3ako/26.lk2a3ks6as2k2a2ko/26.lk2a13k2ako/25.la2ka13ka2ko/2.2l19.2lah17k2saol/.l2to17.l3a2k5e6k5e2s3ao/lw3to15.l3aAde2y4e4ke2C4ed3aAo/l4to15.l3aAde2yw3e4ke2Cw3ed3aAo/.o2tkso14.l3aAde2y4e4ke2C4ed3aAo/.l3kso14.l3aAde3yeye4ke3CeCed3aAo/2.o3ko14.l3aAdke3ye6ke3Cesd3aAo/2.l3kso13.l3aAd2k3e8k3eksd3aAo/2.l3kso13.ld2Aa9k2p6k3so2Ao/2.l2k2so7.7lkd2ea2k2a3ke2ke4k3so.2o/2.l2kso7.lhkh8k3eaA4k2e3k4so/.lh2kso6.l2h4ks7kAa12s2o/.l3kso5.l2h6ks5khk2A8aA2o/.l3kso5.lh7k2s8k8Ao/.l4ko4.lh8k2s3kd4k2s4k2yo/2.o4ko3ld9k2s3kd4k2s4k2yo/2.l8kd9k2s7k3s3k2so/3.o7kd9k2s4kd4sd3kso/4.os3k3sd7k3s4kd3ksd2k2so/5.2o3s3oh4k4s3k2sd3ksd2kso/7.3o2.l3k11so3ksd3so/12.l3ksd4s5ol3ksd3so/11.lh2kso4do5.l3ksd3so/11.l3kso4so5.l3ksd3so/11.l3ks2o4so4.l3ksd3so/12.o3kso5so3.l3ksd3so/12.l4kso5so2.l4ksd2so/13.o3kso5so3.4od3so/13.l4kso5so5.l5so"},
"downr1":{"w":42,"h":40,"ax":22,"ay":40,"feet":[-13,6],"px":"19.2l/18.l2ko/18.lkso15.2l/18.l2kso13.l2ko/18.lkako11.2l3ko/18.lkakso9.lska2ko/17.l2kakso7l.lsk2ako/17.lk2a2ks7aosk3ako/17.lk2a3ks6as2k2a2ko/17.lk2a13k2ako/16.la2ka13ka2ko/14.2lah17k2saol/5.2l6.l3a2k5e6k5e2s3ao/4.l2to4.l3aAde2y4e4ke2C4ed3aAo/3.lw3to3.l3aAde2yw3e4ke2Cw3ed3aAo/3.l4to3.l3aAde2y4e4ke2C4ed3aAo/2.lhk2to4.l3aAde3yeye4ke3CeCed3aAo/.lh2kso5.l3aAdke3ye6ke3Cesd3aAo/.l2k2so5.l3aAd2k3e8k3eksd3aAo/.l2kso7.o2Aa9k2p6k3so2Ao/lh2kso5.3lo2ea2k2a3ke2ke4k3so.2o/l3kso4.lhkh3k3eaA4k2e3k4so/l3kso3.l2h4ks2kAa12s2o/l3kso2.l2h6ks2k2A8aA2o/.o3ko2.lh7k2s3k8Ao/.l4kolh8k2s4k2s3k2yo/2.o4kd9k2s4k2s3k2yo/2.l4kd9k2s3k3s3k2so/3.os2kd9k2sd4sd2k2so/4.2o2sd7k3sd3ksdk2so/6.3o5k5sd3ksd2so/8.l3k7sd3ksd2so/7.lh3ksd3s3o3ksd2so/7.l3ks4do2.l3ksd2so/7.l3ksd2so3.l3ksd2so/7.l3ksd2so3.l3ksd2so/7.l3ksd2so3.l3ksd2so/7.l4ksd2so2.l3ksd2so/8.o3ksd2so2.l3ksd2so/8.l4ksd2so.l4ksd2so"},
"downr2":{"w":38,"h":40,"ax":20,"ay":40,"feet":[-9,6],"px":"15.2l/14.l2ko/14.lkso15.2l/14.l2kso13.l2ko/14.lkako11.2l3ko/14.lkakso9.lska2ko/13.l2kakso7l.lsk2ako/13.lk2a2ks7aosk3ako/13.lk2a3ks6as2k2a2ko/13.lk2a13k2ako/12.la2ka13ka2ko/10.2lah17k2saol/9.l3a2k5e6k5e2s3ao/8.l3aAde2y4e4ke2C4ed3aAo/8.l3aAde2yw3e4ke2Cw3ed3aAo/8.l3aAde2y4e4ke2C4ed3aAo/8.l3aAde3yeye4ke3CeCed3aAo/8.l3aAdke3ye6ke3Cesd3aAo/5.2l.l3aAd2k3e8k3eksd3aAo/4.l2to.o2Aa9k2p6k3so2Ao/3.lw3to.o2ea2k2a3ke2ke4k3so.2o/3.l4to2.ok3eaA4k2e3k4so/2.lhk2to4.o2kAa12s2o/2.l2k2so5.o2k2A8aA2o/.lh2kso5.2l3kh8Ao/.l2k2so3.2lh8k2sk2yso/.l2kso3.l2h4ks4k2sk2yso/lh2kso2.l2h10k2s3kso/l3kso.l2h10k3s3kso/l3kso.l10k4sd3kso/l3kso.lh9k2sksdk3so/.o3kolh10k2sksdks2o/.l4ko11k2sksd2so/.l5kd9k3sksd2so/2.o4k2d7k3s2ksd2so/3.o3s2d6k3s3ksd2so/4.5o4k4sd3ksd2so/8.l4k2sdsd3ksd2so/8.l5ks3d3ksd2so/9.2o4ks2d4ksd2so"},
"walkl0":{"w":50,"h":41,"ax":24,"ay":41,"feet":[-4,20],"px":"7.2l/6.l2ko/6.lkso15.2l19.l/6.l2kso13.l2ko17.lto/6.lkako11.2l3ko16.lw2to/6.lkakso9.lska2ko16.l3to/5.l2kakso7l.lsk2ako17.l3tso/5.lk2a2ks7aosk3ako17.l3kso/5.lk2a3ks6as2k2a2ko17.l3kso/5.lk2a13k2ako19.o2kso/4.la2ka13ka2ko19.l2kso/2.2lah17k2saol17.l2kso/.l3a2k5e6k5e2s3ao16.l2kso/l3aAd4e2ye4k4e2Ced3aAo14.lh2kso/l3aAdew2e2ye4kew2e2Ced3aAo14.l2k2so/l3aAd4e2ye4k4e2Ced3aAo14.l2kso/l3aAdeye3ye4keCe3Ced3aAo14.l2kso/l3aAdke3ye6ke3Cesd3aAo13.lhk2so/l3aAd2k3e8k3eksd3aAo13.l2kso/.o2Ao9k2p6k3sa2Ado12.lh2kso/2.o2eo2k2a3ke2ke4k3saA2dko11l.l2k2so/3.2o3eaA4k2e3k4s2A11kh3ksohk2so/5.4o12saA11kh5k2sdkso/9.2oA8a2Aks16k3sdso/11.o8A3k2s16k2sdo/12.o2y8k2s8kh7k2so/12.l2y8k2s15k3so/13.o8k3s15k2sdo/13.l7k3sd14k3sdo/14.o4kd4sd10k7so/14.l3ksd3ksd12sd3kso/14.l4so3ks12o2d3kso/14.l4so3kso10.ldh2kso/14.l4so3kso11.o3kso/15.o3sd3kso10.lh3ksdo/15.l3sd3kso9.lh3ksdso/16.o2sd3kso8.lh4ksd2so/15.l3sd3kso7.lh4ksd3so/16.4o3kso6.lh4kso4so/19.l4kso5.l3ks2o.o4so/19.l4kso4.lh3kso.l5so"},
"walkl1":{"w":50,"h":41,"ax":24,"ay":41,"feet":[-1,15],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko18.2l/6.lkako11.2l3ko17.l2to/6.lkakso9.lska2ko16.lw3to/5.l2kakso7l.lsk2ako17.l3tso/5.lk2a2ks7aosk3ako17.l2kso/5.lk2a3ks6as2k2a2ko17.l2kso/5.lk2a13k2ako18.l2kso/4.la2ka13ka2ko18.l2kso/2.2lah17k2saol16.l2kso/.l3a2k5e6k5e2s3ao15.l2kso/l3aAd4e2ye4k4e2Ced3aAo13.lh2kso/l3aAdew2e2ye4kew2e2Ced3aAo13.l3kso/l3aAd4e2ye4k4e2Ced3aAo13.l3kso/l3aAdeye3ye4keCe3Ced3aAo13.l2k2so/l3aAdke3ye6ke3Cesd3aAo13.l2kso/l3aAd2k3e8k3eksd3aAo13.l2kso/.o2Ao9k2p6k3sa2Ao4.8l.lh2kso/2.o2eo2k2a3ke2ke4k3saA2dko3lh2kh3ksol2k2so/3.2o3eaA4k2e3k4s2A9kh5k2sdk2so/5.4o12saA17k3sdso/9.2oA8a2As18k2sdo/11.o8A3ks9kh7k2so/11.lk2y3kh4k2s15k3so/12.o2y8k2s15k2sdo/12.l10k2s14k3sdo/13.o8k3s10k7so/13.l7k3sd11ksd3kso/13.l6k3sksd11sd3kso/12.l2sk4sd3ksd10o2d3kso/12.l4s4o3kso10.od3kso/11.l4so3.l3kso10.ld3kso/11.l4so3.l3kso11.o3kso/11.l4so4.o3kso9.lh3kso/11.l4so4.l3kso9.l3ksdo/11.l4so4.l3kso8.lh3ksdso/11.l4so5.o3kso6.lh3ksd2so/10.l5so5.l4kso5.l3ks4o/11.5o6.l4kso4.lh3kso"},
"walkl2":{"w":48,"h":40,"ax":24,"ay":40,"feet":[-14,18],"px":"7.2l/6.l2ko/6.lkso15.2l18.l/6.l2kso13.l2ko16.lto/6.lkako11.2l3ko15.lw2to/6.lkakso9.lska2ko15.l3to/5.l2kakso7l.lsk2ako16.l3to/5.lk2a2ks7aosk3ako16.l2kso/5.lk2a3ks6as2k2a2ko16.l2kso/5.lk2a13k2ako17.l2kso/4.la2ka13ka2ko17.l2kso/2.2lah17k2saol14.lh2kso/.l3a2k5e6k5e2s3ao13.l3kso/l3aAd4e2ye4k4e2Ced3aAo13.o2kso/l3aAdew2e2ye4kew2e2Ced3aAo13.l2kso/l3aAd4e2ye4k4e2Ced3aAo13.l2kso/l3aAdeye3ye4keCe3Ced3aAo13.l2kso/l3aAdke3ye6ke3Cesd3aAo13.l2kso/l3aAd2k3e8k3eksd3aAo3.8l.lh2kso/.o2Ao9k2p6k3sa2Ado3lh2kh3ksol2k2so/2.o2eo2k2a3ke2ke4k3saA2d6kh5k2sdk2so/3.2o3eaA4k2e3k4s2A15k3sdso/5.4o12saA18k2sdo/9.2oA8a2Aks9kh7k2so/11.o8A3k2s15k3so/12.o2y8k2s15k2sdo/12.l2y8k2s14k3sdo/13.o8k3sd9k6skso/13.l7k4sd10k2sd3kso/14.o5k3sksd12sd3kso/13.ls2k3sd4ks10o3d3kso/13.l4s4o3kso8.l2sd4kso/12.l5so2.l4kso6.l4so3kso/12.l4so4.o3kso5.l5so3kso/11.l5so4.l4kso4.l4soh2kso/11.l4so6.o3kso4.l4so3kso/10.l5so7.o3kso2.l4sdh3kso/10.l4so8.l4kso2.5o3kso/10.l4so9.o4kso5.l3kso/9.l5so9.l4kso4.lh3kso"},
"walkl3":{"w":48,"h":40,"ax":24,"ay":40,"feet":[-11,21],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko14.3l/6.lkako11.2l3ko13.lw2to/6.lkakso9.lska2ko13.l3to/5.l2kakso7l.lsk2ako14.l3to/5.lk2a2ks7aosk3ako14.l3kso/5.lk2a3ks6as2k2a2ko14.l3kso/5.lk2a13k2ako15.l3kso/4.la2ka13ka2ko16.o2kso/2.2lah17k2saol14.l2kso/.l3a2k5e6k5e2s3ao13.l3ko/l3aAd4e2ye4k4e2Ced3aAo12.l3kso/l3aAdew2e2ye4kew2e2Ced3aAo12.l3kso/l3aAd4e2ye4k4e2Ced3aAo12.l3kso/l3aAdeye3ye4keCe3Ced3aAo12.l3kso/l3aAdke3ye6ke3Cesd3aAo13.o2kso/l3aAd2k3e8k3eksd3aAo12.lh2kso/.o2Ao9k2p6k3sa2Ado11l.l2k2so/2.o2eo2k2a3ke2ke4k3saA2d8kh3ksoh2kso/3.2o3eaA4k2e3k4s2A9kh5k2sdk2so/5.4o12saAs16k3sdso/9.2oA8a2Ak2s16k2sdo/11.o8A3k2s8kh7k2so/12.o2y8k2s15k3so/12.l2y7k3s15k2sdo/13.o7k3sd14k3sdo/14.o4kd4sd10k6skso/14.l3ksd3ksd13sd3kso/14.l4so4ks9o4do3kso/14.l4s2o3kso7.l4so4kso/14.l4sol4kso5.l4so.o3kso/14.l4so.o4kso3.l5so.l3kso/13.l4so3.o4kso.l5so2.l3kso/13.l4so4.o4kso5so3.l3kso/13.l4so5.o4ksd3so5.o2kso/13.l4so5.l4ksd2so6.l2kso/13.l4so6.3o2d3so6.l3kso/12.l5so9.5o6.lh3kso"},
"walkl4":{"w":49,"h":41,"ax":24,"ay":41,"feet":[-8,24],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko12.2l/6.lkako11.2l3ko11.lwto/6.lkakso9.lska2ko11.l3to/5.l2kakso7l.lsk2ako12.l3tso/5.lk2a2ks7aosk3ako12.lkt2ko/5.lk2a3ks6as2k2a2ko13.o3kso/5.lk2a13k2ako15.o3ko/4.la2ka13ka2ko15.l3kso/2.2lah17k2saol14.o2kso/.l3a2k5e6k5e2s3ao13.l3ko/l3aAd4e2ye4k4e2Ced3aAo12.l3kso/l3aAdew2e2ye4kew2e2Ced3aAo12.l3kso/l3aAd4e2ye4k4e2Ced3aAo13.o2kso/l3aAdeye3ye4keCe3Ced3aAo13.l2kso/l3aAdke3ye6ke3Cesd3aAo13.l2kso/l3aAd2k3e8k3eksd3aAo13.l2kso/.o2Ao9k2p6k3sa2Ado12.lh2kso/2.o2eo2k2a3ke2ke4k3saA2dko11l.l2k2so/3.2o3eaA4k2e3k4s2A11kh3ksoh2kso/5.4o12saA11kh5k2sdk2so/9.2oA8a2Aks16k3sdso/11.o8A3k2s16k2sdo/12.o2y8k2s8kh7k2so/12.l2y8k2s15k3so/13.o8k3s15k2sdo/13.l4kd2k3s15k4so/14.o3kdk3sd11k6skso/14.l2kdh2ksd15sd4kso/15.osd3ks12o4d2o3kso/15.l2sd3kso8.l4so.l4kso/15.l2sd3kso8.l4so2.o3kso/15.l2sd3kso7.l5so2.l4kso/15.l3sd3kso5.l5so4.o3kso/15.l3sd4kso3.l6so4.l4kso/16.o2sd4kso2.l6so6.o3kso/16.l3s5o2.l6so7.l3kso/16.l4so5.l4s2o9.o3kso/15.l5so4.l5so9.lh3kso"},
"walkl5":{"w":49,"h":41,"ax":24,"ay":41,"feet":[-5,11],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko12.3l/6.lkako11.2l3ko11.l3to/6.lkakso9.lska2ko10.lw3to/5.l2kakso7l.lsk2ako12.o2t2ko/5.lk2a2ks7aosk3ako13.o4ko/5.lk2a3ks6as2k2a2ko13.l4kso/5.lk2a13k2ako15.o4ko/4.la2ka13ka2ko16.o3kso/2.2lah17k2saol14.l3kso/.l3a2k5e6k5e2s3ao14.o3ko/l3aAd4e2ye4k4e2Ced3aAo13.l3kso/l3aAdew2e2ye4kew2e2Ced3aAo13.l3kso/l3aAd4e2ye4k4e2Ced3aAo13.l3kso/l3aAdeye3ye4keCe3Ced3aAo13.l2k2so/l3aAdke3ye6ke3Cesd3aAo13.l2kso/l3aAd2k3e8k3eksd3aAo13.l2kso/.o2Ao9k2p6k3sa2Ao4.8l.lh2kso/2.o2eo2k2a3ke2ke4k3saA2dko3lh2kh3ksol2k2so/3.2o3eaA4k2e3k4s2A9kh5k2sdk2so/5.4o12saA17k3sdso/9.2oA8a2As18k2sdo/11.o8A3ks9kh7k2so/11.lk2y3kh4k2s15k3so/12.o2y8k2s15k2sdo/12.l10k2s14k4so/13.o3kd4k3s10k6skso/13.l3kd3k3s12k2sd4kso/13.l2kdh2k3sk14s2o3kso/14.odh3ksd4s8o4dol4kso/15.o3ksd5o7.l4so.o3kso/15.l3ksdso10.l4so.l3kso/15.l3ksdso10.l4so2.o3kso/14.lh2ksd2so9.l5so2.l3kso/14.l3ksd3so8.l4so3.l3kso/14.l3ksd3so7.l5so4.o3kso/14.l4ksd2so6.l5so4.lh3kso/14.l4ksd3so5.l4so6.5o/15.4od4so4.l5so"},
"walkl6":{"w":50,"h":40,"ax":24,"ay":40,"feet":[-10,14],"px":"7.2l/6.l2ko31.3l/6.lkso15.2l13.lw2to/6.l2kso13.l2ko12.l3to/6.lkako11.2l3ko12.l3tko/6.lkakso9.lska2ko13.ot2kso/5.l2kakso7l.lsk2ako14.l4ko/5.lk2a2ks7aosk3ako15.o3kso/5.lk2a3ks6as2k2a2ko16.o3ko/5.lk2a13k2ako17.l3kso/4.la2ka13ka2ko18.o3ko/2.2lah17k2saol16.l3kso/.l3a2k5e6k5e2s3ao15.l3kso/l3aAd4e2ye4k4e2Ced3aAo14.l2k2so/l3aAdew2e2ye4kew2e2Ced3aAo14.l2kso/l3aAd4e2ye4k4e2Ced3aAo14.l2kso/l3aAdeye3ye4keCe3Ced3aAo13.lh2kso/l3aAdke3ye6ke3Cesd3aAo13.l2k2so/l3aAd2k3e8k3eksd3aAo3.8l.lh2kso/.o2Ao9k2p6k3sa2Ado3lh2kh3ksol2k2so/2.o2eo2k2a3ke2ke4k3saA2d6kh5k2sdk2so/3.2o3eaA4k2e3k4s2A15k3sdso/5.4o12saA18k2sdo/9.2oA8a2Aks9kh7k2so/11.o8A3k2s15k3so/12.o2y8k2s15k2sdo/12.l2y8k2s14k4so/13.o8k3s10k6skso/13.l4kd2k3s12k2sd3kso/14.o2kdhk3sd14sd4kso/14.l2sd3ksd3s9o3dso3kso/15.2oh3ksd3o8.l4sd3kso/16.l3ksdso11.o2sdh2kso/15.lh3ksd2so10.lsdh3kso/15.l3ksd3so9.l2sd3kso/14.lh3ksd4so8.l2sd3kso/14.l3ks2o5so6.l2sdh3kso/13.lh3kso.o4so6.l3sd4o/13.l4kso.l5so5.l4so/13.l4kso.l5so4.l5so"},
"walkl7":{"w":50,"h":40,"ax":24,"ay":40,"feet":[-7,17],"px":"7.2l/6.l2ko34.2l/6.lkso15.2l16.l2to/6.l2kso13.l2ko14.lw2to/6.lkako11.2l3ko14.l3tso/6.lkakso9.lska2ko15.ot2ko/5.l2kakso7l.lsk2ako16.l3kso/5.lk2a2ks7aosk3ako17.o3ko/5.lk2a3ks6as2k2a2ko17.l3kso/5.lk2a13k2ako18.l3kso/4.la2ka13ka2ko19.o2kso/2.2lah17k2saol17.l2kso/.l3a2k5e6k5e2s3ao16.l2kso/l3aAd4e2ye4k4e2Ced3aAo14.lh2kso/l3aAdew2e2ye4kew2e2Ced3aAo14.l2k2so/l3aAd4e2ye4k4e2Ced3aAo14.l2kso/l3aAdeye3ye4keCe3Ced3aAo13.lh2kso/l3aAdke3ye6ke3Cesd3aAo13.l2k2so/l3aAd2k3e8k3eksd3aAo12.lh2kso/.o2Ao9k2p6k3sa2Ado11l.l2k2so/2.o2eo2k2a3ke2ke4k3saA2d8kh3ksohk2so/3.2o3eaA4k2e3k4s2A9kh5k2sdkso/5.4o12saAs16k3sdso/9.2oA8a2Ak2s16k2sdo/11.o8A3k2s8kh7k2so/12.o2y8k2s15k3so/12.l2y7k3s15k2sdo/13.o4kd2k3sd14k3sdo/14.o3kdk3sd11k7so/14.ls2kd3ksd13sd3kso/15.2osd3ks12o3d3kso/16.lsd3kso10.l2sd3kso/17.oh2ksdo11.odh2kso/17.l3ksdso10.lh3kso/17.l3ksdso9.lh3kso/17.l3ksd2so7.lh3ksdo/17.l2ksd4so5.lh3ksdso/16.lh2ksd4so5.l3ksd2so/16.l4ks4o5.lh3ksd3so/16.l4kso9.4od4so"},
"standl":{"w":50,"h":41,"ax":24,"ay":41,"feet":[-13,19],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko18.2l/6.lkako11.2l3ko17.l2to/6.lkakso9.lska2ko16.lw3to/5.l2kakso7l.lsk2ako17.l3tso/5.lk2a2ks7aosk3ako17.l2kso/5.lk2a3ks6as2k2a2ko17.l2kso/5.lk2a13k2ako18.l2kso/4.la2ka13ka2ko18.l2kso/2.2lah17k2saol16.l2kso/.l3a2k5e6k5e2s3ao15.l2kso/l3aAd4e2ye4k4e2Ced3aAo13.lh2kso/l3aAdew2e2ye4kew2e2Ced3aAo13.l3kso/l3aAd4e2ye4k4e2Ced3aAo13.l3kso/l3aAdeye3ye4keCe3Ced3aAo13.l2k2so/l3aAdke3ye6ke3Cesd3aAo13.l2kso/l3aAd2k3e8k3eksd3aAo13.l2kso/.o2Ao9k2p6k3sa2Ado.10l.lh2kso/2.o2eo2k2a3ke2ke4k3saA2dkolh4kh3ksol2k2so/3.2o3eaA4k2e3k4s2A9kh5k2sdk2so/5.4o12saA17k3sdso/9.2oA8a2Aks17k2sdo/11.o8A3k2s8kh7k2so/12.o2y8k2s15k3so/12.l2y8k2s15k2sdo/13.o8k3s14k3sdo/13.l7k3sd10k7so/14.o4kd3sksd9k2sd3kso/14.l3k2sd3ksd11sd3kso/14.l4s2o3ks11o2d3kso/13.l5sol3kso9.lsd3kso/13.l4so.l3kso10.od3kso/13.l4so.l3kso10.ld3kso/12.l4so3.o3kso9.lh3kso/12.l4so3.l3kso9.l3ksdo/11.l4so4.l3kso8.lh3ksdo/11.l4so5.o3kso6.lh3ksdso/11.l4so5.l4kso5.l3ksd3so/10.l5so5.l4kso4.lh3ksd3so"},
"leapl":{"w":54,"h":41,"ax":25,"ay":41,"feet":[0,1],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko23.l/5.lk2a13k2ako23.lto/4.la2ka13ka2ko22.lw2to/2.2lah17k2saol20.l3to/.l3a2k5e6k5e2s3ao19.lktkso/l3aAd4e2ye4k4e2Ced3aAo18.l3kso/l3aAdew2e2ye4kew2e2Ced3aAo19.o2kso/l3aAd4e2ye4k4e2Ced3aAo19.l2kso/l3aAdeye3ye4keCe3Ced3aAo19.l2kso/l3aAdke3ye6ke3Cesd3aAo19.l2kso/l3aAd2k3e8k3eksd3aAo19.l2kso/.o2Ao9k2p6k3sa2Ado18.lhk2so/2.o2eo2k2a3ke2ke4k3saA2d2ko10l6.lh2kso/3.2o3eaA4k2e3k4s2A11kh2k2so3.2lh2k2so/5.4o12saAs11kh4k2so2lh3k2so/9.2oA8a2A2s10kh6k2sd4k2so/11.o8A2k2sd8kh7k2sd2k3so/12.o2y7k2sd16k2sd3s2o/12.l2y2kd3k3s16k3s4o/13.o2kdhk4s17k3so/13.l2kd4ksd16k4so/13.lsdh3ksd4s9k6s2kso/7.5l.ldh3ks8o11sd4kso/6.lh3ksolh3kso8.9o4d4kso/6.l11kso16.l3sd5kso/6.l10kso18.o3sd5kso/7.2o7kso20.o3sd5kso/9.2o3ksdo22.o3sd5kso/11.5o24.o3sd5kso/40.l4sd4kso/41.o4sd4o/41.l5so/42.5o"},
"landl":{"w":49,"h":40,"ax":25,"ay":40,"feet":[-16,-8],"px":"7.2l/6.l2ko33.2l/6.lkso15.2l15.l2to/6.l2kso13.l2ko13.lw3to/6.lkako11.2l3ko13.l4to/6.lkakso9.lska2ko14.o2tko/5.l2kakso7l.lsk2ako15.l3kso/5.lk2a2ks7aosk3ako16.o2kso/5.lk2a3ks6as2k2a2ko16.l3ko/5.lk2a13k2ako17.l3kso/4.la2ka13ka2ko17.l3kso/2.2lah17k2saol15.l3kso/.l3a2k5e6k5e2s3ao14.l3kso/l3aAd4e2ye4k4e2Ced3aAo13.l3kso/l3aAdew2e2ye4kew2e2Ced3aAo13.l2k2so/l3aAd4e2ye4k4e2Ced3aAo13.l2kso/l3aAdeye3ye4keCe3Ced3aAo3.6l3.lh2kso/l3aAdke3ye6ke3Cesd3aAo3l2h2k2so.lh2k2so/l3aAd2k3e8k3eksd3aAd3kh4k2soh2k2so/.o2Ao9k2p6k3sa2Ad3kh6k2sdk2so/2.o2eo2k2a3ke2ke4k3saA2d3kh7k2sd2so/3.2o3eaA4k2e3k4s2A14k2sdso/5.4o12saA15k3s2o/9.2oA8a2A2s14k2sdo/11.o8A2k2s13k3sdo/11.lk2y7k2sd8k7so/12.o2y7k2sd9ksd3kso/12.l4kd3k3s6k5sd3kso/13.o3kdk4sk8s4d3kso/13.l2kdh3ksd3s6o3sd3kso/12.l3sd3ks5o3.3l4d3kso/12.l2sdh3kso5.2lsdh6kso/11.l3sd3kso5.l3sd7kso/11.l2sdh3kso5.l3sd7kso/10.l2sdh3kso6.l4s2do2ks2o/10.l2sd3kso8.6o.3o/9.l2sdh3kso/8.l2sdh3kso/8.l2sd4kso/8.l2sd4kso"},
"risel1":{"w":46,"h":40,"ax":23,"ay":40,"feet":[-10,9],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAd4e2ye4k4e2Ced3aAo/l3aAdew2e2ye4kew2e2Ced3aAo/l3aAd4e2ye4k4e2Ced3aAo/l3aAdeye3ye4keCe3Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3sa2Ao13.2l/2.o2eo2k2a3ke2ke4k3saA2do12.l2to/3.2o3eaA4k2e3k4s2Ak2so11.lw3to/5.4o12saA3kso12.l4to/9.2oA8a2A3k2so11.lhk2to/11.o8Ak2s3ko2l10.l2k2so/10.l2k2y6k2s6kol8.l2kso/11.ok2y6k2sd2kh4kol5.lh2kso/11.l9k2sdh6k2so4.l3kso/11.l8k3sh7k2so5.o3ko/12.o4kd4sd9k2so4.l3kso/12.l4kd3ksh9k2so4.l4ko/13.oskdh2ksd10k2so5.o3kso/13.l2sd3ksd9k3so5.l3kso/13.l2sd3ksd9k3sol4.l2k2so/13.l2sd3ksd8k3s2dko3lh2kso/12.l3sd3kso7k4sd8k2so/12.l2sdh2kso.o2k6sksd7k2so/12.l2sd3ksols2dkdh4ksos4k3so/12.l2sd4kso3s2d5ks3o4s2o/12.l2sd4kso4sd4kso3.4o"},
"risel2":{"w":51,"h":40,"ax":27,"ay":40,"feet":[-12,11],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol19.2l/.l3a2k5e6k5e2s3ao17.l2to/l3aAd4e2ye4k4e2Ced3aAo15.lw3to/l3aAdew2e2ye4kew2e2Ced3aAo15.l4to/l3aAd4e2ye4k4e2Ced3aAo14.lhk2to/l3aAdeye3ye4keCe3Ced3aAo14.l2k2so/l3aAdke3ye6ke3Cesd3aAo14.l2kso/l3aAd2k3e8k3eksd3aAo13.lh2kso/.o2Ao9k2p6k3sa2Ado13.l3kso/2.o2eo2k2a3ke2ke4k3saA2dko6l7.l3kso/3.2o3eaA4k2e3k4s2A7kh2kso7.o3ko/5.4o12saA7kh4k2so6.l3kso/9.2oA8a2A2s5kh6k2so5.l3kso/11.o8A2k2s4kh7k2so5.l3kso/11.lk2y7k2sd11k3so4.l2k2so/12.o2y7k2sd11k3sdo3lh2kso/12.l8k3s12k3sd6k2so/13.o4kd4sd12k3sd5k2so/13.l4kd3ksd11k3sds3k3so/14.os2kd3ksd9k5s3o3s2o/14.l3sd3kso3s4k4s2kso2.3o/14.l3sd3ks6o4sd3kso/14.l3sd3kso5.o4do3kso/14.l3sd3kso5.l4so3kso/14.l3sd3kso4.l4sol3kso/14.l3sd4kso2.l5soh2kso/14.l3sd4kso.l5soh3kso/14.l4sd4o2.l5so4kso/14.l5so5.l5so4kso"},
"downl1":{"w":42,"h":40,"ax":20,"ay":40,"feet":[-5,14],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao6.2l/l3aAd4e2ye4k4e2Ced3aAo4.l2to/l3aAdew2e2ye4kew2e2Ced3aAo3.lw3to/l3aAd4e2ye4k4e2Ced3aAo3.l4to/l3aAdeye3ye4keCe3Ced3aAo4.o2t2ko/l3aAdke3ye6ke3Cesd3aAo5.o3kso/l3aAd2k3e8k3eksd3aAo5.l3kso/.o2Ao9k2p6k3sa2Ao7.o3ko/2.o2eo2k2a3ke2ke4k3saAdo3l5.l3kso/3.2o3eaA4k2e3k4s2A2kh2kso4.l3kso/5.4o12saA2kh4k2so3.l3kso/9.2oA8a2Askh6k2so2.l2k2so/11.o8Ak2sh7k2so2.l2kso/11.lk2y6k2s8k3solhk2so/11.lk2y6k2s8k3sd3kso/11.l8k3s8k3sd2k2so/12.o4kd4sd8k3sd3so/13.o3kd3ksd7k3sd2s2o/14.o2sd3ksd5k5s3o/14.l2sd3ksd3k4s2kso/14.l2sd3ks3o3sd4kso/14.l2sd3kso2.o4d3kso/14.l2sd3kso3.o2sd3kso/14.l2sd3kso3.l2sd3kso/14.l2sd3kso3.l2sd3kso/14.l2sd3kso2.l2sdh3kso/14.l2sd4kso.l2sd4kso/14.l2sd4kso.l2sd4kso"},
"downl2":{"w":38,"h":40,"ax":18,"ay":40,"feet":[-5,10],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAd4e2ye4k4e2Ced3aAo/l3aAdew2e2ye4kew2e2Ced3aAo/l3aAd4e2ye4k4e2Ced3aAo/l3aAdeye3ye4keCe3Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo.2l/.o2Ao9k2p6k3sa2Ao.l2to/2.o2eo2k2a3ke2ke4k3saA2o.lw3to/3.2o3eaA4k2e3k4s2Aso2.l4to/5.4o12saA2so4.o2tkso/9.2oA8a2Akso5.l4ko/11.o8As3kol5.o3kso/10.l2k2y4k2s5kol3.l3kso/10.l2k2y4k2sh4k2so3.o3ko/10.l8k2s6k2so2.l3kso/10.l7k3s6k3so.l3kso/10.l4kd4s8k2so.l3kso/10.ls3kd2kh9k2so.l2k2so/11.2o2kd12k3sol2kso/12.l2sd12k3soh2kso/12.l2sd11k3sd3k2so/12.l2sd10k3s2d2k2so/12.l2sd3ks5k4s2d3so/12.l2sd3ksd2k4sks5o/12.l2sd3ksdkd2s3kso/12.l2sd4ks2d5kso/12.l2sd4ks2d4kso"},
"turn1":{"w":50,"h":41,"ax":23,"ay":41,"feet":[-8,15],"px":"27.2l/26.l2ko/26.lkso15.2l/26.l2kso13.l2ko/26.lkako11.2l3ko/26.lkakso9.lska2ko/25.l2kakso7l.lsk2ako/25.lk2a2ks7aosk3ako/2.2l21.lk2a3ks6as2k2a2ko/.l2to20.lk2a13k2ako/lw3to18.la2ka13ka2ko/l4to16.2lah17k2saol/.o2tkso14.l3a2k5e6k5e2s3ao/.l3kso13.l3aAde2y4e4ke2C4ed3aAo/2.o3ko13.l3aAde2yw3e4ke2Cw3ed3aAo/2.l3kso12.l3aAde2y4e4ke2C4ed3aAo/2.l3kso12.l3aAde3yeye4ke3CeCed3aAo/2.l2k2so12.l3aAdke3ye6ke3Cesd3aAo/2.l2kso13.l3aAd2k3e8k3eksd3aAo/2.l2kso13.ld2Aa9k2p6k3so2Ao/.lh2kso13.lkd2ea2k2a3ke2ke4k3so.2o/.l3kso8.6l4k3eaA4k2e3k4so/.l3kso7.lhkh9kAa12s2o/.l4ko6.l2h4ks5khk2A8aA2o/2.o4ko4.l2h6ks8k8Ao/2.l5ko2.l2h7k2s7k2s4k2yo/3.o5kold10ks2kd4k2s4k2yo/4.o6kdh9k2s6k2s4kso/5.o5kd9k3s5k3s3k2so/6.o4sd9k2s3kd4sd2k2so/7.5o9k2s4kd3ksdkso/11.l8k3s2k2sd3ksd2so/12.oh4k9so3ksd3so/12.l3k8s3ol3ksd3so/12.l3ksd3s3o4.o3ksd2so/12.l3ks4dsol4.l3ksd2so/12.l3ksd6so3.l3ksd2so/12.l4ksd5so4.o2ksd3so/13.o4ksd5so3.l3ksd2so/14.o3ks6o4.l3ksd2so/14.l4kso8.l4ksd2so"},
"away1":{"w":42,"h":40,"ax":22,"ay":40,"feet":[1,6],"px":"19.2l/18.l2ko/18.lkso15.2l/18.l2kso13.l2ko/18.lksko11.2l3ko/18.lkskso9.lsks2ko/17.l2kskso7l.lsk2sko/17.lk2s2ks7aosk3sko/17.lk2s3ks6as2k2s2ko/17.lk2s13k2sko/16.la2ks13ks2ko/2.2l10.2lah17k2saol/.l2to8.l3a18k2s3ao/lw3to6.l3aAd17ksd3aAo/l4to6.l3aAd17ksd3aAo/.o2tko6.l3aAd17ksd3aAo/.l3kso5.l3aAd17ksd3aAo/.l3kso5.l3aAd17ksd3aAo/2.o3ko5.l3aAd4k6d7ksd3aAo/2.l3kso5.o2Ao4kd6a2d4k3so2Ao/2.l3kso6.2o.o2kda6A2ad2k3so.2o/3.o2kso10.odaA6k2Aad3so/3.l3ko9.2laA8ksAds2o/3.l3kso7.lhkh10ks2o/3.l4ko6.l2h5ks6k2so/4.o4kol3.l2h3d4ks4k3so/4.l6ko2l3dh2kd4ks3k2so/5.o14ksd3k2s2k2so/6.os11k2sd3k2sk3so/7.2os6k4sd4k2sd2sdo/9.2o6s3d4k4s2dso/11.2o4d7k2sksd2so/13.o9k3sksd2so/13.l8k3s2ksd2so/13.l3k7s3ksd2so/13.l3ksd3ksd3ksd2so/13.l3ksd4sd3ksdso/13.l4ks4do3ksdso/14.5o3sdh2ksd3so/19.4o4ks3o"},
"away2":{"w":32,"h":41,"ax":15,"ay":41,"feet":[-7,7],"px":"9.2l/8.l2ko/8.lkso15.2l/8.l2kso13.l2ko/8.lksko11.2l3ko/8.lkskso9.lsks2ko/7.l2kskso7l.lsk2sko/7.lk2s2ks7aosk3sko/7.lk2s3ks6as2k2s2ko/7.lk2s13k2sko/6.la2ks13ks2ko/3.3lah17k2saol/2.l2t2a18k2s3ao/.lw3tAd17ksd3aAo/.l4tAd17ksd3aAo/.lk2taAd17ksd3aAo/.l2ksaAd17ksd3aAo/lh2ksaAd17ksd3aAo/l3ksaAd17ksd3aAo/l3ksAo7k6d4k3so2Ao/l3kso.o4k2d6ad2k3so.2o/l3kso2.o2kd2a6Aad3so/l3kso3.2od2A6kAad2o/.o3ko4.la9kAo/.l3kso2.lhAkh7k2so/.l4ko.lhkh5ks3k2so/2.o4kol5d4ks2k2so/2.l11kd3k5so/3.o10ksd3k3so/4.os7k2sd3k3so/5.2o7sd4k2sdo/6.l7d4k3sdo/6.ld10k3sdo/6.lh9k3skso/6.l9k3s2kso/6.l4k7s3kso/6.l3ksd4ksd3kso/7.o3ksd3sdh2ksdo/7.l3ks3d2o3ksdo/7.l3ksd3so3ksdso/7.l4ks3ol4kso"},
"away3":{"w":30,"h":40,"ax":16,"ay":40,"feet":[-7,-2],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lksko11.2l3ko/6.lkskso9.lsks2ko/5.l2kskso7l.lsk2sko/5.lk2s2ks7aosk3sko/5.lk2s3ks6as2k2s2ko/5.lk2s13k2sko/4.la2ks13ks2ko/2.2lah2k2d13k2saol/.l3a2kd2td12k2s3ao/l3aA2dw3td11ksd3aAo/l3aA2d4td11ksd3aAo/l3aAdkd2tkd11ksd3aAo/l3aAdkd3ksd10ksd3aAo/l3aAdkd3ksd10ksd3aAo/l3aAd2kd3k7d4ksd3aAo/.o2Ao3kd3ks6ad2k3so2Ao/2.2o.o2kd3ks6Aad3so.2o/6.o2kd3kd5kAadso/7.2od3ksd5kA2o/9.o4kdh4k2so/8.lhd3ksd3k3so/8.lkd4kd4k2so/9.okd4kd3k2so/8.l2hd4ksd2k3so/8.l3kd2k2sd3k2so/8.ld3kd2sd3k3so/8.lh4k2d4k3so/8.l11k3so/8.l10k4so/8.l9k3skso/8.l3k8s2kso/8.l3ksd4kd3kso/8.l3ksd3sdh3kso/8.l3ksd3od4kso/8.l4ksdols4do/8.l4kso2.5o"},
"away4":{"w":30,"h":41,"ax":18,"ay":41,"feet":[-6,8],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lksko11.2l3ko/6.lkskso9.lsks2ko/5.l2kskso7l.lsk2sko/5.lk2s2ks7aosk3sko/5.lk2s3ks6as2k2s2ko/5.lk2s13k2sko/4.la2ks13ks2ko/2.2lah10k2d5k2saol/.l3a10kd2td4k2s3ao/l3aAd8kdw3td3ksd3aAo/l3aAd8kd4td3ksd3aAo/l3aAd9kd2tkd3ksd3aAo/l3aAd9kd3ksd2ksd3aAo/l3aAd9kd3ksd2ksd3aAo/l3aAd10kd3kd2ksd3aAo/.o2Ao8k4d3ksd3so2Ao/2.2o.o6kd4a3ksd2so.2o/6.o4kda4A3ksdso/7.2osdaA3kd3ks2o/9.oaA4kd3ksdo/9.lA5kd3ksdso/9.l5khd3ksd2so/9.l4khkd2k2sdk2so/9.l3kh2kd2ksd2k2so/9.l5kdh2ksd2k3so/10.o4kd2k2sd2k3so/10.lkd3kd2sd3k2sdo/10.ldh4k2d4k3so/10.ld10k4so/10.ld10k2skso/10.ld8k4skso/10.ld3k7s3kso/10.ld3ksd3ksd3kso/10.ld3ksd4sd3kso/9.lsd3kso5d3kso/9.lsd3kso3sdh2kso/10.2o4ks4o4kso"},
"away5":{"w":32,"h":40,"ax":20,"ay":40,"feet":[3,8],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lksko11.2l3ko/6.lkskso9.lsks2ko/5.l2kskso7l.lsk2sko/5.lk2s2ks7aosk3sko/5.lk2s3ks6as2k2s2ko/5.lk2s13k2sko2l/4.la2ks13ks2ko2to/2.2lah17ksdw3to/.l3a18ksd4to/l3aAd17ksda2tkso/l3aAd17ksda3kso/l3aAd17ksd2a3ko/l3aAd17ksd2a3kso/l3aAd17ksd2a3kso/l3aAd8k6d3ksd2a3kso/.o2Ao7k2d6adk3so2A2kso/2.2o.o5kd2a6Aad2so.2o2kso/6.o3kda2A6kAado2.lh2kso/7.2osdA9kAaol.l3kso/9.2o9kh3ksol2k2so/9.lh7kh5ksdh2kso/9.l7kh3k4dh2k2so/10.o5kh3kdh5k2so/10.l4kh3kdh5k2so/10.l8kd3k4sdso/11.o2kd5kd3s3dsdo/11.ldkd6k3dk3sdo/11.lsdh10k3sdo/11.lsd10k4so/11.lsd9k3skso/11.lsd3k8s2kso/11.lsd3ksd4kd3kso/11.lsd4ksd3sd3kso/10.l2sd4ks3d2o3kso/10.l3s2d2od3sdh3kso/11.5o2.5o4kso"},
"turn2":{"w":46,"h":41,"ax":27,"ay":41,"feet":[-13,9],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAd4e2ye4k4e2Ced3aAo/l3aAdew2e2ye4kew2e2Ced3aAo9.2l/l3aAd4e2ye4k4e2Ced3aAo8.l2to/l3aAdeye3ye4keCe3Ced3aAo7.lw3to/l3aAdke3ye6ke3Cesd3aAo7.l4to/l3aAd2k3e8k3eksd3aAo8.o2tkso/.o2Ao9k2p6k3sa2Ado9.o3ko/2.o2eo2k2a3ke2ke4k3saA2dso9.l3kso/3.2o3eaA4k2e3k4s2A4ko5l5.o3ko/5.4o12saA7kh3kso4.l3kso/9.2oA8a2A2s4kh5k2so3.l3kso/11.o8A2k2s11k2so2.l3kso/11.lk2y7k2s3kh7k2dso.l3kso/12.o2y7k2sd9kdhkdo.l3kso/12.l9k2s9kdh2kso.l2k2so/12.l8k3s9kd3kso.l2kso/13.o4kd4sd9kd4kolh2kso/14.o3kd3ksd9kd8k2so/14.l3sd3ksd9ksd6k2so/14.l3sd3kso2s3k5sd4k3so/14.l2sdh2kso.4o4sd2kd4s2o/14.l2sd3kso5.o4d3kd3o/13.l3sd3kso5.l3sd3kso/13.l3sd3kso4.l4so3kso/13.l3sd4kso2.l4sdh3kso/13.l3sd4kso.l4sdh3kso/13.l4sd4o2.l4sd4kso/13.l5so5.l4sd4kso"},
"neck":{"w":33,"h":40,"ax":12,"ay":40,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l2k5e6k5e2so/.lkey3eye4keC3eCeso/.lkeyw2eye4keCw2eCeso/.lkey3eye4keC3eCeso/.lke2ye2ye4ke2Ce2Ceso/.l2ke3ye6ke3Ce2so/.l3k3e8k3ek2so/.l9k2p6k3so5.2l/2.o7ke2ke4k3so5.l2to/3.o7k2e3k4so5.lw3to/4.2o12s2o6.l4to/3.l16ao4.lhk2to/2.l3a5A2y4A3aAo3.l2k2so/2.l3aAo3k2y3ko3aAo2.lh2kso/2.l3aAo8ko3aAo2.l3kso/2.l3aAo8ko3aAo2.l4ko/3.o2Aok8dko2Ao4.o3kso/3.l2okdh2kdh2ksdk2ol4.l4ko/2.lh3kd3kd3ksd2k2so4.o4ko/2.l4kd3kd3ksd2k2so4.l4kso/2.l5d3kd3ks5do5.o3kso/.lh3ksd3kd3ksdh3kso4.l3kso/lh4ksd3kd3ksd4k2so2.lh2k2so/l5ksd3kd3ksd4k2so2lh3kso/l5ksd3kd3ksd4k2sd5k2so/l5ksd3kd3ksd4k2sd4k2so/l5ksd3kd3ksd4k2sd2k3so/l4k2sd3kd3ksd3k3sd3s2o"},
"neck_shut":{"w":33,"h":40,"ax":12,"ay":40,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.l18k2so/.l18k2so/.l18k2so/.lke5ke4ke5keso/.l2ke3ke6ke3ke2so/.l3k3e8k3ek2so/.l9k2p6k3so5.2l/2.o7ke2ke4k3so5.l2to/3.o7k2e3k4so5.lw3to/4.2o12s2o6.l4to/3.l16ao4.lhk2to/2.l3a5A2y4A3aAo3.l2k2so/2.l3aAo3k2y3ko3aAo2.lh2kso/2.l3aAo8ko3aAo2.l3kso/2.l3aAo8ko3aAo2.l4ko/3.o2Aok8dko2Ao4.o3kso/3.l2okdh2kdh2ksdk2ol4.l4ko/2.lh3kd3kd3ksd2k2so4.o4ko/2.l4kd3kd3ksd2k2so4.l4kso/2.l5d3kd3ks5do5.o3kso/.lh3ksd3kd3ksdh3kso4.l3kso/lh4ksd3kd3ksd4k2so2.lh2k2so/l5ksd3kd3ksd4k2so2lh3kso/l5ksd3kd3ksd4k2sd5k2so/l5ksd3kd3ksd4k2sd4k2so/l5ksd3kd3ksd4k2sd2k3so/l4k2sd3kd3ksd3k3sd3s2o"},
"w_lift1":{"w":33,"h":40,"ax":12,"ay":40,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.lk7e4k7eso/.lkeyw2eye4keCw2eCeso/.lkey3eye4keC3eCeso/.lke2ye2ye4ke2Ce2Ceso/.l2ke3ye6ke3Ce2so/.l3k3e8k3ek2so/.l9k2p6k3so5.2l/2.o7ke2ke4k3so5.l2to/3.o7k2e3k4so5.lw3to/4.2o12s2o6.l4to/3.l16ao4.lhk2to/2.l3a11A3aAo3.l2k2so/2.l3aAo8ko3aAo2.lh2kso/2.l3aAo8ko3aAo2.l3kso/2.l3aAo8ko3aAo2.l4ko/3.o2Aok4d5ko2Ao4.o3kso/3.l2okdh2ksd5k2o5.l4ko/2.lh3kd3ksd4kohko5.o4ko/2.l4kd3ksd3koh2kso4.l4kso/2.l5d3ksdk3o3kso5.o3kso/.lh3ksd3ks2oh5ksol4.l3kso/lh4ksd3koh6k2soso2.lh2k2so/l5ksd3ko6k2so2so2lh3kso/l5ksd3ko5k2sok2sd5k2so/l5ksd3kos2k3so2k2sd4k2so/l5ksd3ks2o2s2o3k2sd2k3so/l4k2sd3ksdk2o4k3sd3s2o"},
"w_lift2":{"w":33,"h":40,"ax":12,"ay":40,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.l18k2so/.l18k2so/.lk7e4k7eso/.l2keyeye6keCeCe2so/.l3k3e8k3ek2so/.l18k2so/.l9k2p6k3so5.2l/2.o7ke2ke4k3so5.l2to/3.o7k2e3k4so5.lw3to/4.2o12s2o6.l4to/3.l16ao4.lhk2to/2.l3a11A3aAo3.l2k2so/2.l3aAo8ko3aAo2.lh2kso/2.l3aAo8ko3aAo2.l3kso/2.l3aAo8ko3aAo2.l4ko/3.o2Aok4dk5o2Ao4.o3kso/3.l2okdh2ksoh4k2o5.l4ko/2.lh3kd3kso7ko2l3.o4ko/2.l4kd3koh9kso2.l4kso/2.l5d3kso9kso3.o3kso/.lh3ksd3kso6s3kso3.l3kso/lh4ksd3ksd7o3so2.lh2k2so/l5ksd3ksd2kd4k3o3lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_lift3":{"w":33,"h":39,"ax":12,"ay":39,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.l18k2so/.l18k2so/.l18k2so/.lke5ke4ke5keso/.l2ke3ke6ke3ke2so/.l3k3e8k3ek2so5.2l/.l9k2p6k3so4.l2to/2.o7ke2ke4k3so4.lw3to/3.o7k2e3k4so5.l4to/3.l2a12s2ao4.lhk2to/2.l17aAo3.l2k2so/2.l3a7Ahk2A3aAo2.lh2kso/2.l3aAo2koh5k3aAo2.l3kso/2.l3aAo2ko8kaAo2.l4ko/3.o2Aok2do11kol.o3kso/3.l2okdhkos2ks8ksol4ko/2.lh3kd3k2o2so7kso.o4ko/2.l4kd3ksd2oko6kso.l4kso/2.l5d3ksd3ko4k3so2.o3kso/.lh3ksd3ksd3kdo4s2o3.l3kso/lh4ksd3ksd2kdhk4oso2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_lick1":{"w":33,"h":39,"ax":12,"ay":39,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.l18k2so/.l18k2so/.l18k2so/.lke5ke4ke5keso/.l2ke3ke6ke3ke2so/.l3k3e8k3ek2so5.2l/.l9k2p6k3so4.l2to/2.o7ke2ke4k3so4.lw3to/3.o7k2p2ok4so5.l4to/3.l2a4so2p2ko2s2ao4.lhk2to/2.l7ah2p3k4aAo3.l2k2so/2.l3a4A7k3aAo2.lh2kso/2.l3aAoko9kaAo2.l3kso/2.l3aAo2ko3s7kol.l4ko/3.o2Aok3d4os7ko.o3kso/3.l2okdh2ksd2k2o7kol4ko/2.lh3kd3ksd4ko5k2s2o4ko/2.l4kd3ksd3koh5kso.l4kso/2.l5d3ksd3ko3k4so2.o3kso/.lh3ksd3ksd3kdo3s3o3.l3kso/lh4ksd3ksd2kdhk3o2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_lick2":{"w":33,"h":39,"ax":12,"ay":39,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.l18k2so/.l18k2so/.l18k2so/.lke5ke4ke5keso/.l2ke3ke6ke3ke2so/.l3k3e8k3ek2so5.2l/.l9k2p6k3so4.l2to/2.o7ke2oeo3k3so4.lw3to/3.o6ko2p2ko4so5.l4to/3.l2a3soh2p3kos2ao4.lhk2to/2.l7a7k3aAo3.l2k2so/2.l3a4A9kaAo2.lh2kso/2.l3aAo2ko3s7ko2.l3kso/2.l3aAo3k4os6ko2l4ko/3.o2Aok4d3k2o6ks2o3kso/3.l2okdh2ksd4ko6kol4ko/2.lh3kd3ksd4ko5k2s2o4ko/2.l4kd3ksd3koh4k2so.l4kso/2.l5d3ksd3ko3k3so3.o3kso/.lh3ksd3ksd3kdo3s2o4.l3kso/lh4ksd3ksd2kdhk3o2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_lick3":{"w":33,"h":40,"ax":12,"ay":40,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.l18k2so/.l18k2so/.l18k2so/.lke5ke4ke5keso/.l2ke3ke6ke3ke2so/.l3k3e8k3ek2so/.l9k2p6k3so5.2l/2.o7kekoe4k3so5.l2to/3.o6ko2pk2o4so5.lw3to/4.2o3soh4ksos2o6.l4to/3.l6a6k4ao4.lhk2to/2.l3a4A8k2aAo3.l2k2so/2.l3aAokos8kaAo2.lh2kso/2.l3aAo2k2o2s7ko2.l3kso/2.l3aAo4k3os6ko2l4ko/3.o2Aok4d3k2os5ks2o3kso/3.l2okdh2ksd4k2o5kol4ko/2.lh3kd3ksd4koh4k2s2o4ko/2.l4kd3ksd3koh4k2so.l4kso/2.l5d3ksd3ko3k3so3.o3kso/.lh3ksd3ksd3kdo3s2o4.l3kso/lh4ksd3ksd2kdhk3o2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_lick4":{"w":33,"h":40,"ax":12,"ay":40,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.l18k2so/.l18k2so/.l18k2so/.lke5ke4ke5keso/.l2ke3ke6ke3ke2so/.l3k3e8k3ek2so/.l9k2p6k3so5.2l/2.o15k3so5.l2to/3.o6k4e2k4so5.lw3to/4.2o4s2ohk2o2s2o6.l4to/3.l6ah4ks4ao4.lhk2to/2.l3a4A6kA3aAo3.l2k2so/2.l3aAoko8k2aAo2.lh2kso/2.l3aAokos9kAo2.l3kso/2.l3aAo2k2o3s7ko.l4ko/3.o2Aok4d4os6ko.o3kso/3.l2okdh2ksd3k2o6kol4ko/2.lh3kd3ksd4ko5k2s2o4ko/2.l4kd3ksd3koh5kso.l4kso/2.l5d3ksd3ko3k4so2.o3kso/.lh3ksd3ksd3kdo3s3o3.l3kso/lh4ksd3ksd2kdhk3o2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_up1":{"w":33,"h":40,"ax":12,"ay":40,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.l18k2so/.l18k2so/.l18k2so/.lke5ke4ke5keso/.l2ke3ke6ke3ke2so/.l3k3e8k3ek2so/.l9k2p3k3o3so5.2l/2.o12koh2koso5.l2to/3.o6k4eoh3kso5.lw3to/4.2o8so5ko5.l4to/3.l11a6kol2.lhk2to/2.l3a9A8ko.l2k2so/2.l3aAo7ko2s6koh2kso/2.l3aAo8ko2as5ko2kso/2.l3aAo8ko3aA4kso2ko/3.o2Aok4d5ko2A2o3kso2kso/3.l2okdh2ksd5k2oh3k2so3ko/2.lh3kd3ksd4koh4k2sol4ko/2.l4kd3ksd3koh3k3so.l4kso/2.l5d3ksd3ko2k3s2o3.o3kso/.lh3ksd3ksd3kdo2s2ol4.l3kso/lh4ksd3ksd2kdhk2ok2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_up2":{"w":33,"h":40,"ax":12,"ay":40,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18ksol/.l17k2ohkol/.l16koh4kso/.l16ko5kso/.lke5ke4ke3ko5kso/.l2ke3ke6ke2koskdkdso/.l3k3e8k3e2o4ko/.l9k2p6k2so3kso.2l/2.o15k3so4kol2to/3.o6k4e2k4so.o3ksw3to/4.2o12s2o2.l4k4to/3.l16ao2.o3ks2to/2.l3a11A3aAo.l3ksoso/2.l3aAo8ko3aAo.l3ks2o/2.l3aAo8ko3aAo2l2k2so/2.l3aAo8ko3aAoh3ksoko/3.o2Aok4d5ko2Aoh3k2sokso/3.l2okdh2ksd5koh4k2so3ko/2.lh3kd3ksd4koh3k3sol4ko/2.l4kd3ksd3koh3k2s2o.l4kso/2.l5d3ksd3ko2k3so4.o3kso/.lh3ksd3ksd3kdo2s2ol4.l3kso/lh4ksd3ksd2kdhk2ok2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_up3":{"w":33,"h":40,"ax":12,"ay":40,"feet":[-11,15],"px":"4.2l/3.l2ko13.2l/3.lkso12.l2ko/3.l2kso10.ls2ko/3.lkako9.lskako/3.lkakso7.lsk2ao3l/2.l2kakso6.ls2k2ah3ko/2.lk2a2kso5.lsk2ah4kso/2.lk2a3kso4ls2k2a5kso/2.lk2a12k2a2kdkdso/2.l2ka12kako4kso/.lh17kso3kso/.l18kso3kso/.l18k2so3ko/.l18k2so3kso/.l18k2so3kso/.lke5ke4ke5keso4ko/.l2ke3ke6ke3ke2s2o3kso/.l3k3e8k3ek2sol3kso/.l9k2p6k3sol3ksol/2.o15k3so.l3ks2to/3.o6k4e2k4so3.o2ks3to/4.2o12s2o4.l2ks3to/3.l16ao3.l2ks2to/2.l3a11A3aAo.lh2ksoso/2.l3aAo8ko3aAo.l3ks2o/2.l3aAo8ko3aAolh2k2so/2.l3aAo8ko3aAoh2k2soko/3.o2Aok4d5ko2Ah3k2so2kso/3.l2okdh2ksd5koh3k2so4ko/2.lh3kd3ksd4koh3k2so.o4ko/2.l4kd3ksd3koh2k3so2.l4kso/2.l5d3ksd3ko2k2s2o4.o3kso/.lh3ksd3ksd3kdo2soso4.l3kso/lh4ksd3ksd2kdhk2ok2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_over1":{"w":33,"h":39,"ax":12,"ay":39,"feet":[-11,15],"px":"4.2l/3.l2ko13.3l/3.lkso12.lh2ko/3.l2kso10.lh3kso/3.lkako9.lo4kso/3.lkakso7.lso4kso/2.l2kakso6.lskokdkdso/2.lk2a2kso5.lsk2a4ko/2.lk2a3kso4ls2k2ao3kso/2.lk2a12k2ao4ko/2.l2ka12ka2ko3kso/.lh17kso3kso/.l18kso4ko/.l18k2so3kso/.l18k2so3kso/.l18k2so4ko/.lke5ke4ke5kes2o3kso/.l2ke3ke6ke3ke2sol3kso/.l3k3e8k3ek2sol3ksol/.l9k2p6k3so.o2ks2to/2.o15k3so2.l2ks3to/3.o6k4e2k4so3.l2ks3to/3.l2a12s2ao2.lh2ks2to/2.l17aAo.l3ksoso/2.l3a11A3aAolh2k2s2o/2.l3aAo8ko3aAoh3ksoso/2.l3aAo8ko3aAh3k2soko/3.o2Aok4d5ko2Ah3k2so2kso/3.l2okdh2ksd5koh3k2so4ko/2.lh3kd3ksd4koh2k3so.o4ko/2.l4kd3ksd3koh2k2s2o2.l4kso/2.l5d3ksd3ko2k2so5.o3kso/.lh3ksd3ksd3kdo2soso4.l3kso/lh4ksd3ksd2kdhk2ok2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_over2":{"w":35,"h":37,"ax":14,"ay":37,"feet":[-11,15],"px":".2l/l2ko/l3kol/l2kakso16.2l/.ok2akso13.2lhk2o/.lk3akso10.2lh4kso/.l2k2a2kso9lko5kso/2.ok2a14ka5kso/2.l2ka14koskdkdso/2.lh17k2o3kso/2.l18kso4ko/2.l18k2so3kso/2.l18k2so3kso/2.l18k2s2o3ko/2.lke5ke4ke5kesol3kso/2.l2ke3ke6ke3ke2sol3kso/2.l3k3e8k3ek2sol4ko2l/2.l9k2p6k3so.o3ks2to/3.o15k3so2.l3ks3to/4.o6k4e2k4so3.l3ks3to/5.oa12so2ao2.l3ks2to/4.l17aAo.l3ksoso/4.l3a10Ao3aAolh2k2s2o/4.l3aAo8ko3aAoh3ksoso/4.l3aAo8ko3aAh3k2soko/5.o2Aok4d5ko2Ah3k2so2kso/5.l2okdh2ksd5koh3k2so4ko/4.lh3kd3ksd4koh3k2so.o4ko/4.l4kd3ksd3koh2k3so2.l4kso/4.l5d3ksd3ko2k2s2o4.o3kso/3.lh3ksd3ksd3kdo2soso4.l3kso/2.lh4ksd3ksd2kdhk2ok2so2.lh2k2so/2.l5ksd3ksd2kd5k2so2lh3kso/2.l5ksd3ksd2kd5k2sd5k2so/2.l5ksd3ksd2kd5k2sd4k2so/2.l5ksd3ksd2kd5k2sd2k3so/2.l4k2sd3ksd2kd4k3sd3s2o"},
"w_over3":{"w":35,"h":36,"ax":14,"ay":36,"feet":[-11,15],"px":".2l/l2ko/l3kol/l2kakso17.3l/.ok2akso13.3l3ko/.lk3akso10.2l2ka3ko/.l2k2a2kso9l2k3a2ko/2.ok2a14k2ahk2o/2.l2ka13koh4kso/2.lh15ko5kso/2.l16ko5kso/2.l16koskdkdso/2.l17k2o4ko/2.l18kso3kso/2.lke5ke4ke5keo4ko/2.l2ke3ke6ke3ke2so3kso.2l/2.l3k3e8k3ek2so3ksol2to/2.l9k2p6k3so4kow3to/3.o15k3so.o3ks4to/4.o6k4e2k4sao.l3kso2to/4.l2a12s3aAol3kso2so/4.l17aAo.o2ksoso/4.l3a10Ao3aAolh2ksoso/4.l3aAo8ko3aAoh3ksoko/5.o2Aok4d5ko2Aoh3k2sokso/5.l2okdh2ksd5koh4k2so3ko/4.lh3kd3ksd4koh3k3sol4ko/4.l4kd3ksd3koh3k2s2o.l4kso/4.l5d3ksd3ko2k3so4.o3kso/3.lh3ksd3ksd3kdo2s2ol4.l3kso/2.lh4ksd3ksd2kdhk2ok2so2.lh2k2so/2.l5ksd3ksd2kd5k2so2lh3kso/2.l5ksd3ksd2kd5k2sd5k2so/2.l5ksd3ksd2kd5k2sd4k2so/2.l5ksd3ksd2kd5k2sd2k3so/2.l4k2sd3ksd2kd4k3sd3s2o"},
"w_over4":{"w":33,"h":38,"ax":12,"ay":38,"feet":[-11,15],"px":"3.2l/2.l2ko13.2l/2.lkso12.l2ko/2.l2kso10.ls2ko/2.lkako9.lskako/2.lkakso7.lsk2ako/.l2kakso6.ls2k2ako/.lk2a2kso5.lsk2a2ko/.lk2a3kso4ls2k2a2ko/.lk2a12k2ako/.l2ka12ka2ko/lh17k2so/l18k2so/l16k4o/l15koh3ko/l14koh4kso/lke5ke4keko5kso/l2ke3ke6keo2kdkdko5.2l/l3k3e8k2es5ko3.l2to/l9k2p5k2o5ko.lw3to/.o15k2so4ksol4to/2.o6k4e2k4sao4kohk2to/2.l2a12s3aA4ksok2so/2.l17aAo4kokso/2.l3a10Ao3aA2o3ksoso/2.l3aAo8ko3aAol3ksoko/3.o2Aok4d5ko2Aolh2k2sokso/3.l2okdh2ksd5k2oh3k2so3ko/2.lh3kd3ksd4koh4k2sol4ko/2.l4kd3ksd3koh3k3so.l4kso/2.l5d3ksd3ko2k3s2o3.o3kso/.lh3ksd3ksd3kdo2s2ol4.l3kso/lh4ksd3ksd2kdhk2ok2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"w_over5":{"w":33,"h":39,"ax":12,"ay":39,"feet":[-11,15],"px":"4.2l/3.l2ko/3.lkso15.2l/3.l2kso13.l2ko/3.lkako11.2l3ko/3.lkakso9.lska2ko/2.l2kakso8.lsk2ako/2.lk2a2kso6.lsk3ako/2.lk2a3kso5ls2k2a2ko/2.lk2a13k2ako/2.l2ka13ka2ko/.lh17k2so/.l18k2so/.l18k2so/.l18k2so/.l18k2so/.lke5ke4ke5keso/.l2ke3ke6ke3ke2so/.l3k3e8k3ek2so5.2l/.l9k2p2k2o2k3so4.l2to/2.o10k2ohk2o2so4.lw3to/3.o6k3eh4ks2o5.l4to/3.l2a6so6kao4.lhk2to/2.l10a8kol2.l2k2so/2.l3a7As9kolh2kso/2.l3aAo5k2o3s6ko3kso/2.l3aAo7k2o2a6ko3ko/3.o2Aok4d5ko2A5kso2kso/3.l2okdh2ksd5k2o5kso3ko/2.lh3kd3ksd4koh5k2so4ko/2.l4kd3ksd3koh4k3sol4kso/2.l5d3ksd3ko2k4s2o2.o3kso/.lh3ksd3ksd3kdo2s3o4.l3kso/lh4ksd3ksd2kdhk2ok2so2.lh2k2so/l5ksd3ksd2kd5k2so2lh3kso/l5ksd3ksd2kd5k2sd5k2so/l5ksd3ksd2kd5k2sd4k2so/l5ksd3ksd2kd5k2sd2k3so/l4k2sd3ksd2kd4k3sd3s2o"},
"sit":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_blink":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a18k2s3ao/l3aAd17ksd3aAo/l3aAd17ksd3aAo/l3aAd17ksd3aAo/l3aAde5ke4ke5ked3aAo/l3aAdke3ke6ke3kesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_wag1":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao.2l/2.o2eo2k2a3ke2ke4k3so.2o.l2to/3.2o3eaA4k2e3k4so4.lw3to/5.4o12s2o5.l4to/8.l12ao5.lhk2to/8.lh4A2y4Aso5.l2k2so/8.l5k2y4kso5.l2kso/7.lh12kso4.l3ko/6.lh13k2so3.l4ko/6.l4k8d2k2so3.l4kso/6.l3kdh6ksd2kso4.o4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_wag2":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2l/2.o2eo2k2a3ke2ke4k3so.2ol2to/3.2o3eaA4k2e3k4so3.lw3to/5.4o12s2o4.l4to/8.l12ao5.lk2to/8.lh4A2y4Aso4.lh2kso/8.l5k2y4kso4.l3kso/7.lh12kso3.l3kso/6.lh13k2so2.l4ko/6.l4k8d2k2so3.o4ko/6.l3kdh6ksd2kso3.l5ko/5.lh3kd7ksd2k2so3.o5ko/5.l4kd7ksd2k2so4.o4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_wag3":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao3.2l/2.o2eo2k2a3ke2ke4k3so.2o3.l2to/3.2o3eaA4k2e3k4so6.lw3to/5.4o12s2o7.l4to/8.l12ao7.lhk2to/8.lh4A2y4Aso6.lh2kso/8.l5k2y4kso6.l2k2so/7.lh12kso5.l2kso/6.lh13k2so4.l3ko/6.l4k8d2k2so4.l4ko/6.l3kdh6ksd2kso4.l4kso/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so5.o3kso/5.l5d7ks5do5.l3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh2k2so/3.l5ksd4kd2ksd4k2sd5kso/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_ear1":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l/6.l2ko13.2l/6.lkso12.l2ko/6.l2kso10.ls2ko/6.lkako9.lskako/6.lkakso7.lsk2ako/5.l2kakso7ls2k2ako/5.lk2a2ks7ask2a2ko/5.lk2a3ks5as2k2a2ko/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_ear2":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"21.2l/5.2l13.l2ko/4.l2ko12.lsko/4.l2kso10.ls2ko/4.lkakso9.lkako/4.lk2akso7.lskako/4.lk2a2kso7lska2ko/4.l2k2aks7as2k2ako/4.l2k2a2ks5as3k2ako/5.ok2a12k2ako/4.la2ka12ka2kao/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_listen":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"21.2l/20.l2ko/3.2l15.lsko/2.l2ko13.ls2ko/2.l3kol11.lkako/2.l2kakso9.lskako/3.ok2akso.8lska2ko/3.lk3akso7as2k2ako/3.l2k2a2ks6as3k2ako/4.ok2a13k2ako/4.l2ka13ka2kao/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4kec3eced3aAo/l3aAdeyw2eye4kecw2eced3aAo/l3aAdey3eye4kec3eced3aAo/l3aAde2ye2ye4ke2ce2ced3aAo/l3aAdke3ye6ke3cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_alert":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah2k3e8k3ek2saol/.l3a2ke3ye6ke3ce2s3ao/l3aAdey3eye4kec3eced3aAo/l3aAdeyw2eye4kecw2eced3aAo/l3aAdey3eye4kec3eced3aAo/l3aAdey3eye4kec3eced3aAo/l3aAdke3ye6ke3cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_happy":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah17k2saol/.l3a18k2s3ao/l3aAd17ksd3aAo/l3aAd2k3e8k3eksd3aAo/l3aAdke3ke6ke3kesd3aAo/l3aAde5ke4ke5ked3aAo/l3aAd17ksd3aAo/l3aAd17ksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_happy2":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah17k2saol/.l3a18k2s3ao/l3aAd17ksd3aAo/l3aAd2k3e8k3eksd3aAo/l3aAdke3ke6ke3kesd3aAo/l3aAde5ke4ke5ked3aAo/l3aAd17ksd3aAo/l3aAd17ksd3aAo/.o2Ao9k2p6k3so2Ao2l/2.o2eo2k2a3ke2ke4k3so.2ol2to/3.2o3eaA4k2e3k4so3.lw3to/5.4o12s2o4.l4to/8.l12ao5.lk2to/8.lh4A2y4Aso4.lh2kso/8.l5k2y4kso4.l3kso/7.lh12kso3.l3kso/6.lh13k2so2.l4ko/6.l4k8d2k2so3.o4ko/6.l3kdh6ksd2kso3.l5ko/5.lh3kd7ksd2k2so3.o5ko/5.l4kd7ksd2k2so4.o4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"sit_sleepy":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a18k2s3ao/l3aAd7e4k7ed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdkeyeye6keCeCesd3aAo/l3aAd2k3e8k3eksd3aAo/l3aAd17ksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a11k3so.2o2.l2to/3.2o3eaA3k4e2k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"yawn":{"w":36,"h":41,"ax":17,"ay":41,"feet":[-13,13],"px":"3.2l20.2l/2.l2ko18.l2ko/2.l3kol14.2l3ko/2.l2kakso12.lska2ko/3.ok2akso.8l.lsk2ako/3.lk3akso8aosk3ako/3.l2k2a2ks8as2k2a2ko/4.ok2a14k2ako/4.l2ka14ka2ko/2.2lah17k2saol/.l3a18k2s3ao/l3aAd17ksd3aAo/l3aAd17ksd3aAo/l3aAd17ksd3aAo/l3aAde5ke4ke5ked3aAo/l3aAdke3ke6ke3kesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao/2.o2eo2k2a4k2e5k3so.2o/3.2o3eaA3k4e2k4so/5.4o2s2ke2pe2k2s2o8.2l/9.o2d6s2do9.l2to/9.l8k2so8.lw3to/9.l8k2so8.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"charge0":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2t2so/8.l5k2y4kso5.l4to/7.lh12kso4.ltw2to/6.lh13k2so3.l4to/6.l4k8d2k2so4.o3tso/6.l3kdh6ksd2kso4.l2t2ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lh3kso/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"charge1":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o2k2to/5.l4kd7ksd2k2so4.lk4to/5.l5d7ks5do5.otw2to/4.lh3ksd4kd2ksdh3kso4.l4to/3.lh4ksd4kd2ksd4k2so2.lh4to/3.l5ksd4kd2ksd4k2so2lh2k2to/3.l5ksd4kd2ksd4k2sd5k2so/3.l5ksd4kd2ksd4k2sd4k2so/3.l5ksd4kd2ksd4k2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"charge2":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,10],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l5ksd4kd2ksd4k2so2lt3kso/3.l5ksd4kd2ksd4k2sd4tk2so/3.l5ksd4kd2ksd4k2s2tw3tso/3.l5ksd4kd2ksd4k2s6to/3.l4k2sd4kd2ksd3k3sd3t2o"},
"charge3":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kd7ksd2k2so4.l4kso/5.l5d7ks5do5.o3kso/4.lh3ksd4kd2ksdh3kso4.l3kso/3.lh4ksd4kd2ksd4k2so2.lh2k2so/3.l3k2csd4kd2ksdk2ck2so2lh3kso/3.l2kc2ksd4kd2ksdk2tctsd5k2so/3.l2kc2ksd4kd2ksdktwctsd4k2so/3.l2kC2ksd4kd2ksd3tC2td2k3so/3.l4k2sd4kd2ksdk4tsd3s2o"},
"charge4":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah17k2saol/.l3a2k5e6k5e2s3ao/l3aAdey3eye4keC3eCed3aAo/l3aAdeyw2eye4keCw2eCed3aAo/l3aAdey3eye4keC3eCed3aAo/l3aAde2ye2ye4ke2Ce2Ced3aAo/l3aAdke3ye6ke3Cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.l12ao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh12kso4.l3kso/6.lh13k2so3.l4ko/6.l4k8d2k2so4.o3kso/6.l3kdh6ksd2kso4.l4ko/5.lh3kd7ksd2k2so4.o4ko/5.l4kdc6kcd2k2so4.l4kso/5.l5dkc4kcs5do5.o3kso/4.lh3ksd2kckdcksdh3kso4.l3kso/3.lh4ksd2kckdcksd4k2so2.lh2k2so/3.l3k3Cd2kCkdCksd3Ck2so2lh3kso/3.l2kC2ksd4kd2ksd3kC2sd5k2so/3.l2kC2ksd4kd2ksd3kC2sd4k2so/3.l2kC2ksd4kd2ksd3kC2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"charge5":{"w":36,"h":40,"ax":17,"ay":40,"feet":[-13,13],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah2k3e8k3ek2saol/.l3a2ke3ye6ke3ce2s3ao/l3aAdey3eye4kec3eced3aAo/l3aAdeyw2eye4kecw2eced3aAo/l3aAdey3eye4kec3eced3aAo/l3aAdey3eye4kec3eced3aAo/l3aAdke3ye6ke3cesd3aAo/l3aAd2k3e8k3eksd3aAo/.o2Ao9k2p6k3so2Ao2.2l/2.o2eo2k2a3ke2ke4k3so.2o2.l2to/3.2o3eaA4k2e3k4so5.lw3to/5.4o12s2o6.l4to/8.la10cao6.lhk2to/8.lh4A2y4Aso6.l2k2so/8.l5k2y4kso5.lh2kso/7.lh4kc2kc4kso4.l3kso/6.lh4kc4kc3k2so3.l4ko/6.l4kc6dc2k2so4.o3kso/6.l3kdc6kcd2kso4.l4ko/5.lh3kdC6kCd2k2so4.o4ko/5.l4kdC6kCd2k2so4.l4kso/5.l5dkC4kCs5do5.o3kso/4.lh3ksd2kCkdCksdh3kso4.l3kso/3.lh4ksd2kCkdCksd4k2so2.lh2k2so/3.l3k3Cd2kCkdCksd3Ck2so2lh3kso/3.l2kC2ksd4kd2ksd3kC2sd5k2so/3.l2kC2ksd4kd2ksd3kC2sd4k2so/3.l2kC2ksd4kd2ksd3kC2sd2k3so/3.l4k2sd4kd2ksd3k3sd3s2o"},
"loaf":{"w":43,"h":30,"ax":22,"ay":30,"feet":[-14,14],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako11.2l/4.la2ka13ka2ko10.l2to/2.2lah17k2saol7.lw3to/.l3a2k5e6k5e2s3ao6.l4to/l3aAdey3eye4keC3eCed3aAo2l2.lhk2to/l3aAdeyw2eye4keCw2eCed3aAdkso.lk2so/l3aAdey3eye4keC3eCed3aAd3sol2kol/l3aAde2ye2ye4ke2Ce2Ced3aAd2so.l4kol/l3aAdke3ye6ke3Cesd3aAd2so.ls5ko/l3aAd2k3e8k3eksd3aAdkso2.2o4kso/.o2Ao9k2p6k3sd2Ad3kso3.o3kso/2.o2eo2k2a3ke2ke4k3sdk2d4k2so3.o2kso/3.2o3eaA4k2e3k4sd9kso.2lh2kso/5.3od12s2d11ksoh2k3so/6.lhkd11a7k2d4k2sdk2s2o/6.l4k3A2y4A7kd7ksd2so/6.l7k2y10kd8k2sdo/6.l19kd8k2so/6.l27k3so/7.o3k9d14k2so/7.l2kd9kd11k4so"},
"loaf_blink":{"w":43,"h":30,"ax":22,"ay":30,"feet":[-14,14],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako11.2l/4.la2ka13ka2ko10.l2to/2.2lah17k2saol7.lw3to/.l3a18k2s3ao6.l4to/l3aAd17ksd3aAo2l2.lhk2to/l3aAd17ksd3aAdkso.lk2so/l3aAd17ksd3aAd3sol2kol/l3aAde5ke4ke5ked3aAd2so.l4kol/l3aAdke3ke6ke3kesd3aAd2so.ls5ko/l3aAd2k3e8k3eksd3aAdkso2.2o4kso/.o2Ao9k2p6k3sd2Ad3kso3.o3kso/2.o2eo2k2a3ke2ke4k3sdk2d4k2so3.o2kso/3.2o3eaA4k2e3k4sd9kso.2lh2kso/5.3od12s2d11ksoh2k3so/6.lhkd11a7k2d4k2sdk2s2o/6.l4k3A2y4A7kd7ksd2so/6.l7k2y10kd8k2sdo/6.l19kd8k2so/6.l27k3so/7.o3k9d14k2so/7.l2kd9kd11k4so"},
"loaf_tail":{"w":44,"h":30,"ax":22,"ay":30,"feet":[-14,14],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko9.2l/5.l2kakso7l.lsk2ako9.l2to/5.lk2a2ks7aosk3ako8.lw3to/5.lk2a3ks6as2k2a2ko8.l4to/5.lk2a13k2ako10.o2t2ko/4.la2ka13ka2ko11.2o2kso/2.2lah17k2saol10.lokso/.l3a2k5e6k5e2s3ao7.2lh2kso/l3aAdey3eye4keC3eCed3aAo2l3.lh2k3so/l3aAdeyw2eye4keCw2eCed3aAdkso.lh2k2s2o/l3aAdey3eye4keC3eCed3aAd3sol3kso/l3aAde2ye2ye4ke2Ce2Ced3aAd2so.l4kol/l3aAdke3ye6ke3Cesd3aAd2so.l6ko/l3aAd2k3e8k3eksd3aAdkso2.os4kso/.o2Ao9k2p6k3sd2Ad3kso2.2o4ko/2.o2eo2k2a3ke2ke4k3sdk2d4k2so3.o2k2so/3.2o3eaA4k2e3k4sd9kso.2lh2kso/5.3od12s2d11ksoh3k2so/6.lhkd11a7k2d4k2sdk3so/6.l4k3A2y4A7kd7ksd2s2o/6.l7k2y10kd8k2sdo/6.l19kd8k2so/6.l27k3so/7.o3k9d14k2so/7.l2kd9kd11k4so"},
"loaf_happy":{"w":44,"h":30,"ax":22,"ay":30,"feet":[-14,14],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko9.2l/5.l2kakso7l.lsk2ako9.l2to/5.lk2a2ks7aosk3ako8.lw3to/5.lk2a3ks6as2k2a2ko8.l4to/5.lk2a13k2ako10.o2t2ko/4.la2ka13ka2ko11.2o2kso/2.2lah17k2saol10.lokso/.l3a18k2s3ao7.2lh2kso/l3aAd17ksd3aAo2l3.lh2k3so/l3aAd2k3e8k3eksd3aAdkso.lh2k2s2o/l3aAdke3ke6ke3kesd3aAd3sol3kso/l3aAde5ke4ke5ked3aAd2so.l4kol/l3aAd17ksd3aAd2so.l6ko/l3aAd17ksd3aAdkso2.os4kso/.o2Ao9k2p6k3sd2Ad3kso2.2o4ko/2.o2eo2k2a3ke2ke4k3sdk2d4k2so3.o2k2so/3.2o3eaA4k2e3k4sd9kso.2lh2kso/5.3od12s2d11ksoh3k2so/6.lhkd11a7k2d4k2sdk3so/6.l4k3A2y4A7kd7ksd2s2o/6.l7k2y10kd8k2sdo/6.l19kd8k2so/6.l27k3so/7.o3k9d14k2so/7.l2kd9kd11k4so"},
"loaf_sleepy":{"w":43,"h":30,"ax":22,"ay":30,"feet":[-14,14],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a18k2s3ao/l3aAd7e4k7ed3aAo2l5.2l/l3aAde2ye2ye4ke2Ce2Ced3aAdkso3.l2to/l3aAde2ye2ye4ke2Ce2Ced3aAd3so.lw3to/l3aAdkeyeye6keCeCesd3aAd2so2.l4to/l3aAd2k3e8k3eksd3aAd2so3.o2t2ko/l3aAd17ksd3aAdkso4.2o2kso/.o2Ao9k2p6k3sd2Ad3kso4.l2kso/2.o2eo2k2a3ke2ke4k3sdk2d4k2so3.l2kso/3.2o3eaA4k2e3k4sd9kso.2lhk2so/5.3od12s2d11ksoh2k2so/6.lhkd11a7k2d4k2sdk2so/6.l4k3A2y4A7kd7ksd2so/6.l7k2y10kd8k2sdo/6.l19kd8k2so/6.l27k3so/7.o3k9d14k2so/7.l2kd9kd11k4so"},
"loaf_shut":{"w":43,"h":30,"ax":22,"ay":30,"feet":[-14,14],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a18k2s3ao/l3aAd17ksd3aAo2l5.2l/l3aAd17ksd3aAdkso3.l2to/l3aAd17ksd3aAd3so.lw3to/l3aAde5ke4ke5ked3aAd2so2.l4to/l3aAdke3ke6ke3kesd3aAd2so3.o2t2ko/l3aAd2k3e8k3eksd3aAdkso4.2o2kso/.o2Ao9k2p6k3sd2Ad3kso4.l2kso/2.o2eo2k2a3ke2ke4k3sdk2d4k2so3.l2kso/3.2o3eaA4k2e3k4sd9kso.2lhk2so/5.3od12s2d11ksoh2k2so/6.lhkd11a7k2d4k2sdk2so/6.l4k3A2y4A7kd7ksd2so/6.l7k2y10kd8k2sdo/6.l19kd8k2so/6.l27k3so/7.o3k9d14k2so/7.l2kd9kd11k4so"},
"loaf_alert":{"w":44,"h":30,"ax":22,"ay":30,"feet":[-14,14],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako13.2l/5.l2kakso7lska2ko11.l2to/5.lk2a2ks6as2k2ako10.lw3to/5.lk2a3ks4as3k2ako10.l4to/5.lk2a12k2ako11.o2t2ko/4.la2ka12ka2kao11.2o2kso/2.2lah2k3e8k3ek2saol10.lokso/.l3a2ke3ye6ke3ce2s3ao7.2lh2kso/l3aAdey3eye4kec3eced3aAo2l3.lh2k3so/l3aAdeyw2eye4kecw2eced3aAdkso.lh2k2s2o/l3aAdey3eye4kec3eced3aAd3sol3kso/l3aAdey3eye4kec3eced3aAd2so.l4kol/l3aAdke3ye6ke3cesd3aAd2so.l6ko/l3aAd2k3e8k3eksd3aAdkso2.os4kso/.o2Ao9k2p6k3sd2Ad3kso2.2o4ko/2.o2eo2k2a3ke2ke4k3sdk2d4k2so3.o2k2so/3.2o3eaA4k2e3k4sd9kso.2lh2kso/5.3od12s2d11ksoh3k2so/6.lhkd11a7k2d4k2sdk3so/6.l4k3A2y4A7kd7ksd2s2o/6.l7k2y10kd8k2sdo/6.l19kd8k2so/6.l27k3so/7.o3k9d14k2so/7.l2kd9kd11k4so"},
"lie":{"w":52,"h":41,"ax":31,"ay":27,"feet":[-19,20],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao.10l/l3aAdey3eye4keC3eCed3aAoh8kso/l3aAdeyw2eye4keCw2eCed3aAd11kol/l3aAdey3eye4keC3eCed3aAd4k8dso/l3aAde2ye2ye4ke2Ce2Ced3aAd3kdh6ksdso/l3aAdke3ye6ke3Cesd3aAd2kdh8ksdso/l3aAd2k3e8k3eksd3aAdkdh9k2sdo/.o2Ao9k2p6k3sd2Ad2kd9k4dso/2.o2eo2k2a3ke2ke4k3sdk2d2kdh8kdh3kdol/3.2o3eaA4k2e3k4sd6kd8kdh7ko/5.2o2d12s2d7kd8kd9ko/7.5o10a4d4kd9kd4s4kso/11.ldh4k3Ah4kd4kd9k5d3kso/11.lh5ksdh5ksd3kd9k3sdso3ko/11.l3kd2ksd3kd2ksd4kd7k3sd2so3kso/45.ol3kso/46.l2k2so/46.l2kso/45.lhk2so/45.l2kso/44.lh2kso/44.l3kso/45.o3ko/45.l3kso/45.l2k2to/46.ow3to/46.l4to/47.o2to/48.2o"},
"lie_wag1":{"w":52,"h":41,"ax":31,"ay":27,"feet":[-19,20],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao.10l/l3aAdey3eye4keC3eCed3aAoh8kso/l3aAdeyw2eye4keCw2eCed3aAd11kol/l3aAdey3eye4keC3eCed3aAd4k8dso/l3aAde2ye2ye4ke2Ce2Ced3aAd3kdh6ksdso/l3aAdke3ye6ke3Cesd3aAd2kdh8ksdso/l3aAd2k3e8k3eksd3aAdkdh9k2sdo/.o2Ao9k2p6k3sd2Ad2kd9k4dso/2.o2eo2k2a3ke2ke4k3sdk2d2kdh8kdh3kdol/3.2o3eaA4k2e3k4sd6kd8kdh7ko/5.2o2d12s2d7kd8kd9ko/7.5o10a4d4kd9kd4s4kso/11.ldh4k3Ah4kd4kd9k5d3kso/11.lh5ksdh5ksd3kd9k3sdso3ko/11.l3kd2ksd3kd2ksd4kd7k3sd2so3kso/45.ol3kso/46.l2k2so/45.lh2kso/44.lh2k2so/44.l2k2so/43.lh2kso/43.l3kso/43.l3kso/44.o2kso/44.lk2to/44.lw3to/44.l4to/45.o2to/46.2o"},
"lie_wag2":{"w":52,"h":41,"ax":31,"ay":27,"feet":[-19,20],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao.10l/l3aAdey3eye4keC3eCed3aAoh8kso/l3aAdeyw2eye4keCw2eCed3aAd11kol/l3aAdey3eye4keC3eCed3aAd4k8dso/l3aAde2ye2ye4ke2Ce2Ced3aAd3kdh6ksdso/l3aAdke3ye6ke3Cesd3aAd2kdh8ksdso/l3aAd2k3e8k3eksd3aAdkdh9k2sdo/.o2Ao9k2p6k3sd2Ad2kd9k4dso/2.o2eo2k2a3ke2ke4k3sdk2d2kdh8kdh3kdol/3.2o3eaA4k2e3k4sd6kd8kdh7ko/5.2o2d12s2d7kd8kd9ko/7.5o10a4d4kd9kd4s4kso/11.ldh4k3Ah4kd4kd9k5d3kso/11.lh5ksdh5ksd3kd9k3sdso3ko/11.l3kd2ksd3kd2ksd4kd7k3sd2so3kso/45.ol3kso/46.l2k2so/45.lhk2so/44.lhk2so/43.lhk2so/42.lh2kso/42.l2k2so/42.l2kso/42.l2kso/42.lk2to/42.lw3to/42.l4to/43.o2to/44.2o"},
"lie_wag3":{"w":54,"h":41,"ax":31,"ay":27,"feet":[-19,19],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a2k5e6k5e2s3ao.10l/l3aAdey3eye4keC3eCed3aAoh8kso/l3aAdeyw2eye4keCw2eCed3aAd11kol/l3aAdey3eye4keC3eCed3aAd4k8dso/l3aAde2ye2ye4ke2Ce2Ced3aAd3kdh6ksdso/l3aAdke3ye6ke3Cesd3aAd2kdh8ksdso/l3aAd2k3e8k3eksd3aAdkdh9k2sdo/.o2Ao9k2p6k3sd2Ad2kd9k4dso/2.o2eo2k2a3ke2ke4k3sdk2d2kdh8kdh3kdol/3.2o3eaA4k2e3k4sd6kd8kdh7ko/5.2o2d12s2d7kd8kd8kso/7.5o10a4d4kd9kd4s4ko/11.ldh4k3Ah4kd4kd9k5d3kso/11.lh5ksdh5ksd3kd9k3sdso2kso/11.l3kd2ksd3kd2ksd4kd7k3sd2so3ko/45.ol3kso/46.l3kso/46.l2k2so/46.l2kso/45.lh2kso/45.l3kso/45.l4ko/46.o3kso/46.l4ko/47.o2k2to/48.ow3to/48.l4to/49.o2to/50.2o"},
"lie_blink":{"w":52,"h":41,"ax":31,"ay":27,"feet":[-19,20],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a18k2s3ao.10l/l3aAd17ksd3aAoh8kso/l3aAd17ksd3aAd11kol/l3aAd17ksd3aAd4k8dso/l3aAde5ke4ke5ked3aAd3kdh6ksdso/l3aAdke3ke6ke3kesd3aAd2kdh8ksdso/l3aAd2k3e8k3eksd3aAdkdh9k2sdo/.o2Ao9k2p6k3sd2Ad2kd9k4dso/2.o2eo2k2a3ke2ke4k3sdk2d2kdh8kdh3kdol/3.2o3eaA4k2e3k4sd6kd8kdh7ko/5.2o2d12s2d7kd8kd9ko/7.5o10a4d4kd9kd4s4kso/11.ldh4k3Ah4kd4kd9k5d3kso/11.lh5ksdh5ksd3kd9k3sdso3ko/11.l3kd2ksd3kd2ksd4kd7k3sd2so3kso/45.ol3kso/46.l2k2so/46.l2kso/45.lhk2so/45.l2kso/44.lh2kso/44.l3kso/45.o3ko/45.l3kso/45.l2k2to/46.ow3to/46.l4to/47.o2to/48.2o"},
"lie_happy":{"w":52,"h":41,"ax":31,"ay":27,"feet":[-19,20],"px":"7.2l/6.l2ko/6.lkso15.2l/6.l2kso13.l2ko/6.lkako11.2l3ko/6.lkakso9.lska2ko/5.l2kakso7l.lsk2ako/5.lk2a2ks7aosk3ako/5.lk2a3ks6as2k2a2ko/5.lk2a13k2ako/4.la2ka13ka2ko/2.2lah17k2saol/.l3a18k2s3ao.10l/l3aAd17ksd3aAoh8kso/l3aAd2k3e8k3eksd3aAd11kol/l3aAdke3ke6ke3kesd3aAd4k8dso/l3aAde5ke4ke5ked3aAd3kdh6ksdso/l3aAd17ksd3aAd2kdh8ksdso/l3aAd17ksd3aAdkdh9k2sdo/.o2Ao9k2p6k3sd2Ad2kd9k4dso/2.o2eo2k2a3ke2ke4k3sdk2d2kdh8kdh3kdol/3.2o3eaA4k2e3k4sd6kd8kdh7ko/5.2o2d12s2d7kd8kd9ko/7.5o10a4d4kd9kd4s4kso/11.ldh4k3Ah4kd4kd9k5d3kso/11.lh5ksdh5ksd3kd9k3sdso3ko/11.l3kd2ksd3kd2ksd4kd7k3sd2so3kso/45.ol3kso/46.l2k2so/46.l2kso/45.lhk2so/45.l2kso/44.lh2kso/44.l3kso/45.o3ko/45.l3kso/45.l2k2to/46.ow3to/46.l4to/47.o2to/48.2o"},
"lie_alert":{"w":52,"h":41,"ax":31,"ay":27,"feet":[-19,20],"px":"7.2l12.2l/6.l2ko10.l2ko/6.lkso10.lsko/6.l2kso8.ls2ko/6.lkako8.lkako/6.lkakso6.lskako/5.l2kakso7lska2ko/5.lk2a2ks6as2k2ako/5.lk2a3ks4as3k2ako/5.lk2a12k2ako/4.la2ka12ka2kao/2.2lah2k3e8k3ek2saol/.l3a2ke3ye6ke3ce2s3ao.10l/l3aAdey3eye4kec3eced3aAoh8kso/l3aAdeyw2eye4kecw2eced3aAd11kol/l3aAdey3eye4kec3eced3aAd4k8dso/l3aAdey3eye4kec3eced3aAd3kdh6ksdso/l3aAdke3ye6ke3cesd3aAd2kdh8ksdso/l3aAd2k3e8k3eksd3aAdkdh9k2sdo/.o2Ao9k2p6k3sd2Ad2kd9k4dso/2.o2eo2k2a3ke2ke4k3sdk2d2kdh8kdh3kdol/3.2o3eaA4k2e3k4sd6kd8kdh7ko/5.2o2d12s2d7kd8kd9ko/7.5o10a4d4kd9kd4s4kso/11.ldh4k3Ah4kd4kd9k5d3kso/11.lh5ksdh5ksd3kd9k3sdso3ko/11.l3kd2ksd3kd2ksd4kd7k3sd2so3kso/45.ol3kso/46.l2k2so/46.l2kso/45.lhk2so/45.l2kso/44.lh2kso/44.l3kso/45.o3ko/45.l3kso/45.l2k2to/46.ow3to/46.l4to/47.o2to/48.2o"},
"sleep0":{"w":38,"h":26,"ax":20,"ay":26,"feet":[-15,15],"px":"3.2l/2.l2ko/2.lkso/2.l2kso/2.lkako/2.lkakso10.7l/.l2kakso7.3lh6ko2l/.lk2a2kso4.2lh2k4d6kol/.lk2a3kso3lhk3dh3kd6kso/.lk2a6kh2kdhk3a2kd8kol/.l2ka6k4d2k2a2kd9k2so/lh17k3d10kso/l18k2sd11kso/l18k2sd11k2so/l18k2sd3k6d3kso/l18k2sd2kdh4ksd2k2so/lke5ke4ke5kesdkdh6ksdk2so/l2ke3ke6ke3ke2s2dh8ksd2so/l3k3e8k3ek2sdh9ks3do/l9k2p6k3sd10kdh2kdo/.o8k2e5k3s2d10kd3kdo/2.o12k4sdkd8k2dh3kdo/3.od9s16dh5kdo/3.lk9dtw2t17ksdo/3.l9kd4t16ksdso/4.o4s5kd2t17sd2o"},
"sleep1":{"w":38,"h":26,"ax":20,"ay":26,"feet":[-15,15],"px":"3.2l/2.l2ko/2.lkso/2.l2kso/2.lkako11.7l/2.lkakso7.3lh6ko2l/.l2kakso4.3lh12kol/.lk2a2kso2.lh5k4d7kso/.lk2a3ksolh3k3dh3kd8kol/.lk2a9kdhk3a2kd8k2so/.l2ka6k4d2k2a2kd10kso/lh17k3d11kso/l18k2sd11k2so/l18k2sd4k4d3k2so/l18k2sd2k2dh3k2d2kso/l18k2sdkdh6ksdk2so/lke5ke4ke5kes2dh7k2sd2so/l2ke3ke6ke3ke2s2d9ksd2so/l3k3e8k3ek2sdh9ks3do/l9k2p6k3sd10kdh2kdo/.o8k2e5k3s2d10kd3kdo/2.o12k4sdkd8k2dh3kdo/3.od9s16dh5kdo/3.lk9dtw2t17ksdo/3.l9kd4t16ksdso/4.o4s5kd2t17sd2o"},
"sleep2":{"w":38,"h":26,"ax":20,"ay":26,"feet":[-15,15],"px":"3.2l/2.l2ko/2.lkso/2.l2kso/2.lkako11.7l/2.lkakso7.3lh6ko2l/.l2kakso4.3lh12kol/.lk2a2kso2.lh5k4d7kso/.lk2a3ksolh3k3dh3kd8kol/.lk2a9kdhk3a2kd8k2so/.l2ka6k4d2k2a2kd10kso/lh17k3d11kso/l18k2sd11k2so/l18k2sd4k4d3k2so/l18k2sd2k2dh3k2d2kso/l18k2sdkdh6ksdk2so/lke5ke4ke5kes2dh7k2sd2so/l2ke3ke6ke3ke2s2d9ksd2so/l3k3e8k3ek2sdh9ks3do/l9k2p6k3sd10kdh2kdo/.o8k2e5k3s2d10kd3kdo/2.o10k7dkd8k2dh3kdo/3.od7sdtw2t3k10dh5kdo/3.lk8d4t18ksdo/3.l9kd2ts17ksdso/4.o4s5k3d17sd2o"},
"sleep3":{"w":38,"h":26,"ax":20,"ay":26,"feet":[-15,15],"px":"3.2l/2.l2ko/2.lkso/2.l2kso/2.lkako/2.lkakso10.7l/.l2kakso7.3lh6ko2l/.lk2a2kso4.2lh2k4d6kol/.lk2a3kso3lhk3dh3kd6kso/.lk2a6kh2kdhk3a2kd8kol/.l2ka6k4d2k2a2kd9k2so/lh17k3d10kso/l18k2sd11kso/l18k2sd11k2so/l18k2sd3k6d3kso/l18k2sd2kdh4ksd2k2so/lke5ke4ke5kesdkdh6ksdk2so/l2ke3ke6ke3ke2s2dh8ksd2so/l3k3e8k3ek2sdh9ks3do/l9k2p6k3sd10kdh2kdo/.o8k2e5k3s2d10kd3kdo/2.o10k7dkd8k2dh3kdo/3.od7sdtw2t3k10dh5kdo/3.lk8d4t18ksdo/3.l9kd2ts17ksdso/4.o4s5k3d17sd2o"},
"sleep_ear":{"w":38,"h":25,"ax":20,"ay":25,"feet":[-15,15],"px":".2l/l2ko/l2kso/lkakso/lk2akso11.7l/lk2a2kso7.3lh6ko2l/l2k2akso5.2lh2k4d6kol/l2k2a2kso4lhk3dh3kd6kso/.ok2a6kh2kdhk3a2kd8kol/.l2ka6k4d2k2a2kd9k2so/lh17k3d10kso/l18k2sd11kso/l18k2sd11k2so/l18k2sd3k6d3kso/l18k2sd2kdh4ksd2k2so/lke5ke4ke5kesdkdh6ksdk2so/l2ke3ke6ke3ke2s2dh8ksd2so/l3k3e8k3ek2sdh9ks3do/l9k2p6k3sd10kdh2kdo/.o8k2e5k3s2d10kd3kdo/2.o12k4sdkd8k2dh3kdo/3.od9s16dh5kdo/3.lk9dtw2t17ksdo/3.l9kd4t16ksdso/4.o4s5kd2t17sd2o"}
}};
