#!/usr/bin/env python3
"""Make the site's lockup and icons from the profile picture, img/brand/profile-v2.svg.

    <python with playwright> site/brand_icons.py [--chrome PATH]

The lockup is the profile picture without its ground: the big slanted P with its red spark,
"hylax" set smaller under the spark beside the P's stem, and the three bars under the whole word.
It writes:

  img/brand/lockup-v2.svg         the lockup on a transparent ground, cropped to its painted bounds
                                  (the nav)
  img/brand/lockup-v2-dark.svg    the same with near-black letters, for light grounds (the nav in the light theme)
  logo.svg                        the lockup centred on a transparent square
  favicon.svg                     the lockup on the near-black charcoal tile
  img/brand/apple-touch-icon.png  180 px: the profile picture itself, the lockup on the charcoal ground

The painted bounds come from Chromium (getBBox over the skewed group), so nothing here re-implements
the outlines. Run it again after profile-v2.svg changes.
"""
import argparse
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BRAND = os.path.join(ROOT, "img", "brand")

HEAD = '<svg viewBox="%s" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Phylax">\n'
TILE = ('<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1a1c"/>'
        '<stop offset="1" stop-color="#0e0e10"/></linearGradient></defs>\n'
        '<rect x="8" y="8" width="240" height="240" rx="52" fill="url(#t)"/>\n'
        '<rect x="9" y="9" width="238" height="238" rx="51" fill="none" stroke="#2c2b2f" stroke-width="2"/>\n')
NOTE = ("the Phylax lockup v2: the P of Bricolage Grotesque 700, outlined and slanted 13 degrees, with its red "
        "spark; \"hylax\" set smaller under the spark; the three bars, light to deep, under the whole word")


def f2(v):
    s = "%.2f" % v
    s = s.rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chrome", default=os.environ.get("CHROMIUM"))
    a = ap.parse_args()
    src = open(os.path.join(BRAND, "profile-v2.svg"), encoding="utf-8").read()
    m = re.search(r'<rect width="1080" height="1080" fill="url\(#bg\)"/>\s*(.*)</svg>', src, re.S)
    if not m:
        raise SystemExit("profile-v2.svg: the ground rect is not where it was; update brand_icons.py")
    body = m.group(1).strip()

    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        kw = {"executable_path": a.chrome} if a.chrome else {}
        b = p.chromium.launch(**kw)
        pg = b.new_page(viewport={"width": 1080, "height": 1080})
        pg.set_content('<svg id="s" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">'
                       '<g id="g">%s</g></svg>' % body)
        bb = pg.evaluate("(() => { const r = document.getElementById('g').getBBox(); return [r.x, r.y, r.width, r.height]; })()")
        x, y, w, h = bb
        pad = 0.02 * h
        x, y, w, h = x - pad, y - pad, w + 2 * pad, h + 2 * pad
        lockup = (HEAD % ("%s %s %s %s" % (f2(x), f2(y), f2(w), f2(h))) + "<!-- %s, on a transparent ground -->\n" % NOTE
                  + body + "\n</svg>\n")
        with open(os.path.join(BRAND, "lockup-v2.svg"), "w", encoding="utf-8") as fh:
            fh.write(lockup)
        with open(os.path.join(BRAND, "lockup-v2-dark.svg"), "w", encoding="utf-8") as fh:
            fh.write(lockup.replace('fill="#ffffff"', 'fill="#0b0c0f"').replace("on a transparent ground", "on a transparent ground, for light grounds"))

        def placed(size, cx=128, cy=128):
            k = size / max(w, h)
            return '<g transform="translate(%s %s) scale(%s)">%s</g>' % (
                f2(cx - (x + w / 2) * k), f2(cy - (y + h / 2) * k), "%.5f" % k, body)
        with open(os.path.join(ROOT, "logo.svg"), "w", encoding="utf-8") as fh:
            fh.write(HEAD % "0 0 256 256" + "<!-- %s, on a transparent ground -->\n" % NOTE + placed(236) + "\n</svg>\n")
        with open(os.path.join(ROOT, "favicon.svg"), "w", encoding="utf-8") as fh:
            fh.write(HEAD % "0 0 256 256" + "<!-- %s, on a near-black charcoal tile -->\n" % NOTE + TILE + placed(196)
                     + "\n</svg>\n")
        pg.set_viewport_size({"width": 180, "height": 180})
        pg.set_content('<html><body style="margin:0;background:#0b0b0d"><img src="data:image/svg+xml;base64,%s" '
                       'width="180" height="180" style="display:block"></body></html>'
                       % __import__("base64").b64encode(src.encode()).decode())
        pg.wait_for_timeout(200)
        pg.screenshot(path=os.path.join(BRAND, "apple-touch-icon.png"))
        b.close()
    print("img/brand/lockup-v2.svg %s x %s (aspect %.3f), logo.svg, favicon.svg, img/brand/apple-touch-icon.png"
          % (f2(w), f2(h), w / h))


if __name__ == "__main__":
    main()
