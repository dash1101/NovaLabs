#!/usr/bin/env python3
"""Does "Try it" land where the card says?

    CHROMIUM=<path> <a Python with playwright> site/test_d2_open.py [--sim DIR] [--shots DIR]

It opens the D2 simulator at every address the features page links to (?open= and ?try=, from the tables in d2-sim/d2.js),
waits, and looks at the page the D2 is on. Then the edges: a name nobody knows, a key pressed on the way, no address at all.
--sim tries another copy of the simulator, with what is only in the newer interface.
"""
import argparse
import functools
import http.server
import os
import re
import sys
import threading

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import d2_features  # noqa: E402

ROOT = os.path.dirname(HERE)
# Where each address ends: the title, and the line it stands on where that matters. A name that is missing here fails.
OPEN = {
    "wifi": "Wi-Fi scan", "bluetooth": "Bluetooth", "subghz": "Sub-GHz", "lora": "LoRa", "nfc": "NFC", "125khz": "125 kHz", "infrared": "Infrared",
    "messages": "Messages", "maps": "Maps", "browser": "Browser", "weather": "Weather", "notes": "Notes", "stack": "Signal Stack", "gps": "GPS",
    "wardrive": "Wardrive", "battery": "Battery", "files": "Files", "store": "Phylax App Store", "shell": "Shell", "tailnet": "Tailnet", "capture": "Capture",
    "settings": "Settings", "tasks": "Task Manager", "about": "About", "quick": "Home",
    "music": "Music", "directions": "Spoken directions", "route": "Maps", "lightning": "Lightning", "together": "Together",
    "clock": "Clock", "timer": "Timer", "calculator": "Calculator", "addons": "Add-ons", "alerts": "Alerts", "chat": "Juniper", "group": "Night hike", "room": "Trail",
    "person": "Contact", "share": "Share my position", "contacts": "Contacts", "sensors": "Sensors", "hours": "Next hours", "ibutton": "iButton",
    "remotes": "Files: my-tv.ir", "badusb": "Files: New BadUSB script", "health": "Battery: Health", "theme": "Theme", "light": "Settings: Light mode",
    "wallpaper": "Behind Home", "upright": "Settings: Upright", "sound": "Sound", "tones": "Ringing sound", "quiet": "Sound: Quiet hours",
    "feel": "Settings: Vibration", "listen": "Settings: Listen only", "lock": "Lock", "ssh": "Lock: Computers may log in", "sos": "SOS", "rules": "Radio rules",
    "computers": "Computers", "backup": "Backup", "reset": "Factory reset",
    "replies": "Juniper: Write a message", "writing": "Writing", "units": "Settings: Units",
}
# A page that each button of the cards comes past, within some seconds of the page being there.
TRY = {
    "tour": "Home", "setup": "Setup", "memo": "Voice memo", "pair": "Pair", "ring": "Ring", "santa": "Ring", "tasks": "Shell", "switch": "Sub-GHz", "pictures": "Files",
    "pdf": "Files", "friend": "Maps", "power": "Home", "sos": "SOS", "drive": "Drives, tracks", "standby": "Home", "saver": "Battery saver", "lock": "",
}
FAILED = []


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def ok(what, good, more=""):
    if not good:
        FAILED.append(what)
    print("%s %s%s" % ("ok  " if good else "FAIL", what, "" if more == "" else ": %s" % (more,)))


