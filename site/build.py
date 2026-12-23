#!/usr/bin/env python3
"""Build phylaxlabs.app from its sources.

    python3 site/build.py                  write the site into the repository root
    python3 site/build.py --out DIR        write a complete copy into DIR (for a preview)
    python3 site/build.py --status "text"  show a status bar line, whatever site.json says
    python3 site/build.py --check          build into a scratch folder and only check links

SOURCES
-------
  site/pages/*.html     one page each: a front-matter block, then the body
  site/data/site.json   the name, the nav, the footer and the status bar
  site/data/donate.json the ways to give on the donate page; a card's button appears once it has a url
  site/data/d1.json     the Phylax D1 progress list and resource links
  site/data/docs.json   the guides: which group each page is in, their order, names and descriptions
  docs/<section>/*.md   the guides, rendered beside themselves, and docs/search.json for the search box
  ds/                   the shared design system (a copy; see ds/README.md)

The generated .html files are committed beside the sources, because GitHub Pages
serves the repository as it is. Edit the sources and rebuild, never the output.
A build fails on a broken link, a missing anchor or a placeholder left unfilled.
"""

import argparse
import html
import json
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import docs_parts  # noqa: E402
import md  # noqa: E402

ASSETS = ("ds", "img", "js", "sim", "d2-sim", "phylax.css", "logo.svg", "favicon.svg", "CNAME")


def load(name):
    with open(os.path.join(HERE, "data", name), encoding="utf-8") as f:
        return json.load(f)


def front_matter(text):
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if not m:
        raise SystemExit("a page has no front matter")
    meta = {}
    for line in m.group(1).splitlines():
        k, _, v = line.partition(":")
        meta[k.strip()] = v.strip()
    return meta, m.group(2)


def rel_root(path, absolute=False):
    if absolute:
        return "/"
    depth = path.count("/")
    return "../" * depth if depth else "./"


# Files a page loads (not pages) get ?v=<a hash of their content>, so a browser holding an old copy
# under the same name fetches the new one: GitHub Pages lets browsers keep files for ten minutes and
# phones often keep them longer. Directories a script builds file names in get {{ver:dir/}}.
VERSIONED = (".css", ".js", ".mjs", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif", ".ico", ".glb",
             ".wasm", ".mp4", ".webm", ".json")       # not fonts: ds.css names them without a version
_HASHES = {}


def file_hash(path):
    import hashlib
    if path not in _HASHES:
        h = hashlib.sha1()
        if os.path.isdir(path):
            for dp, dn, fs in sorted(os.walk(path)):
                dn.sort()
                for f in sorted(fs):
                    with open(os.path.join(dp, f), "rb") as fh:
                        h.update(f.encode() + fh.read())
        else:
            with open(path, "rb") as fh:
                h.update(fh.read())
        _HASHES[path] = h.hexdigest()[:10]
    return _HASHES[path]


def versioned(text, page_rel):
    """Every local asset a page names in src, href, srcset, poster or data-model/data-js/data-index, with ?v=hash."""
    base = os.path.dirname(page_rel)

    def one_url(url):
        if not url or re.match(r"^(https?:|mailto:|tel:|data:|javascript:|#|//)", url) or "?" in url:
            return url
        path = url.partition("#")[0]
        if not path.lower().endswith(VERSIONED):
            return url
        full = os.path.normpath(os.path.join(ROOT, path[1:] if path.startswith("/") else os.path.join(base, path)))
        if not os.path.isfile(full):
            return url
        return "%s?v=%s" % (path, file_hash(full))

    def attr(m):
        name, val = m.group(1), m.group(2)
        if name == "srcset":
            parts = [p.strip() for p in val.split(",")]
            val = ", ".join(" ".join([one_url(p.split()[0])] + p.split()[1:]) for p in parts if p)
        else:
            val = one_url(val)
        return '%s="%s"' % (name, val)
    text = re.sub(r'\b(src|href|srcset|poster|data-model|data-js|data-index)="([^"]*)"', attr, text)
    return re.sub(r"\{\{ver:([^}]+)\}\}", lambda m: file_hash(os.path.join(ROOT, m.group(1))), text)


