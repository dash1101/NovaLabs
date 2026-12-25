#!/usr/bin/env python3
"""Make js/cat-art.js, the cat's pictures and his head, from the folder he is drawn in:

    python3 site/cat_art.py <engine.js> <art.js>

Comments and indentation go, and the names the files give out become Cat, CatEngine and CAT_ART. Nothing else changes:
whatever should be different about him is changed in his own folder, and this is run again. How he behaves on a page is
js/cat.js."""
import os
import re
import sys

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "js", "cat-art.js")


def squeeze(text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    lines = [re.sub(r"(^|\s+)//\s.*$", "", s).strip() for s in text.split("\n")]
    return "\n".join(s for s in lines if s and not s.startswith("if (typeof module"))


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    engine, art = (squeeze(open(p, encoding="utf-8").read()) for p in sys.argv[1:])
    engine_name, art_name = (re.match(r"var (\w+) = ", t).group(1) for t in (engine, art))
    maker = re.search(r"return \{ (\w+): \1,", engine).group(1)
    engine = re.sub(r"\b%s\b" % engine_name, "CatEngine", engine)
    engine = re.sub(r"\b%s\b" % maker, "Cat", engine)
    art = re.sub(r"\b%s\b" % art_name, "CAT_ART", art)
    text = "// Made by site/cat_art.py. Do not edit by hand.\n" + engine + "\n" + art + "\n"
    if re.search(r"\b" + maker, text, re.I):
        raise SystemExit("a name is left")
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(text)
    print("%s: %d bytes" % (os.path.basename(OUT), len(text)))


if __name__ == "__main__":
    main()
