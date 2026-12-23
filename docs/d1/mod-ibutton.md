# iButton reader

An iButton is a round metal key, the size of a coin cell, that you touch to a reader. Some buildings and tills use them. This reads the number of a
**DS1990** key.

{{status:desk}}

## Wires

Two wires, and a resistor.

1. The middle contact of the probe goes to a free GPIO. This guide uses **GPIO 2** (pin 4).
2. The outer ring goes to **GND**.
3. A **4.7k resistor** goes between GPIO 2 and **3V3**. It is needed. The Pico's own resistor is too weak for this.

This part has no pin of its own yet, so tell the software:

```
d1 pins set ibutton 2
d1 service restart
```

## Read a key

1. Open **iButton** in **Tools**. It starts reading at once, for five seconds.
2. Touch the key to both contacts and hold it still.

You see the number of the key and its type. Press the knob to read again. In a terminal:

```
ibutton read 2
```

## What it cannot do

It shows the number. It cannot save it, write it to another key, or pretend to be a key.

## If it does not work

- **Nothing answered**: press the key on more firmly, so that it touches the middle and the ring.
- **bad checksum - hold still**: the key moved while it was being read.
