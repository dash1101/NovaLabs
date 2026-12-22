#!/usr/bin/env python3
"""Write the Phylax D2 concept art into site/pages/d2.html, and the tour's screens into img/d2/screens/.

    python3 site/d2_art.py                 use nd_art.py from ../hardware/phylax-d2/promo
    python3 site/d2_art.py --art DIR       use nd_art.py from DIR
    <python with playwright> site/d2_art.py --screens [--chrome PATH]
                                           also draw every screen the tour shows as an image

nd_art.py draws the D2 and its RPCortex screens for every picture of the device: the promo set,
the D2 page on rpc.phylaxlabs.app and this one. Nothing here redraws the device. This script only
picks screens, adds the screens nd_art does not have (125 kHz, iButton, a 2.4 GHz Wi-Fi page for
the RM2, Flipper files, the Phylax App Store, push-to-talk and the companion link, all built from its own
helpers), and fills the app icons on the summary tiles in the page (<!-- d2-ico-NN --> markers).

The tour is the 3D model now (js/d2-3d.js). Its screen shows the chapter's app: with --screens, each
screen a chapter names (data-s, and "killed" for the kill switch) is drawn at twice the panel's
320 x 240 in the brand fonts and written to img/d2/screens/<name>.webp.

With --site, the companion picture also goes into rpc.phylaxlabs.app's D2 page
(site/pages/phylax-d2.html in that repository, between <!-- nd-companion --> markers).

Run it again after nd_art.py changes, then rebuild with site/build.py.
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
        ("LoRa", "868/915 MHz"), ("NFC", "13.56 MHz"), ("125 kHz", "Read and emulate"), ("Infrared", "Send and learn")]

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


def store(A):
    """The Phylax App Store (planned): services for RPCortex, then apps for Phylax devices."""
    t, MONO, BODY = A.t, A.MONO, A.BODY
    o = [A.bg(), A.statusbar("Phylax App Store")]
    rows = [(40, "SERVICES · FOR RPCORTEX", STORE_SERVICES), (128, "APPS · FOR PHYLAX DEVICES", STORE_APPS)]
    for y0, head, items in rows:
        o.append(t(14, y0, head, 8.5, MONO, 600, "#7d8aa6", ls=1))
        for i, (name, desc, colour, g, state, col) in enumerate(items):
            y = y0 + 6 + i * 36
            o.append(A.card_row(y, 31))
            o.append(A.tile(29, y + 15.5, 22, colour, g))
            o.append(t(48, y + 14, name, 12, BODY, 600, "#eef2fa") + t(48, y + 25.5, desc, 8, MONO, 500, "#8d9ab3"))
            o.append(A.chip(300 - 70, y + 8, state, col, 70, state != "Installed"))
    o.append(t(160, 228, "On the device, or from RPCortex Studio", 9.5, MONO, 500, "#8d9ab3", "middle"))
    return "".join(o)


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


def write_screens(A, art, names, chrome):
    """Each screen at 640 x 480 (twice the panel), in the brand fonts, as WebP for the 3D screen."""
    from build_promo import font_css
    from playwright.sync_api import sync_playwright
    from PIL import Image
    out = os.path.join(ROOT, "img", "d2", "screens")
    os.makedirs(out, exist_ok=True)
    css = font_css(os.path.join(ROOT, "ds", "fonts"))
    with sync_playwright() as p:
        b = p.chromium.launch(**({"executable_path": chrome} if chrome else {}))
        pg = b.new_page(viewport={"width": 640, "height": 480})
        for n in names:
            if n not in A.SCREENS:
                raise SystemExit("no screen named %s" % n)
            words = re.findall(r">([^<]+)<", A.SCREENS[n]())
            if any("nova" in w.lower() for w in words):
                raise SystemExit("screen %s still says Nova: %r" % (n, words))
            svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 320 240">%s%s</svg>'
                   % (A.defs(), A.SCREENS[n]()))
            pg.set_content('<!doctype html><html><head><meta charset="utf-8"><style>%s html,body{margin:0;background:#000}'
                           'svg{display:block}</style></head><body>%s</body></html>' % (css, svg))
            pg.evaluate("document.fonts.ready.then(() => true)")
            png = os.path.join(out, n + ".png")
            pg.screenshot(path=png)
            Image.open(png).convert("RGB").save(os.path.join(out, n + ".webp"), quality=88, method=6)
            os.remove(png)
        b.close()
    print("img/d2/screens: %s" % ", ".join(names))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--art", default=os.path.join(ROOT, "..", "hardware", "nova-d2", "promo"),
                    help="the folder holding nd_art.py (default: ../hardware/phylax-d2/promo beside this repository)")
    ap.add_argument("--site", nargs="?", const=os.path.join(ROOT, "..", "RPCortex-site"), default=None,
                    help="also write the companion picture into the rpc.phylaxlabs.app repository "
                         "(default with no value: ../RPCortex-site beside this repository)")
    ap.add_argument("--screens", action="store_true", help="also write the tour's screens to img/d2/screens/")
    ap.add_argument("--chrome", default=os.environ.get("CHROMIUM"), help="Chromium for --screens (default: playwright's)")
    a = ap.parse_args()
    A = load_art(a.art)
    A.GLYPHS.update(EXTRA_GLYPHS)          # in this process only; nd_art.py is not touched
    A.SCREENS = dict(A.SCREENS, **extra_screens(A))

    with open(PAGE, encoding="utf-8") as f:
        text = f.read()
    new = text
    comp = companion(A)
    if "<!-- d2-companion -->" in new:
        new = inject(new, "d2-companion", comp)
    for n, colour, name in TILES:
        new = inject(new, "d2-ico-%s" % n, icon(A, n, colour, name))
    if new != text:
        with open(PAGE, "w", encoding="utf-8") as f:
            f.write(new)
    print("d2.html", "updated" if new != text else "unchanged")
    if a.screens:
        names = sorted(set(re.findall(r'data-s="([a-z0-9]+)"', new)) | {"killed"})
        write_screens(A, a.art, names, a.chrome)
    if a.site:
        sp = os.path.join(a.site, "site", "pages", "phylax-d2.html")
        with open(sp, encoding="utf-8") as f:
            st = f.read()
        sn = inject(st, "nd-companion", comp, sp)
        if sn != st:
            with open(sp, "w", encoding="utf-8") as f:
                f.write(sn)
        print("phylax-d2.html", "updated" if sn != st else "unchanged")


if __name__ == "__main__":
    main()
