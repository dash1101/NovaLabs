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
  site/data/d1-parts.json, d1-parts-table.json   the part picker; site/d1_parts.py says what comes from where
  site/data/d2_features.json   the cards of the D2's features page (site/d2_features.py)
  site/data/d1_features.json   and of the D1's (site/d1_features.py)
  site/data/search.json words people search for, page by page (site/site_search.py)
  site/data/docs.json   the guides: which group each page is in, their order, names and descriptions
  docs/<section>/*.md   the guides, rendered beside themselves, and docs/search.json for the search in the nav
  site/shared/          the RPCortex guides, copied from rpc.phylaxlabs.app by site/shared_guides.py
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
import d1_parts  # noqa: E402
import d1_features  # noqa: E402
import d2_features  # noqa: E402
import docs_parts  # noqa: E402
import md  # noqa: E402
import shared_guides  # noqa: E402
import site_search  # noqa: E402

SIBLING = os.path.join("..", "RPCortex-site")       # where the other site's repository usually is, from this one
ASSETS = ("ds", "img", "js", "css", "sim", "d2-sim", "d2-full", "phylax.css", "logo.svg", "favicon.svg", "CNAME")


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
    """Every local asset a page names in src, href, srcset, poster or data-model/data-js/data-live/data-index/data-src, with ?v=hash."""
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
    text = re.sub(r'\b(src|href|srcset|poster|data-model|data-js|data-live|data-index|data-src)="([^"]*)"', attr, text)
    return re.sub(r"\{\{ver:([^}]+)\}\}", lambda m: file_hash(os.path.join(ROOT, m.group(1))), text)


# The search button in the nav. js/search.js opens the search and reads the index then, not before.
FIND = ('<button class="find" type="button" data-index="%sdocs/search.json" aria-haspopup="dialog" aria-keyshortcuts="/ Control+K">'
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.4 15.4L20.500 20.5"/></svg>'
        '<span>Search</span></button>')
# The guides' own search box, as site/shared_guides.py writes it for both sites. Here it is a button that opens the one search.
GUIDE_BOX = re.compile(r'<div class="g-search".*?<p class="vh" role="status"></p></div>', re.S)
GUIDE_FIND = '<button class="g-find" type="button" data-find><span>Search</span><kbd aria-hidden="true">/</kbd></button>'


def one_search(body):
    body, n = GUIDE_BOX.subn(GUIDE_FIND, body)
    if n != 1:
        raise SystemExit("a guide has %d search boxes: has SEARCH in site/shared_guides.py changed?" % n)
    return body


# The small cat (js/cat.js) walks on the pages people read, and only there: not on the simulators, the part picker and its
# prices, the form, or the legal pages. The switch for him is in every footer.
CAT_PAGES = ("index.html", "d1.html", "d2.html", "d1-features.html", "d2-features.html", "dot.html")


def with_cat(path):
    return path in CAT_PAGES or (path.startswith(("docs/d1/", "docs/d2/", "docs/index")) and not path.endswith("/bom.html"))


# The theme switch, shared with the other site: the script that picks the theme before the first paint, written into
# every page's <head> ahead of the stylesheets, and the button in the nav (ds/theme-head.js, ds/theme.html).
def theme_head():
    with open(os.path.join(ROOT, "ds", "theme-head.js"), encoding="utf-8") as f:
        code = re.sub(r"^/\*.*?\*/\s*", "", f.read(), flags=re.S)
    return "<script>%s</script>" % re.sub(r"\n\s*", "\n", re.sub(r"\s+// .*", "", code)).strip()


def theme_button():
    with open(os.path.join(ROOT, "ds", "theme.html"), encoding="utf-8") as f:
        return f.read().strip()


THEMED = re.compile(r'<picture(?: class="([^"]*)")? data-light-alt="([^"]*)">(.*?)</picture>', re.S)


