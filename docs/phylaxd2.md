# Phylax D2 notes

**Status: in development: designed, not built.** The schematic is done and checked against the datasheets, and an
independent review of it is finished with its fixes applied. The NFC chip is now the ST25R3916,
the same one the Flipper Zero uses. The board is laid out and the case is drawn around it. No prototype has
been built or ordered yet, and parts, size and dates can still change. The planned price is
$159; it is an estimate and can change. [How it compares](https://phylaxlabs.app/compare) with similar devices.

The Phylax D2 is a prototype and is not for sale yet.

{{fcc}}

The Phylax D2 is the next device after the Phylax D1: one purpose-built board in a proper case, with more radios
and better power than the D1. The Phylax D1 is usable today and stays a kit prototype of
off-the-shelf modules, delivered as an RPCortex package; from here on it gets software work. The
[Phylax D2 page](https://phylaxlabs.app/d2) walks through the D2 part by part.

## Why a second device

The D1 runs on a Raspberry Pi Pico 2 W. Some features cannot be met on that hardware within its RAM and pins: **Wi-Fi packet capture**,
**5 GHz**, and **125 kHz emulation**. Rather than compromise the D1, they define the D2.

## Two processors

```
   RP2350B (brain)  ── UART ──  ESP32-C5 (radio co-processor)
   UI · PIO · sub-GHz           dual-band Wi-Fi
   IR · 125 kHz · LoRa          scanning and .pcap capture
   apps · storage
```

- **RP2350B** runs the device: the screens, sub-GHz, infrared, 125 kHz, LoRa and the
  apps. PIO is a part of this chip that handles exact signal timing in hardware. It has 16 MB of flash and 8 MB of PSRAM beside it, and an RM2 module for Wi-Fi and
  Bluetooth (the same CYW43439 radio as the Pico 2 W, so RPCortex's network stack carries over).
- **ESP32-C5** is a dedicated radio for looking at networks: dual-band (2.4 and 5 GHz) scanning
  and promiscuous capture. Captures are written to its own flash or the SD card and copied off
  afterwards. It has its own power switch, so software can turn it off and on quickly. The
  code that writes the `.pcap` files already exists.

## What is on the board

- **Screen:** a 2.4" 240×320 IPS color panel (Newhaven NHD-2.4-240320AF-CSXP, ST7789 driver)
  on a 40-pin FPC connector, driven over SPI, with a four-channel backlight driver.
- **Sub-GHz:** two CC1101 radios, one for 315/433 MHz and one for 868/915 MHz, each following
  TI's reference design, joined to one antenna by an RF switch.
- **LoRa:** an SX1276 on 868/915 MHz (915 MHz in the US) with its own antenna, so the mesh keeps listening
  during sub-GHz work.
- **NFC:** an ST25R3916, the same NFC chip as the Flipper Zero. It reads, writes and emulates
  NFC-A, B, F and V cards and tags, ISO 15693 included, with its antenna inside the back of the
  case. It replaced the PN532 from earlier drafts.
- **125 kHz read and emulate:** a front end modeled on the Flipper Zero's, with the RP2350's PIO
  generating the carrier. Emulation works by load modulation: a transistor across the coil
  switches its load in the card's bit pattern (EM4100 is Manchester, about 64 bits), so the reader
  sees a tag. The coil tunes itself by sweeping the carrier. Read range has to be measured on a
  built board.
- **GPS:** a Quectel L86 module with its own patch antenna, with a power switch of its own.
- **Infrared**, **iButton** contact pads, a vibration motor, a buzzer and a small RGB light.
- **Audio:** a built-in speaker and microphone, for voice notes in Messages and push-to-talk
  voice over LoRa (software in development). The radio kill switch also physically disconnects
  the microphone.
- **Power:** a cell of about 1,900 mAh, nearly twice the D1's, with USB-C charging that keeps working while the
  device is off, a fuel gauge, and a power button that wakes it from sleep. Estimated from
  datasheet figures, not measured: about 19 hours in the menus at a comfortable brightness.
- **Controls:** a D-pad with OK, Home and Back, in place of the D1's knob.
- **Radio kill switch:** a slide switch cuts the power to every radio. Software gets a short
  warning to shut each one down, the power goes either way, and software cannot turn the radios
  back on while the switch is off. It also physically disconnects the microphone. The switch position is read by software too, so the RGB status
  light can show the radios as off.

## Software

The D2 is built on RPCortex v2. v2 has no interpreter, so the custom firmware the D2 once needed
(frozen modules, a MicroPython fork, an architecture label on packages) is not needed. The D2
ships as an RPCortex image built for it, or as RPCortex plus a D2 package; the Phylax D1 stays its
own package. RPCortex already schedules tasks on both RP2350 cores, so PIO and radio work can live
on one core while the UI owns the other.

- **Apps:** apps come from the RPCortex package repository and install on the device itself or
  from RPCortex Studio on a computer.
- **Flipper Zero files:** the goal is for the D2 to read Flipper's `.sub`, `.ir` and `.nfc` files
  and its BadUSB scripts, so existing captures and scripts work without converting them.
- **Communication:** Wi-Fi and Bluetooth through the RM2, and one Messages app over LoRa (in
  development): text and voice messages (hold to record; the other D2 plays it through its
  built-in speaker), a push-to-talk walkie-talkie mode, encrypted private chats and groups, and
  open public rooms. No cell signal or internet needed; range depends on terrain. See the mesh
  section below.

The D1 screens are driven by the D1's knob today. On the D2, up and down take the place of
turning, and left and right are new, so the screens will need to work with both.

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

## The Phylax mesh

A mesh is a group of radios that pass each other's messages on, so that a message reaches further than one radio can. The Phylax
mesh gives each packet an address and a limit on how often it is passed on, ignores copies, and encrypts the text with AES-128. It exists in the
D1's [older MicroPython build](phylaxd1-v1.md) and is meant to work the same on both devices. It is planned to work in two ways:

- **Open broadcast**: plain text to any Phylax device nearby.
- **Encrypted channels**: named channels with a key that everybody in the channel shares.

Planned for the D2 on top of that (software, not built yet):

- **Private chats and groups:** each contact has an identity key, swapped by an NFC tap or a QR
  code on the screen. Messages are end-to-end encrypted, and no fixed ID is sent in the clear.
  A private group shares a key that is handed to each member over their own encrypted link, and
  changes when someone leaves. An identity can be reset, which makes a new key.
- **Public rooms:** open channels anyone nearby can read, for local groups.
- **Push-to-talk voice:** Codec2 at about 1,200 bit/s, half duplex, at a fast LoRa setting, with
  a "call" that rings the other device until it is answered or times out.

Radio rules still apply: transmissions can be direction-found, encryption is not allowed on
amateur bands, and the EU 868 MHz duty-cycle limits and US 915 MHz dwell rules hold.

True Meshtastic interop (real Meshtastic hardware) requires their LoRa PHY parameters, protobuf
payloads and AES-256-CTR channel keys: a stretch goal for later. The Phylax standard is compatible in
spirit, not on the wire.

## Roadmap

1. Schematic, checked against the datasheets. **Done.**
2. An independent review of the schematic, with its fixes applied. **Done.**
3. NFC moved to the ST25R3916. **Done.**
4. Board layout and routing, and a case drawn around the board. **Done.**
5. The first prototype board, built and brought up on the bench.
6. The ESP32-C5 capture firmware, then the D2 package on RPCortex v2, then 125 kHz emulation.

The D1 keeps getting software work alongside.

**Concept: a shared library.** A community repository of scripts and codes that a Phylax device
can browse and download from its own menus. Someone records the remote layout for their Samsung TV
and uploads it, and anyone with the same TV picks it from a list. The same would work for sub-GHz
codes for the CC1101, wardriving profiles, infrared sets and BadUSB scripts. This is an idea, not
a plan with a date.

---

Flipper Zero is a trademark of Flipper Devices Inc. Phylax is not affiliated with or endorsed by Flipper Devices.
