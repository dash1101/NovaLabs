# Phylax D1 on RPCortex v2

Phylax D1 is a package for RPCortex v2 "Vela II", the C++ rewrite of the operating system. It is not
firmware: install the OS on a Raspberry Pi Pico 2 W, install the package, and the device has a
screen, an app system and the radio tools. Remove the package and it is an ordinary RPCortex
board again.

The Phylax D1 is a DIY kit: off-the-shelf modules wired on a breadboard or in a printed case, with no
custom board. Its hardware is settled, so from here on the work is software. The next device, the
[Phylax D2](phylaxd2.md), is designed but not built yet.

This page covers the C++ build, which is where development is now. The MicroPython build for RPCortex
v1 is tracked in the [V1 reference](phylaxd1-v1.md).

## Install

On a Pico 2 W running RPCortex v2 (see [Get RPCortex](https://rpc.phylaxlabs.app/get)):

```
pkg update
pkg install phylaxd1
phylaxd1 service start
```

The commands `phylaxd1` and `d1` appear once it is installed, and `novad1`, its old name, still
works. `phylaxd1 service start` and `stop` control the GUI, which runs in the background, and
`sudo phylaxd1 setup` makes it start every time the board turns on. The 2.42" SSD1309 is the screen it
expects; `phylaxd1 display` switches to an SSD1306 or an SH1106, and `phylaxd1 pins` shows and changes
the pins.

To upgrade, run `pkg update` first (the install compares against the cached package index), then:

```
phylaxd1 service stop
pkg install phylaxd1
phylaxd1 service start
```

The current version needs RPCortex v2.0.1217-rc2.1 or newer, so run `sudo update online` first on an older
one. A board that has the package under its old name, `novad1`, is then moved to `phylaxd1` by
`pkg upgrade`, and keeps its settings and saved files.

`phylaxd1 shot` prints the screen that is currently on the display as text, which is also how the
screens are checked without a panel attached.

## How it runs

- **From a flash slot.** A package built position-independent executes from a reserved 256 KB slot in
  flash instead of being copied into RAM. On a Pico 2 W, Phylax D1 1.7.1 runs from it with about 80 KB
  resident, which leaves the heap free for the radios and the network. The Pico 2 W and Pico 2 have
  the slot; the RP2040 boards do not, so Phylax D1 targets the RP2350 boards.
- **In a sandbox.** On RP2350 a package runs unprivileged with the memory protection unit limiting
  what it can touch, so a bad screen costs a command and not the device.
- **On both cores.** The OS schedules tasks on both cores; the GUI and the input reader are separate
  tasks you can see with `ps`.
- **A package, so it updates like one.** `pkg update` and `pkg install` bring a new version over the
  air, checked against a SHA-256 before anything is written.

## What exists

The GUI and its app system, the app store, and the Wi-Fi, Bluetooth, radio (sub-GHz, LoRa, NFC),
sensor, file, task, settings and USB (including BadUSB) screens are written, ported file by file from
the MicroPython build so the two stay comparable. The pure logic is covered by host tests, and every screen is rendered as
text on the host and fails the test run if it draws nothing.

## What has run on a board

The package has run on a bare Pico 2 W, drawing its screens into a framebuffer, and from Phylax D1
1.8.0 it has driven the screen and the knob on a board running v2, from its flash slot and started as a
service. The current version is 1.9.0, which is where the package took the name `phylaxd1`.

The radio and sensor modules have **not** been wired to a board running v2 yet. Every module therefore
starts at "written and host-tested" and moves to "confirmed on hardware" as it is brought up. The
[V1 reference](phylaxd1-v1.md) shows what has been confirmed on the MicroPython build, which is the same
hardware and the same screens.

## Not there yet

- **Infrared** only tells you that the receiver sees a signal. Learning, decoding and sending remotes is
  the next port from the MicroPython build.
- **LoRa mesh** with encrypted messages. Today there is a link test and plain short messages.
- **The phone control panel** and MAC address randomization.
- **Writing to a microSD card.** Cards are read-only in RPCortex v2, so captures and dumps are saved in
  the board's own flash, under `/nova/codes`.

## Hardware

The reference board is the Raspberry Pi Pico 2 W; the pin map, the parts and their prices are in
[Wiring](phylaxd1-wiring.md) and [Parts & prices](phylaxd1-bom.md). The browser simulator is this C++
build compiled to WebAssembly, so it draws the same screens the device does. It is offline for now
while the Phylax D1 & Phylax D2 software changes, and comes back once that settles.
