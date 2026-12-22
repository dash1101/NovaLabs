/* The "I want one!" form (want.html). It asks the form service for a ticket, does a second of arithmetic with it
   while the visitor types (cheap for a person, dear for a spammer), and sends the answers. No cookies, nothing stored. */
(function () {
  'use strict';
  var f = document.getElementById('want');
  if (!f) return;
  var api = f.dataset.api, msg = f.querySelector('.msg'), btn = f.querySelector('button[type=submit]');
  var price = f.elements.price, out = document.getElementById('price-out'), work = null, busy = false, picked = false;

  function show() { out.textContent = '$' + price.value + (price.value === price.max ? ' or more' : ''); }
  function pick() { picked = true; show(); }
  price.addEventListener('input', pick);
  price.addEventListener('click', pick);
  function say(t, bad) { msg.textContent = t; msg.classList.toggle('bad', !!bad); }

  function options(c) {
    ['use', 'feature', 'have'].forEach(function (k) {
      var s = f.elements[k];
      if (s.options.length > 1) return;
      (c[k] || []).forEach(function (t) { var o = document.createElement('option'); o.value = o.textContent = t; s.appendChild(o); });
    });
  }
  async function solve(t, bits) {
    var enc = new TextEncoder();
    for (var n = 0; ; n += 64) {
      var part = [];
      for (var i = n; i < n + 64; i++) part.push(crypto.subtle.digest('SHA-256', enc.encode(t + ':' + i)));
      var got = await Promise.all(part);
      for (var j = 0; j < 64; j++) if (new DataView(got[j]).getUint32(0) >>> (32 - bits) === 0) return { t: t, n: n + j };
    }
  }
  function start() {
    work = fetch(api + '/ticket', { credentials: 'omit' }).then(function (r) {
      if (!r.ok) throw new Error();
      return r.json();
    }).then(function (d) { options(d.choices); return solve(d.t, d.bits); });
    work.catch(function () { say('The form can\u2019t reach its server right now. Please try again later, or write to support@phylaxlabs.app.', true); });
  }
  start();

  f.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (busy) return;
    var d = { price: +price.value };
    ['name', 'use', 'feature', 'have', 'why', 'email', 'website'].forEach(function (k) { d[k] = f.elements[k].value; });
    if (!d.name.trim()) { say('Please add a name. A nickname is fine.', true); f.elements.name.focus(); return; }
    if (!picked) { say('Please move the slider to a price.', true); price.focus(); return; }
    busy = true; btn.disabled = true; say('Sending\u2026');
    try {
      var w = await work;
      d.t = w.t; d.n = w.n;
      var r = await fetch(api + '/want', { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) });
      var j = await r.json();
      if (r.ok) {
        f.hidden = true;
        var done = document.querySelector('.want-done');
        done.hidden = false; done.setAttribute('tabindex', '-1'); done.focus();
        return;
      }
      say(j.error || 'That did not work. Please try again.', true);
      if (r.status === 400 && /stale/.test(j.error || '')) start();
    } catch (x) {
      say('The form can\u2019t reach its server right now. Please try again later, or write to support@phylaxlabs.app.', true);
      start();
    }
    busy = false; btn.disabled = false;
  });
}());
