#!/usr/bin/env python3
"""The D2 on a phone's whole screen: does every key work under a thumb, on every phone, whichever way it is held?

    CHROMIUM=<path> <a Python with playwright> site/test_d2_full.py [--sim DIR] [--shots DIR] [--speed]

It opens d2-full/ as Android phones and a tablet would, with real touches (several at once), turns it, sends it to the
background, takes things away that a browser may refuse, and reads the manifest. --sim serves another copy of the
simulator as d2-sim/, to try a newer one. --speed, instead, measures frames with the processor
slowed four and six times, beside the simulator's normal page.
"""
import argparse
import functools
import html
import http.server
import json
import os
import re
import sys
import threading

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import docs_parts  # noqa: E402

ROOT = os.path.dirname(HERE)
PHONES = {"A10e": (360, 780, 2), "S26 Ultra": (412, 891, 3.5), "360x800": (360, 800, 3), "412x915": (412, 915, 2.625), "480x1040": (480, 1040, 3), "tablet": (800, 1280, 2), "small": (360, 640, 2), "S26 Ultra at 1080": (412, 892, 2.625)}
UP, DOWN, LEFT, RIGHT, OK, HOME, BACK, POWER = range(8)
FAILED = []
SIM = [None]


class Site(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def translate_path(self, path):
        p = path.split("?")[0]
        if SIM[0] and p.startswith("/d2-sim/"):
            f = os.path.join(SIM[0], p[8:] or "index.html")
            if os.path.exists(f):
                return f
        return super().translate_path(path)


def ok(what, good, more=""):
    if not good:
        FAILED.append(what)
    if not good or more != "":
        print("%s %s%s" % ("ok  " if good else "FAIL", what, "" if more == "" else ": %s" % (more,)))


# What is pressed, counted at the module itself; and the middle of a key as a finger finds it.
SPY = """() => { const s = d2.sim, held = new Set(), log = []; window.spy = { held, log };
  const real = d2.sim.sim_button; const w = new Proxy(s, { get: (o, k) => k === 'sim_button' ? (a, b) => { b ? held.add(a) : held.delete(a); log.push([a, b]); return real(a, b); } : o[k] }); window.spied = w; }"""
AT = """(k) => { const c = document.getElementById('thumb').getBoundingClientRect(), x = c.x + c.width / 2, y = c.y + c.height / 2, r = document.getElementById('dpad').offsetWidth * .36;
  const tall = innerHeight > innerWidth, go = [[0, -r], [0, r], [-r, 0], [r, 0], [0, 0]][k];
  if (go) return tall ? [x - go[1], y + go[0]] : [x + go[0], y + go[1]];
  const b = document.querySelector('#device [data-key="' + k + '"]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }"""
HELD = """() => { const p = document.getElementById('dpad').classList, l = []; for (let k = 0; k < 5; k++) if (p.contains('p' + k)) l.push(k);
  for (let k = 5; k < 8; k++) if (document.querySelector('#device [data-key="' + k + '"]').classList.contains('on')) l.push(k); return l; }"""
WHERE = "() => [d2.text(d2.sim.sim_title()), d2.text(d2.sim.sim_item())]"
# Nothing cut off: every key and the screen inside the window, no two keys' places over each other, no scrolling.
ROOM = """() => { const out = [], box = {}, W = innerWidth, H = innerHeight;
  for (const [n, e] of [['screen', '#lcd'], ['cross', '#dpad'], ['Home', '.round.home'], ['Back', '.round.back'], ['Power', '#power span'], ['OK', '#bigok'], ['radio', '.slot'], ['menu', '#grip']]) {
    const el = document.querySelector(e), r = el.getBoundingClientRect(); if (!r.width) continue; box[n] = r;
    if (r.left < -1.5 || r.top < (n === 'radio' ? -8 : -1.5) || r.right > W + (n === 'radio' ? 8 : 1.5) || r.bottom > H + 1.5) out.push(n + ' is cut: ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); }
  if (document.body.classList.contains('comfort')) for (const a in box) for (const b in box) if (a < b) { const p = box[a], q = box[b];
    if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.push(a + ' lies over ' + b); }
  if (scrollX || scrollY || document.documentElement.scrollHeight > H + 1) out.push('it scrolls'); return out; }"""


def main():
    from playwright.sync_api import sync_playwright
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--sim")
    ap.add_argument("--shots")
    ap.add_argument("--speed", action="store_true")
    a = ap.parse_args()
    SIM[0] = a.sim and os.path.abspath(a.sim)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Site, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/d2-full/" % server.server_port

    with sync_playwright() as p:
        kw = {"executable_path": os.environ["CHROMIUM"]} if os.environ.get("CHROMIUM") else {}
        b = p.chromium.launch(**kw)

        def page(phone, land=True, query="", init="", **more):
            w, h, d = PHONES[phone]
            if land:
                w, h = h, w
            c = b.new_context(viewport={"width": w, "height": h}, screen={"width": w, "height": h}, device_scale_factor=d, is_mobile=True, has_touch=True, **more)
            g = c.new_page()
            g.wrong = []
            g.on("pageerror", lambda e: g.wrong.append(str(e)))
            g.on("console", lambda m: g.wrong.append(m.text) if m.type == "error" else None)
            # headless full screen is the window's, not the phone's: it is asked for, and refused
            g.add_init_script("window.buzzes = []; window.fulls = 0; Navigator.prototype.vibrate = (v) => { buzzes.push(v); return true; }; Element.prototype.requestFullscreen = async () => { fulls++; throw new Error('no'); };" + init)
            g.goto(base + query)
            g.wait_for_function("() => window.d2", timeout=90000)
            g.cdp = c.new_cdp_session(g)
            return g

        def touch(g, kind, points):
            g.cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in points.items()]})

        def tap(g, k, ms=80, after=450):
            touch(g, "touchStart", {0: g.evaluate(AT, k)})
            g.wait_for_timeout(ms)
            touch(g, "touchEnd", {})
            g.wait_for_timeout(after)

        def unlock(g):
            for _ in range(6):
                if g.evaluate(WHERE)[0] == "Home":
                    return
                tap(g, OK, after=900)

        if not a.speed:
            # --- the words ---
            with open(os.path.join(ROOT, "d2-full", "index.html"), encoding="utf-8") as f:
                text = f.read()
            plain = lambda s: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()
            notice = plain(docs_parts.fcc())
            ok("the FCC notice, word for word, on the opening and in the menu", [plain(m) for m in re.findall(r'class="fcc-note">(.*?)</(?:p|span)>', text)] == [notice, notice])
            ok("noindex", 'name="robots" content="noindex"' in text)

            # --- every phone, both ways round, every layout ---
            for phone in PHONES:
                for land in (True, False):
                    for view in ("actual", "fit", "comfort"):
                        name = "%s, %s, %s" % (phone, "on its side" if land else "upright", view)
                        g = page(phone, land, "?view=" + view)
                        ok(name + ": the notice is there first", g.locator("#opening .fcc-note").is_visible())
                        g.touchscreen.tap(5, g.viewport_size["height"] - 5)
                        g.wait_for_timeout(900)
                        ok(name + ": a tap puts it away", not g.locator("#opening").is_visible())
                        room = g.evaluate(ROOM)
                        ok(name + ": all of it is in view", not room, room or "")
                        unlock(g)
                        for k in range(8):
                            touch(g, "touchStart", {0: g.evaluate(AT, k)})
                            g.wait_for_timeout(30)
                            now = g.evaluate(HELD)
                            touch(g, "touchEnd", {})
                            g.wait_for_timeout(30)
                            ok("%s: key %d" % (name, k), now == [k] and g.evaluate(HELD) == [], "" if now == [k] else now)
                        if view == "actual" and phone in ("A10e", "S26 Ultra"):
                            mm = g.evaluate("() => { const r = document.querySelector('.case').getBoundingClientRect(), s = Math.hypot(screen.width, screen.height); return [Math.max(r.width, r.height), Math.min(r.width, r.height)].map((v) => v / s); }")
                            inch = 5.83 if phone == "A10e" else 6.9
                            size = [round(v * inch * 25.4, 1) for v in mm]
                            ok(name + ": the size on that phone, mm", abs(size[0] - 119.6) < .3 and abs(size[1] - 54.6) < .3, size)
                        said = g.locator("#toast").inner_text()
                        ok(name + ": a size that is only estimated says so", ("estimated" in said) == (view == "actual" and phone not in ("A10e", "S26 Ultra", "480x1040", "small")) or "no room" in said, said)
                        if view == "comfort":
                            ok(name + ": the panel's pixels are whole or half ones", g.evaluate("() => { const l = document.getElementById('lcd'), k = l.offsetWidth ? parseFloat(getComputedStyle(l).width) * devicePixelRatio / 320 : 0; return Math.abs(k * 2 - Math.round(k * 2)) < .02; }"))
                        ok(name + ": no errors", not g.wrong, g.wrong[:3] or "")
                        if a.shots:
                            g.screenshot(path=os.path.join(a.shots, re.sub(r"\W+", "-", name) + ".png"))
                        g.context.close()
            print("     %d phones, both ways, three layouts" % len(PHONES))

            # --- directions, as somebody holding it sees them ---
            for land in (True, False):
                for view in ("fit", "comfort"):
                    name = "%s, %s" % ("on its side" if land else "upright", view)
                    g = page("A10e", land, "?view=" + view)
                    g.touchscreen.tap(5, 100)
                    g.wait_for_timeout(700)
                    unlock(g)
                    first = g.evaluate(WHERE)[1]
                    cx, cy = g.evaluate(AT, OK)
                    r = g.evaluate("() => document.getElementById('dpad').offsetWidth * .36")

                    def at(x, y, ms=70):
                        touch(g, "touchStart", {0: (cx + x * r, cy + y * r)})
                        g.wait_for_timeout(ms)
                        touch(g, "touchEnd", {})
                        g.wait_for_timeout(500)
                        return g.evaluate(WHERE)[1]
                    second = at(1, 0)
                    ok(name + ": right goes on, left comes back", second != first and at(-1, 0) == first, (first, second))
                    # A thumb slides from arm to arm: each is let go before the next goes down.
                    touch(g, "touchStart", {0: (cx, cy - r)})
                    seen = [g.evaluate(HELD)]
                    for x, y in ((.75, -.75), (1, 0), (.7, .7), (0, 1), (-1, 0), (0, 0), (0, -1)):
                        touch(g, "touchMove", {0: (cx + x * r, cy + y * r)})
                        g.wait_for_timeout(40)
                        seen.append(g.evaluate(HELD))
                    touch(g, "touchEnd", {})
                    g.wait_for_timeout(60)
                    want = [0, 0, 3, 3, 1, 2, 2, 0]
                    if not land:
                        want = [{0: 2, 3: 0, 1: 3, 2: 1}[k] for k in want]
                    ok(name + ": sliding on the cross", seen == [[k] for k in want] and g.evaluate(HELD) == [], "" if seen == [[k] for k in want] else seen)
                    g.context.close()

            # --- fingers together, holding, the edges ---
            g = page("A10e", True, "?view=actual")
            g.touchscreen.tap(5, 100)
            g.wait_for_timeout(700)
            ok("the first tap asks for the whole screen", g.evaluate("fulls") == 1)
            unlock(g)
            up, left, right, home, back, power, okk = [g.evaluate(AT, k) for k in (UP, LEFT, RIGHT, HOME, BACK, POWER, OK)]
            touch(g, "touchStart", {0: up})
            touch(g, "touchStart", {0: up, 1: left})
            g.wait_for_timeout(40)
            two = g.evaluate(HELD)
            touch(g, "touchEnd", {0: up})                         # the first finger goes, the second stays
            g.wait_for_timeout(40)
            one = g.evaluate(HELD)
            touch(g, "touchEnd", {})
            g.wait_for_timeout(40)
            ok("two fingers on the cross, let go one after the other", (two, one, g.evaluate(HELD)) == ([UP, LEFT], [LEFT], []), (two, one, g.evaluate(HELD)))
            tap(g, HOME, 80, 900)
            ok("Home, tapped", g.evaluate(WHERE)[0] == "Home", g.evaluate(WHERE))
            KEEP = "() => { const l = document.getElementById('lcd'); window.was = l.getContext('2d').getImageData(0, 0, l.width, l.height).data; }"
            CHANGED = "() => { const l = document.getElementById('lcd'), d = l.getContext('2d').getImageData(0, 0, l.width, l.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - was[i]) + Math.abs(d[i + 1] - was[i + 1]) + Math.abs(d[i + 2] - was[i + 2]) > 24) n++; return Math.round(400 * n / d.length); }"
            for name, k in (("Home", HOME), ("Power", POWER)):
                g.wait_for_timeout(600)
                g.evaluate(KEEP)
                tap(g, HOME, 80, 900)
                short = g.evaluate(CHANGED)
                touch(g, "touchStart", {0: g.evaluate(AT, k)})
                g.wait_for_timeout(1300)
                held = g.evaluate(CHANGED)
                if a.shots:
                    g.screenshot(path=os.path.join(a.shots, "hold-%s.png" % name))
                touch(g, "touchEnd", {})
                g.wait_for_timeout(500)
                ok("%s, held, opens its panel: percent of the screen that changes, against a tap of Home" % name, held > 20 and short < 5, (held, short))
                tap(g, BACK, 80, 900)
            touch(g, "touchStart", {0: home})
            g.wait_for_timeout(60)
            touch(g, "touchStart", {0: home, 1: back})
            g.wait_for_timeout(150)
            touch(g, "touchEnd", {})
            g.wait_for_timeout(1500)
            ok("Home and Back together: Task Manager", g.evaluate(WHERE)[0] == "Task Manager", g.evaluate(WHERE))
            touch(g, "touchStart", {0: home})
            g.wait_for_timeout(60)
            touch(g, "touchStart", {0: home, 1: okk})
            g.wait_for_timeout(150)
            touch(g, "touchEnd", {})
            g.wait_for_timeout(900)
            ok("Home and OK together turn the picture, and the page with it", g.evaluate("() => document.body.classList.contains('stands') && !!d2.sim.sim_upright()"))
            ok("a key is felt once", g.evaluate("() => { buzzes.length = 0; return true; }"))
            tap(g, RIGHT)
            ok("one short buzz for one press", g.evaluate("buzzes") == [12], g.evaluate("buzzes"))
            on = g.evaluate("() => document.getElementById('radio').getAttribute('aria-checked')")
            g.locator("#radio").tap()
            ok("the radio switch", on == "true" and g.evaluate("() => document.getElementById('radio').getAttribute('aria-checked')") == "false")

            # --- away and back, with a key down ---
            touch(g, "touchStart", {0: g.evaluate(AT, DOWN)})
            touch(g, "touchStart", {0: g.evaluate(AT, DOWN), 1: g.evaluate(AT, HOME)})
            g.evaluate("() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }")
            ok("going away lets every key go", g.evaluate(HELD) == [], g.evaluate(HELD))
            touch(g, "touchCancel", {})
            g.evaluate("() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }")
            g.wait_for_timeout(300)
            tap(g, HOME)
            ok("and they work when one is back", g.evaluate(WHERE)[0] == "Home" and g.evaluate(HELD) == [], g.evaluate(WHERE))

            # --- turned while it runs, the menu, and nothing kept ---
            g.set_viewport_size({"width": 360, "height": 780})
            g.wait_for_timeout(700)
            ok("the phone turned upright: the picture stands", g.evaluate("() => !!d2.sim.sim_upright()") and not g.evaluate(ROOM), g.evaluate(ROOM))
            g.set_viewport_size({"width": 780, "height": 360})
            g.wait_for_timeout(700)
            ok("and back", not g.evaluate("() => !!d2.sim.sim_upright()") and not g.evaluate(ROOM), g.evaluate(ROOM))
            for press in ("comfort", "pixels", "turn", "turn", "buzz", "tones", "fit", "inch", "measure", "pixels"):
                g.locator("#grip").tap()
                g.locator({"comfort": "#views [data-view=comfort]", "fit": "#views [data-view=fit]", "inch": "[data-inch='6.9']"}.get(press, "#" + press)).tap()
                g.wait_for_timeout(200)
                if press == "measure":
                    if a.shots:
                        g.screenshot(path=os.path.join(a.shots, "card.png"))
                    for _ in range(4):
                        g.locator("#more").tap()
                    card = g.evaluate("() => { const r = document.getElementById('outline').getBoundingClientRect(); return [r.width, r.height]; }")
                    g.locator("#carddone").tap()
                    g.wait_for_timeout(200)
                    size = g.evaluate("() => document.querySelector('.case').offsetWidth / parseFloat(getComputedStyle(document.getElementById('frame')).getPropertyValue('--u'))")
                    ok("the card is 85.6 x 53.98 of the same millimetres", abs(card[0] / card[1] - 85.6 / 53.98) < .01 and abs(size - 119.6) < .2, card)
                if press == "pixels":
                    g.wait_for_timeout(400)
                    ok("the canvas is the interface's own size", g.evaluate("() => document.getElementById('lcd').width") in (320, 960), g.evaluate("() => document.getElementById('lcd').width"))
                if g.locator("#menu").is_visible():
                    g.locator("#shut").tap()
            ok("the choices are in the address", all(s in g.url for s in ("mm=", "vibration=off", "sound=on")), g.url.split("/")[-1])
            kept = g.evaluate("async () => { const f = document.createElement('iframe'); document.body.append(f); const s = f.contentWindow; return [s.localStorage.length, s.sessionStorage.length, document.cookie, (await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length]; }")
            ok("nothing is kept in the browser", kept == [0, 0, "", 0, 0], kept)
            ok("no errors", not g.wrong, g.wrong[:3] or "")

            # --- the app ---
            got = g.cdp.send("Page.getAppManifest")
            man = json.loads(got["data"])
            ok("the manifest has no errors", not got["errors"], got["errors"] or "")
            ok("its scope is this page", man["scope"] == man["start_url"] == "/d2-full/" and man["orientation"] == "landscape" and man["display"] == "fullscreen")
            why = g.cdp.send("Page.getInstallabilityErrors")["installabilityErrors"]
            ok("Chromium finds nothing against installing it", not [e for e in why if e["errorId"] != "in-incognito"], [e["errorId"] for e in why])
            g.context.close()

            # --- a browser that refuses ---
            g = page("A10e", True, "?view=comfort", "delete Navigator.prototype.vibrate; delete Navigator.prototype.wakeLock; delete Navigator.prototype.userActivation; delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; delete window.ScreenOrientation; Object.defineProperty(screen, 'orientation', { value: undefined }); delete HTMLElement.prototype.inert; Object.defineProperty(window, 'localStorage', { get() { throw new Error('no'); }, configurable: true }); Object.defineProperty(screen, 'width', { get: () => innerWidth }); Object.defineProperty(screen, 'height', { get: () => innerHeight }); const now = performance.now.bind(performance); performance.now = () => Math.floor(now() / 100) * 100;")
            g.touchscreen.tap(5, 100)
            g.wait_for_timeout(700)
            unlock(g)
            was = g.evaluate(WHERE)[1]
            tap(g, RIGHT)
            ok("without vibration, wake lock, full screen, orientation, inert, storage, and with a coarse clock", g.evaluate(WHERE)[1] != was and not g.wrong, g.wrong or g.evaluate(WHERE))
            g.locator("#grip").tap()
            ok("the menu says that it cannot vibrate", g.locator("#buzzsaid").is_visible() and not g.locator("#whole").is_visible())
            g.context.close()
            for what, block, init in (("WebAssembly is not there", None, "delete window.WebAssembly;"), ("the module does not come", "**/d2-sim.wasm", ""), ("the simulator's script does not come", "**/d2-sim/d2.js", ""), ("this page's script does not come", "**/full.js", "")):
                c = b.new_context(viewport={"width": 780, "height": 360}, is_mobile=True, has_touch=True)
                g = c.new_page()
                g.add_init_script(init or "0")
                if block:
                    g.route(block, lambda r: r.abort())
                g.goto(base)
                g.wait_for_timeout(3000)
                said = g.locator("#simtrouble p").inner_text() if g.locator("#simtrouble").count() else ""
                ok("said in words when " + what, ("Cromite" in said) == (not block) and said != "" and (block == "**/full.js" or not any(g.locator(e).is_visible() for e in ("#opening", "#device", "#lcd", "#bigok", "#grip"))), said[:60])
                if a.shots:
                    g.screenshot(path=os.path.join(a.shots, "cannot-%s.png" % re.sub(r"\W+", "-", what)))
                c.close()
            b.close()
            b = p.chromium.launch(args=["--js-flags=--jitless"], **kw)
            g = b.new_page(viewport={"width": 780, "height": 360})
            g.goto(base)
            g.wait_for_timeout(2500)
            ok("said in words with the JIT off (--jitless)", "Site settings, JavaScript JIT" in g.locator("#simtrouble p").inner_text())
            if a.shots:
                g.screenshot(path=os.path.join(a.shots, "jitless.png"))
            b.close()

        # --- speed ---
        if a.speed:
            b = p.chromium.launch(**kw)
            RATE = """async () => { const t = [], s = d2.sim, end = performance.now() + 6000; let last = performance.now(), n = 0;
              await new Promise((r) => { const f = (x) => { t.push(x - last); last = x; if (n++ % 40 === 0) { d2.down(3); setTimeout(() => d2.up(3), 70); } if (x < end) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
              t.shift(); t.sort((a, b) => a - b); return [Math.round(1000 * t.length / t.reduce((a, b) => a + b, 0)), Math.round(t[t.length >> 1]), Math.round(t[Math.floor(t.length * .95)])]; }"""
            for slow in (1, 4, 6):
                for q in ("?view=actual", "?view=comfort", "?view=comfort&picture=pixels", "?view=actual&picture=pixels", "normal"):
                    g = page("A10e", True, "../d2-sim/" if q == "normal" else q)
                    if q != "normal":
                        g.touchscreen.tap(5, 100)
                    g.wait_for_timeout(1500)
                    unlock(g) if q != "normal" else (g.keyboard.press("Enter", delay=80), g.wait_for_timeout(900))
                    g.cdp.send("Emulation.setCPUThrottlingRate", {"rate": slow})
                    g.cdp.send("Performance.enable")
                    m = lambda: {x["name"]: x["value"] for x in g.cdp.send("Performance.getMetrics")["metrics"]}
                    m0 = m()
                    r = g.evaluate(RATE)
                    m1 = m()
                    print("     %dx %-32s %3d frames a second, median %d ms, slowest twentieth %d ms, main thread busy %d%%, script heap %d MB, module %d MB" % (
                        slow, q, r[0], r[1], r[2], 100 * (m1["TaskDuration"] - m0["TaskDuration"]) / (m1["Timestamp"] - m0["Timestamp"]), m1["JSHeapUsedSize"] / 1e6, g.evaluate("d2.sim.memory.buffer.byteLength") / 1e6))
                    g.context.close()
            b.close()
    server.shutdown()
    print("%d failed" % len(FAILED) if FAILED else "all of it works")
    return 1 if FAILED else 0


if __name__ == "__main__":
    sys.exit(main())
