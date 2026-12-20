#!/usr/bin/env python3
"""Write the Nova D2 concept art into site/pages/d2.html.

    python3 site/d2_art.py                 use nd_art.py from ../hardware/nova-d2/promo
    python3 site/d2_art.py --art DIR       use nd_art.py from DIR

nd_art.py draws the D2 and its RPCortex screens for every picture of the device: the promo set,
the D2 page on rpc.novalabs.app and this one. Nothing here redraws the device. This script only
picks screens, adds three screens nd_art does not have (125 kHz, iButton, and a 2.4 GHz Wi-Fi
page for the RM2, built from its own helpers), and fills three marked blocks in the page:

  <!-- d2-hero -->    the opening picture: the device, its screen cycling through a few apps
  <!-- d2-stage -->   the tour's drawing: every screen, the parts inside, the classes js/d2.js moves
  <!-- d2-icons -->   the app icons on the summary tiles

The hero and the stage are two inline SVGs in one document, so the hero's gradient and clip ids
are renamed (nd- to ndh-); otherwise both would point at the stage's copies.

Run it again after nd_art.py changes, then rebuild with site/build.py.
"""

import argparse
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PAGE = os.path.join(HERE, "pages", "d2.html")

# the screens the opening picture moves through, in order
HERO_SCREENS = ["wireless", "subghz", "nfc", "gps", "lora", "ir", "wifi", "home"]

# the summary tiles: part number, app colour, glyph
TILES = [("01", "slate", "chip"), ("02", "blue", "screen"), ("03", "cyan", "wifi_bt"), ("04", "cyan", "wifi5"),
         ("05", "violet", "subghz"), ("06", "teal", "lora"), ("07", "magenta", "nfc"), ("08", "rose", "lf"),
         ("09", "green", "gps"), ("10", "amber", "ir"), ("11", "amber", "ibutton"), ("12", "green", "battery"),
         ("13", "amber", "radio_off"), ("14", "blue", "dpad"), ("15", "violet", "file"), ("16", "blue", "store"),
         ("17", "teal", "chat"), ("18", "rose", "mic")]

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
}


def load_art(path):
    sys.path.insert(0, os.path.abspath(path))
    try:
        import nd_art
    except ImportError:
        raise SystemExit("nd_art.py not found in %s (pass --art)" % path)
    return nd_art


def extra_screens(A):
    """125 kHz and iButton, the two pages after NFC in the same app (its pips say 1 of 3)."""
    t, MONO, BODY = A.t, A.MONO, A.BODY

    def buttons(labels):
        o = []
        for i, (lab, col) in enumerate(labels):
            x = 22 + i * 96
            o.append('<rect x="%g" y="140" width="86" height="30" rx="8" fill="%s" fill-opacity="%s" stroke="%s"/>'
                     % (x, col, ".16" if i < 2 else ".08", col) + t(x + 43, 159.5, lab, 11, BODY, 600, "#eef2fa", "middle"))
        return "".join(o)

    def scr_lf():
        o = [A.bg(), A.statusbar("125 kHz"),
             # a key fob, with its ring
             '<circle cx="83" cy="52" r="9" fill="none" stroke="#c3cde0" stroke-width="3"/>',
             '<rect x="44" y="58" width="78" height="66" rx="22" fill="url(#nd-g-rose)"/>',
             '<rect x="44.6" y="58.6" width="76.8" height="64.8" rx="21.4" fill="none" stroke="#fff" stroke-opacity=".25"/>',
             A.glyph("lf", 69, 77, 28, "#fff", 2.2),
             '<circle cx="168" cy="54" r="4" fill="#3ddc97"/>', t(178, 58, "Fob read", 11.5, BODY, 600, "#3ddc97"),
             t(162, 80, "TYPE", 8, MONO, 600, "#7d8aa6", ls=1), t(162, 94, "EM4100", 11, MONO, 600, "#e8edf7"),
             t(162, 112, "ID", 8, MONO, 600, "#7d8aa6", ls=1), t(184, 112, "1A 00 4F 2C 81", 11, MONO, 600, "#e8edf7"),
             buttons([("Save", "#ff7d93"), ("Emulate", "#8b7bff"), ("Details", "#5d6a85")]),
             t(160, 200, "Tuned to 125 kHz for this fob", 9.5, MONO, 500, "#8d9ab3", "middle"),
             A.pips(3, 1, 216)]
        return "".join(o)

    def scr_ibutton():
        o = [A.bg(), A.statusbar("iButton"),
             # a 1-Wire key: the metal can on its holder
             '<rect x="38" y="78" width="96" height="30" rx="15" fill="#141b2a" stroke="#222c44"/>',
             '<circle cx="62" cy="93" r="30" fill="url(#nd-metal)"/>',
             '<circle cx="62" cy="93" r="21" fill="none" stroke="#5d626b" stroke-width="1.4"/>',
             '<circle cx="62" cy="93" r="8" fill="#8b909c"/>',
             '<circle cx="168" cy="54" r="4" fill="#3ddc97"/>', t(178, 58, "Key read", 11.5, BODY, 600, "#3ddc97"),
             t(162, 80, "TYPE", 8, MONO, 600, "#7d8aa6", ls=1), t(162, 94, "DS1990A", 11, MONO, 600, "#e8edf7"),
             t(162, 112, "ID", 8, MONO, 600, "#7d8aa6", ls=1), t(184, 112, "01 4E 2B 7A 11 C3", 11, MONO, 600, "#e8edf7"),
             buttons([("Save", "#fcc44a"), ("Emulate", "#8b7bff"), ("Details", "#5d6a85")]),
             t(160, 200, "Touch a key to the pads on the edge", 9.5, MONO, 500, "#8d9ab3", "middle"),
             A.pips(3, 2, 216)]
        return "".join(o)

    def scr_wifi24():
        # the RM2 is 2.4 GHz only; nd_art's Wi-Fi scan lists 5 GHz networks, which only the C5 sees
        return A.bg() + A.statusbar("Wireless") + A.ring(A.WIRELESS, 0, "Wi-Fi", "2.4 GHz · Wi-Fi and Bluetooth")

    return {"lf": scr_lf, "ibutton": scr_ibutton, "wifi24": scr_wifi24}


