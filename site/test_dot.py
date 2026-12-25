#!/usr/bin/env python3
"""Dot's own page, in a real browser: he comes, follows, takes the pretend device, stays on a phone, and stays away when he is off.

    <a Python with playwright> site/test_dot.py

It works on the built site, so run python3 site/build.py first. Set CHROMIUM to use a browser of your own.
"""
import functools
import http.server
import os
import threading

from test_cat import CHECK, SHOWN, WATCH
from test_search import FAILED, Files, ROOT, ok

HOME = "() => { const r = document.querySelector('[data-cat-home]').getBoundingClientRect(); return he.mode === 'rest' && Math.abs(he.y - scrollY - r.top) < 2 && he.x > r.left && he.x < r.right }"


def main():
    from playwright.sync_api import sync_playwright
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Files, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(**({"executable_path": os.environ["CHROMIUM"]} if os.environ.get("CHROMIUM") else {}))
        errors = []

        def page(w=1440, h=900, **more):
            c = b.new_context(viewport={"width": w, "height": h}, **more)
            c.add_init_script(WATCH)
            g = c.new_page()
            g.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            g.on("pageerror", lambda e: errors.append(str(e)))
            g.clock.install()
            g.goto("http://127.0.0.1:%d/dot" % server.server_port)
            g.evaluate("document.getElementById('room').scrollIntoView({ block: 'center', behavior: 'instant' })")
            g.wait_for_timeout(1200)                       # the parts of the page rise in by the browser's clock, not by the test's
            return g

        def wait(g, what, seconds=30):
            for i in range(seconds * 2):
                g.clock.run_for(500)
                g.wait_for_timeout(12)
                if g.evaluate(what):
                    return True
            return False
        for name, more in (("desktop", {}), ("phone", dict(w=390, h=844, is_mobile=True, has_touch=True, device_scale_factor=2))):
            g = page(**more)
            ok("%s: he comes" % name, wait(g, SHOWN))
            g.evaluate(CHECK)
            box = g.locator(".dot-a").bounding_box()
            x, y = box["x"] + box["width"] / 2, box["y"] - 20
            if name == "phone":
                g.touchscreen.tap(x, y)
            else:
                g.mouse.move(x - 300, y - 200), g.mouse.move(x, y, steps=6)
            near = "() => { const r = document.querySelector('.dot-a').getBoundingClientRect(); return he.mode === 'rest' && Math.abs(he.y - scrollY - r.top) < 2 }"
            ok("%s: he comes along to the shelf" % name, wait(g, near, 20), g.evaluate("[he.x, he.y - scrollY, he.mode]"))
            g.locator("#dot-plug").click()
            ok("%s: he takes the device to the computer" % name, wait(g, HOME, 20), g.evaluate("[he.x, he.y - scrollY, he.mode]"))
            ok("%s: his eye and tail are lit" % name, wait(g, "he.light === 4", 6))
            ok("%s: the page says so" % name, g.locator(".dot-say").inner_text() == "Strong signal" and g.locator("#dot-plug").inner_text() == "Disconnect it")
            g.locator(".dot-signal button").first.click()
            ok("%s: a weak signal is dimmer" % name, wait(g, "he.light === 2", 6), g.evaluate("he.light"))
            g.locator("#dot-plug").click()
            ok("%s: disconnected, he is as before" % name, wait(g, "he.light === 1", 6) and g.locator(".dot-say").inner_text() == "Nothing connected")
            for i in range(36):
                g.clock.run_for(5000)
            ok("%s: he stays, and never stands in front of words" % name, g.evaluate(SHOWN) and not g.evaluate("bad"), g.evaluate("bad.slice(0, 3)"))
            g.locator(".cat-switch").click()
            ok("%s: switched off, the page says how to get him back" % name, wait(g, "() => !document.getElementById('dot-off').hidden", 2) and not g.query_selector(".cat"))
            g.locator("#dot-plug").click()
            g.context.close()
        g = page(reduced_motion="reduce")
        ok("less motion: he is there, asleep", wait(g, SHOWN) and g.evaluate("steps") == 0)
        at = g.evaluate("[he.x, he.y]")
        g.locator("#dot-plug").click()
        g.clock.run_for(3000)
        ok("less motion: a device lights him and he stays where he is", g.evaluate("[he.x, he.y]") == at and g.evaluate("steps") == 0)
        ok("less motion: the Morse light does not blink", g.evaluate("getComputedStyle(document.querySelector('.dot-lit')).animationName") == "none")
        text = g.evaluate("document.querySelector('main').textContent")
        ok("the FCC notice is there in full", "until authorization is obtained." in text)
        g.context.close()
        ok("no errors", not errors, errors[:4])
        b.close()
    print("\n%s" % ("%d FAILED: %s" % (len(FAILED), "; ".join(FAILED)) if FAILED else "all works"))
    return 1 if FAILED else 0


if __name__ == "__main__":
    raise SystemExit(main())
