# What the Phylax D2 is

**Status: in development: designed, not built.** The schematic is done and checked against the datasheets, and an
independent review of it is finished with its fixes applied. The NFC chip is now the ST25R3916,
the same one the Flipper Zero uses. The board is laid out and the case is drawn around it. No prototype has
been built or ordered yet, and parts, size and dates can still change. The planned price is
$165; it is an estimate and can change. [How it compares](https://phylaxlabs.app/compare) with similar devices.

The Phylax D2 is a prototype and is not for sale yet.

{{fcc}}

The Phylax D2 is the next device after the Phylax D1: one purpose-built board in a proper case, with more radios
and better power than the D1. The Phylax D1 is usable today and stays a kit prototype of
off-the-shelf modules, delivered as an RPCortex package; from here on it gets software work. The
[Phylax D2 page](https://phylaxlabs.app/d2) walks through the D2 part by part.

## Why a second device

The D1 runs on a Raspberry Pi Pico 2 W. Some features cannot be met on that hardware within its RAM and pins: **Wi-Fi packet capture**,
**5 GHz**, and **125 kHz emulation**. Rather than compromise the D1, they define the D2.

## Phylax D1 and Phylax D2 compared

| Feature | Phylax D1 | Phylax D2 |
|---|---|---|
| Build | Off-the-shelf modules | One purpose-built board |
| Wi-Fi | 2.4 GHz | 2.4 GHz, plus 5 GHz on the ESP32-C5 |
| Wi-Fi capture (.pcap) | no | yes |
| Sub-GHz | one CC1101, 433 MHz | two CC1101s, 315 to 915 MHz |
| 125 kHz | no | read and emulate |
| GPS | optional add-on | built in |
| Memory | 520 KB of RAM | 520 KB of RAM, plus 8 MB of PSRAM |
| NFC | PN532: read and save | ST25R3916: read, write and emulate |
| Turning the radios off | Wi-Fi and Bluetooth, in software (Incognito) | every radio, with a switch |
| Audio | buzzer | built-in speaker and microphone: voice notes and push-to-talk voice over LoRa (software in development) |
| Both cores | yes (RPCortex v2) | yes |

Both have sub-GHz, NFC, LoRa, Bluetooth and the app system. Infrared on the D1 only sees a signal today.

---

Flipper Zero is a trademark of Flipper Devices Inc. Phylax is not affiliated with or endorsed by Flipper Devices.
