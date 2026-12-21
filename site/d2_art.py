#!/usr/bin/env python3
"""Write the Phylax D2 concept art into site/pages/d2.html.

    python3 site/d2_art.py                 use nd_art.py from ../hardware/nova-d2/promo
    python3 site/d2_art.py --art DIR       use nd_art.py from DIR

nd_art.py draws the D2 and its RPCortex screens for every picture of the device: the promo set,
the D2 page on rpc.phylaxlabs.app and this one. Nothing here redraws the device. This script only
picks screens, adds the screens nd_art does not have (125 kHz, iButton, a 2.4 GHz Wi-Fi page for
the RM2, Flipper files, the Phylax App Store, push-to-talk and the companion link, all built from its own
helpers), and fills these marked blocks in the page:

  <!-- d2-hero -->       the opening picture, as stacked layers js/d2.js pulls apart and puts together
                         (only if the page has these markers: the page now opens on a render of the
                         prototype instead, from img/d2/render/)
  <!-- d2-stage -->      the tour's drawing: every screen, the parts inside, the classes js/d2.js moves,
                         and two layers over it: the live screens (nd-live) and the scenes around the
                         device (nd-world: a key fob, a skyline, an NFC card, satellites, the phone)
  <!-- d2-ico-NN -->     the app icons on the summary tiles

With --site, the companion picture also goes into rpc.phylaxlabs.app's D2 page
(site/pages/nova-d2.html in that repository, between <!-- nd-companion --> markers).

The hero and the stage are inline SVGs in one document, so the hero's gradient and clip ids are
renamed (nd- to ndh-); otherwise both would point at the stage's copies. The stage's two overlays
use the stage's nd- definitions and add their own as nds-.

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
    "lock": '<rect x="5" y="10.5" width="14" height="10.5" rx="2.2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>'
            '<circle cx="12" cy="15.6" r="1.4" fill="#fff" stroke="none"/>',
    "down": '<path d="M12 3.5v12M6.5 10.5L12 16l5.5-5.5M5 20.5h14"/>',
    "up": '<path d="M12 16.5v-12M6.5 9.5L12 4l5.5 5.5M5 20.5h14"/>',
    "usb": '<rect x="3" y="7" width="18" height="10" rx="2.2"/><path d="M7 10.5h2M11 10.5h2M15 10.5h2M8 14h8"/>',
    "search": '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.4 15.4L21 21"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/>',
    "chart": '<path d="M3.5 20.5h17M7 17v-5M12 17V6.5M17 17v-8"/>',
}

# the files on the Flipper files screen: name, kind, app colour, glyph (the kinds the D2 aims to open)
FLIPPER_FILES = [("garage-door.sub", "Sub-GHz", "violet", "subghz"), ("living-room-tv.ir", "Infrared", "amber", "ir"),
                 ("office-badge.nfc", "NFC", "magenta", "nfc"), ("hello-world.txt", "BadUSB", "blue", "usb")]

# the Phylax App Store screen (planned): background services for RPCortex, then apps for Phylax devices.
# The services are real packages in the RPCortex v2 repository (RPCortex-repo/repo-v2/index.json); the apps are
# the radio apps drawn elsewhere on the page.
STORE_SERVICES = [("tailnet", "Join a Tailscale network", "cyan", "lock", "Installed", "#3ddc97"),
                  ("httpd", "Status page over Wi-Fi", "slate", "system", "Install", "#5b9bff")]
STORE_APPS = [("LoRa mesh", "Messages over LoRa", "teal", "lora", "Installed", "#3ddc97"),
              ("Wardriving", "Wi-Fi and GPS to SD", "green", "gps", "Install", "#5b9bff")]

# the gallery labels as the Wireless menu scrolls (the D-pad and screen chapters)
MENU = [("Wi-Fi", "2.4 and 5 GHz"), ("Bluetooth", "LE and Classic"), ("Sub-GHz", "315 \u00b7 433 \u00b7 868 \u00b7 915 MHz"),
        ("LoRa", "433 and 868/915 MHz"), ("NFC", "13.56 MHz"), ("125 kHz", "Read and emulate"), ("Infrared", "Send and learn")]

# the radios the kill switch cuts, as app tiles: colour, glyph
KILL_TILES = [("cyan", "wifi"), ("blue", "bt"), ("cyan", "wifi5"), ("violet", "subghz"), ("teal", "lora"),
              ("magenta", "nfc"), ("rose", "lf"), ("green", "gps"), ("amber", "ir")]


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

    def label(s):
        return t(14, 41, s, 8.5, MONO, 600, "#7d8aa6", ls=1)

    def scr_files():
        # Flipper Zero files on the SD card, laid out like the Wi-Fi scan list
        o = [A.bg(), A.statusbar("Files"), label("SD CARD · FLIPPER FILES")]
        for i, (name, kind, colour, g) in enumerate(FLIPPER_FILES):
            y = 48 + i * 36
            cur = i == 0
            o.append('<rect x="10" y="%g" width="300" height="31" rx="7" fill="%s" stroke="%s"/>'
                     % (y, "#16233d" if cur else "#121826", "#2f5fae" if cur else "#1f2940"))
            o.append(A.tile(29, y + 15.5, 21, colour, g))
            o.append(t(48, y + 20, name, 12, BODY, 600, "#eef2fa"))
            o.append(A.chip(306 - 64, y + 8, kind, A.COLOURS[colour][0], 64))
        o.append(t(16, 216, "OK  open", 9.5, MONO, 600, "#8d9ab3")
                 + t(304, 216, "4 files", 9.5, MONO, 600, "#8d9ab3", "end"))
        return "".join(o)

    def scr_store():
        return store(A)

    def scr_ptt():
        o = [A.bg(), A.statusbar("Voice"), label("PUSH-TO-TALK · BASE CAMP"),
             '<circle class="lv-ring" cx="160" cy="112" r="66" fill="none" stroke="#ff7d93" stroke-opacity=".14" stroke-width="2"/>',
             '<circle class="lv-ring" cx="160" cy="112" r="56" fill="none" stroke="#ff7d93" stroke-opacity=".28" stroke-width="2"/>',
             '<circle cx="160" cy="112" r="44" fill="url(#nd-g-rose)"/>',
             '<circle cx="160" cy="112" r="43.4" fill="none" stroke="#fff" stroke-opacity=".22"/>',
             A.glyph("mic", 138, 90, 44, "#fff", 2)]
        lv = [6, 12, 20, 14, 26, 18, 10]
        for i, h in enumerate(lv):
            for side in (-1, 1):
                x = 160 + side * (80 + i * 9) - 2
                o.append('<rect class="lv-lvl" style="--i:%d" x="%g" y="%g" width="4" height="%g" rx="2" fill="#ff7d93" fill-opacity="%g"/>'
                         % (i, x, 112 - h / 2.0, h, .9 - i * .1))
        o.append(t(160, 200, "Talking", 19, A.DISPLAY, 700, "#ff8fa0", "middle"))
        o.append(t(160, 220, "Hold OK to talk, let go to listen", 9.5, MONO, 500, "#8d9ab3", "middle"))
        return "".join(o)

    def scr_link():
        # the device side of the companion app: paired, sending a capture to the phone
        o = [A.bg(), A.statusbar("Companion"),
             '<rect x="22" y="44" width="122" height="78" rx="10" fill="url(#nd-g-blue)"/>',
             '<rect x="22.6" y="44.6" width="120.8" height="76.8" rx="9.4" fill="none" stroke="#fff" stroke-opacity=".25"/>',
             A.glyph("bt", 36, 58, 46, "#fff", 2.2), A.glyph("lock", 96, 70, 34, "#fff", 2.2),
             '<circle cx="168" cy="54" r="4" fill="#3ddc97"/>', t(178, 58, "Phone paired", 11.5, BODY, 600, "#3ddc97"),
             t(162, 80, "LINK", 8, MONO, 600, "#7d8aa6", ls=1), t(162, 94, "Bluetooth, encrypted", 11, MONO, 600, "#e8edf7"),
             t(162, 112, "TO PHONE", 8, MONO, 600, "#7d8aa6", ls=1), t(162, 126, "capture-07.pcap", 11, MONO, 600, "#e8edf7"),
             '<rect x="22" y="146" width="276" height="6" rx="3" fill="#1e2638"/>',
             '<rect x="22" y="146" width="171" height="6" rx="3" fill="#5b9bff"/>',
             t(22, 170, "62%", 10, MONO, 600, "#5b9bff") + t(298, 170, "1.4 of 2.3 MB", 10, MONO, 600, "#8d9ab3", "end"),
             t(160, 204, "Messages and files sync both ways", 9.5, MONO, 500, "#8d9ab3", "middle")]
        return "".join(o)

    return {"lf": scr_lf, "ibutton": scr_ibutton, "wifi24": scr_wifi24, "files": scr_files, "store": scr_store,
            "ptt": scr_ptt, "link": scr_link}


def phone_app(A):
    """The companion app on a phone, 240 x 480, in the same parts and colours as the D2's screens."""
    t, MONO, BODY, DISPLAY = A.t, A.MONO, A.BODY, A.DISPLAY

    def head(y, s):
        return t(14, y, s, 8, MONO, 600, "#7d8aa6", ls=1)

    o = ['<rect width="240" height="480" fill="url(#nd-scr-glow)"/>',
         '<rect width="240" height="22" fill="#0e121a"/><path d="M0 22.5h240" stroke="#212a3d"/>',
         t(14, 15.5, "12:04", 10.5, MONO, 500, "#c3cde0"),
         '<rect x="204" y="7" width="22" height="10" rx="2.4" fill="none" stroke="#9fb0cc" stroke-width="1.3"/>'
         '<rect x="206" y="9" width="15.5" height="6" rx="1.2" fill="#3ddc97"/>',
         t(14, 48, "Phylax D2", 18, DISPLAY, 700, "#ffffff", ls=-0.3),
         '<circle cx="168" cy="43" r="3.5" fill="#3ddc97"/>', t(176, 46.5, "Paired", 10.5, BODY, 600, "#3ddc97"),
         A.glyph("lock", 13, 56, 11, "#5b9bff", 2.4), t(28, 65, "ENCRYPTED BLUETOOTH LINK", 7.5, MONO, 600, "#5b9bff", ls=.8),
         # LoRa messages: read and send
         head(92, "LORA MESSAGES")]
    for mine, who, text, y in [(False, "node-3", "Anyone near the bridge?", 100), (True, "me", "On my way.", 140)]:
        w = len(text) * 6.2 + 22
        x = 228 - w if mine else 12
        o.append('<rect x="%g" y="%g" width="%g" height="34" rx="9" fill="%s" stroke="%s"/>'
                 % (x, y, w, "#123b3a" if mine else "#141b2a", "#1f6f68" if mine else "#222c44"))
        o.append(t(x + 10, y + 13, who, 8, MONO, 600, "#2dd4bf" if mine else "#8d9ab3"))
        o.append(t(x + 10, y + 27, text, 11, BODY, 500, "#eef2fa"))
    o.append('<rect x="12" y="182" width="216" height="26" rx="13" fill="#0e131d" stroke="#222c44"/>'
             + t(24, 199, "Write a message", 10, BODY, 500, "#5d6a85") + A.tile(214, 195, 18, "teal", "lora"))
    # files and scripts, both ways
    o.append(head(232, "FILES AND SCRIPTS"))
    for i, (name, colour, g, d) in enumerate([("garage-door.sub", "violet", "subghz", "down"),
                                               ("tv-remote.ir", "amber", "ir", "up"),
                                               ("hello-world.txt", "blue", "usb", "up")]):
        y = 240 + i * 32
        o.append('<rect x="12" y="%g" width="216" height="27" rx="7" fill="#121826" stroke="#1f2940"/>' % y)
        o.append(A.tile(26, y + 13.5, 17, colour, g))
        o.append(t(42, y + 17.5, name, 10.5, BODY, 600, "#eef2fa"))
        o.append(A.glyph(d, 206, y + 6.5, 14, "#3ddc97" if d == "down" else "#5b9bff", 2.4))
    # captures forwarded from the device
    o.append(head(358, "FROM THE DEVICE"))
    for i, (name, sub, colour, g) in enumerate([("capture-07.pcap", "5 GHz · 12,480 packets", "cyan", "wifi"),
                                                 ("433.92 MHz", "Sub-GHz · 2.1 s raw", "violet", "subghz")]):
        y = 366 + i * 42
        o.append('<rect x="12" y="%g" width="216" height="36" rx="8" fill="#121826" stroke="#1f2940"/>' % y)
        o.append(A.tile(29, y + 18, 22, colour, g))
        o.append(t(48, y + 15, name, 10.5, BODY, 600, "#eef2fa") + t(48, y + 28, sub, 7.5, MONO, 500, "#8d9ab3"))
        o.append(A.chip(222 - 50, y + 10.5, "Open", "#5b9bff", 44))
    o.append('<rect x="90" y="466" width="60" height="4" rx="2" fill="#34405a"/>')
    return "".join(o)


