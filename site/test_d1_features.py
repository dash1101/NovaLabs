#!/usr/bin/env python3
"""Is what the Phylax D1's features page says what the released package has?

    python3 site/test_d1_features.py [--rpcortex DIR] [--released-ref REF] [--list]

It reads the source the released package was built from (the same --released-ref as site/d1_parts.py) and writes down every app,
part, setting, line of the power menu, screen and command. Each needs a line in site/data/d1_coverage.json: the cards that show
it, or "- " and why there is none. Then it asks whether a card needs the part its app asks for, and whether it says the same
as the guides about what has run on a board. Without the source that half is SKIPPED, and it says so.
"""
import argparse
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import d1_features  # noqa: E402

ROOT = os.path.dirname(HERE)
APP = "os/apps/phylaxd1/"
# the package's name of a part, and its name in the part picker
PART = {"cc1101": "cc1101", "sx1276": "sx1276", "ir_rx": "vs1838b", "pn532": "pn532", "ibutton": "ds1990", "gps": "neo-m8n", "dht11": "dht11",
        "battery": "divider", "sdcard": "microsd", "buzzer": "piezo", "vibration": "piezo", "led": "piezo"}


def from_code(repo, ref):
    def read(name):
        return subprocess.run(["git", "-C", repo, "show", "%s:%s%s" % (ref, APP, name)], check=True, capture_output=True, text=True).stdout

    def cut(text, start, end="};"):
        i = text.index(start)
        return text[i:text.index(end, i)]
    main, gui, sets = read("phylaxd1.cpp"), read("novagui.cpp"), read("novagui_settings.cpp")
    out, apps = [], re.findall(r'^\s*\{ "(\w+)",\s*"([^"]+)",\s*CAT_\w+,\s*[\w:]+,\s*(?:"(\w+)"|nullptr)', cut(gui, "static const App kApps[]"), re.M)

    def add(kind, names, least):
        if len(names) < least:
            raise SystemExit("only %d of %s found: the source has changed, so this test has to follow" % (len(names), kind))
        out.extend("%s:%s" % (kind, n) for n in dict.fromkeys(names))
    add("app", [label for _, label, _ in apps], 40)
    add("part", re.findall(r'^\s*\{ "(\w+)",', cut(read("novamodtab.cpp"), "static const Module kModules[]"), re.M), 15)
    for text in (sets, read("novagui_system.cpp")):
        for m in re.finditer(r"const char \*const (\w+)::kLabels\[[^\]]*\] = \{(.*?)\};", text, re.S):
            add("setting", re.findall(r'"([^"]+)"', m.group(2)), 1)
    add("power", re.findall(r'^\s*\{ "([^"]+)",', cut(read("novagui_ops.cpp"), '    { "Controls"'), re.M), 5)
    add("command", re.findall(r'strcmp\(sub, "(\w+)"\)', main), 15)
    return re.search(r'#define PHYLAXD1_VER "([^"]+)"', main).group(1), out, {label: part for _, label, part in apps if part}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--rpcortex", default=os.path.join(os.path.dirname(ROOT), "RPCortex-v2"))
    ap.add_argument("--released-ref", default="main")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    bad, cards = d1_features.problems(), {x["id"]: x for _, x in d1_features.everything()}
    with open(os.path.join(HERE, "data", "d1_coverage.json"), encoding="utf-8") as f:
        said = json.load(f)["covered"]
    shown = set()
    for key, to in said.items():
        if to.startswith("- "):
            if len(to) < 12:
                bad.append("d1_coverage.json, %s: that is no reason" % key)
            continue
        shown |= set(to.split())
        bad += ["d1_coverage.json, %s: there is no card %s" % (key, c) for c in to.split() if c not in cards]
    bad += ["the card %s shows nothing that d1_coverage.json names" % c for c in sorted(set(cards) - shown)]

    # what has run on a board: the guide of the part says it, too
    for c in cards.values():
        for part in c.get("needs", []):
            with open(os.path.join(ROOT, "docs", "d1", d1_features.parts()["parts"][part]["guide"] + ".md"), encoding="utf-8") as f:
                status = re.search(r"\{\{status:(\w+)", f.read()).group(1)
            want = {"detect": "desk"}.get(status, status)
            if c["run"] != want:
                bad.append("%s says %s, and the guide of %s says %s" % (c["id"], c["run"], part, status))

    # and for what is built in, the rows of docs/d1/status.md do
    with open(os.path.join(ROOT, "docs", "d1", "status.md"), encoding="utf-8") as f:
        status = f.read()
    rows = {"wifi": "scan and join", "lan": "devices on your network", "ble": "scan for devices", "home": "The screen, the menus and the knob", "updates": "Installing and updating",
            "locate": "Finding a device by its signal", "ping": "pinging a phone", "wardrive": "a survey of access points", "music": "to a Bluetooth speaker", "badusb": "started from the D1's screen"}
    for c in cards.values():
        if c["id"] in rows:
            row = next((r for r in status.split("\n") if r.startswith("|") and rows[c["id"]] in r), "")
            want = "board" if row.endswith("| On a board |") else "desk" if row.endswith("| On a computer |") else "?"
        else:
            want = c["run"] if c.get("needs") else "tests"
        if c["run"] != want:
            bad.append("%s says %s, and docs/d1/status.md says %s" % (c["id"], c["run"], want))

    found = []
    if not os.path.exists(a.rpcortex):
        print("SKIPPED the package's source: there is no %s" % a.rpcortex)
    else:
        version, found, asks = from_code(a.rpcortex, a.released_ref)
        if version != d1_features.load()["version"]:
            bad.append("%s has version %s and the cards are about %s: name the released commit with --released-ref" % (a.released_ref, version, d1_features.load()["version"]))
        for thing in found:
            if thing not in said:
                bad.append("%s has neither a card nor a reason in site/data/d1_coverage.json" % thing)
            elif a.list:
                print("%-26s %s" % (thing, said[thing]))
        bad += ["d1_coverage.json: there is no %s any more" % k for k in said if k not in found]
        for label, part in asks.items():
            to = said.get("app:" + label, "- ")
            if part in PART and not to.startswith("- "):
                bad += ["%s needs %s, and its card %s does not say so" % (label, PART[part], c) for c in to.split() if PART[part] not in cards.get(c, {}).get("needs", [])]
    for b in bad:
        print("  ! " + b)
    print("%d things found, %d cards, %d without a card for a reason%s" % (len(found), len(cards), sum(said.get(t, "").startswith("- ") for t in found), ", %d problem(s)" % len(bad) if bad else ""))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
