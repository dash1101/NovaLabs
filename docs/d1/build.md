# Wire it up

Start small: the screen, the knob and two buttons. Get those working, then add one part at a time. If
something goes wrong, you will know which part did it.

Want a wiring list of just your own parts? The [part picker](https://phylaxlabs.app/d1-parts) makes one.

> **Unplug the USB cable before you move a wire.** Check the wiring once more before you plug it back in.

## Know your board

This is the Pico 2 W from above, with the USB port at the top. The colors show which part goes where.

{{pico}}

- **3.3 V** comes out of pin 36. Almost every part runs on it.
- **Ground (GND)** is on eight pins. They are all the same, so use whichever is closest.
- **5 V** is on pin 40, and only while a USB cable is plugged in.
- **GPIO 2, 10 and 11 are free** for extra parts. GPIO 8 is set aside for a radio switch that the software
  does not read yet, so leave it empty.

GPIO numbers and pin numbers are not the same thing. GPIO 0 is on pin 1. Commands like `d1 pins` use the GPIO
number.

## Set up the breadboard

1. Push the Pico 2 W into the breadboard so that it sits across the gap in the middle.
2. Run a wire from pin 36 (3V3) to the **red** rail along the side.
3. Run a wire from any GND pin to the **blue** rail.

Now every part can take its power from the rails.

## The screen

Four wires. Take care with power and ground, because some modules have them the other way round.

{{wires:screen}}

More about the [screen](mod-screen.md), and which kinds work.

## The knob

{{wires:knob}}

If the knob turns the wrong way later, you can flip it in the settings. There is no need to swap wires.

## The two buttons

A push button joins two wires while you hold it. One side goes to the Pico, the other side to ground. You do
not need a resistor.

{{wires:buttons}}

> A small four-legged button has its legs joined in pairs. If a button seems to be pressed all the time, turn
> it a quarter turn.

That is enough for a first start. Next: [install the software](install.md).

## Adding more parts

Come back here once the screen works. Each part has [its own page](modules.md) with its wires and a
test. Two groups of parts share wires, and that is how it should be:

- **The screen and the NFC reader**, if you add one, share GPIO 0 and 1. Both data wires of the reader go to the same places
  as the screen's.
- **The CC1101, the LoRa radio and the card slot** share GPIO 16, 18 and 19. Each one also has a wire of its
  own, called CS, that tells it when it is being spoken to.

## Power, in short

- **USB** is the easiest, and it is all you need on the bench.
- **The 3.3 V pin is not endless.** Raspberry Pi recommends staying under 300 mA on it. If the board
  restarts when a radio sends, power is the first thing to look at.
- **For a battery**, see [Battery](mod-battery.md). Never connect a battery to a GPIO pin or to 3V3.
