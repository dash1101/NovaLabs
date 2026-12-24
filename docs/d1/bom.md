# Parts and prices

You can start with the essentials and add the rest later. The software is the same either way. A
part that is not there is simply marked as missing.

| Build | What you get | Rough cost |
|---|---|---|
| **Essentials** | The screen, the knob, Wi-Fi, Bluetooth and all the tools | **{{total:Essentials}}** |
| **Recommended** | Adds the sub-GHz radio and LoRa | **{{total:Recommended}}** |
| **Everything** | Adds an NFC reader, GPS, sensors, a memory card slot, a battery and more | **{{total:Everything else}}** |

Each line includes the ones above it, and adds up the prices in the lists below. These parts have no price here and
are not counted: {{unpriced}}.

These prices are a guide, gathered in July 2026, in US dollars, before shipping and tax. The small modules are
sold by hundreds of shops and prices vary a lot. AliExpress or eBay is often a third of the price of a hobby
shop, with a wait of 2 to 4 weeks.

Not sure yet? The [simulator](https://phylaxlabs.app/d1-sim) is free. And the
[part picker](https://phylaxlabs.app/d1-parts) adds up the parts you choose and shows where each wire goes.

## Essentials

You need all of these.

| Part | What it is for | Price | Where |
|---|---|---|---|
| **Raspberry Pi Pico 2 W** | The computer in the middle, with Wi-Fi and Bluetooth | $6 to $7 | [Raspberry Pi](https://www.raspberrypi.com/news/raspberry-pi-pico-2-w-on-sale-now/) · [PiShop](https://www.pishop.us/product/raspberry-pi-pico-2-w/) · [Pimoroni](https://shop.pimoroni.com/en-us/products/raspberry-pi-pico-2-w) · [Seeed](https://www.seeedstudio.com/Raspberry-Pi-Pico-2-W-p-6244.html) |
| **2.42 inch OLED**, 128 x 64, SSD1309, **I2C** | The [screen](mod-screen.md) | $8 to $12 | Search `2.42 inch OLED SSD1309 I2C` |
| **EC11 rotary encoder** with a push switch | The [knob](mod-knob.md) | $1 to $2 | Search `EC11 rotary encoder module` |
| **2 push buttons** | Back and Home | under $1 | Any electronics kit |
| **Breadboard and jumper wires** | Joining it all up | $3 to $8 | Any starter kit |

A **D-pad** can take the place of the knob: five push buttons, or one 5-way navigation switch module (search
`5-way navigation switch module`), about $1 to $2 in December 2026.

{{dpad_next}}

Buy the Pico with its header pins already soldered (often called "WH" or "with headers") if you don't want to
solder.

## Recommended

The radios. Add them one at a time, in any order.

| Part | What it is for | Price | Where |
|---|---|---|---|
| **CC1101 module** for your band | [Recording and replaying remotes](mod-subghz.md) | $2 to $5 | Search `CC1101 433MHz module` |
| **SX1276 LoRa module** for your band | [Long-range messages](mod-lora.md). You need two devices. | $5 to $7 | Search `SX1276 LoRa module 915MHz` |
| **2 antennas**, matched to your bands | One for each radio. **Not optional.** | $2 to $5 | Search `433MHz SMA antenna` |

> **Buy the antennas with the radios.** Sending without an antenna can damage the radio.

### Which band to buy

A radio module and its antenna are made for one band. Buy both for the same one.

- **433 MHz** is common in Europe and most of Asia. Many cheap remotes and sensors use it.
- **868 MHz** is used in Europe.
- **915 MHz** is the license-free band in North America. In the US, choose it for LoRa messages, because
  433 MHz is mostly limited to short control signals there.

The popular LoRa module **Ra-02 only covers 410 to 525 MHz**. It is right for 433 MHz and does not work on
868 or 915 MHz.

### An NFC reader, if you want one

Reading tap cards takes one more part, so it is a choice of its own and not in the recommended list. The Phylax D1
works with the **PN532**, which is in the next list. [NFC reader](mod-nfc.md) says what it can do and what it cannot, so read that first.

## Everything else

Pick what you like.

| Part | What it is for | Price | Where |
|---|---|---|---|
| **PN532 NFC module** | [Reading tap cards](mod-nfc.md) | $3 to $6 | Search `PN532 NFC module V3` |
| **NEO-M8N GPS module**, or the cheaper NEO-6M | [Position and time](mod-gps.md) | $8 to $10 | Search `NEO-M8N GPS module` |
| **microSD module** (SPI) and a card of up to 32 GB | [Opening files from a card](mod-sd.md) | $1 to $3 | Search `microSD card module SPI` |
| **DHT11** | [Temperature and humidity](mod-dht11.md) | up to $3 | Search `DHT11 module` |
| **LiPo battery**, 3.7 V, 2000 mAh | [Running without a cable](mod-battery.md) | $6 to $8 | [Adafruit](https://www.adafruit.com/product/377) · search `2000mAh LiPo 3.7V` |
| **TP4056 charger** with USB-C and protection | Charging the battery safely | $1 to $2 | Search `TP4056 USB-C charging module` |
| **2 resistors, 100k** | Showing how full the battery is | under $1 | Any resistor kit |
| **Schottky diode** | Between the charger and the Pico | no price | Search `1N5817 Schottky diode` |
| **Buzzer**, 3 V | [Beeps](mod-buzzer.md) | under $1 | Search `3V buzzer` |
| **Vibration motor** and a small transistor | [A buzz you can feel](mod-buzzer.md) | $1 to $2 | Search `coin vibration motor 3V` |
| **1k resistor and 1N4148 diode** | They go with the vibration motor | no price | Any electronics kit |
| **LED and 330 ohm resistor** | [An alert light](mod-buzzer.md#a-light) | no price | Any electronics kit |
| **iButton probe** and a 4.7k resistor | [Reading contact keys](mod-ibutton.md) | $2 to $4 | Search `DS1990 iButton probe` |
| **IR receiver**, VS1838B | [Sees a TV remote](mod-ir.md), nothing more yet | under $1 | Search `VS1838B IR receiver` |

## Leave these out for now

Older parts lists mention them, but version 1.9.0 has no use for them:

- **An infrared LED.** The software cannot send yet.
- **A DHT22.** The Climate app reads the DHT11 only and shows wrong numbers for a DHT22.
- **A clock module (DS3231).** It shows up in a scan, but nothing reads the time from it. The Phylax D1 gets the time
  from Wi-Fi or GPS.
- **A pin expander** (PCF8574 or 74HC165), and a **125 kHz reader** (RDM6300). There is no software for them.

## Which board

**Buy the Raspberry Pi Pico 2 W.** It is the board these guides are for.

- A plain **Pico 2** works too, without Wi-Fi and Bluetooth.
- The older **Pico** and **Pico W** cannot run the Phylax D1.
- The **Pimoroni Pico Plus 2 W** has the same pins and more memory, and the software knows its pin map. RPCortex v2 has no
  download for it yet, so it is not a board to buy for this today.
- The **ESP32-S3** only runs the [older MicroPython build](micropython.md).

## Before you order

- **Almost every part runs on 3.3 V.** Putting 5 V on a 3.3 V part can break it. The microSD module is the usual
  exception, because many of them want 5 V.
- **If you buy a PN532**, take one with two tiny switches, and set them to I2C. A module without them may not do I2C at all.
  There are copies of the common red board that perform badly, and its maker, Elechouse, warns about them.
- **The OLED must be the I2C kind**, with four pins. The same screen is also sold with seven pins, for SPI, and
  that one does not work here.
- **Check your local radio rules** before you buy a radio that sends.

Next: [wire it up](build.md).
