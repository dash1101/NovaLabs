#!/usr/bin/env python3
"""Make the light theme's pictures of the Phylax D2 in the sizes and formats of the dark ones.

    <python with Pillow 11.3 or newer> site/light_pictures.py RENDERS [--screen PNG]

RENDERS is a folder with hero.png (3:2), wide.png (16:9) and, from the front on a clear ground,
face.png, face-down.png and face-off.png with face.json (their scale). It writes, beside the dark files:

  img/d2/render/hero-smoke-*-light.*   the top of the D2 page
  img/d2/render/antennas-*-light.*     the home page (wide.png, cut to 3:2)
  d2-sim/face/*-light.webp             the simulator's body: keys up, keys down, radios off
  img/d2/screens/home-light.webp       the 3D model's screen, with --screen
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


def widths(im, name, sizes):
    for w, kinds in sizes.items():
        with Image.open(os.path.join(RENDER, "%s-%d.%s" % (name, w, kinds[0]))) as dark:
            small = im.resize(dark.size, Image.LANCZOS)
        for ext in kinds:
            small.save(os.path.join(RENDER, "%s-%d-light.%s" % (name, w, ext)), quality=QUALITY[ext],
                       **({"optimize": True, "progressive": True} if ext == "jpg" else {}))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("renders")
    ap.add_argument("--screen")
    a = ap.parse_args()
    src = lambda n: Image.open(os.path.join(a.renders, n))
    widths(src("hero.png").convert("RGB"), "hero-smoke",
           {900: ("avif", "webp"), 1800: ("avif", "webp", "jpg"), 2700: ("avif", "webp")})
    wide = src("wide.png").convert("RGB")
    w = wide.height * 3 // 2
    left = round((wide.width - w) * .3)              # the device stands left of the middle
    widths(wide.crop((left, 0, left + w, wide.height)), "antennas",
           {800: ("avif", "webp"), 1280: ("avif", "webp", "jpg"), 1920: ("avif", "webp")})
    with open(os.path.join(a.renders, "face.json"), encoding="utf-8") as f:
        j = json.load(f)
    k, x0, y1 = j["px_per_mm"], j["x_mm"][0], j["y_mm"][1]
    box = tuple(round(v * k) for v in (FACE[0] - x0, y1 - FACE[1], FACE[2] - x0, y1 - FACE[3]))
    for n in ("face", "face-down", "face-off"):
        src(n + ".png").convert("RGBA").crop(box).resize((2800, 1840), Image.LANCZOS).save(
            os.path.join(ROOT, "d2-sim", "face", n + "-light.webp"), quality=84, alpha_quality=90, method=6)
    if a.screen:
        with Image.open(os.path.join(ROOT, "img", "d2", "screens", "home.webp")) as dark:
            size = dark.size
        Image.open(a.screen).convert("RGB").resize(size, Image.LANCZOS).save(
            os.path.join(ROOT, "img", "d2", "screens", "home-light.webp"), quality=88, method=6)


if __name__ == "__main__":
    main()
