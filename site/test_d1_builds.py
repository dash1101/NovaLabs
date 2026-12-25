#!/usr/bin/env python3
"""From the part picker to the simulator and back: a build in the simulator has exactly the parts that were picked.

    python3 site/test_d1_builds.py                    Chromium and Firefox
    python3 site/test_d1_builds.py --only chromium
    python3 site/test_d1_builds.py --breaks           break the pages on purpose: every fault has to be noticed

Needs a Python with playwright; --chrome PATH and --firefox PATH use a browser of your own. What is there is read off the
device itself: which pages its menus open, and what its own Hardware page draws for every module.
"""

import argparse
import functools
import http.server
import os
import random
import sys
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import d1_parts  # noqa: E402
import test_d1_sim as sim  # noqa: E402

# part: (the folder its page is in, the page's title) or None, and its row on the Hardware page
PARTS = {
    "pn532": (("Signals", "NFC cards"), "NFC"), "cc1101": (("Signals", "Sub-GHz"), "Sub-GHz"), "sx1276": (("Signals", "LoRa"), "LoRa"),
    "vs1838b": (("Signals", "Infrared"), "IR"), "neo-m8n": (("Tools", "GPS"), "GPS"), "dht11": (("Tools", "Climate"), "Climate"),
    "ds1990": (("Apps", "iButton"), "iButton"), "microsd": (None, "SD Card"), "piezo": (None, "Buzzer"), "motor": (None, "Vibration"),
    "led": (None, "Alert LED"), "divider": (None, "Battery"),
}
SAME = {"neo-6m": "neo-m8n", "nmea": "neo-m8n"}
SCREENS, PADS = ["ssd1309", "sh1106", "ssd1306"], ["ec11", "dpad"]

BROKEN = ["#board=toaster&parts=ssd1309,ec11", "#parts=ssd1309,ec11,toaster", "#parts=__proto__", "#board=constructor", "#parts=%zz", "#x=1",
          "#board=pico_w&parts=ssd1309,ec11", "#parts=ssd1309,sh1106,ec11", "#parts=ssd1309,ec11,led&pins=led:99", "#parts=ssd1309,ec11,led&pins=led:13",
          "#parts=ssd1309,ec11&pins=led:2", "#parts=<img src=x onerror=alert(1)>", "#board=pico2_w&board=pico2", "#parts=" + "led," * 300,
          "#parts=ssd1309,dpad,pn532,cc1101,sx1276,vs1838b,ds1990,neo-m8n,dht11,microsd,piezo,motor,led,divider"]

# The device, driven without waiting for the clock on the wall: a key, then its own time moved on.
DRIVE = """window.drive = (() => {
  const go = ms => { for (let t = 0; t < ms; t += 20) dev.sim_frame(20); };
  const key = (k, ms) => { dev.sim_key(k); go(ms || 260); };
  const body = () => Array.from(new Uint8Array(dev.memory.buffer, dev.sim_fb(), 1024)).slice(128).join();
  const home = () => { key(5, 500); };
  const open = name => {                       // a folder of the ring
    home();
    for (let i = 0; i < 6; i++) { key(3, 400); if (title() === name) return true; key(4, 400); key(1, 400); }
    return false;
  };
  const rows = name => {                       // the titles of the pages in a folder
    const seen = [];
    if (!open(name)) return ['no ' + name];
    for (let i = 0; i < 20; i++) {
      key(3, 300); const t = title(); key(4, 300);
      if (t === name || seen.includes(t)) break;   // nothing in it, or around the end
      seen.push(t); key(1, 200);
    }
    return seen;
  };
  const into = name => { for (let i = 0; i < 9; i++) { key(3, 300); if (title() === name) return true; key(4, 300); key(1, 200); } return false; };
  const hardware = () => {                     // module -> what its page draws under the title
    const out = {};
    if (!open('System') || !into('Device') || !into('Hardware')) return out;
    for (let i = 0; i < 20; i++) { key(3, 300); const t = title(); if (t in out) break; out[t] = body(); key(4, 300); key(1, 200); }
    return out;
  };
  return { go, key, body, open, into, rows, hardware };
})()"""

