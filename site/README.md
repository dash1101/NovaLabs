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
| The Phylax D2's features page (`d2-features.html`) | One entry per card in `site/data/d2_features.json`, see "Add a feature to the D2's features page" |
| The search in the nav | `site/site_search.py` makes `docs/search.json`; `js/search.js` looks through it in the page. More words for a page: `site/data/search.json`; for a guide: `site/data/docs.json`; for a feature: its `words` |
| The brand mark, favicon and profile pictures | There is one mark: the big P with its red spark, "hylax" set smaller, tucked under the spark beside the P's stem, and three red bars under the whole word, light to deep: #fca5a5, #ef4444, #b91c1c. The letters are Bricolage Grotesque 700, outlined and slanted 13 degrees. Its drawing is in `img/brand/profile-v2.svg`, and `site/brand_icons.py` (a Python with playwright) makes everything else from it: `img/brand/lockup-v2.svg`, `lockup-v2-dark.svg` with near-black letters for light grounds, `logo.svg`, `favicon.svg` on a charcoal tile and `img/brand/apple-touch-icon.png`. The nav and the footer both get theirs from `Site.mark()` in `site/build.py`, and the link-preview cards use the lockup. The build stops when a copy, the simulator's included, is not that drawing, or when a page shows the older wordmark |
| Older brand files | `img/brand/wordmark*` has "hylax" beside the P instead of under it, and `wordmark.svg`, `profile.svg` and `profile-circle.svg` are the v1 look. No page uses them, and none may: they are kept only because older promo material names them. The profile pictures in use are `profile-v2*`: square, round, and `profile-v2-circle-preview.png` to see the crop. Everything in them sits inside 84% of the inscribed circle |
| Look and feel | `ds/` (shared with rpc.phylaxlabs.app, see `ds/README.md`) and `phylax.css` |
| The Phylax D2 3D model | `img/d2/model/phylax-d2.glb`, the model the tour turns and takes apart (`js/d2-3d.js`). One command rebuilds it from the case generator's output: `python3 site/d2_model.py --case ../hardware/phylax-d2/case` (`--blender PATH` if Blender is not on the path). The model on the site is the chosen layout's exterior (concept A0C from the layout study) over the case's internals, built with `--concept` and `--concept-gen` as the top of the script shows; once the re-laid-out case generator writes its own output, drop those two options. To drop in a new design, point `--case` at its folder; the files it needs, and how the model is laid out for the page, are listed at the top of the script. Each chapter's parts are found by part number (`FEATURES` in the script), and the build stops if a chapter finds none. three.js is vendored at a pinned version in `js/vendor/three-<version>/` (with the glTF and Draco loaders) by `python3 site/vendor_three.py`; nothing comes from a CDN |
| The Phylax D2 renders | `img/d2/render/`, in AVIF, WebP and JPEG, the light theme's with `-light` before the extension. The case is see-through everywhere: smoked in the dark theme, frosted in the light one. `hero-smoke` opens the home page and the D2 page: a Cycles render of the intro film's scene (`site_stills.py` beside the film), cut to size by `site/d2_pictures.py`. `hero`, `exploded`, `inside` and `underside` stand in for the 3D tour where it cannot run (no WebGL, reduced motion) and while it loads: `site/tour_stills.py` takes them from the page's own 3D model in both themes, so run it when the model or its looks change. `img/og-2.jpg` and `img/d2/og-2.jpg` are the link-preview cards, `site/og.html` and `site/og-d2.html` at 1200 by 630, two pixels per point. `img/d2/film/` holds the first intro film, not on the page until the new one is finished. Anything that shows the D2 carries the FCC notice, word for word, until the device is authorized (47 CFR 2.803(d)(2)(iii)(A)); "Prototype. Not for sale." alone is not enough |
| The light theme's pictures of the D2 | In a page, `<picture data-light-alt="...">` marks a picture that has a light version: the build adds it when all its files are there, and keeps the dark one for both themes when one is missing. The 3D model is one file: `CASE` and `LIGHT` in `js/d2-3d.js` are what each theme does to it. The FCC notice is the same in both themes |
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

**Add a feature to the D2's features page.** Add an entry to a group in `site/data/d2_features.json` (`site/d2_features.py` says what each field
is), and the keys that lead to its picture to `site/d2_feature_scenes.js`, under the same id. Then take the picture and build:

```
<a Python with playwright and Pillow> site/d2_feature_screens.py --only <id>
python3 site/build.py
```

