# With a Flipper Zero

Do you have a Flipper Zero, or files made for one? This is what works on the Phylax D1 today, and how the two compare.

## Your files

| File | From a Flipper to the D1 | From the D1 to a Flipper |
|---|---|---|
| `.sub` (radio) | **Yes.** Raw recordings, and Princeton, CAME, Nice FLO, Holtek, Ansonic and Linear codes. Up to 4 KB. | **Yes**, as raw recordings |
| `.nfc` (cards) | Not yet. There is no app that opens them. | **Yes.** Saved cards are in this format. |
| BadUSB scripts | **Yes**, up to 8 KB | **Yes** |
| `.ir` (TV remotes) | Not yet | Not yet |

Put them in the [right folder](files.md), and they show up in the app. The formats are tested on a computer against known
files. They have not been through a real radio yet. Saving a card from a real reader works, with software newer than 1.9.0.

## Side by side

| | Phylax D1 | Flipper Zero |
|---|---|---|
| **What it is** | A DIY handheld you build from parts | A finished device |
| **Sub-GHz** | With a CC1101. Fixed codes. | Built in |
| **NFC** | With a PN532, which is optional. Reads and saves. | Built in. Reads, writes and emulates. |
| **125 kHz fobs** | No | Built in |
| **Infrared** | Only sees a signal today | Built in. Learns and sends. |
| **Wi-Fi** | Built in | With an add-on |
| **LoRa** | With an SX1276 | With an add-on |
| **GPS** | With a module | With an add-on |
| **iButton** | With a probe. Reads the number. | Built in |
| **BadUSB** | Yes | Yes |
| **Command line** | A full shell, over USB or SSH | Over USB |
| **Battery** | Optional, you add it | Built in, and it lasts much longer |

In short: a Flipper Zero is more complete, and it is ready when you open the box. The Phylax D1 has Wi-Fi on board, costs less to start, and you
know every wire in it.

*Flipper Zero is a trademark of Flipper Devices Inc. Phylax is not affiliated with or endorsed by Flipper Devices.*
