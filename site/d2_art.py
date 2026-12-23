#!/usr/bin/env python3
"""Draw the app icons of the summary tiles in site/pages/d2.html (the <!-- d2-ico-NN --> markers).

    python3 site/d2_art.py                 use nd_art.py from ../hardware/phylax-d2/promo
    python3 site/d2_art.py --art DIR       use nd_art.py from DIR

nd_art.py has the tile, its colors and most of the glyphs; the ones it lacks are here. Rebuild with
site/build.py afterwards. The screens of the tour are not drawn: site/d2_screens.py takes them from the
interface itself.
"""
import argparse
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PAGE = os.path.join(HERE, "pages", "d2.html")

# the summary tiles: part number, app colour, glyph
TILES = [("01", "slate", "chip"), ("02", "blue", "screen"), ("03", "cyan", "wifi_bt"), ("04", "cyan", "wifi5"),
         ("05", "violet", "subghz"), ("06", "teal", "lora"), ("07", "magenta", "nfc"), ("08", "rose", "lf"),
         ("09", "green", "gps"), ("10", "amber", "ir"), ("11", "amber", "ibutton"), ("12", "green", "battery"),
         ("13", "amber", "radio_off"), ("14", "blue", "dpad"), ("15", "violet", "file"), ("16", "blue", "store"),
         ("17", "teal", "phone"), ("18", "rose", "mic"),
         # the software: these numbers are only the icons' own, each tile names its chapter
         ("19", "teal", "chat_lock"), ("20", "rose", "wave"), ("21", "green", "map"), ("22", "cyan", "pin"),
         ("23", "blue", "tailnet"), ("24", "slate", "shell"), ("25", "cyan", "globe"), ("26", "amber", "packets"),
         ("27", "violet", "blocks"), ("28", "magenta", "sliders")]

# 03 and 04 share one Wi-Fi fan (centre 7.5,21; radii 8 and 4) in the lower left, with a Bluetooth rune
# or a "5" in the same box at the upper right, so the two tiles differ only in that mark.
WIFI_FAN = ('<path d="M1.84 15.34a8 8 0 0 1 11.31 0M4.67 18.17a4 4 0 0 1 5.66 0"/>'
            '<circle cx="7.5" cy="21" r="1.4" fill="#fff" stroke="none"/>')

