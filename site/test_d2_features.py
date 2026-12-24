#!/usr/bin/env python3
"""Is everything the D2 has on its features page?

    python3 site/test_d2_features.py [--ui DIR] [--software FILE] [--list]

It reads the interface's own code (--ui, os/apps/phylaxd2 of RPCortex-v2) and the list of plans (--software, the D2's
SOFTWARE.md) and writes down every screen, menu entry, setting, quick tile, line of the power, contact, lock and map menus,
theme, tone, kind of file, shell command, game and planned part, and adds what has no menu line (SYSTEM below). Each one needs a line
in site/data/d2_coverage.json (the plans: in site-cards.json beside SOFTWARE.md): the card that shows it, or more with a
space between, or "- " and the reason why it has none. A line for something that is gone is wrong, too. --list prints what is found, and the card.

Without the code beside this repository that half is SKIPPED, and it says so. The cards themselves are always checked.
"""
import argparse
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import d2_features  # noqa: E402

UP = os.path.dirname(os.path.dirname(HERE))


def from_code(ui):
    def read(name):
        with open(os.path.join(ui, name), encoding="utf-8") as f:
            return f.read()

    def cut(text, start, end="};"):
        i = text.index(start)
        return text[i:text.index(end, i)]

    def rows(text):                             # the first text of each {...} in a table
        return re.findall(r'^\s*\{"([^"]+)"', text, re.M)
    out = []

    def add(kind, names, least):
        if len(names) < least:
            raise SystemExit("only %d of %s found: the code has changed, so this test has to follow" % (len(names), kind))
        out.extend("%s:%s" % (kind, n) for n in dict.fromkeys(names))
    screens, system, power = read("d2screens.cpp"), read("d2scr_system.cpp"), read("d2scr_power.cpp")
    enum = re.sub(r"//.*", "", cut(read("d2ui.h"), "enum ScreenId {"))
    add("screen", [s for s in re.findall(r"\bS_\w+", enum) if s not in ("S_NONE", "S_COUNT")], 80)
    for table in re.findall(r"const Item (k\w+)\[\]", screens):
        add(table[1:].lower(), rows(cut(screens, "const Item %s[]" % table)), 3)
    add("setting", rows(cut(system, "constexpr SetRow kSet[]")), 20)
    add("sound", rows(cut(system, "const SetRow kSound[]")), 8)
    add("quick", re.findall(r'"([^"]+)"', cut(read("d2scr_quick.cpp"), "const char kName[TILES]")), 12)
    add("power", re.findall(r'"([^"]+)"', cut(power, "static const char *title(int w)", ";")), 5)
    add("contact", re.findall(r'case A_\w+: return (?:upright\(\) \? )?"([^"]+)"', read("d2scr_people.cpp")), 10)
    add("lock", [w for w in cut(read("d2scr_lock.cpp"), 'item() override { return word_nth("PIN', '",').split('"')[1].split("\\0")], 9)
    add("map", re.findall(r'\{"([^"]+)", I_', cut(read("d2scr_map.cpp"), "const ToolLook kTool[]")), 10)
    add("setup", re.findall(r"[A-Z]+", cut(read("d2scr_setup.cpp"), "enum Step : uint8_t {", ", STEPS").split("{")[1]), 9)
    add("theme", rows(cut(read(os.path.join("assets", "gen_palette.py")), "THEMES = [", "\n]").replace("(", "{")), 9)
    add("tone", rows(cut(read("d2chat.cpp"), "static const Tune kTunes[")), 9)
    add("file", re.findall(r'\{"([^"]+)", HUE_', cut(read("d2files.cpp"), "const KindLook kLook[]")), 13)
    add("demo", re.findall(r"<button[^>]*data-try=[^>]*>([^<]+)</button>", read(os.path.join("web", "index.html"))), 20)
    helped = cut(read("d2sample.cpp"), '"help ls ', "nothing here leaves")
    add("command", " ".join(re.findall(r'"((?:help|df) [^"]+)"', helped)).split(), 12)
    return out


