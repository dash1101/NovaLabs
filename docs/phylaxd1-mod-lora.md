# LoRa (SX1276)

LoRa is a radio for very small messages over a long distance, with no phone network and no Wi-Fi. With an **SX1276**
module, two Phylax D1s can send each other short texts.

{{status:desk}}

> **You need two of them.** One device has nobody to talk to.

## Which one to buy

Modules with the SX1276 or SX1278 chip work, but each one is built for one band:

| For | Buy a module for | For example |
|---|---|---|
| North America | 915 MHz | One sold as "SX1276 915 MHz" |
| Europe | 868 MHz | One sold as "SX1276 868 MHz" |
| 433 MHz | 433 MHz | Ai-Thinker **Ra-02**. It covers 410 to 525 MHz and nothing else. |

Both devices need the same band, and an antenna that fits it.

## Wires

{{wires:lora}}

> **Fit the antenna first.** Sending without one can damage the module.

## Set the band

The software starts at **915 MHz**. For another band, type this on both devices:

```
lora config 868 7 125 5
```

The four numbers are the frequency in MHz, the spreading factor (7 to 12), the bandwidth in kHz (125, 250 or 500) and the coding
rate (5 to 8). A higher spreading factor reaches further and is slower. All four must be the same on both devices.

For a Ra-02, use a frequency that you may use, such as `lora config 433.92 7 125 5`. The software cannot tell which band your module is
made for.

## Test it

Open **LoRa** in **Wireless**. It says **SX1276: present** when the module answers. In a terminal, that is `lora status`.

Then choose **Listen** on one device and **Send** on the other. The one that listens shows what arrived and how strong it was. It
listens for five seconds at a time.

## Send messages

{{screens:messages-pick|Pick a ready-made line, or write one.;messages|After sending.}}

**Messages** has two buttons:

- **Send** offers four ready-made lines, or **Compose...** to type your own, up to 21 characters.
- **Listen** waits ten seconds for a message.

A message only arrives if the other device is listening at that moment. Neither device listens in the background yet. The
last eight messages stay in the list until you restart.

> **Anybody can read these messages.** They are not encrypted. They also go straight from one device to the other, and are
> not passed on by others in between.

## If it does not work

- **SX1276: absent**: check the CS wire (GPIO 21), the reset wire (GPIO 12) and the three shared wires.
- **Nothing arrives**: compare `lora status` on both devices. Every number must match.
- **It worked and then the board restarted**: sending takes the most power. See [power](phylaxd1-build.md#power-in-short).
