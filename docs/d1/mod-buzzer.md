# Buzzer, vibration and light

These tell you that something happened: a timer ran out, a message arrived, or a named device came home. Use any of them, or all three.

{{status:desk}}

## Buzzer

A small 3 V buzzer.

{{wires:buzzer}}

The software plays two short notes, the second one higher. A **passive** buzzer (or "piezo") plays them as notes. An **active** one has a sound of its own and
only beeps.

## Vibration motor

A motor needs more power than a pin can give, so a small transistor switches it. A **2N3904** will do.

{{wires:vibe}}

Put a diode such as a 1N4148 across the motor, with its stripe towards the plus side. It catches the spike when the motor stops.

> **Never connect a motor straight to a GPIO pin.** It can damage the Pico.

If you find a ready-made vibration module with three pins, the transistor is already on it.

## A light

The light on the Pico 2 W belongs to its Wi-Fi chip, so the Phylax D1 cannot blink it. You can add an LED of your own. Connect it from a free pin to GND,
with a 330 ohm resistor in between, and tell the software where it is:

```
d1 pins set led 11
d1 service restart
```

The longer leg of the LED goes towards the pin. With a [D-pad](wiring.md#a-d-pad-instead-of-the-knob), GPIO 11 is Right: use GPIO 2 (pin 4)
for the light instead.

## Test them

```
d1 notify Hello
```

You should see a banner on the screen, and hear or feel the rest.

## Turn them off

In **System**, **Home**:

- **Notify** turns all messages off, and with them the sound, the buzz and the light.
- **Buzz** is for the buzzer and the motor together.
- **Alert LED** is for the light.
