# Inside the Phylax D2

The D2 is designed and not built yet, so parts can still change.

{{fcc}}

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

---

Flipper Zero is a trademark of Flipper Devices Inc. Phylax is not affiliated with or endorsed by Flipper Devices.
