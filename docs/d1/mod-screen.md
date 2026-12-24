# Screen

The Phylax D1 uses a small OLED screen with 128 x 64 dots. The best one is the big **2.42 inch** kind, because you can
read it at arm's length.

{{status:board|The screen has run on a Pico 2 W with this software.}}

## Which one to buy

It must be the **I2C** kind, with four pins. The chip on the screen matters too, because each needs a different setting:

| Chip | Usual size | Setting |
|---|---|---|
| **SSD1309** | 2.42 inch | `ssd1309`, the default |
| **SH1106** | 1.3 inch | `sh1106` |
| **SSD1306** | 0.96 inch | `ssd1306` |

## Wires

{{wires:screen}}

Read the letters on your module before you connect it. Some have power and ground the other way round.

## Pick the right kind

The three chips look the same to the software, so it cannot find out by itself which one you have. A wrong setting gives
you a dark, torn or shifted picture. It does no harm.

Let the screen tell you:

```
d1 service stop
d1 display test
```

Each kind is tried for four seconds, with its name in big letters. If two of them work, take the one that is not
shifted sideways. Then set it:

```
d1 display ssd1309
d1 service start
```

You can also change it on the device, with **Panel** in **System**, **Display**.

## If it stays dark

`d1 service start` says **No panel answered on I2C** when it cannot find the screen at all. Then it is a wire, not a
setting:

- Are SDA and SCL swapped? This is the most common mistake.
- Does the screen have 3.3 V and ground?
- Is it really an I2C screen? One with seven pins is usually set to SPI.

If the screen is found but shows nothing, go back to the test above.

## Good to know

- The software looks for the screen at address 0x3C, and then at 0x3D. You do not have to set that.
- If you add an [NFC reader](mod-nfc.md), it shares the screen's two data wires.
