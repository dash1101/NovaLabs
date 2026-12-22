# Working on phylaxlabs.app

The site is static and is served from this repository as it stands, so **a push to `main` is a
deployment**. Pages are generated from sources in `site/`; the generated `.html` files are committed
next to them.

```
python3 site/build.py            # rebuild the site into the repository root
python3 site/build.py --check    # build to a scratch folder and only check links
python3 site/build.py --out DIR --status "Draft preview"   # a complete copy for a preview
python3 site/test_md.py          # the markdown converter's tests
```

A build fails on a broken link, a missing anchor, or a `{{placeholder}}` left unfilled.

## Where things live

| To change | Edit |
|---|---|
| Wording on the home, Phylax D1, Phylax D2, simulator, contact or privacy page | `site/pages/<page>.html` (the front matter at the top sets the title, description and which nav item is lit) |
| The Phylax D1 build progress, the docs and tools list | `site/data/d1.json` |
| The nav, the footer, the one-line status bar | `site/data/site.json` |
| The ways to give on the donate page | `site/data/donate.json`: put the page's address in `url` and its button appears; without one the card says "Opening soon" |
| A Phylax D1 doc | `docs/<name>.md`; it is rendered to `docs/<name>.html` with a sidebar |
| A Phylax D1 render | `img/d1/render/`: each render in AVIF, WebP and JPEG at a few widths, made from the case model's `preview/photo_*.png`. The numbered dots on the Phylax D1 page and the round crops on the Phylax D2 page are positions in the exploded render, as fractions of its width and height |
| The brand mark, favicon and profile pictures | Brand v2. The wordmark is "Phylax" in the heading face, Bricolage Grotesque 700, outlined and slanted 13 degrees, a red spark at the P and three red bars under the whole word, light to deep: #fca5a5, #ef4444, #b91c1c. The nav carries the lockup, `img/brand/lockup-v2.svg`: the profile picture without its ground (the big P with its spark, "hylax" set smaller under the spark beside the P's stem, the bars under the whole word). The footer and the site-wide link-preview card (`site/og.html`, rendered to `img/og.png` at 1200 by 630) carry the wordmark, `img/brand/wordmark-v2.svg`. The icons are the lockup too: `logo.svg` on transparent, `favicon.svg` on a near-black charcoal tile, `img/brand/apple-touch-icon.png` (180 px, the profile picture itself). `site/brand_icons.py` (run with a Python that has playwright) makes the lockup and the three icons from `profile-v2.svg`. The v1 files (`wordmark.svg`, `profile.svg`, `profile-circle.svg` and their PNGs, the bold italic DejaVu Sans P) stay in `img/brand/` for now |
| Brand v2 files | `img/brand/*-v2*`. The wordmark set in the heading face, Bricolage Grotesque 700 at opsz 96 with -0.02em letter-spacing, outlined so it needs no webfont, and slanted 13 degrees like the v1 mark; the red spark at the P's top right and the three bars under the whole word, slanted with it. `wordmark-v2.svg` is for dark grounds, `wordmark-v2-dark.svg` for light ones. PNGs: `wordmark-v2-1200.png` / `-1600.png` on transparent, `wordmark-v2-on-dark-1200.png` / `-1600.png` on the page colour, `wordmark-v2-dark-1200.png` / `-1600.png`. `profile-v2.svg` is the P of the wordmark with its spark, "hylax" set smaller under the spark and the bars under the whole word, on a near-black charcoal ground (`profile-v2-1080.png`, `-400.png`; round: `profile-v2-circle.svg`, `-circle-1080.png`, `-circle-400.png`; `profile-v2-circle-preview.png` shows the crop). Everything in it sits inside 84% of the inscribed circle |
| Look and feel | `ds/` (shared with rpc.phylaxlabs.app, see `ds/README.md`) and `nova.css` |
| The Phylax D2 3D model | `img/d2/model/phylax-d2.glb`, the model the tour turns and takes apart (`js/d2-3d.js`). One command rebuilds it from the case generator's output: `python3 site/d2_model.py --case ../hardware/nova-d2/case` (`--blender PATH` if Blender is not on the path). The model on the site is the chosen layout's exterior (concept A0C from the layout study) over the case's internals, built with `--concept` and `--concept-gen` as the top of the script shows; once the re-laid-out case generator writes its own output, drop those two options. To drop in a new design, point `--case` at its folder; the files it needs, and how the model is laid out for the page, are listed at the top of the script. Each chapter's parts are found by part number (`FEATURES` in the script), and the build stops if a chapter finds none. three.js is vendored at a pinned version in `js/vendor/three-<version>/` (with the glTF and Draco loaders) by `python3 site/vendor_three.py`; nothing comes from a CDN |
| The Phylax D2 renders | `img/d2/render/`: still renders of the same model in AVIF, WebP and JPEG at two widths, on the page's near-black ground (Cycles, AgX with the Punchy look), in the intro film's look (`--look`, see the script's docstring: matte black case, metallic red controls, two folding antennas): `antennas` opens the home page (a still from the intro film's scene), `hero` opens the D2 page, and `hero`, `exploded`, `inside` and `underside` stand in for the 3D tour where it cannot run (no WebGL, reduced motion). `python3 site/d2_model.py --stills` renders them (`--gpu "CMD"` and `--gpu-setup FILE` to render on a GPU). `img/d2/og.png` is the D2 page's link-preview card, `site/og-d2.html` rendered at 1200 by 630. `img/d2/film/` holds the first intro film, not on the page until the new one is finished. Anything that shows or sells the D2 carries "Prototype. Not for sale yet."; the D2 page also carries the FCC notice under its opening render, word for word, until the device is authorised |
| The Phylax D2 screens and icons | `python3 site/d2_art.py`, then rebuild. It writes the app icons on the summary tiles into `site/pages/d2.html`; with `--screens` (a Python with playwright) it also draws every screen the tour shows (`data-s` on each chapter) into `img/d2/screens/`, which the 3D model's screen shows chapter by chapter. Both come from `nd_art.py`, the concept-art source the promo set and rpc.phylaxlabs.app use (`--art` points at its folder; the default is `../hardware/nova-d2/promo`) |

