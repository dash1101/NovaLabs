# Phylax

Source for [**phylaxlabs.app**](https://phylaxlabs.app), a hub for the projects [dash](https://github.com/dash1101) has started and finished.

The projects listed there:

- **[RPCortex](https://rpc.phylaxlabs.app)**: an operating system for the Raspberry Pi Pico family. v2 "Vela II" is written in C++ and is in beta; v1.0 "Vela" is the stable MicroPython release. *(source-available)*
- **Phylax D1**: a build-it-yourself cybersecurity and networking multi-tool, built around a Raspberry Pi Pico 2 W. It runs RPCortex as the `phylaxd1` package (formerly `novad1`). *(in development)*
- **ytdl-UI**: a private media downloader at [yt.novalabs.app](https://yt.novalabs.app).

The Phylax D1 documentation is in [`docs/`](docs/) and is rendered on the site: [Phylax D1 on RPCortex v2](docs/novad1-v2.md), the [V1 reference](docs/novad1-v1.md), [wiring](docs/novad1-wiring.md), the [parts list](docs/novad1-bom.md), [radio notes](docs/novad1-radio.md), the [Flipper comparison](docs/novad1-flipper-map.md) and the [D2 concept](docs/novad2.md).

---

## Structure

The site is static and is served from this repository as it stands. The pages are generated from sources in `site/` by `python3 site/build.py`, and the generated files are committed beside them. `site/README.md` describes the everyday jobs: editing a page, marking a Phylax D1 feature as done, adding a doc, showing a notice.

```
site/pages/    one source file per page
site/data/     the content that changes: nav, footer, Phylax D1 progress, screens and links
site/build.py  the generator; it fails on a broken link or an unfilled placeholder
docs/          Phylax D1 and Phylax D2 reference docs (markdown), rendered to docs/*.html
ds/            the design system shared with rpc.phylaxlabs.app (stylesheet and fonts)
nova.css       what only this site needs (the simulator)
js/sim.js      the browser simulator's glass: keys in, panel out
sim/           phylaxd1-sim.wasm, the Phylax D1 C++ package compiled to WebAssembly (a built artifact; novad1-sim.wasm is the last build under the old name, kept until the new one is published)
img/           Phylax D1 screen renders and the social card
```

---

*&copy; 2026 dash1101 (Phylax LLC). All rights reserved.*