def phone(A, clip, px, py):
    """The phone the companion app runs on, in the device's own materials: 58 x 108 at (px, py), its screen
    240 x 480 pixels. `clip` names a clipPath holding <rect width="240" height="480" rx="14"/>."""
    pw, ph = 58.0, 108.0
    sx, sy, sw = px + 3.5, py + 6.5, pw - 7.0
    s = sw / 240.0
    return ('<rect x="%g" y="%g" width="%g" height="%g" rx="8" fill="#0b0c0f" transform="translate(0 1.4)" opacity=".55"/>'
            % (px, py, pw, ph)
            + '<rect x="%g" y="%g" width="%g" height="%g" rx="8" fill="url(#nd-case)" stroke="#40444f" stroke-width=".35"/>'
            % (px, py, pw, ph)
            + '<rect x="%g" y="%g" width="%g" height="%g" rx="2.6" fill="#040507"/>' % (sx - .5, sy - .5, sw + 1, 480 * s + 1)
            + '<g transform="translate(%g %g) scale(%g)"><g clip-path="url(#%s)">%s</g></g>' % (sx, sy, s, clip, phone_app(A))
            + '<rect x="%g" y="%g" width="%g" height="%g" rx="2.6" fill="url(#nd-sheen)" pointer-events="none"/>'
            % (sx, sy, sw, 480 * s)
            + '<rect x="%g" y="%g" width="10" height="1.4" rx=".7" fill="#0b0c0f"/>' % (px + pw / 2 - 5, py + 2.4))


