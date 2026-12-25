"""The features page of the Phylax D1 (d1-features), from site/data/d1_features.json.

One entry in there is one card. Only what the released package does is a card ("version" at its top). Its fields:

    id      also the card's address, d1-features#id, and the name of its picture, img/d1/features/<id>.png
    name    short
    line    one plain sentence about what it does for you
    alt     what the picture shows
    needs   the parts it does not work without, by their names in site/data/d1-parts.json. None: the screen and the knob are enough
    run     board: it has run on a real board; desk: docs/d1/status.md says it has not; tests: it passes its tests on a computer, and
            status.md does not speak of boards; newer: on a board, with software newer than the released one
    guide   a guide of docs/d1/, with or without a #heading
    where   where it is in the simulator of this site, whose menus are newer. Without it the simulator does not show it
    keys    what leads to the picture, as in site/d1_screens.py, in a simulator of the released version
    words   what people search for, besides what is in the name and the line

    <a Python with playwright> site/d1_features.py --wasm OLD.wasm [--chrome PATH] [ids]        takes the pictures

The module of version 1.9.0 is in this repository's history: git show c4eb777:sim/phylaxd1-sim.wasm.
The build stops when a picture, a part or a place in the simulator is missing. site/test_d1_features.py asks the package itself.
"""
import html
import json
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PAGE = "d1-features.html"
PICTURES = "img/d1/features/"
FIELDS = {"id", "name", "line", "alt", "needs", "run", "guide", "where", "keys", "words"}
NEEDS = {"cc1101": "the CC1101 radio", "sx1276": "the SX1276 radio", "vs1838b": "an infrared receiver", "pn532": "a PN532 reader", "ds1990": "an iButton probe",
         "neo-m8n": "a GPS module", "dht11": "a DHT11 sensor", "divider": "a battery and two resistors", "microsd": "a microSD slot", "piezo": "a buzzer, a motor or a light"}
RUN = {"board": "Runs on a real board", "desk": "Tested on a computer, not on a board yet", "tests": "Tested on a computer", "newer": "Tried on a board, with newer software"}


def load():
    with open(os.path.join(HERE, "data", "d1_features.json"), encoding="utf-8") as f:
        return json.load(f)


def everything():
    return [(g, x) for g in load()["groups"] for x in g["features"]]


def parts():
    with open(os.path.join(HERE, "data", "d1-parts.json"), encoding="utf-8") as f:
        return json.load(f)


def picture_size(path):
    with open(path, "rb") as f:
        return struct.unpack(">II", f.read(24)[16:24])


def problems():
    """What is wrong with the data. Broken links to guides are found by the build's own check of every link."""
    out, seen, picker, data = [], set(), parts(), load()
    if data["version"] != picker["version"]:
        out.append("site/data/d1_features.json is about version %s and %s is released: go through its cards again" % (data["version"], picker["version"]))
    with open(os.path.join(ROOT, "sim", "phylaxd1-sim.wasm"), "rb") as f:
        module = f.read()
    for g, x in everything():
        def bad(why):
            out.append("site/data/d1_features.json, %s: %s" % (x.get("id", "?"), why))
        for k in ("id", "name", "line", "alt", "run", "guide", "keys", "words"):
            if not x.get(k):
                bad("no %s" % k)
        if set(x) - FIELDS:
            bad("what is %s?" % ", ".join(sorted(set(x) - FIELDS)))
        if x["id"] in seen or x["id"] in {"g-" + o["id"] for o in data["groups"]}:
            bad("this id is there twice")
        seen.add(x["id"])
        if x.get("run") not in RUN:
            bad("run is one of %s" % ", ".join(RUN))
        for p in x.get("needs", []):
            if p not in picker["parts"] or picker["parts"][p].get("next") or p not in NEEDS:
                bad("the part picker does not offer the part %r" % p)
        if not os.path.exists(os.path.join(ROOT, PICTURES, x["id"] + ".png")):
            bad("there is no picture %s%s.png: run site/d1_features.py --wasm ... %s" % (PICTURES, x["id"], x["id"]))
        for word in x.get("where", "").split(", "):
            if word and word.encode() not in module:
                bad("the simulator has no %r" % word)
    for f in sorted(os.listdir(os.path.join(ROOT, PICTURES))) if os.path.isdir(os.path.join(ROOT, PICTURES)) else []:
        if f[:-4] not in seen:
            out.append("%s%s belongs to no feature" % (PICTURES, f))
    return out