## Links

Pages are linked without `.html` (`d1`, `docs/`, `docs/novad2`), because GitHub Pages serves `d1.html` at `/d1`.
Sources may write `d1.html`; `build.py` shortens every local page link as it writes, and the canonical URLs and
the sitemap use the short form too.

## Cache-busting

GitHub Pages lets browsers keep a file for ten minutes, and phones often keep it longer, so a page
that changes a script, a stylesheet or a picture under the same name can be shown with the old one.
`build.py` adds `?v=<a hash of the file>` to every local asset a page names in `src`, `href`, `srcset`,
`poster`, `data-model` and `data-js` (not to fonts, which `ds/ds.css` names without one). A script that
builds file names itself takes a version from the page: `{{ver:dir/}}` in a page is the hash of that
folder (the D2 page passes `data-v-stills` and `data-v-screens` this way). So: change an asset, rebuild,
commit the rebuilt pages with it.

## Everyday jobs

**Mark a Phylax D1 feature as done.** In `site/data/d1.json`, find the item and change its `status` to
`done`, `part`, `next`, `late` or `hw`. Rebuild.

**Add a feature or a category.** Add an object to `items` or `categories` in `d1.json`. The page,
the percentages and the legend follow.

**Add a doc.** Drop `docs/<name>.md` in. It appears in the sidebar and needs a card in the
`resources` list of `d1.json` only if it should be on the Phylax D1 page too. A link to another doc
is written `[text](other-doc.md)` and becomes the page link.

**Change what the D2 tour shows.** Each chapter in `site/pages/d2.html` names a view (`data-view`), the parts
that light (`data-parts`), the label on them (`data-call`), the app on the screen (`data-s`) and the still that
stands in without 3D (`data-still`). The views (where the camera goes, how far the case opens, whether the device
turns over) are `VIEWS` and `MODES` at the top of `js/d2-3d.js`.

**Show a notice on every page.** Set `status.text` in `site.json` (and optionally `link` and
`link_text`; `tone` is `warn` or `ok`). Empty it to hide the bar.

**The simulator is paused.** `d1-sim.html` is a short note and is not linked from the nav; `js/sim.js` and
`sim/phylaxd1-sim.wasm` stay in the repository (`sim/novad1-sim.wasm`, the last build under the old name, stays until the new one is published). To bring it back, restore `scripts: js/sim.js` and the simulator
markup in `site/pages/d1-sim.html` from git history, and put it back in the nav.

**Update the simulator.** `sim/phylaxd1-sim.wasm` is the Phylax D1 package for RPCortex v2 compiled to
WebAssembly. It does not follow the source on its own: after a change to `RPCortex-v2/os/apps/phylaxd1`,
run `os/host/build_sim.sh <this repo>/sim/phylaxd1-sim.wasm` there (it needs `zig`; the script header says how
to get it from pip) and commit the result. The line under the simulator shows the build it came from.

## Writing about the products

The home page, the Phylax D1 page and `docs/novad1-v2.md` describe the current state of the C++ build.
Say only what has run on a board: the v2 page lists what exists, and what has run on a Pico 2 W, separately.

## Statements that must follow the products

The site describes things that live in other repositories. When they change, these pages need to:

- RPCortex (what it is written in, what version is current): the home page and the privacy page.
- Phylax D1 hardware (the C++ build runs on the Pico 2 W; the MicroPython line also supports the ESP32-S3): `d1.json`, the docs and the home page.
  The wiring doc and the board profile in the package repository must agree.