def main():
    from playwright.sync_api import sync_playwright
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--sim", default=os.path.join(ROOT, "d2-sim"))
    ap.add_argument("--shots")
    a = ap.parse_args()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=os.path.dirname(os.path.abspath(a.sim))))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/%s/" % (server.server_port, os.path.basename(os.path.abspath(a.sim)))
    # How bright the screen is on average, 0 to 255: the right page can be open on a screen that nobody painted.
    LIT = """() => { const x = document.createElement('canvas'); x.width = 80; x.height = 60; const k = x.getContext('2d');
        k.drawImage(document.getElementById('lcd'), 0, 0, 80, 60); const d = k.getImageData(0, 0, 80, 60).data; let s = 0;
        for (let i = 0; i < d.length; i++) if (i % 4 < 3) s += d[i]; return s / 14400; }"""
    where = "() => [d2.text(d2.sim.sim_title()), d2.text(d2.sim.sim_item())]"
    with sync_playwright() as p:
        b = p.chromium.launch(**({"executable_path": os.environ["CHROMIUM"]} if os.environ.get("CHROMIUM") else {}))
        g = b.new_page(viewport={"width": 1200, "height": 900})
        wrong = []
        g.on("pageerror", lambda e: wrong.append(str(e)))

        def go(query):
            g.goto(base + query)
            g.wait_for_function("() => window.d2 && document.querySelector('[data-ready]')", timeout=60000)

        def land(query, ms=1500):
            go(query)
            last, same = None, 0
            for _ in range(60):                                  # until it stands still
                g.wait_for_timeout(300)
                now = g.evaluate(where)
                same = same + 1 if now == last else 0
                last = now
                if same * 300 >= ms:
                    break
            if a.shots:
                g.screenshot(path=os.path.join(a.shots, re.sub(r"\W+", "-", query).strip("-") + "-.png"), clip=g.eval_on_selector("#lcd", "e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }"))
            return last
        with open(os.path.join(a.sim, "d2.js"), encoding="utf-8") as f:
            table = re.search(r"const AT = \{(.*?)\n\};", f.read(), re.S).group(1)
        for name, steps in re.findall(r"'?([\w-]+)'?: \[(.*?)\]", table):
            go("?open=" + name)
            g.wait_for_timeout(350)
            ok("?open=%s shows a picture at once" % name, g.evaluate(LIT) > 3, g.evaluate(LIT))
            got = land("?open=" + name)
            ok("?open=" + name, name in OPEN and got == (OPEN[name].split(": ") + [got[1]])[:2], got)
        # With the keyboard alone: a message written and sent, and a ready reply. Enter on "Write a message" once led back to the chat.
        at = "() => [d2.text(d2.sim.sim_title()), d2.text(d2.sim.sim_item()), d2.sim.sim_screen()]"
        shot = lambda n: a.shots and g.screenshot(path=os.path.join(a.shots, n + ".png"))

        def key(k, ms=500):
            g.keyboard.press(k, delay=70)
            g.wait_for_timeout(ms)
        land("?")
        g.wait_for_timeout(2000)
        key("Enter", 1200)                              # the lock screen, open to everybody at first
        for name in ("Messages", "Juniper"):
            for _ in range(12):
                if g.evaluate(at)[1] == name:
                    break
                key("ArrowRight" if name == "Messages" else "ArrowDown", 350)
            key("Enter", 1000)
        chat = g.evaluate(at)
        ok("keyboard alone: Messages, then a chat", chat[0] == "Juniper", chat)
        key("Enter", 1000)
        list_ = g.evaluate(at)
        ok("Enter: the ready replies", list_[1] == "Write a message", list_)
        key("Enter", 1000)
        letters = g.evaluate(at)
        ok("Enter on Write a message opens the letters", letters[0] == "Juniper" and letters[2] not in (chat[2], list_[2]), letters)
        shot("letters")
        g.keyboard.type("Bringing the red lantern", delay=60)
        key("Enter", 5000)
        ok("Enter sends it, and the chat is back", g.evaluate(at)[2] == chat[2], g.evaluate(at))
        shot("sent")
        key("Enter", 1000)
        key("ArrowDown")
        reply = g.evaluate(at)
        key("Enter", 5000)
        ok("a ready reply goes with one press more", reply[1] not in ("", "Write a message") and g.evaluate(at)[2] == chat[2], (reply, g.evaluate(at)))
        shot("reply")
        names = d2_features.demos()
        links = sorted({d2_features.address(x, names) for _, x in d2_features.everything(d2_features.shown())} - {""})
        with open(os.path.join(a.sim, "index.html"), encoding="utf-8") as f:
            here = re.findall(r'data-try="(\w+)"', f.read())
        ok("every card's address is one of these", all(u[6:] in OPEN if u.startswith("?open=") else u[5:] in TRY for u in links), links)
        for name in TRY:
            if name not in here:
                print("     ?try=%s: only in the newer interface" % name)
                continue
            go("?try=" + name)
            seen = False
            for _ in range(120):
                seen = seen or g.evaluate(where)[0] == TRY[name]
                if seen:
                    break
                g.wait_for_timeout(100)
            ok("?try=" + name, seen, g.evaluate(where))
            if a.shots:
                g.screenshot(path=os.path.join(a.shots, "try-%s.png" % name))
        plain = land("")                                         # the start as it always is
        for query in ("?open=", "?open=nowhere", "?open=toString", "?try=nowhere", "?try=constructor", "?try=%22%5D", "?open=%3Cb%3E"):
            ok(query + " starts as without it", land(query) == plain, g.evaluate(where))
        go("?open=reset")                                        # a visitor's key on the way ends it
        g.keyboard.press("ArrowDown")
        g.wait_for_timeout(3000)
        ok("a key pressed on the way stops it", g.evaluate(where)[0] == "Settings", g.evaluate(where))
        go("?try=pictures")
        g.wait_for_timeout(600)
        g.keyboard.press("h")
        g.wait_for_timeout(4000)
        ok("and a demonstration, too", g.evaluate(where)[0] in ("Home", "Tools") and not g.locator("[data-try][aria-pressed=true]").count(), g.evaluate(where))
        ok("no errors on the page", not wrong, wrong[:3])
        b.close()
    server.shutdown()
    print("%d failed" % len(FAILED) if FAILED else "all of it works")
    return 1 if FAILED else 0


if __name__ == "__main__":
    sys.exit(main())
