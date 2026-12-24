"""The features page of the Phylax D2 (d2-features), from site/data/d2_features.json.

One entry in there is one card. Its fields:

    id      also the card's address, d2-features#id, the name of its scene in site/d2_feature_scenes.js, and of its
            pictures, img/d2/features/<id>.webp and <id>-light.webp for the light theme (site/d2_feature_screens.py takes them)
    name    short
    line    one plain sentence about what it does for you
    alt     what the picture shows
    open    the app the simulator opens at: a name of the table AT in d2-sim/d2.js. Without one the simulator just opens
    press   or: the button under the simulator that shows it, word for word
    then    what to do there after that
    guide   a guide of docs/d2/, with or without a #heading
    words   what people search for, besides what is in the name and the line
    newer   true while the simulator on this site does not have it yet. The page never shows that

The build stops when a picture is missing, or a name in open, press or guide leads nowhere.
"""
import html
import json
import os
import re
import struct

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PAGE = "d2-features.html"
PICTURES = "img/d2/features/"
FIELDS = {"id", "name", "line", "alt", "open", "press", "then", "guide", "words", "newer"}


def load():
    with open(os.path.join(HERE, "data", "d2_features.json"), encoding="utf-8") as f:
        return json.load(f)["groups"]


def everything(groups=None):
    return [(g, x) for g in groups or load() for x in g["features"]]


def picture_size(path):
    """Width and height of a lossless WebP, from its first bytes."""
    with open(path, "rb") as f:
        head = f.read(25)
    if head[:4] != b"RIFF" or head[12:16] != b"VP8L":
        raise SystemExit("%s is not a lossless WebP: take it with site/d2_feature_screens.py" % path)
    bits = struct.unpack("<I", head[21:25])[0]
    return (bits & 0x3FFF) + 1, (bits >> 14 & 0x3FFF) + 1


def problems():
    """What is wrong with the data. Broken links to guides are found by the build's own check of every link."""
    out, seen, groups = [], set(), load()
    with open(os.path.join(ROOT, "d2-sim", "d2.js"), encoding="utf-8") as f:
        table = re.search(r"const AT = \{(.*?)\n\};", f.read(), re.S)
    names = set(re.findall(r"'?([\w-]+)'?: \[", table.group(1))) if table else set()
    with open(os.path.join(ROOT, "d2-sim", "index.html"), encoding="utf-8") as f:
        buttons = {html.unescape(b) for b in re.findall(r"<button[^>]*data-try=[^>]*>([^<]+)</button>", f.read())}
    with open(os.path.join(HERE, "d2_feature_scenes.js"), encoding="utf-8") as f:
        scenes = set(re.findall(r"^  (\w+): async", f.read(), re.M))
    for g, x in everything(groups):
        def bad(why):
            out.append("site/data/d2_features.json, %s: %s" % (x.get("id", "?"), why))
        for k in ("id", "name", "line", "alt", "words"):
            if not x.get(k):
                bad("no %s" % k)
        if set(x) - FIELDS:
            bad("what is %s?" % ", ".join(sorted(set(x) - FIELDS)))
        if x["id"] in seen or x["id"] in {"g-" + o["id"] for o in groups}:
            bad("this id is there twice")
        seen.add(x["id"])
        for kind in ("", "-light"):
            if not os.path.exists(os.path.join(ROOT, PICTURES, x["id"] + kind + ".webp")):
                bad("there is no picture %s%s%s.webp: run site/d2_feature_screens.py --only %s" % (PICTURES, x["id"], kind, x["id"]))
        if x["id"] not in scenes:
            bad("site/d2_feature_scenes.js has no scene for it")
        if "open" in x and x["open"] not in names:
            bad("the simulator cannot be opened at %r: the table AT in d2-sim/d2.js has no such name" % x["open"])
        if "press" in x and x["press"] not in buttons and not x.get("newer"):
            bad("the simulator's page has no button %r" % x["press"])
    for f in sorted(os.listdir(os.path.join(ROOT, PICTURES))) if os.path.isdir(os.path.join(ROOT, PICTURES)) else []:
        if re.sub(r"(-light)?\.webp$", "", f) not in seen:
            out.append("%s%s belongs to no feature" % (PICTURES, f))
    return out


def hint(x):
    """What to do in the simulator to see it, where opening it is not enough."""
    if x.get("press"):
        return "There, press &ldquo;%s&rdquo;%s" % (html.escape(x["press"]), ", then %s" % html.escape(x["then"]) if x.get("then") else "")
    if x.get("then"):
        return ("Then: %s" if x.get("open") else "There: %s") % html.escape(x["then"])
    return ""


def card(x, root):
    # one for each theme: the hidden one is lazy, so it is not fetched
    pics = ""
    for kind, cls in (("", "on-dark-only"), ("-light", "on-light-only")):
        path = PICTURES + x["id"] + kind + ".webp"
        full = os.path.join(ROOT, path)
        w, h = picture_size(full) if os.path.exists(full) else (320, 240)
        pics += ('<img class="%s" src="%s%s" width="%d" height="%d" alt="%s" loading="lazy" decoding="async">'
                 % (cls, root, path, w, h, html.escape(x["alt"], quote=True)))
    about = '<span class="vh">: %s</span>' % html.escape(x["name"])
    links = '<a href="%sd2-sim/%s">Try it%s</a>' % (root, "?open=" + x["open"] if x.get("open") else "", about)
    if x.get("guide"):
        name, _, frag = x["guide"].partition("#")
        links += '<a href="%sdocs/d2/%s.html%s">Guide%s</a>' % (root, name, "#" + frag if frag else "", about)
    tip = '<p class="f-tip">%s</p>' % hint(x) if hint(x) else ""
    return ('<li class="f-card" id="%s"><div class="f-pic">%s</div>'
            '<div class="f-txt"><h3>%s</h3><p>%s</p></div><div class="f-go"><div>%s</div>%s</div></li>'
            % (x["id"], pics, html.escape(x["name"]), html.escape(x["line"]), links, tip))


def blocks(root):
    """{{d2_feature_filters}}, {{d2_feature_cards}} and {{d2_feature_count}} of the page."""
    groups = load()
    n = len(everything(groups))
    chips = '<button type="button" value="" aria-pressed="true">All <span>%d</span></button>' % n
    cards = ""
    for g in groups:
        chips += '<button type="button" value="g-%s" aria-pressed="false">%s <span>%d</span></button>' % (g["id"], html.escape(g["title"]), len(g["features"]))
        cards += ('<section class="f-group" id="g-%s" aria-labelledby="h-%s"><div class="f-head"><h2 id="h-%s">%s</h2><p>%s</p></div><ul class="f-cards">%s</ul></section>'
                  % (g["id"], g["id"], g["id"], html.escape(g["title"]), html.escape(g["text"]), "".join(card(x, root) for x in g["features"])))
    return {"d2_feature_filters": chips, "d2_feature_cards": cards, "d2_feature_count": str(n)}


def search_entries():
    """The cards, as site/site_search.py wants them."""
    return [{"u": "../d2-features#" + x["id"], "y": "feature", "in": "d2", "t": x["name"], "n": x["name"], "g": g["title"],
             "d": x["line"], "k": x["words"], "s": [["", "", ""]]} for g, x in everything()]
