# Pin maps

Every pin of every board, in one place. Building your first one? [Wire it up](build.md) shows the same pins on a
picture, and each [part](modules.md) has its own page. The [part picker](https://phylaxlabs.app/d1-parts) lists only the pins of
the parts you choose.

On a Pico 2 W, the screen goes on GPIO 0 and 1, and the GPS on GPIO 4 and 5. Older MicroPython builds used the other
pair (screen on 4 and 5, GPS on 0 and 1).

## See and change pins

Your device shows the pins it uses. That list is always right:

```
d1 pins                    every pin, and who chose it
d1 pins check              looks for clashes and pins that cannot work
d1 pins set enc_a 11       moves one pin
d1 pins clear enc_a        puts it back
d1 pins board              the boards it knows, and the one in use
```

A pin you set yourself always wins, and it survives an update. Restart the screen with `d1 service restart` to use it.

## Which pins can do what

On the Pico 2 W and the Pico 2, some jobs only work on certain pins:

- **GPIO 23, 24, 25 and 29** belong to the board itself. They are not for you, even if a diagram shows them.
- **I2C** (`sda`, `scl`): two neighbors, with SDA on the even number. For example 0 and 1, or 4 and 5.
- **SPI** (`spi_sck`, `spi_mosi`, `spi_miso`): all three from the same group. The default is 18, 19 and 16.
- **GPS** (`gps_tx`, `gps_rx`): two neighbors that belong to the same serial port, such as 4 and 5, or 0 and 1.
- **Battery** (`battery`): only 26, 27 or 28, because only those can measure a voltage.
- **Everything else** can go on any free pin. In the default map, GPIO 2, 10 and 11 are free.

`d1 pins check` knows the rules for I2C, SPI and GPS, and tells you in words when something does not fit.

`battery` and `vbus` have no pin until you choose one. An empty pin would show a random battery level.

## The boards

The Pico Plus 2 W has the same pins as the Pico 2 W and no more of them, but more memory. The software knows the board, but
RPCortex v2 has no download for it yet.

<!-- BEGIN GENERATED PINMAPS -->

*These tables are generated from the board profiles in the code, with `repo/tools/phylaxd1/gen_wiring.py`.*

### Raspberry Pi Pico 2 W  <code>pico2w</code>

**rp2350** · status: **draft** · 23 GPIO assigned · display on **I2C**

> **Do not use GPIO 23, 24, 25, 29**: the board itself owns them (wireless module / VSYS sense). They look free on a pinout diagram but are not.

| Group | Signal | GPIO | Notes |
|---|---|---|---|
| I2C bus | `sda` | **0** | I2C data. Display, PN532, RTC all share this |
|  | `scl` | **1** | I2C clock |
| SPI bus (radios) | `spi_sck` | **18** | SPI clock. Separate CS per device |
|  | `spi_mosi` | **19** | SPI out (MOSI) |
|  | `spi_miso` | **16** | SPI in (MISO) |
| microSD | `sd_cs` | **9** | SD chip select |
| CC1101 sub-GHz | `cc_cs` | **17** | CC1101 chip select |
|  | `cc_gdo0` | **20** | CC1101 GDO0 (data) |
| SX1276 LoRa | `sx_cs` | **21** | SX1276 chip select (NSS). DIO0 not needed - the driver polls |
|  | `sx_rst` | **12** | SX1276 reset |
| GPS | `gps_tx` | **4** | MCU TX -> GPS RX. UART, 9600 baud |
|  | `gps_rx` | **5** | MCU RX <- GPS TX |
| Controls | `enc_a` | **14** | Encoder A. EC11 encoder + 2 buttons |
|  | `enc_b` | **15** | Encoder B |
|  | `enc_sw` | **13** | Encoder button (Select) |
|  | `btn1` | **22** | Button 1 (Back) |
|  | `btn2` | **26** | Button 2 (Home) |
| Radio switch | `killsw` | **8** | Set aside for a switch that turns the radios off. Leave it empty: the software does not read it yet |
| Infrared | `ir_tx` | **6** | IR emitter. TX is PWM at 38 kHz |
|  | `ir_rx` | **7** | IR receiver |
| Feedback | `buzzer` | **27** | Buzzer |
|  | `vibe` | **28** | Vibration motor |
| Sensors | `dht` | **3** | DHT11 data |
| Power sense | `battery` | _unset_ | Battery ADC (via divider). Optional - unset unless wired |
|  | `vbus` | _unset_ | USB-power sense |

*Display on I2C. SD shares the radio SPI0 bus.*

### ESP32-S3 (Phylax D1 rev A)  <code>esp32s3</code>

**esp32s3** · 24 GPIO assigned

| Group | Signal | GPIO | Notes |
|---|---|---|---|
| I2C bus | `sda` | **8** | I2C data. Display, PN532, RTC all share this |
|  | `scl` | **9** | I2C clock |
| SPI bus (radios) | `spi_sck` | **12** | SPI clock. Separate CS per device |
|  | `spi_mosi` | **11** | SPI out (MOSI) |
|  | `spi_miso` | **13** | SPI in (MISO) |
| microSD | `sd_cs` | **15** | SD chip select |
| CC1101 sub-GHz | `cc_cs` | **10** | CC1101 chip select |
|  | `cc_gdo0` | **14** | CC1101 GDO0 (data) |
| SX1276 LoRa | `sx_cs` | **21** | SX1276 chip select (NSS). DIO0 not needed - the driver polls |
|  | `sx_rst` | **47** | SX1276 reset |
| GPS | `gps_tx` | **17** | MCU TX -> GPS RX. UART, 9600 baud |
|  | `gps_rx` | **18** | MCU RX <- GPS TX |
| Controls | `enc_a` | **4** | Encoder A. EC11 encoder + 2 buttons |
|  | `enc_b` | **5** | Encoder B |
|  | `enc_sw` | **6** | Encoder button (Select) |
|  | `btn1` | **7** | Button 1 (Back) |
|  | `btn2` | **16** | Button 2 (Home) |
| Infrared | `ir_tx` | **39** | IR emitter. TX is PWM at 38 kHz |
|  | `ir_rx` | **38** | IR receiver |
| Feedback | `buzzer` | **40** | Buzzer |
|  | `vibe` | **41** | Vibration motor |
|  | `led` | **48** | Status LED |
| Sensors | `dht` | **2** | DHT11 data |
|  | `ibutton` | **1** | iButton / 1-Wire |
| Power sense | `battery` | _unset_ | Battery ADC (via divider). Optional - unset unless wired |
|  | `vbus` | _unset_ | USB-power sense |

*One shared SPI bus for SD + both radios.*

### Pimoroni Pico Plus 2 W  <code>picoplus2w</code>

**rp2350b** · status: **draft** · 23 GPIO assigned · display on **I2C**

> **Do not use GPIO 23, 24, 25, 29**: the board itself owns them (wireless module / VSYS sense). They look free on a pinout diagram but are not.

| Group | Signal | GPIO | Notes |
|---|---|---|---|
| I2C bus | `sda` | **0** | I2C data. Display, PN532, RTC all share this |
|  | `scl` | **1** | I2C clock |
| SPI bus (radios) | `spi_sck` | **18** | SPI clock. Separate CS per device |
|  | `spi_mosi` | **19** | SPI out (MOSI) |
|  | `spi_miso` | **16** | SPI in (MISO) |
| microSD | `sd_cs` | **9** | SD chip select |
| CC1101 sub-GHz | `cc_cs` | **17** | CC1101 chip select |
|  | `cc_gdo0` | **20** | CC1101 GDO0 (data) |
| SX1276 LoRa | `sx_cs` | **21** | SX1276 chip select (NSS). DIO0 not needed - the driver polls |
|  | `sx_rst` | **12** | SX1276 reset |
| GPS | `gps_tx` | **4** | MCU TX -> GPS RX. UART, 9600 baud |
|  | `gps_rx` | **5** | MCU RX <- GPS TX |
| Controls | `enc_a` | **14** | Encoder A. EC11 encoder + 2 buttons |
|  | `enc_b` | **15** | Encoder B |
|  | `enc_sw` | **13** | Encoder button (Select) |
|  | `btn1` | **22** | Button 1 (Back) |
|  | `btn2` | **26** | Button 2 (Home) |
| Radio switch | `killsw` | **8** | Set aside for a switch that turns the radios off. Leave it empty: the software does not read it yet |
| Infrared | `ir_tx` | **6** | IR emitter. TX is PWM at 38 kHz |
|  | `ir_rx` | **7** | IR receiver |
| Feedback | `buzzer` | **27** | Buzzer |
|  | `vibe` | **28** | Vibration motor |
| Sensors | `dht` | **3** | DHT11 data |
| Power sense | `battery` | _unset_ | Battery ADC (via divider). Optional - unset unless wired |
|  | `vbus` | _unset_ | USB-power sense |

*Drop-in upgrade from the Pico 2 W: same header pinout, so the same map and no more pins. Adds 8 MB PSRAM and 16 MB flash.*

<!-- END GENERATED PINMAPS -->

## A D-pad instead of the knob

{{dpad_next}}

On a Pico 2 W and a Pico Plus 2 W. Every switch goes between its pin and GND, without a resistor.

| Switch | Signal | GPIO | Pin | With a knob it is |
|---|---|---|---|---|
| Up | `up` | **14** | 19 | knob A |
| Down | `down` | **15** | 20 | knob B |
| Left | `left` | **10** | 14 | free |
| Right | `right` | **11** | 15 | free |
| OK, in the middle | `enc_sw` | **13** | 17 | the knob's push switch |
| Back | `btn1` | **22** | 29 | the same |
| Home | `btn2` | **26** | 31 | the same |

There is a GND on pins 13, 18 and 23, right beside them.

A **5-way navigation switch module** has all five switches on one board. COM goes to GND, and UP, DWN, LFT, RHT and MID go to the
pins above, in that order. Its SET and RST, if it has them, can be Home and Back. A module with a VCC pin gets 3V3 there, never 5 V.

Tell the software which one you built. It takes effect at once:

```
phylaxd1 input dpad        a D-pad
phylaxd1 input knob        a knob
phylaxd1 input             shows which one is set
```

The D-pad takes the place of the knob and two of the three spare pins. Only GPIO 2 is left after it, so two of these three do not
fit beside a D-pad and every other part: an iButton reader, an alert light, and a battery level together with a vibration motor.

Two guides use pins that a D-pad needs. The [battery guide](mod-battery.md) moves the motor to GPIO 10, which is Left, and the
[alert light](mod-buzzer.md#a-light) goes on GPIO 11, which is Right. With a D-pad, use GPIO 2 instead. The
[part picker](https://phylaxlabs.app/d1-parts) finds a free pin for your parts.

Nobody has wired up a D-pad with this software yet.

## What the names mean

The names are the same on every board. This is where each one goes on the part:

| Part | Its pins |
|---|---|
| Screen, and the NFC reader if you add one | SDA to `sda`, SCL to `scl` |
| CC1101 | SCK to `spi_sck`, MOSI to `spi_mosi`, MISO to `spi_miso`, CSN to `cc_cs`, GDO0 to `cc_gdo0` |
| SX1276 | SCK to `spi_sck`, MOSI to `spi_mosi`, MISO to `spi_miso`, NSS to `sx_cs`, RST to `sx_rst` |
| microSD | SCK to `spi_sck`, MOSI to `spi_mosi`, MISO to `spi_miso`, CS to `sd_cs` |
| GPS | RX to `gps_tx`, TX to `gps_rx` |
| Knob | CLK (A) to `enc_a`, DT (B) to `enc_b`, SW to `enc_sw` |
| D-pad | `up`, `down`, `left`, `right`, and OK to `enc_sw` |
| Buttons | Back to `btn1`, Home to `btn2` |
| Infrared | Receiver to `ir_rx`. The LED for sending goes on `ir_tx`, and only the MicroPython build uses it. |
| Buzzer, vibration, light | `buzzer`, `vibe` (through a transistor), `led` |
| DHT11 | DATA to `dht` |
| iButton | DATA to `ibutton`, with a 4.7k resistor to 3V3 |
| Battery | The middle of two equal resistors to `battery` |
| Radio switch | Nothing yet. `killsw` keeps its pin free for one. |

## Notes for the ESP32-S3

The ESP32-S3 only runs the [older MicroPython build](micropython.md). On an N16R8 board, these pins look free but are not:

| GPIO | Taken by |
|---|---|
| 26 to 32 | The flash memory |
| 33 to 37 | The extra memory (PSRAM) |
| 0, 3, 45, 46 | Settings that the chip reads when it starts |
| 19, 20 | USB |
| 43, 44 | The serial console |

You can use GPIO 1, 2, 4 to 18, 21, 38 to 42, 47 and 48.
