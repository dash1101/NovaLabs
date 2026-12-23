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
| Listening on 433 MHz only | 433 MHz | Ai-Thinker **Ra-02**. It covers 410 to 525 MHz and nothing else. |

Both devices need the same band, and an antenna that fits it.

## Wires

{{wires:lora}}

> **Fit the antenna first.** Sending without one can damage the module.

## Set it up before you send

**Do not send with the setting it starts with.** The software starts at 915 MHz on one channel that is 125 kHz wide, and it always sends
with about 50 mW. It cannot change channels while it sends, and it cannot turn its power down. So the setting has to fit your region.
Type the same line on both devices, once:

**In the US**, for a 915 MHz module:

```
lora config 915 7 500 5
```

At this power, the US rule for 902 to 928 MHz allows two ways to send: hopping over at least 25 or 50 channels, or a signal at least
500 kHz wide. The first is not in this software. The line above does the second.

**In Europe**, for an 868 MHz module:

```
lora config 869.525 7 125 5
```

From 869.4 to 869.65 MHz, up to 500 mW is allowed, if you send no more than 10% of the time. Most of the rest of the 868 MHz band
stops at 25 mW, which is less than this software sends with.

**On 433 MHz, do not send with this version.** Europe allows 10 mW there, and the US mostly allows short control signals only.

These are the numbers from the rules, not legal advice, and a setting does not make a device you built an approved one. Read them yourself:
[47 CFR 15.247](https://www.ecfr.gov/current/title-47/section-15.247) for the US, and
[ERC Recommendation 70-03](https://docdb.cept.org/document/845) for Europe, where your country can differ. Nobody has measured what a
Phylax D1 sends.

The four numbers are the frequency in MHz, the spreading factor (7 to 12), the bandwidth in kHz (125, 250 or 500) and the coding
rate (5 to 8). A higher spreading factor reaches further and is slower. A wider signal is faster and does not reach as far. All four
must be the same on both devices. The software cannot tell which band your module is made for.

## Test it

Open **LoRa** in **Wireless**. It says **SX1276: present** when the module answers. In a terminal, that is `lora status`.

Once you have [set it up](#set-it-up-before-you-send), choose **Listen** on one device and **Send** on the other. The one that listens shows what arrived and how strong it was. It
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
- **It worked and then the board restarted**: sending takes the most power. See [power](build.md#power-in-short).
