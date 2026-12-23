# What works today

This is where the Phylax D1 stands in version 1.9.0, the one `pkg install phylaxd1` gives you. It
runs on RPCortex v2, on a Raspberry Pi Pico 2 W.

"On a board" means it has run on a real Pico 2 W. "On a computer" means the software is written and passes its
tests, but nobody has tried it with the real part wired up yet. It may well work. It may also need a fix.

## The device itself

| What | Has run |
|---|---|
| The screen, the menus and the knob | On a board |
| Starting by itself when the power comes on | On a board |
| Installing and updating over Wi-Fi | On a board |
| Browser simulator, the same software in a web page | Yes. [Open it](https://phylaxlabs.app/d1-sim) |

## Built into the Pico 2 W

| What | Has run |
|---|---|
| [Wi-Fi](phylaxd1-wifi.md): scan and join | On a board from a terminal. The D1's screens for it, on a computer. |
| [LAN](phylaxd1-wifi.md#see-what-is-on-your-network): devices on your network | On a board |
| [Bluetooth](phylaxd1-bluetooth.md): scan for devices | On a board from a terminal. The D1's screens for it, on a computer. |
| Finding a device by its signal, and pinging a phone | On a computer |
| [Wardrive](phylaxd1-wifi.md#map-access-points-with-wardrive): a survey of access points | On a computer |
| [Music](phylaxd1-music.md) to a Bluetooth speaker | On a computer |
| [BadUSB](phylaxd1-badusb.md), started from the D1's screen | On a computer |

## Parts you add

| Part | What it does | Has run |
|---|---|---|
| [CC1101](phylaxd1-mod-subghz.md) | Record, replay and save fixed-code remotes | On a computer |
| [SX1276](phylaxd1-mod-lora.md) | Send and receive short messages | On a computer |
| [PN532](phylaxd1-mod-nfc.md) | Read cards, and save their memory | On a computer |
| [GPS](phylaxd1-mod-gps.md) | Position, waypoints, set the clock | On a computer |
| [microSD](phylaxd1-mod-sd.md) | Open files. It cannot write to the card. | On a computer |
| [DHT11](phylaxd1-mod-dht11.md) | Temperature and humidity | On a computer |
| [Battery](phylaxd1-mod-battery.md) | How full the cell is | On a computer |
| [Buzzer and vibration](phylaxd1-mod-buzzer.md) | An alert you can hear or feel | On a computer |
| [iButton](phylaxd1-mod-ibutton.md) | Read a contact key's number | On a computer |
| [Infrared receiver](phylaxd1-mod-ir.md) | Only sees that a remote was pressed | On a computer |

## Not in this version

- **Learning and sending TV remotes.** The infrared app only tells you that the receiver sees a signal.
- **Encrypted messages and relaying** over LoRa. Messages go out as plain text, straight from one device to
  the other.
- **Saving to a microSD card.** What you record is saved on the board.
- **A phone control panel**, a random network address, and watching for Bluetooth devices in the
  background.
- **125 kHz fobs**, the older kind of building key. No part for them is supported.

Some of these exist in the [older MicroPython build](phylaxd1-v1.md), which is a separate line of software.
The [build progress](https://phylaxlabs.app/d1#progress) on the Phylax D1 page shows what comes next.

## Good to know about the software

- **It is a package, not firmware.** RPCortex checks each download against a fingerprint (SHA-256) before it
  installs it.
- **It runs from the board's flash memory** instead of being copied into RAM. Version 1.7.1 used about 80 KB of
  RAM that way, which leaves room for the radios.
- **It runs in a sandbox.** If a screen goes wrong, it costs you that screen and not the whole device.
