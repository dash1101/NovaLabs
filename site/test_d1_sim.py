#!/usr/bin/env python3
"""Use the simulator page the way a visitor does: keys, mouse and touch, in Chromium and Firefox.

    python3 site/test_d1_sim.py                    both browsers
    python3 site/test_d1_sim.py --only chromium
    python3 site/test_d1_sim.py --serve 8790       only serve the site, to look at it: 127.0.0.1:8790
    python3 site/test_d1_sim.py --breaks           break the page on purpose, once per kind of check:
                                                   every one of them has to be noticed

Needs a Python with playwright; --chrome PATH and --firefox PATH use a browser of your own. It serves the
site itself. Where it is on the device it asks the module (sim_title), and never only "the picture changed".
"""

import argparse
import functools
import http.server
import json
import os
import sys
import threading
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOLDERS = ["Signals", "Networks", "Tools", "Apps", "System"]
KEY = {"up": "ArrowUp", "down": "ArrowDown", "left": "ArrowLeft", "right": "ArrowRight", "ok": "Enter", "back": "Escape", "home": "h"}

# Keeps the module's exports where the test can ask them, and counts what is sent to it.
SPY = """(() => {
  const real = WebAssembly.instantiate;
  window.sent = []; window.held = [];
  WebAssembly.instantiate = async (b, i) => {
    const r = await real(b, i), e = r.instance.exports;
    window.dev = e;
    const x = Object.assign({}, e, { sim_key: k => { window.sent.push(k); e.sim_key(k); }, sim_hold: d => { window.held.push(d); e.sim_hold(d); } });
    return { instance: { exports: x }, module: r.module };
  };
  window.title = () => { let p = dev.sim_title(), s = ''; const m = new Uint8Array(dev.memory.buffer); while (m[p]) s += String.fromCharCode(m[p++]); return s; };
  window.shifts = 0;
  if ((PerformanceObserver.supportedEntryTypes || []).includes('layout-shift')) new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.shifts += e.value; })).observe({ type: 'layout-shift', buffered: true });
})()"""

# What is broken on purpose: (file, from, to).
BREAKS = {
    "left and right the wrong way round": ("js/sim.js", "left: 10, right: 11", "left: 11, right: 10"),
    "holding right goes on opening things": ("js/sim.js", "return x && x.sim_sideways();", "return true;"),
    "a hold is a tap": ("js/sim.js", "done = true; send(o.hold);", "done = true; send(tap);"),
    "holding Back is not said": ("js/sim.js", "send(o.late);", ""),
    "OK is never held down": ("js/sim.js", "if (o.ok && x) x.sim_hold(1);", ""),
    "sending goes on when OK is let go": ("js/sim.js", "if (o.ok && x) x.sim_hold(0);", ""),
    "a finger that slid off still presses": ("js/sim.js", "if (!done && !cancelled) send(tap);", "if (!done) send(tap);"),
    "the D-pad does not go on while it is held": ("js/sim.js", "if (o.repeats()) send(tap);", ""),
    "Home does nothing": ("js/sim.js", "home: 5,", "home: 0,"),
    "the switch changes nothing": ("js/sim.js", "now = which;", ""),
    "no drawing of a pressed button": ("js/sim.js", "o.pressed.classList.add('on');", ""),
    "the screen beside its glass": ("phylax.css", ".sh > canvas,", ".sh > canvas { transform: translateX(12%); } .sh > canvas,"),
    "a button too small for a finger": ("phylax.css", ".sh-b { padding: 0;", ".sh-b { transform: scale(.6); padding: 0;"),
    "the page is wider than a phone": ("phylax.css", ".sim-head { grid-area: head;", ".sim-head { min-width: 460px; grid-area: head;"),
    "the switches lie on the shell": ("phylax.css", "calc(216px - 90.8vw)", "-190px"),
    "buttons under the edge of the window": ("phylax.css", "margin-top: clamp(-150px, calc(166px", "margin-top: clamp(0px, calc(166px"),
    "the switch moves the page": ("phylax.css", ".sim-view[inert] {", ".sim-view[inert] { display: none;"),
    "an error in the console": ("js/sim.js", "  wireButtons();\n", "  wireButtons(); console.error('broken');\n"),
}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def translate_path(self, path):              # the site's addresses have no .html, as on GitHub Pages
        p = super().translate_path(path)
        return p + ".html" if not os.path.exists(p) and os.path.exists(p + ".html") else p


