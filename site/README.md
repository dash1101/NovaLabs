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
| A Phylax D1 doc | `docs/<name>.md`; it is rendered to `docs/<name>.html` with a sidebar |
| A Phylax D1 render | `img/d1/render/`: each render in AVIF, WebP and JPEG at a few widths, made from the case model's `preview/photo_*.png`. The numbered dots on the Phylax D1 page and the round crops on the Phylax D2 page are positions in the exploded render, as fractions of its width and height |
| The brand mark, favicon and profile pictures | The mark is a bold italic P (DejaVu Sans Bold, outlined), a red spark and three red stripes, light to deep: #fca5a5, #ef4444, #b91c1c. `logo.svg` (the P mark on transparent), `favicon.svg` (on the dark red tile, #3a0a0f), and `img/brand/`: `wordmark.svg` is the lockup used in the nav, the footer and the link-preview card (the mark's P with "hylax" set beside it in the same face, slant and size, the stripes under the whole word; `wordmark-1200.png` on transparent, `wordmark-on-dark-1600.png` on the page colour); `profile.svg` is the source of the square profile picture (`profile-1080.png`, `profile-400.png`, `apple-touch-icon.png`), `profile-circle.svg` the round one on transparent (`profile-circle-1080.png`, `profile-circle-400.png`); `profile-circle-preview.png` shows the circle crop |
| Brand v2 (proposed, not yet used by the pages) | `img/brand/*-v2*`. The wordmark set in the heading face, Bricolage Grotesque 700 at opsz 96 with -0.02em letter-spacing, outlined so it needs no webfont, and slanted 13 degrees like the v1 mark; the red spark at the P's top right and the three bars under the whole word, slanted with it. `wordmark-v2.svg` is for dark grounds, `wordmark-v2-dark.svg` for light ones. PNGs: `wordmark-v2-1200.png` / `-1600.png` on transparent, `wordmark-v2-on-dark-1200.png` / `-1600.png` on the page colour, `wordmark-v2-dark-1200.png` / `-1600.png`. `profile-v2.svg` is the P of the wordmark with its spark, "hylax" set smaller under the spark and the bars under the whole word, on a near-black charcoal ground (`profile-v2-1080.png`, `-400.png`; round: `profile-v2-circle.svg`, `-circle-1080.png`, `-circle-400.png`; `profile-v2-circle-preview.png` shows the crop). Everything in it sits inside 84% of the inscribed circle |
| Look and feel | `ds/` (shared with rpc.phylaxlabs.app, see `ds/README.md`) and `nova.css` |
| The Phylax D2 renders and film | `img/d2/render/`: renders of the prototype case in AVIF, WebP and JPEG at two widths (the side view is cropped to its two dimensioned views); `img/d2/film/`: the intro film at 720p, muted, with its poster. Both come from the case model in the hardware folder (`case/renders/`, `case/video/`). Anything that shows or sells the D2 carries "Prototype. Not for sale."; the D2 page also carries the FCC notice under the renders, word for word, until the device is authorised |
| The Phylax D2 drawings | `python3 site/d2_art.py`, then rebuild. It writes the tour's device and its screens into `site/pages/d2.html` (the page opens on a render now; the opening drawing is written only if its `d2-hero` markers are put back) from `nd_art.py`, the concept-art source the promo set and rpc.phylaxlabs.app use (`--art` points at its folder; the default is `../hardware/nova-d2/promo`) |

## Links

Pages are linked without `.html` (`d1`, `docs/`, `docs/novad2`), because GitHub Pages serves `d1.html` at `/d1`.
Sources may write `d1.html`; `build.py` shortens every local page link as it writes, and the canonical URLs and
the sitemap use the short form too.

## Everyday jobs

**Mark a Phylax D1 feature as done.** In `site/data/d1.json`, find the item and change its `status` to
`done`, `part`, `next`, `late` or `hw`. Rebuild.

**Add a feature or a category.** Add an object to `items` or `categories` in `d1.json`. The page,
the percentages and the legend follow.

**Add a doc.** Drop `docs/<name>.md` in. It appears in the sidebar and needs a card in the
`resources` list of `d1.json` only if it should be on the Phylax D1 page too. A link to another doc
is written `[text](other-doc.md)` and becomes the page link.

**Show a notice on every page.** Set `status.text` in `site.json` (and optionally `link` and
`link_text`; `tone` is `warn` or `ok`). Empty it to hide the bar.

**The simulator is paused.** `d1-sim.html` is a short note and is not linked from the nav; `js/sim.js` and
`sim/novad1-sim.wasm` stay in the repository. To bring it back, restore `scripts: js/sim.js` and the simulator
markup in `site/pages/d1-sim.html` from git history, and put it back in the nav.

**Update the simulator.** `sim/novad1-sim.wasm` is the Phylax D1 package for RPCortex v2 compiled to
WebAssembly. It does not follow the source on its own: after a change to `RPCortex-v2/os/apps/novad1`,
run `os/host/build_sim.sh <this repo>/sim/novad1-sim.wasm` there (it needs `zig`; the script header says how
to get it from pip) and commit the result. The line under the simulator shows the build it came from.

## Writing about the products

The home page, the Phylax D1 page and `docs/novad1-v2.md` describe the current state of the C++ build.
Say only what has run on a board: the v2 page lists what exists, and what has run on a Pico 2 W, separately.

## Statements that must follow the products

The site describes things that live in other repositories. When they change, these pages need to:

- RPCortex (what it is written in, what version is current): the home page and the privacy page.
- Phylax D1 hardware (the C++ build runs on the Pico 2 W; the MicroPython line also supports the ESP32-S3): `d1.json`, the docs and the home page.
  The wiring doc and the board profile in the package repository must agree.
