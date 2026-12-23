# GPS

A GPS module knows where it is, how high it is, how fast it moves, and the exact time. It needs no network.

{{status:desk}}

> **This version may miss much of what a GPS sends.** Then it says **No GPS**, although the module is fine. We saw this in a
> test on a computer, and nobody has tried a GPS on a real board with this version yet. Do not buy one only for this today.

## Which one to buy

A **NEO-M8N**, or the cheaper **NEO-6M**. The software listens at 9600 baud, which is what these modules use when they are new.

## Wires

{{wires:gps}}

RX and TX cross over: what one side sends, the other side hears.

## Test it

Open **GPS** in **Sensors**.

{{screens:gps|With a position. The simulator always says 0, 0.}}

- **No GPS**: nothing readable is coming in. Check the wires, and try swapping RX and TX. If both
  are right, it can be the software: see the top of this page.
- **Searching for a fix**: it works, but it cannot see enough satellites. Go outside, or to a window. The first time can take a minute or
  more.
- **FIX**: you have a position.

## Save a place

Press the knob to save where you are. Each place becomes one line in `/nova/waypoints.txt`, with the position, the height and the
time.

## Set the clock

Satellites carry very exact time. **Hold** the knob and confirm to set the device's clock from it. That is useful away from
Wi-Fi, for example for [two-factor codes](apps.md#two-factor-codes-totp).

## Use it with Wardrive

[Wardrive](wifi.md#map-access-points-with-wardrive) uses the GPS by itself, and writes down where it found each network.