def companion(A):
    """The D2 beside a phone, joined by a dashed, locked Bluetooth link. Units are the device's
    millimetres; the device is drawn at 0.62 and the phone is not to scale. Only rpc.phylaxlabs.app uses this
    picture now (--site); on this page the phone slides into the tour's own drawing."""
    k = .62
    dev = A.device("link")
    px, py = 112.0, 4.0
    lx0, ly0, lx1, ly1 = 76.5, 66.0, px - 1.5, 56.0
    mx, my = (lx0 + lx1) / 2.0, (ly0 + ly1) / 2.0 - 4
    svg = ('<svg class="nd-svg nd-scene" viewBox="0 0 172 116" role="img" aria-label="Concept art of the companion app: '
           'the Phylax D2 beside a phone, joined by an encrypted Bluetooth link. The phone shows LoRa messages, files and '
           'scripts going both ways, and captures sent from the device" focusable="false">' + A.defs()
           + '<clipPath id="nd-phone"><rect width="240" height="480" rx="14"/></clipPath>'
           + '<g transform="translate(4 26) scale(%g)">%s</g>' % (k, dev)
           # the link
           + '<path d="M%g %g Q%g %g %g %g" fill="none" stroke="#5b9bff" stroke-width=".7" stroke-dasharray="1.6 1.4" '
             'stroke-linecap="round" opacity=".85"/>' % (lx0, ly0, mx, my - 6, lx1, ly1)
           + lock_badge(A, mx, my)
           + phone(A, "nd-phone", px, py)
           + "</svg>")
    return prefix_ids(svg, "nd-", "ndc-")


