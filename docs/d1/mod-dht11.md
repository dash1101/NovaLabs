# Temperature and humidity

A **DHT11** is a small blue sensor that measures how warm and how damp the air is.

{{status:desk}}

## Which one to buy

A **DHT11**, best as a module on a small board with three pins. Do not buy the white **DHT22** for this. It looks alike, but the app does not
understand it and shows wrong numbers.

## Wires

{{wires:dht}}

A bare sensor has four pins and needs a 10k resistor between its data pin and 3V3. A module usually has that resistor already.

## Use it

Open **Climate** in **Sensors**.

{{screens:climate|Temperature and humidity.}}

Press the knob to measure again. Leave two seconds in between, because the sensor needs that. It is accurate to about 2 degrees Celsius, so don't use it
as a thermometer for anything important.

## If it does not work

- **No DHT11, nothing answered**: check the wires. The order of the pins is not the same on every module.
- **bad checksum**: the message got damaged on the way. Use a shorter wire, or check the resistor.