def resolve(href, root):
    """A site-relative href as it is written from a page at `root`."""
    if re.match(r"^(https?:|mailto:|#|/)", href):
        return href
    return root + href


def page_url(path):
    """A page's file name as it is linked. GitHub Pages serves /d1 from d1.html and /docs/
    from docs/index.html, and the short address is the one people see and share, so
    d1.html is linked as "d1" and index.html as its folder. Leading ../, ./ and / are kept."""
    lead, sp = re.match(r"^(/|(?:\.\./|\./)*)(.*)$", path).groups()
    if sp == "index.html" or sp.endswith("/index.html"):
        return lead + sp[: -len("index.html")]
    if sp.endswith(".html"):
        return lead + sp[: -len(".html")]
    return path


def short_links(text):
    """Every local link to a page, without ".html" (see page_url)."""
    def one(m):
        url = m.group(1)
        if re.match(r"^(https?:|mailto:|tel:|#|data:|javascript:|//)", url):
            return m.group(0)
        path, tail = re.match(r"^([^?#]*)(.*)$", url).groups()
        if not path.endswith(".html"):
            return m.group(0)
        return 'href="%s%s"' % (page_url(path) or "./", tail)
    return re.sub(r'href="([^"]*)"', one, text)


class Site:
    def __init__(self, status_override=None):
        self.site = load("site.json")
        self.d1 = load("d1.json")
        self.noindex = set()
        self.social = ""
        if status_override is not None:
            self.site["status"] = {"text": status_override, "tone": "warn"}

    # ---- chrome -----------------------------------------------------------
    def statusbar(self, root):
        s = self.site.get("status") or {}
        if not s.get("text"):
            return ""
        link = ""
        if s.get("link"):
            link = ' <a href="%s">%s</a>' % (resolve(s["link"], root), s.get("link_text", "More"))
        return '<div class="statusbar" data-tone="%s">%s%s</div>' % (s.get("tone", "warn"), s["text"], link)

    def nav(self, active, root):
        links = ""
        for n in self.site["nav"]:
            cur = ' aria-current="page"' if n.get("key") and n["key"] == active else ""
            links += '<a href="%s"%s>%s</a>' % (resolve(n["href"], root), cur, n["label"])
        e = self.site["external"]
        links += '<a class="ext" href="%s" target="_blank" rel="noopener">%s</a>' % (e["href"], e["label"])
        formerly = '<small class="formerly">%s</small>' % self.site["formerly"] if self.site.get("formerly") else ""
        return ('<header class="nav"><div class="wrap nav-in">'
                '<a class="brand" href="%s"><img class="lockup" src="%simg/brand/lockup-v2.svg" alt="%s" width="85" height="40">%s</a>'
                '<button class="nav-toggle" aria-label="Menu" aria-expanded="false" aria-controls="menu"><span></span></button>'
                '<nav id="menu" class="menu" aria-label="Main">%s</nav></div></header>'
                % (root, root, self.site["name"], formerly, links))

    def moved(self):
        """The notice for visitors the old domain redirected here (?from=novalabs); ds/ds.js shows it."""
        m = self.site.get("moved")
        if not m:
            return ""
        return ('<template id="moved-t"><dialog class="moved" aria-labelledby="moved-h" aria-describedby="moved-p">'
                '<div class="moved-in"><button class="moved-x" type="button" data-close aria-label="Close" autofocus>'
                '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 3.5l9 9m0-9l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>'
                '<p class="moved-k"><span class="stripes" aria-hidden="true"><i></i><i></i><i></i></span>%s</p>'
                '<h2 id="moved-h">%s</h2><p id="moved-p">%s</p>'
                '<button class="btn btn-primary moved-ok" type="button" data-close>%s</button>'
                '</div></dialog></template>'
                % (m["kicker"], m["heading"], m["body"], m.get("button", "Got it")))

    def footer(self, root):
        links = ""
        for n in self.site["footer"]:
            ext = ' target="_blank" rel="noopener"' if n["href"].startswith("http") else ""
            links += '<a href="%s"%s>%s</a>' % (resolve(n["href"], root), ext, n["label"])
        return ('<footer class="foot"><div class="wrap foot-in">'
                '<a class="brand" href="%s"><img class="wordmark" src="%simg/brand/wordmark-v2.svg" alt="%s" width="88" height="31"></a>'
                '<div class="foot-links">%s</div><small>%s</small></div></footer>'
                % (root, root, self.site["name"], links, self.site["copyright"]))

    def page(self, meta, body, root):
        title = meta.get("window_title") or (meta["title"] if meta["title"] == self.site["name"]
                                             else "%s | %s" % (meta["title"], self.site["name"]))
        scripts = ""
        for s in filter(None, [meta.get("external_scripts")]):
            scripts += '<script src="%s"></script>' % s
        scripts += '<script src="%sds/ds.js"></script><script src="%sjs/count.js" defer></script>' % (root, root)
        for s in filter(None, [meta.get("scripts")]):
            scripts += '<script src="%s%s"></script>' % (root, s)
        body = body.replace("<main>", '<main id="main">', 1)
        path = meta.get("path", "")
        url = self.site["url"] + page_url(path)
        desc = html.escape(meta.get("description", ""), quote=True)
        ttl = html.escape(title, quote=True)
        social = (
            '<meta name="theme-color" content="%s">'
            '<link rel="canonical" href="%s">'
            '<meta property="og:site_name" content="%s"><meta property="og:type" content="website">'
            '<meta property="og:title" content="%s"><meta property="og:description" content="%s">'
            '<meta property="og:url" content="%s"><meta property="og:image" content="%s%s">'
            '<meta name="twitter:card" content="summary_large_image">'
            % (self.site.get("theme_color", "#090f1d"), url, self.site["name"], ttl, desc, url, self.site["url"],
               meta.get("og_image", "img/og-2.jpg")))
        if meta.get("noindex"):
            social += '<meta name="robots" content="noindex">'
            self.noindex.add(path)
        social += faq_jsonld(body, url)
        self.social = social
        return ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
                '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
                '<title>%s</title><meta name="description" content="%s">%s'
                '<link rel="icon" type="image/svg+xml" href="%sfavicon.svg"><link rel="apple-touch-icon" href="%simg/brand/apple-touch-icon.png">'
                '<link rel="preload" as="font" type="font/woff2" crossorigin href="%sds/fonts/BricolageGrotesque-latin.woff2">'
                '<link rel="preload" as="font" type="font/woff2" crossorigin href="%sds/fonts/InstrumentSans-latin.woff2">'
                '<link rel="stylesheet" href="%sds/ds.css"><link rel="stylesheet" href="%sphylax.css">'
                '</head><body><a class="skip" href="#main">Skip to content</a>%s%s%s%s%s%s</body></html>\n'
                % (html.escape(title), html.escape(meta.get("description", ""), quote=True), self.social,
                   root, root, root, root, root, root,
                   self.statusbar(root), self.nav(meta.get("nav", ""), root), body,
                   self.footer(root), self.moved(), scripts))

    # ---- generated blocks ---------------------------------------------------
    def d1_blocks(self, root):
        d = self.d1
        prog = ""
        lv1 = d.get("legend_v1", d["legend"])
        for c in d["categories"]:
            tag = '<span class="pct">%s</span>' % c["tag"] if c.get("tag") else ""
            items = "".join('<div class="feat"><span>%s</span> <span class="badge b-%s">%s</span></div>'
                            % (i["text"], i["status"], lv1[i["status"]]) for i in c["items"])
            note = '<p class="progress-note">%s</p>' % c["note"] if c.get("note") else ""
            prog += '<div class="panel cat"><h3>%s %s</h3>%s%s</div>' % (c["name"], tag, items, note)
        legend = " ".join('<span class="badge b-%s">%s</span>' % (k, v) for k, v in d["legend"].items())
        res = ""
        for r in d["resources"]:
            ext = ' target="_blank" rel="noopener"' if r["href"].startswith("http") else ""
            res += ('<a class="link-card" href="%s"%s><h3>%s</h3><p>%s</p></a>'
                    % (resolve(r["href"], root), ext, r["title"], r["text"]))
        # The two tracks: what is left on the OS, then on the Phylax D1. The
        # percentage is worked out here from the items, never typed by hand:
        # done (and done-but-not-yet-on-a-board) count 1, partial a half.
        weight = {"done": 1.0, "hw": 1.0, "part": 0.5}
        tracks, pcts = "", {}
        for t in d.get("tracks", []):
            items = [i for g in t["groups"] for i in g["items"]]
            score = sum(weight.get(i["status"], 0.0) for i in items)
            pct = int(round(100.0 * score / len(items))) if items else 0
            pcts[t["id"]] = pct
            done = sum(1 for i in items if i["status"] in ("done", "hw"))
            def rows(g):
                return "".join('<div class="feat"><span>%s</span> <span class="badge b-%s">%s</span></div>'
                               % (i["text"], i["status"], d["legend"][i["status"]]) for i in g["items"])
            todo = [g for g in t["groups"] if g["name"] != "Done"]
            fin = [g for g in t["groups"] if g["name"] == "Done"]
            body = "".join('<h4 class="track-group">%s</h4>%s' % (g["name"], rows(g)) for g in todo)
            body += "".join('<details class="track-done"><summary>Done (%d)</summary>%s</details>'
                            % (len(g["items"]), rows(g)) for g in fin)
            href = resolve(t["href"], root)
            ext = ' target="_blank" rel="noopener"' if t["href"].startswith("http") else ""
            tracks += ('<div class="panel track" id="track-%s"><div class="track-head"><h3>%s</h3>'
                       '<b class="track-pct">%d%%</b></div><p class="track-sub">%s</p>'
                       '<div class="bar" role="progressbar" aria-valuenow="%d" aria-valuemin="0" aria-valuemax="100"'
                       ' aria-label="%s, %d%% complete"><i style="width:%d%%"></i></div>'
                       '<p class="track-count">%d of %d done &middot; <a href="%s"%s>%s</a></p>%s</div>'
                       % (t["id"], t["name"], pct, t["sub"], pct, html.escape(t["name"], quote=True), pct, pct,
                          done, len(items), href, ext, t["link"], body))
        return {"d1_progress": prog, "d1_legend": legend, "d1_resources": res,
                "d1_tracks": tracks, "d1_pct_os": str(pcts.get("os", 0)), "d1_pct_d1": str(pcts.get("d1", 0))}

    def donate_ways(self):
        """The donate page's cards, from site/data/donate.json. One without a url yet says so and links nowhere."""
        out = ""
        for w in load("donate.json")["ways"]:
            go = ('<a class="btn btn-primary" href="%s" target="_blank" rel="noopener">%s</a>' % (html.escape(w["url"], quote=True), w["button"])
                  if w.get("url") else '<span class="pill idle"><i></i>Opening soon</span>')
            out += '<div class="card glass give"><div class="tag">%s</div><h3>%s</h3><p>%s</p><div>%s</div></div>' % (w["tag"], w["name"], w["text"], go)
        return out

    def fill(self, body, root):
        blocks = self.d1_blocks(root)
        body = body.replace("{{root}}", root)
        for k, v in blocks.items():
            body = body.replace("{{%s}}" % k, v)
        if "{{donate_ways}}" in body:
            body = body.replace("{{donate_ways}}", self.donate_ways())
        body = re.sub(r"\{\{d1\.(\w+)\}\}", lambda m: self.d1[m.group(1)], body)
        return body

    # ---- the guides ---------------------------------------------------------
    def guides(self):
        """The sections of docs.json, checked against the files in docs/<section>/, with every page converted."""
        cfg = load("docs.json")
        src = os.path.join(ROOT, "docs")
        have = {"%s/%s" % (d, f[:-3]) for d in os.listdir(src) if os.path.isdir(os.path.join(src, d))
                for f in os.listdir(os.path.join(src, d)) if f.endswith(".md")}
        have |= {f for f in os.listdir(src) if f.endswith(".md")}      # a guide outside a section
        named = ["%s/%s" % (sec["id"], p["id"]) for sec in cfg["sections"] for g in sec["groups"] for p in g["pages"]]
        if set(named) != have or len(named) != len(set(named)):
            raise SystemExit("site/data/docs.json and docs/*/*.md do not match: %s"
                             % ", ".join(sorted(set(named) ^ have) or ["a page is listed twice"]))
        for sec in cfg["sections"]:
            by_id = {g["id"]: g for g in sec["groups"]}

            def pages(gid):
                return self.guide_list(by_id[gid]["pages"])
            for g in sec["groups"]:
                for p in g["pages"]:
                    with open(os.path.join(src, sec["id"], p["id"] + ".md"), encoding="utf-8") as f:
                        text = docs_parts.expand(docs_parts.pin_tables(f.read()), pages)
                    p["html"], p["title"] = md.convert(text, link_map)
                    p["group"] = g
        return cfg

    def guide_list(self, pages):
        return ('<ul class="g-list">%s</ul>'
                % "".join('<li><a href="%s.html">%s</a><span>%s</span></li>' % (p["id"], p["nav"], p["desc"]) for p in pages))

    def guide_side(self, up, inner):
        # open in the page, so the menu is there without script; the line after it folds it on a phone
        return ('<div class="g-side">%s<details class="g-menu" open><summary>Menu</summary><nav aria-label="Guides">%s</nav></details>'
                '<script>if(matchMedia("(max-width:900px)").matches)document.currentScript.previousElementSibling.open=false</script></div>'
                % (GUIDE_SEARCH % up, inner))

    def guide_menu(self, cfg, sec, active):
        """The side menu of one section: a switch between the sections, then this one's guides."""
        out = '<div class="g-switch">%s</div>' % "".join(
            '<a href="../%s/"%s>%s</a>' % (o["id"], ' aria-current="true"' if o is sec else "", o["title"]) for o in cfg["sections"])
        out += '<a class="g-home" href="./"%s>All %s guides</a>' % (' aria-current="page"' if active == "index" else "", sec["title"])
        for g in sec["groups"]:
            out += '<h2>%s</h2><ul>' % g["title"]
            for p in g["pages"]:
                out += '<li><a href="%s.html"%s>%s</a></li>' % (p["id"], ' aria-current="page"' if p["id"] == active else "", p["nav"])
            out += "</ul>"
        return self.guide_side("../", out)

    def guide_page(self, cfg, sec, order, i):
        p = order[i]
        g = p["group"]
        heads = re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', p["html"], re.S)
        toc = ""
        if len(heads) >= 3:
            toc = ('<nav class="g-toc" aria-labelledby="toc-h"><h2 id="toc-h">On this page</h2><ul>%s</ul></nav>'
                   % "".join('<li><a href="#%s">%s</a></li>' % (h, re.sub(r"</?a[^>]*>", "", t)) for h, t in heads))
        head, _, rest = p["html"].partition("</h1>")
        around = ""
        for cls, word, j in (("prev", "Previous", i - 1), ("next", "Next", i + 1)):
            if 0 <= j < len(order):
                around += ('<a class="g-%s" href="%s.html" rel="%s"><small>%s</small>%s</a>'
                           % (cls, order[j]["id"], cls, word, order[j]["nav"]))
        applies = '<p class="g-applies">%s</p>' % g["applies"] if g.get("applies") else ""
        slash = ' <span aria-hidden="true">/</span> '
        return ('<main id="main"><div class="wrap guide%s">%s<article class="g-body prose"><p class="g-crumb"><a href="../">Guides</a>%s<a href="./">%s</a>%s%s</p>'
                '%s</h1>%s%s%s<nav class="g-around" aria-label="Previous and next guide">%s</nav></article></div></main>'
                % (" has-toc" if toc else "", self.guide_menu(cfg, sec, p["id"]), slash, sec["title"], slash, g["title"], head, toc, rest, applies, around))

    def guides_section(self, cfg, sec):
        """docs/<section>/: the first steps, then every guide of the section."""
        steps = "".join('<li><a href="%s.html"><strong>%s</strong><span>%s</span></a></li>' % (s["id"], s["title"], s["text"]) for s in sec.get("path", []))
        if steps:
            steps = '<h2 class="vh">Build one, step by step</h2><ol class="g-path">%s</ol>' % steps
        groups = "".join('<section><h2 id="%s">%s</h2><p>%s</p>%s</section>' % (g["id"], g["title"], g["text"], self.guide_list(g["pages"])) for g in sec["groups"])
        return ('<main id="main"><div class="wrap guide">%s<div class="g-body g-front"><p class="g-crumb"><a href="../">Guides</a> <span aria-hidden="true">/</span> %s</p>'
                '<h1>%s</h1><p class="lede">%s</p>%s%s<div class="g-groups">%s</div></div></div></main>'
                % (self.guide_menu(cfg, sec, "index"), sec["title"], sec["heading"], sec["lede"], docs_parts.fcc() if sec.get("fcc") else "", steps, groups))

    def guides_home(self, cfg):
        """docs/: one card for each section, with its most useful guides, and the way to everything else."""
        cards = menu = ""
        for sec in cfg["sections"]:
            top = sec.get("path") or [{"id": p["id"], "title": p["nav"]} for g in sec["groups"] for p in g["pages"]]
            cards += ('<section class="g-card"><h2><a href="%s/">%s</a></h2><p>%s</p><ul>%s</ul><a class="g-all" href="%s/">All %d guides</a>%s</section>'
                      % (sec["id"], sec["title"], sec["card"], "".join('<li><a href="%s/%s.html">%s</a></li>' % (sec["id"], t["id"], t["title"]) for t in top),
                         sec["id"], sum(len(g["pages"]) for g in sec["groups"]), docs_parts.fcc() if sec.get("fcc") else ""))
            menu += '<li><a href="%s/">%s</a></li>' % (sec["id"], sec["title"])
        more = "".join('<li><a href="%s">%s</a><span>%s</span></li>' % (m["href"], m["title"], m["text"]) for m in cfg["more"])
        side = ('<a class="g-home" href="./" aria-current="page">All guides</a><h2>Devices</h2><ul>%s</ul><h2>More</h2><ul>%s</ul>'
                % (menu, "".join('<li><a href="%s">%s</a></li>' % (m["href"], m["title"]) for m in cfg["more"])))
        return ('<main id="main"><div class="wrap guide">%s<div class="g-body g-front"><h1>%s</h1><p class="lede">%s</p>'
                '<div class="g-cards">%s</div><section class="g-more"><h2>More</h2><ul class="g-list">%s</ul></section></div></div></main>'
                % (self.guide_side("", side), cfg["heading"], cfg["lede"], cards, more))