def lock_badge(A, mx, my):
    return ('<circle cx="%g" cy="%g" r="5.2" fill="#0e121a" stroke="#5b9bff" stroke-width=".5"/>' % (mx, my)
            + A.glyph("lock", mx - 3.2, my - 3.4, 6.4, "#5b9bff", 2.4)
            + A.t(mx, my + 10, "ENCRYPTED", 2.4, A.MONO, 700, "#8fb4ff", "middle", .3))


def prefix_ids(svg, old="nd-", new="ndh-"):
    svg = re.sub(r'id="%s' % old, 'id="%s' % new, svg)
    return re.sub(r'url\(#%s' % old, 'url(#%s' % new, svg)


# ---- the page's own motion layers ----------------------------------------------------------------
# Nothing here draws a new kind of thing. The live screens are nd_art's own screens with a class added
# to the pieces js/d2.js moves (a check fails loudly if nd_art.py changes under them), and the scenes
# around the device are built from its tiles, glyphs, gradients and the device itself.

STAGE_VB, STAGE_VB_NARROW = "-6 -53 130 111", "-4 -22 126 81"


def mark(s, pat, repl, n):
    out, k = re.subn(pat, repl, s)
    if k != n:
        raise SystemExit("d2_art: %r matched %d times, expected %d. Has nd_art.py changed?" % (pat, k, n))
    return out


def children(xml):
    """The top-level elements of an SVG fragment, as strings."""
    out, depth, start = [], 0, 0
    for m in re.finditer(r'<(/?)([a-zA-Z]+)[^>]*?(/?)>', xml):
        close, selfclose = m.group(1) == "/", m.group(3) == "/"
        if depth == 0 and not close:
            start = m.start()
        if close:
            depth -= 1
        elif not selfclose:
            depth += 1
        if depth == 0:
            out.append(xml[start:m.end()])
    if "".join(out) != xml:
        raise SystemExit("d2_art: could not split the device drawing into its parts")
    return out


def store(A, live=False):
    """The Phylax App Store (planned): services for RPCortex, then apps for Phylax devices. The live copy carries
    a cursor that walks the list and an install that finishes."""
    t, MONO, BODY = A.t, A.MONO, A.BODY
    o = [A.bg(), A.statusbar("Phylax App Store")]
    rows = [(40, "SERVICES · FOR RPCORTEX", STORE_SERVICES), (128, "APPS · FOR PHYLAX DEVICES", STORE_APPS)]
    last = None
    for y0, head, items in rows:
        o.append(t(14, y0, head, 8.5, MONO, 600, "#7d8aa6", ls=1))
        for i, (name, desc, colour, g, state, col) in enumerate(items):
            y = y0 + 6 + i * 36
            o.append(A.card_row(y, 31))
            o.append(A.tile(29, y + 15.5, 22, colour, g))
            o.append(t(48, y + 14, name, 12, BODY, 600, "#eef2fa") + t(48, y + 25.5, desc, 8, MONO, 500, "#8d9ab3"))
            chip = A.chip(300 - 70, y + 8, state, col, 70, state != "Installed")
            if live and items is STORE_APPS and i == len(items) - 1:
                last = y
                o.append('<g class="lv-inst">%s</g><g class="lv-done" opacity="0">%s</g>'
                         % (chip, A.chip(300 - 70, y + 8, "Installed", "#3ddc97", 70)))
                o.append('<rect x="48" y="%g" width="250" height="2" rx="1" fill="#1e2638"/>'
                         '<rect class="lv-prog" x="48" y="%g" width="250" height="2" rx="1" fill="#5b9bff"/>' % (y + 28, y + 28))
            else:
                o.append(chip)
    if live:
        o.append('<rect class="lv-cur" x="10" y="46" width="300" height="31" rx="7" fill="#5b9bff" fill-opacity=".07" '
                 'stroke="#2f5fae" stroke-width="1.2"/>')
    o.append(t(160, 228, "On the device, or from RPCortex Studio", 9.5, MONO, 500, "#8d9ab3", "middle"))
    return "".join(o)


