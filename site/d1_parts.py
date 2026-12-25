"""The data behind the part picker (d1-parts.html).

    python3 site/d1_parts.py            check that the copied table still matches the software; exit 1 if not
    python3 site/d1_parts.py --write    copy it again

Nothing about a part is written down twice. Where each piece comes from:

    which parts exist, what they do, their signals     phylaxparts.cpp of the Phylax D1's package (--parts-ref)
    which of them the released version can use         novamodtab.cpp and display.cpp of that version (--released-ref)
    which version is released                          the package index of RPCortex-repo
        these three are copied into site/data/d1-parts-table.json, because the site has to build without them
    GPIO numbers                                       the generated tables in docs/d1/wiring.md
    which wire goes where                              WIRES in site/docs_parts.py
    prices, search words, the date of the prices       docs/d1/bom.md
    has it run on a board?                             the {{status:...}} line of the part's guide
    where a part without a pin of its own goes         the "d1 pins set" lines of the guides
    the pins of the D-pad, which the next version reads "A D-pad instead of the knob" in docs/d1/wiring.md, held against
                                                       that version's own source once --parts-ref has them
    the words on the page                              site/data/d1-parts.json, which has no GPIO numbers in it
    parts whose software is still being written        the same file: "coming" on a part, and "hw" with its job, its bus, its
                                                       addresses and its signals until the package's own table has them

site/build.py calls page_data() and puts the result in the page. A part in one place and not in another stops the
build. site/test_d1_parts.py runs every combination through the picker's own rules.
"""

import argparse
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import docs_parts  # noqa: E402

TABLE = os.path.join(HERE, "data", "d1-parts-table.json")
WORDS = os.path.join(HERE, "data", "d1-parts.json")
APP = "os/apps/phylaxd1/"

# The released version has one row for each kind of module. These parts go by another name there and are read by the
# same code: any receiver that sends NMEA at 9600 baud, and the DHT11, which the old row calls "DHT11/22".
SAME_DRIVER = {"neo-6m": "NEO-M8N", "nmea": "NEO-M8N", "dht11": "DHT11/22"}


def stop(text):
    raise SystemExit("d1_parts: " + text)


# ---- reading the software ------------------------------------------------------

def git(repo, *args):
    r = subprocess.run(["git", "-C", repo] + list(args), capture_output=True, text=True)
    if r.returncode:
        stop("git %s: %s" % (" ".join(args), r.stderr.strip()))
    return r.stdout


def plain_c(text):
    return re.sub(r"/\*.*?\*/", "", re.sub(r"(?m)//.*$", "", text), flags=re.S)


def block(text, start):
    m = re.search(re.escape(start) + r".*?=\s*\{(.*?)\n\s*\};", text, re.S)
    if not m:
        stop("no %s in the source" % start)
    return m.group(1)


def signals(board_cpp):
    return re.findall(r'"(\w+)"', plain_c(block(board_cpp, "kNames[PIN_COUNT]")))


def profile(board_cpp, var, names):
    body = plain_c(block(board_cpp, "Profile " + var))
    pins = [p.strip() for p in re.search(r"\{([^{}]*)\}", body).group(1).split(",") if p.strip()]
    if len(pins) != len(names):
        stop("%s has %d pins for %d signals" % (var, len(pins), len(names)))
    return {n: int(p) for n, p in zip(names, pins) if p != "PIN_NONE"}


def parts_table(cpp):
    text = plain_c(cpp)
    order = re.findall(r"JOB_\w+", block(cpp, "kJobs[JOB_COUNT]"))
    jobs = [{"slug": s, "label": l, "required": r == "true"}
            for s, l, r in re.findall(r'\{\s*"(\w+)",\s*"([^"]+)",\s*(true|false)\s*\}', block(text, "kJobs[JOB_COUNT]"))]
    if len(order) != len(jobs) or not jobs:
        stop("could not read kJobs")
    slug = {j: jobs[i]["slug"] for i, j in enumerate(order)}
    body = block(text, "kParts[]")
    parts = []
    for i, name, job, bus, addr, det, drv, pins in re.findall(
            r'\{\s*"([\w-]+)",\s*"((?:[^"\\]|\\.)*)",\s*(JOB_\w+),\s*BUS_(\w+),\s*(\w+),\s*DET_(\w+),\s*(DRIVER|NO_DRIVER),\s*\{([^{}]*)\}\s*\}', body):
        parts.append({"id": i, "name": name.replace('\\"', '"'), "job": slug[job], "bus": bus, "driver": drv == "DRIVER", "addr": [a[2:].lower()] if (a := addr) != "0" else [],
                      "pins": [p[4:].lower() for p in re.findall(r"PIN_\w+", pins)]})
    if len(parts) != body.count("JOB_"):
        stop("read %d of the %d rows of kParts" % (len(parts), body.count("JOB_")))
    return jobs, parts


