# Working on phylaxlabs.app

The site is static and is served from this repository as it stands, so **a push to `main` is a
deployment**. Pages are generated from sources in `site/`; the generated `.html` files are committed
next to them.

```
python3 site/build.py            # rebuild the site into the repository root
python3 site/build.py --check    # build to a scratch folder and only check links
python3 site/build.py --out DIR --status "Draft preview"   # a complete copy for a preview
python3 site/test_md.py          # the markdown converter's tests
python3 site/shared_guides.py --check   # are the guides copied between the two sites up to date?
```

A build fails on a broken link, a missing anchor, or a `{{placeholder}}` left unfilled.

## Where things live

| To change | Edit |
|---|---|
| Wording on the home, Phylax D1, Phylax D2, simulator, contact or privacy page | `site/pages/<page>.html` (the front matter at the top sets the title, description and which nav item is lit) |
| The Phylax D1 build progress, and the guides shown on its page | `site/data/d1.json` |
| The nav, the footer, the one-line status bar | `site/data/site.json` |
| The ways to give on the donate page | `site/data/donate.json`: put the page's address in `url` and its button appears; without one the card says "Opening soon" |
| A Phylax D1 or D2 guide | `docs/<section>/<name>.md`, rendered beside it |
| An RPCortex guide | not here: `site/docs/` in RPCortex-site, see "Guides on both sites" |
| The order, the groups, the names and the descriptions of the guides, and the words people search for | `site/data/docs.json` |
| Wires, the Pico 2 W picture, status lines in a guide | `site/docs_parts.py`. The GPIO numbers come from the generated table in `docs/d1/wiring.md` |
| The small screens | `python3 site/d1_screens.py` (a Python with playwright) takes the Phylax D1 page's from the simulator into `img/d1/sim/`; with `--guides` and the module of the version they are about, the guides' |
| The part picker (`d1-parts.html`) | words: `site/data/d1-parts.json`; rules and address: `js/d1-build.js`, which the simulator uses too; page: `js/d1-parts.js`; looks: `css/d1-parts.css`. Pins, parts and prices are never typed there, see "The part picker" |
| A Phylax D1 render | `img/d1/render/`: each render in AVIF, WebP and JPEG at a few widths, made from the case model's `preview/photo_*.png`. The numbered dots on the Phylax D1 page and the round crops on the Phylax D2 page are positions in the exploded render, as fractions of its width and height |
| The brand mark, favicon and profile pictures | Brand v2. The wordmark is "Phylax" in the heading face, Bricolage Grotesque 700, outlined and slanted 13 degrees, a red spark at the P and three red bars under the whole word, light to deep: #fca5a5, #ef4444, #b91c1c. The nav carries the lockup, `img/brand/lockup-v2.svg` (`lockup-v2-dark.svg`, with near-black letters, in the light theme): the profile picture without its ground (the big P with its spark, "hylax" set smaller under the spark beside the P's stem, the bars under the whole word). The footer and the site-wide link-preview card (`site/og.html`, rendered to `img/og.png` at 1200 by 630) carry the wordmark, `img/brand/wordmark-v2.svg`. The icons are the lockup too: `logo.svg` on transparent, `favicon.svg` on a near-black charcoal tile, `img/brand/apple-touch-icon.png` (180 px, the profile picture itself). `site/brand_icons.py` (run with a Python that has playwright) makes the lockup and the three icons from `profile-v2.svg`. The v1 files (`wordmark.svg`, `profile.svg`, `profile-circle.svg` and their PNGs, the bold italic DejaVu Sans P) stay in `img/brand/` for now |
| Brand v2 files | `img/brand/*-v2*`. The wordmark set in the heading face, Bricolage Grotesque 700 at opsz 96 with -0.02em letter-spacing, outlined so it needs no webfont, and slanted 13 degrees like the v1 mark; the red spark at the P's top right and the three bars under the whole word, slanted with it. `wordmark-v2.svg` is for dark grounds, `wordmark-v2-dark.svg` for light ones. PNGs: `wordmark-v2-1200.png` / `-1600.png` on transparent, `wordmark-v2-on-dark-1200.png` / `-1600.png` on the page colour, `wordmark-v2-dark-1200.png` / `-1600.png`. `profile-v2.svg` is the P of the wordmark with its spark, "hylax" set smaller under the spark and the bars under the whole word, on a near-black charcoal ground (`profile-v2-1080.png`, `-400.png`; round: `profile-v2-circle.svg`, `-circle-1080.png`, `-circle-400.png`; `profile-v2-circle-preview.png` shows the crop). Everything in it sits inside 84% of the inscribed circle |
| Look and feel | `ds/` (shared with rpc.phylaxlabs.app, see `ds/README.md`) and `phylax.css` |
| The Phylax D2 3D model | `img/d2/model/phylax-d2.glb`, the model the tour turns and takes apart (`js/d2-3d.js`). One command rebuilds it from the case generator's output: `python3 site/d2_model.py --case ../hardware/phylax-d2/case` (`--blender PATH` if Blender is not on the path). The model on the site is the chosen layout's exterior (concept A0C from the layout study) over the case's internals, built with `--concept` and `--concept-gen` as the top of the script shows; once the re-laid-out case generator writes its own output, drop those two options. To drop in a new design, point `--case` at its folder; the files it needs, and how the model is laid out for the page, are listed at the top of the script. Each chapter's parts are found by part number (`FEATURES` in the script), and the build stops if a chapter finds none. three.js is vendored at a pinned version in `js/vendor/three-<version>/` (with the glTF and Draco loaders) by `python3 site/vendor_three.py`; nothing comes from a CDN |
| The Phylax D2 renders | `img/d2/render/`: still renders of the same model in AVIF, WebP and JPEG at two widths, on the page's near-black ground (Cycles, AgX with the Punchy look), in the intro film's look (`--look`, see the script's docstring: matte black case, metallic red controls, two folding antennas): `antennas` opens the home page (a still from the intro film's scene), `hero` opens the D2 page, and `hero`, `exploded`, `inside` and `underside` stand in for the 3D tour where it cannot run (no WebGL, reduced motion). `python3 site/d2_model.py --stills` renders them (`--gpu "CMD"` and `--gpu-setup FILE` to render on a GPU). `img/d2/og.png` is the D2 page's link-preview card, `site/og-d2.html` rendered at 1200 by 630. `img/d2/film/` holds the first intro film, not on the page until the new one is finished. Anything that shows the D2 carries the FCC notice, word for word, until the device is authorized (47 CFR 2.803(d)(2)(iii)(A)); "Prototype. Not for sale." alone is not enough |
| The light theme's pictures of the D2 | The same names with `-light` before the extension. `site/light_pictures.py RENDERS` makes the ones for the home page, the top of the D2 page and the simulator's body from a folder of renders on a light ground; `site/light_stills.py` takes the tour's stills from the 3D model in its light dress. In a page, `<picture data-light-alt="...">` marks a picture that has a light version: the build adds it when all its files are there, and keeps the dark one for both themes when one is missing. The 3D model is one file; `LIGHT` and `FROST` in `js/d2-3d.js` are its light materials. The FCC notice is the same in both themes |
| The Phylax D2 screens in the tour | They are the interface itself. `js/d2-live.js` holds a scene for each (`data-s` on a chapter names one, or several in the order they come): which keys lead there, and what then goes on. The 3D model's screen plays them, running `d2-sim/d2-sim.wasm` in a worker, on machines with room for it. `site/d2_screens.py` (a Python with playwright and Pillow) takes the still of each into `img/d2/screens/`, and the home screen into the 3D model. **Run it whenever `d2-sim/` changes**: it takes half a minute, and names every scene that no longer finds its app |
| The icons on the Phylax D2 summary tiles | `python3 site/d2_art.py`, then rebuild. The tile and most glyphs come from `nd_art.py` (`--art` points at its folder; the default is `../hardware/phylax-d2/promo`). A tile's `data-s` picks the screen its chapter opens with |