BREAKS = {
    "the module is told nothing": ("js/sim.js", "return !!m.sim_fit();", "return true;"),
    "a part goes missing on the way": ("js/sim.js", ".concat(known, ", ".concat(known.slice(0, -1), "),
    "the pins stay behind": ("js/sim.js", "return m[0] + '=' + m[1]; }))", "return m[0] + '=' + m[1]; }).slice(1))"),
    "a restart forgets the build": ("js/sim.js", "letGo(); start(); if (e.detail)", "letGo(); build = null; start(); if (e.detail)"),
    "a broken link is half believed": ("js/sim.js", "if (r.odd || !s.ok) {", "if (!s.ok) {"),
    "a build that cannot work is tried": ("js/sim.js", "if (r.odd || !s.ok) {", "if (r.odd) {"),
    "the way back drops the choice": ("js/sim.js", ".split('#')[0] + link;", ".split('#')[0];"),
    "the picker sends an old choice": ("js/d1-parts.js", "a.getAttribute('data-try') + toLink(state)", "a.getAttribute('data-try') + toLink(starter())"),
    "always the D-pad in front": ("js/sim.js", "choose(!build || of('input') === 'dpad');", "choose(true);"),
    "the software takes a D-pad for a knob": ("js/sim.js", "m.sim_pad(isPad ? 1 : 0)", "m.sim_pad(0)"),
    "the module is told of a part nobody wrote software for": ("js/sim.js", "return later.indexOf(id) < 0; })", "return true; })"),
    "nobody says what is left out": ("js/sim.js", "$('build-coming').hidden = !later.length;", "$('build-coming').hidden = true;"),
    "the words name other parts": ("js/sim.js", "parts.map(function (p) { return p.short; })", "parts.map(function (p) { return p.short; }).reverse()"),
    "the choice is written down": ("js/sim.js", "  readBuild();\n  showBuild();\n", "  readBuild();\n  showBuild(); localStorage.setItem('build', location.hash);\n"),
    "the choice is sent": ("js/sim.js", "  readBuild();\n  showBuild();\n", "  readBuild();\n  showBuild(); fetch('d1-sim.html?' + location.hash.slice(1));\n"),
    "a Pico 2 with Wi-Fi": ("css/d1-sim.css", ".sim-unit.no-radio #b-net", ".sim-unit.no-such #b-net"),
    "wider than a phone": ("css/d1-sim.css", ".sim-build-go {", ".sim-build { min-width: 420px; } .sim-build-go {"),
}


