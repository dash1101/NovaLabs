#!/usr/bin/env python3
"""The search in the nav and the D2's features page, in a real browser.

    <a Python with playwright> site/test_search.py [--shots DIR]

It works on the built site, so run python3 site/build.py first. Set CHROMIUM to use a browser of your own.
"""
import argparse
import functools
import http.server
import json
import os
import sys
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FAILED = []

# what people type -> the first result of one of the kinds has to be this
FINDS = {
    "walkie talkie": "Messages", "remote": "remote", "wifi": "Wi-Fi", "wi-fi": "Wi-Fi", "wi fi": "Wi-Fi", "tracker": "Offline maps",
    "sos": "SOS", "mesages": "Messages", "blutooth": "Bluetooth", "sub ghz": "Sub-GHz", "how do I install": "Install", "forcast": "Weather",
    "battery": "Battery", "privacy": "Privacy", "dht11": "DHT11", "emergancy": "SOS", "calculater": "Calculator", "pdf": "PDFs",
    "contact": "Socials", "email": "Socials", "support": "Socials", "guides": "Docs", "docs": "Docs", "projects": "Phylax D", "D": "Phylax D",
    "ssh": "SSH from a computer", "badusb": "charging port", "do not disturb": "Quiet hours", "features": "features",
}


class Files(http.server.SimpleHTTPRequestHandler):
    """The site as GitHub Pages serves it: d2-features is d2-features.html."""

    def translate_path(self, path):
        f = super().translate_path(path)
        return f + ".html" if not os.path.exists(f) and os.path.exists(f + ".html") else f

    def log_message(self, *a):
        pass


def ok(what, good, more=""):
    if not good:
        FAILED.append(what)
    print("%s %s%s" % ("ok  " if good else "FAIL", what, "" if good or more == "" else ": %s" % (more,)))