class Run:
    def __init__(self, browser, name, base, broken=None):
        self.b, self.name, self.base, self.broken = browser, name, base, broken
        self.n, self.bad, self.noise = 0, [], []

    def ok(self, good, what):
        self.n += 1
        if not good:
            self.bad.append(what)
        return good

    def open(self, w, h, touch=False, path="d1-sim.html"):
        o = dict(viewport={"width": w, "height": h}, has_touch=touch)
        self.ctx = self.b.new_context(**o)
        self.ctx.add_init_script(SPY)
        self.p = p = self.ctx.new_page()
        # Firefox remarks on the fonts every page of the site loads early, when the machine is busy.
        p.on("console", lambda m: self.noise.append(m.text) if m.type in ("error", "warning") and "link preload" not in m.text else None)
        p.on("pageerror", lambda e: self.noise.append(str(e)))
        if self.broken:
            f, a, b = BREAKS[self.broken]
            text = open(os.path.join(ROOT, f)).read()
            assert a in text, "nothing to break: " + self.broken
            kind = "text/css" if f.endswith("css") else "text/javascript"
            p.route("**/%s*" % f, lambda r: r.fulfill(body=text.replace(a, b), content_type=kind))
        p.goto(self.base + path)
        if path == "d1-sim.html":
            self.ready()

    def ready(self):
        self.p.wait_for_function("window.dev && dev.sim_title && document.getElementById('status').textContent === ''")
        self.p.wait_for_timeout(5200)                # the start, up to the ring
        self.touch = None

    def title(self):
        return self.p.evaluate("title()")

    def at(self, want, what, wait=2500):
        try:
            self.p.wait_for_function("w => title() === w", arg=want, timeout=wait)
            self.n += 1
            return True
        except Exception:
            return self.ok(False, "%s: '%s', not '%s'" % (what, self.title(), want))

    # One press, by whichever means, held for ms.
    def press(self, how, b, ms=40, after=190):
        p = self.p
        if how == "keys":
            p.keyboard.down(KEY[b]); p.wait_for_timeout(ms); p.keyboard.up(KEY[b])
        else:
            e = p.locator(self.prefix + b)
            e.scroll_into_view_if_needed()
            r = e.bounding_box()
            x, y = r["x"] + r["width"] / 2, r["y"] + r["height"] / 2
            if how == "mouse":
                p.mouse.move(x, y); p.mouse.down(); p.wait_for_timeout(ms); p.mouse.up()
            elif self.name == "chromium":
                if not self.touch:
                    self.touch = self.ctx.new_cdp_session(p)
                self.touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
                p.wait_for_timeout(ms)
                self.touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            elif ms < 100:
                p.touchscreen.tap(x, y)
            else:                                    # playwright cannot hold a finger down in Firefox
                ev = "([s, t, x, y]) => document.querySelector(s).dispatchEvent(new PointerEvent(t, {bubbles: true, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y}))"
                p.evaluate("s => { document.querySelector(s).setPointerCapture = () => {}; }", self.prefix + b)
                p.evaluate(ev, [self.prefix + b, "pointerdown", x, y]); p.wait_for_timeout(ms)
                p.evaluate(ev, [self.prefix + b, "pointerup", x, y])
        p.wait_for_timeout(after)

    prefix = "#b-"

    def walk(self, how):
        """The ring, every folder, a list, a hold that sends, the power menu."""
        go = functools.partial(self.press, how)
        go("home"); self.at("", how + ": home")
        for i, f in enumerate(FOLDERS):
            if i:
                go("right")
            go("ok"); self.at(f, how + ": OK on the ring")
            go("back"); self.at("", how + ": back from " + f)
        go("right"); go("ok"); self.at("Signals", how + ": right past the end of the ring")
        go("down"); go("right"); self.at("NFC cards", how + ": down, then right opens the second row")
        go("left"); self.at("Signals", how + ": left goes back")
        go("up"); go("right"); self.at("Sub-GHz", how + ": up, then right opens the first row")
        go("down"); go("ok"); self.at("Saved", how + ": the saved codes")
        go("ok"); self.at("Gate", how + ": the first code")
        self.send(how)
        go("home", 750); self.at("Power", how + ": Home held")
        go("home"); self.at("", how + ": home from the power menu")

    def send(self, how):
        """Hold OK on "Send?": it goes on while OK is down, and stops when it is let go."""
        tx = "() => { const m = new Uint8Array(dev.memory.buffer, dev.sim_fb(), 1024); let n = 0; for (let x = 112; x < 128; x++) for (let y = 0; y < 7; y++) n += (m[x] >> y) & 1; return n > 60; }"
        self.ok(not self.p.evaluate(tx), how + ": sending before a hold")
        self.p.evaluate("held.length = 0")
        self.press(how, "ok", 1150, 0)
        self.ok(self.p.evaluate(tx), how + ": holding OK does not send")
        self.ok(self.p.evaluate("held.join()") == "1,0", how + ": OK down and up came through as '%s'" % self.p.evaluate("held.join()"))
        try:
            self.p.wait_for_function("(" + tx + ")() === false", timeout=5000)
        except Exception:
            self.ok(False, how + ": it never stops sending")
        self.press(how, "ok"); self.at("Saved", how + ": OK on Sent")

    def typing(self, how):
        """Rename Gate to Gatebox, a letter at a time."""
        go = functools.partial(self.press, how)
        for b in ("home", "ok", "ok", "down", "ok"):
            go(b)
        self.at("Saved", how + ": typing: the saved codes")
        go("ok", 750); go("down"); go("down"); go("ok"); self.at("Rename", how + ": typing: Rename")
        # The cursor starts on g, in a keyboard's order: b, o, x.
        for keys in (["down", "ok"], ["up", "up"] + ["right"] * 4 + ["ok"], ["down", "down"] + ["left"] * 7 + ["ok"]):
            for b in keys:
                go(b)
        go("ok", 750); self.at("Saved", how + ": typing: done")
        go("ok"); self.at("Gatebox", how + ": typing: the word came out")
        go("home")

    def rest(self):
        p = self.p
        # Held: down goes on, right does not in a list.
        self.press("keys", "home"); self.press("keys", "ok"); self.at("Signals", "held: Signals")
        p.evaluate("sent.length = 0"); self.press("keys", "down", 950)
        self.ok(p.evaluate("sent.length") >= 4, "holding down moved %d times" % p.evaluate("sent.length"))
        self.press("keys", "home"); p.wait_for_timeout(200)
        self.press("keys", "ok"); p.evaluate("sent.length = 0"); self.press("keys", "right", 950)
        self.ok(p.evaluate("sent.length") == 1, "holding right in a list pressed %d times" % p.evaluate("sent.length"))
        # A press that slides off is no press; a pressed button is drawn pressed, and lets go.
        self.press("keys", "home"); p.wait_for_timeout(200)
        p.locator("#b-ok").scroll_into_view_if_needed()
        r = p.locator("#b-ok").bounding_box()
        p.mouse.move(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2); p.mouse.down(); p.wait_for_timeout(120)
        self.ok(p.evaluate("getComputedStyle(document.querySelector('.p-ok')).opacity") == "1", "OK is not drawn pressed")
        p.mouse.move(r["x"] - 60, r["y"] - 90); p.mouse.up(); p.wait_for_timeout(400)
        self.ok(self.title() == "", "a press that slid off opened '%s'" % self.title())
        self.ok(p.evaluate("getComputedStyle(document.querySelector('.p-ok')).opacity") == "0", "OK stays drawn pressed")
        # Tab to a button, Enter: that button.
        p.locator("#b-down").focus(); p.evaluate("sent.length = 0")
        p.keyboard.press("Enter"); p.wait_for_timeout(200)
        self.ok(p.evaluate("sent.join()") == "9", "Enter on the Down button sent '%s'" % p.evaluate("sent.join()"))
        p.evaluate("document.activeElement.blur()")
        # The knob: the same device goes on, and nothing on the page moves.
        self.press("keys", "home"); self.press("keys", "ok"); self.at("Signals", "before the knob")
        place = "() => JSON.stringify(['.sim-side', '#sim', '#stamp'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top + scrollY, r.height].map(Math.round); }))"
        p.evaluate("scrollTo(0, 0)")
        was = p.evaluate("document.querySelector('.sim-unit').getBoundingClientRect().height")
        p.click("#pick-knob"); p.wait_for_timeout(350)
        self.ok(abs(p.evaluate("document.querySelector('.sim-unit').getBoundingClientRect().height") - was) < 1, "the switch changes the height of the page")
        self.at("Signals", "the knob takes over where the D-pad was")
        self.ok(p.evaluate("getComputedStyle(document.getElementById('view-knob')).visibility") == "visible", "no knob to see")
        self.ok(p.locator("#keys-knob").is_visible() and not p.locator("#keys-pad").is_visible(), "the wrong list of keys")
        p.evaluate("sent.length = 0")
        self.prefix = "#k-"
        self.press("mouse", "cw"); self.press("keys", "down"); self.press("keys", "left"); self.press("mouse", "select")
        self.ok(p.evaluate("sent.join()") == "1,1,2,3", "the knob sent %s" % p.evaluate("sent.join()"))
        self.at("NFC cards", "the knob opens the second row")
        self.press("mouse", "home"); self.at("", "the knob's Home")
        p.click("#pick-pad"); p.wait_for_timeout(350); self.prefix = "#b-"
        self.ok(place and p.locator("#b-ok").is_visible(), "the D-pad does not come back")
        # Back goes back at once, and says it is held as well.
        p.evaluate("sent.length = 0")
        self.press("keys", "back"); self.press("mouse", "back", 750)
        self.ok(p.evaluate("sent.join()") == "4,4,12", "Back, tapped and held, sent %s" % p.evaluate("sent.join()"))
        # Wi-Fi off, and a restart.
        p.click("#b-net"); self.ok(p.inner_text("#b-net") == "Wi-Fi: off", "the Wi-Fi switch"); p.click("#b-net")
        self.press("keys", "ok"); self.at("Signals", "before the restart")
        p.click("#b-reset"); p.wait_for_timeout(5600); self.at("", "after the restart")

    def fits(self, w):
        p = self.p
        self.ok(p.evaluate("document.documentElement.scrollWidth <= innerWidth"), "%d wide: the page scrolls sideways" % w)
        for b in KEY:
            r = p.locator("#b-" + b).bounding_box()
            self.ok(min(r["width"], r["height"]) >= 40, "%d wide: %s is %d x %d" % (w, b, r["width"], r["height"]))
        # The live screen lies on the glass, where the shell's own measurements say.
        f = json.load(open(os.path.join(ROOT, "site", "data", "d1-shell.json")))["screen"]
        # The switches in the corner stay clear of the shell, whose body starts 54.5 mm down the picture.
        s, t = p.locator(".sh > picture").bounding_box(), p.locator("#b-reset").bounding_box()
        self.ok(t["y"] + t["height"] <= s["y"] + 54.5 / 60 * s["width"] + 1 or t["x"] + t["width"] < s["x"] + s["width"] / 30, "%d wide: the switches lie on the shell" % w)
        s, c = p.locator(".sh > picture").bounding_box(), p.locator(".sh > canvas").bounding_box()
        mm = s["width"] / 60.0
        want = (s["x"] + (f["x"] + 30) * mm, s["y"] + (111 - f["y"] - f["h"]) * mm, f["w"] * mm, f["h"] * mm)
        got = (c["x"], c["y"], c["width"], c["height"])
        self.ok(max(abs(a - b) for a, b in zip(want, got)) < 1.0, "%d wide: the screen is at %s, not %s" % (w, [round(v) for v in got], [round(v) for v in want]))

    def all(self):
        self.open(1280, 900)
        self.fits(1280)
        self.walk("keys"); self.walk("mouse")
        self.rest()
        self.typing("keys")
        self.p.click("#b-reset"); self.p.wait_for_timeout(5600)      # or Gate has its new name already
        self.typing("mouse")
        for w, h in ((1366, 768), (1920, 1080)):
            self.p.set_viewport_size({"width": w, "height": h}); self.p.evaluate("scrollTo(0, 0)"); self.p.wait_for_timeout(250)
            low = max(r["y"] + r["height"] for r in (self.p.locator("#b-" + b).bounding_box() for b in KEY))
            self.ok(low <= h, "%d x %d: the lowest button ends at %d" % (w, h, low))
            self.fits(w)
        self.ctx.close()
        # By the link on the Phylax D1 page, on a phone.
        self.open(400, 860, True, "d1.html")
        self.p.click("#simulator a.btn"); self.p.wait_for_url("**/d1-sim*"); self.ready()
        self.fits(400)
        self.walk("touch"); self.typing("touch")
        self.ok(self.p.evaluate("shifts") < 0.05, "things jump while the page is used: %.3f" % self.p.evaluate("shifts"))
        for w in (360, 320, 820):
            self.p.set_viewport_size({"width": w, "height": 740}); self.p.wait_for_timeout(250); self.fits(w)
        self.ctx.close()
        self.ok(not self.noise, "the console says: %s" % self.noise[:3])
        return self


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--only", choices=("chromium", "firefox"))
    ap.add_argument("--chrome"); ap.add_argument("--firefox")
    ap.add_argument("--breaks", nargs="?", const="", metavar="WORDS", help="only the ones with these words in them")
    ap.add_argument("--serve", type=int, metavar="PORT")
    a = ap.parse_args()
    if a.serve:
        print("http://127.0.0.1:%d/d1-sim" % a.serve, flush=True)
        http.server.ThreadingHTTPServer(("127.0.0.1", a.serve), functools.partial(Quiet, directory=ROOT)).serve_forever()
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/" % srv.server_port
    fail = 0
    with sync_playwright() as pw:
        for name, path in (("chromium", a.chrome), ("firefox", a.firefox)):
            if a.only and a.only != name:
                continue
            b = getattr(pw, name).launch(**({"executable_path": path} if path else {}))
            t = time.time()
            if a.breaks is not None:
                for what in (n for n in BREAKS if a.breaks in n):
                    try:
                        r = Run(b, name, base, what).all()
                        seen = r.bad
                    except Exception as e:
                        seen = [str(e).split("\n")[0]]
                    fail += not seen
                    print("  %-46s %s" % (what, "noticed: " + "; ".join(seen[:4]) if seen else "NOT NOTICED"), flush=True)
            else:
                r = Run(b, name, base).all()
                fail += len(r.bad)
                print("%s: %d checks, %d failed, %d s" % (name, r.n, len(r.bad), time.time() - t), flush=True)
                for line in r.bad:
                    print("  FAIL " + line)
            b.close()
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())
