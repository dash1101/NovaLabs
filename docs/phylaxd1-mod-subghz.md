# Sub-GHz radio (CC1101)

"Sub-GHz" is the radio band of garage remotes, doorbells and weather sensors. With a **CC1101** module you can record what
your own remote sends, save it, and send it again.

{{status:desk}}

> **It only works with simple remotes**, the ones that send the same code every time. Cars and most newer garage
> openers send a new code on every press. Replaying an old one does nothing, by design, and this will not change.

## Which one to buy

Get the module for the band your remotes use, and an antenna for the same band. In many countries that is 433 MHz. The
band is often printed on the back of the remote. See [which band to buy](phylaxd1-bom.md#which-band-to-buy).

## Wires

{{wires:cc1101}}

> **Fit the antenna first.** Sending without one can damage the module.

## Test it

Open **Sub-GHz** in **Wireless**. The first line says **CC1101** and a frequency when the radio is found, and **CC1101: absent**
when it is not. The same in a terminal:

```
subghz status
```

## Record and replay

{{screens:subghz|After a recording.;sub-library|The Library.;sub-menu|What you can do with a saved code.}}

1. Set the frequency. Turn to **Freq** at the bottom and press until it is right. It steps through 315, 433.92, 868.35
   and 915 MHz.
2. Choose **Capture**. You have five seconds.
3. Hold your remote close and press its button. **Captured** means that it got something.
4. Choose **Replay** to send it back.
5. Choose **Save** if you want to keep it, and give it a name.

**Library** has everything you saved. Open a code to use **Fire**, which sends it, or **Info**, **Rename** and **Delete**.

## Other frequencies

The menu has four. From a terminal you can set any frequency in the CC1101's three bands, which are 300 to 348, 387 to 464, and 779 to
928 MHz:

```
subghz freq 433.42
```

**Fire** sends a code three times. To change that, up to ten times:

```
reg set Apps.NovaD1_SubRepeats 5
```

## Files

Codes are `.sub` files in `/nova/codes/subghz`, the same format as on a Flipper Zero. The app can also send decoded files for Princeton,
CAME, Nice FLO, Holtek, Ansonic and Linear. A recording holds up to 128 pulses, and a file can be up to 4 KB.

## Before you send

Sending is regulated everywhere, and the rules are not the same in every country. Only send on a band you may use, and only codes for things that
are yours.

## If it does not work

- **CC1101: absent**: check the CS wire (GPIO 17) and the three shared wires.
- **Nothing captured**: try another frequency, and hold the remote closer.
- **It sends, but nothing happens**: the remote probably uses a changing code. Or the antenna is for another band.