def main():
    from playwright.sync_api import sync_playwright
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--shots", help="also leave pictures in this folder")
    a = ap.parse_args()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Files, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:%d/" % server.server_port
    with open(os.path.join(ROOT, "site", "data", "d2_features.json"), encoding="utf-8") as f:
        groups = json.load(f)["groups"]
    for g in groups:
        g["features"] = [x for x in g["features"] if not x.get("newer")]                  # those wait for the next simulator
    cards = sum(len(g["features"]) for g in groups)

    with sync_playwright() as p:
        b = p.chromium.launch(**({"executable_path": os.environ["CHROMIUM"]} if os.environ.get("CHROMIUM") else {}))
        errors, asked = [], []

        def page(path, w=1440, h=900, theme="dark", **more):
            c = b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce", **more)
            if more.get("java_script_enabled", True):
                c.add_init_script("localStorage.setItem('site-theme', '%s')" % theme)
            g = c.new_page()
            g.on("console", lambda m: errors.append("%s: %s" % (path, m.text)) if m.type == "error" and "api.phylaxlabs.app" not in m.text and "ERR_FAILED" not in m.text else None)       # the form's server is not for a test
            g.on("pageerror", lambda e: errors.append("%s: %s" % (path, e)))
            g.on("request", lambda r: asked.append(r.url))
            g.goto(url + path)
            return g

        def shot(g, name):
            if a.shots:
                g.wait_for_timeout(400)
                g.screenshot(path=os.path.join(a.shots, name + ".png"))
        is_open = "() => !!document.querySelector('.s-box[open]')"
        focus = "() => document.activeElement.id || document.activeElement.className || document.activeElement.tagName"

        # ---- opening and closing
        g = page("d1")
        ok("the index is not read before the search is opened", not any("search.json" in u for u in asked))
        g.focus(".menu a:nth-child(2)")
        was = g.inner_text(".menu a:nth-child(2)")
        g.keyboard.press("/")
        ok("/ opens it, with the keys in the field", g.evaluate(is_open) and g.evaluate(focus) == "s-q", g.evaluate(focus))
        ok("/ is not typed into it", g.input_value("#s-q") == "")
        g.keyboard.type("gps")
        g.wait_for_selector("#s-hits a")
        ok("the first result is chosen", g.get_attribute("#s-q", "aria-activedescendant") == "s-hit-0")
        g.keyboard.press("ArrowDown")
        ok("Down goes to the next", g.get_attribute("#s-hit-1", "aria-selected") == "true" and g.get_attribute("#s-hit-0", "aria-selected") == "false")
        g.keyboard.press("ArrowUp"), g.keyboard.press("ArrowUp")
        n = g.locator("#s-hits a").count()
        ok("Up from the first goes to the last", g.get_attribute("#s-hit-%d" % (n - 1), "aria-selected") == "true")
        g.keyboard.press("Escape")
        ok("one Escape closes it", not g.evaluate(is_open))
        ok("the focus is back on the link it was on", g.evaluate("() => document.activeElement.textContent") == was, g.evaluate(focus))
        g.keyboard.press("Control+k")
        ok("Ctrl K opens it", g.evaluate(is_open))
        g.click(".s-top button")
        g.click(".find")
        ok("the button opens it", g.evaluate(is_open))
        g.mouse.click(5, 500)
        ok("a click beside it closes it, and the button has the focus", not g.evaluate(is_open) and "find" in g.evaluate(focus), g.evaluate(focus))
        for q, want in FINDS.items():
            g.keyboard.press("/")
            g.fill("#s-q", q)
            first = g.eval_on_selector_all("#s-hits [role=group]", "l => l.map(x => x.querySelector('strong').textContent)")
            ok("%r finds %s" % (q, want), any(want in x for x in first), first)
            g.keyboard.press("Escape")
        g.keyboard.press("/")
        g.fill("#s-q", "zzzzqq")
        ok("nothing found says so and offers words", g.locator(".s-tries button").count() > 3 and "zzzzqq" in g.inner_text(".s-empty"))
        shot(g, "search-empty")
        g.click(".s-tries button >> nth=1")
        ok("one of them is a search", g.locator("#s-hits a").count() > 2)
        ok("what was typed went nowhere", not any(w in u.lower() for u in asked for w in ("zzzz", "walkie", "blutooth", "?q", "gps")))
        ok("and is not kept", g.evaluate("() => JSON.stringify([Object.keys(localStorage), Object.keys(sessionStorage), location.href])").count("site-theme") == 1
           and g.evaluate("() => localStorage.length + sessionStorage.length") == 1)

        # ---- not while typing, and nothing for the page under it
        g = page("want")
        g.focus("main input[type=text], main textarea")
        g.keyboard.press("/")
        ok("/ in a field stays a letter", not g.evaluate(is_open))
        g = page("d1-sim")
        g.wait_for_timeout(1500)
        was = g.evaluate("() => { const l = []; addEventListener('keydown', e => l.push(e.key)); window.heard = l; }")
        g.keyboard.press("/")
        g.keyboard.type("h ")
        g.keyboard.press("ArrowDown")
        ok("the simulator under it hears no key", not [k for k in g.evaluate("() => window.heard") if k != "/"], was)

        # ---- to a result
        g = page("d2-features", 360, 780)
        g.click(".f-chips button[value=g-radio]")
        ok("a button shows its group only", g.locator(".f-group:visible").count() == 1 and g.get_attribute(".f-chips button[value=g-radio]", "aria-pressed") == "true")
        ok("and says how many", g.inner_text("#f-say") == "%d features" % len(next(x for x in groups if x["id"] == "radio")["features"]))
        g.click(".find")
        g.fill("#s-q", "calculator")
        g.wait_for_selector("#s-hits a")
        g.keyboard.press("Enter")
        g.wait_for_timeout(300)
        r = g.evaluate("() => { const r = document.getElementById('calculator').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; }")
        ok("a card that was hidden is shown, below the bars", g.locator("#calculator").is_visible() and 110 < r[0] and r[1] < r[2], r)
        ok("and has the focus", g.evaluate(focus) == "calculator", g.evaluate(focus))
        g = page("docs/d1/wifi")
        ok("a guide has one search, not two", g.locator(".g-search").count() == 0 and g.locator(".g-find").is_visible())
        g.click(".g-find")
        g.fill("#s-q", "music")
        g.wait_for_selector("#s-hits a")
        g.keyboard.press("Enter")
        g.wait_for_url("**/docs/d1/music*")
        ok("a guide opens from a guide", not g.evaluate(is_open) and "Music" in g.inner_text("h1"))

        # ---- every address in the index leads somewhere
        with open(os.path.join(ROOT, "docs", "search.json"), encoding="utf-8") as f:
            index = json.load(f)
        bad = []
        for e in index:
            path, _, frag = os.path.normpath("docs/" + e["u"].split("#")[0]), "", e["u"].partition("#")[2]
            f = os.path.join(ROOT, path)
            f = f + ".html" if os.path.exists(f + ".html") else os.path.join(f, "index.html")
            if not os.path.exists(f):
                bad.append(e["u"])
                continue
            with open(f, encoding="utf-8") as h:
                text = h.read()
            if 'name="robots" content="noindex"' in text:
                bad.append(e["u"] + " is noindex")
            bad += ["%s#%s" % (e["u"], s[0]) for s in e["s"] + [[frag, 0, 0]] if s[0] and "=" not in s[0] and 'id="%s"' % s[0] not in text]
        ok("every address in the index leads somewhere", not bad, bad[:5])
        ok("every feature is in it", sum(e.get("y") == "feature" for e in index) == cards)

        # ---- without script
        g = page("d2-features", 360, 780, java_script_enabled=False)
        ok("without script all cards are there", g.locator(".f-card:visible").count() == cards)
        ok("and no button that does nothing", not g.locator(".f-bar").is_visible() and not g.locator(".find").is_visible())
        shot(g, "features-noscript")

        # ---- sizes and themes
        for path in ("d2-features", "", "d2", "docs/", "docs/d2/people", "d1-parts"):
            for w, h in ((360, 780), (390, 844), (768, 1000), (821, 900), (900, 900), (1080, 900), (1440, 900)):
                g = page(path, w, h)
                over = g.evaluate("() => document.documentElement.scrollWidth - innerWidth")
                r = g.evaluate("""() => { const v = [...document.querySelectorAll('.nav-in > *, .menu a')].filter(e => e.offsetWidth && getComputedStyle(e).display !== 'none' && !e.matches('.menu')).map(e => [e.className || e.textContent, e.getBoundingClientRect()]);
                  const bad = []; for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) { const a = v[i][1], b = v[j][1]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(v[i][0] + ' / ' + v[j][0]); }
                  for (const [n, x] of v) if (x.right > innerWidth || x.height > 60) bad.push(n); return bad; }""")
                ok("%s at %d: nothing beside the page, nothing over another in the bar" % (path or "home", w), over <= 0 and not r, (over, r))
        for w, h in ((360, 780), (768, 1000), (1440, 900)):
            for theme in ("dark", "light"):
                g = page("d2-features", w, h, theme)
                shot(g, "features-%d-%s" % (w, theme))
                g.evaluate("() => document.getElementById('g-safety').scrollIntoView()")
                shot(g, "features-%d-%s-safety" % (w, theme))
                g.click(".find")
                g.fill("#s-q", "remote")
                g.wait_for_selector("#s-hits a")
                shot(g, "search-%d-%s" % (w, theme))
        # a card has its size before its picture is there, so nothing jumps
        g = page("d2-features")
        sizes = g.eval_on_selector_all(".f-pic img", "l => l.map(i => [i.width, i.height, i.getAttribute('loading'), !!i.alt])")
        ok("every picture has its place, comes when it is needed, and says what it shows", all(s[0] > 0 and s[1] > 0 and s[2] == "lazy" and s[3] for s in sizes))
        ok("no errors in the console", not errors, errors[:5])
        b.close()
    server.shutdown()
    print("%d failed" % len(FAILED) if FAILED else "all of it works")
    return 1 if FAILED else 0


if __name__ == "__main__":
    sys.exit(main())