def from_plans(path):
    with open(path, encoding="utf-8") as f:
        text = f.read()

    def section(n):
        return re.search(r"^### %s .*?(?=^##)" % re.escape(n), text, re.M | re.S).group(0)

    def table(n):
        return [re.sub(r"[*`]", "", r.split("|")[1]).strip() for r in section(n).splitlines() if r.startswith("|")][2:]
    out = ["plan:" + m for m in re.findall(r"^### 3\.\d+ (.+)$", text, re.M)]
    for n in ("4.1", "4.2", "4.3", "5.2"):
        out += ["plan:" + re.split(r"[:(]", r)[0].strip() for r in table(n)]
    return list(dict.fromkeys(out))


# What has no line in any menu or table, so no code can find it. Kept by hand, from the README beside the interface and the
# plans: add one here when something of the hardware or the system comes in.
SYSTEM = (
    "Settings",
    "Task Manager",
    "Alerts",
    "About",
    "the switch that cuts the radios",
    "the add-on socket",
    "signed updates over the air",
    "backup to the memory card",
    "apps from other people",
    "logging in over SSH",
    "USB as a drive",
    "USB as a security key",
    "USB as a keyboard for scripts",
    "a real keyboard on USB or Bluetooth",
    "a game controller",
    "the link to RPC Studio",
    "the phone app",
    "sound to a speaker or headphones",
    "the microphone",
    "a map of the way one walks",
    "the menu on a held row",
    "two D2s at once in the simulator",
    "writing a 125 kHz tag",
    "imitating a 125 kHz tag",
    "temperature guard while charging",
    "mesh that passes messages on",
    "weather warnings",
    "units and distances",
    "turning with two keys",
    "Task Manager with two keys",
    "WiGLE files",
)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--ui", default=os.path.join(UP, "RPCortex-v2", "os", "apps", "phylaxd2"))
    ap.add_argument("--software", default=os.path.join(UP, "hardware", "phylax-d2", "SOFTWARE.md"))
    ap.add_argument("--list", action="store_true", help="print each thing and the card that shows it")
    a = ap.parse_args()
    bad, cards = d2_features.problems(), {x["id"] for _, x in d2_features.everything()}
    with open(os.path.join(HERE, "data", "d2_coverage.json"), encoding="utf-8") as f:
        said = json.load(f)["covered"]
    private = os.path.join(os.path.dirname(a.software), "site-cards.json")       # the same list for the plans, which are not public
    if os.path.exists(private):
        with open(private, encoding="utf-8") as f:
            said.update(json.load(f)["covered"])
    found, skipped = ["system:" + s for s in SYSTEM], []
    for what, path, get, mine in (("the interface's code", a.ui, from_code, lambda k: not k.startswith(("plan:", "system:"))),
                                  ("the plans", a.software, from_plans, lambda k: k.startswith("plan:"))):
        if not os.path.exists(path):
            print("SKIPPED %s: there is no %s" % (what, path))
            skipped.append(mine)
            continue
        found += get(path)
    used = set()
    for thing in found:
        every = thing.split(":")[0] + ":*"
        key = thing if thing in said else every if every in said else None
        if not key:
            bad.append("%s has neither a card nor a reason in site/data/d2_coverage.json" % thing)
            continue
        used.add(key)
        if a.list:
            print("%-44s %s" % (thing, said[key]))
    for key, to in said.items():
        if key not in used and not any(mine(key) for mine in skipped):
            bad.append("d2_coverage.json: there is no %s any more" % key)
        if to.startswith("- "):
            if len(to) < 12:
                bad.append("d2_coverage.json, %s: that is no reason" % key)
        else:
            bad += ["d2_coverage.json, %s: there is no card %s" % (key, c) for c in to.split() if c not in cards]
    shown = {c for t in said.values() if not t.startswith("- ") for c in t.split()}
    bad += ["the card %s shows nothing that d2_coverage.json names" % c for c in sorted(cards - shown)]
    for b in bad:
        print("  ! " + b)
    print("%d things found, %d cards, %d without a card for a reason%s"
          % (len(found), len(cards), sum(said.get(t, said.get(t.split(":")[0] + ":*", "")).startswith("- ") for t in found), ", %d problem(s)" % len(bad) if bad else ""))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
