#!/usr/bin/env python3
"""Take the pictures of the Phylax D2's features page from the interface itself.

    <a Python with playwright and Pillow> site/d2_feature_screens.py
    ... site/d2_feature_screens.py --sim ../RPCortex-v2/os/apps/phylaxd2/web   (or any newer export of d2-sim/)
    ... site/d2_feature_screens.py --only messages maps
    ... site/d2_feature_screens.py --newer      which features d2-sim/ lacks, and what site/data/d2_features.json says of it
    ... site/d2_feature_screens.py --sheet a.png    all of them on one picture as well

The features are in site/data/d2_features.json, and site/d2_feature_scenes.js has the keys that lead to each one. The
panel's own pixels go into img/d2/features/<id>.webp, and in the D2's light mode into <id>-light.webp, lossless. A scene that no longer finds its way is named, its old
picture stays, and the exit code is 1. After it: look at the pictures, then python3 site/build.py.
"""
import argparse
import base64
import functools
import http.server
import io
import json
import os
import sys
import threading

import d2_screens

ROOT = d2_screens.ROOT
OUT = os.path.join(ROOT, "img", "d2", "features")

TAKE = """async ([name, light]) => {
  const L = await import('/js/d2-live.js'), S = (await import('/site/d2_feature_scenes.js')).SCENES;
  if (!S[name]) return { failed: 'site/d2_feature_scenes.js has no scene of this name' };
  let d;
  const text = (p) => { let t = ''; for (let i = 0; i < p.length; i += 8192) t += String.fromCharCode(...p.subarray(i, i + 8192)); return btoa(t); };
  const out = () => ({ picture: text(d.pixels()), title: d.title(), up: !!d.sim.sim_upright() });
  try {
    window.mod ||= L.module('/d2-sim/');
    d = await L.Device.on('/d2-sim/', await window.mod);
    if (light) { d.sim.sim_setting_put(11, 1); await d.wait(600); }          // SET_LIGHT in d2data.h
    await S[name](d);
    return out();
  } catch (e) { return Object.assign(d ? out() : {}, { failed: String(e.message || e) }); }
}"""


def take(names, sim, chrome, light=False):
    """[(name, picture or None, title, why it failed or None)] of these scenes, from the simulator in the folder `sim`."""
    from PIL import Image
    from playwright.sync_api import sync_playwright
    d2_screens.Files.sim = os.path.abspath(sim) if sim else None
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(d2_screens.Files, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    out = []
    with sync_playwright() as p:
        b = p.chromium.launch(**({"executable_path": chrome} if chrome else {}))
        pg = b.new_page()
        pg.goto("http://127.0.0.1:%d/robots.txt" % server.server_port)
        for n in names:
            r = pg.evaluate(TAKE, [n, light])
            im = None
            if r.get("picture"):
                im = Image.frombytes("RGBA", (320, 240), base64.b64decode(r["picture"])).convert("RGB")
                if r["up"]:                                  # the panel stays as it is, and what is on it lies on its side
                    im = im.transpose(Image.Transpose.ROTATE_270)
            out.append((n, im, r.get("title", ""), r.get("failed")))
        b.close()
    server.shutdown()
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--sim", help="take them from this copy of the simulator (default: d2-sim/ of this site)")
    ap.add_argument("--only", nargs="+", metavar="ID", help="just these")
    ap.add_argument("--newer", action="store_true", help="play them in d2-sim/ of this site and compare with the data; write nothing")
    ap.add_argument("--sheet", metavar="PNG", help="also put them all on one picture")
    ap.add_argument("--chrome", default=os.environ.get("CHROMIUM"), help="Chromium (default: playwright's)")
    a = ap.parse_args()
    with open(os.path.join(ROOT, "site", "data", "d2_features.json"), encoding="utf-8") as f:
        feats = {x["id"]: x for g in json.load(f)["groups"] for x in g["features"]}
    names, bad = a.only or list(feats), 0
    shots = take(names, None if a.newer else a.sim, a.chrome)
    if not a.newer:
        shots += [(n + "-light", im, title, why) for n, im, title, why in take(names, a.sim, a.chrome, True)]
    if a.sheet:
        d2_screens.sheet(a.sheet, [(n + (" FAILED" if why else ""), im) for n, im, _, why in shots if im])
    for n, im, title, why in shots:
        if a.newer:
            said = bool(feats[n].get("newer"))
            if why and not said:
                bad += 1
                print('%-12s is not in d2-sim/ (%s), and the data does not say so: "newer": true' % (n, why))
            elif said and not why:
                print('%-12s has its page in d2-sim/ now: look, and take "newer" out if all of it is there' % n)
            continue
        if why:
            bad += 1
            print("%-12s FAILED at %s: %s" % (n, title or "?", why))
            continue
        to = io.BytesIO()
        im.save(to, "WEBP", lossless=True, quality=100, method=6)
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, n + ".webp"), "wb") as o:
            o.write(to.getvalue())
        print("%-18s %-20s %5.1f KB" % (n, title, len(to.getvalue()) / 1024))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
