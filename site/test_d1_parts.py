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
        cls.soon = [p["id"] for p in cls.data["parts"] if p.get("coming")]     # their software is still being written
        cls.done = [p for p in cls.data["parts"] if not p.get("coming")]
        cls.usual = docs_parts.board_pins("pico2w")          # the wiring guide's table, not the picker's data
        cls.pad = dict(cls.usual, **docs_parts.dpad_pins())  # with the D-pad's own table over it
        cls.wires = {j["slug"]: {s for p in cls.done if p["job"] == j["slug"] for s in p["pins"] if s in cls.usual}
                     for j in cls.data["jobs"] if j["slug"] != "input"}
        cls.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Quiet)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.url = "http://127.0.0.1:%d/d1-parts.html" % cls.server.server_port
        cls.pw = sync_playwright().start()
        cls.chrome = cls.pw.chromium.launch(executable_path=BROWSER) if BROWSER else cls.pw.chromium.launch()
        cls.page = cls.chrome.new_page()
        cls.errors = []
        cls.page.on("pageerror", lambda e: cls.errors.append(str(e)))
        cls.page.on("console", lambda m: cls.errors.append(m.text) if m.type in ("error", "warning") and "link preload" not in m.text else None)
        cls.page.goto(cls.url)

    @classmethod
    def tearDownClass(cls):
        cls.chrome.close()
        cls.pw.stop()
        cls.server.shutdown()

    def solve(self, choices):
        """The page's own rules, for many choices at once."""
        return self.page.evaluate("""cs => cs.map(c => { const r = D1Parts.solve(c);
            return [r.ok, r.pins, r.problems, r.moves, r.ok ? D1Parts.commands(c, r) : [], r.free,
                    {used: r.used, kept: r.kept, aside: r.aside, open: r.open, undecided: r.undecided, words: D1Parts.count(r),
                     fix: r.ok ? null : (f => f && [f.label, D1Parts.solve(f.choice).ok])(D1Parts.fix(c))}]; })""", choices)

    def all_parts(self):
        ways = []
        for j in self.data["jobs"]:
            ids = [p["id"] for p in self.done if p["job"] == j["slug"]]
            if not ids:
                continue
            ways.append(ids if j["required"] else [None] + ids)
        return [[i for i in c if i] for c in itertools.product(*ways)]

    def frees(self, choice):
        """Can the software of this build be told that a part is missing? From the version with the D-pad on."""
        return self.data["says"] or "dpad" in choice["parts"]

    def takes(self, choice):
        """The wires a build of finished parts takes then. Its software can be told that a part is missing, which frees that
        part's pins; the two that belong to no part stay taken."""
        return {s for i in choice["parts"] for s in self.part[i]["pins"]} | {"killsw", "ir_tx"}

    def good(self, choice, pins, moves, cmds, free, sums):
        """Everything that has to be true of a build the picker allows."""
        need = {s for i in choice["parts"] for s in self.part[i]["pins"]}
        self.assertTrue(need <= set(pins), "a wire without a pin: %s" % (need - set(pins)))
        self.assertEqual(len(set(pins.values())), len(pins), "a pin used twice: %s" % pins)
        self.assertTrue(set(pins.values()) <= HEADER, "a pin the board does not have: %s" % pins)
        self.assertEqual(set(free), HEADER - set(pins.values()))
        self.adds_up(choice, need, pins, free, sums)
        pad = self.frees(choice)
        usual = {s: g for s, g in self.pad.items() if s in self.takes(choice)} if pad else self.usual
        d1 = "phylaxd1" if pad else "d1"
        if pad:
            self.assertEqual(set(pins), self.takes(choice))
            self.assertEqual(cmds[1], "phylaxd1 input " + ("dpad" if "dpad" in choice["parts"] else "knob"))
            # whose usual pin is somebody else's now has to be said to be missing, and nobody who was picked
            jobs = {self.part[i]["job"] for i in choice["parts"]}
            taken = set(pins.values())
            gone = {j for j, wires in self.wires.items() if j not in jobs and any(self.usual[s] in taken for s in wires - set(pins))}
            self.assertEqual({c.split()[2] for c in cmds if " parts " in c}, gone)
        for s, g in usual.items():                           # taken in the software, whether the part is there or not
            self.assertIn(s, pins)
            if s not in dict(moves):
                self.assertEqual(pins[s], g, s)
        self.assertEqual((pins["sda"] % 2, pins["scl"] % 2, pins["sda"] // 2 % 2), (0, 1, pins["scl"] // 2 % 2))      # the same I2C
        if "battery" in pins:
            self.assertIn(pins["battery"], (26, 27, 28))
        # typing the commands on a new device gives exactly these pins
        there = dict(usual)
        for c in cmds:
            w = c.split()
            if w[:3] == [d1, "pins", "set"]:
                there[w[3]] = int(w[4])
        self.assertEqual(there, pins)
        self.assertEqual(cmds[0], d1 + " display " + [i for i in choice["parts"] if self.part[i]["job"] == "screen"][0])
        self.assertEqual(cmds[-2:], [d1 + " pins check", d1 + " service restart"])
        if not pad:
            self.assertFalse([c for c in cmds if " parts" in c or " input" in c], "a command the released version does not have")

    def adds_up(self, choice, need, pins, free, sums):
        """The numbers people see: used, open and kept by the software are all the pins there are, and none counts twice."""
        used = {pins[s] for s in need}
        kept, aside, n = {int(g) for g in sums["kept"]}, set(sums["aside"]), sum(self.part[i].get("undecided", 0) for i in choice["parts"])
        # what no part can have: the radio switch, and the other wire of a GPS whose first one a tag reader took
        # and the wire of a DHT11 when another sensor does its job
        jobs = {self.part[i]["job"] for i in choice["parts"]}
        gone = {"killsw": True, "gps_tx": "rdm6300" in choice["parts"], "dht": "climate" in jobs}
        self.assertEqual(aside, {pins[s] for s in gone if s in pins and s not in need and gone[s]}, choice)
        self.assertEqual(sorted([*used, *kept, *free, *aside]), sorted(HEADER), choice)
        self.assertEqual((len(sums["used"]), sums["undecided"], sums["open"]), (len(used), n, len(HEADER) - len(used) - len(aside) - n), choice)
        self.assertGreaterEqual(sums["open"], 0, choice)
        self.assertTrue(all(pins[s] == int(g) and s not in need for g, s in sums["kept"].items()), choice)
        self.assertEqual(sums["words"], "%d of %d pins used, %s%s open for more parts, %d kept by the software."
                         % (len(used), len(HEADER), "%d more not decided yet, " % n if n else "", sums["open"] or "none", len(aside)))

    def a_reason(self, c, problems, sums):
        """The first line of a refusal is the reason: a sentence with the names of the parts, what would help, and no verdict."""
        names = [self.part[i].get("the") or next(j["the"] for j in self.data["jobs"] if j["slug"] == self.part[i]["job"]) for i in c["parts"]]
        for p in problems:
            self.assertTrue(p["reason"].endswith(".") and p["help"].endswith("."), p)
            self.assertNotRegex(p["text"], "(?i)cannot work|see why|does not work|not fit together|undefined|NaN")
            self.assertTrue(any(n.lower() in p["reason"].lower() for n in names) or p["code"] == "group" or c["board"] not in ("pico2_w", "pico2"), (c, p))
            self.assertLess(len(p["text"]), 190, p)
        if c["board"] not in ("pico2_w", "pico2"):
            title = next(b["title"] for b in self.data["boards"] if b["id"] == c["board"])
            self.assertIn("first Pico" if c["board"] == "pico" else title.replace("Raspberry Pi ", "").replace("Pimoroni ", ""), problems[0]["reason"])
            self.assertEqual(sums["fix"][0], "Use a Pico 2 W instead")
        elif sums["fix"]:
            self.assertTrue(sums["fix"][1], (c, sums["fix"]))    # an offer that leads to a build that works

    def test_every_board_and_part(self):
        combos, n, full = self.all_parts(), 0, 0
        self.assertGreater(len(combos), 20000)
        for b in self.data["boards"]:
            for at in range(0, len(combos), 4000):
                cs = [{"board": b["id"], "parts": c, "pins": {}} for c in combos[at:at + 4000]]
                for c, (ok, pins, problems, moves, cmds, free, sums) in zip(cs, self.solve(cs)):
                    n += 1
                    fits = not self.frees(c) or len(self.takes(c)) <= len(HEADER)
                    full += b["runs"] and not fits
                    self.assertEqual(ok, b["runs"] and fits, "%s: %s" % (c, problems))
                    if ok:
                        self.good(c, pins, moves, cmds, free, sums)
                    else:
                        self.a_reason(c, problems, sums)
                        self.assertTrue(sums["fix"], c)
        self.assertTrue(0 < full < 1500, full)
        print("\n  %d builds, %d with a D-pad and more parts than pins" % (n, full), file=sys.stderr)

    def test_the_numbers_and_the_drawing_agree(self):
        """What the sentence counts is what is drawn, and a pin that is kept says for what."""
        pg = self.page
        for link, words in (("#parts=ssd1309,ec11", "7 of 26 pins used, 18 open for more parts, 1 kept by the software."),
                            ("#parts=ssd1309,ec11,cc1101,divider", None), ("#parts=ssd1309,dpad,led", None), ("#parts=ssd1309,ec11,sht4x,rdm6300", None), ("#parts=ili9341,ec11,cc1101", None)):
            pg.goto("about:blank"); pg.goto(self.url + link)
            said = pg.inner_text("#d1p-say")
            res = pg.evaluate("D1Parts.solve(D1Parts.fromLink(location.hash).choice)")
            self.assertIn(words or "%d of 26 pins used, %s%d open" % (len(res["used"]), "%d more not decided yet, " % res["undecided"] if res["undecided"] else "", res["open"]), said)
            role = pg.evaluate("""() => { const out = {}; let g = null;
                document.querySelectorAll('#d1p-svg text').forEach(t => { if (t.classList.contains('g')) { g = t.textContent; out[g] = ''; }
                    else if (t.classList.contains('r')) out[g] = t.textContent; }); return out; }""")
            role = {int(k[2:]): v for k, v in role.items() if k.startswith("GP")}
            waits = {g for g, v in role.items() if v.startswith("for ")}
            self.assertEqual(waits, {int(g) for g in res["kept"]})
            self.assertEqual({g for g, v in role.items() if v == "free"}, set(res["free"]))
            self.assertEqual({g for g, v in role.items() if v == "kept by the software"}, set(res["aside"]))
            self.assertEqual(len([v for v in role.values() if v]), 26)
        pg.goto("about:blank"); pg.goto(self.url + "#parts=ssd1309,ec11,led")
        pg.click("#mvd-led summary")
        offers = dict(pg.evaluate("Array.from(document.querySelectorAll('#mv-led option'), o => [o.value, o.textContent])"))
        self.assertIn("(kept for the GPS)", offers["4"])      # 1.9.0 cannot be told that there is none
        self.assertIn("(kept by the software)", offers["8"])
        self.assertIn("(free)", offers["2"])
        self.assertIn("(taken: ", offers["14"])
        for g, text in offers.items():
            (ok, *_), = self.solve([{"board": "pico2_w", "parts": ["ssd1309", "ec11", "led"], "pins": {"led": int(g)}}])
            self.assertEqual(ok, "(free)" in text or "(usual)" in text, text)
        for s in self.data["sets"]:                          # what a set promises
            (*_, sums), = self.solve([{"board": "pico2_w", "parts": ["ssd1309", "ec11"] + s["parts"], "pins": {}}])
            if s["id"] == "all":                             # only the wire of the infrared sender is left, which is still in development
                self.assertEqual((set(sums["kept"].values()), sums["open"]), ({"ir_tx"}, 1))
                self.assertEqual({self.part[i]["job"] for i in s["parts"]} | {"screen", "input"}, {p["job"] for p in self.done})

    def test_a_set_with_a_dpad(self):
        """A set takes the most that fits: only parts without a pin of their own are left out, and one less would do."""
        for s in self.data["sets"]:
            for pad in ("ec11", "dpad"):
                m = self.page.evaluate("([b, e]) => D1Parts.most(b, e)", [["ssd1309", pad], s["parts"]])
                self.assertEqual(set(m["parts"]) | set(m["left"]), {"ssd1309", pad} | set(s["parts"]))
                (ok, *_), = self.solve([{"board": "pico2_w", "parts": m["parts"], "pins": {}}])
                self.assertTrue(ok)
                self.assertEqual(m["left"], [] if pad == "ec11" or s["id"] != "all" else ["led", "ds1990"])
                for i in m["left"]:
                    (ok, *_), = self.solve([{"board": "pico2_w", "parts": m["parts"] + [i], "pins": {}}])
                    self.assertFalse(ok, i)

    def test_the_dpad_waits_for_its_package(self):
        """One sentence, in one place: it is on the page, in the guides and in the simulator, and gone when it is empty."""
        pg, say = self.page, self.data["next"]
        for f in ("docs/d1/wiring.html", "docs/d1/mod-knob.html", "docs/d1/bom.html", "d1-sim.html"):
            with open(os.path.join(d1_parts.ROOT, f), encoding="utf-8") as h:
                (self.assertIn if say else self.assertNotIn)(say or "you cannot install yet", h.read(), f)
        pg.goto(self.url + "#parts=ssd1309,dpad")
        pg.reload()
        self.assertEqual(pg.locator("#d1p-next-pick").all_inner_texts(), [say] if say else [])
        self.assertEqual(pg.inner_text("#d1p-next"), say)
        self.assertIn("GPIO 10", pg.inner_text("#w-dpad .wires"))
        self.assertIn("D-pad OK", pg.inner_text("#d1p-svg"))
        self.assertIn("5-way", pg.inner_text("#d1p-buy"))
        self.assertNotIn("encoder", pg.inner_text("#d1p-buy"))
        pg.click("[data-set=all]")
        self.assertIn("the alert light, the iButton reader", pg.inner_text("#d1p-left-out"))
        pg.check("input[value=led]")
        self.assertIn("No pin is left for the alert light: the D-pad needs two more than the knob. Take the knob, or", pg.inner_text("#d1p-say"))
        self.assertFalse(pg.is_visible("[data-try]"))
        pg.click("#d1p-why button")
        self.assertIn("ec11", pg.evaluate("location.hash"))
        self.assertTrue(pg.is_visible("#d1p-rest"))
        self.assertFalse(pg.is_visible("#d1p-next"))
        self.assertEqual("Recommended" in pg.inner_text("[data-job=input] label:has([value=ec11])"), bool(say))
        self.assertNotIn("Recommended", pg.inner_text("[data-job=input] label:has([value=dpad])"))

    def test_moved_by_hand(self):
        """One wire of every part on every pin there is, then many at once."""
        rnd, combos, cs = random.Random(1), self.all_parts(), []
        for p in self.done:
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
            for c, (ok, pins, problems, moves, cmds, free, sums) in zip(cs[at:at + 4000], self.solve(cs[at:at + 4000])):
                if ok:
                    fine += 1
                    self.good(c, pins, moves, cmds, free, sums)
                    self.assertTrue(all(pins[s] == g for s, g in c["pins"].items()))
                else:
                    self.a_reason(c, problems, sums)
                    self.assertTrue(sums["fix"] or "dpad" in c["parts"], c)      # the pins can go back, and a D-pad may be one part too many as well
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
        (ok, pins, _, moves, cmds, *_), = self.solve([{"board": "pico2_w", "parts": ["ssd1309", "ec11", "divider"], "pins": {}}])
        self.assertTrue(ok)
        if self.data["says"]:                                # or it is told that there is none
            self.assertNotIn("vibe", pins)
            self.assertIn("phylaxd1 parts vibe none", cmds)
            return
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
                    "#pins=led:2", "#utm=1", "#board=pico2_w&board=pico2_w", "#parts=ec11&parts=", "#pins=up:4", "#parts=" + "x" * 700, "#parts=&pins=enc_a:x", "#pins=sda:4"):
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
        if self.data["says"]:
            pg.check("input[type=checkbox][value=gps]")
        pg.click("#mvd-led summary")
        pg.focus("#mv-led")
        pg.select_option("#mv-led", "4")                     # the GPS's pin, and in 1.9.0 also without a GPS
        self.assertIn("The alert light cannot use GPIO 4: version 1.9.0 keeps it for the GPS", pg.inner_text("#d1p-say"))
        self.assertFalse(pg.is_visible("#d1p-rest"))
        self.assertEqual(pg.evaluate("document.activeElement.id"), "mv-led")
        pg.click("#d1p-why button")
        self.assertTrue(pg.is_visible("#d1p-rest"))
        pg.click("#d1p-more summary")
        for b in self.data["boards"]:
            pg.check("input[value=%s]" % b["id"])
            self.assertEqual(pg.is_visible("#d1p-why"), not b["runs"])
            if not b["runs"]:
                self.assertEqual(pg.inner_text("#d1p-say"), b["reason"] + " " + b["help"])
                self.assertEqual(pg.inner_text("#d1p-why p"), b["why"])
        pg.click("#d1p-why button")
        pg.click("[data-set=all]")
        self.assertEqual(pg.locator("#d1p-cards article").count(), len({p["job"] for p in self.done}))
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

    def test_the_card_reader_is_a_choice(self):
        """No set but the one with everything has a reader, the recommended list does not count one, and it can be added to each."""
        reader = {p["id"] for p in self.done if p["job"] == "nfc"}
        self.assertTrue(reader)
        for s in self.data["sets"]:
            self.assertEqual(bool(reader & set(s["parts"])), s["id"] == "all", s["id"])
            self.assertNotRegex(s["text"], "(?i)nfc|card")
            for i in reader:
                parts = ["ssd1309", "ec11"] + [p for p in s["parts"] if p not in reader]
                with_it, without = self.solve([{"board": "pico2_w", "parts": p, "pins": {}} for p in (parts + [i], parts)])
                self.assertTrue(with_it[0] and without[0], s["id"])
        rows, _ = d1_parts.bom()
        lists = {r["list"] for n, r in rows.items() if "PN532" in n}
        self.assertEqual(lists, {"Everything else"})
        pg = self.page
        pg.goto("about:blank"); pg.goto(self.url)
        before = pg.inner_text("#d1p-total")
        for s in ("starter", "radios"):
            pg.click("[data-set=%s]" % s)
            self.assertFalse(pg.is_checked("input[type=checkbox][value=nfc]"), s)
            self.assertNotIn("PN532", pg.inner_text("#d1p-result"))
            self.assertIn("Screen: SDA", pg.inner_text("#d1p-svg") or pg.text_content("#d1p-svg"))
        pg.click("[data-set=starter]"); pg.check("input[type=checkbox][value=nfc]")
        self.assertIn("Screen, NFC: SDA", pg.text_content("#d1p-svg"))
        self.assertIn("Tried with newer software", pg.inner_text("#w-pn532"))
        for fact in ("150 times out of 150", "4 to 5 seconds", "cannot imitate a MIFARE Classic card", "copies that perform badly"):
            self.assertIn(fact, pg.inner_text("#w-pn532"))
        self.assertNotEqual(pg.inner_text("#d1p-total"), before)
        self.assertEqual(self.errors, [])

    def test_a_second_reader_is_one_more_entry(self):
        """A made-up reader on the radios' wires, put into the page's data: the row turns into a choice, and the pins know who shares them."""
        extra = dict(self.part["pn532"], id="other", pick="Other", title="Another reader", short="Another reader", pins=["spi_sck", "spi_mosi", "spi_miso", "sd_cs"],
                     wires=[["SCK", "spi_sck", ""], ["MOSI", "spi_mosi", ""], ["MISO", "spi_miso", ""], ["CS", "sd_cs", ""]])
        data = dict(self.data, parts=self.data["parts"] + [extra])
        old, new = d1_parts.page_json(self.data), d1_parts.page_json(data)
        pg = self.chrome.new_page()

        def swap(route):
            r = route.fetch()
            text = r.text()
            self.assertEqual(text.count(old), 1)
            route.fulfill(response=r, body=text.replace(old, new))
        pg.route("**/d1-parts.html", swap)
        pg.goto(self.url)
        row = pg.locator("#d1p-groups [data-job=nfc]")
        self.assertIn("NFC reader", row.inner_text())
        self.assertFalse(row.locator(".d1p-kinds").is_visible())
        pg.check("input[type=checkbox][value=nfc]")
        self.assertEqual(row.locator(".d1p-kinds label").all_text_contents(), ["PN532"] + ["%s%s" % (self.part[i]["pick"], self.data["coming"]["badge"]) for i in self.soon if self.part[i]["job"] == "nfc"] + ["Other"])
        self.assertIn("Screen, NFC: SDA", pg.text_content("#d1p-svg"))
        pg.check("input[value=other]")
        self.assertIn("parts=ssd1309,ec11,other", pg.evaluate("location.hash"))
        self.assertIn("Screen: SDA", pg.text_content("#d1p-svg"))
        self.assertEqual(pg.locator("#w-pn532").count(), 0)
        pg.uncheck("input[type=checkbox][value=nfc]")
        self.assertNotIn("other", pg.evaluate("location.hash"))
        pg.close()

    # ---- parts whose software is still being written ----

    def with_soon(self):
        """Builds with coming parts: each alone, every two, and as many as go together, beside small, full and random builds."""
        rnd, cs = random.Random(5), []
        beside = [["ssd1309", pad] + more for pad in ("ec11", "dpad") for more in ([], ["cc1101", "sx1276", "neo-m8n", "dht11", "divider"], self.data["sets"][-1]["parts"])]
        beside += rnd.sample(self.all_parts(), 60)
        some = [[i] for i in self.soon] + [list(c) for c in itertools.combinations(self.soon, 2)]
        some += [rnd.sample(self.soon, rnd.randint(3, len(self.soon))) for _ in range(300)]
        for b in beside:
            for own in some:
                jobs = {}
                for i in b + own:
                    jobs[self.part[i]["job"]] = i            # the later one takes the place, as on the page
                if "cardkb-only" in jobs.values() and "cardkb" in jobs.values():
                    del jobs["keys"]                         # it is the controls already
                if set(own) & set(jobs.values()):
                    cs.append({"board": "pico2_w", "parts": list(jobs.values()), "pins": {}})
        return cs

    def test_coming_parts_change_nothing(self):
        """No command names one or one of its wires, no pin of a finished part is another one because of it, and the sums hold."""
        cs, fine = self.with_soon(), 0
        plain = [dict(c, parts=[i for i in c["parts"] if i not in self.soon]) for c in cs]
        for p in plain:
            if not any(self.part[i]["job"] == "screen" for i in p["parts"]):
                p["parts"] = ["ssd1309"] + p["parts"]
            if not any(self.part[i]["job"] == "input" for i in p["parts"]):
                p["parts"] = p["parts"] + ["ec11"]
        names = set(self.soon) | {"irtx"}
        for at in range(0, len(cs), 4000):
            for c, p, got, was in zip(cs[at:at + 4000], plain[at:at + 4000], self.solve(cs[at:at + 4000]), self.solve(plain[at:at + 4000])):
                ok, pins, problems, moves, cmds, free, sums = got
                need = {s for i in c["parts"] for s in self.part[i]["pins"]}
                if not ok:
                    self.a_reason(c, problems, sums)
                    self.really_too_much(c, need, problems, was[0])
                    continue
                fine += 1
                self.adds_up(c, need, pins, free, sums)
                self.assertEqual(len(set(pins.values())), len(pins), c)
                self.assertTrue(need <= set(pins), c)
                if "cardkb-only" in c["parts"]:              # no controls yet: nothing to type, and the knob's pins are open
                    self.assertEqual(cmds, [])
                    self.assertFalse({"enc_a", "enc_b", "enc_sw", "btn1", "btn2", "up", "down", "left", "right"} & set(pins), c)
                    continue
                for line in cmds:
                    w = line.split()
                    self.assertFalse(names & set(w), (c, line))
                    if w[1:3] == ["pins", "set"]:
                        self.assertTrue(any(w[3] in self.part[i]["pins"] for i in p["parts"]) or w[3] == "vibe", (c, line))
                self.assertEqual(cmds[-2:], [w + s for w, s in zip([cmds[-1].split()[0]] * 2, (" pins check", " service restart"))])
                self.assertEqual(any(" display " in x for x in cmds), any(i in ("ssd1309", "sh1106", "ssd1306") for i in c["parts"]))
                # typed on a new device, the commands give the finished parts the pins that are shown
                there = dict(self.pad if self.frees(c) else self.usual)
                there.update({x.split()[3]: int(x.split()[4]) for x in cmds if " pins set " in x})
                gone = {s for x in cmds if " parts " in x for s in self.wires[x.split()[2]]}
                for i in p["parts"]:
                    for s in set(self.part[i]["pins"]) & set(pins):
                        self.assertEqual(there[s], pins[s], (c, s))
                if self.frees(c):                            # and nobody left on the device wants a pin that was given away
                    own = {s: g for s, g in there.items() if s not in gone and s in self.takes(p)}
                    self.assertEqual(len(set(own.values())), len(own), c)
                if not self.frees(c) and was[0]:
                    self.assertEqual({s: pins[s] for s in was[1] if s in pins}, was[1], c)
                    self.assertEqual([x for x in cmds if " display " not in x], [x for x in was[4] if " display " not in x], c)
        self.assertGreater(fine, 3000)

    def really_too_much(self, c, need, problems, was_ok):
        """A build that was fine without its coming parts is only refused for one of these, and each has to be true."""
        codes = {q["code"] for q in problems}
        ids = set(c["parts"])
        self.assertFalse(codes & {"reserved", "group", "adc", "board", "part", "job"}, c)
        if "twice" in codes and was_ok:
            self.assertTrue("rdm6300" in ids and ids & {"neo-m8n", "neo-6m", "nmea"}, c)
        if "plan" in codes:
            self.assertTrue(len(ids & {"ra-01sh", "dpad"}) == 2 or ids & {"ili9341", "st7789"} and ids & {"ra-01sh", "dpad"}, c)
        if codes == {"pins"} and was_ok and not self.frees(c):
            n = sum(self.part[i].get("undecided", 0) for i in ids)
            self.assertGreater(len(need) + n + 1 + ("rdm6300" in ids) + bool(ids & {"sht4x", "aht20"}), len(HEADER), c)

    def test_addresses(self):
        """Two parts at one address: the one that can move does, and two that cannot are refused. The real ones all fit together."""
        ask = "ps => { const r = D1Parts.addresses(ps); return [r.got, r.clash && r.clash.map(p => p.id)]; }"
        on = [{"id": p["id"], "addr": p["addr"]} for p in self.data["parts"] if p["addr"] and p["job"] not in ("screen", "input")] + [{"id": "ssd1309", "addr": ["3c"]}]
        got, clash = self.page.evaluate(ask, on)
        self.assertIsNone(clash)
        self.assertEqual(len(set(got.values())), len(on))
        self.assertTrue(all(got[p["id"]] in p["addr"] for p in on))
        got, clash = self.page.evaluate(ask, [{"id": "a", "addr": ["76", "77"]}, {"id": "b", "addr": ["76"]}])
        self.assertEqual((got, clash), ({"a": "77", "b": "76"}, None))
        for ps in ([("a", ["68"]), ("b", ["68"])], [("a", ["76", "77"]), ("b", ["77"]), ("c", ["76"])]):
            _, clash = self.page.evaluate(ask, [{"id": i, "addr": a} for i, a in ps])
            self.assertEqual(len(set(clash)), 2)
        # through the rules themselves, with the clock moved to the light sensor's only address and back
        said = self.page.evaluate("""() => { const P = D1Parts.part, was = P.ds3231.addr, c = {board: 'pico2_w', parts: ['ssd1309', 'ec11', 'bh1750', 'ds3231', 'scd4x'], pins: {}};
            const run = a => { P.ds3231.addr = a; const r = D1Parts.solve(c); return [r.ok, r.problems.map(p => p.code), r.notes.join(' ')]; };
            const out = [run(['62']), run(['23']), run(was)]; P.ds3231.addr = was; return out; }""")
        self.assertEqual(said[0][:2], [False, ["address"]])
        self.assertTrue(said[1][0] and "Set it to 0x5c" in said[1][2], said[1])
        self.assertTrue(said[2][0] and "Set it to" not in said[2][2])

    def test_coming_parts_say_so(self):
        """Everywhere a visitor could take one for a finished part, and nowhere without one."""
        pg, badge = self.page, self.data["coming"]["badge"]
        places = ["#d1p-coming", "#d1p-coming-wire", "#d1p-coming-cmds", "#d1p-coming-buy", "#d1p-coming-sim"]
        pg.goto("about:blank"); pg.goto(self.url)
        for box in places:
            self.assertEqual(pg.inner_text(box), "")
        total = pg.inner_text("#d1p-total")
        for i in self.soon:
            p = self.part[i]
            pg.goto("about:blank"); pg.goto(self.url + ("#parts=ec11," if p["job"] == "screen" else "#parts=ssd1309," if p["job"] == "input" else "#parts=ssd1309,ec11,") + i)
            self.assertFalse(pg.is_visible("#d1p-odd"), i)
            self.assertTrue(pg.is_visible("#d1p-rest"), i)
            for box in places:
                self.assertTrue(pg.inner_text(box), (i, box))
            self.assertEqual(pg.inner_text("#d1p-coming").count(self.data["coming"]["one"]), 1)
            self.assertTrue(pg.is_visible("[data-try]"))
            card = pg.inner_text("#w-" + i)
            for word in (badge, self.data["coming"]["one"], p["volts"], *(["0x" + p["addr"][0]] if p["addr"] else [])):
                self.assertIn(word, card)
            self.assertEqual("not decided yet" in card, bool(p["undecided"]) or i.startswith("cardkb"), i)
            self.assertNotIn("Use another pin", card)
            self.assertNotIn("$", card)
            self.assertIn(self.data["coming"]["one"], pg.inner_text("#d1p-groups [data-job=%s]" % p["job"]))
            self.assertNotIn(i, pg.inner_text("#d1p-cmds").split())
            rows = pg.locator("#d1p-buy .d1p-later").all_inner_texts()
            self.assertTrue(rows and all("Wait before you buy" in r and "$" not in r for r in rows), i)
            if p["job"] not in ("screen", "input"):
                self.assertEqual(pg.inner_text("#d1p-total"), total, i)
            text = pg.evaluate("document.querySelector('#d1p').innerText")
            self.assertNotRegex(text, r"undefined|NaN|\[object")
        # by keyboard, and the way out of a build that is too much
        pg.goto("about:blank"); pg.goto(self.url)
        pg.focus("input[value=co2]"); pg.keyboard.press("Space")
        self.assertIn("scd4x", pg.evaluate("location.hash"))
        pg.goto("about:blank"); pg.goto(self.url + "#parts=ssd1309,dpad,neo-m8n,ra-01sh,rdm6300")
        self.assertEqual(pg.inner_text("#d1p-say"), "The GPS and the 125 kHz tag reader both want GPIO 5. Leave one of them out.")
        self.assertEqual(pg.inner_text("#d1p-more-why"), "and 1 more")
        self.assertFalse(pg.locator("#d1p-why li").is_visible())
        pg.focus("#d1p-more-why"); pg.keyboard.press("Enter")
        self.assertEqual(pg.inner_text("#d1p-why li"), "The D-pad and the SX1262 radio both want GPIO 10 and 11 in today\u2019s plan. Take the knob, or leave out the SX1262 radio.")
        self.assertEqual(pg.inner_text("#d1p-why button"), "Leave out what is in development")
        pg.click("#d1p-why button")
        self.assertEqual(pg.evaluate("location.hash"), "#board=pico2_w&parts=ssd1309,dpad,neo-m8n")
        self.assertTrue(pg.is_visible("#d1p-rest"))
        pg.goto("about:blank"); pg.goto(self.url + "#parts=ili9341,dpad")
        self.assertEqual(pg.inner_text("#d1p-why button"), "Use the knob instead")
        pg.click("#d1p-why button")
        self.assertEqual(pg.evaluate("location.hash"), "#board=pico2_w&parts=ec11,ili9341")
        # a wire that was moved does not follow into a part that cannot move
        pg.goto("about:blank"); pg.goto(self.url + "#parts=ssd1309,ec11,dht11&pins=dht:2")
        pg.check("input[value=dht22]")
        self.assertNotIn("pins=", pg.evaluate("location.hash"))
        odd, link = pg.evaluate("h => { const r = D1Parts.fromLink(h); return [r.odd, D1Parts.toLink(r.choice)]; }", "#parts=ssd1309,ec11,dht22&pins=dht:2")
        self.assertEqual((odd, link), (True, "#board=pico2_w&parts=ssd1309,ec11,dht22"))
        self.assertEqual(self.errors, [])

    def test_one_reason_for_everybody(self):
        """The bar of a phone says what the result says, and a screen reader hears it once."""
        pg = self.chrome.new_page(viewport={"width": 360, "height": 740})
        for link in ("#parts=ssd1309,dpad,ra-01sh", "#board=esp32s3&parts=ssd1309,ec11", "#parts=ssd1309,ec11,led&pins=led:14"):
            pg.goto("about:blank"); pg.goto(self.url + link)
            say = pg.inner_text("#d1p-say")
            self.assertEqual(" ".join(pg.inner_text("#d1p-bar-t").split()), say)
            heard = pg.evaluate("""s => { const has = n => !n.closest('[aria-hidden=true]') && n.textContent.trim() === s; return Array.from(document.querySelectorAll('#d1p p')).filter(has).length; }""", say)
            self.assertEqual(heard, 1, say)
            self.assertEqual(pg.get_attribute("#d1p-say", "role"), "status")
            self.assertNotRegex(pg.evaluate("document.getElementById('d1p').innerText"), "(?i)cannot work|see why")
            self.assertTrue(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
            self.assertLess(pg.evaluate("document.querySelector('.d1p-bar').getBoundingClientRect().height"), 190)
        pg.close()

    def test_only_the_keyboard(self):
        """The CardKB as the only controls: the knob's pins are open, nothing to type, and never the same keyboard twice."""
        pg = self.page
        pg.goto("about:blank"); pg.goto(self.url + "#parts=ssd1309,ec11,cardkb,cc1101")
        self.assertTrue(pg.is_visible("#w-cardkb"))          # the extra stays an extra
        self.assertTrue(pg.is_visible("#d1p-cmds-box"))
        pg.focus("input[value=ec11]")
        pg.keyboard.press("ArrowRight"); pg.keyboard.press("ArrowRight")     # past the D-pad, by keyboard
        self.assertEqual(pg.evaluate("location.hash"), "#board=pico2_w&parts=ssd1309,cc1101,cardkb-only")
        self.assertFalse(pg.is_visible("[data-job=keys]"))
        self.assertIn("7 of 26 pins used, 18 open", pg.inner_text("#d1p-say"))
        self.assertFalse(any(pg.is_visible(x) for x in ("#d1p-cmds-box", "#d1p-cmds-copy", "#d1p-cmds-tried", "#d1p-cmds-lead")))
        self.assertIn("no controls until the software for the small keyboard is there", pg.inner_text("#d1p-coming-cmds"))
        for box in ("#d1p-coming", "#d1p-coming-sim"):
            self.assertIn("with the knob", pg.inner_text(box))
        for g in (13, 14, 15, 22, 26):                       # the knob's and the buttons'
            (ok, *_), = self.solve([{"board": "pico2_w", "parts": ["ssd1309", "cardkb-only", "led"], "pins": {"led": g}}])
            self.assertTrue(ok, g)
        self.assertIn("Planned: ", pg.inner_text("#w-cardkb-only"))
        pg.check("input[value=dpad]")
        self.assertTrue(pg.is_visible("[data-job=keys]"))
        self.assertTrue(pg.is_visible("#d1p-cmds-box"))
        odd, link = pg.evaluate("h => { const r = D1Parts.fromLink(h); return [r.odd, D1Parts.toLink(r.choice)]; }", "#parts=ssd1309,cardkb-only,cardkb")
        self.assertEqual((odd, link), (True, "#board=pico2_w&parts=ssd1309,cardkb-only"))
        self.assertEqual(self.errors, [])

    def test_readers_only_read(self):
        """Nothing about a coming reader speaks of anything but reading."""
        for i in self.soon:
            if self.part[i]["job"] in ("nfc", "rfid"):
                self.assertNotRegex(json.dumps(self.part[i]), "(?i)imitat|emulat|clone|copy|copies|writ")

    def test_the_total_on_a_phone(self):
        pg = self.chrome.new_page(viewport={"width": 360, "height": 740})
        pg.goto(self.url + "#parts=ili9341,ec11,cc1101,sht4x,scd4x")
        self.assertTrue(pg.is_visible("#d1p-total"))
        self.assertTrue(pg.evaluate("(() => { const b = document.getElementById('d1p-total').getBoundingClientRect(); return b.width > 60 && b.right <= innerWidth; })()"))
        self.assertTrue(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        pg.close()

    def test_one_field_finishes_a_part(self):
        """The software gets a driver: until the entry says so the build stops, and without "coming" it is a part like the others."""
        import copy
        with open(d1_parts.TABLE, encoding="utf-8") as f:
            table = json.load(f)
        with open(d1_parts.WORDS, encoding="utf-8") as f:
            words = json.load(f)
        for i in ("dht22", "ds3231", "irled", "sht4x"):
            t, w = copy.deepcopy(table), copy.deepcopy(words)
            row = [p for p in t["parts"] if p["id"] == i]
            if not row:                                      # new to the table: the software's own row takes the place of hw
                hw = w["parts"][i]["hw"]
                row = [dict(hw, id=i, name=i, driver=True)]
                t["parts"].append(row[0])
            row[0].update(driver=True, released=True)
            with self.assertRaisesRegex(SystemExit, 'take "coming" out'):
                d1_parts.page_data(t, w)
            del w["parts"][i]["coming"]
            p = [p for p in d1_parts.page_data(t, w)["parts"] if p["id"] == i][0]
            self.assertNotIn("coming", p)
            self.assertNotEqual(p["status"]["head"], words["coming"]["badge"])
            with self.assertRaises(SystemExit):              # and not before the software has it
                d1_parts.page_data(table, w)

    def test_words(self):
        with open(d1_parts.WORDS, encoding="utf-8") as f:
            words = f.read()
        self.assertNotIn("\u2014", words)
        self.assertNotIn("\u2013", words)
        self.assertEqual(words.lower().count("planned"), 1)   # what the keys of the small keyboard will do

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