## Guides on both sites

phylaxlabs.app and rpc.phylaxlabs.app show the same guides, each in its own look. Every guide has one home, where it is edited:
Phylax D1 and D2 in phylax-site, RPCortex in RPCortex-site. The other site has a copy in `site/shared/` and `img/shared/`.
**Never edit those two folders**: the next copy replaces them.

After changing a guide here, or its place in the menu, with the other repository beside this one:

```
python3 site/build.py                    # this site
python3 site/shared_guides.py            # copy these guides to the other site, and rebuild it
python3 site/shared_guides.py --check    # is anything out of date, in either direction? (exit 1 if so)
```

Another place for the other repository goes at the end: `python3 site/shared_guides.py ../some/RPCortex-site`. Commit both
repositories, and publish this one first: the copies name the pages here as their originals. `build.py` prints a line when it
finds the other site's copy out of date.

The copy is finished HTML, one file per guide, with the menu as JSON beside it. That way a site builds from its own repository
alone and does not need the other one's building blocks (command cards, wiring tables), and a change is easy to read in a
diff. Addresses in it are written `guide:d1/wifi`, `site:` or `pic:`, and `site/shared_guides.py` turns them into links that stay
on the site being read. That file also makes the menu, the pages, the front page and the search index of all sections.
It and `js/docs.js` are the same in both repositories, and the check says when they differ. The styles of the pieces are in
`phylax.css` and in `css/docs.css` there: a new kind of piece needs its style in both.

