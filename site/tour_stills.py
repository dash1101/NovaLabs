#!/usr/bin/env python3
"""Make the stills of the Phylax D2 tour: pictures of the page's own 3D model, in both themes.

    <python with playwright and Pillow 11.3 or newer> site/tour_stills.py [--chrome PATH] [dark | light]

The tour shows them where the model cannot run (no WebGL, reduced motion) and while it loads. It writes
img/d2/render/{hero,underside,exploded,inside}-*.{avif,webp,jpg}, with -light before the extension for the light theme.
Build the site first; run it again when the model, its looks in js/d2-3d.js or the home screen changes.
"""
import argparse
import functools
import http.server
import io
import os
import threading

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STILLS = {"hero": ("home", False, (900, 1800)), "underside": ("under", False, (800, 1600)),
          "exploded": ("home", True, (800, 1600)), "inside": ("lid", False, (800, 1600))}
QUALITY = {"avif": 62, "webp": 82, "jpg": 86}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chrome")
    ap.add_argument("themes", nargs="*", choices=("dark", "light"), help="default: both")
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
                              **({"executable_path": a.chrome} if a.chrome else {}))
        for theme in a.themes or ("dark", "light"):
            pg = b.new_page(viewport={"width": 1500, "height": 900}, device_scale_factor=2)
            pg.set_default_timeout(180000)           # drawn without a graphics card, a picture can take its time
            # a machine with little memory: the screen shows its still, not wherever the moving picture has got to
            pg.add_init_script("localStorage.setItem('site-theme', '%s'); Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 })" % theme)
            pg.goto("http://127.0.0.1:%d/d2.html" % srv.server_port)
            pg.evaluate("document.querySelector('.stage').scrollIntoView()")
            pg.wait_for_function("document.querySelector('.d3-box').d3", timeout=90000)
            pg.add_style_tag(content="body * { visibility: hidden; } .d3-box, .d3-box .d3-canvas { visibility: visible; } .d3-hint, .d3-call { display: none !important; }"
                                     ".d3-box { position: fixed !important; z-index: 99; left: 0; top: 0; width: 900px !important; height: 600px !important; max-height: none !important; border-radius: 0 !important; }"
                                     ".stage { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }")
            pg.wait_for_timeout(500)
            for name, (view, apart, widths) in STILLS.items():
                pg.evaluate("""async ([view, apart]) => {
                  const v = document.querySelector('.d3-box').d3;
                  v.manual(true);
                  v.show({ view: view, parts: [], call: '', s: 'home' });
                  if (apart) v.apart(true);
                  for (let i = 0; i < 3; i++) { v.settle(); await new Promise(r => setTimeout(r, 200)); }
                  v.settle();
                }""", [view, apart])
                im = Image.open(io.BytesIO(pg.screenshot(clip={"x": 0, "y": 0, "width": 900, "height": 600}))).convert("RGB")
                for w in widths:
                    small = im.resize((w, w * 2 // 3), Image.LANCZOS)
                    for ext in ("avif", "webp", "jpg") if w == widths[1] else ("avif", "webp"):
                        small.save(os.path.join(ROOT, "img", "d2", "render", "%s-%d%s.%s" % (name, w, "-light" if theme == "light" else "", ext)), quality=QUALITY[ext])
            pg.close()
        b.close()
    srv.shutdown()


if __name__ == "__main__":
    main()
