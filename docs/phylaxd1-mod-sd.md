# microSD card

A card slot lets you bring files to the device: songs, scripts and codes.

{{status:desk}}

> **The device can read a card, but not write to one.** What you record is saved on the board instead.

## Which one to buy

- **The module:** a microSD module for SPI, with six pins.
- **The card:** up to 32 GB, formatted as **FAT32**. Bigger cards usually come as exFAT, which it cannot read. You can format one as FAT32 on a
  computer.

## Wires

{{wires:sd}}

Look at your module first. One with a small voltage regulator on it wants 5 V, and that only comes from the USB cable. If you want to run on a
[battery](phylaxd1-mod-battery.md), get a module made for 3.3 V and connect its power to 3V3.

## Test it

Put the card in and open **Files** in **Tools**. **SD** shows how much room the card has, or **no card**. In a terminal:

```
sd status
```

If it says there is no card, `sd mount` looks again.

## Use it

The card appears as the folder `/sd`.

- Open and read files in **Files**.
- Copy one to the board: `cp /sd/gate.sub /nova/codes/subghz/`
- Play [music](phylaxd1-music.md) straight from the card.

Type `sd unmount` before you pull the card out.
