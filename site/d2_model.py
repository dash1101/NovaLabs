#!/usr/bin/env python3
"""Build the Phylax D2 web model, img/d2/model/phylax-d2.glb, from the case generator's output.

    python3 site/d2_model.py                      the model, from ../hardware/phylax-d2/case
    python3 site/d2_model.py --case DIR           the model, from another case folder (a new design)
    python3 site/d2_model.py --stills             the model, then the stills in img/d2/render/

The model on the site today is the intro film's exterior (the chosen layout, concept A0C, with soft edges
and metallic red controls) over the case's internals:

    python3 site/d2_model.py --concept ../hardware/phylax-d2/layout-study/round2/out/scene2.json:A0C \
        --look ../hardware/phylax-d2/case/video/v4

--concept SCENE_JSON:KEY swaps the case's exterior for a layout concept's: with --look DIR it is built by the
film's own chosen.py in DIR (see film_exterior), with --concept-gen by the study's generator (see
concept_exterior). Drop both once the re-laid-out case generator writes the contract below.

Options: --blender PATH (default $BLENDER, else "blender"), --gpu "CMD" (a command prefix for the
stills render, for example "flock LOCK blender-gpu"; default: --blender), --gpu-setup FILE (a Python
file Blender runs before the stills script, to switch Cycles to the GPU), --samples N (stills),
--out FILE (the model), --keep DIR (keep the bake images and the stills' PNGs there).
Paths are relative to the repository root. Blender 4.2 or later; ffmpeg for the stills.

What a case folder must hold (the input contract; the case generator writes all of it):

  out/render/assembly.glb   the assembly, one mesh per (group, part, material); node names
                            "<group>|<part>|<material>|<n>"; design millimetres: x right, y up
                            the face, z out of the face
  out/render/scene.json     "screen" (the display rectangle: x, y, z, w, h) and "size"
                            (the outside: x0 x1 y0 y1 z0 z1, collar_y = the antenna ports' face)
  out/board.glb             KiCad's own 3D export of the board, one node per reference
  out/board_parts.json      every footprint: ref, value, side, box; "floorplan" board and corner
  out/screen_home.png       the home screen
  gen/render_scene.py       optional: its LIFT and RECENTRE tables (KiCad models that need moving)

What the model holds, for js/d2-3d.js:

  - One node per part of the teardown (PART), each at its part's centre, with extras
    {"part": key, "explode": [dx, dy, dz]} in design millimetres: where it goes when the device is
    taken apart. The parts' meshes hang from it.
  - Meshes that belong to a chapter of the tour carry extras {"hl": key} (FEATURES), so the page
    can light them: the board's parts are split out by reference for this.
  - "screen_display": the screen, its picture in the emissive texture.
  - The board's copper, mask and silkscreen are baked into one texture (top and bottom side), on a
    plain slab; the parts on it are thinned out.
Units are metres, y up (glTF), so the device lies face up: design (x, y, z) is (x, z, -y).

Run under plain Python this script starts Blender on itself ("build", then "stills").
"""
import argparse
import ast
import json
import math
import os
import re
import shlex
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MM = 0.001

# ---------------------------------------------------------------------------------------- the parts
# The teardown: per part key, where it goes when the device is taken apart, in design mm
# (dx, dy, dz). The same stack as the intro film (case/video/v3/build_intro.py STACK).
PART = {
    "back": (0, 0, 0),
    "screw_H1": (0, 0, -34), "screw_H2": (0, 0, -34), "screw_H3": (0, 0, -34), "screw_H4": (0, 0, -34),
    "nfc": (0, -8, 28), "coil": (4, -8, 28), "motor": (-56, -30, 32), "wifi": (8, 16, 28),
    "cell_foam": (0, 0, 40), "cell": (0, 0, 54), "board": (0, 0, 76),
    "retainer": (0, 0, 106), "panel": (0, 0, 120), "light_pipe": (0, 0, 110),
    "dpad": (0, 0, 114), "cap_power": (0, 0, 114), "cap_home": (0, 0, 114), "cap_back": (0, 0, 114),
    "ok": (0, 0, 126), "insert_H3": (16, 0, 134), "insert_H4": (16, 0, 134),
    "front_shell": (0, 0, 144), "end_cap": (16, 0, 144), "kill_slider": (0, 12, 140),
    "screw_S1": (0, 0, -34), "screw_S2": (0, 0, -34), "screw_S3": (0, 0, -34),
    "antennas": (0, 60, 76),
}

# The tour's chapters: which part keys and which board parts light for each. Board parts match by
# value (the part number), or by reference in REF_FEATURE. Every key must find something.
PART_FEATURE = {"nfc": "nfc", "coil": "lf", "wifi": "c5", "cell": "power",
                "dpad": "controls", "ok": "controls", "cap_home": "controls", "cap_back": "controls",
                "cap_power": "controls", "light_pipe": "led", "panel": "screen"}
FEATURES = [
    ("brain", r"^(RP2350|W25Q|APS6404)"),
    ("wifi", r"^RM2$"),
    ("c5", r"^ESP32-C5"),
    ("subghz", r"^CC1101$|SUB-GHZ"),
    ("lora", r"^SX127|LORA"),
    ("nfc", r"^ST25R|^NFC ant"),
    ("lf", r"^LMV3|^125k"),
    ("gps", r"^L86"),
    ("ir", r"^VSMB|^TSOP"),
    ("ibutton", r"iButton"),
    ("power", r"^BQ2407|^MAX1704|^TPS638|^USB-C|^BATT"),
    ("kill", r"RADIO KILL"),
    ("led", r"^RGB$"),
    ("controls", r"^(POWER BTN|HOME|BACK|D-PAD|POWER|CPT-)"),
    ("sd", r"microSD"),
    ("screen", r"^LCD"),
]
REF_FEATURE = {"U17": "subghz"}      # the sub-GHz RF switch: its value is shared with others
MIC_HOLE = (-52.0, -22.3)            # the concept's microphone port, under the face just below the glass

# materials: base colour (sRGB hex), metallic, roughness, clear coat, coat roughness
MATS = {
    "case": (0x232529, 0.0, 0.5, 0.25, 0.35),
    "key": (0x17181b, 0.0, 0.42, 0.35, 0.25),
    "key_dark": (0x0f1012, 0.0, 0.5, 0.2, 0.3),
    "red": (0xef4444, 0.0, 0.34, 0.6, 0.12),
    "red_dark": (0xb91c1c, 0.0, 0.36, 0.5, 0.15),
    "red_light": (0xfca5a5, 0.0, 0.38, 0.5, 0.15),
    "logo": (0x5c6068, 0.0, 0.5, 0.0, 0.3),
    "metal": (0xc9cdd3, 1.0, 0.3, 0.0, 0.3),
    "nickel": (0xb8bcc2, 1.0, 0.22, 0.0, 0.3),
    "gold": (0xe8c27a, 1.0, 0.2, 0.0, 0.3),
    "brass": (0xc9a24a, 1.0, 0.3, 0.0, 0.3),
    "black_metal": (0x1b1c1f, 1.0, 0.35, 0.0, 0.3),
    "copper": (0xc4783f, 1.0, 0.28, 0.0, 0.3),
    "battery": (0xb9c0ca, 1.0, 0.32, 0.0, 0.3),
    "label": (0x1d2a44, 0.0, 0.45, 0.3, 0.2),
    "kapton": (0xc8841f, 0.0, 0.25, 0.5, 0.1),
    "flex": (0x2b2318, 0.0, 0.3, 0.6, 0.1),
    "pad": (0x6f8fa6, 0.0, 0.7, 0.0, 0.3),
    "foam": (0x1d1e22, 0.0, 0.9, 0.0, 0.3),
    "ferrite": (0x24252a, 0.0, 0.75, 0.0, 0.3),
    "white": (0xe8e6e0, 0.0, 0.5, 0.0, 0.3),
    "black": (0x141518, 0.0, 0.5, 0.0, 0.3),
    "rubber": (0x16171a, 0.0, 0.78, 0.0, 0.3),
    "pcb_blue": (0x1c3d7a, 0.0, 0.45, 0.4, 0.2),
    "glass": (0x050506, 0.0, 0.04, 1.0, 0.02),
    "clear_pipe": (0xdfe4ea, 0.0, 0.2, 0.5, 0.1),
    "ptfe": (0xf1efe8, 0.0, 0.45, 0.0, 0.3),
}
# the film's look (--look): a matte black case, metallic red controls (OK the brightest), black antennas
LOOK_MATS = {
    "case": (0x0c0d0f, 0.0, 0.64, 0.0, 0.3),
    "btn_red": (0xc4121b, 0.9, 0.34, 0.0, 0.3),
    "btn_ok": (0xf0333a, 0.9, 0.3, 0.0, 0.3),
    "ant_rubber": (0x121316, 0.0, 0.6, 0.0, 0.3),
    "ant_nut": (0x4a4d54, 1.0, 0.3, 0.0, 0.3),
    "ant_red": (0xc4121b, 0.0, 0.45, 0.2, 0.3),
}
MASK_LOOK = (17, 18, 21)             # the board's soldermask in the film's look: matte black

