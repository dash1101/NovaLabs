#!/usr/bin/env python3
"""The small cat, in a real browser: where he stands, what he costs, and that he is never in the way.

    <a Python with playwright> site/test_cat.py [--long]

It works on the built site, so run python3 site/build.py first. Set CHROMIUM to use a browser of your own. The clock of
the pages is the test's own, so minutes of his day take seconds; --long lets him live on more pages for longer.
"""
import argparse
import functools
import glob
import http.server
import os
import threading

from test_search import FAILED, Files, ROOT, ok

# The test looks over his shoulder: his head is wrapped before the page gets it. Nothing of this is on the site.
WATCH = """(() => { let e; window.steps = 0; window.bad = []; window.modes = {};
  Object.defineProperty(window, 'CatEngine', { configurable: true, get: () => e, set(v) { const C = v.Cat;
    v.Cat = function (o) { const c = window.he = new C(o), step = c.step; window.art = o.art;
      c.step = function (t, w) { const r = step.call(c, t, w); window.steps++; modes[r.state] = 1; if (window.check) check(r); return r; };
      return c; };
    e = v; } }); })()"""
# Every step: does the picture he is drawn with stand in front of a line of text, or of a place that has to stay clear?
CHECK = """() => {
  let lines = [], never = [], y = -1, h = -1;
  function read() { lines = []; never = []; y = scrollY; h = document.documentElement.scrollHeight;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; n = w.nextNode();) { const p = n.parentElement;
      if (!n.data.trim() || !p.checkVisibility() || p.closest('script,style,template,.nav,.menu,.g-side,.f-bar,.skip,dialog')) continue;
      const g = document.createRange(); g.selectNodeContents(n);
      for (const r of g.getClientRects()) if (r.width > 1 && r.bottom > 0 && r.top < innerHeight) lines.push([r.left + scrollX, r.top + scrollY, r.right + scrollX, r.bottom + scrollY, n.data.trim().slice(0, 40)]); }
    for (const q of document.querySelectorAll('.fcc-note,figcaption,.warn,form,.stage-wrap')) { const r = q.getBoundingClientRect(); if (r.height) never.push([r.left + scrollX, r.top + scrollY, r.right + scrollX, r.bottom + scrollY, q.className]); } }
  window.reread = read;
  window.check = (r, again) => { if (!r.visible) return;
    if (y !== scrollY || h !== document.documentElement.scrollHeight) read();
    const f = art.frames[r.frame], s = 1.5, a = r.x - f.ax * s, b = a + f.w * s, t = r.y - f.ay * s + 4, u = Math.min(r.y, t + f.h * s) - 1;
    const hit = l => l.find(q => q[0] < b - 2 && q[2] > a + 2 && q[1] + 3 < u && q[3] - 3 > t);
    const n = r.veiled ? null : hit(never), l = /rest|walk|wait/.test(r.mode) && !r.veiled ? hit(lines) : null;
    if ((n || l) && !again) { read(); return check(r, true); }      // it may have been read while a card was still rising
    if (n || l || window.he.id === 'floor') bad.push([r.mode, r.frame, Math.round(r.x), Math.round(r.y), (n || l || [0, 0, 0, 0, 'floor'])[4]]); };
}"""
SHOWN = "() => { const c = document.querySelector('.cat canvas'); return !!c && c.style.visibility === 'visible' && c.style.opacity !== '0' }"


