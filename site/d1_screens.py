#!/usr/bin/env python3
"""Take pictures of the Phylax D1's screen from the simulator, into img/d1/sim/.

    python3 site/d1_screens.py                 the ones on the Phylax D1 page
    python3 site/d1_screens.py new-send        only this
    python3 site/d1_screens.py --guides --wasm OLD.wasm    the ones in the guides
    --chrome PATH                              a Chromium to use instead of playwright's own

Needs a Python with playwright. It presses the keys listed below in a simulator module. The Phylax D1 page's
pictures come from sim/phylaxd1-sim.wasm, the one the simulator page runs: after a new one, run this, look at
them, and build the site. The guides are about version 1.9.0, whose menus are different, so theirs need that
version's module (it is in this repository's history); home, wifi, subghz and dice are among them, and are
not made here.
"""

import argparse
import base64
import os
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# A key each: the numbers of nova::Event, as js/sim.js has them.
KEYS = {"cw": 1, "ccw": 2, "sel": 3, "back": 4, "home": 5, "hold": 6, "homehold": 7, "sendhold": 6}

# The Phylax D1 page, with the interface the simulator page shows.
PAGE_STEPS = [
    "!new-home",
    "sel !new-signals sel sel w5000 !new-captured",
    "sel sel cw sel sel sendhold w300 !new-send",
]

# The guides, version 1.9.0. From the home screen: folders and apps are rings, and one step of "ccw" is the next one.
# wN waits N milliseconds of the device's time, key*N presses it N times, !name takes the picture.
STEPS = [
    "@boot w3100 !boot",
    "homehold !power",
    "sel sel w6000 !wifi-status",
    "sel ccw*2 sel w16000 !ble cw sel !ble-device sel w8000 !locate",
    "sel ccw*5 sel w1000 sel w12000 !wardrive",
    "sel ccw*6 sel w1000 sel w9000 !nfc-read cw sel w12000 !nfc-dump",
    "sel ccw*7 sel w1000 !ir",
    "sel ccw*8 sel w3000 sel w9000 cw*2 sel !keyboard hold w1500 cw sel w500 !sub-library sel !sub-menu",
    "sel ccw*10 sel w3000 sel !messages-pick cw sel w5000 !messages",
    "ccw sel sel w6000 !gps",
    "ccw sel ccw sel w6000 !climate",
    "ccw*2 sel sel w2000 !files",
    "ccw*2 sel ccw*6 sel w6000 !media",
    "ccw*2 sel ccw*9 sel w2000 !totp",
    "ccw*3 sel sel w2000 !hardware",
    "ccw*3 sel ccw*4 sel w9000 !updates",
    "ccw*3 sel ccw*6 sel w1000 !display",
    "ccw*3 sel ccw*7 sel w1000 !home-settings",
    "ccw*3 sel ccw*9 sel w1000 !security",
]

START = """async ([b64, wait]) => {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const m = (await WebAssembly.instantiate(bytes, {})).instance.exports;
  m._initialize();
  window.m = m;
  m.sim_init(Date.UTC(2026, 11, 22, 14, 30) / 1000);
  window.run = ms => { for (let i = 0; i < ms; i += 20) m.sim_frame(20); };
  window.key = k => { m.sim_key(k); run(400); };
  window.panel = () => Array.from(new Uint8Array(m.memory.buffer, m.sim_fb(), 1024));
  run(wait);
}"""


def png(panel, path, scale=4, on=(214, 238, 255), off=(4, 8, 14)):
    """The panel's memory (8 pages of 128 columns, bit 0 on top) as a two-color picture."""
    w, h = 128 * scale, 64 * scale
    rows = b""
    for y in range(64):
        bits = "".join(str(panel[(y >> 3) * 128 + x] >> (y & 7) & 1) * scale for x in range(128))
        rows += (b"\0" + int(bits, 2).to_bytes(w // 8, "big")) * scale

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 1, 3, 0, 0, 0))
                + chunk(b"PLTE", bytes(off) + bytes(on)) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def main():
    from playwright.sync_api import sync_playwright
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("names", nargs="*")
    ap.add_argument("--chrome")
    ap.add_argument("--guides", action="store_true", help="the guides' pictures; needs --wasm")
    ap.add_argument("--wasm", default=os.path.join(ROOT, "sim", "phylaxd1-sim.wasm"))
    a = ap.parse_args()
    if a.guides and a.wasm == ap.get_default("wasm"):
        ap.error("--guides needs --wasm: the module of the version the guides are about")
    with open(a.wasm, "rb") as f:
        module = base64.b64encode(f.read()).decode()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=a.chrome) if a.chrome else p.chromium.launch()
        for steps in STEPS if a.guides else PAGE_STEPS:
            steps = steps.split()
            if a.names and not any(s[1:] in a.names for s in steps if s[0] == "!"):
                continue
            page = browser.new_page()
            page.evaluate(START, [module, 0 if steps[0] == "@boot" else 8000])
            for s in steps:
                if s[0] == "@":
                    continue
                if s[0] == "!":
                    if not a.names or s[1:] in a.names:
                        png(page.evaluate("panel()"), os.path.join(ROOT, "img", "d1", "sim", s[1:] + ".png"))
                        print(s[1:])
                elif s[0] == "w":
                    page.evaluate("ms => run(ms)", int(s[1:]))
                else:
                    name, _, n = s.partition("*")
                    if name == "sendhold":
                        page.evaluate("m.sim_hold(1)")
                    for _ in range(int(n or 1)):
                        page.evaluate("k => key(k)", KEYS[name])
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