A copied page has the original as its canonical address and is not in this site's sitemap. The front page of the guides
(`docs/`) is `front` in `site/data/docs.json`. The FCC notice of the D2 section is copied with it, and the build stops
if a D2 guide or the front page lacks it.

## Links

Pages are linked without `.html` (`d1`, `docs/`, `docs/d1/wifi`), because GitHub Pages serves `d1.html` at `/d1`.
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

**Add a guide.** Write `docs/<section>/<name>.md` (`d1` or `d2`), starting with a `# Title`, and add it to a group of that
section in `site/data/docs.json` (the build stops if the two do not match). The side menu, the front page, previous and next, the
list of headings and the search follow from that. A link to another guide is written
`[text](other-guide.md)`, `[text](other-guide.md#heading)`, or `[text](../d2/other-guide.md)` for another section, also the RPCortex one:
`[text](../rpcortex/terminal.md)`. The first page of a section is `[text](../rpcortex/)`.

A line of its own such as `{{wires:cc1101}}`, `{{status:desk}}` or `{{screens:ble|A caption}}` puts in a piece from
`site/docs_parts.py`; the top of that file lists them. When a part has run on a real board, change its status line,
`docs/d1/status.md` and `docs/d1/modules.md`.

**Rename or remove a guide.** Add its old address to `redirects` in `site.json`. The build checks that every old
address forwards to a page that exists.

**The pin maps.** The block between the GENERATED markers in `docs/d1/wiring.md` is written by
`repo/tools/phylaxd1/gen_wiring.py` in RPCortex-repo, which looks for the file at that path. Keep both.

**Change what the D2 tour shows.** Each chapter in `site/pages/d2.html` names a view (`data-view`), the parts
that light (`data-parts`), the label on them (`data-call`), the app on the screen (`data-s`) and the still that
stands in without 3D (`data-still`). The views (where the camera goes, how far the case opens, whether the device
turns over) are `VIEWS` and `MODES` at the top of `js/d2-3d.js`.

**Prices.** They are in the lists of `docs/d1/bom.md` and nowhere else. `{{total:Recommended}}` in a page or a guide is the sum of
the lists down to that heading, `{{unpriced}}` names the parts without a price and `{{prices_when}}` is the month they are from
(`fill_prices` in `site/d1_parts.py`).

**The part picker.** `site/d1_parts.py` puts its data together from the pin tables, the price list, the guides and a copy of the
package's own table of parts, and its first lines say what comes from where. After a new release of the Phylax D1 package, with
RPCortex-v2 and RPCortex-repo beside this repository:

