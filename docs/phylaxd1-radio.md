# What the radios can see

The Pico 2 W has Wi-Fi and Bluetooth built in. This page is about what they can pick up, and what they never will.

| | It sees | It does not see |
|---|---|---|
| **Wi-Fi** | Access points: name, address, channel, strength and security | Phones, laptops and cameras that are only connected to one |
| **Bluetooth** | Devices that announce themselves: address, name and strength | Devices that are quiet, or switched off |

## Why Wi-Fi shows so little

An access point calls out its name many times a second. The Pico's radio hears those calls. To hear everything else, a radio needs a special
"monitor mode", and this one does not have it.

So these things are **not possible** on a Phylax D1, with any version of the software:

- Recording Wi-Fi traffic
- Seeing which networks a phone is looking for
- Sending or detecting "deauth" attacks
- Noticing a phone by its Wi-Fi as it passes

After you join a network, you can still see [who else answers on it](phylaxd1-wifi.md#see-what-is-on-your-network).

## Why Bluetooth shows so much

Almost every Bluetooth gadget announces itself: headphones, watches, lights, sensors. That is how your phone finds them.

- **The strength** tells you roughly how close it is. Walls and people make it weaker.
- **There is no direction.** One antenna can hear how loud something is, not where it is. Walking around gives you the answer.
- **Many addresses are made up.** Phones change theirs every so often, so that nobody can follow them. The list shows these as **(random)**.

The device does not say who made a gadget. It shows the name that the gadget sends.

## It only looks when you do

[Radar and Presence](phylaxd1-bluetooth.md) scan while they are open. Nothing keeps watch in the background.

## What the device gives away

Your own device can be noticed too:

- When it joins a network, the network sees its address and its name. Version 1.9.0 always uses the same address.
- It does not send Bluetooth signals by itself. **Ping a phone** does, for ten seconds.
- **Incognito** [turns both radios off](phylaxd1-settings.md#turn-wi-fi-and-bluetooth-off).

## The radios you add

The CC1101, the LoRa radio and the NFC reader are separate, and each hears only its own band.

| Radio | Band | Good for |
|---|---|---|
| [CC1101](phylaxd1-mod-subghz.md) | 300 to 348, 387 to 464, 779 to 928 MHz | Remotes, doorbells, simple sensors |
| [SX1276](phylaxd1-mod-lora.md) | The band your module is made for | Messages over a long distance |
| [PN532](phylaxd1-mod-nfc.md) | 13.56 MHz | Cards and tags, a few centimeters away |
