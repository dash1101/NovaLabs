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
        cls.pad = dict(cls.usual, **docs_parts.dpad_pins())  # with the D-pad's own table over it
        cls.wires = {j["slug"]: {s for p in cls.data["parts"] if p["job"] == j["slug"] for s in p["pins"] if s in cls.usual}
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
                    {used: r.used, kept: r.kept, aside: r.aside, open: r.open, words: D1Parts.count(r)}]; })""", choices)

    def all_parts(self):
        ways = []
        for j in self.data["jobs"]:
            ids = [p["id"] for p in self.data["parts"] if p["job"] == j["slug"]]
            ways.append(ids if j["required"] else [None] + ids)
        return [[i for i in c if i] for c in itertools.product(*ways)]

    def frees(self, choice):
        """Can the software of this build be told that a part is missing? From the version with the D-pad on."""
        return self.data["says"] or "dpad" in choice["parts"]

    def takes(self, choice):
        """The wires a build takes then. Its software can be told that a part is missing, which frees that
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
        kept, aside = {int(g) for g in sums["kept"]}, set(sums["aside"])
        self.assertEqual(aside, {pins[s] for s in ("killsw", "ir_tx")}, choice)
        self.assertEqual(sorted([*used, *kept, *free, *aside]), sorted(HEADER), choice)
        self.assertEqual((len(sums["used"]), sums["open"]), (len(used), len(HEADER) - len(used) - len(aside)), choice)
        self.assertTrue(all(pins[s] == int(g) and s not in need for g, s in sums["kept"].items()), choice)
        self.assertEqual(sums["words"], "%d of %d pins used, %s open for more parts, %d kept by the software."
                         % (len(used), len(HEADER), len(HEADER) - len(used) - len(aside) or "none", len(aside)))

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
                        self.assertTrue(problems and all(len(p["text"]) > 40 for p in problems), c)
        self.assertTrue(0 < full < 1500, full)
        print("\n  %d builds, %d with a D-pad and more parts than pins" % (n, full), file=sys.stderr)

    def test_the_numbers_and_the_drawing_agree(self):
        """What the sentence counts is what is drawn, and a pin that is kept says for what."""
        pg = self.page
        for link, words in (("#parts=ssd1309,ec11", "7 of 26 pins used, 17 open for more parts, 2 kept by the software."),
                            ("#parts=ssd1309,ec11,cc1101,divider", None), ("#parts=ssd1309,dpad,led", None)):
            pg.goto("about:blank"); pg.goto(self.url + link)
            said = pg.inner_text("#d1p-say")
            res = pg.evaluate("D1Parts.solve(D1Parts.fromLink(location.hash).choice)")
            self.assertIn(words or "%d of 26 pins used, %d open" % (len(res["used"]), res["open"]), said)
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
            self.assertEqual("no pin open" in s["text"], sums["open"] == 0, s["id"])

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
        self.assertIn("not enough free pins", pg.inner_text("#d1p-why"))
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
            for c, (ok, pins, problems, moves, cmds, free, sums) in zip(cs[at:at + 4000], self.solve(cs[at:at + 4000])):
                if ok:
                    fine += 1
                    self.good(c, pins, moves, cmds, free, sums)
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

    def test_the_card_reader_is_a_choice(self):
        """No set but the one with everything has a reader, the recommended list does not count one, and it can be added to each."""
        reader = {p["id"] for p in self.data["parts"] if p["job"] == "nfc"}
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
        self.assertEqual(row.locator(".d1p-kinds label").all_inner_texts(), ["PN532", "Other"])
        self.assertIn("Screen, NFC: SDA", pg.text_content("#d1p-svg"))
        pg.check("input[value=other]")
        self.assertIn("parts=ssd1309,ec11,other", pg.evaluate("location.hash"))
        self.assertIn("Screen: SDA", pg.text_content("#d1p-svg"))
        self.assertEqual(pg.locator("#w-pn532").count(), 0)
        pg.uncheck("input[type=checkbox][value=nfc]")
        self.assertNotIn("other", pg.evaluate("location.hash"))
        pg.close()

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
