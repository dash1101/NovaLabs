# All parts at a glance

These are all the parts that Phylax D1 1.9.0 supports. Add them one at a time, in any order. The
[part picker](https://phylaxlabs.app/d1-parts) shows if the ones you want fit together.

| Part | What it does | Wires | Free pins it needs |
|---|---|---|---|
| [Screen](mod-screen.md) | Shows everything | 4 | None. It is part of the basic build. |
| [Knob and buttons](mod-knob.md) | Controls everything | 9 | None. It is part of the basic build. |
| [Sub-GHz radio (CC1101)](mod-subghz.md) | Records and replays remotes | 7 | None |
| [LoRa (SX1276)](mod-lora.md) | Sends short messages far | 7 | None |
| [NFC reader (PN532)](mod-nfc.md) | Reads and saves tap cards. Optional, and not in the recommended parts. | 4 | None |
| [Infrared receiver](mod-ir.md) | Sees a remote's signal | 3 | None |
| [GPS](mod-gps.md) | Position and time | 4 | None |
| [microSD card](mod-sd.md) | Opens files | 6 | None |
| [DHT11](mod-dht11.md) | Temperature and humidity | 3 | None |
| [Buzzer and vibration](mod-buzzer.md) | Alerts you | 2 to 4 | None |
| [Battery](mod-battery.md) | Runs without a cable | 3 | One, and it has to be moved |
| [iButton reader](mod-ibutton.md) | Reads contact keys | 2 | One, and you choose which |

"None" means the part already has its own place in the pin map.

> **Tried on a board so far:** the screen and the knob, and the NFC reader with software newer than 1.9.0. The software for all the
> other parts is written and tested on a computer. Those parts have not been tried with it on a real board yet. If you try one,
> [tell us how it went](https://phylaxlabs.app/contact).

## How to add a part

1. **Unplug the board.**
2. **Connect the wires** from the part's own page.
3. **Fit the antenna**, if it is a radio.
4. **Plug it in** and open **System**, then **Hardware**. Hold the knob to look again.
5. **Open its app.** That is the real test for most parts.

{{screens:hardware|The Hardware list.}}

| Mark | What it means |
|---|---|
| **ok** | It answered |
| **--** | It should be there, but it did not answer |
| **?** | It cannot be asked this way. Open its app to find out. |
| **no pin** | No pin has been set for it |

A **?** is normal for the CC1101, the LoRa radio, the GPS and most small parts.

In a terminal, `d1 scan` prints the same list in words.

## Moving a part to another pin

Every pin can be changed, and your change survives an update:

```
d1 pins
d1 pins set buzzer 11
d1 pins check
```

`d1 pins` shows the names, and `d1 pins check` tells you if two parts now share a pin. Restart the screen with
`d1 service restart` afterwards. Some parts can only sit on certain pins. [Pin maps](wiring.md) has the rules.