The count, the buttons and the search follow. The build stops when a picture is missing, or when `open`, `press` or `guide` leads nowhere.
`open` is a name of the table `AT` in `d2-sim/d2.js`: only those pages can be opened from an address. With `press` the link is `?try=` and presses that
button. Both are made in RPCortex-v2, `os/apps/phylaxd2/web/d2.js`, never in the copy here. `site/test_d2_open.py` follows every address in a browser and looks where it ends.

After a new `d2-sim/` has come in, run `site/d2_feature_screens.py` without `--only` to take them all again, look at them (`--sheet FILE`), and run it
once with `--newer`: it names what is marked `"newer": true` and is in the simulator now, so that the mark can go. `--sim` takes the pictures from an
export that is not on the site yet. No picture may show how long a battery lasts.

**Is everything the D2 has on its page?** `site/data/d2_coverage.json` names the card for each screen, menu entry, setting, theme, tone, or the
reason why there is none. `python3 site/test_d2_features.py --ui <os/apps/phylaxd2> --software <SOFTWARE.md>` reads the
interface's code and fails for anything that is not in that list (what is only planned is in `site-cards.json` beside `SOFTWARE.md`). Run it when a new `d2-sim/` comes in.

**The D1's features page** works the same way: a card in `site/data/d1_features.json` (`site/d1_features.py` says what each field is), and only for
what the released package does. Its pictures come from a simulator module of that version, which is in this repository's history:

```
git show c4eb777:sim/phylaxd1-sim.wasm > /tmp/d1-1.9.0.wasm
<a Python with playwright> site/d1_features.py --wasm /tmp/d1-1.9.0.wasm <id>
python3 site/test_d1_features.py --rpcortex ../RPCortex-v2        # does every app, part, setting and command have a card?
```

After a new release of the package, go through the cards, put the new number in `"version"`, and take all pictures again.

**The search.** There is one, for the whole site. The other site has its own box for the guides, from `site/shared_guides.py`; here `build.py` puts a
button in its place that opens the search in the nav. Words people type that are on no page go in `site/data/search.json`. A page with `noindex: 1` at its top is not in it. `site/test_search.py` tries it in a browser.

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

**Parts in development.** The picker also shows parts whose software is still being written, so that people can see what they need and if
it fits. Each is an entry in `parts` of `site/data/d1-parts.json` with `"coming": true`. The badge and the sentence are in `coming` at the top of
that file, once for all of them. Such a part never gets a command, a price or "Use another pin", the simulator opens without it, and the pins and
commands of the other parts stay as they are without it.

- `hw` says what the package's table does not have yet: the job, the bus, the I2C addresses in hex and the signals. A wire whose pin is not
  decided is `"?"` in `WIRES`, and `undecided` is how many there are: they are counted, and no number is made up. `not_with` names the parts it cannot be built with,
  because `wants` names the signals whose usual pins it gets in the plan. `includes` is for controls that are another part already.
- A refusal is a sentence with the names of the parts and what would help (`no(code, reason, help)` in `js/d1-build.js`), never only a verdict.
- Write only what the maker's sheet says. No dates and no prices.

**When a part gets its software**, copy the table again after the release (`d1_parts.py --write`), then take the one field `"coming": true` out of its
entry and build. The build asks for it: it stops while the released software drives a part that is still marked, and also when the mark is gone too
early. From then on the job, the pins and the address come from the table, `hw` is not read any more and can go, and the usual check holds the part against the software. If
pins were undecided, the build also stops until `WIRES` names their signals. Look at `not_with` too: it still counts. Then read its words again ("Will show" becomes "Shows"), add a `guide` when there is one, and put its
price into `bom.md`. A new kind of part has its `jobs` entry already.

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

## The D2 on a phone's whole screen

`d2-full/` is the D2 simulator alone, for a phone held like a D2. It is copied as it is, like `d2-sim/`, and is neither linked nor in
the sitemap. It has no copy of the simulator: `full.js` takes the markup and `d2.js` from `d2-sim/` when it is opened, so a newer simulator
needs nothing here. It lays them out, adds the thumbs and a menu, and keeps nothing in the browser: what is chosen stands in the address
(`view=actual|fit|comfort`, `mm=`, `inch=`, `vibration=off`, `sound=on`, `picture=pixels`).

    CHROMIUM=<path> <a Python with playwright> site/test_d2_full.py [--sim DIR]

Run it after a new `d2-sim/` has come in (`--sim` tries one before that). `js/sim-check.js` is what tells a visitor that a simulator cannot
run; `d2-sim/index.html` must load it ahead of `d2.js`, and the build says so when a new copy lacks it.