def live_screens(A):
    """Copies of the screens whose contents move, with the moving pieces marked."""
    sc, t = A.SCREENS, A.t
    L = {}
    L["menu"] = "".join('<g class="lv-f"%s>%s</g>' % ("" if i == 2 else ' opacity="0"',
                                                     A.bg() + A.statusbar("Wireless") + A.ring(A.WIRELESS, i, lab, sub))
                        for i, (lab, sub) in enumerate(MENU))
    s = sc["pcap"]()
    s = mark(s, r'<rect (x="[\d.]+" y="[\d.]+" width="5\.4")', r'<rect class="lv-bar" \1', 34)
    L["pcap"] = mark(s, r'(<text [^>]*)>12,480<', r'\1 class="lv-count">12,480<', 1)
    s = sc["subghz"]()
    s = mark(s, r'(<path d="M16 [^"]*Z" fill="#8b7bff" fill-opacity="\.18"/><path d="M16 [^"]*" fill="none" stroke="#a394ff"[^>]*/>)',
             r'<g clip-path="url(#nds-wclip)">\1</g><rect class="lv-head" x="15.2" y="118" width="1.6" height="78" rx=".8" fill="#c9c0ff"/>', 1)
    L["subghz"] = mark(s, r'(<text [^>]*)>-48 dBm<', r'\1 class="lv-rssi">-48 dBm<', 1)
    L["lora"] = mark(sc["lora"](), r'(<rect x="10" y="142"[^>]*/>(?:<text[^>]*>[^<]*</text>){2})', r'<g class="lv-msg">\1</g>', 1)
    wait = ('<g class="lv-wait" opacity="0"><circle cx="168" cy="54" r="4" fill="#fcc44a"/>'
            + t(178, 58, "Searching", 11.5, A.BODY, 600, "#fcc44a") + '</g>')
    s = mark(sc["nfc"](), r'(<circle cx="168" cy="54" r="4" fill="#3ddc97"/><text[^>]*>Card read</text>)',
             lambda m: '<g class="lv-ok">' + m.group(1) + '</g>' + wait, 1)
    s = mark(s, r'(<text [^>]*)>ISO 14443-A<', r'\1 class="lv-type">ISO 14443-A<', 1)
    L["nfc"] = mark(s, r'(<text [^>]*)>04 5A 1C 92<', r'\1 class="lv-uid">04 5A 1C 92<', 1)
    s = mark(sc["gps"](), r'<circle (cx="\d+" cy="\d+" r="4\.6")', r'<circle class="lv-sat" \1', 9)
    s = mark(s, r'(<text [^>]*)>3D<', r'\1 class="lv-fix">3D<', 1)
    L["gps"] = mark(s, r'(<text [^>]*)>9 in view<', r'\1 class="lv-n">9 in view<', 1)
    L["store"] = store(A, live=True)
    L["ptt"] = sc["ptt"]()
    L["boot"] = mark(sc["boot"](), 'class="nd-bootbar"', 'class="lv-boot"', 1)
    return L


def live(A):
    """Over the tour's drawing, inside the same camera: the moving screens and the light that crosses the case."""
    ax, ay, aw, _ = A.AA
    s = aw / 320.0
    groups = "".join('<g class="lv" data-lv="%s" transform="translate(%g %g) scale(%g)"><g clip-path="url(#nd-aa)">%s</g></g>'
                     % (k, ax, ay, s, v) for k, v in live_screens(A).items())
    return ('<svg class="nd-live" viewBox="%s" data-vb="%s" data-vb-narrow="%s" aria-hidden="true" focusable="false">'
            '<defs><clipPath id="nds-wclip"><rect class="lv-wclip" x="16" y="110" width="288" height="90"/></clipPath>'
            '<clipPath id="nds-case"><rect width="%g" height="%g" rx="8.5"/></clipPath>'
            '<linearGradient id="nds-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/>'
            '<stop offset=".5" stop-color="#fff" stop-opacity=".11"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'
            '%s<g class="sweep" clip-path="url(#nds-case)"><g transform="skewX(-18)"><rect class="sweep-band" x="-40" y="-20" '
            'width="30" height="96" fill="url(#nds-sweep)"/></g></g></svg>'
            % (STAGE_VB, STAGE_VB, STAGE_VB_NARROW, A.CASE_W, A.CASE_H, groups))


def fit(wide, narrow):
    """Where a scene's outer pieces sit: translate and scale, on a wide frame and in the trimmed phone frame."""
    return ' data-fit-w="%g,%g,%g" data-fit-n="%g,%g,%g"' % (wide + narrow)


