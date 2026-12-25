# The older MicroPython build

There are two lines of the Phylax D1's software. The guides on this site are about the new one, for RPCortex v2. This page is about the older one,
written in MicroPython for RPCortex v1. Its last version is 0.88.0.

> **This build is archived.** It gets no more updates or fixes. This page stays for people who still run it.

> **It can't be installed right now either.** Its package is off the list while the new software is rebuilt.

**Building a Phylax D1 today? Use a Pico 2 W and the new software.** The new D1 software does not run on an **ESP32-S3** yet.

> **They do not mix.** Files such as `.sub` and `.nfc` work in both. Settings and Python apps do not.

## What only the older build has

- Learning and sending infrared remotes, with `.ir` files
- Encrypted LoRa messages that other devices pass on (a mesh)
- A control panel in the browser of your phone
- Apps written in Python, and a small store for them
- A random network address, and watching for Bluetooth devices in the background
- Saving to a microSD card

On real hardware, people have used its screen, controls, Wi-Fi and Bluetooth. The add-on parts were first tried on an ESP32-S3. On a Pico 2 W they
have not been confirmed.

## Boards

| Name | Board |
|---|---|
| `esp32s3` | An ESP32-S3 devkit with 16 MB flash and 8 MB PSRAM (N16R8) |
| `pico2w` | Raspberry Pi Pico 2 W |
| `picoplus2w` | Pimoroni Pico Plus 2 W |

It finds out by itself which one you have. The [pin maps](wiring.md#the-boards) list the pins.

> **On a Pico 2 W, this build starts with other pins:** the screen on GPIO 4 and 5, and the GPS on 0 and 1. To use the wiring from these guides, type:
> `d1 pins set sda 0`, `d1 pins set scl 1`, `d1 pins set gps_tx 4` and `d1 pins set gps_rx 5`.

## Install it

1. Put [RPCortex v1](https://rpc.phylaxlabs.app/install) on the board from your browser.
2. Join your Wi-Fi.
3. In the terminal, type:

   ```
   pkg update
   pkg install PhylaxD1
   ```

## Set it up

1. **Choose the screen.** This build starts with the SH1106. For the 2.42 inch one:

   ```
   d1 display ssd1309
   ```

2. **Check the pins** with `d1 pins`, and change them with `d1 pins set <name> <gpio>`.
3. **Look for parts** with `d1 scan`. It finds the screen, the clock module and the NFC reader. Test the others from **System Check** on the device.
4. **Turn it on:**

   ```
   d1 setup
   ```

5. **Restart the board.** It now starts with the screen on.

To try it first, without starting at every power-on, type `d1 gui --bg`.

## Other commands

| Command | What it does |
|---|---|
| `d1 status`, `d1 logs` | What is set up, and what happened |
| `d1 web on` | The control panel for your phone |
| `d1 store` | The Python apps |
| `d1 pins set battery <gpio>` | The battery pin. Leave it out if nothing is connected. |
| `reg set Apps.PhylaxD1_BattDiv 2.0` | What the battery resistors divide by |
| `autonomy off`, then `service remove novagui --bg` | Stops it from starting by itself |

Its files are in `/Vela/nova`, or in `/sd/nova` when there is a card.

## Apps for this build

There are two kinds, and both install from the **App Store** on the device:

- **A page of buttons**: a text file with a title and lines like `Lamp = ir livingroom lamp_on`. The commands are `ir`, `subghz`, `lora`, `ble`, `run`,
  `notify`, `sleep` and `log`.
- **A Python app**: a file with a function `app()` that returns a screen. It can do anything the device can, so only install ones you trust.

The [apps and their format](https://github.com/dash1101/RPCortex-repo/tree/main/repo/novad1-apps) are on GitHub.

## If something goes wrong

- **Blank screen**: is it the right kind (`d1 display`)? Does it answer (`d1 scan`)? Are SDA and SCL on the pins from `d1 pins`?
- **Shifted picture**: the wrong kind of screen.
- **A part is missing**: check its pins and its 3.3 V, then test it again in **System Check**.
- **Nothing answers after you moved a pin**: restart the screen, or the board.
