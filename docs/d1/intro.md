# What the Phylax D1 is

The Phylax D1 is a pocket tool for the signals around you: radio remotes, Wi-Fi, Bluetooth
and GPS. You build it yourself, from small ready-made parts around a Raspberry Pi Pico 2 W. It has a
small screen, a knob and two buttons.

It is a DIY handheld you put together, not a product you can order. There is no special circuit board. Every part is
sold by many shops, and the software is free.

{{screens:home|The home screen. Each picture opens a folder of apps.;wifi|Wi-Fi networks nearby.;subghz|The radio app after a capture.}}

These pictures, and the others in the guides, come from the [simulator](https://phylaxlabs.app/d1-sim). It
runs the real software in your browser, with made-up networks and devices. It is the easiest way to look
around before you buy anything.

## What you can do with it

- **Wi-Fi and Bluetooth** are on the Pico 2 W itself. You can scan, join a network, look for a lost
  gadget, or play music to a Bluetooth speaker. No extra parts.
- **Radio parts** add more. A CC1101 records and replays your own remotes. An SX1276 sends short
  messages a long way.
- **Small parts** add the rest: GPS, temperature, a memory card slot, a buzzer, a battery.
- **A card reader** is a choice of its own. A PN532 [reads and saves tap cards](mod-nfc.md).
- **Tools** need nothing at all: two-factor codes, a timer, files, scripts, and a script typist for USB.

You can start with the screen and the knob, and add one part at a time.

## Is it finished?

It works, and it is still growing. The screen and the knob have run on a real board, and so have the Pico's Wi-Fi and Bluetooth. The
add-on parts are written and tested on a computer, and trying each one on a real board comes next. The NFC reader has run on one, with software newer than 1.9.0. Every
page here says which is which. [What works today](status.md) has the full list.

## What you need

- **Money:** {{total:Essentials}} for the first parts, and {{total:Everything else}} with everything. See
  [Parts and prices](bom.md).
- **Tools:** a breadboard and jumper wires. If your parts come with their pins attached, you can do it without
  a soldering iron.
- **A computer** with a USB port, to put the software on.

## How the pieces fit

- The **Pico 2 W** is the small computer in the middle.
- **RPCortex** is its operating system, the way Windows runs a PC. It has its own site,
  [rpc.phylaxlabs.app](https://rpc.phylaxlabs.app).
- The **Phylax D1** is a package for RPCortex, like an app on a phone. One command installs it. Remove it,
  and you have an ordinary RPCortex board again.

## Use it well

Use it for learning, and on things that are yours or that you have permission to test. Radio rules differ
by country. Listening is mostly fine, but sending is regulated, so check which bands you may use
before you send anything.