def released_modules(modtab, display):
    """chip name -> its signals, for everything the released version has a row for, and its screens."""
    text = plain_c(modtab)
    arrays = {n: sorted(p[4:].lower() for p in re.findall(r"PIN_\w+", b))
              for n, b in re.findall(r"PinId (\w+)\[\]\s*=\s*\{([^}]*)\}", text)}
    mods = {}
    for chip, pins in re.findall(r'\{\s*"\w+",\s*"[^"]*",\s*"([^"]*)",\s*BUS_\w+,\s*CAT_\w+,\s*(M\(\w+\)|nullptr, 0)', text):
        mods[chip] = arrays[pins[2:-1]] if pins[0] == "M" else []
    screens = re.findall(r'ieq\(s,\s*"(\w+)"\)\)\s*return PANEL_(?!AUTO)', display)
    if len(mods) < 10 or not screens:
        stop("could not read the released version's modules")
    return mods, screens


def read_software(a):
    def at(ref, name):
        return git(a.rpcortex, "show", "%s:%s%s" % (ref, APP, name))
    with open(os.path.join(a.packages, "repo-v2", "index.json"), encoding="utf-8") as f:
        pkg = [p for p in json.load(f)["packages"] if p["name"] == "phylaxd1"][0]
    version = pkg["ver"]
    src = re.search(r'#define PHYLAXD1_VER "([^"]+)"', at(a.released_ref, "phylaxd1.cpp")).group(1)
    if src != version:
        stop("the package index has version %s and %s has %s: name the released commit with --released-ref" % (version, a.released_ref, src))
    jobs, parts = parts_table(at(a.parts_ref, "phylaxparts.cpp"))
    # A version with a table of parts of its own can be told what is missing. The ones before it are read off their modules.
    says = "phylaxparts.cpp" in git(a.rpcortex, "ls-tree", "--name-only", a.released_ref + ":" + APP).split()
    own = {p["id"]: p for p in parts_table(at(a.released_ref, "phylaxparts.cpp"))[1]} if says else {}
    mods, screens = ({}, []) if says else released_modules(at(a.released_ref, "novamodtab.cpp"), at(a.released_ref, "display.cpp"))
    board_cpp = at(a.released_ref, "phylaxboard.cpp")
    names = signals(board_cpp)
    pins = {"pico2w": profile(board_cpp, "kPico2W", names), "picoplus2w": profile(board_cpp, "kPicoPlus2W", names)}
    new = at(a.parts_ref, "phylaxboard.cpp")
    # The next version may know more signals, and none of the old ones may have moved.
    new_names = signals(new)
    new_pins = profile(new, "kPico2W", new_names)
    if [n for n in new_names if n in names] != names or {s: g for s, g in new_pins.items() if s in names} != pins["pico2w"]:
        stop("the pins of the released version and of %s differ: look at this before going on" % a.parts_ref)
    more = {s: new_pins.get(s) for s in new_names if s not in names}
    encoder = at(a.released_ref, "novainput.cpp")
    for p in parts:
        chip = SAME_DRIVER.get(p["id"], p["name"])
        if says:
            has = p["id"] in own and own[p["id"]]["driver"] and own[p["id"]]["pins"] == p["pins"]
        elif p["job"] == "screen":
            has = p["id"] in screens
        elif p["job"] == "input":
            has = bool(p["pins"]) and all("PIN_" + s.upper() in encoder for s in p["pins"])
        else:
            has = mods.get(chip) == sorted(p["pins"])
        p["released"] = p["driver"] and has
    return {"made_by": "site/d1_parts.py --write. Do not edit.", "version": version, "says_parts": says, "arch": pkg["arch"],
            "signals": names, "next_pins": more, "profiles": pins, "jobs": jobs, "parts": parts}


