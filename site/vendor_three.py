#!/usr/bin/env python3
"""Vendor three.js into js/vendor/three-<version>/ from the npm registry.

    python3 site/vendor_three.py            the pinned version below
    python3 site/vendor_three.py --tarball three-0.188.0.tgz    from a tarball already downloaded

The Phylax D2 page's 3D tour (js/d2-3d.js) loads these files and nothing from a CDN. The tarball is
checked against the registry's sha512 before anything is copied. Only the files the tour uses are
kept, in the package's own folder layout, and the add-ons' bare "three" imports are rewritten to the
vendored build, so no import map is needed. Bump VERSION and SHA512 together, run this, and change
the version in js/d2-3d.js.
"""
import argparse
import base64
import hashlib
import io
import os
import re
import shutil
import tarfile
import urllib.request

VERSION = "0.188.0"
SHA512 = "GaivmqgAanchd5Jcw3qV2BY6HwWjkJsYDIuG7MHFNAiVFqrJJjgUtZR+wfCNNIfoWb7pFGcI5nywzfeyvCamYg=="
FILES = [
    "LICENSE",
    "build/three.core.js",
    "build/three.module.js",
    "examples/jsm/loaders/GLTFLoader.js",
    "examples/jsm/loaders/DRACOLoader.js",
    "examples/jsm/utils/BufferGeometryUtils.js",
    "examples/jsm/utils/SkeletonUtils.js",
    "examples/jsm/environments/RoomEnvironment.js",
    "examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js",
    "examples/jsm/libs/draco/gltf/draco_decoder.wasm",
]

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tarball")
    a = ap.parse_args()
    if a.tarball:
        data = open(a.tarball, "rb").read()
    else:
        url = "https://registry.npmjs.org/three/-/three-%s.tgz" % VERSION
        data = urllib.request.urlopen(url, timeout=60).read()
    got = base64.b64encode(hashlib.sha512(data).digest()).decode()
    if got != SHA512:
        raise SystemExit("three-%s.tgz: sha512 does not match the pinned one" % VERSION)
    dst = os.path.join(ROOT, "js", "vendor", "three-%s" % VERSION)
    if os.path.isdir(dst):
        shutil.rmtree(dst)
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tf:
        for f in FILES:
            member = tf.getmember("package/" + f)
            body = tf.extractfile(member).read()
            out = os.path.join(dst, f)
            os.makedirs(os.path.dirname(out), exist_ok=True)
            if f.endswith(".js") and f.startswith("examples/"):
                rel = os.path.relpath(os.path.join(dst, "build", "three.module.js"), os.path.dirname(out))
                body = re.sub(rb"from 'three';", ("from '%s';" % rel).encode(), body)
            with open(out, "wb") as fh:
                fh.write(body)
    print("js/vendor/three-%s: %d files" % (VERSION, len(FILES)))


if __name__ == "__main__":
    main()