class Builds(sim.Run):
    quick = False

    def start(self, w=1280, h=900):
        data = d1_parts.page_data()
        self.part = {p["id"]: p for p in data["parts"]}
        self.board = {b["id"]: b for b in data["boards"]}
        self.next, self.says = data["next"], data["says"]
        sim.BREAKS.update(BREAKS)
        self.open(w, h, path="d1-parts.html")
        self.asked = []
        self.p.on("request", lambda r: self.asked.append(r.url + " " + (r.post_data or "")))
        self.missing = None

    def device(self, hash_):
        """The simulator with this address, loaded as a visitor does, and past its start."""
        self.p.goto("about:blank")
        self.p.goto(self.base + "d1-sim.html" + hash_)
        self.awake()

    def awake(self):
        self.p.wait_for_function("window.dev && dev.sim_title && document.getElementById('status').textContent === '' && document.getElementById('err').hidden")
        self.p.evaluate(DRIVE)
        self.p.evaluate("drive.go(6000)")

    def chips(self):
        return self.p.evaluate("Array.from(document.querySelectorAll('#build-parts li'), l => l.textContent)")

    def has(self, parts, board="pico2_w", what=""):
        """The device in front of us has these parts and no others."""
        what = what or " ".join([board] + parts)
        p, own = self.p, {SAME.get(i, i) for i in parts}
        self.ok(self.chips() == [self.board[board]["short"]] + [self.part[i]["short"] for i in sorted(parts, key=list(self.part).index)], "%s: the words say %s" % (what, self.chips()))
        rows = {f: p.evaluate("f => drive.rows(f)", f) for f in ("Signals", "Tools", "Apps", "Networks")}
        for i, (page, _) in PARTS.items():
            if page:
                self.ok((page[1] in rows[page[0]]) == (i in own), "%s: %s is %s in %s" % (what, page[1], "not" if i in own else "still", rows[page[0]]))
        self.ok(("Bluetooth" in rows["Networks"]) == (board == "pico2_w"), "%s: Networks has %s" % (what, rows["Networks"]))
        hard = p.evaluate("drive.hardware()")
        self.ok(all(row in hard for _, row in PARTS.values()), "%s: Hardware lists %s" % (what, list(hard)))
        for i, (_, row) in PARTS.items():
            self.ok((hard.get(row) == self.missing) == (i not in own), "%s: Hardware is wrong about %s" % (what, row))
        pad = "dpad" in parts
        self.ok(p.locator("#view-pad").is_visible() == pad and p.locator("#view-knob").is_visible() != pad, "%s: the wrong front" % what)
        self.ok(p.locator("#pick-pad").is_visible() is False, "%s: the switch between two fronts is there" % what)
        self.ok(p.locator("#build-warn").is_visible() == (pad and bool(self.next)), "%s: what it says about the next package" % what)
        self.ok(p.locator("#b-net").is_visible() == (board == "pico2_w"), "%s: the Wi-Fi switch" % what)

    def full(self, what, said):
        rows = self.p.evaluate("['Signals', 'Tools', 'Apps'].map(f => drive.rows(f)).flat()")
        self.ok(all(page[1] in rows for page, _ in PARTS.values() if page), "%s: not the full build: %s" % (what, rows))
        self.ok(self.p.locator("#build").is_visible() == said, "%s: %s" % (what, "nobody says so" if said else "it talks about a build"))
        self.ok(not self.p.locator("#build-full").is_visible() and self.p.locator("#pick-pad").is_visible() and not self.chips(), "%s: it still looks like a build" % what)

    def link(self, parts, board="pico2_w", pins=""):
        return "#board=%s&parts=%s%s" % (board, ",".join(sorted(parts, key=list(self.part).index)), "&pins=" + pins if pins else "")

    def controls_row(self):
        """What Settings, Parts draws, whose second row is the controls."""
        return self.p.evaluate("drive.open('System') && drive.into('Settings') && drive.into('Parts') && drive.body()")

    def all(self):
        self.start()
        p, opt = self.p, list(PARTS)
        # What the Hardware page draws for a part that is not fitted: the same words for each of them.
        self.device(self.link(["ssd1309", "ec11"]))
        hard = p.evaluate("drive.hardware()")
        self.missing = hard.get("NFC")
        self.has(["ssd1309", "ec11"])
        knob = self.controls_row()

        # The recommended set has no card reader, and the software says so by itself.
        p.goto("about:blank"); p.goto(self.base + "d1-parts.html"); p.click("[data-set=radios]")
        want = self.link(["ssd1309", "ec11", "cc1101", "sx1276"])
        self.ok(p.evaluate("location.hash") == want, "the recommended set: " + p.evaluate("location.hash"))
        self.device(want)
        self.has(["ssd1309", "ec11", "cc1101", "sx1276"], what="the recommended set")

        # Parts whose software is still being written: the simulator opens without them, says so, and keeps them for the way back.
        soon = [i for i in self.part if self.part[i].get("coming")]
        for own, shown in ((["dht22", "scd4x", "rc522"], ["ssd1309", "dpad", "cc1101", "led"]), (["ili9341"], ["ssd1309", "ec11", "cc1101"]), (["cardkb-only"], ["ssd1309", "ec11", "cc1101", "led"])):
            if not set(own) <= set(soon):
                continue
            want = self.link([i for i in shown if self.part[i]["job"] != self.part[own[0]]["job"]] + own, pins="led:14" if own == ["cardkb-only"] else "")
            p.goto("about:blank"); p.goto(self.base + "d1-parts.html" + want)
            p.click(".d1p-panel [data-try]"); p.wait_for_url("**/d1-sim*"); self.awake()
            self.has(shown, what="with " + " ".join(own))
            said = p.inner_text("#build-coming")
            self.ok(p.locator("#build-coming").is_visible() and all(self.part[i]["short"] in said for i in own), "the simulator does not say what is left out: " + said)
            self.ok(("in place of" in said) == (own in (["ili9341"], ["cardkb-only"])), "about what stands in: " + said)
            p.click("#build-change"); p.wait_for_url("**/d1-parts*")
            self.ok(p.evaluate("location.hash") == want, "a part in development is lost on the way back")
        self.device(self.link(["ssd1309", "ec11"]))
        self.ok(not p.locator("#build-coming").is_visible(), "it speaks of parts in development, and there are none")

        # From the picker to the simulator, a restart, and back, with the choice kept each time.
        p.goto(self.base + "d1-parts.html")
        p.check("input[value=sh1106]"); p.check("input[value=dpad]")
        for j in ("nfc", "subghz", "led", "battery"):
            p.check("input[type=checkbox][value=%s]" % j)
        p.click("#mvd-led summary"); p.select_option("#mv-led", "3")
        want = self.link(["sh1106", "dpad", "pn532", "cc1101", "led", "divider"], pins="led:3")
        self.ok(p.evaluate("location.hash") == want, "the picker's address: " + p.evaluate("location.hash"))
        self.ok(p.locator("#d1p-next-pick").all_inner_texts() == ([self.next] if self.next else []), "the picker says nothing about the next package")
        p.click(".d1p-panel [data-try]"); p.wait_for_url("**/d1-sim*")
        self.awake()
        self.has(["sh1106", "dpad", "pn532", "cc1101", "led", "divider"], what="from the picker")
        p.click("#b-reset"); p.wait_for_timeout(400); self.awake()
        self.has(["sh1106", "dpad", "pn532", "cc1101", "led", "divider"], what="after a restart")
        self.ok(p.evaluate("location.hash") == want, "the simulator's address: " + p.evaluate("location.hash"))
        p.keyboard.press("Tab")
        p.evaluate("location.hash = '#main'"); p.wait_for_timeout(150)
        self.ok(p.evaluate("location.hash") == want, "a jump inside the page takes the build out of the address")
        p.click("#build-change"); p.wait_for_url("**/d1-parts*")
        self.ok(p.evaluate("location.hash") == want and p.is_checked("input[value=dpad]") and p.is_checked("input[value=led]") and not p.is_checked("input[value=lora]"), "the choice is lost on the way back")
        p.check("input[value=ec11]"); p.uncheck("input[type=checkbox][value=nfc]")
        # Pin 3 was free for the light only because the D-pad's package knows that the DHT11 is missing.
        if not self.says:
            self.ok(not p.locator("[data-try]").first.is_visible(), "a build that cannot work can be tried")
            p.click("#d1p-why button")
        p.click(".d1p-end [data-try]"); p.wait_for_url("**/d1-sim*")
        self.awake()
        self.has(["sh1106", "ec11", "cc1101", "led", "divider"], what="the second time")
        p.click("#build-full"); p.wait_for_function("location.hash === ''"); self.awake()
        self.full("the full build", False)
        # The full build has a switch, and the software hears of it.
        pad = self.controls_row()
        p.click("#pick-knob"); p.wait_for_timeout(300)
        turned = self.controls_row()
        self.ok(pad and turned and pad != turned, "the software does not know that the knob is in front")
        self.ok(bool(knob), "no Parts page")
        # A wire that was moved is moved on the device: its Hardware page names another pin.
        light = []
        for pin in ("led:3", "led:4"):
            self.device(self.link(["sh1106", "dpad", "led"], pins=pin))
            light.append(p.evaluate("drive.hardware()['Alert LED']"))
        self.ok(light[0] and light[1] and light[0] != light[1], "the device does not know where a wire was moved to")
        # Another build in the address of the page that is open.
        p.evaluate("h => { location.hash = h; }", self.link(["ssd1306", "dpad", "sx1276"], "pico2"))
        p.wait_for_timeout(400); self.awake()
        self.has(["ssd1306", "dpad", "sx1276"], "pico2", "an address typed in")

        for h in BROKEN[:3] + BROKEN[-1:] if self.quick else BROKEN:
            self.device(h)
            self.full(h[:60], True)
        if not self.quick:
            for n, i in enumerate(opt):                      # each part alone, and each one missing
                self.device(self.link([SCREENS[n % 3], PADS[n % 2], i]))
                self.has([SCREENS[n % 3], PADS[n % 2], i])
                rest = [o for o in opt if o != i]
                self.device(self.link([SCREENS[n % 3], "ec11"] + rest))
                self.has([SCREENS[n % 3], "ec11"] + rest)
            rnd = random.Random(23)
            done = 0
            while done < 10:
                parts = [rnd.choice(SCREENS), rnd.choice(PADS)] + rnd.sample(opt, rnd.randint(1, 11))
                if "neo-m8n" in parts and rnd.random() < .6:
                    parts[parts.index("neo-m8n")] = rnd.choice(["neo-6m", "nmea"])
                if "dpad" in parts and len({"led", "ds1990", "divider"} & set(parts)) > 1:
                    continue
                board = rnd.choice(["pico2_w", "pico2_w", "pico2"])
                self.device(self.link(parts, board))
                self.has(parts, board)
                done += 1

        # A phone, both themes.
        everything = self.link(["ssd1309", "ec11"] + opt)
        for w in (360, 320, 768):
            p.set_viewport_size({"width": w, "height": 740})
            for theme in ("dark", "light"):
                for path in ("d1-sim.html" + everything, "d1-parts.html" + self.link(["sh1106", "dpad", "cc1101"])):
                    p.goto("about:blank"); p.goto(self.base + path); p.evaluate("t => document.documentElement.setAttribute('data-theme', t)", theme)
                    p.wait_for_timeout(200)
                    self.ok(p.evaluate("document.documentElement.scrollWidth <= innerWidth"), "%d wide, %s: %s scrolls sideways" % (w, theme, path[:11]))
                    low = p.evaluate("""() => Array.from(document.querySelectorAll('#build a, .d1p-pics label')).filter(e => e.offsetParent).map(e => e.getBoundingClientRect().height)""")
                    self.ok(low and min(low) >= 44, "%d wide: something to press is only %s high" % (w, low))
        # The choice is between the two pages and nobody else.
        self.ok(not [u for u in self.asked if "parts=" in u or "sh1106" in u], "the choice was sent: %s" % [u for u in self.asked if "parts=" in u][:1])
        kept = p.evaluate("Object.keys(localStorage).concat(Object.keys(sessionStorage), document.cookie ? ['cookie'] : [])")
        self.ok(not kept, "something is stored: %s" % kept)
        self.ctx.close()
        # Leaving a page before it has faded in is this test's doing, and Chromium remarks on it.
        noise = [n for n in self.noise if "Transition was skipped" not in n]
        self.ok(not noise, "the console says: %s" % noise[:3])
        return self


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--only", choices=("chromium", "firefox"))
    ap.add_argument("--chrome"); ap.add_argument("--firefox")
    ap.add_argument("--breaks", nargs="?", const="", metavar="WORDS", help="only the ones with these words in them")
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(sim.Quiet, directory=sim.ROOT))
    srv.handle_error = lambda *a: None              # a page that is left while it still loads
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/" % srv.server_port
    fail = 0
    with sync_playwright() as pw:
        for name, path in (("chromium", a.chrome), ("firefox", a.firefox)):
            if a.only and a.only != name:
                continue
            b = getattr(pw, name).launch(**({"executable_path": path} if path else {}))
            t = time.time()
            if a.breaks is not None:
                for what in (n for n in BREAKS if a.breaks in n):
                    r = Builds(b, name, base, what)
                    r.quick = True
                    try:
                        seen = r.all().bad
                    except Exception as e:
                        seen = r.bad + [str(e).split("\n")[0]]
                    fail += not seen
                    print("  %-40s %s" % (what, "noticed: " + "; ".join(s[:150] for s in seen[:2]) if seen else "NOT NOTICED"), flush=True)
            else:
                r = Builds(b, name, base).all()
                fail += len(r.bad)
                print("%s: %d checks, %d failed, %d s" % (name, r.n, len(r.bad), time.time() - t), flush=True)
                for line in r.bad[:40]:
                    print("  FAIL " + line)
            b.close()
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())