def card(x, root):
    full = os.path.join(ROOT, PICTURES, x["id"] + ".png")
    w, h = picture_size(full) if os.path.exists(full) else (512, 256)
    needs, about = x.get("needs", []), '<span class="vh">: %s</span>' % html.escape(x["name"])
    links = ""
    if x.get("where"):
        links = '<a href="%sd1-sim.html#board=pico2_w&amp;parts=%s">Try it%s</a>' % (root, ",".join(["ssd1309", "ec11"] + needs), about)
    name, _, frag = x["guide"].partition("#")
    links += '<a href="%sdocs/d1/%s.html%s">Guide%s</a>' % (root, name, "#" + frag if frag else "", about)
    need = ('<a href="%sd1-parts.html#parts=%s">Needs %s</a>' % (root, ",".join(needs), " and ".join(NEEDS[p] for p in needs))) if needs else "No extra part"
    tip = '<p class="f-tip">In %s</p>' % html.escape(x["where"]) if x.get("where") else ""
    return ('<li class="f-card"%s id="%s"><div class="f-pic"><img src="%s%s%s.png" width="%d" height="%d" alt="%s" loading="lazy" decoding="async"></div>'
            '<div class="f-txt"><h3>%s</h3><p>%s</p><p class="f-need">%s</p><p class="f-run" data-run="%s">%s</p></div><div class="f-go"><div>%s</div>%s</div></li>'
            % ("" if needs else " data-free", x["id"], root, PICTURES, x["id"], w, h, html.escape(x["alt"], quote=True),
               html.escape(x["name"]), html.escape(x["line"]), need, x["run"], RUN[x["run"]], links, tip))


def blocks(root):
    """{{d1_feature_filters}}, {{d1_feature_cards}}, {{d1_feature_count}} and {{d1_feature_free}} of the page."""
    data, n = load(), len(everything())
    free = sum(not x.get("needs") for _, x in everything())
    chips = ('<button type="button" value="" aria-pressed="true">All <span>%d</span></button>'
             '<button type="button" value="free" aria-pressed="false">Works with only the screen and the knob <span>%d</span></button>' % (n, free))
    cards = ""
    for g in data["groups"]:
        chips += '<button type="button" value="g-%s" aria-pressed="false">%s <span>%d</span></button>' % (g["id"], html.escape(g["title"]), len(g["features"]))
        cards += ('<section class="f-group" id="g-%s" aria-labelledby="h-%s"><div class="f-head"><h2 id="h-%s">%s</h2><p>%s</p></div><ul class="f-cards">%s</ul></section>'
                  % (g["id"], g["id"], g["id"], html.escape(g["title"]), html.escape(g["text"]), "".join(card(x, root) for x in g["features"])))
    return {"d1_feature_filters": chips, "d1_feature_cards": cards, "d1_feature_count": str(n), "d1_feature_free": str(free), "d1_feature_version": data["version"]}


def search_entries():
    """The cards, as site/site_search.py wants them."""
    return [{"u": "../d1-features#" + x["id"], "y": "d1feature", "in": "d1", "t": x["name"], "n": x["name"], "g": g["title"],
             "d": x["line"], "k": x["words"], "s": [["", "", ""]]} for g, x in everything()]


def main():
    import argparse
    import base64

    from playwright.sync_api import sync_playwright
    sys.path.insert(0, HERE)
    import d1_screens as s
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("ids", nargs="*")
    ap.add_argument("--wasm", required=True, help="the simulator module of the released version")
    ap.add_argument("--chrome")
    a = ap.parse_args()
    with open(a.wasm, "rb") as f:
        module = base64.b64encode(f.read()).decode()
    os.makedirs(os.path.join(ROOT, PICTURES), exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=a.chrome) if a.chrome else p.chromium.launch()
        for _, x in everything():
            if a.ids and x["id"] not in a.ids:
                continue
            page = b.new_page()
            page.evaluate(s.START, [module, 8000])
            for k in x["keys"].split():
                if k[0] == "w":
                    page.evaluate("ms => run(ms)", int(k[1:]))
                    continue
                name, _, n = k.partition("*")
                for _ in range(int(n or 1)):
                    page.evaluate("k => key(k)", s.KEYS[name])
            s.png(page.evaluate("panel()"), os.path.join(ROOT, PICTURES, x["id"] + ".png"))
            page.close()
        b.close()


if __name__ == "__main__":
    main()
