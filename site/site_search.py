"""What the search in the nav looks through: docs/search.json, read by js/search.js when somebody opens the search.

The guides are in it already (site/shared_guides.py, search_index). This adds the pages of site/pages/, the cards of the
D2's features page and the Phylax D1's parts. An entry:

    u  address, from docs/       y  page, feature or part; a guide has none      in  the product it is about
    t  title     n  short name   g  the group it is in     d  description        k  words people search for
    s  [heading's id, heading, text], for each part of the page; a fourth item has more words for that part

A page with "noindex" at its top is left out. site/data/search.json has more words for the pages.
"""
import html
import json
import os
import re

import d1_features
import d2_features
from shared_guides import plain

HERE = os.path.dirname(os.path.abspath(__file__))
WHOLE = {d1_features.PAGE, d2_features.PAGE}                  # its cards are in the index one by one


def parts(body):
    """[id, heading, text] of a page: cut at its headings, each with the id to go to."""
    body = re.sub(r"<(script|style|svg|template|noscript|figcaption|form|nav)\b.*?</\1>", " ", body, flags=re.S)
    body = re.sub(r'<p class="fcc-note">.*?</p>', " ", body, flags=re.S)
    out, here, at = [["", "", ""]], "", 0
    for m in re.finditer(r"<(section|article|details)\b([^>]*)>|<(h[1-3]|summary)\b([^>]*)>(.*?)</\3>", body, re.S):
        out[-1][2] += " " + body[at:m.start()]
        at = m.end()
        tag, own = m.group(1) or m.group(3), re.search(r'\bid="([^"]+)"', m.group(2) or m.group(4) or "")
        if m.group(1):
            here = own.group(1) if own else here if tag != "section" else ""
        elif tag != "h1":
            out.append([own.group(1) if own else here, plain(m.group(5)), ""])
    out[-1][2] += " " + body[at:]
    return [[i, h, plain(t)] for i, h, t in out if h or plain(t)] or [["", "", ""]]


def page_entries(pages):
    """pages: [(meta, body)] of site/pages/."""
    with open(os.path.join(HERE, "data", "search.json"), encoding="utf-8") as f:
        data = json.load(f)
    words, more_for = data["words"], data["sections"]
    out = []
    for meta, body in pages:
        name = meta["path"][: -len(".html")]
        if meta.get("noindex"):
            continue
        out.append({"u": "../" + ("" if name == "index" else name), "y": "page", "in": meta.get("nav", ""), "t": meta["title"],
                    "n": "Home" if name == "index" else meta["title"], "g": "", "d": html.unescape(meta.get("description", "")), "k": words.pop(name, ""),
                    "s": [["", "", ""]] if meta["path"] in WHOLE else parts(body)})
    for e in out:                                   # words for one part of a page go behind its text, as a fourth item
        for s in e["s"]:
            more = more_for.pop(e["u"][3:] + "#" + s[0], "") if s[0] else ""
            if more:
                s.append(more)
    if more_for:
        raise SystemExit("site/data/search.json has words for %s, which is not there" % ", ".join(sorted(more_for)))
    for name, more in list(words.items()):
        if isinstance(more, dict):                  # a page that site/build.py does not make: the simulator
            out.append(dict({"y": "page", "in": "", "g": "", "s": [["", "", ""]]}, **more))
            del words[name]
    if words:
        raise SystemExit("site/data/search.json has words for %s, which is not a page" % ", ".join(sorted(words)))
    return out


def part_entries():
    """The Phylax D1's parts. Each opens the part picker with that part chosen."""
    with open(os.path.join(HERE, "data", "d1-parts.json"), encoding="utf-8") as f:
        cfg = json.load(f)
    return [{"u": "../d1-parts#parts=" + i, "y": "part", "in": "d1", "t": p["title"], "n": p["title"], "g": "Phylax D1 part" + (", in development" if p.get("coming") else ""),
             "d": p["does"], "k": p["short"], "s": [["", "", ""]]} for i, p in cfg["parts"].items() if not p.get("next")]


def index(guides, pages):
    """The whole index as JSON. guides: what shared_guides.Pages.search_index() gives."""
    out = json.loads(guides) + page_entries(pages) + d2_features.search_entries() + d1_features.search_entries() + part_entries()
    return json.dumps(out, ensure_ascii=False, separators=(",", ":"))
