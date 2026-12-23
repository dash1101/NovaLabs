# Infrared receiver

An infrared receiver sees the invisible light of a TV remote.

{{status:detect}}

**This version only tells you that a remote was pressed.** So it is not worth buying a receiver for this today, unless you want
to be ready. Learning a remote and sending its codes comes in a later version.

## Which one to buy

Any three-pin receiver for 38 kHz, such as a **VS1838B**. It costs under $1.

## Wires

{{wires:ir}}

The order of the three pins is different from one receiver to another. Look it up for yours before you connect it.

## Test it

Open **IR** in **Wireless**, point a remote at the receiver and press a button.

{{screens:ir|Waiting for a signal.}}

**Signal seen** means it works. If nothing changes, the screen cannot say if the receiver is missing or if nobody
pressed a button, because the two look the same.

## And the LED for sending?

GPIO 6 is reserved for an infrared LED, but nothing uses it yet.