def themed_pictures(text, page_rel):
    """<picture data-light-alt="..."> is a picture with a light version: the same files with "-light" before the
    extension (hero-900.avif, hero-900-light.avif). Both go into the page and the theme decides which one shows;
    loading="lazy" keeps the hidden one from being fetched. While a light file is missing the page has the dark
    picture alone, in both themes."""
    base = os.path.dirname(page_rel)

    def one(m):
        cls, alt, dark = m.groups()
        light = re.sub(r"\.(avif|webp|jpg|png)\b", r"-light.\1", dark)
        named = re.findall(r"[^\s\",]+-light\.(?:avif|webp|jpg|png)", light)
        if not all(os.path.isfile(os.path.normpath(os.path.join(ROOT, base, n))) for n in named):
            return "<picture%s>%s</picture>" % (' class="%s"' % cls if cls else "", dark)
        lazy = lambda t: t if 'loading="lazy"' in t else t.replace("<img ", '<img loading="lazy" ', 1)
        cls = cls + " " if cls else ""
        return ('<picture class="%son-dark-only">%s</picture><picture class="%son-light-only">%s</picture>'
                % (cls, lazy(dark), cls, lazy(re.sub(r'\balt="[^"]*"', 'alt="%s"' % alt, light, count=1))))
    return THEMED.sub(one, text)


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
        self.elsewhere = set()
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

    def mark(self, root, w, h):
        """The Phylax mark, for a dark ground and for a light one. Every page's come from here."""
        return ('<img class="lockup on-dark-only" src="%simg/brand/lockup-v2.svg" alt="%s" width="%d" height="%d">'
                '<img class="lockup on-light-only" src="%simg/brand/lockup-v2-dark.svg" alt="%s" width="%d" height="%d" loading="lazy">'
                % (root, self.site["name"], w, h, root, self.site["name"], w, h))

    def nav(self, active, root):
        links = ""
        for n in self.site["nav"]:
            cur = ' aria-current="page"' if n.get("key") and n["key"] == active else ' aria-current="true"' if active and active in n.get("also", []) else ""
            links += '<a href="%s"%s>%s</a>' % (resolve(n["href"], root), cur, n["label"])
        e = self.site["external"]
        links += '<a class="ext" href="%s" target="_blank" rel="noopener">%s</a>' % (e["href"], e["label"])
        formerly = '<small class="formerly">%s</small>' % self.site["formerly"] if self.site.get("formerly") else ""
        return ('<header class="nav"><div class="wrap nav-in">'
                '<a class="brand" href="%s">%s%s</a>'
                '<button class="nav-toggle" aria-label="Menu" aria-expanded="false" aria-controls="menu"><span></span></button>'
                '<nav id="menu" class="menu" aria-label="Main">%s</nav>%s%s</div></header>'
                % (root, self.mark(root, 85, 40), formerly, links, FIND % root, theme_button()))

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
                '<a class="brand" href="%s">%s</a>'
                '<div class="foot-links">%s<button class="cat-switch" type="button">Cat: on</button></div><small>%s</small></div></footer>'
                % (root, self.mark(root, 76, 36), links, self.site["copyright"]))

    def page(self, meta, body, root):
        title = meta.get("window_title") or (meta["title"] if meta["title"] == self.site["name"]
                                             else "%s | %s" % (meta["title"], self.site["name"]))
        scripts = ""
        for s in filter(None, [meta.get("external_scripts")]):
            scripts += '<script src="%s"></script>' % s
        scripts += '<script src="%sds/ds.js"></script><script src="%sjs/search.js" defer></script><script src="%sjs/count.js" defer></script>' % (root, root, root)
        scripts += '<script src="%sjs/cat.js"%s defer></script>' % (root, ' data-src="%sjs/cat-art.js"' % root if with_cat(meta.get("path", "")) else "")
        for s in meta.get("scripts", "").split():
            scripts += '<script src="%s%s"></script>' % (root, s)
        styles = '<link rel="stylesheet" href="%s%s">' % (root, meta["styles"]) if meta.get("styles") else ""     # a page's own
        body = body.replace("<main>", '<main id="main">', 1)
        path = meta.get("path", "")
        url = meta.get("canonical") or self.site["url"] + page_url(path)
        if meta.get("canonical"):                      # a copy: the original is the one for search engines
            self.elsewhere.add(path)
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
                '<title>%s</title><meta name="description" content="%s">%s%s'
                '<link rel="icon" type="image/svg+xml" href="%sfavicon.svg"><link rel="apple-touch-icon" href="%simg/brand/apple-touch-icon.png">'
                '<link rel="preload" as="font" type="font/woff2" crossorigin href="%sds/fonts/BricolageGrotesque-latin.woff2">'
                '<link rel="preload" as="font" type="font/woff2" crossorigin href="%sds/fonts/InstrumentSans-latin.woff2">'
                '<link rel="stylesheet" href="%sds/ds.css"><link rel="stylesheet" href="%sphylax.css">%s'
                '</head><body><a class="skip" href="#main">Skip to content</a>%s%s%s%s%s%s</body></html>\n'
                % (html.escape(title), html.escape(meta.get("description", ""), quote=True), self.social, theme_head(),
                   root, root, root, root, root, root, styles,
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
        if "{{fcc}}" in body:
            body = body.replace("{{fcc}}", docs_parts.fcc())
        if "{{d2_feature_" in body:
            for k, v in d2_features.blocks(root).items():
                body = body.replace("{{%s}}" % k, v)
        if "{{d1_feature_" in body:
            for k, v in d1_features.blocks(root).items():
                body = body.replace("{{%s}}" % k, v)
        if "{{d1_sim_data}}" in body:
            body = body.replace("{{d1_sim_data}}", d1_parts.page_json(d1_parts.sim_data(d1_parts.page_data())))
        if "{{dpad_next}}" in body:
            body = body.replace("{{dpad_next}}", docs_parts.dpad_next())
        if "{{d1_parts_data}}" in body:
            data = d1_parts.page_data()
            body = body.replace("{{d1_parts_version}}", data["version"]).replace("{{d1_parts_when}}", data["when"])
            body = body.replace("{{d1_parts_data}}", d1_parts.page_json(data))
        body = re.sub(r"\{\{d1\.(\w+)\}\}", lambda m: self.d1[m.group(1)], body)
        return d1_parts.fill_prices(body)


# ---- the guides ---------------------------------------------------------------
def home_sections():
    """The sections whose guides are edited here: docs.json, checked against the files in docs/<section>/, with every
    page converted. site/shared_guides.py makes the pages, and the copy for the other site."""
    cfg, url = load("docs.json"), load("site.json")["url"]
    src = os.path.join(ROOT, "docs")
    have = {"%s/%s" % (d, f[:-3]) for d in os.listdir(src) if os.path.isdir(os.path.join(src, d))
            for f in os.listdir(os.path.join(src, d)) if f.endswith(".md")}
    have |= {f for f in os.listdir(src) if f.endswith(".md")}      # a guide outside a section
    named = ["%s/%s" % (sec["id"], p["id"]) for sec in cfg["sections"] for p in shared_guides.all_pages(sec)]
    if set(named) != have or len(named) != len(set(named)):
        raise SystemExit("site/data/docs.json and docs/*/*.md do not match: %s"
                         % ", ".join(sorted(set(named) ^ have) or ["a page is listed twice"]))
    for sec in cfg["sections"]:
        sec["home"], sec["at"] = url, "docs/%s/" % sec["id"]
        if sec.get("fcc"):
            sec["fcc"] = docs_parts.fcc()
        by_id = {g["id"]: g for g in sec["groups"]}

        def pages(gid):
            return shared_guides.guide_list(sec["id"], by_id[gid]["pages"])
        for g in sec["groups"]:
            applies = g.pop("applies", "")
            for p in g["pages"]:
                with open(os.path.join(src, sec["id"], p["id"] + ".md"), encoding="utf-8") as f:
                    text = docs_parts.expand(docs_parts.pin_tables(d1_parts.fill_prices(f.read())), pages)
                p["html"], p["title"] = md.convert(text, shared_guides.link_map(sec["id"], sec["at"]))
                p["applies"] = applies
    return cfg["sections"]


def guide_pages():
    return shared_guides.Pages(load("site.json")["name"], load("docs.json")["front"], home_sections() + shared_guides.copied())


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
            text = versioned(themed_pictures(short_links(text), rel), rel)
        path = os.path.join(out_dir, rel)
        os.makedirs(os.path.dirname(path) or out_dir, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        written.append(rel)

    pdir, own = os.path.join(HERE, "pages"), []
    for fn in sorted(os.listdir(pdir)):
        with open(os.path.join(pdir, fn), encoding="utf-8") as f:
            meta, body = front_matter(f.read())
        root = rel_root(meta["path"], bool(meta.get("absolute")))
        own.append((meta, s.fill(body, root), root))

    g = guide_pages()
    write("docs/search.json", site_search.index(g.search_index(), [(m, b) for m, b, _ in own]))      # first: the pages name it with its hash
    for meta, body, root in own:
        write(meta["path"], s.page(meta, body, root))
    for path, meta, body in g.pages():
        write(path, s.page(meta, one_search(body), rel_root(path)))
    write_moved(s.site, out_dir)
    # the files a crawler asks for
    base = s.site["url"]
    urls = [base + page_url(r) for r in written if r.endswith(".html") and r not in s.noindex | s.elsewhere] + [base + "d2-sim/"]  # the simulator is copied as it is, not built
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
    problems += guide_pages().notice_problems(pages) + mark_problems(out_dir) + d2_features.problems() + d1_features.problems()
    if docs_parts.fcc() not in pages.get(d2_features.PAGE, ""):
        problems.append("%s: the FCC notice is missing" % d2_features.PAGE)
    with open(os.path.join(out_dir, "d2-sim", "index.html"), encoding="utf-8") as fh:
        if "js/sim-check.js" not in fh.read():           # the folder comes from RPCortex-v2, and a new copy may lack it
            problems.append("d2-sim/index.html: ../js/sim-check.js is not in it, ahead of d2.js")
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
            elif frag and target in ids and frag not in ids[target] and not ("=" in frag and target in ("d1-parts.html", "d1-sim.html")):      # a build, not a place
                problems.append("%s: %s has no #%s" % (p, target, frag))
    return problems


def mark_problems(out_dir):
    """There is one Phylax mark, drawn in img/brand/profile-v2.svg, with "hylax" tucked under the P's spark. Every copy
    has that drawing in it (site/brand_icons.py makes them; the simulator's come with it), and nothing shows the
    older wordmark, where the letters stand beside the P."""
    problems = []

    def read(rel):
        with open(os.path.join(out_dir, rel), encoding="utf-8") as f:
            return f.read()
    drawing = re.search(r'fill="url\(#bg\)"/>\s*(.*?)\s*</svg>', read("img/brand/profile-v2.svg"), re.S).group(1)
    for rel in ("img/brand/lockup-v2.svg", "img/brand/lockup-v2-dark.svg", "img/brand/profile-v2-circle.svg", "logo.svg",
                "favicon.svg", "d2-sim/phylax.svg", "d2-sim/phylax-dark.svg"):
        dark = drawing.replace('fill="#ffffff"', 'fill="#0b0c0f"')
        if (dark if "-dark" in rel else drawing) not in read(rel):
            problems.append("%s is not the mark of img/brand/profile-v2.svg" % rel)
    for dp, dirs, files in os.walk(out_dir):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d not in ("site", "vendor", "img")]
        for f in files:
            if f.endswith((".html", ".css", ".js")) and re.search(r"wordmark[\w-]*\.(svg|png)", read(os.path.join(dp, f))):
                problems.append("%s shows the old wordmark; the mark is img/brand/lockup-v2.svg" % os.path.relpath(os.path.join(dp, f), out_dir))
    return problems


def ds_drift():
    """Warn when ds/ differs from the other site's copy; the two are meant to be identical."""
    import hashlib
    mine, theirs = os.path.join(ROOT, "ds"), os.path.join(ROOT, SIBLING, "ds")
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


def copy_drift():
    """Warn when the other site's copy of these guides is not what is here."""
    other = os.path.join(ROOT, SIBLING)
    if not os.path.isdir(os.path.join(other, "site", "shared")):
        return 0
    return len(shared_guides.stale(home_sections(), other))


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
    if copy_drift():
        print("  ~ the other site's copy of these guides is out of date: python3 site/shared_guides.py")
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