def prefix_ids(svg, old="nd-", new="ndh-"):
    svg = re.sub(r'id="%s' % old, 'id="%s' % new, svg)
    return re.sub(r'url\(#%s' % old, 'url(#%s' % new, svg)


def stage(A):
    return ('<svg class="nd-svg" viewBox="-6 -53 130 111" data-vb="-6 -53 130 111" data-vb-narrow="-4 -22 126 81" '
            'role="img" aria-label="Concept drawing of the Nova D2: a colour screen on the left, a D-pad with Home and Back '
            'on the right, and two folding antennas on top" focusable="false">'
            + A.defs() + A.device("home", site=True) + "</svg>")


def hero(A):
    full = A.SCREENS
    try:
        A.SCREENS = dict((k, full[k]) for k in HERO_SCREENS)
        body = A.device(HERO_SCREENS[0], site=True)
    finally:
        A.SCREENS = full
    inside = A.inside()
    if inside not in body:
        raise SystemExit("nd_art.device() no longer contains inside() as one piece; update hero()")
    body = body.replace(inside, "")
    svg = ('<svg class="nd-svg nd-hero-svg" viewBox="-4 -52 126 110" role="img" aria-label="Concept art of the Nova D2: '
           'a dark handheld with a colour screen on its left showing the RPCortex menus, a D-pad with Home and Back on its '
           'right, and two folding antennas on top" focusable="false">' + A.defs() + body + "</svg>")
    return prefix_ids(svg)


def icon(A, n, colour, name):
    a, b = A.COLOURS[colour]
    gid = "nd-i-%s" % n
    return ('<svg class="sum-ico" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><defs><linearGradient id="%s" '
            'x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
            '</defs>%s</svg>' % (gid, a, b, A.tile(20, 20, 38, colour, name).replace("url(#nd-g-%s)" % colour, "url(#%s)" % gid)))


def inject(text, marker, content):
    a, b = "<!-- %s -->" % marker, "<!-- /%s -->" % marker
    if a not in text or b not in text:
        raise SystemExit("%s: markers %s ... %s not found" % (PAGE, a, b))
    return re.sub(re.escape(a) + ".*?" + re.escape(b), lambda m: a + content + b, text, flags=re.S)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--art", default=os.path.join(ROOT, "..", "hardware", "nova-d2", "promo"),
                    help="the folder holding nd_art.py (default: ../hardware/nova-d2/promo beside this repository)")
    a = ap.parse_args()
    A = load_art(a.art)
    A.GLYPHS.update(EXTRA_GLYPHS)          # in this process only; nd_art.py is not touched
    A.SCREENS = dict(A.SCREENS, **extra_screens(A))

    with open(PAGE, encoding="utf-8") as f:
        text = f.read()
    new = inject(text, "d2-hero", hero(A))
    new = inject(new, "d2-stage", stage(A))
    for n, colour, name in TILES:
        new = inject(new, "d2-ico-%s" % n, icon(A, n, colour, name))
    if new != text:
        with open(PAGE, "w", encoding="utf-8") as f:
            f.write(new)
    print("d2.html", "updated" if new != text else "unchanged")


if __name__ == "__main__":
    main()