```
python3 site/d1_parts.py            # has anything changed in the software? (exit 1 if so)
python3 site/d1_parts.py --write    # copy the table again, then read the difference
python3 site/test_d1_parts.py       # every combination through the picker's rules (a Python with playwright)
python3 site/test_d1_builds.py      # from the picker to the simulator and back, in Chromium and Firefox
```

"Try this build" opens `d1-sim.html` with the same address as the picker's own, `#board=...&parts=...&pins=...`. The simulator tells
the module (`sim_fit` in `os/host/sim_wasm.cpp` of RPCortex-v2) which parts there are, and the software leaves out the rest by its own
rules. An address that names something unknown, or a build that cannot work, gives the full build and says so.

The D-pad is offered before its package is out. `dpad_next` in `site/data/d1-parts.json` is the one sentence that says so: the picker,
the guides (`{{dpad_next}}`) and the simulator all take it from there. When the package is released: run `d1_parts.py --write` with `--released-ref`
and `--parts-ref` naming the released commit, set `dpad_next` to `""`, take `"next": true` out of the D-pad's entry, put the new number in
`"version"` there, and build. The rules change by themselves then: from that version on the software can be told which parts are
missing, so their pins are free in every build. The D-pad's pins are in `docs/d1/wiring.md`, in a table of their own.

The card reader is optional: no set but "One of everything" has it, and `bom.md` lists it under "Everything else". Another reader is one
more entry in `parts` of `site/data/d1-parts.json`, once the package's table has a driver for it and `WIRES` has its wires. Give it a `pick`
(the word on its button) and a `buy` of its own with a price, as the 1.3 inch screen has, so that the totals do not count two readers. The
picker then offers a choice between them. `{{status:newer}}` in `mod-nfc.md` says that the results are from software nobody can install yet:
when that version is released, make it `board`, and change the same words in `intro.md`, `modules.md`, `status.md`, `flipper-map.md`,
`site/pages/d1.html`, `site/pages/d1-parts.html` and `site/data/d1.json` (look for "newer").

`--rpcortex`, `--packages`, `--parts-ref` and `--released-ref` name other places and branches. A new part also needs its words in
`site/data/d1-parts.json` and its wires in `WIRES`; the build stops until it has them. A page of its own style names it with
`styles:` at the top of the page.

**Show a notice on every page.** Set `status.text` in `site.json` (and optionally `link` and
`link_text`; `tone` is `warn` or `ok`). Empty it to hide the bar.

**Update the simulator.** `sim/phylaxd1-sim.wasm` is the Phylax D1 package for RPCortex v2 compiled to
WebAssembly. It does not follow the source on its own: after a change to `RPCortex-v2/os/apps/phylaxd1`,
run `os/host/build_sim.sh <this repo>/sim/phylaxd1-sim.wasm` there (it needs `zig`; the script header says how
to get it from pip) and commit the result. Then take the Phylax D1 page's screens again with
`python3 site/d1_screens.py`. The line under the simulator shows the build it came from. When that build is newer
than what `pkg install phylaxd1` gives, the page has to say so, because the guides are about the one people have.
The shell on the page is a picture with a button over every button in it: `site/d1_shell.py` makes the pictures
from the shell's renders and writes the places into `phylax.css`, and its `--check` says whether they still agree.
`js/sim.js` passes keys in and draws the screen; the page itself is `site/pages/d1-sim.html`, and the small screens
on the Phylax D1 page are `img/d1/sim/`, 512 by 256 pictures of the simulator's own screen.

## Writing about the products

The home page, the Phylax D1 page and `docs/d1/status.md` describe the current state of the C++ build. The guides
describe the released version, the one `pkg install phylaxd1` gives, and nothing newer. Say plainly what has run on a
board and what has not. Names of buttons and rows are written as the device shows them, in bold.

## Statements that must follow the products

The site describes things that live in other repositories. When they change, these pages need to:

- RPCortex (what it is written in, what version is current): the home page and the privacy page.
- Phylax D1 hardware (the C++ build runs on the Pico 2 W; the MicroPython line also supports the ESP32-S3): `d1.json`, the docs and the home page.
  The wiring doc and the board profile in the package repository must agree.
