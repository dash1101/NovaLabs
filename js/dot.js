/* Dot's own page: the pretend device he goes to, and a line for people who have him switched off. */
(function () {
  'use strict';
  var plug = document.getElementById('dot-plug'), say = document.querySelector('.dot-say'), air = document.querySelector('.dot-air');
  var steps = [].slice.call(document.querySelectorAll('.dot-signal button')), on = false, signal = 100;
  if (!plug) return;
  function show() {
    plug.textContent = on ? 'Disconnect it' : 'Connect a device';
    steps.forEach(function (b) { b.disabled = !on; b.setAttribute('aria-pressed', +b.dataset.s === signal); });
    air.dataset.signal = on ? 1 + signal / 50 : 0;
    say.textContent = on ? ['Weak signal', 'Good signal', 'Strong signal'][signal / 50] : 'Nothing connected';
    document.dispatchEvent(new CustomEvent('cat-device', { detail: { on: on, signal: signal } }));
  }
  plug.addEventListener('click', function () { on = !on; show(); });
  steps.forEach(function (b) { b.addEventListener('click', function () { signal = +b.dataset.s; show(); }); });
  var cat = document.querySelector('.cat-switch'), off = document.getElementById('dot-off');
  function there() { off.hidden = !/off/.test(cat.textContent); }
  cat.addEventListener('click', function () { setTimeout(there, 0); });
  document.addEventListener('DOMContentLoaded', there);
}());