# ---- reading the guides ---------------------------------------------------------

def guide(name):
    with open(os.path.join(ROOT, "docs", "d1", name + ".md"), encoding="utf-8") as f:
        return f.read()


def bom():
    """name -> {what, price, low, high, find, list}, and the month the prices are from. low is None without a price."""
    text = guide("bom")
    when = re.search(r"gathered in (\w+ \d{4})", text)
    if not when:
        stop("bom.md does not say when its prices were gathered")
    out = {}
    for part in re.split(r"(?m)^## ", text)[1:]:
        for what, _, price, where in re.findall(r"^\| ([^|]*\*\*[^|]*) \| ([^|]*) \| ([^|]*) \| ([^|]*) \|$", part, re.M):
            name = re.search(r"\*\*(.+?)\*\*", what).group(1)
            m = re.match(r"(?:\$(\d+) to|under|up to) \$(\d+)$", price)
            if not m and price != "no price":
                stop("cannot read the price of %s in bom.md: %s" % (name, price))
            find = re.search(r"[Ss]earch `([^`]+)`", where)
            out[name] = {"what": re.sub(r"[*]", "", re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", what)).strip(), "price": price if m else "",
                         "low": int(m.group(1) or 0) if m else None, "high": int(m.group(2)) if m else None,
                         "find": find.group(1) if find else name if "](http" in where else "", "list": part.split("\n")[0]}
    return out, when.group(1)


def fill_prices(text):
    """The sums of the price list, wherever a page or a guide asks for one:

        {{total:Recommended}}   everything in the lists of bom.md down to that heading, "$30 to $53"
        {{unpriced}}            the parts of the list that have no price
        {{prices_when}}         the month the prices are from
    """
    if "{{total:" not in text and "{{unpriced}}" not in text and "{{prices_when}}" not in text:
        return text
    rows, when = bom()
    lists = list(dict.fromkeys(r["list"] for r in rows.values()))

    def total(m):
        if m.group(1) not in lists:
            stop("bom.md has no list called %s" % m.group(1))
        have = [r for r in rows.values() if lists.index(r["list"]) <= lists.index(m.group(1)) and r["price"]]
        return "$%d to $%d" % (sum(r["low"] for r in have), sum(r["high"] for r in have))
    text = re.sub(r"\{\{total:([^{}]+)\}\}", total, text)
    none = ["the " + n for n, r in rows.items() if not r["price"]]
    return text.replace("{{unpriced}}", ", ".join(none)).replace("{{prices_when}}", when)


def status_of(name):
    m = re.search(r"^\{\{status:(\w+)(?:\|([^}]*))?\}\}$", guide(name), re.M)
    if not m:
        stop("docs/d1/%s.md has no status line" % name)
    tone, head, text = docs_parts.STATUS[m.group(1)]
    if m.group(1) == "desk":
        text = ""                                    # the page says it once for all of them
    return {"tone": tone, "head": head, "text": m.group(2) or text}


def suggested_pins():
    """Where the guides put the signals that the board profile gives no pin of their own, or that have to move."""
    out = {}
    for n in ("mod-battery", "mod-ibutton", "mod-buzzer"):
        for sig, g in re.findall(r"^d1 pins set (\w+) (\d+)$", guide(n), re.M):
            if out.setdefault(sig, int(g)) != int(g):
                stop("the guides put %s on two different pins" % sig)
    if len(set(out.values())) != len(out):
        stop("the guides suggest one pin for two parts: %s" % out)
    return out


# ---- the page's data --------------------------------------------------------------

def coming_parts(table, words):
    """The parts people can look at before their software exists. Finished ones always come before them."""
    own = {p["id"]: p for p in table["parts"]}
    out = []
    for i, w in words["parts"].items():
        if not w.get("coming"):
            continue
        t, hw = own.get(i), w.get("hw")
        if t and t["released"]:
            stop('the released software drives %s now: take "coming" out of its entry in site/data/d1-parts.json' % i)
        if not t and not hw:
            stop("%s is not in the software's table, so its entry needs hw" % i)
        out.append({"id": i, "coming": True, "undecided": 0, **{k: t[k] for k in ("job", "bus", "addr", "pins") if t}, **(hw or {})})
    return out


def page_data(table=None, words=None):
    if table is None:
        with open(TABLE, encoding="utf-8") as f:
            table = json.load(f)
    if words is None:
        with open(WORDS, encoding="utf-8") as f:
            words = json.load(f)
    prices, when = bom()
    dpad = docs_parts.dpad_pins()
    order = table["signals"] + [s for s in dpad if s not in table["signals"]]
    if any(dpad[s] != table["profiles"]["pico2w"][s] for s in dpad if s in table["signals"]):
        stop("docs/d1/wiring.md gives a D-pad other pins for OK, Back or Home than the knob has")

    # The table in the wiring guide and the board profile have to agree about every signal.
    profiles = {}
    for b, pins in table["profiles"].items():
        shown = docs_parts.board_pins(b)
        shown = dict({s: g for s, g in dpad.items() if s in table["signals"]}, **shown)       # they have a table of their own
        wrong = [s for s in shown if pins.get(s) != shown[s]] + [s for s in pins if s not in shown]
        if wrong:
            stop("docs/d1/wiring.md and the software do not agree about %s on %s" % (", ".join(wrong), b))
        profiles[b] = pins

    if words["version"] != table["version"]:
        stop("site/data/d1-parts.json was written for version %s and %s is released: read it again" % (words["version"], table["version"]))
    coming_soon = coming_parts(table, words)
    soon = {p["id"] for p in coming_soon}
    offered = [p for p in table["parts"] if p["released"] and p["bus"] != "NONE"]
    # A part of the next version that the picker offers already, and says so.
    coming = [dict(p, pins=p["pins"] or list(dpad)) for p in table["parts"] if not p["released"] and words["parts"].get(p["id"], {}).get("next")]
    for p in coming:
        if p["id"] != "dpad" or set(p["pins"]) != set(dpad) or any(dpad.get(s, g) != g for s, g in table["next_pins"].items()):
            stop("the next version and docs/d1/wiring.md do not agree about the pins of %s" % p["id"])
    offered += coming
    place = [p["id"] for p in table["parts"]]
    offered.sort(key=lambda p: place.index(p["id"]))
    offered += coming_soon
    hidden = [p for p in table["parts"] if p["id"] not in {o["id"] for o in offered} and not p["released"]]
    for have, want, what in ((words["parts"], offered, "parts"), (words["left_out"], hidden, "left_out")):
        if set(have) != {p["id"] for p in want}:
            stop("site/data/d1-parts.json, %s: %s" % (what, ", ".join(sorted(set(have) ^ {p["id"] for p in want}))))

    def buy(names):
        out = []
        for n in names:
            if isinstance(n, dict):
                out.append(n)                                       # its own source, or no price at all
            elif n in prices:
                out.append(dict(prices[n], name=n, **({"note": words["buy_notes"][n]} if n in words["buy_notes"] else {})))
            else:
                stop("bom.md has no price for %s" % n)
        return out

    parts = []
    for p in offered:
        w = words["parts"][p["id"]]
        if not all(s in order for s in p["pins"]):
            stop("%s wants a signal that no board knows" % p["id"])
        wires = [[a, s, n] for k in w["wires"] for a, s, n in docs_parts.WIRES[k]]
        used = {s for _, s, _ in wires if s in order}
        if sum(s == "?" for _, s, _ in wires) != p.get("undecided", 0):
            stop("%s: the wires without a pin and its hw differ" % p["id"])
        if used != set(p["pins"]):
            stop("the wires of %s and its signals differ: %s" % (p["id"], ", ".join(sorted(used ^ set(p["pins"])))))
        for _, line in w.get("before", {}).get("lines", []):
            if "\n```\n%s\n```\n" % line not in guide(w["guide"]):
                stop("the guide %s does not give the command: %s" % (w["guide"], line))
        if p["id"] in soon:
            st = {"tone": "wait", "head": words["coming"]["badge"], "text": ""}
        else:                                                       # a part without a guide of its own was tested on a computer, no more
            st = w.get("status") or (status_of(w["guide"]) if "guide" in w else dict(zip(("tone", "head", "text"), docs_parts.STATUS["desk"])))
        if p["id"] in soon and any(b.get("price") for b in w["buy"] if isinstance(b, dict)):
            stop("%s is coming, and has a price: nobody should buy it yet" % p["id"])
        parts.append({"id": p["id"], "job": p["job"], "pins": p["pins"], "wires": wires, "status": st, "buy": buy(w["buy"]),
                      **({"coming": True, "undecided": p["undecided"], "bus": p["bus"]} if p["id"] in soon else {}), "addr": p["addr"],
                      **{k: w[k] for k in ("title", "does", "volts", "guide", "tips", "pick", "before", "the", "art", "roles", "next", "short", "sim", "not_with", "wants", "includes") if k in w}})
    boards = [dict(b, buy=buy(b.get("buy", []))) for b in words["boards"]]
    for b in boards:
        if b["runs"] and b["profile"] not in profiles:
            stop("no pins for %s" % b["id"])
    known = {j["slug"] for j in table["jobs"]}
    every = table["jobs"] + [{"slug": s, "required": False} for s in words["jobs"] if s not in known]
    if set(words["jobs"]) - {p["job"] for p in parts}:
        stop("jobs without a part: %s" % ", ".join(sorted(set(words["jobs"]) - {p["job"] for p in parts})))
    jobs = [dict(j, **words["jobs"][j["slug"]]) for j in every if any(p["job"] == j["slug"] for p in parts)]
    profiles = {k: v for k, v in profiles.items() if k in {b["profile"] for b in boards if b["runs"]}}
    return {"version": table["version"], "when": when, "signals": order, "next": words["dpad_next"], "says": table["says_parts"],
            "next_pins": {s: g for s, g in dpad.items() if s not in table["signals"]}, "profiles": profiles, "jobs": jobs, "parts": parts,
            "boards": boards, "base": buy(words["base"]), "groups": words["groups"], "sets": words["sets"], "notes": words["notes"],
            "left_out": [dict(words["left_out"][p["id"]], id=p["id"]) for p in hidden] + words["left_out_more"],
            "coming": words["coming"], "many_i2c": words["many_i2c"], "suggest": suggested_pins(), "set_aside": words["set_aside"],
            "header": docs_parts.HEADER, "power": docs_parts.POWER, "color": docs_parts.COLOR, "kind": docs_parts.KIND, "role": docs_parts.ROLE}


def sim_data(data):
    """What the simulator needs to read a build from its address and to name the parts: the rules' part of the data."""
    keep = {"parts": ("id", "job", "pins", "short", "sim", "the", "next", "coming", "undecided", "addr", "not_with", "wants", "includes"), "boards": ("id", "profile", "runs", "short", "code", "reason", "help"), "jobs": ("slug", "required", "the")}
    out = {k: data[k] for k in ("version", "signals", "next", "says", "next_pins", "profiles", "suggest", "set_aside", "header", "coming", "many_i2c")}
    for k, fields in keep.items():
        out[k] = [{f: x[f] for f in fields if f in x} for x in data[k]]
    return out


def page_json(data):
    """The data as it goes into a <script> of the page."""
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/").replace("{{", "{ {")


# ---- the command --------------------------------------------------------------------

def arguments(argv=None):
    ap = argparse.ArgumentParser(description="The part picker's copy of the Phylax D1's table of parts")
    ap.add_argument("--write", action="store_true", help="write site/data/d1-parts-table.json")
    ap.add_argument("--rpcortex", default=os.path.join(ROOT, "..", "RPCortex-v2"), help="the RPCortex v2 repository")
    ap.add_argument("--packages", default=os.path.join(ROOT, "..", "RPCortex-repo"), help="the package repository")
    ap.add_argument("--parts-ref", default="d1-next", help="the commit or branch with the table of parts")
    ap.add_argument("--released-ref", default="main", help="the commit or branch the released package was built from")
    return ap.parse_args(argv)


def main():
    a = arguments()
    text = json.dumps(read_software(a), indent=1, ensure_ascii=False)
    text = re.sub(r"\[\s+([^\[\]{}]*?)\s+\]", lambda m: "[" + re.sub(r"\s+", " ", m.group(1)) + "]", text) + "\n"
    if a.write:
        with open(TABLE, "w", encoding="utf-8") as f:
            f.write(text)
        print("wrote " + os.path.relpath(TABLE, ROOT))
        return
    with open(TABLE, encoding="utf-8") as f:
        if f.read() != text:
            stop("site/data/d1-parts-table.json is out of date. Look at what changed, then run this with --write")
    page_data()
    print("the picker's parts match the software")


if __name__ == "__main__":
    main()
