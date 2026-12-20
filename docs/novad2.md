# Nova D2

**Status: in development.** The schematic is done and checked, an independent review of it is
under way, and the board layout is next, followed by the first prototype board. Nothing has been
built or ordered yet. Parts, size and dates can still change. The target price is $169 for a first production run of
500; it is an estimate, not a final price.

The Nova D2 is the next Nova device: one purpose-built board in a proper case, with more radios
and better power than the D1. The Nova D1 is mostly finished and stays a kit prototype of
off-the-shelf modules, delivered as an RPCortex package; from here on it gets software work. The
[Nova D2 page](https://novalabs.app/d2) walks through the D2 part by part.

## Why a second device

The D1 runs on a Raspberry Pi Pico 2 W, and its PIO is what makes the RF, IR and LF timing work.
Some features cannot be met on that hardware within its RAM and pins: **Wi-Fi packet capture**,
**5 GHz**, and **125 kHz emulation**. Rather than compromise the D1, they define the D2.

## Two processors

```
   RP2350B (brain)  ── UART ──  ESP32-C5 (radio co-processor)
   UI · PIO · sub-GHz           dual-band Wi-Fi
   IR · 125 kHz · LoRa          scanning and .pcap capture
   apps · storage
```

- **RP2350B** keeps everything the D1 does: PIO, the UI, sub-GHz, IR, 125 kHz, LoRa and the
  apps. It has 16 MB of flash and 8 MB of PSRAM beside it, and an RM2 module for Wi-Fi and
  Bluetooth (the same CYW43439 radio as the Pico 2 W, so RPCortex's network stack carries over).
- **ESP32-C5** is a dedicated radio for looking at networks: dual-band (2.4 and 5 GHz) scanning
  and promiscuous capture. Captures are written to its own flash or the SD card and copied off
  afterwards. It has its own power switch, so software can turn it off and on quickly. The
  `.pcap` writer (`novapcap`) already exists.

## What is on the board

- **Screen:** a 2.4" 240×320 IPS colour panel (Newhaven NHD-2.4-240320AF-CSXP, ST7789 driver)
  on a 40-pin FPC connector, driven over SPI, with a four-channel backlight driver.
- **Sub-GHz:** two CC1101 radios, one for 315/433 MHz and one for 868/915 MHz, each following
  TI's reference design, joined to one antenna by an RF switch.
- **LoRa:** an SX1276 on 433 and 868/915 MHz with its own antenna, so the mesh keeps listening
  during sub-GHz work.
- **NFC:** an ST25R3916, the NFC chip the Flipper Zero uses: reads and emulates NFC-A, B, F and V cards and tags.
- **125 kHz read and emulate:** a front end modelled on the Flipper Zero's, with the RP2350's PIO
  generating the carrier. Emulation works by load modulation: a transistor across the coil
  switches its load in the card's bit pattern (EM4100 is Manchester, about 64 bits), so the reader
  sees a tag. The coil tunes itself by sweeping the carrier. Read range has to be measured on a
  built board.
- **GPS:** a Quectel L86 module with its own patch antenna, with a power switch of its own.
- **Infrared**, **iButton** contact pads, a vibration motor, a buzzer and a small RGB light.
- **Audio (planned):** a small speaker and microphone for push-to-talk voice.
- **Power:** a larger cell than the D1's, USB-C charging that keeps working while the device is
  off, a fuel gauge, and a power button that wakes it from sleep.
- **Controls:** a D-pad with OK, Home and Back, in place of the D1's knob.
- **Radio kill switch:** a slide switch cuts the power to every radio. Software gets a short
  warning to shut each one down, the power goes either way, and software cannot turn the radios
  back on while the switch is off. A light wired to the radio supply shows when they have power.

## Software

The D2 is built on RPCortex v2. v2 has no interpreter, so the custom firmware the D2 once needed
(frozen modules, a MicroPython fork, an architecture label on packages) is not needed. The D2
ships as an RPCortex image built for it, or as RPCortex plus a D2 package; the Nova D1 stays its
own package. RPCortex already schedules tasks on both RP2350 cores, so PIO and radio work can live
on one core while the UI owns the other.

The Nova screens are driven by the D1's knob today. On the D2, up and down take the place of
turning, and left and right are new, so the screens will need to work with both.

## Nova D1 & D2 compared

| Feature | Nova D1 | Nova D2 |
|---|---|---|
| Build | Off-the-shelf modules | One purpose-built board |
| Wi-Fi | 2.4 GHz | 2.4 GHz, plus 5 GHz on the ESP32-C5 |
| Wi-Fi capture (.pcap) | no | yes |
| Sub-GHz | one CC1101, 433 MHz | two CC1101s, 315 to 915 MHz |
| 125 kHz | optional add-on, read only | read and emulate |
| GPS | optional add-on | built in |
| Memory | Pico 2 W | 8 MB PSRAM |
| Radio kill switch | planned, in software | in hardware |
| Both cores | yes (RPCortex v2) | yes |

Both keep sub-GHz, IR, NFC, LoRa, BLE and the app system.

## Nova mesh standard (shared by the D1 & D2)

Nova devices share a compact LoRa mesh (`novamesh`): addressed packets, a TTL hop limit,
managed-flood relay and `(src,id)` dedup, with AES-128 payload encryption (`novacrypt`). Two
explicit modes formalise it:

- **Open broadcast**: unencrypted, plaintext to any nearby Nova device. (Works today as the no-key
  path; needs to be an explicit choice.)
- **Encrypted channels**: named channels with pre-shared keys, Meshtastic-style.

True Meshtastic interop (real Meshtastic hardware) requires their LoRa PHY parameters, protobuf
payloads and AES-256-CTR channel keys: a stretch goal for later. The Nova standard is compatible in
spirit, not on the wire.

## Roadmap

1. Schematic, checked against the datasheets. **Done.**
2. An independent review of the schematic. **In progress.**
3. Board layout and routing. **Next.**
4. The first prototype board, built and brought up on the bench.
5. The ESP32-C5 capture firmware, then the D2 package on RPCortex v2, then 125 kHz emulation.

The D1 keeps getting software work alongside.

**Concept: a shared library.** A community repository of scripts and codes that a Nova device
can browse and download from its own menus. Someone records the remote layout for their Samsung TV
and uploads it, and anyone with the same TV picks it from a list. The same would work for sub-GHz
codes for the CC1101, wardriving profiles, infrared sets and BadUSB scripts. This is an idea, not
a plan with a date.
