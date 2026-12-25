/* Says so when a simulator cannot run here, instead of "Loading" for ever. In words every browser reads, so that an old
   one gets this far, and ahead of the simulator's own script. Used by d1-sim.html, d2-sim/ and d2-full/. */
(function () {
  'use strict';
  var PATIENCE = 25000;      // a slow phone on a slow network; if the simulator comes after all, the message goes
  var WORDS = {
    wasm: 'This browser blocks WebAssembly, which the simulator needs. In Cromite: Settings, Site settings, JavaScript JIT, and allow it for ' + (location.hostname || 'phylaxlabs.app') + '. Then load this page again.',
    failed: 'The simulator could not start. A file did not arrive, or this browser is too old for it.',
    slow: 'The simulator has not started yet. The connection may be slow, or this browser may be too old for it.'
  };
  var $ = function (id) { return document.getElementById(id); };
  var card = null, said = '', since = Date.now(), can = false;
  try { can = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function'; } catch (e) { /* no */ }

  // The two simulators, as their pages show it: the D2 has its picture, the D1 has nothing more to say.
  function ready() {
    if ($('device') || $('holder')) return !!window.d2;
    return !!$('status') && !$('status').textContent && $('err').hidden;
  }
  function failed() {
    if ($('wait')) return $('wait').textContent !== 'Loading' && location.protocol !== 'file:';
    return !!$('err') && !$('err').hidden;
  }
  function say(what) {
    if (said === what) return;
    said = what;
    if (!card) {
      card = document.createElement('div');
      card.id = 'simtrouble';
      card.setAttribute('role', 'alert');
      card.style.cssText = 'position:fixed;z-index:90;left:50%;top:50%;transform:translate(-50%,-50%);width:440px;max-width:88%;max-height:94%;overflow:auto;box-sizing:border-box;padding:18px 20px;border:1px solid #5a5e6a;border-radius:16px;background:#1b1d21;color:#f0f1f4;font:16px/1.5 system-ui,sans-serif;text-align:left;box-shadow:0 12px 44px rgba(0,0,0,.5)';
      card.appendChild(document.createElement('p')).style.margin = '0 0 14px';
      var b = card.appendChild(document.createElement('button'));
      b.type = 'button';
      b.textContent = 'Try again';
      b.style.cssText = 'min-height:44px;padding:0 20px;border:1px solid #5a5e6a;border-radius:22px;background:#33363e;color:#f0f1f4;font:600 15px/1 system-ui,sans-serif;touch-action:manipulation';
      b.onclick = function () { location.reload(); };
      document.body.appendChild(card);
    }
    card.firstChild.textContent = WORDS[what];
  }
  function look() {
    if (can && ready()) { if (card) card.parentNode.removeChild(card); return; }
    if (!can) say('wasm');
    else if (said === 'failed' || failed()) say('failed');
    else if (Date.now() - since > PATIENCE) say('slow');
    setTimeout(look, 300);
  }
  window.simCheck = { can: can, failed: function () { if (!window.d2) say(can ? 'failed' : 'wasm'); } };
  // Not one of the page's scripts, but a script that is not there or cannot be read says it here.
  window.addEventListener('error', function (e) {
    var at = e.target && e.target.src || e.filename || '';
    if (/\/(d2|sim|full)\.js/.test(at) && !ready()) say(can ? 'failed' : 'wasm');
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', look); else look();
})();