ATLAS = 2048                         # the board texture: top side in the upper half, bottom in the lower


# ======================================================================================== host side
def host():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--case", default="../hardware/phylax-d2/case")
    ap.add_argument("--out", default="img/d2/model/phylax-d2.glb")
    ap.add_argument("--blender", default=os.environ.get("BLENDER", "blender"))
    ap.add_argument("--stills", action="store_true")
    ap.add_argument("--gpu", default=None)
    ap.add_argument("--gpu-setup", default=None)
    ap.add_argument("--samples", default="160")
    ap.add_argument("--keep", default=None)
    ap.add_argument("--concept", default=None, help="SCENE_JSON:KEY, a layout concept's exterior in place of the case's")
    ap.add_argument("--concept-gen", default=None, help="the concept generator (layout-study round2/gen/render2.py)")
    ap.add_argument("--look", default=None, help="the intro film's folder (chosen.py), for its exterior and finish")
    ap.add_argument("--wordmark", default="img/brand/wordmark-v2.svg")
    a = ap.parse_args()
    os.chdir(ROOT)
    case = os.path.abspath(a.case)
    out = os.path.abspath(a.out)
    for f in ("out/render/assembly.glb", "out/render/scene.json", "out/board.glb", "out/board_parts.json",
              "out/screen_home.png"):
        if not os.path.exists(os.path.join(case, f)):
            raise SystemExit("%s: missing %s (see the input contract at the top of this file)" % (a.case, f))
    work = a.keep or tempfile.mkdtemp(prefix="d2model-")
    os.makedirs(work, exist_ok=True)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    cmd = shlex.split(a.blender) + ["-b", "--factory-startup", "--python", os.path.abspath(__file__), "--",
                                    "build", "--case", case, "--out", out, "--work", work]
    if a.concept:
        sj, k = a.concept.rsplit(":", 1)
        cmd += ["--concept", os.path.abspath(sj) + ":" + k, "--wordmark", os.path.abspath(a.wordmark)]
        if a.look:
            cmd += ["--look", os.path.abspath(a.look)]
        elif a.concept_gen:
            cmd += ["--concept-gen", os.path.abspath(a.concept_gen)]
        else:
            raise SystemExit("--concept needs --look or --concept-gen")
    print(" ".join(cmd))
    subprocess.run(cmd, check=True)
    print("%s: %.2f MB" % (a.out, os.path.getsize(out) / 1e6))
    if not a.stills:
        return
    gpu = shlex.split(a.gpu) if a.gpu else shlex.split(a.blender)
    cmd = gpu + ["-b", "--factory-startup"]
    if a.gpu_setup:
        cmd += ["--python", os.path.expanduser(a.gpu_setup)]
    cmd += ["--python", os.path.abspath(__file__), "--", "stills", "--glb", out, "--work", work,
            "--samples", a.samples]
    print(" ".join(cmd))
    subprocess.run(cmd, check=True)
    encode_stills(work)


# the stills: name, the widths written, and what they are for
STILLS = {"hero": (900, 1800), "exploded": (800, 1600), "inside": (800, 1600),
          "underside": (800, 1600), "og": (1200,), "antennas": (800, 1280, 1920)}      # antennas: the home page


GROUND = (11, 11, 13)              # the page colour the stills are laid on


def encode_stills(work):
    """PNG renders (transparent film) -> laid on the page colour -> img/d2/render/<name>-<w>.{avif,webp,jpg}
    (og: img/d2/render/og-1200.jpg, for the card)."""
    from PIL import Image
    dst = os.path.join(ROOT, "img", "d2", "render")
    for name, widths in STILLS.items():
        raw = os.path.join(work, "still_%s.png" % name)
        if not os.path.exists(raw):
            raise SystemExit("no render for %s" % name)
        im = Image.open(raw).convert("RGBA")
        bg = Image.new("RGBA", im.size, GROUND + (255,))
        src = os.path.join(work, "flat_%s.png" % name)
        Image.alpha_composite(bg, im).convert("RGB").save(src)
        if name == "og":                  # the picture for the link-preview card, site/og-d2.html
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", "scale=1200:-2:flags=lanczos", "-q:v", "2",
                            os.path.join(dst, "og-1200.jpg")], check=True)
            continue
        for w in widths:
            sc = ["-vf", "scale=%d:-2:flags=lanczos" % w]
            base = os.path.join(dst, "%s-%d" % (name, w))
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src] + sc + ["-q:v", "3", base + ".jpg"], check=True)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src] + sc + ["-c:v", "libwebp", "-quality", "82",
                                                                            base + ".webp"], check=True)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src] + sc + ["-c:v", "libaom-av1", "-still-picture", "1",
                           "-crf", "20", "-cpu-used", "4", "-pix_fmt", "yuv444p10le", base + ".avif"], check=True)
        print("img/d2/render/%s-*: %s" % (name, ", ".join(str(w) for w in widths)))


# ===================================================================================== Blender side
def blender_main(argv):
    import bpy  # noqa: F401
    mode, rest = argv[0], argv[1:]
    opt = dict(zip([k.lstrip("-") for k in rest[::2]], rest[1::2]))
    if mode == "build":
        build(opt)
    elif mode == "stills":
        stills(opt)
    else:
        raise SystemExit("unknown mode %s" % mode)


def srgb_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexlin(h):
    return tuple(srgb_lin(((h >> s) & 255) / 255) for s in (16, 8, 0)) + (1.0,)


def principled(name, base, metal, rough, coat=0.0, coat_rough=0.3):
    import bpy
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = base
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    return m


def kicad_material(key, cache):
    """A KiCad material key (kicad:r,g,b,a,metal,rough) or a KiCad material -> a glTF-friendly one."""
    if key in cache:
        return cache[key]
    r, g, b, a, metal, rough = key.split(":")[1].split(",")
    col = tuple(srgb_lin(int(v) / 255) for v in (r, g, b)) + (1.0,)
    metal, rough = float(metal), float(rough)
    if rough < 0 or (rough > 0.99 and metal <= 0):
        rough = 0.5                         # unset in the model (glTF's default is fully rough)
    m = principled(key, col, 0.0 if metal < 0 else metal, rough)
    cache[key] = m
    return m


def mat_key(mat):
    """The KiCad material of an imported mesh as a key like render_scene.py's."""
    if mat is None or not mat.use_nodes:
        return "kicad:180,180,180,255,-1.00,-1.00"
    b = mat.node_tree.nodes.get("Principled BSDF")
    if b is None:
        return "kicad:180,180,180,255,-1.00,-1.00"
    c = b.inputs["Base Color"].default_value

    def enc(v):
        v = max(0.0, min(1.0, v))
        return int(round((v * 12.92 if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055) * 255))
    alpha = b.inputs["Alpha"].default_value
    return "kicad:%d,%d,%d,%d,%.2f,%.2f" % (enc(c[0]), enc(c[1]), enc(c[2]), int(round(alpha * 255)),
                                         b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value)


def part_key(grp, part):
    """Which part of the teardown an assembly node belongs to: the intro film's sorting
    (case/video/v3/build_intro.py part_key), falling back to the group for anything new."""
    if grp in ("board", "back"):
        return grp
    if part.startswith(("screw_", "insert_")):
        return part
    if part.startswith("nfc_"):
        return "nfc"
    if part.startswith("lf_coil"):
        return "coil"
    if part in ("motor", "cell_foam"):
        return part
    if part == "wifi_antenna":
        return "wifi"
    if grp == "cell":
        return "cell"
    if part in ("panel_retainer", "panel_foam"):
        return "retainer"
    if grp == "panel":
        return "panel"
    if part == "end_cap" or part.startswith("cap_stripe_"):
        return "end_cap"
    if part == "ok_inlay":
        return "ok"
    if part in ("speaker", "mic"):
        return "front_shell"
    if part in PART:
        return part
    print("part_key: %s|%s has no part of its own; it goes with %s" % (grp, part, grp))
    return grp


def mesh_tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def bbox(obs):
    import numpy as np
    lo, hi = None, None
    for o in obs:
        n = len(o.data.vertices)
        if not n:
            continue
        co = np.empty(n * 3)
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        mw = np.array(o.matrix_world)
        co = co @ mw[:3, :3].T + mw[:3, 3]
        a, b = co.min(axis=0), co.max(axis=0)
        lo = a if lo is None else np.minimum(lo, a)
        hi = b if hi is None else np.maximum(hi, b)
    return lo, hi


def bake_transform(o, m):
    """Put matrix m into the mesh and give the object an identity transform."""
    from mathutils import Matrix
    o.parent = None
    me = o.data
    if me.users > 1:
        o.data = me = me.copy()
    me.transform(m)
    o.matrix_world = Matrix.Identity(4)