def main():
    from playwright.sync_api import sync_playwright
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--long", action="store_true")
    ap.add_argument("--quick", action="store_true", help="leave out the walk over the pages")
    a = ap.parse_args()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Files, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:%d/" % server.server_port

    with sync_playwright() as p:
        b = p.chromium.launch(**({"executable_path": os.environ["CHROMIUM"]} if os.environ.get("CHROMIUM") else {}))
        errors, asked = [], []

        def page(path, w=1440, h=900, own_clock=True, init=None, **more):
            c = b.new_context(viewport={"width": w, "height": h}, **more)
            c.add_init_script(WATCH)
            if init:
                c.add_init_script(init)
            g = c.new_page()
            g.on("console", lambda m: errors.append("%s: %s" % (path, m.text)) if m.type == "error" and "api.phylaxlabs.app" not in m.text and "ERR_FAILED" not in m.text else None)
            g.on("pageerror", lambda e: errors.append("%s: %s" % (path, e)) if "Transition was skipped" not in str(e) else None)       # the browser, when a page is left early
            g.on("request", lambda r: asked.append((r.method, r.url, r.post_data or "")))
            if own_clock:                               # with a clock that is run by hand, the 3D view would draw for hours
                g.clock.install()
                g.route("**/js/d2-3d*", lambda r: r.abort())
            g.goto(url + path)
            return g

        def pass_time(g, ms, step=1000):
            while ms > 0:
                g.clock.run_for(min(step, ms))
                ms -= step

        def wait_for_him(g, seconds=30):
            for i in range(seconds * 2):
                g.clock.run_for(500)
                g.wait_for_timeout(15)
                if g.evaluate(SHOWN):
                    return True
            return False

        # ---- where he is, and where he never is ----
        phone = {"w": 390, "h": 844, "device_scale_factor": 2, "is_mobile": True, "has_touch": True}
        guides = sorted(f[len(ROOT) + 1:-5] for f in glob.glob(ROOT + "/docs/d[12]/*.html") if not f.endswith(("index.html", "bom.html")))
        pages = ["", "d1", "d2", "d1-features", "d2-features", "docs/", "docs/d1/", "docs/d2/"] + (guides if a.long else guides[::9])
        met, modes = {}, set()
        for path in pages if not a.quick else []:
            for name, size in (("desktop", {}), ("tablet", {"w": 820, "h": 1100}), ("phone", phone)):
                if name == "tablet" and path in guides:
                    continue
                g = page(path, **size)
                g.wait_for_load_state("load")
                for i in range(20):
                    g.clock.run_for(500)
                    g.wait_for_timeout(15)
                    if g.evaluate("!!window.he"):
                        break
                g.evaluate(CHECK)
                height, y, n, seen = g.evaluate("document.documentElement.scrollHeight"), 0, 0, 0
                stops = (28 if a.long else 16) if name == "phone" else 14 if a.long else 7
                w, h = size.get("w", 1440), size.get("h", 900)
                while n < stops and y <= height - h + 1:
                    g.evaluate("y => { window.reread && reread(); scrollTo({ top: y, behavior: 'instant' }) }", y)
                    g.wait_for_timeout(40)
                    if name == "phone":
                        for q in range(12 if n == 0 else 6):
                            pass_time(g, 5000, 5000)
                            seen += g.evaluate(SHOWN)
                    else:
                        for q in range(10 if a.long else 5):           # the pointer goes here and there, and rests
                            g.mouse.move(w * ((q * 37 + n * 13) % 97) / 97, 80 + (h - 90) * ((q * 53 + n * 29) % 89) / 89, steps=3)
                            pass_time(g, 5200 if q % 3 else 1400)
                            seen += g.evaluate(SHOWN)
                    y, n = y + max(h * .8, (height - h) / stops), n + 1
                bad = g.evaluate("bad")
                ok("%s on %s: he never stands in front of words, a notice or a picture's line" % (path or "home", name), not bad, (len(bad), bad[:4]))
                over = g.evaluate("document.documentElement.scrollWidth") - w
                ok("%s on %s: the page is no wider for him" % (path or "home", name), over <= 0, over)
                met[path or "home", name] = seen
                modes |= set(g.evaluate("Object.keys(modes)"))
                g.context.close()
        if not a.quick:
            lonely = [k for k, v in met.items() if not v]
            print("    seen:", ", ".join("%s %s %d" % (k[0], k[1], v) for k, v in met.items()))
            ok("he was seen on every kind of page", len(lonely) <= len(met) // 5, lonely)
            ok("he walks, jumps, washes and lies down there", {"walk", "leap", "wash", "loaf"} <= modes, sorted(modes))

        # ---- the pages without him ----
        for path in ("d1-sim", "d2-sim/", "d1-parts", "want", "privacy", "terms", "donate", "compare", "docs/d1/bom"):
            del asked[:]
            g = page(path)
            g.wait_for_load_state("load")
            pass_time(g, 9000)
            g.wait_for_timeout(150)
            ok("%s: he is not there and not even fetched" % path, not any("cat-art" in u for m, u, d in asked) and not g.query_selector(".cat"))
            g.context.close()

        # ---- the switch, what is stored, what is sent ----
        STORE = "() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie])"
        g = page("")
        del asked[:]
        ok("he comes by himself", wait_for_him(g))
        g.mouse.move(500, 500)
        pass_time(g, 20000)
        ok("nothing is stored before somebody uses the switch", g.evaluate(STORE) == '[[],[],""]', g.evaluate(STORE))
        sw = g.locator(".cat-switch")
        ok("the switch says he is on", sw.inner_text() == "Cat: on")
        g.locator(".foot-links a").last.focus()
        g.keyboard.press("Tab")
        ok("the Tab key reaches the switch, and it shows", g.evaluate("() => document.activeElement.className.indexOf('cat-switch') === 0 && getComputedStyle(document.activeElement).outlineStyle !== 'none'"))
        g.keyboard.press("Space")
        ok("Space turns him off, and he is gone at once", sw.inner_text() == "Cat: off" and not g.query_selector(".cat"))
        ok("one key is stored: cat = off", g.evaluate(STORE) == '[[["cat","off"]],[],""]', g.evaluate(STORE))
        n = g.evaluate("steps")
        g.mouse.move(200, 300)
        pass_time(g, 20000)
        ok("off means no work at all", g.evaluate("steps") == n)
        del asked[:]
        g.goto(url + "d1")
        pass_time(g, 9000)
        g.wait_for_timeout(100)
        ok("the next page knows, and does not fetch him", g.locator(".cat-switch").inner_text() == "Cat: off" and not any("cat-art" in u for m, u, d in asked))
        g.locator(".cat-switch").focus()
        g.keyboard.press("Enter")
        g.wait_for_timeout(300)
        ok("Enter brings him back, and nothing is left stored", g.locator(".cat-switch").inner_text() == "Cat: on" and g.evaluate(STORE) == '[[],[],""]' and wait_for_him(g), g.evaluate(STORE))
        out = [(m, u, d) for m, u, d in asked if not u.startswith(url) or m != "GET" or "cat=" in u or "=off" in u]
        ok("nothing about him is sent anywhere", not out, out[:3])
        g.context.close()
        g = page("privacy")
        g.locator(".cat-switch").click()
        ok("the switch works on the privacy page too", g.locator(".cat-switch").inner_text() == "Cat: off" and g.evaluate("localStorage.getItem('cat')") == "off")
        g.context.close()
        g = page("", init="Object.defineProperty(window, 'localStorage', { get() { throw new Error('no') } })")
        g.locator(".cat-switch").click()
        ok("with storage blocked the switch still works", g.locator(".cat-switch").inner_text() == "Cat: off")
        g.context.close()
        g = page("", own_clock=False, java_script_enabled=False)
        ok("without JavaScript there is no dead switch", not g.locator(".cat-switch").is_visible())
        g.context.close()

        # ---- less motion ----
        g = page("", reduced_motion="reduce")
        ok("less motion: he is there", wait_for_him(g))
        first = g.evaluate("[he.x, he.y, he.frame, steps]")
        g.mouse.move(300, 300), g.mouse.move(900, 700, steps=5)
        pass_time(g, 60000, 5000)
        ok("less motion: asleep, and he does not move or work", g.evaluate("[he.x, he.y, he.frame, steps]") == first and first[2] == "sleep0" and first[3] == 0, first)
        g.context.close()

        # ---- never in the way ----
        g = page("")
        wait_for_him(g)
        hold = """sel => { const r = document.querySelector(sel).getBoundingClientRect(), c = document.querySelector('.cat canvas');
          c.style.transform = `translate(${r.left + scrollX + r.width / 2 - c.offsetWidth / 2}px,${r.top + scrollY + r.height / 2 - c.offsetHeight / 2}px)`; c.style.clipPath = ''; return [r.left + r.width / 2, r.top + r.height / 2] }"""
        x, y = g.evaluate(hold, ".lede")
        ok("a click at his place reaches what is under him", g.evaluate("([x, y]) => !document.elementFromPoint(x, y).closest('.cat')", [x, y]))
        line = g.evaluate("() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.lede')); const q = r.getClientRects()[1]; return q.top + q.height / 2 }")
        g.mouse.move(x - 120, line), g.mouse.down(), g.mouse.move(x + 120, line, steps=6), g.mouse.up()
        ok("text is selected straight through him", len(g.evaluate("String(getSelection())")) > 15, g.evaluate("String(getSelection())"))
        g.mouse.click(5, 400)
        x, y = g.evaluate(hold, ".actions .btn-ghost")
        g.mouse.click(x, y)
        for i in range(50):
            if g.url.rstrip("/").endswith("/d"):
                break
            g.wait_for_timeout(100)
        ok("a button under him works", g.url.rstrip("/").endswith("/d"), g.url)
        g.context.close()
        g = page("", **phone)
        wait_for_him(g, 60)
        g.click(".nav-toggle")
        ok("the menu is above him", g.evaluate("() => +getComputedStyle(document.querySelector('.nav')).zIndex > +getComputedStyle(document.querySelector('.cat')).zIndex") and g.locator(".menu a").first.is_visible())
        ok("screen readers do not hear of him", g.get_attribute(".cat", "aria-hidden") == "true")
        g.context.close()

        # ---- from one guide to the next without a new page ----
        g = page("docs/d1/wiring")
        wait_for_him(g)
        g.locator(".g-menu a", has_text="Something is wrong").click()
        g.wait_for_function("location.pathname.endsWith('/fix')")
        g.wait_for_timeout(100)
        ok("another guide: he finds a place there", wait_for_him(g))
        g.locator(".g-menu a", has_text="Parts and prices").click()
        g.wait_for_function("location.pathname.endsWith('/bom')")
        g.wait_for_timeout(100)
        ok("the guide with the prices: he stays away", not wait_for_him(g, 15))
        g.context.close()

        # ---- a pointer that rests right above an edge, also a narrow one ----
        g = page("")
        wait_for_him(g)
        still = g.evaluate("""() => { const E = CatEngine, out = [];
          for (let wide = 0; wide <= 220; wide += 4) for (const at of [.1, .5, .9]) {
            const c = new E.Cat({ art: CAT_ART, scale: 1.5, seed: 5 + wide, own: false }), x0 = 100, x1 = x0 + 2 * E.FOOT * 1.5 + wide, lo = x0 + E.FOOT * 1.5;
            const w = { bounds: { x: 0, y: 0, w: 900, h: 700 }, ledges: [{ id: 'a', x0, x1, y: 400, ox: x0 }, { id: 'b', x0: 330, x1: 700, y: 500, ox: 330 }], quiet: [], hidden: false, calm: false };
            let t = 0; const run = ms => { for (const z = t + ms; t < z;) { const v = c.step(t, w); t += Math.max(4, Math.min(50, v.next === null ? 50 : v.next)); } };
            run(3000); c.pointer(600, 480, t); run(5000); c.pointer(lo + wide * at, 380, t); run(9000);
            if (c.mode !== 'rest' || c.id !== 'a') out.push([wide, at, c.mode, Math.round(c.x)]); }
          return out; }""")
        ok("with the pointer at rest he comes to rest, on edges of every width", not still, (len(still), still[:6]))
        g.context.close()

        # ---- what he costs ----
        g = page("", own_clock=False, init="new PerformanceObserver(l => { if (window.CatEngine) window.cls = (window.cls || 0) + l.getEntries().reduce((a, e) => a + e.value, 0) }).observe({ type: 'layout-shift', buffered: true })")
        g.wait_for_function("window.he && he.visible", timeout=20000)
        g.wait_for_timeout(1500)
        t = g.evaluate("""() => { const e = performance.getEntriesByType('navigation')[0], c = performance.getEntriesByType('resource').find(r => r.name.includes('cat-art')); return [e.loadEventEnd, c.startTime] }""")
        ok("he is fetched after the page is ready", t[1] >= t[0] > 0, t)
        ok("nothing on the page moved for him", not g.evaluate("window.cls || 0"), g.evaluate("window.cls || 0"))
        g.context.close()
        g = page("")
        wait_for_him(g)
        for i in range(120):
            pass_time(g, 5000, 5000)
            if g.evaluate("he.phase === 'sleep' && !he.anim && he.breaths >= 6"):
                break
        pass_time(g, 5000, 5000)
        n = g.evaluate("[steps, he.phase]")
        pass_time(g, 60000, 5000)
        ok("asleep he does nothing: no step in a minute", n[1] == "sleep" and g.evaluate("steps") == n[0], (n, g.evaluate("steps")))
        g.mouse.move(100, 100), g.mouse.move(1300, 700, steps=4)
        pass_time(g, 3000)
        ok("and the pointer wakes him", g.evaluate("steps") > n[0])
        g.evaluate("() => { Object.defineProperty(document, 'hidden', { get: () => window.away, configurable: true }); window.away = true; document.dispatchEvent(new Event('visibilitychange')) }")
        n = g.evaluate("steps")
        pass_time(g, 60000, 5000)
        ok("in a hidden tab he does nothing", g.evaluate("steps") == n)
        g.evaluate("() => { window.away = false; document.dispatchEvent(new Event('visibilitychange')) }")
        g.mouse.move(400, 500, steps=3)
        pass_time(g, 5000)
        ok("and goes on when it is back", g.evaluate("steps") > n)
        g.context.close()

        # ---- his pixels ----
        for ratio, whole in ((1, 0), (2, 3), (3, 0), (2.625, 4)):
            g = page("", device_scale_factor=ratio)
            wait_for_him(g)
            r = g.evaluate("""n => { const c = document.querySelector('.cat canvas'), m = new DOMMatrix(getComputedStyle(c).transform), W = c.width, H = c.height,
              d = new Uint32Array(c.getContext('2d').getImageData(0, 0, W, H).data.buffer), q = devicePixelRatio, off = v => Math.abs(v * q - Math.round(v * q));
              let odd = 0, any = 0; if (n) for (let y = 0; y + n <= H; y += n) for (let x = 0; x + n <= W; x += n) for (let i = 0; i < n * n; i++) { const v = d[(y + i % n) * W + x + (i / n | 0)]; if (v) any = 1; if (v !== d[y * W + x]) odd++; }
              return [odd, any, off(m.e) < .02 && off(m.f) < .02, Math.abs(c.offsetWidth * q - W) <= q] }""", whole)
            ok("screen with %s pixels: %s" % (ratio, "each of his is %d by %d, sharp" % (whole, whole) if whole else "on whole pixels of the screen"), r[2] and r[3] and (not whole or (r[1] and not r[0])), r)
            g.context.close()

        ok("no errors on any page", not errors, errors[:5])
        b.close()
    print("\n%s" % ("%d FAILED: %s" % (len(FAILED), "; ".join(FAILED)) if FAILED else "all works"))
    return 1 if FAILED else 0


if __name__ == "__main__":
    raise SystemExit(main())