EXTRA_GLYPHS = {
    "chip": '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9.5 2.5v3M14.5 2.5v3M9.5 18.5v3M14.5 18.5v3'
            'M2.5 9.5h3M2.5 14.5h3M18.5 9.5h3M18.5 14.5h3"/>',
    "screen": '<rect x="2.5" y="3.5" width="19" height="13.5" rx="2.2"/><path d="M6 7.5h5M6 11h8M9 20.5h6"/>',
    "wifi_bt": WIFI_FAN + '<path d="M16 6L21.5 11.5 18.75 14.25V2.75l2.75 2.75L16 11"/>',
    "wifi5": WIFI_FAN + '<path d="M21.5 3.2h-5.2l-.4 4.4c.7-.5 1.5-.7 2.4-.7a3.1 3.1 0 1 1-2.4 5.1"/>',
    "dpad": '<path d="M9.5 3h5v6.5H21v5h-6.5V21h-5v-6.5H3v-5h6.5z"/><circle cx="12" cy="12" r="1.4" fill="#fff" stroke="none"/>',
    "file": '<path d="M5.5 2.5h8l5 5v14h-13z"/><path d="M13 2.5V8h5.5M9 13h6M9 17h4"/>',
    "store": '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/>'
             '<rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><path d="M17 13.5v7M13.5 17h7"/>',
    "chat": '<path d="M5 3.5h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z"/>'
            '<circle cx="8" cy="10" r="1.3" fill="#fff" stroke="none"/><circle cx="12" cy="10" r="1.3" fill="#fff" stroke="none"/>'
            '<circle cx="16" cy="10" r="1.3" fill="#fff" stroke="none"/>',
    "mic": '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v4M8.5 21.5h7"/>',
    "phone": '<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18h3"/>',
    "chat_lock": '<path d="M5 3.5h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z"/>'
                 '<rect x="8.4" y="9.4" width="7.2" height="4.9" rx="1" fill="#fff" stroke="none"/>'
                 '<path d="M10 9.4V8a2 2 0 0 1 4 0v1.4" stroke-width="1.5"/>',
    "wave": '<path d="M3 10.5v3M6.6 7.5v9M10.2 3.5v17M13.8 8v8M17.4 5.5v13M21 10.5v3"/>',
    "map": '<path d="M9 4L3 6.5v14L9 18l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v14M15 6.5v14"/>',
    "pin": '<path d="M12 21.5c4.6-4.7 7-8.2 7-11.5a7 7 0 0 0-14 0c0 3.3 2.4 6.8 7 11.5z"/>'
           '<path d="M9 9.6a4.2 4.2 0 0 1 6 0"/><circle cx="12" cy="12.3" r="1.3" fill="#fff" stroke="none"/>',
    "tailnet": '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/>'
               '<path d="M10.8 7.3L6.2 15.7M13.2 7.3l4.6 8.4M7.5 18h9"/>',
    "shell": '<rect x="2.5" y="4" width="19" height="16" rx="2.4"/><path d="M6.5 9l3.2 3-3.2 3M12.5 15.5h5"/>',
    "globe": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18"/>',
    "packets": '<path d="M3 20.5h18M5.5 17v-4M9.8 17V9M14.1 17v-6M18.4 17V4"/>',
    "blocks": '<rect x="3" y="14.5" width="6" height="6" rx="1.2"/><rect x="9" y="14.5" width="6" height="6" rx="1.2"/>'
              '<rect x="15" y="14.5" width="6" height="6" rx="1.2"/><rect x="9" y="8.5" width="6" height="6" rx="1.2"/>',
    "sliders": '<path d="M3 7h8.7M17.3 7H21M3 17h3.7M12.3 17H21"/><circle cx="14.5" cy="7" r="2.8"/><circle cx="9.5" cy="17" r="2.8"/>',
}

def load_art(path):
    sys.path.insert(0, os.path.abspath(path))
    try:
        import nd_art
    except ImportError:
        raise SystemExit("nd_art.py not found in %s (pass --art)" % path)
    return nd_art


def icon(A, n, colour, name):
    a, b = A.COLOURS[colour]
    gid = "nd-i-%s" % n
    return ('<svg class="sum-ico" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><defs><linearGradient id="%s" '
            'x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
            '</defs>%s</svg>' % (gid, a, b, A.tile(20, 20, 38, colour, name).replace("url(#nd-g-%s)" % colour, "url(#%s)" % gid)))


def inject(text, marker, content, page=PAGE):
    a, b = "<!-- %s -->" % marker, "<!-- /%s -->" % marker
    if a not in text or b not in text:
        raise SystemExit("%s: markers %s ... %s not found" % (page, a, b))
    return re.sub(re.escape(a) + ".*?" + re.escape(b), lambda m: a + content + b, text, flags=re.S)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--art", default=os.path.join(ROOT, "..", "hardware", "phylax-d2", "promo"),
                    help="the folder holding nd_art.py (default: ../hardware/phylax-d2/promo beside this repository)")
    a = ap.parse_args()
    A = load_art(a.art)
    A.GLYPHS.update(EXTRA_GLYPHS)          # in this process only; nd_art.py is not touched
    with open(PAGE, encoding="utf-8") as f:
        text = f.read()
    new = text
    for n, colour, name in TILES:
        new = inject(new, "d2-ico-%s" % n, icon(A, n, colour, name))
    if new != text:
        with open(PAGE, "w", encoding="utf-8") as f:
            f.write(new)
    print("d2.html", "updated" if new != text else "unchanged")


if __name__ == "__main__":
    main()