GUIDE_SEARCH = ('<div class="g-search" data-index="%ssearch.json" hidden><label class="vh" for="g-q">Search the guides</label>'
                '<input id="g-q" type="search" placeholder="Search the guides" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="g-hits" aria-autocomplete="list">'
                '<kbd aria-hidden="true">/</kbd><div id="g-hits" role="listbox" aria-label="Search results" hidden></div><p class="vh" role="status"></p></div>')


def plain(markup):
    """The words of a piece of HTML, for the search index."""
    markup = re.sub(r"<(script|style|svg)\b.*?</\1>", " ", markup, flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", markup))).strip()


def search_index(cfg):
    """docs/search.json: every guide, cut at its headings. The search box reads it in the page; nothing is sent anywhere."""
    out = []
    for sec, g, p in ((sec, g, p) for sec in cfg["sections"] for g in sec["groups"] for p in g["pages"]):
        parts = re.split(r'<h[23] id="([^"]+)">(.*?)</h[23]>', p["html"].partition("</h1>")[2], flags=re.S)
        secs = [["", "", plain(parts[0])]] + [[parts[i], plain(parts[i + 1]), plain(parts[i + 2])] for i in range(1, len(parts), 3)]
        out.append({"u": "%s/%s" % (sec["id"], p["id"]), "t": plain(p["title"]), "n": plain(p["nav"]), "g": "%s: %s" % (sec["title"], g["title"]),
                    "d": plain(p["desc"]), "k": (p.get("words", "") + " " + g.get("words", "")).strip(), "s": secs})
    return json.dumps(out, ensure_ascii=False, separators=(",", ":"))


def faq_jsonld(body, url):
    """FAQPage structured data from the page's own questions, so it can never say something
    the page doesn't: each <details class="faq-q"> gives its <summary> as the question and
    its <div class="faq-a"> as the answer, as plain text."""
    qs = re.findall(r'<details class="faq-q"[^>]*>\s*<summary>(.*?)</summary>\s*<div class="faq-a">(.*?)</div>\s*</details>', body, re.S)
    if not qs:
        return ""
    def text(h):
        return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).replace(" ,", ",").replace(" .", ".").strip()
    data = {"@context": "https://schema.org", "@type": "FAQPage", "url": url,
            "mainEntity": [{"@type": "Question", "name": text(q),
                            "acceptedAnswer": {"@type": "Answer", "text": text(a)}} for q, a in qs]}
    return '<script type="application/ld+json">%s</script>' % json.dumps(data, ensure_ascii=False).replace("</", "<\\/")