def import_glb(path):
    import bpy
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    return new


def smooth_case(o, angle=30.0):
    """The printed parts: welded, smooth with sharp creases kept, and weighted normals so the flats
    stay flat and the long CSG triangles on the curved grip and the end bump shade evenly."""
    import bmesh
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(angle))
    wn = o.modifiers.new("weighted_normal", "WEIGHTED_NORMAL")
    wn.keep_sharp = True
    wn.weight = 50
    wn.mode = "FACE_AREA"


def lathe(name, prof, segs, mat, coll):
    """A body of revolution about the y axis: prof = [(y, r)] in mm."""
    import bpy
    import bmesh
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * k / segs) * MM, y * MM, r * math.sin(2 * math.pi * k / segs) * MM))
              for k in range(segs)] for y, r in prof]
    for a, b in zip(rings, rings[1:]):
        for k in range(segs):
            bm.faces.new((a[k], a[(k + 1) % segs], b[(k + 1) % segs], b[k]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def thread(name, y0, y1, r_minor, r_major, pitch, mat, coll, segs=36):
    """A helical V thread along y (the SMA barrel), so a moving light runs along it."""
    import bpy
    import bmesh
    n = int((y1 - y0) / pitch * segs)
    prof = [(-pitch / 2, r_minor), (-pitch * 0.08, r_major), (pitch * 0.08, r_major), (pitch / 2, r_minor)]
    bm = bmesh.new()
    rows = []
    for i in range(n + 1):
        a = 2 * math.pi * i / segs
        yc = y0 + pitch * i / segs
        rows.append([bm.verts.new((r * math.cos(a) * MM, (yc + dy) * MM, r * math.sin(a) * MM)) for dy, r in prof])
    for a, b in zip(rows, rows[1:]):
        for k in range(len(prof) - 1):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def sma_jack(ref, x, z, y_wall, gold, ptfe, coll):
    """An SMA jack (1/4-36 UNS) at the antenna port: hex nut, threaded barrel, mouth, PTFE, contact."""
    from mathutils import Vector
    af = 7.9
    rc = af / 2 / math.cos(math.pi / 6)
    y0 = y_wall
    obs = [lathe(ref + "_hex", [(y0, af / 2 - 0.6), (y0 + 0.35, rc), (y0 + 1.65, rc), (y0 + 2.0, af / 2 - 0.6),
                                (y0 + 2.0, 3.2)], 6, gold, coll)]
    obs[-1].rotation_euler = (0, math.radians(30), 0)
    yb0, yb1 = y0 + 2.0, y0 + 8.4
    obs.append(lathe(ref + "_core", [(yb0, 2.9), (yb1, 2.9)], 36, gold, coll))
    obs.append(thread(ref + "_thread", yb0 + 0.2, yb1 - 0.35, 2.86, 3.15, 0.706, gold, coll))
    obs.append(lathe(ref + "_mouth", [(yb1 - 0.5, 3.12), (yb1, 2.75), (yb1, 2.3), (yb1 - 0.25, 2.3), (yb1 - 0.25, 2.06)],
                     36, gold, coll))
    obs.append(lathe(ref + "_ptfe", [(yb1 - 1.6, 2.06), (yb1 - 0.25, 2.06), (yb1 - 0.25, 0.75), (yb1 - 1.6, 0.75)],
                     36, ptfe, coll))
    obs.append(lathe(ref + "_pin", [(yb1 - 2.5, 0.64), (yb1 - 0.35, 0.64), (yb1 - 0.3, 0.55), (yb1 - 0.3, 0.42),
                                    (yb1 - 2.0, 0.42)], 16, gold, coll))
    for ob in obs:
        ob.location = Vector((x * MM, 0, z * MM)) + ob.location
    return obs


def rr_outline(x0, y0, x1, y1, r, seg=8):
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def build(opt):
    import bpy
    import bmesh
    import numpy as np
    from mathutils import Matrix, Vector

    case, out, work = opt["case"], opt["out"], opt["work"]
    info = json.load(open(os.path.join(case, "out", "render", "scene.json")))
    bp = json.load(open(os.path.join(case, "out", "board_parts.json")))
    parts_by_ref = {p["ref"]: p for p in bp["parts"]}
    lift, recentre = {}, ()
    rs = os.path.join(case, "gen", "render_scene.py")
    if os.path.exists(rs):
        for node in ast.parse(open(rs).read()).body:
            if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name):
                if node.targets[0].id == "LIFT":
                    lift = ast.literal_eval(node.value)
                elif node.targets[0].id == "RECENTRE":
                    recentre = ast.literal_eval(node.value)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    coll = bpy.data.collections.new("device")
    sc.collection.children.link(coll)
    table = dict(MATS, **LOOK_MATS)
    mats = {k: principled(k, hexlin(v[0]), v[1], v[2], v[3], v[4]) for k, v in table.items()}
    kcache = {}

    def feature_of_ref(ref):
        if ref in REF_FEATURE:
            return REF_FEATURE[ref]
        p = parts_by_ref.get(ref)
        if not p:
            return None
        for key, pat in FEATURES:
            if re.search(pat, p.get("value", "")):
                return key
        return None

    # ---- the assembly: everything but KiCad's board, which comes from board.glb per reference
    fix = Matrix.Scale(MM, 4) @ Matrix.Rotation(-math.pi / 2, 4, "X")
    groups = {}                                       # part key -> [objects]
    hl = {}                                           # object -> feature key
    new = import_glb(os.path.join(case, "out", "render", "assembly.glb"))
    mws = {o: o.matrix_world.copy() for o in new}
    for o in new:
        if o.type != "MESH":
            continue
        bake_transform(o, fix @ mws[o])
        bits = o.name.split("|")
        grp, part, mat = (bits + ["", "", "metal"])[:3]
        if grp == "antennas" or (grp == "board" and part == "kicad"):
            bpy.data.objects.remove(o)
            continue
        ref = part.split("_")[0]
        if grp == "board" and ref in ("J5", "J6") and part.endswith(("_barrel", "_pin")):
            bpy.data.objects.remove(o)            # rebuilt below as a threaded jack
            continue
        for c in o.users_collection:
            c.objects.unlink(o)
        coll.objects.link(o)
        o.data.materials.clear()
        o.data.materials.append(mats.get(mat, mats["metal"]))
        if grp != "board":
            smooth_case(o)
        key = part_key(grp, part)
        o.name = "%s_%s" % (key, part) if part != key else key + "_mesh"     # the part's own name is its pivot's
        groups.setdefault(key, []).append(o)
        if grp == "board":
            f = feature_of_ref(ref)
            if f:
                hl[o] = f
        elif part in ("speaker", "mic"):
            hl[o] = part
        elif key in PART_FEATURE:
            hl[o] = PART_FEATURE[key]
    for o in list(bpy.data.objects):
        if o.type != "MESH" and o.name not in coll.objects:
            bpy.data.objects.remove(o)

    # a concept's exterior in place of the case's (--concept): the internals stay
    concept = opt.get("concept")
    if concept:
        (film_exterior if opt.get("look") else concept_exterior)(opt, groups, hl, coll, mats)

    # the SMA jacks, on the board
    sz = info["size"]
    for ref in (() if concept else ("J5", "J6")):
        p = parts_by_ref.get(ref)
        if not p:
            continue
        x = (p["box"][0] + p["box"][2]) / 2
        jack = sma_jack(ref, x, 0.8, sz["collar_y"], mats["gold"], mats["ptfe"], coll)
        groups.setdefault("board", []).extend(jack)
        f = feature_of_ref(ref)
        whip = antenna(ref, mats, coll)
        place = Matrix.Translation((x * MM, sz["collar_y"] * MM, 0.8 * MM)) @ Matrix.Rotation(math.radians(-13 if ref == "J5" else 13), 4, "Y")
        for o in whip:
            o.data.transform(place @ o.matrix_world)
            o.matrix_world = Matrix.Identity(4)
        groups.setdefault("antennas", []).extend(whip)
        for j in jack + whip:
            if f:
                hl[j] = f

    # ---- the board, from KiCad's export: one object per reference, the rest are its layers
    refre = re.compile(r"^[A-Z]+[0-9]+$")
    board_new = import_glb(os.path.join(case, "out", "board.glb"))
    comps, layers = {}, []
    mws, refs = {}, {}
    for o in board_new:
        mws[o] = o.matrix_world.copy()
        c = o                                      # the node under the root names the reference
        while c.parent is not None and not refre.match(c.name.split(".")[0]):
            c = c.parent
        refs[o] = c.name.split(".")[0]
    for o in board_new:
        if o.type != "MESH":
            continue
        ref = refs[o]
        bake_transform(o, mws[o])
        for cc in o.users_collection:
            cc.objects.unlink(o)
        coll.objects.link(o)
        if refre.match(ref):
            comps.setdefault(ref, []).append(o)
        else:
            layers.append(o)
    for o in board_new:
        if o.name in bpy.data.objects and o.type != "MESH":
            bpy.data.objects.remove(o)
    # KiCad models that sit in the board, or are mirrored/offset: as render_scene.py moves them
    for ref, obs in comps.items():
        d = Vector((0, 0, lift.get(ref, 0.0) * MM))
        if ref in recentre and ref in parts_by_ref:
            lo, hi = bbox(obs)
            b = parts_by_ref[ref]["box"]
            d.x = (b[0] + b[2]) / 2 * MM - (lo[0] + hi[0]) / 2
            d.y = (b[1] + b[3]) / 2 * MM - (lo[1] + hi[1]) / 2
        if d.length:
            for o in obs:
                o.data.transform(Matrix.Translation(d))

    # ---- bake the board's layers (copper, mask, silkscreen) into a texture from above and below
    lo, hi = bbox(layers)
    print("board layers: %d objects, %d tris, z %.3f..%.3f mm" % (len(layers), sum(mesh_tris(o) for o in layers),
                                                                   lo[2] / MM, hi[2] / MM))
    atlas_png, orm_png, (bx0, by0, bx1, by1), zt, zb = bake_board(layers, lo, hi, work, MASK_LOOK)
    for o in layers:
        bpy.data.objects.remove(o)

    # the slab that carries the texture
    fp = bp["floorplan"]
    x0, y0, x1, y1 = fp["board"]
    outline = rr_outline(x0, y0, x1, y1, fp.get("corner", 1.0))
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    top = [bm.verts.new((x * MM, y * MM, zt)) for x, y in outline]
    bot = [bm.verts.new((x * MM, y * MM, zb)) for x, y in outline]
    H = (ATLAS // 2)
    hpx = round(ATLAS * (by1 - by0) / (bx1 - bx0))

    def uv_top(x, y):
        return ((x - bx0) / (bx1 - bx0), (H + (y - by0) / (by1 - by0) * hpx) / ATLAS)

    def uv_bot(x, y):
        return ((x - bx0) / (bx1 - bx0), ((by1 - y) / (by1 - by0) * hpx) / ATLAS)
    ft = bm.faces.new(top)
    fb = bm.faces.new(list(reversed(bot)))
    for f, fn in ((ft, uv_top), (fb, uv_bot)):
        for l in f.loops:
            l[uvl].uv = fn(l.vert.co.x / MM, l.vert.co.y / MM)
    n = len(outline)
    for k in range(n):
        f = bm.faces.new((bot[k], bot[(k + 1) % n], top[(k + 1) % n], top[k]))
        for l in f.loops:
            l[uvl].uv = (12 / ATLAS, (ATLAS - 12) / ATLAS)         # the edge colour patch, top left
    bmesh.ops.triangulate(bm, faces=[ft, fb])
    me = bpy.data.meshes.new("board_slab")
    bm.to_mesh(me)
    bm.free()
    slab = bpy.data.objects.new("board_slab", me)
    coll.objects.link(slab)
    me.materials.append(board_material(atlas_png, orm_png))
    groups.setdefault("board", []).append(slab)

    # a chapter's part with no 3D model: edge pads (the iButton's) stand in as gold pads, anything
    # else as a plain dark body over its pads at its datasheet height
    assembly_refs = {o.name.split("_")[1] for o in groups.get("board", []) if o.name.startswith("board_")}
    body_mat = principled("ic_body", hexlin(0x1b1c1f), 0.0, 0.42, 0.2, 0.3)
    for ref, p in parts_by_ref.items():
        if ref in comps or ref in assembly_refs or (ref == "J6" and opt.get("look")) or not feature_of_ref(ref) or not p.get("pads"):
            continue
        top = p.get("side", "F") == "F"
        pads_only = "pad" in p.get("fp", "").lower()
        bm = bmesh.new()

        def block(a, b_, c, d, z0, z1):
            res = bmesh.ops.create_cube(bm, size=1.0)
            for v in res["verts"]:
                v.co.x = a if v.co.x < 0 else c
                v.co.y = b_ if v.co.y < 0 else d
                v.co.z = z0 if v.co.z < 0 else z1
        if pads_only:
            z0, z1 = (zt, zt + 0.04 * MM) if top else (zb - 0.04 * MM, zb)
            for pad in p["pads"]:
                a, b_, c, d = [v * MM for v in pad["box"]]
                block(a, b_, c, d, z0, z1)
        else:
            xs = [v for pad in p["pads"] for v in (pad["box"][0], pad["box"][2])]
            ys = [v for pad in p["pads"] for v in (pad["box"][1], pad["box"][3])]
            hgt = min(float(p.get("h", 1.0)), 2.0) * MM
            z0, z1 = (zt, zt + hgt) if top else (zb - hgt, zb)
            block(min(xs) * MM, min(ys) * MM, max(xs) * MM, max(ys) * MM, z0, z1)
        me = bpy.data.meshes.new(ref + "_stand_in")
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(ref + "_stand_in", me)
        coll.objects.link(o)
        me.materials.append(mats["gold"] if pads_only else body_mat)
        comps[ref] = [o]
        print("%s: no 3D model; %s stand in" % (ref, "its pads" if pads_only else "a plain body"))

    # ---- the board's parts: thinned, then joined per chapter feature, and the rest per side
    joined = {}
    for ref, obs in comps.items():
        for o in obs:
            keys = [mat_key(s.material) for s in o.material_slots]
            o.data.materials.clear()
            for k in keys:
                o.data.materials.append(kicad_material(k, kcache))
            t = mesh_tris(o)
            if t > 120:
                target = max(160, min(4000, int(t * 0.25)))
                dm = o.modifiers.new("decimate", "DECIMATE")
                dm.ratio = target / t
                dm.use_collapse_triangulate = True
                bpy.context.view_layer.objects.active = o
                with bpy.context.temp_override(object=o, active_object=o):
                    bpy.ops.object.modifier_apply(modifier=dm.name)
            o.data.shade_smooth()
            o.data.set_sharp_from_angle(angle=math.radians(35))
        f = feature_of_ref(ref)
        side = parts_by_ref.get(ref, {}).get("side", "F")
        joined.setdefault(f or "parts_" + side, []).extend(obs)
    for key, obs in joined.items():
        if not obs:
            continue
        with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, selected_objects=obs):
            bpy.ops.object.join()
        o = obs[0]
        o.name = "board_" + key
        groups["board"].append(o)
        if not key.startswith("parts_"):
            hl[o] = key

    # ---- the screen picture
    s = info["screen"]
    me = bpy.data.meshes.new("screen_display")
    hw, hh = s["w"] / 2 * MM, s["h"] / 2 * MM
    me.from_pydata([(-hw, -hh, 0), (hw, -hh, 0), (hw, hh, 0), (-hw, hh, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = c
    scr = bpy.data.objects.new("screen_display", me)
    scr.location = (s["x"] * MM, s["y"] * MM, s["z"] * MM + 0.00002)
    coll.objects.link(scr)
    me.materials.append(screen_material(os.path.join(case, "out", "screen_home.png"), work))
    groups.setdefault(s.get("group", "panel"), []).append(scr)
    hl[scr] = "screen"

    # ---- pivots: one empty per part at its centre, with where it goes in the teardown
    root = bpy.data.objects.new("PhylaxD2", None)
    coll.objects.link(root)
    missing = [k for k in PART if k not in groups and not (concept and k in CONCEPT_REPLACES)]
    if missing:
        print("note: no meshes for parts %s" % missing)
    bpy.context.view_layer.update()
    for key, obs in groups.items():
        lo, hi = bbox(obs)
        c = Vector(tuple(float(v) for v in (lo + hi) / 2))
        e = bpy.data.objects.new(key, None)
        coll.objects.link(e)
        e.location = c
        e.parent = root
        e["part"] = key
        e["explode"] = list(PART.get(key, (0, 0, 0)))
        for o in obs:
            # keep the mesh where it is: its own transform stays, the pivot's is undone
            o.parent = e
            o.matrix_parent_inverse = Matrix.Translation(-c)
    for o, f in hl.items():
        if o.name in bpy.data.objects:
            o["hl"] = f
    found = set(hl.values())
    lost = [k for k, _ in FEATURES if k not in found]
    if lost:
        raise SystemExit("no meshes for the chapter features %s: check FEATURES against board_parts.json" % lost)
    root["source"] = "Phylax D2 case v3, SLIM"

    tris = sum(mesh_tris(o) for o in coll.objects if o.type == "MESH")
    print("model: %d meshes, %d triangles" % (len([o for o in coll.objects if o.type == "MESH"]), tris))
    for o in bpy.data.objects:
        o.select_set(o.name in coll.objects)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format="GLB", use_selection=True, export_apply=True, export_extras=True,
        export_yup=True, export_texcoords=True, export_normals=True, export_tangents=False,
        export_materials="EXPORT", export_image_format="WEBP", export_image_quality=86,
        export_cameras=False, export_lights=False, export_animations=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=16, export_draco_normal_quantization=12,
        export_draco_texcoord_quantization=12)
    print("wrote", out)


# the case parts a concept replaces; the board, screen, cell and back-skin parts stay
CONCEPT_REPLACES = ("front_shell", "end_cap", "dpad", "ok", "cap_power", "cap_home", "cap_back", "light_pipe",
                    "back", "screw_H1", "screw_H2", "screw_H3", "screw_H4", "insert_H3", "insert_H4")
# the concept generator's materials -> this model's
CONCEPT_MATS = {"charcoal": "case", "charcoal_dark": "key", "red": "red", "steel": "metal", "blackglass": "glass",
                "pipe": "clear_pipe", "hole": "black", "inlay_white": "white", "gold": "gold", "sma_gold": "gold",
                "ptfe": "ptfe"}


def concept_exterior(opt, groups, hl, coll, mats):
    """Swap the case for a layout concept's exterior (layout-study round2/gen/render2.py, a concept key in
    its scene JSON): its body with the end bump, split at the board's back face into a back and a front
    shell and hollowed; its D-pad, keys, flush power button and kill slider, wordmark, speaker holes and
    SMA jacks. A 1 mm microphone hole goes where the concept spec puts it (MIC_HOLE). The board,
    screen, cell and the parts in the back skin stay from the case assembly.

    --concept SCENE_JSON:KEY  --concept-gen render2.py  [--wordmark SVG]   (render2 frame: z from the
    case's bottom; the board's back face is at board_z, which is z 0 here)."""
    import bpy
    from mathutils import Matrix
    scene_json, key = opt["concept"].rsplit(":", 1)
    gen = opt["concept-gen"]
    # the generator renders when run; take its definitions without its last line (main2())
    src = open(gen).read()
    src = src[:src.rstrip().rfind("\n")]
    saved = sys.argv
    sys.argv = ["render2", "--", "--scene", scene_json, "--wordmark", opt.get("wordmark", "")]
    ns = {"__name__": "concept_gen", "__file__": gen}
    try:
        exec(compile(src, gen, "exec"), ns)
    finally:
        sys.argv = saved
    d = [c for c in ns["SCENE"]["concepts"] if c["key"] == key]
    if not d:
        raise SystemExit("no concept %s in %s" % (key, scene_json))
    d = d[0]
    # out with the case's own exterior
    for k in CONCEPT_REPLACES:
        for o in groups.pop(k, []):
            hl.pop(o, None)
            bpy.data.objects.remove(o)
    for o in list(groups.get("board", [])):
        if o.name.startswith("board_J6_"):                 # the LoRa jack moves with the concept
            groups["board"].remove(o)
            hl.pop(o, None)
            bpy.data.objects.remove(o)
    before = set(bpy.data.objects)
    objs = ns["build_device2"](d)
    cw, ch = d["case"]
    W2, H2, t, bz = cw / 2, ch / 2, d["t"], d["board_z"]
    box, cut = ns["box"], ns["cut"]
    body = [o for o in objs if o.name.startswith("body")][0]

    def boolean(target, cutter, op):
        m = target.modifiers.new("b", "BOOLEAN")
        m.operation = op
        m.object = cutter
        m.solver = "EXACT"
        ns["apply_mods"](target)
        bpy.data.objects.remove(cutter, do_unlink=True)
    # the microphone hole: 1 mm through the face, a dark disc in it
    mx, my = MIC_HOLE
    cut(body, ns["cyl"](mx, my, t - 2.0, t + 2.0, 0.5, ns["CHAR"](), name="michole"))
    mic = ns["cyl"](mx, my, t - 1.0, t - 0.9, 0.5, ns["principled"]("hole", "#000000", rough=1), name="mic")
    # split at the board's back face, and hollow both halves to a 1.6 mm wall
    front = body.copy()
    front.data = body.data.copy()
    bpy.context.scene.collection.objects.link(front)
    boolean(body, box(-W2 - 5, -H2 - 5, -5, W2 + 5, H2 + 5, bz, ns["CHAR"](), name="lo"), "INTERSECT")
    boolean(front, box(-W2 - 5, -H2 - 5, bz, W2 + 5, H2 + 5, t + 10, ns["CHAR"](), name="hi"), "INTERSECT")
    for o in (body, front):
        cut(o, box(-W2 + 1.6, -H2 + 1.6, 1.6, W2 - 1.6, H2 - 1.6, t - 1.6, ns["CHAR"](), bevel=2.4, name="cavity"))
    new = [o for o in bpy.data.objects if o not in before and o.type == "MESH"] + [front]
    new = list(dict.fromkeys(new))
    bpy.context.view_layer.update()
    shift = Matrix.Translation((0, 0, -bz * MM))
    lockup = {o for o in new if o.data.materials and o.data.materials[0].name.split(".")[0].startswith("inlay")}
    for o in new:
        if o.name.startswith(("Plane", "bezel")):
            bpy.data.objects.remove(o)
            continue
        bake_transform(o, shift @ o.matrix_world)
        for c in o.users_collection:
            c.objects.unlink(o)
        coll.objects.link(o)
        for i, slot in enumerate(o.material_slots):
            base = slot.material.name.split(".")[0] if slot.material else ""
            if base in CONCEPT_MATS:
                o.material_slots[i].material = mats[CONCEPT_MATS[base]]
        n = o.name.split(".")[0]
        if o is body:
            part = "back"
        elif o is front or o in lockup or n in ("irwin", "lever", "hole", "mic"):
            part = "front_shell"
        elif n.startswith(("xarm", "Cone")):
            part = "dpad"
        elif n == "ok":
            part = "ok"
        elif n == "cap":
            part = "cap_home" if o.matrix_world.translation.y > 0 or bbox([o])[0][1] > 0 else "cap_back"
        elif n == "pwrcap":
            part = "cap_power"
        elif n in ("flag", "floor", "slider"):
            part = "kill_slider"
        elif n == "led":
            part = "light_pipe"
        elif n == "screwb":
            part = "screw_H1"
        elif n.startswith("sma_") or n == "usbtongue":
            part = "board"
        else:                                          # the port blocks, the iButton contacts, the arrows
            part = "back" if n in ("portblk", "ibc") else "front_shell"
        if o is not body and o is not front:
            smooth_case(o) if part in ("dpad", "ok", "cap_home", "cap_back", "cap_power") else None
        else:
            smooth_case(o)
        o.name = "%s_%s" % (part, n)
        groups.setdefault(part, []).append(o)
        f = None
        if part in PART_FEATURE:
            f = PART_FEATURE[part]
        elif n.startswith("sma_"):
            x = bbox([o])
            f = "lora" if (x[0][0] + x[1][0]) / 2 > -20 * MM else "subghz"
        elif part == "kill_slider":
            f = "kill"
        elif n == "hole":
            f = "speaker"
        elif n == "mic":
            f = "mic"
        if f:
            hl[o] = f
    print("concept %s: %d exterior objects" % (key, len(new)))


def ok_cap(r=3.2, foot=7.0, rim=8.55, top=9.2, edge=0.45):
    """OK's profile: a domed cap that stands proud of the D-pad (its top is at 8.3 mm), as in the film."""
    prof = [(foot, r), (rim - edge, r)]
    prof += [(rim - edge + edge * math.sin(a), r - edge + edge * math.cos(a)) for a in (math.radians(q) for q in range(15, 76, 15))]
    ri, zi = prof[-1][1], prof[-1][0]
    return prof + [(top - (top - zi) * k * k, ri * k) for k in (0.85, 0.7, 0.5, 0.3, 0.12, 0.001)]


def film_exterior(opt, groups, hl, coll, mats):
    """Swap the case for the intro film's exterior (video/v4/chosen.py, over a concept of the layout study):
    soft shells, Home and Back, the side controls, three screws; with it the film's red D-pad and domed OK,
    the brand lockup on the bump, the SMA jacks where the chosen layout has them, and two folding antennas."""
    import bpy
    import importlib.util
    from mathutils import Matrix
    look = opt["look"]
    spec = importlib.util.spec_from_file_location("chosen", os.path.join(look, "chosen.py"))
    chosen = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(chosen)
    scene_json, key = opt["concept"].rsplit(":", 1)
    d = [c for c in json.load(open(scene_json))["concepts"] if c["key"] == key][0]
    keep = ("dpad", "ok", "light_pipe")
    for k in CONCEPT_REPLACES:
        if k in keep:
            continue
        for o in groups.pop(k, []):
            hl.pop(o, None)
            bpy.data.objects.remove(o)
    for o in list(groups.get("board", [])):
        if o.name.startswith("board_J6_"):                 # the LoRa jack moves with the layout
            groups["board"].remove(o)
            hl.pop(o, None)
            bpy.data.objects.remove(o)

    def put(part, o, f=None):
        groups.setdefault(part, []).append(o)
        f = f or PART_FEATURE.get(part)
        if f:
            hl[o] = f
    for o in groups["dpad"]:
        if o.data.materials[0].name == "key":
            o.data.materials[0] = mats["btn_red"]
    # OK: the domed cap in place of case v2's dished one
    cx, cy = 21.0, -3.6                                    # the D-pad's centre, chosen.build's default
    for o in groups.pop("ok"):
        hl.pop(o, None)
        bpy.data.objects.remove(o)
    ok = lathe("ok_cap", ok_cap(), 64, mats["btn_ok"], coll)
    ok.data.transform(Matrix.Translation((cx * MM, cy * MM, 0)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    put("ok", ok)

    need = dict(mats, sma_gold=mats["gold"])
    before = set(bpy.data.objects)
    built = chosen.build(d, need)
    for k, obs in built.items():
        part = "kill_slider" if k == "kill" else k
        for o in obs:
            if not o.users_collection:
                coll.objects.link(o)
            n = o.name.split(".")[0]
            if n in ("front_shell", "back_shell"):
                tidy(o)
            o.name = "%s_%s" % (part, n)
            put(part, o, "mic" if n == "mic_felt" else "kill" if n in ("flag", "floor") or part == "kill_slider" else None)
    for o in list(bpy.data.objects):
        if o not in before and o.name not in coll.objects:
            bpy.data.objects.remove(o)

    # the speaker's holes: dark discs under them, which light for its chapter
    t, h, bz = d["t"], d["shoulder_h"], d["board_z"]
    for f in d["face"]:
        if f["kind"] == "holes":
            for i, (dx, dy) in enumerate(((0, 0), (2.2, 0), (-2.2, 0), (0, 2.2), (0, -2.2))):
                z = t + h - bz - 1.0
                o = lathe("speaker_%d" % i, [(z, 0.62), (z + 0.05, 0.62), (z + 0.05, 0.001)], 20, mats["black"], coll)
                o.data.transform(Matrix.Translation(((f["c"][0] + dx) * MM, (f["c"][1] + dy) * MM, 0)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
                put("front_shell", o, "speaker")

    # the brand lockup on the bump: a decal just above the plateau
    x, y, z, w = 46.3, 17.3, 9.55, 14.2
    img = bpy.data.images.load(os.path.join(look, "..", "assets", "lockup_case.png"))
    hh = w * img.size[1] / img.size[0]
    if img.size[0] > 1024:
        img.scale(1024, max(1, round(1024 * hh / w)))
    img.name = "lockup"
    path = os.path.join(opt["work"], "lockup.png")
    img.filepath_raw, img.file_format = path, "PNG"
    img.save()
    me = bpy.data.meshes.new("lockup")
    me.from_pydata([((x + sx * w / 2) * MM, (y + sy * hh / 2) * MM, (z + 0.03) * MM) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = c
    m = principled("lockup", (1, 1, 1, 1), 0.0, 0.45)
    nt = m.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "EXTEND"                               # no bars wrapping round to the top edge
    b = nt.nodes["Principled BSDF"]
    nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], b.inputs["Alpha"])
    me.materials.append(m)
    lk = bpy.data.objects.new("front_shell_lockup", me)
    coll.objects.link(lk)
    put("front_shell", lk)

    # the jacks and an antenna on each
    wall = 28.9
    for ref, f, at, lean in (("J5", "subghz", -44.0, -13.0), ("J6", "lora", 5.0, 13.0)):
        for o in sma_jack(ref, at, 0.8, wall, mats["gold"], mats["ptfe"], coll):
            put("board", o, f)
        for o in antenna(ref, mats, coll):
            place = Matrix.Translation((at * MM, wall * MM, 0.8 * MM)) @ Matrix.Rotation(math.radians(lean), 4, "Y")
            o.data.transform(place @ o.matrix_world)
            o.matrix_world = Matrix.Identity(4)
            put("antennas", o, f)
    print("film exterior %s: %d parts" % (key, len(built)))


def tidy(o):
    """The booleans leave slivers and points along straight edges; quantized for the web those open into
    specks. Weld, and join faces that lie in one plane, before it is triangulated again."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.015 * MM)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.01 * MM)
    n = len(bm.faces)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.1), use_dissolve_boundaries=False,
                             verts=bm.verts, edges=bm.edges, delimit=set())
    print("%s: %d faces -> %d" % (o.name, n, len(bm.faces)))
    # cut into tiles first, so no triangle runs the length of the face: a graphics card samples such
    # needles outside their edges, which shows as dotted lines
    for axis, half in ((0, 60), (1, 27)):
        for k in range(-half + 3, half, 6):
            co, no = [0, 0, 0], [0, 0, 0]
            co[axis], no[axis] = (k + 0.37) * MM, 1
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=0.02 * MM, plane_co=co, plane_no=no)
    bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
    bm.normal_update()
    # a sliver's own normal is noise: it takes its neighbours', and never makes an edge hard
    thin = {f for f in bm.faces if 2 * f.calc_area() / max(e.calc_length() for e in f.edges) < 0.02 * MM}
    cosd = math.cos(math.radians(30))
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        fs = e.link_faces
        e.smooth = len(fs) == 2 and (fs[0] in thin or fs[1] in thin or fs[0].normal.dot(fs[1].normal) > cosd)
    bm.to_mesh(o.data)
    bm.free()
    wn = o.modifiers.new("weighted_normal", "WEIGHTED_NORMAL")
    wn.keep_sharp, wn.weight, wn.mode = True, 100, "FACE_AREA"


def antenna(ref, mats, coll, hinge=17.0, L=92.0, fold=88.0):
    """The film's folding whip about y, from the port's face: nut, neck and fork, and the whip up at its hinge."""
    from mathutils import Matrix
    rub, nut, red, pin = mats["ant_rubber"], mats["ant_nut"], mats["ant_red"], mats["metal"]
    out = []

    def add(o, m=None):
        if m is not None:
            o.data.transform(m)
        out.append(o)
    n = lathe(ref + "_nut", [(2.3, 3.3), (2.3, 4.0), (2.7, 4.5), (8.6, 4.5), (9.0, 4.1), (9.6, 4.1)], 72, nut, coll)
    for i, v in enumerate(n.data.vertices):
        row, k = divmod(i, 72)
        if row in (2, 3) and k % 2:
            v.co.x *= 0.955
            v.co.z *= 0.955
    n.data.set_sharp_from_angle(angle=math.radians(25))
    add(n)
    add(lathe(ref + "_neck", [(9.6, 4.1), (10.2, 4.4), (12.6, 4.4), (12.9, 4.1), (12.9, 0.01)], 40, rub, coll))
    turn = Matrix.Rotation(math.radians(90), 4, "Z")
    disc = [(-0.95, 0.01), (-0.95, 3.8), (-0.65, 4.1), (0.65, 4.1), (0.95, 3.8), (0.95, 0.01)]
    for sx in (-1, 1):                                          # the fork's cheeks, and the web under each
        add(lathe(ref + "_cheek", disc, 32, rub, coll), Matrix.Translation((sx * 3.15 * MM, hinge * MM, 0)) @ turn)
        add(block(ref + "_web", (1.9, 5.0, 8.0), rub, coll), Matrix.Translation((sx * 3.15 * MM, 14.6 * MM, 0)))
    add(lathe(ref + "_pin", [(-4.45, 0.01), (-4.45, 1.2), (-4.25, 1.4), (4.25, 1.4), (4.45, 1.2), (4.45, 0.01)], 20, pin, coll),
        Matrix.Translation((0, hinge * MM, 0)) @ turn)
    up = Matrix.Translation((0, hinge * MM, 0)) @ Matrix.Rotation(math.radians(fold), 4, "X")

    def r(y):
        return 4.4 - 1.3 * max(0.0, (y - 14) / (L - 14))
    add(lathe(ref + "_eye", [(-1.9, 0.01), (-1.9, 3.4), (-1.6, 3.7), (1.6, 3.7), (1.9, 3.4), (1.9, 0.01)], 32, rub, coll), up @ turn)
    add(block(ref + "_tongue", (3.8, 7.6, 6.6), rub, coll), up @ Matrix.Translation((0, 3.6 * MM, 0)))
    add(lathe(ref + "_whip", [(6.6, 0.01), (6.6, 3.9), (7.0, 4.4), (14, 4.4), (L - 12, r(L - 12))], 40, rub, coll), up)
    add(lathe(ref + "_band", [(L - 12, r(L - 12) - .1), (L - 12, r(L - 12) + .12), (L - 10.2, r(L - 10.2) + .12),
                              (L - 10.2, r(L - 10.2) - .1)], 40, red, coll), up)
    add(lathe(ref + "_tip", [(L - 10.2, r(L - 10.2)), (L - 3.0, 3.1)] + [(L - 3.0 + 3.0 * math.sin(math.pi / 2 * k / 8),
        max(0.01, 3.1 * math.cos(math.pi / 2 * k / 8))) for k in range(1, 9)], 40, rub, coll), up)
    return out


def block(name, size, mat, coll):
    """A box about the origin, size in mm."""
    import bpy
    import bmesh
    from mathutils import Matrix
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((size[0] * MM, size[1] * MM, size[2] * MM, 1)))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return o


def board_material(atlas_png, orm_png):
    import bpy
    m = bpy.data.materials.new("board")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    ia = nt.nodes.new("ShaderNodeTexImage")
    ia.image = bpy.data.images.load(atlas_png)
    ia.image.name = "board_atlas"
    io = nt.nodes.new("ShaderNodeTexImage")
    io.image = bpy.data.images.load(orm_png)
    io.image.name = "board_orm"
    io.image.colorspace_settings.name = "Non-Color"
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(ia.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(io.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], b.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], b.inputs["Metallic"])
    return m


def screen_material(png, work):
    import bpy
    img = bpy.data.images.load(png)
    w, h = img.size
    if w > 1024:
        img.scale(1024, int(1024 * h / w))
    img.name = "screen_home"
    path = os.path.join(work, "screen_home.png")
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    m = bpy.data.materials.new("screen")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Roughness"].default_value = 0.12
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    nt.links.new(t.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.0
    return m


def bake_board(layers, lo, hi, work, mask=None):
    """Render the board's layers straight down and straight up (orthographic, Cycles, flat colour) into
    one atlas: top side in the upper half, bottom side in the lower half, and a second one with
    roughness (green) and metalness (blue). mask: a soldermask colour to use in place of KiCad's. Standard view transform, so the colours stay as KiCad set them."""
    import bpy
    import numpy as np
    pad = 0.4 * MM
    bx0, by0, bx1, by1 = lo[0] - pad, lo[1] - pad, hi[0] + pad, hi[1] + pad
    zmid = (lo[2] + hi[2]) / 2
    W = ATLAS
    Hpx = round(ATLAS * (by1 - by0) / (bx1 - bx0))
    if Hpx > ATLAS // 2:
        raise SystemExit("the board is too square for the atlas layout")
    bake = bpy.data.scenes.new("bake")
    for o in layers:
        bake.collection.objects.link(o)
    bake.render.engine = "CYCLES"
    bake.cycles.device = "CPU"
    bake.cycles.samples = 24
    bake.cycles.use_denoising = False
    bake.cycles.max_bounces = 0
    bake.cycles.transparent_max_bounces = 16
    bake.cycles.filter_width = 0.8
    bake.render.resolution_x, bake.render.resolution_y = W, Hpx
    bake.render.resolution_percentage = 100
    bake.render.film_transparent = False
    bake.view_settings.view_transform = "Standard"
    bake.view_settings.look = "None"
    bake.render.image_settings.file_format = "PNG"
    bake.render.image_settings.color_depth = "8"
    world = bpy.data.worlds.new("bake_world")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.004, 0.004, 0.005, 1)
    bake.world = world
    cd = bpy.data.cameras.new("bake_cam")
    cd.type = "ORTHO"
    cd.ortho_scale = bx1 - bx0
    cd.clip_start, cd.clip_end = 0.0001, 1.0
    cam = bpy.data.objects.new("bake_cam", cd)
    bake.collection.objects.link(cam)
    bake.camera = cam
    cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2

    # which material is which: copper and metal exposed, mask (translucent), silk, substrate
    originals = {}
    for o in layers:
        originals[o] = [s.material for s in o.material_slots]
    keys = {}
    for o in layers:
        for m in originals[o]:
            keys[m] = mat_key(m)
    print("board layer materials:", sorted(set(keys.values())))

    def emission_mat(name, rgb, alpha):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        for n in list(nt.nodes):
            if n.type != "OUTPUT_MATERIAL":
                nt.nodes.remove(n)
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = rgb + (1,)
        em.inputs["Strength"].default_value = 1.0
        outn = [n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"][0]
        if alpha < 0.999:
            tr = nt.nodes.new("ShaderNodeBsdfTransparent")
            mix = nt.nodes.new("ShaderNodeMixShader")
            mix.inputs["Fac"].default_value = alpha
            nt.links.new(tr.outputs[0], mix.inputs[1])
            nt.links.new(em.outputs[0], mix.inputs[2])
            nt.links.new(mix.outputs[0], outn.inputs["Surface"])
        else:
            nt.links.new(em.outputs[0], outn.inputs["Surface"])
        return m

    def classify(k):
        r, g, b, a, metal, rough = k.split(":")[1].split(",")
        r, g, b, a, metal, rough = int(r), int(g), int(b), int(a), float(metal), float(rough)
        if metal > 0.5:
            return "metal", (226, 186, 112) if mask and b < 40 else (r, g, b), a, rough      # the look's finish: ENIG gold
        if a < 250 and max(r, g, b) > 200:
            return "silk", (r, g, b), a, rough
        if a < 250:
            return "mask", mask or (r, g, b), a, rough
        return "body", (r, g, b), a, rough

    def assign(kind):
        for o in layers:
            for i, m in enumerate(originals[o]):
                cls, rgb, a, rough = classify(keys[m])
                lin = tuple(srgb_lin(v / 255) for v in rgb)
                if kind == "albedo":
                    alpha = a / 255 if cls == "mask" else 1.0
                    if cls == "mask":
                        alpha = 0.994 if mask else max(alpha, 0.9)       # the mask reads as a colour, the copper faint under it
                    em = emission_mat("bk_%s_%d" % (o.name, i), lin, alpha)
                else:
                    if cls == "metal":
                        g_, b_ = 0.34, 1.0
                    elif cls == "silk":
                        g_, b_ = 0.75, 0.0
                    elif cls == "mask":
                        g_, b_ = 0.32, 0.0
                    else:
                        g_, b_ = 0.8, 0.0
                    # stored as data: pre-undo the sRGB encoding of the Standard view
                    em = emission_mat("bko_%s_%d" % (o.name, i), (1.0, srgb_lin(g_), srgb_lin(b_)), 1.0)
                o.material_slots[i].material = em

    def render(path, from_top):
        if from_top:
            cam.location = (cx, cy, zmid + 0.05)
            cam.rotation_euler = (0, 0, 0)
        else:
            cam.location = (cx, cy, zmid - 0.05)
            cam.rotation_euler = (math.pi, 0, 0)
        bake.render.filepath = path
        bpy.ops.render.render(write_still=True, scene=bake.name)

    def compose(top_png, bot_png, out_png, edge):
        t = bpy.data.images.load(top_png)
        b = bpy.data.images.load(bot_png)
        A = np.zeros((ATLAS, ATLAS, 4), dtype=np.float32)
        A[..., 3] = 1
        tp = np.array(t.pixels[:], dtype=np.float32).reshape(Hpx, W, 4)
        bp_ = np.array(b.pixels[:], dtype=np.float32).reshape(Hpx, W, 4)
        A[ATLAS // 2:ATLAS // 2 + Hpx] = tp           # rows from the bottom: the top side in the upper half
        A[0:Hpx] = bp_
        A[ATLAS - 24:ATLAS, 0:24, :3] = edge
        img = bpy.data.images.new(os.path.basename(out_png), ATLAS, ATLAS, alpha=False)
        img.pixels[:] = A.ravel()
        img.filepath_raw = out_png
        img.file_format = "PNG"
        img.save()
        for im in (t, b):
            bpy.data.images.remove(im)
        return out_png

    assign("albedo")
    render(os.path.join(work, "bake_top.png"), True)
    render(os.path.join(work, "bake_bot.png"), False)
    # the board edge: the substrate colour, a little darker (it is stored display-encoded)
    body = [classify(k) for k in set(keys.values()) if classify(k)[0] == "body"]
    edge = tuple(v / 255 * 0.8 for v in (body[0][1] if body else (60, 60, 50)))
    atlas = compose(os.path.join(work, "bake_top.png"), os.path.join(work, "bake_bot.png"),
                    os.path.join(work, "board_atlas.png"), edge)
    assign("orm")
    render(os.path.join(work, "bake_top_orm.png"), True)
    render(os.path.join(work, "bake_bot_orm.png"), False)
    orm = compose(os.path.join(work, "bake_top_orm.png"), os.path.join(work, "bake_bot_orm.png"),
                  os.path.join(work, "board_orm.png"), (1.0, 0.8, 0.0))
    for o in layers:
        for i, m in enumerate(originals[o]):
            o.material_slots[i].material = m
    bpy.data.scenes.remove(bake)
    return atlas, orm, (bx0 / MM, by0 / MM, bx1 / MM, by1 / MM), hi[2], lo[2]


# ========================================================================================= the stills
def stills(opt):
    """Cycles renders of the web model on the site's dark ground: AgX with the Punchy look, deep blacks
    and the reds kept saturated. hero: three-quarter front; exploded; inside (the front off);
    underside (the board's back, the radios); og: the link-preview card's picture."""
    import bpy
    from mathutils import Vector
    glb, work, samples = opt["glb"], opt["work"], int(opt.get("samples", 160))
    for s in list(bpy.data.scenes):
        if s.name != bpy.context.scene.name:
            bpy.data.scenes.remove(s)
    sc = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=glb)
    sc.render.engine = "CYCLES"
    try:
        sc.cycles.device = "GPU"
    except TypeError:
        pass
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "AgX"
    for look in ("AgX - Punchy", "Punchy", "AgX - High Contrast", "High Contrast"):
        try:
            sc.view_settings.look = look
            break
        except TypeError:
            pass
    print("look:", sc.view_settings.look)
    sc.view_settings.exposure = 0.0
    sc.render.image_settings.file_format = "PNG"
    # a transparent film and a shadow-catching floor: the device and its shadow come out on their own and
    # are laid on the page's colour afterwards, so the ground is the page's own near-black, not lit grey
    sc.render.film_transparent = True
    sc.render.image_settings.color_mode = "RGBA"

    # the case's soft edges: a bevel in the shader, which the web model cannot carry
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        b = m.node_tree.nodes.get("Principled BSDF")
        if b is None or m.name not in ("case", "key", "key_dark", "red", "red_dark", "red_light", "btn_red", "btn_ok"):
            continue
        bv = m.node_tree.nodes.new("ShaderNodeBevel")
        bv.samples = 8
        bv.inputs["Radius"].default_value = 0.0005
        m.node_tree.links.new(bv.outputs["Normal"], b.inputs["Normal"])

    # the ground: a dark sweep the device sits on
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0015, 0.0015, 0.0018, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    sc.world = world
    bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0, 0, 0))
    floor = bpy.context.object
    fm = principled("floor", hexlin(0x09090b), 0.0, 0.55)
    floor.data.materials.append(fm)
    floor.is_shadow_catcher = True

    def light(name, loc, aim, size, watts, col=(1, 1, 1)):
        ld = bpy.data.lights.new(name, "AREA")
        ld.size = size
        ld.energy = watts
        ld.color = col
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return lo

    nodes = {o.name: o for o in bpy.data.objects}
    root = nodes.get("PhylaxD2")
    if root is not None:
        root.rotation_mode = "XYZ"
    parts = [o for o in bpy.data.objects if "part" in o.keys()]
    base = {o: o.location.copy() for o in parts}
    # glTF y-up comes back z-up: the device face is +z again, design units in metres
    dev_lo = min(o.matrix_world.translation.z for o in parts)

    def bounds():
        import numpy as np
        pts = []
        for o in bpy.data.objects:
            if o.type == "MESH" and o is not floor and not o.hide_render:
                for c in o.bound_box:
                    pts.append(o.matrix_world @ Vector(c))
        a = np.array(pts)
        return a.min(axis=0), a.max(axis=0)

    def pose(explode=0.0, hide=(), lift=None):
        for o in parts:
            o.location = base[o].copy()
            e = o.get("explode")
            if e is not None and explode:
                o.location += Vector((e[0], e[1], e[2])) * MM * explode
            if lift and o["part"] in lift:
                o.location += Vector(lift[o["part"]]) * MM
            show = o["part"] not in hide
            for ch in o.children_recursive:
                ch.hide_render = not show
        bpy.context.view_layer.update()
        lo, hi = bounds()
        floor.location.z = lo[2] - 0.00005

    whips = any(o["part"] == "antennas" for o in parts)          # the film's look: taller and darker
    lights = [light("key", (0.18, -0.26, 0.42), (0, 0, 0), 0.32, float(opt.get("key", 8.0 if whips else 6.0))),
              light("fill", (-0.42, -0.12, 0.18), (0, 0, 0), 0.5, 0.7, (0.85, 0.9, 1.0)),
              light("rim", (-0.20, 0.36, 0.004), (0, 0, 0.0), 0.12, float(opt.get("rim", 0.5)), (1.0, 0.36, 0.32)),
              light("top", (-0.05, -0.05, 0.55), (0, 0, 0), 0.7, float(opt.get("top", 6.0 if whips else 2.6)))]

    cd = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam

    def shoot(name, w, h, loc, look, lens=70, dof=True):
        if globals().get("_only") and name not in globals()["_only"]:
            return
        sc.render.resolution_x, sc.render.resolution_y = w, h
        sc.render.resolution_percentage = int(opt.get("pct", 100))
        cam.location = Vector(loc)
        cam.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        cd.lens = lens
        cd.dof.use_dof = dof
        cd.dof.focus_distance = (Vector(look) - Vector(loc)).length
        cd.dof.aperture_fstop = 11
        sc.render.filepath = os.path.join(work, "still_%s.png" % name)
        bpy.ops.render.render(write_still=True)
        print("still", name)

    front = ("back", "back_in", "cell", "cell_foam", "board", "nfc", "coil", "wifi", "motor", "screw_H1",
             "screw_H2", "screw_H3", "screw_H4")
    pose()
    only = opt.get("only")
    if only:
        globals()["_only"] = only.split(",")
    if whips:
        shoot("hero", 2400, 1600, (0.16, -0.40, 0.235), (0.002, 0.012, 0.036), 73)
        shoot("og", 2400, 1260, (0.17, -0.42, 0.235), (-0.03, 0.012, 0.036), 58)
    else:
        shoot("hero", 2400, 1600, (0.145, -0.29, 0.205), (0.014, 0.002, 0.004), 85)
        shoot("og", 2400, 1260, (0.15, -0.30, 0.19), (-0.012, 0.004, 0.004), 70)
    if whips:
        studio(shoot, lights, light, floor, sc)
    pose(explode=1.0, hide=("antennas",))
    lo, hi = bounds()
    mid = (lo + hi) / 2
    rad = (Vector(hi) - Vector(lo)).length / 2
    d = Vector((0.30, -0.38, 0.17)).normalized() * (rad / math.sin(math.radians(13.5)) * 0.95)
    shoot("exploded", 2400, 1600, tuple(Vector(mid) + d), tuple(mid), 50)
    # inside: the front parts off, looking at the board's front and the screen's back
    pose(hide=("front_shell", "end_cap", "dpad", "ok", "cap_power", "cap_home", "cap_back", "light_pipe",
               "panel", "retainer", "insert_H3", "insert_H4", "kill_slider", "antennas"))
    shoot("inside", 2400, 1600, (0.12, -0.26, 0.22), (0.004, 0.0, 0.0), 78)
    # underside: the board turned over, alone, its radios up
    if root is not None:
        root.rotation_euler = (0, math.pi, 0)
        pose(hide=tuple(k for k in [o["part"] for o in parts] if k != "board"))
        shoot("underside", 2400, 1600, (0.12, -0.25, 0.20), (0.0, 0.0, 0.0), 78)
        root.rotation_euler = (0, 0, 0)
    _ = (lights, dev_lo, front)


def studio(shoot, lights, light, floor, sc):
    """The home page's picture: the same model on a lit grey sweep, in the intro film's light (a soft pool from
    behind on the left, black behind it), so it reads on the page's dark ground. Puts everything back after."""
    was = [(o, o.data.energy) for o in lights]
    fm = floor.data.materials[0]
    new = principled("sweep", hexlin(0x25262a), 0.0, 0.55)
    floor.data.materials[0] = new
    floor.is_shadow_catcher = False
    sc.render.film_transparent = False
    for o, e in was:
        o.data.energy = {"key": 7.5, "fill": 0.8, "rim": 0.0, "top": 2.6}.get(o.name, 0.0)
    pool = light("pool", (-0.42, 0.46, 0.26), (-0.17, 0.20, 0.0), 0.26, 26.0)
    pool.visible_glossy = False                                  # it would lie across the screen
    edge = light("edge", (0.34, 0.16, 0.16), (0.03, 0.0, 0.01), 0.16, 0.9, (1.0, 0.42, 0.38))
    glow = light("glow", (-0.02, 0.30, 0.34), (0.03, 0.0, 0.02), 0.10, 1.6)       # a small highlight for the buttons and edges
    shoot("antennas", 2400, 1600, (0.165, -0.40, 0.225), (0.004, 0.012, 0.036), 70)
    pool.hide_render = edge.hide_render = glow.hide_render = True
    for o, e in was:
        o.data.energy = e
    floor.data.materials[0] = fm
    floor.is_shadow_catcher = True
    sc.render.film_transparent = True


if __name__ == "__main__":
    try:
        import bpy  # noqa: F401
    except ImportError:
        host()
    else:
        blender_main(sys.argv[sys.argv.index("--") + 1:])
