# Battery

A battery makes the Phylax D1 something you can put in your pocket. There are two separate jobs here: powering the device, and showing how
full the battery is. You can do the first without the second.

{{status:desk|Reading the battery is written and tested on a computer. It has not been tried with a real cell yet.}}

> **LiPo batteries can catch fire** if they are shorted, crushed or charged wrongly. Check plus and minus with a meter before you connect
> one. Never connect a battery straight to a GPIO pin or to 3V3.

## Power the device

You need a 3.7 V LiPo cell and a **TP4056** charger module, the kind with protection. It has six pads.

1. The battery goes to **B+** and **B-**.
2. **OUT-** goes to a **GND** pin of the Pico.
3. **OUT+** goes to **VSYS**, pin 39, through a Schottky diode, with the stripe on the diode towards the Pico.

VSYS takes 1.8 to 5.5 V, so a LiPo cell fits. The diode keeps the USB cable and the battery from feeding each other. Raspberry Pi shows the same
circuit in the [Pico 2 W datasheet](https://datasheets.raspberrypi.com/picow/pico-2-w-datasheet.pdf), in the chapter on powering the board.

Charge it through the USB-C port of the TP4056. The USB port of the Pico does not charge the battery.

Pin 40 has no power when you run on the battery. A part that needs 5 V, like some card modules, does not work then.

## Show how full it is

The Pico can measure a voltage up to 3.3 V, and a full cell has 4.2 V. Two equal resistors cut it in half:

1. Connect a 100k resistor from **battery plus** to the measuring pin.
2. Connect another 100k resistor from the same pin to **GND**.

### Choose the pin

Only **GPIO 26, 27 and 28** can measure a voltage, and all three are in use: Home, buzzer and vibration. So one has to move. The
easiest is the vibration motor. This moves it to GPIO 10 and gives GPIO 28 (pin 34) to the battery:

```
d1 pins set vibe 10
d1 pins set battery 28
d1 pins check
d1 service restart
```

If you have a vibration motor, move its wire to GPIO 10 (pin 14) too. With a [D-pad](wiring.md#a-d-pad-instead-of-the-knob), GPIO 10
is Left: use GPIO 2 (pin 4) for the motor instead, in the line above as well. An iButton reader then has no free pin.

### Use it

**Battery** in **Sensors** shows the percentage and the voltage. The top line of every screen shows it as well.

If you used other resistors, tell the software how much they divide by. It has to be a whole number. For two equal resistors it is 2, which is
already set:

```
reg set Apps.NovaD1_BattDiv 2
```

Before you set a pin, the app says **No pins are assigned**. That is on purpose: a pin with nothing on it would show a random
number.