def link_map(url):
    """other-guide.md, ../d1/other-guide.md or other-guide.md#heading, as the address of the page made from it."""
    return re.sub(r"^((?:\.\./[\w-]+/)?[\w-]+)\.md(?=#|$)", r"\1.html", url)


MOVED_PAGE = ('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>This page moved</title><meta name="robots" content="noindex">'
              '<link rel="canonical" href="%s"><meta http-equiv="refresh" content="0; url=%s"><script>location.replace(%s+location.hash)</script></head>'
              '<body><p>This page moved to <a href="%s">%s</a>.</p></body></html>\n')


def write_moved(site, out_dir):
    """A small page at each old address in site.json's "redirects", sending visitors to the new one."""
    for old, new in site.get("redirects", {}).items():
        url = site["url"] + new
        os.makedirs(os.path.dirname(os.path.join(out_dir, old)) or out_dir, exist_ok=True)
        with open(os.path.join(out_dir, old), "w", encoding="utf-8") as f:
            f.write(MOVED_PAGE % (url, url, json.dumps(url), url, url))


def build(out_dir, status=None):
    s = Site(status)
    written = []

    def write(rel, text):
        if rel.endswith(".html"):
            text = versioned(short_links(text), rel)
        path = os.path.join(out_dir, rel)
        os.makedirs(os.path.dirname(path) or out_dir, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        written.append(rel)

    pdir = os.path.join(HERE, "pages")
    for fn in sorted(os.listdir(pdir)):
        with open(os.path.join(pdir, fn), encoding="utf-8") as f:
            meta, body = front_matter(f.read())
        root = rel_root(meta["path"], bool(meta.get("absolute")))
        write(meta["path"], s.page(meta, s.fill(body, root), root))

    cfg = s.guides()
    write("docs/search.json", search_index(cfg))      # first: the pages name it with its hash
    for sec in cfg["sections"]:
        order = [p for g in sec["groups"] for p in g["pages"]]
        for i, p in enumerate(order):
            meta = {"title": "%s, %s" % (plain(p["title"]), sec["title"]) if sec["title"] not in plain(p["title"]) else plain(p["title"]),
                    "description": plain(p["desc"]), "nav": "docs", "path": "docs/%s/%s.html" % (sec["id"], p["id"]), "scripts": "js/docs.js"}
            write(meta["path"], s.page(meta, s.guide_page(cfg, sec, order, i), "../../"))
        write("docs/%s/index.html" % sec["id"], s.page({"title": sec["heading"], "description": sec["description"], "nav": "docs", "path": "docs/%s/index.html" % sec["id"],
                                                        "scripts": "js/docs.js"}, s.guides_section(cfg, sec), "../../"))
    write("docs/index.html", s.page({"title": cfg["title"], "description": cfg["description"], "nav": "docs", "path": "docs/index.html", "scripts": "js/docs.js"},
                                    s.guides_home(cfg), "../"))
    write_moved(s.site, out_dir)
    # the files a crawler asks for
    base = s.site["url"]
    urls = [base + page_url(r) for r in written if r.endswith(".html") and r not in s.noindex] + [base + "d2-sim/"]  # the simulator is copied as it is, not built
    with open(os.path.join(out_dir, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s</urlset>\n'
                % "".join("  <url><loc>%s</loc></url>\n" % u for u in sorted(urls)))
    with open(os.path.join(out_dir, "robots.txt"), "w", encoding="utf-8") as f:
        f.write("User-agent: *\nAllow: /\n\nSitemap: %ssitemap.xml\n" % base)
    return written


def check(out_dir, written):
    """Every local link and anchor in the generated pages resolves."""
    problems = []
    pages = {}
    for rel in written:
        if rel.endswith(".html"):
            with open(os.path.join(out_dir, rel), encoding="utf-8") as fh:
                pages[rel] = fh.read()
    for old, new in load("site.json").get("redirects", {}).items():
        if new + ".html" not in pages or old in pages:
            problems.append("site.json: the old address %s forwards to %s, which is not a page" % (old, new))
    ids = {p: set(re.findall(r'\bid="([^"]+)"', t)) for p, t in pages.items()}
    for p, text in pages.items():
        if "{{" in text:
            problems.append("%s: an unfilled placeholder: %s" % (p, re.search(r"\{\{[^}]*\}\}", text).group(0)))
        for attr, url in re.findall(r'\b(href|src)="([^"]*)"', text):
            if re.match(r"^(https?:|mailto:|tel:|data:|javascript:)", url) or not url:
                continue
            path, _, frag = url.partition("#")
            path = path.partition("?")[0]
            if path.endswith(".md"):                     # the source is there to be found; the page is what to link
                problems.append("%s: links to the source %s" % (p, url))
                continue
            if path.startswith("/"):
                target = path[1:]
                if not target or target.endswith("/"):
                    target += "index.html"
            else:
                target = p if not path else os.path.normpath(os.path.join(os.path.dirname(p), path))
            full = os.path.join(out_dir, target)
            if os.path.isdir(full):
                target = os.path.join(target, "index.html")
                full = os.path.join(out_dir, target)
            if not os.path.exists(full) and os.path.exists(full + ".html"):
                target += ".html"                    # an extensionless page link, as GitHub Pages serves it
                full += ".html"
            if not os.path.exists(full):
                problems.append("%s: %s=%s does not exist" % (p, attr, url))
            elif frag and target in ids and frag not in ids[target]:
                problems.append("%s: %s has no #%s" % (p, target, frag))
    return problems


def ds_drift():
    """Warn when ds/ differs from the other site's copy; the two are meant to be identical."""
    import hashlib
    mine, theirs = os.path.join(ROOT, "ds"), os.path.join(os.path.dirname(ROOT), "RPCortex-site", "ds")
    if not os.path.isdir(theirs):
        return []
    out = []
    for dp, _, fs in os.walk(mine):
        for f in fs:
            a = os.path.join(dp, f)
            b = os.path.join(theirs, os.path.relpath(a, mine))
            if not os.path.exists(b) or hashlib.sha256(open(a, "rb").read()).hexdigest() != hashlib.sha256(open(b, "rb").read()).hexdigest():
                out.append(os.path.relpath(a, ROOT))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--out", help="write a complete copy here instead of the repository root")
    ap.add_argument("--status", help="status bar text for this build")
    ap.add_argument("--check", action="store_true", help="build to a scratch folder and only check")
    a = ap.parse_args()

    out = a.out or (tempfile.mkdtemp(prefix="phylax-") if a.check else ROOT)
    if out != ROOT:
        os.makedirs(out, exist_ok=True)
        for item in ASSETS:
            src = os.path.join(ROOT, item)
            dst = os.path.join(out, item)
            if os.path.isdir(src):
                shutil.copytree(src, dst, dirs_exist_ok=True)
            elif os.path.exists(src):
                shutil.copy(src, dst)
    for f in ds_drift():
        print("  ~ %s differs from the other site's copy (see ds/README.md)" % f)
    written = build(out, a.status)
    problems = check(out, written)
    for p in problems:
        print("  ! " + p)
    print("%d pages%s" % (len(written), "" if not problems else ", %d problem(s)" % len(problems)))
    if a.check:
        shutil.rmtree(out, ignore_errors=True)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
