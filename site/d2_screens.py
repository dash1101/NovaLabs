#!/usr/bin/env python3
"""Take the screens of the Phylax D2 page's tour from the interface itself.

    <a Python with playwright and Pillow> site/d2_screens.py
    ... site/d2_screens.py --sim ../RPCortex-v2/os/apps/phylaxd2/web   (or any newer export of d2-sim/)
    ... site/d2_screens.py --only browser messages
    ... site/d2_screens.py --check                                     (nothing is written)

It opens the module the simulator page runs, presses keys until each scene of js/d2-live.js is reached, and
saves the panel's 320 x 240 pixels as they are, in img/d2/screens/<scene>.webp (lossless). The home screen
also goes into the 3D model, which carries it as its first picture. Then every scene's moving part is played
too, a minute of it, so an app that was renamed or moved is found here and not by a visitor. It takes half a
minute. A scene that no longer finds its way is named, its old picture stays, and the exit code is 1.

After a new d2-sim/ has come in: run this, look at the pictures (--sheet FILE puts them on one), then
python3 site/build.py.
"""
import argparse
import base64
import functools
import http.server
import io
import json
import os
import re
import struct
import sys
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "img", "d2", "screens")
MODEL = os.path.join(ROOT, "img", "d2", "model", "phylax-d2.glb")
PAGE = os.path.join(ROOT, "site", "pages", "d2.html")

TAKE = """async ([name, minute]) => {
  const L = await import('/js/d2-live.js'), s = L.SCENES[name];
  if (!s) return { failed: 'js/d2-live.js has no scene of this name' };
  const text = (p) => { let t = ''; for (let i = 0; i < p.length; i += 8192) t += String.fromCharCode(...p.subarray(i, i + 8192)); return btoa(t); };
  let d, at = null;
  try {
    window.mod ||= L.module('/d2-sim/');
    d = await L.Device.on('/d2-sim/', await window.mod);
    await s.go(d);
    at = text(d.pixels());
    const title = d.title(), end = d.t + minute * 1000;
    let moved = 0, last = '';
    if (s.loop) {
      d.each = (x) => { if (x.changed) { moved++; x.changed = false; } if (x.t > end) x.gone = true; };
      try { while (d.t < end) await s.loop(d); } catch (e) { if (!d.gone) throw e; }
      if (!moved) throw new Error('nothing moves in its loop');
    }
    return { picture: at, title, moved };
  } catch (e) { return { picture: at, failed: String(e.message || e) }; }
}"""


class Files(http.server.SimpleHTTPRequestHandler):
    """The site, with d2-sim/ from wherever --sim says."""
    sim = None

    def translate_path(self, path):
        p = path.split("?")[0].lstrip("/")
        if self.sim and p.startswith("d2-sim/"):
            f = os.path.join(self.sim, p[7:])
            # in the interface's own folder the maps lie beside it
            return f if os.path.exists(f) or not p.startswith("d2-sim/map/") else os.path.join(self.sim, "..", p[7:])
        return super().translate_path(path)

    def log_message(self, *a):
        pass


def model_picture(glb, picture):
    """The same model, with `picture` (WebP) as the image called screen_home."""
    n = struct.unpack("<I", glb[12:16])[0]
    j = json.loads(glb[20:20 + n])
    data = glb[28 + n:]
    view = next(i["bufferView"] for i in j["images"] if i["name"] == "screen_home")
    out = b""
    for i, v in sorted(enumerate(j["bufferViews"]), key=lambda x: x[1].get("byteOffset", 0)):
        part = picture if i == view else data[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]]
        out += b"\0" * (-len(out) % 4)
        v["byteOffset"], v["byteLength"] = len(out), len(part)
        out += part
    out += b"\0" * (-len(out) % 4)
    j["buffers"][0]["byteLength"] = len(out)
    head = json.dumps(j, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    return (struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(out)) + struct.pack("<I4s", len(head), b"JSON") + head
            + struct.pack("<I4s", len(out), b"BIN\0") + out)


def sheet(path, shots):
    from PIL import Image, ImageDraw
    cols, w, h = 4, 336, 268
    im = Image.new("RGB", (cols * w + 16, -(-len(shots) // cols) * h + 16), (52, 54, 62))
    d = ImageDraw.Draw(im)
    for i, (name, shot) in enumerate(shots):
        x, y = 16 + i % cols * w, 12 + i // cols * h
        d.text((x, y), name, fill="white")
        im.paste(shot, (x, y + 16))
    im.save(path)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--sim", help="take them from this copy of the simulator (default: d2-sim/ of this site)")
    ap.add_argument("--only", nargs="+", metavar="SCENE", help="just these")
    ap.add_argument("--check", action="store_true", help="play every scene, write nothing")
    ap.add_argument("--sheet", metavar="PNG", help="also put them all on one picture")
    ap.add_argument("--chrome", default=os.environ.get("CHROMIUM"), help="Chromium (default: playwright's)")
    a = ap.parse_args()
    from PIL import Image
    from playwright.sync_api import sync_playwright

    with open(PAGE, encoding="utf-8") as f:
        used = {n for s in re.findall(r'data-s="([^"]+)"', f.read()) for n in s.split()} | {"killed", "home"}
    names = a.only or sorted(used)
    Files.sim = os.path.abspath(a.sim) if a.sim else None
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Files, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    shots, bad = [], 0
    with sync_playwright() as p:
        b = p.chromium.launch(**({"executable_path": a.chrome} if a.chrome else {}))
        pg = b.new_page()
        pg.goto("http://127.0.0.1:%d/robots.txt" % server.server_port)
        for n in names:
            r = pg.evaluate(TAKE, [n, 60])
            f = os.path.join(OUT, n + ".webp")
            if r.get("failed"):
                bad += 1
                print("%-10s FAILED: %s%s" % (n, r["failed"], "; the old picture stays" if os.path.exists(f) else ""))
                if os.path.exists(f):
                    shots.append((n + " (old)", Image.open(f).convert("RGB")))
                continue
            im = Image.frombytes("RGBA", (320, 240), base64.b64decode(r["picture"])).convert("RGB")
            shots.append((n, im))
            to = io.BytesIO()
            im.save(to, "WEBP", lossless=True, quality=100, method=6)
            print("%-10s %-18s %5.1f KB, %d pictures in its minute" % (n, r["title"], len(to.getvalue()) / 1024, r["moved"]))
            if a.check:
                continue
            os.makedirs(OUT, exist_ok=True)
            with open(f, "wb") as o:
                o.write(to.getvalue())
            if n == "home":
                with open(MODEL, "rb") as g:
                    old = g.read()
                new = model_picture(old, to.getvalue())
                if new != old:
                    with open(MODEL, "wb") as g:
                        g.write(new)
                    print("%-10s in the 3D model as well" % "")
        b.close()
    server.shutdown()
    if a.sheet:
        sheet(a.sheet, shots)
    for f in sorted(os.listdir(OUT)):
        if f[:-5] not in used and not a.only:
            print("img/d2/screens/%s is shown nowhere" % f)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
