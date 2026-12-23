# Knob and buttons

The knob is an **EC11 rotary encoder**: it turns in small clicks, and you can press it. Two push buttons are
Back and Home.

{{status:board|The knob has run on a Pico 2 W with this software.}}

## Wire the knob

{{wires:knob}}

The names in brackets are for a bare encoder without a circuit board. It has three pins on one side (A, C and B) and two on
the other side for the push switch.

## Wire the buttons

{{wires:buttons}}

You do not need resistors. The Pico has its own.

## If the knob feels wrong

- **It turns the wrong way in the menus.** Press on **Encoder** in **System**, **Display**. It flips at once.
- **It skips, or does nothing.** Check that CLK and DT go to GPIO 14 and 15, and that its GND is connected.
- **A button seems stuck.** A small four-legged button may need a quarter turn, because its legs are joined in pairs.

What each control does is in [Find your way around](phylaxd1-controls.md).
