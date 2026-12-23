# Phylax

Source for [**phylaxlabs.app**](https://phylaxlabs.app), a hub for the projects [dash](https://github.com/dash1101) has started and finished.

The projects listed there:

- **[RPCortex](https://rpc.phylaxlabs.app)**: an operating system for small boards such as the Raspberry Pi Pico family.
- **[Phylax D1](https://phylaxlabs.app/d1)**: a build-it-yourself multi-tool for radio, NFC, Wi-Fi and Bluetooth, built around a Raspberry Pi Pico 2 W.
- **[Phylax D2](https://phylaxlabs.app/d2)**: the next device, a prototype. It is not for sale yet.

**Looking for the guides?** Parts, wiring, installing and every feature are at [phylaxlabs.app/docs](https://phylaxlabs.app/docs/).

---

## Structure

The site is static and is served from this repository as it stands. The pages are generated from sources in `site/` by `python3 site/build.py`, and the generated files are committed beside them. `site/README.md` describes the everyday jobs: editing a page, marking a Phylax D1 feature as done, adding a guide, showing a notice.

```
site/pages/    one source file per page
site/data/     the content that changes: nav, footer, Phylax D1 progress, and the order of the guides
site/build.py  the generator; it fails on a broken link or an unfilled placeholder
docs/          the guides (markdown), rendered to docs/*.html and docs/search.json
ds/            the design system shared with rpc.phylaxlabs.app (stylesheet and fonts)
phylax.css     what only this site needs
js/sim.js      the browser simulator's glass: keys in, panel out
sim/           phylaxd1-sim.wasm, the Phylax D1 C++ package compiled to WebAssembly (a built artifact)
img/           Phylax D1 screen renders and the social card
```

---

*&copy; 2026 dash1101. All rights reserved.*
