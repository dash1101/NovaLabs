#!/usr/bin/env python3
"""The Phylax D1's D-pad shell on the simulator page: its pictures, and where things are on it.

    python3 site/d1_shell.py RENDERS FRONT.JSON     make the pictures and the positions
    python3 site/d1_shell.py --check                the page and its pictures still agree

RENDERS is a folder with front.png, 34.png, p-up, p-down, p-left, p-right, p-ok and p-round.png, as the
shell's render script writes them; FRONT.JSON is what its CAD script writes: the screen and every button in
millimetres. The front picture has no perspective, so a place on the shell is a plain percentage of the
picture. Those go into phylax.css between two marker lines, and nobody types them in by hand.
Needs Pillow with AVIF, except for --check.
"""

import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "img", "d1", "shell")
DATA = os.path.join(HERE, "data", "d1-shell.json")
CSS = os.path.join(ROOT, "phylax.css")
START, END = "/* d1-shell: written by site/d1_shell.py */", "/* d1-shell: end */"

VIEW = (-30.0, -58.5, 30.0, 111.0)              # what front.png shows, in mm
PAD_CROP = (-15.5, -15.0, 15.5, 16.0)           # what the p-*.png show
ROUND_CROP = (-23.0, -35.0, 23.0, -17.0)
STATES = ("up", "down", "left", "right", "ok")


def pct(x0, y0, x1, y1):
    """A box on the shell as left, top, width, height, in percent of the picture."""
    w, h = VIEW[2] - VIEW[0], VIEW[3] - VIEW[1]
    v = ((x0 - VIEW[0]) / w, (VIEW[3] - y1) / h, (x1 - x0) / w, (y1 - y0) / h)
    return "left: %.3f%%; top: %.3f%%; width: %.3f%%; height: %.3f%%" % tuple(100 * n for n in v)


def boxes(f):
    """What a finger may hit: larger than the button where there is room, and never on another one."""
    s, p, o = f["screen"], f["pad"], f["ok"]
    cx, cy, half, arm = p["x"] + p["w"] / 2, p["y"] + p["h"] / 2, p["w"] / 2, p["arm"] / 2 + 0.6
    inner, out = o["w"] / 2 + 0.7, half + 2.2
    b = {
        "screen": (s["x"], s["y"], s["x"] + s["w"], s["y"] + s["h"]),
        "up": (cx - arm, cy + inner, cx + arm, cy + out), "down": (cx - arm, cy - out, cx + arm, cy - inner),
        "left": (cx - out, cy - arm, cx - inner, cy + arm), "right": (cx + inner, cy - arm, cx + out, cy + arm),
        "ok": (cx - inner, cy - inner, cx + inner, cy + inner),
    }
    for n in ("back", "home"):
        r = f[n]
        b[n] = (r["x"] - 1.6, r["y"] - 1.6, r["x"] + r["w"] + 1.6, r["y"] + r["h"] + 1.6)
    return b


def css(f):
    b = boxes(f)
    lines = [START, ".sh { aspect-ratio: %g / %g; }" % (VIEW[2] - VIEW[0], VIEW[3] - VIEW[1])]
    lines += [".sh-%s { %s; }" % (n, pct(*b[n])) for n in ("screen", "up", "down", "left", "right", "ok", "back", "home")]
    lines.append(".sh-press { %s; }" % pct(*PAD_CROP))
    mid = (ROUND_CROP[0] + ROUND_CROP[2]) / 2
    lines.append(".sh-press-back { %s; }" % pct(ROUND_CROP[0], ROUND_CROP[1], mid, ROUND_CROP[3]))
    lines.append(".sh-press-home { %s; }" % pct(mid, ROUND_CROP[1], ROUND_CROP[2], ROUND_CROP[3]))
    return "\n".join(lines + [END])


def make(renders, front):
    from PIL import Image
    os.makedirs(OUT, exist_ok=True)

    def save(im, name, q=82, avif=True):
        im.save(os.path.join(OUT, name + ".webp"), quality=q, method=6, alpha_quality=95)
        if avif:
            im.save(os.path.join(OUT, name + ".avif"), quality=q - 14, speed=3)

    def wide(im, w):
        return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)

    im = Image.open(os.path.join(renders, "front.png")).convert("RGBA")
    for w in (480, 800, 1200):
        save(wide(im, w), "front-%d" % w)
    side = 360
    strip = Image.new("RGB", (side * len(STATES), side))
    for i, n in enumerate(STATES):
        strip.paste(Image.open(os.path.join(renders, "p-%s.png" % n)).convert("RGB").resize((side, side), Image.LANCZOS), (i * side, 0))
    save(strip, "pressed-pad", avif=False)
    save(wide(Image.open(os.path.join(renders, "p-round.png")).convert("RGB"), 540), "pressed-round", avif=False)
    im = Image.open(os.path.join(renders, "34.png")).convert("RGBA")
    x0, y0, x1, y1 = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    m = 24
    im = im.crop((max(0, x0 - m), max(0, y0 - m), min(im.width, x1 + m), min(im.height, y1 + m)))
    for w in (360, 720):
        save(wide(im, w), "side-%d" % w)
    print("side-720 is %d x %d" % wide(im, 720).size)
    f = json.load(open(front))
    with open(DATA, "w") as fh:
        json.dump({k: f[k] for k in ("body", "deep", "screen", "pad", "ok", "back", "home")}, fh, indent=1)
        fh.write("\n")
    text = open(CSS).read()
    block = css(f)
    if START in text:
        text = text[:text.index(START)] + block + text[text.index(END) + len(END):]
    else:
        sys.exit("phylax.css has no line '%s'" % START)
    open(CSS, "w").write(text)
    for n in sorted(os.listdir(OUT)):
        print("  %-24s %6d bytes" % (n, os.path.getsize(os.path.join(OUT, n))))


def check():
    f, bad = json.load(open(DATA)), []
    if css(f) not in open(CSS).read():
        bad.append("phylax.css does not have the positions d1-shell.json gives")
    b = boxes(f)
    names = [n for n in b if n != "screen"]
    for i, n in enumerate(names):
        w, h = b[n][2] - b[n][0], b[n][3] - b[n][1]
        # On a phone 360 across the picture is 60 mm in 312 pixels: 40 pixels are 7.7 mm.
        if min(w, h) < 7.7:
            bad.append("%s is %.1f x %.1f mm: too small for a finger" % (n, w, h))
        for m in names[i + 1:]:
            if min(b[n][2], b[m][2]) - max(b[n][0], b[m][0]) > 0.01 and min(b[n][3], b[m][3]) - max(b[n][1], b[m][1]) > 0.01:
                bad.append("%s and %s overlap" % (n, m))
    page = open(os.path.join(HERE, "pages", "d1-sim.html")).read() + open(CSS).read()
    for n in re.findall(r"img/d1/shell/([\w-]+\.\w+)", page):
        if not os.path.exists(os.path.join(OUT, n)):
            bad.append("no picture %s" % n)
    for line in bad:
        print("  " + line)
    print("d1_shell: %s" % ("%d faults" % len(bad) if bad else "ok"))
    return 1 if bad else 0


if __name__ == "__main__":
    if sys.argv[1:] == ["--check"]:
        sys.exit(check())
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    make(sys.argv[1], sys.argv[2])