def world(A):
    """Around the tour's drawing, outside the camera: the things each radio talks to."""
    t, MONO = A.t, A.MONO
    sc = []

    # sub-GHz: a key fob, pressed; its signal rolls back to the antenna
    fob = ('<circle cx="-11.8" cy="0" r="2.5" fill="none" stroke="#8b909c" stroke-width=".8"/>'
           '<rect x="-9.5" y="-4.8" width="19" height="9.6" rx="4.8" fill="#0b0c0f" transform="translate(0 .9)" opacity=".6"/>'
           '<rect x="-9.5" y="-4.8" width="19" height="9.6" rx="4.8" fill="url(#nd-key)" stroke="#4a4f5b" stroke-width=".3"/>'
           '<rect x="-8.8" y="-4.1" width="17.6" height="8.2" rx="4.1" fill="none" stroke="#fff" stroke-opacity=".06" stroke-width=".3"/>'
           '<g class="w-btn"><circle cx="-2.6" cy="0" r="2.2" fill="url(#nd-case)" stroke="#4a4f5b" stroke-width=".3"/></g>'
           '<circle cx="3.8" cy="0" r="2.2" fill="url(#nd-case)" stroke="#4a4f5b" stroke-width=".3"/>'
           + A.glyph("lock", -4.2, -1.6, 3.2, "#aeb2bd", 2.2)
           + '<circle class="w-led" cx="7.6" cy="-2.5" r=".6" fill="#c9c0ff"/>')
    waves = "".join('<path class="w-wave" style="--i:%d" d="M-11 -7 Q-16.5 0 -11 7" fill="none" stroke="#a394ff" '
                    'stroke-width=".7" stroke-linecap="round"/>' % i for i in range(3))
    sc.append('<g class="sc" data-sc="subghz" data-d-w="-76" data-d-n="-104"><g class="w-fit"%s><g class="w-waves">%s</g>'
              '<g class="w-fob">%s</g></g></g>' % (fit((100, -27, 1), (104, -11, .76)), waves, fob))

    # LoRa: a skyline, a relay on the tallest roof, and another Phylax D2 on the hill; a message hops home
    blds = [(54, 7, 9), (61.5, 6, 15), (68, 8, 7), (76.5, 7, 21), (84, 9, 12), (93.5, 5, 16), (99, 7, 8)]
    city = ['<path d="M100 -4 C106 -4 108 -13 114 -13 S122 -9 128 -8 V-4Z" fill="#0f1522" stroke="#222c44" stroke-width=".3"/>']
    for i, (x, w, h) in enumerate(blds):
        city.append('<rect x="%g" y="%g" width="%g" height="%g" rx=".6" fill="#111725" stroke="#222c44" stroke-width=".3"/>'
                    % (x, -4 - h, w, h))
        for j in range(int(h // 4)):
            if (i * 3 + j) % 3:
                city.append('<rect x="%g" y="%g" width=".9" height="1.1" fill="#2dd4bf" opacity="%g"/>'
                            % (x + 1.4 + (j % 2) * (w - 3.7), -4 - h + 2 + j * 3.6, .22 + .1 * ((i + j) % 3)))
    city.append('<path d="M80 -25v-7" stroke="#5d6a85" stroke-width=".5"/><circle cx="80" cy="-32.6" r="2.4" fill="#2dd4bf" opacity=".16"/>'
                '<circle cx="80" cy="-32.6" r=".9" fill="#5eead4"/>')
    mini = A.device("lora").replace('class="nd-', 'class="ndw-')
    city.append('<g transform="translate(104.55 -21.64) scale(.16)">%s</g>' % mini)
    pkt = ('<g class="w-pkt"><circle r="2.6" fill="#2dd4bf" opacity=".18"/><circle r="1.05" fill="#99f6e4"/></g>'
           '<circle class="w-arrive" r="2" fill="none" stroke="#5eead4" stroke-width=".5"/>')
    sc.append('<g class="sc" data-sc="lora" data-p0="112.5,-29.6" data-p1="80,-32.6" data-p2-w="49.8,-49.6" data-p2-n="46.4,-8">'
              '<g class="w-fit"%s>%s</g><path class="w-trail" fill="none" stroke="#2dd4bf" stroke-width=".45" stroke-dasharray="1.2 1.4" '
              'stroke-linecap="round" opacity=".5"/>%s</g>' % (fit((0, 0, 1), (49.6, -1.6, .6)), "".join(city), pkt))

    # NFC: a card comes to the back of the device; the field reaches it
    card = ('<g transform="scale(.36) translate(-61 -39)"><rect width="122" height="78" rx="10" fill="#0b0c0f" opacity=".5" '
            'transform="translate(0 4)"/><rect width="122" height="78" rx="10" fill="url(#nd-g-magenta)"/>'
            '<rect x=".6" y=".6" width="120.8" height="76.8" rx="9.4" fill="none" stroke="#fff" stroke-opacity=".25"/>'
            + A.glyph("nfc", 82, 8, 30, "#fff", 2.2)
            + '<rect x="12" y="28" width="22" height="16" rx="3" fill="#f3d58a" opacity=".85"/>'
            + t(12, 68, "13.56 MHz", 9, MONO, 600, "#fff") + '</g>')
    field = "".join('<path class="w-field" style="--i:%d" d="M-%g %g Q0 %g %g %g" fill="none" stroke="#e7a6ff" stroke-width=".55" '
                    'stroke-linecap="round"/>' % (i, 7 + i * 3, 17 + i * 3, 21 + i * 4, 7 + i * 3, 17 + i * 3) for i in range(3))
    sc.append('<g class="sc" data-sc="nfc"><g class="w-fit"%s><g class="w-fields">%s</g><g class="w-card">%s</g></g></g>'
              % (fit((33, -25, 1), (33, -11, .55)), field, card))

    # GPS: satellites lock one by one, each beam to the patch antenna under the window
    sat = ('<rect x="-6.8" y="-1.15" width="4.8" height="2.3" rx=".3" fill="url(#nd-g-blue)" stroke="#0b0c0f" stroke-width=".2"/>'
           '<rect x="2" y="-1.15" width="4.8" height="2.3" rx=".3" fill="url(#nd-g-blue)" stroke="#0b0c0f" stroke-width=".2"/>'
           '<path d="M-2.2 0h4.4" stroke="#8b909c" stroke-width=".4"/>'
           '<rect x="-1.6" y="-1.6" width="3.2" height="3.2" rx=".5" fill="url(#nd-metal)"/>'
           '<circle class="w-sled" r=".6" fill="#3ddc97"/>')
    sats = [((64, -38, -20, 1), (60, -14, -20, .7)), ((83, -47, 10, 1), (76, -19, 10, .7)),
            ((99, -32, -8, 1), (93, -11, -8, .7)), ((117, -44, 16, 1), (113, -18, 16, .7))]
    g = []
    for i, (w, n) in enumerate(sats):
        g.append('<line class="w-beam" data-i="%d" stroke="#5d6a85" stroke-width=".35" stroke-dasharray="1 1.2" opacity=".55"/>'
                 '<line class="w-lock" data-i="%d" stroke="#3ddc97" stroke-width=".45" opacity="0"/>' % (i, i))
    for i, (w, n) in enumerate(sats):
        g.append('<g class="w-sat" data-i="%d" data-w="%g,%g,%g,%g" data-n="%g,%g,%g,%g">%s</g>' % ((i,) + w + n + (sat,)))
    sc.append('<g class="sc" data-sc="gps" data-to="106.75,5.6">%s</g>' % "".join(g))

    # the kill switch: every radio's tile, then all of them dark at once
    tiles = []
    for i, (colour, glyph) in enumerate(KILL_TILES):
        cx, cy = 3.5 + (i % 3) * 8.6, 3.5 + (i // 3) * 8.6
        tiles.append('<g class="w-tile" style="--i:%d">%s</g>' % (i, A.tile(cx, cy, 7, colour, glyph)))
    rips = "".join('<circle class="w-rip %s" style="--i:%d" cx="%g" cy="%g" r="2.6" fill="none" stroke="#79aaff" stroke-width=".45"/>'
                   % (c, i, x, y) for i, (c, x, y) in enumerate([("wo", 14.7, -49.5), ("wo", 49.8, -49.6),
                                                                 ("no", 19.4, -15), ("no", 46.8, -15)]))
    sc.append('<g class="sc" data-sc="kill">%s<g class="w-fit"%s>%s</g></g>' % (rips, fit((95, -31, 1), (97, -20.5, .62)), "".join(tiles)))

    # the D-pad: a press on the right arm each time the menu moves on
    sc.append('<g class="sc" data-sc="dpad"><circle class="w-press" cx="91" cy="23.5" r="2.9" fill="#5b9bff" opacity="0"/>'
              '<circle class="w-ok" cx="83" cy="23.5" r="4.6" fill="none" stroke="#79aaff" stroke-width=".5" opacity="0"/></g>')

    # the companion app: a phone comes in beside the device, an encrypted link draws between them
    pk = "".join('<g class="w-pk"><rect x="-2" y="-1.3" width="4" height="2.6" rx=".7" fill="#5b9bff" opacity=".25"/>'
                 '<rect x="-1.3" y="-.75" width="2.6" height="1.5" rx=".5" fill="#a9c8ff"/></g>' for _ in range(3))
    sc.append('<g class="sc" data-sc="link"><clipPath id="nds-link"><rect class="w-linkclip" x="-10" y="-80" width="150" height="200"/>'
              '</clipPath><path class="w-link" clip-path="url(#nds-link)" fill="none" stroke="#5b9bff" stroke-width=".7" '
              'stroke-dasharray="1.6 1.4" stroke-linecap="round" opacity=".85"/>%s<g class="w-lockp"><g class="w-lockb">%s</g></g>'
              '<g class="w-phone"><g class="w-phone-in">%s</g></g></g>'
              % (pk, lock_badge(A, 0, 0), phone(A, "nds-phone", 0, 0)))

    return ('<svg class="nd-world" viewBox="%s" data-vb="%s" data-vb-narrow="%s" aria-hidden="true" focusable="false">'
            '<defs><clipPath id="nds-phone"><rect width="240" height="480" rx="14"/></clipPath></defs>%s</svg>'
            % (STAGE_VB, STAGE_VB, STAGE_VB_NARROW, "".join(sc)))


def fix_inside(s):
    # nd_art's x-ray still names the D1's NFC chip; the D2 uses an ST25R3916
    return mark(s, r'>PN532<', '>ST25R3916<', 1)


def stage(A):
    svg = ('<svg class="nd-svg" viewBox="%s" data-vb="%s" data-vb-narrow="%s" '
           'role="img" aria-label="Concept drawing of the Phylax D2: a colour screen on the left, a D-pad with Home and Back '
           'on the right, and two folding antennas on top" focusable="false">' % (STAGE_VB, STAGE_VB, STAGE_VB_NARROW)
           + A.defs() + fix_inside(A.device("home", site=True)) + "</svg>")
    glow = "".join('<span data-tone="%s"></span>' % k for k in ("blue", "violet", "teal", "magenta", "green", "amber", "cyan", "rose"))
    return ('<div class="nd-glow" aria-hidden="true">%s</div><div class="nd-cam">%s%s</div>%s'
            % (glow, svg, live(A), world(A)))


HERO_VB = "-4 -52 126 110"


def hero(A):
    """The opening picture as stacked layers (the board, the antennas, the body, the glass, the keys), so the
    page can pull them apart and put them back together on the compositor."""
    full = A.SCREENS
    try:
        A.SCREENS = dict((k, full[k]) for k in HERO_SCREENS + ["boot"])
        body = A.device(HERO_SCREENS[0], site=True)
    finally:
        A.SCREENS = full
    inside = A.inside()
    if inside not in body:
        raise SystemExit("nd_art.device() no longer contains inside() as one piece; update hero()")
    body = body.replace(inside, "")
    head = '<g class="nd-device">'
    if not (body.startswith(head) and body.endswith("</g>")):
        raise SystemExit("nd_art.device() no longer starts with the nd-device group; update hero()")
    kids = children(body[len(head):-4])
    fi = [i for i, k in enumerate(kids) if k.startswith('<g class="nd-front">')]
    if len(fi) != 1 or 'data-k="subghz"' not in kids[0] or 'data-k="lora"' not in kids[1]:
        raise SystemExit("nd_art.device() parts are not in the expected order; update hero()")
    front = children(kids[fi[0]][len('<g class="nd-front">'):-4])
    if 'data-k="screen"' not in front[1]:
        raise SystemExit("nd_art.device() front is not in the expected order; update hero()")
    gx, gy, gw, gh = A.GLASS
    board = fix_inside(inside).replace('class="nd-inside" opacity="0"', 'class="nd-inside"')
    layers = [("board", A.defs() + board),
              ("ant", "".join(kids[:2])),
              ("body", "".join(kids[2:fi[0]])),
              ("glass", "".join(front[:2]) + '<rect class="ndh-off" x="%g" y="%g" width="%g" height="%g" rx="1.6" fill="#040507" '
               'opacity="0"/>' % (gx, gy, gw, gh)),
              ("keys", "".join(front[2:])),
              ("fx", '<defs><clipPath id="nd-fxcase"><rect width="%g" height="%g" rx="8.5"/></clipPath>'
               '<linearGradient id="nd-fxsweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/>'
               '<stop offset=".5" stop-color="#fff" stop-opacity=".13"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>'
               '</linearGradient></defs><g clip-path="url(#nd-fxcase)"><g transform="skewX(-18)"><rect class="sweep-band" '
               'x="-40" y="-20" width="30" height="96" fill="url(#nd-fxsweep)"/></g></g>' % (A.CASE_W, A.CASE_H))]
    out = "".join('<svg class="nd-svg ndh-l" data-l="%s" viewBox="%s" aria-hidden="true" focusable="false">%s</svg>'
                  % (k, HERO_VB, v) for k, v in layers)
    # the radios coming on: a ring at the top of each antenna, as % of the frame
    rips = "".join('<span class="ndh-rip" style="left:%.2f%%;top:%.2f%%;--i:%d"></span>' % ((x + 4) / 126 * 100, (y + 52) / 110 * 100, i)
                   for i, (x, y) in enumerate([(14.7, -49.5), (49.8, -49.6)]))
    return prefix_ids('<div class="ndh-stack" role="img" aria-label="Concept art of the Phylax D2: a dark handheld with a colour '
                      'screen on its left showing the RPCortex menus, a D-pad with Home and Back on its right, and two folding '
                      'antennas on top"><span class="ndh-shadow"></span>%s%s</div>' % (out, rips))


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
    ap.add_argument("--art", default=os.path.join(ROOT, "..", "hardware", "nova-d2", "promo"),
                    help="the folder holding nd_art.py (default: ../hardware/nova-d2/promo beside this repository)")
    ap.add_argument("--site", nargs="?", const=os.path.join(ROOT, "..", "RPCortex-site"), default=None,
                    help="also write the companion picture into the rpc.phylaxlabs.app repository "
                         "(default with no value: ../RPCortex-site beside this repository)")
    a = ap.parse_args()
    A = load_art(a.art)
    A.GLYPHS.update(EXTRA_GLYPHS)          # in this process only; nd_art.py is not touched
    A.SCREENS = dict(A.SCREENS, **extra_screens(A))

    with open(PAGE, encoding="utf-8") as f:
        text = f.read()
    new = text
    if "<!-- d2-hero -->" in new:
        new = inject(new, "d2-hero", hero(A))
    new = inject(new, "d2-stage", stage(A))
    comp = companion(A)
    if "<!-- d2-companion -->" in new:
        new = inject(new, "d2-companion", comp)
    for n, colour, name in TILES:
        new = inject(new, "d2-ico-%s" % n, icon(A, n, colour, name))
    if new != text:
        with open(PAGE, "w", encoding="utf-8") as f:
            f.write(new)
    print("d2.html", "updated" if new != text else "unchanged")
    if a.site:
        sp = os.path.join(a.site, "site", "pages", "nova-d2.html")
        with open(sp, encoding="utf-8") as f:
            st = f.read()
        sn = inject(st, "nd-companion", comp, sp)
        if sn != st:
            with open(sp, "w", encoding="utf-8") as f:
                f.write(sn)
        print("nova-d2.html", "updated" if sn != st else "unchanged")


if __name__ == "__main__":
    main()
