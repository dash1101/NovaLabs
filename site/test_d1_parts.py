#!/usr/bin/env python3
"""The part picker (d1-parts.html): every build it can make goes through its own rules, and the answers are checked
here against the pin tables, in Python and by other code than the rules themselves.

    python3 site/test_d1_parts.py [--browser PATH] [--rpcortex DIR --packages DIR --parts-ref REF --released-ref REF]

Needs playwright and a Chromium, because the rules are the page's own script. The last test compares the copied table
of parts with the software. Without the software's repository beside this one it is SKIPPED, and says so.
"""

import http.server
import itertools
import json
import os
import random
import sys
import threading
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import d1_parts  # noqa: E402
import docs_parts  # noqa: E402

BROWSER = None
SOFTWARE = []
HEADER = {h for h in docs_parts.HEADER if isinstance(h, int)}
SHARED = {"sda", "scl", "spi_sck", "spi_mosi", "spi_miso"}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=d1_parts.ROOT, **k)

    def log_message(self, *a):
        pass


class Picker(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from playwright.sync_api import sync_playwright
        cls.data = d1_parts.page_data()
        cls.part = {p["id"]: p for p in cls.data["parts"]}
        cls.usual = docs_parts.board_pins("pico2w")          # the wiring guide's table, not the picker's data
        cls.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Quiet)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.url = "http://127.0.0.1:%d/d1-parts.html" % cls.server.server_port
        cls.pw = sync_playwright().start()
        cls.chrome = cls.pw.chromium.launch(executable_path=BROWSER) if BROWSER else cls.pw.chromium.launch()
        cls.page = cls.chrome.new_page()
        cls.errors = []
        cls.page.on("pageerror", lambda e: cls.errors.append(str(e)))
        cls.page.on("console", lambda m: cls.errors.append(m.text) if m.type in ("error", "warning") else None)
        cls.page.goto(cls.url)

    @classmethod
    def tearDownClass(cls):
        cls.chrome.close()
        cls.pw.stop()
        cls.server.shutdown()

    def solve(self, choices):
        """The page's own rules, for many choices at once."""
        return self.page.evaluate("""cs => cs.map(c => { const r = D1Parts.solve(c);
            return [r.ok, r.pins, r.problems, r.moves, r.ok ? D1Parts.commands(c, r) : [], r.free]; })""", choices)

    def all_parts(self):
        ways = []
        for j in self.data["jobs"]:
            ids = [p["id"] for p in self.data["parts"] if p["job"] == j["slug"]]
            ways.append(ids if j["required"] else [None] + ids)
        return [[i for i in c if i] for c in itertools.product(*ways)]

    def good(self, choice, pins, moves, cmds, free):
        """Everything that has to be true of a build the picker allows."""
        need = {s for i in choice["parts"] for s in self.part[i]["pins"]}
        self.assertTrue(need <= set(pins), "a wire without a pin: %s" % (need - set(pins)))
        self.assertEqual(len(set(pins.values())), len(pins), "a pin used twice: %s" % pins)
        self.assertTrue(set(pins.values()) <= HEADER, "a pin the board does not have: %s" % pins)
        self.assertEqual(set(free), HEADER - set(pins.values()))
        for s, g in self.usual.items():                      # taken in the software, whether the part is there or not
            self.assertIn(s, pins)
            if s not in dict(moves):
                self.assertEqual(pins[s], g, s)
        self.assertEqual((pins["sda"] % 4, pins["scl"] - pins["sda"]), (0, 1))
        if "battery" in pins:
            self.assertIn(pins["battery"], (26, 27, 28))
        # typing the commands on a new device gives exactly these pins
        there = dict(self.usual)
        for c in cmds:
            w = c.split()
            if w[:3] == ["d1", "pins", "set"]:
                there[w[3]] = int(w[4])
        self.assertEqual(there, pins)
        self.assertEqual(cmds[0], "d1 display " + [i for i in choice["parts"] if self.part[i]["job"] == "screen"][0])
        self.assertEqual(cmds[-2:], ["d1 pins check", "d1 service restart"])
        self.assertFalse([c for c in cmds if " parts" in c], "a command the released version does not have")

    def test_every_board_and_part(self):
        combos, n = self.all_parts(), 0
        self.assertGreater(len(combos), 20000)
        for b in self.data["boards"]:
            for at in range(0, len(combos), 4000):
                cs = [{"board": b["id"], "parts": c, "pins": {}} for c in combos[at:at + 4000]]
                for c, (ok, pins, problems, moves, cmds, free) in zip(cs, self.solve(cs)):
                    n += 1
                    self.assertEqual(ok, b["runs"], "%s: %s" % (c, problems))
                    if ok:
                        self.good(c, pins, moves, cmds, free)
                    else:
                        self.assertTrue(problems and all(len(p["text"]) > 40 for p in problems), c)
        print("\n  %d builds" % n, file=sys.stderr)

    def test_moved_by_hand(self):
        """One wire of every part on every pin there is, then many at once."""
        rnd, combos, cs = random.Random(1), self.all_parts(), []
        for p in self.data["parts"]:
            base = ["ssd1309", "ec11"]
            for extra in ([], ["divider"], ["divider", "motor", "led", "ds1990"]):
                parts = [i for i in dict.fromkeys(base + [p["id"]] + extra)]
                if len({self.part[i]["job"] for i in parts}) != len(parts):
                    continue
                cs += [{"board": "pico2_w", "parts": parts, "pins": {s: g}} for s in p["pins"] for g in range(0, 31)]
        # a pin that another part has left is free, and still cannot do everything
        cs.append({"board": "pico2_w", "parts": ["ssd1309", "ec11", "cc1101", "divider"], "pins": {"cc_gdo0": 2, "battery": self.usual["cc_gdo0"]}})
        for _ in range(20000):
            parts = rnd.choice(combos)
            own = sorted({s for i in parts for s in self.part[i]["pins"]} - SHARED)
            cs.append({"board": "pico2_w", "parts": parts, "pins": {s: rnd.randrange(0, 31) for s in rnd.sample(own, rnd.randint(1, min(4, len(own))))}})
        seen, fine = {}, 0
        for at in range(0, len(cs), 4000):
            for c, (ok, pins, problems, moves, cmds, free) in zip(cs[at:at + 4000], self.solve(cs[at:at + 4000])):
                if ok:
                    fine += 1
                    self.good(c, pins, moves, cmds, free)
                    self.assertTrue(all(pins[s] == g for s, g in c["pins"].items()))
                else:
                    self.assertTrue(problems and all(p["text"] and p["code"] for p in problems), c)
                    for p in problems:
                        seen[p["code"]] = p["text"]
                    self.truly_wrong(c, pins, problems)
        self.assertGreater(fine, 100)
        self.assertEqual(set(seen), {"twice", "reserved", "adc", "group", "pins"})

    def truly_wrong(self, c, pins, problems):
        """A refusal has to be a real one."""
        codes = {p["code"] for p in problems}
        vals = list(pins.values())
        if "twice" in codes:
            self.assertLess(len(set(vals)), len(vals), c)
        if "reserved" in codes:
            self.assertFalse(set(vals) <= HEADER, c)
        if "adc" in codes:
            self.assertNotIn(pins["battery"], (26, 27, 28), c)
        if codes == {"group"}:
            self.assertTrue({"sda", "scl", "gps_tx", "gps_rx", "spi_sck", "spi_mosi", "spi_miso"} & set(c["pins"]), c)

    def test_battery_without_a_motor(self):
        """The software drives the motor's pin even when there is no motor, so it has to leave the battery's."""
        (ok, pins, _, moves, cmds, _), = self.solve([{"board": "pico2_w", "parts": ["ssd1309", "ec11", "divider"], "pins": {}}])
        self.assertTrue(ok)
        self.assertNotEqual(pins["vibe"], pins["battery"])
        self.assertIn("d1 pins set vibe %d" % pins["vibe"], cmds)

    def test_shared_wires_say_so(self):
        for p in self.data["parts"]:
            for name, sig, note in p["wires"]:
                if sig in ("spi_sck", "spi_mosi", "spi_miso"):
                    self.assertTrue(note.startswith("Shared"), (p["id"], name))

    def test_links(self):
        same = "#board=pico2&parts=sh1106,ec11,cc1101,neo-6m,led&pins=led:2"
        got = self.page.evaluate("h => { const r = D1Parts.fromLink(h); return [r.odd, D1Parts.toLink(r.choice)]; }", same)
        self.assertEqual(got, [False, same])
        start = "#board=pico2_w&parts=ssd1309,ec11"
        for bad in ("#board=toaster", "#parts=ssd1309,__proto__", "#board=constructor", "#parts=<img src=x onerror=alert(1)>", "#board=%zz",
                    "#pins=led:2", "#parts=&pins=enc_a:x", "#pins=sda:4"):
            odd, link = self.page.evaluate("h => { const r = D1Parts.fromLink(h); return [r.odd, D1Parts.toLink(r.choice)]; }", bad)
            self.assertTrue(odd, bad)
            self.assertEqual(link, start, bad)

    def test_the_page(self):
        pg = self.page
        pg.goto(self.url + "#board=pico2_w&parts=ssd1309,ec11,cc1101,nonsense")
        pg.reload()
        self.assertTrue(pg.is_visible("#d1p-odd"))
        self.assertTrue(pg.is_visible("#w-cc1101"))
        pg.focus("input[value=led]")
        pg.keyboard.press("Space")                           # by keyboard alone
        self.assertIn("led", pg.evaluate("location.hash"))
        pg.click("#mvd-led summary")
        pg.focus("#mv-led")
        pg.select_option("#mv-led", "4")                     # the GPS's pin, and there is no GPS
        self.assertIn("GPS", pg.inner_text("#d1p-why"))
        self.assertFalse(pg.is_visible("#d1p-rest"))
        self.assertEqual(pg.evaluate("document.activeElement.id"), "mv-led")
        pg.click("#d1p-why button")
        self.assertTrue(pg.is_visible("#d1p-rest"))
        pg.click("#d1p-more summary")
        for b in self.data["boards"]:
            pg.check("input[value=%s]" % b["id"])
            self.assertEqual(pg.is_visible("#d1p-why"), not b["runs"])
            if not b["runs"]:
                self.assertEqual(pg.inner_text("#d1p-why p"), b["why"])
        pg.click("#d1p-why button")
        pg.click("[data-set=all]")
        self.assertEqual(pg.locator("#d1p-cards article").count(), len({p["job"] for p in self.data["parts"]}))
        # what the page shows as wires is what the rules said
        pins = pg.evaluate("D1Parts.solve(D1Parts.fromLink(location.hash).choice).pins")
        text = pg.inner_text("#w-cc1101 .wires")
        self.assertIn("GPIO %d" % pins["cc_cs"], text)
        self.assertEqual(self.errors, [])

    def test_the_bar_on_a_phone(self):
        """It is there while choosing, and out of the way below the result, also after a jump."""
        pg = self.chrome.new_page(viewport={"width": 390, "height": 844})
        pg.goto(self.url)
        self.assertTrue(pg.is_visible(".d1p-bar"))
        pg.evaluate("window.scrollTo({top: document.body.scrollHeight, behavior: 'instant'})")
        pg.wait_for_selector(".d1p-bar", state="hidden", timeout=3000)
        pg.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
        pg.wait_for_selector(".d1p-bar", state="visible", timeout=3000)
        pg.close()

    def test_prices_add_up(self):
        got = self.page.evaluate("""() => { const b = D1Parts.shopping(D1Parts.starter()); return [b.low, b.high, b.open, b.list.map(x => x.name)]; }""")
        prices, _ = d1_parts.bom()
        self.assertEqual(got[:3], [sum(prices[n]["low"] for n in got[3]), sum(prices[n]["high"] for n in got[3]), 0])

    def test_totals(self):
        """The price list's totals are the sums of its rows, counted here straight from the page people see."""
        import re
        with open(os.path.join(d1_parts.ROOT, "docs", "d1", "bom.html"), encoding="utf-8") as f:
            text = f.read()
        tables = [re.findall(r"<tr><td>(.*?)</td></tr>", t, re.S) for t in re.findall(r"<tbody>(.*?)</tbody>", text, re.S)]
        rows = [[[re.sub(r"<[^>]+>", "", c) for c in r.split("</td><td>")] for r in t] for t in tables]
        low = high = 0
        for shown, table in zip(rows[0], rows[1:4], strict=True):
            for r in table:
                n = [int(x) for x in re.findall(r"\$(\d+)", r[2])]
                if not n:
                    self.assertEqual(r[2], "no price")
                    continue
                low, high = low + (n[0] if len(n) == 2 else 0), high + n[-1]
            self.assertEqual(shown[2], "$%d to $%d" % (low, high), shown[0])

    def test_lora_setting_for_the_us(self):
        """Every command for the US that people are given is inside 902 to 928 MHz and at least 500 kHz wide."""
        before = self.part["sx1276"]["before"]
        us = [c for where, c in before["lines"] if "US" in where]
        self.assertTrue(us)
        for c in us:
            _, _, mhz, sf, khz, cr = c.split()
            self.assertGreaterEqual(float(mhz) - int(khz) / 2000, 902)
            self.assertLessEqual(float(mhz) + int(khz) / 2000, 928)
            self.assertGreaterEqual(int(khz), 500)
            self.assertTrue(7 <= int(sf) <= 12 and 5 <= int(cr) <= 8)
        self.page.goto(self.url)
        self.page.click("[data-set=radios]")
        for box in ("#w-sx1276", "#d1p-before"):
            self.assertIn(us[0], self.page.inner_text(box))
        self.page.click("[data-set=starter]")
        self.assertEqual(self.page.inner_text("#d1p-before"), "")

    def test_words(self):
        with open(d1_parts.WORDS, encoding="utf-8") as f:
            words = f.read()
        self.assertNotIn("\u2014", words)
        self.assertNotIn("\u2013", words)
        self.assertNotIn("planned", words)

    def test_the_software_has_not_changed(self):
        a = d1_parts.arguments(SOFTWARE)
        if not (os.path.isdir(a.rpcortex) and os.path.isdir(a.packages)):
            self.skipTest("SKIPPED, NOT CHECKED: no RPCortex-v2 and RPCortex-repo here, so nobody compared the parts with the software")
        with open(d1_parts.TABLE, encoding="utf-8") as f:
            self.assertEqual(json.load(f), d1_parts.read_software(a), "run site/d1_parts.py --write and read the difference")


if __name__ == "__main__":
    args = sys.argv[1:]
    if "--browser" in args:
        i = args.index("--browser")
        BROWSER = args[i + 1]
        del args[i:i + 2]
    SOFTWARE = args
    unittest.main(argv=sys.argv[:1], verbosity=2)
