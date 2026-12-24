#!/usr/bin/env python3
"""Make the site's pictures of the Phylax D2 from renders, in the sizes and formats the pages ask for.

    <python with Pillow 11.3 or newer> site/d2_pictures.py dark RENDERS
    <python with Pillow 11.3 or newer> site/d2_pictures.py light RENDERS

RENDERS is a folder with any of these, lossless; light means a render on a light ground:

  hero.png (3:2)   img/d2/render/hero-smoke-*      the top of the home page and of the D2 page
  og.png           img/d2/render/og-smoke-2400.jpg the ground of the two link-preview cards (dark only)
  face.png, face-down.png, face-off.png with face.json (their scale), from the front on a clear ground:
                   d2-sim/face/*-light.webp        the simulator's body: keys up, keys down, radios off (light only)
"""
import argparse
import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RENDER = os.path.join(ROOT, "img", "d2", "render")
QUALITY = {"avif": 62, "webp": 82, "jpg": 86}
# the part of the front view the simulator shows, in mm from the middle of the board: left, top, right, bottom
FACE = (-70, 60, 70, -32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("theme", choices=("dark", "light"))
    ap.add_argument("renders")
    a = ap.parse_args()
    end = "-light" if a.theme == "light" else ""
    have = lambda n: os.path.exists(os.path.join(a.renders, n))
    src = lambda n: Image.open(os.path.join(a.renders, n))
    if have("hero.png"):
        im = src("hero.png").convert("RGB")
        for w, kinds in {900: ("avif", "webp"), 1800: ("avif", "webp", "jpg"), 2700: ("avif", "webp")}.items():
            small = im.resize((w, w * 2 // 3), Image.LANCZOS)
            for ext in kinds:
                small.save(os.path.join(RENDER, "hero-smoke-%d%s.%s" % (w, end, ext)), quality=QUALITY[ext],
                           **({"optimize": True, "progressive": True} if ext == "jpg" else {}))
    if have("og.png") and not end:
        src("og.png").convert("RGB").resize((2400, 1260), Image.LANCZOS).save(os.path.join(RENDER, "og-smoke-2400.jpg"), quality=92, optimize=True)
    if have("face.json") and end:
        with open(os.path.join(a.renders, "face.json"), encoding="utf-8") as f:
            j = json.load(f)
        k, x0, y1 = j["px_per_mm"], j["x_mm"][0], j["y_mm"][1]
        box = tuple(round(v * k) for v in (FACE[0] - x0, y1 - FACE[1], FACE[2] - x0, y1 - FACE[3]))
        for n in ("face", "face-down", "face-off"):
            src(n + ".png").convert("RGBA").crop(box).resize((2800, 1840), Image.LANCZOS).save(
                os.path.join(ROOT, "d2-sim", "face", n + "-light.webp"), quality=84, alpha_quality=90, method=6)


if __name__ == "__main__":
    main()
