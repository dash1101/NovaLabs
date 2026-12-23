# What the Phylax D1 can see

The Phylax D1 has two radios and needs no external modules to use either. This page
is about what they can and cannot observe, because that ceiling decides which
features are worth building and which are not possible at all.

## The two channels

| | What it sees | What it cannot see |
|---|---|---|
| **WiFi** (`wifi scan`) | Access points: BSSID, SSID, channel, signal, encryption, hidden flag | **Client devices.** Phones, laptops, cameras: anything that connects *to* an access point rather than being one |
| **Bluetooth LE** (`bt scan`) | Every advertising device, with its complete advertising payload: address, signal, name, service UUIDs, manufacturer data, transmit power | Devices that are paired and idle, or that have advertising switched off |

The asymmetry matters more than it first appears. WiFi scanning on this radio
has no monitor mode, so the device only ever hears the beacons that
access points broadcast; a phone sitting on the network is invisible. Bluetooth is
the opposite: nearly everything advertises, and the payload is rich enough to say
what a device is rather than merely that it exists.

### Ruled out, permanently

These are not backlog items. They are not possible on this hardware with its
stock radio firmware, and revisiting them will not change that:

- **Packet capture.** No monitor mode means no raw 802.11 frames.
- **Probe request capture.** Would reveal which networks a nearby phone is
  looking for. Requires monitor mode.
- **Deauthentication detection or transmission.** Requires frame injection.
- **Passively detecting a phone by its WiFi.** Follows from the above. Spotting a
  device as it walks past, without it connecting to anything, is monitor-mode
  work. This is the part that is genuinely impossible here.

Anything on this list belongs to a device with a radio that supports it.

### The one WiFi client view that does work

There is a single exception, and it is worth knowing about: **devices joined to
the Phylax D1's own access point are visible.** The CYW43 driver exposes the
association table of an AP it is hosting, so `WLAN(AP_IF).status('stations')`
returns the MAC of every connected client, up to 32.

This is not passive: a device has to actually join. But for an "arrived home" alert, having your phone auto-join the Phylax D1's network is a perfectly good way
to be told, and it costs nothing. The observer folds these in automatically
whenever an access point is running.

### So how does a camera know you are home?

Almost certainly one of three things, none of which is packet capture:

1. **It is on your network and sees your phone join.** A device already on the
   LAN can watch the association table or ARP traffic. The Phylax D1 can do the
   equivalent once it joins that network.
2. **Bluetooth.** Many do this, and it is the channel the Phylax D1 is best at.
3. **The phone app knows.** Geofencing on the phone, reported to the camera over
   the internet. Nothing radio-side is happening locally at all.

## What the radios are used for

### Radar: the background observer

The observer runs as a background service, alternating Bluetooth and WiFi scans
with a rest between them. It is not a scan button: because it keeps listening
while the device is doing something else, *time* becomes part of the evidence.

For each device it accumulates:

- how strong the signal is, and which way that is trending
- the best signal ever seen from it
- when it was first heard, and when it was last heard
- how many times it has been seen
- who made it, and what kind of thing it probably is

Scanning continuously would hold the radio permanently, prevent WiFi from
connecting, and drain the battery for no extra information, so the observer rests
between passes. The interval is configurable under *Settings → Radar*.

### Identifying a device

Two independent sources of evidence, in order of reliability.

**The advertising payload.** A Bluetooth advertisement carries a Bluetooth SIG
company identifier, service UUIDs, and often a name and transmit power. This is
the strongest signal available: it identifies the manufacturer even when the
address is randomized.

**The MAC prefix.** The first three bytes of an address are assigned to a
manufacturer by the IEEE. The Phylax D1 carries a subset of that registry covering
camera, IoT, phone and network vendors.

Two rules govern the result, and both matter:

- **A randomized address has no manufacturer.** Modern phones rotate their
  Bluetooth address specifically to prevent this kind of identification. When the
  locally-administered bit is set the device reports *randomised*: it does not
  guess a vendor, because there is nothing there to guess from.
- **An unknown prefix stays unknown.** Unrecognized prefixes show as the raw
  prefix, and unrecognized company identifiers as their number. On a tool whose
  purpose is telling you what something is, a confident wrong answer is worse than
  an honest blank.

Expect a smart-home device to identify as its *silicon* rather than its brand:
Espressif, Realtek, Tuya. That is the correct answer: it means "an ESP32-class
module", which narrows things considerably even though it is not a brand name.

### Presence: knowing when your own devices are home

A WiFi camera that knows when you get home is not doing anything exotic. It is
watching for a radio it recognises and noting when that radio appears.

Name a device in Radar and the Phylax D1 does the same thing. Named devices appear
in Presence as here or away, and arrivals and departures raise a notification.
Nothing is transmitted and no network is joined; it is passive listening. Name only
your own devices, or ones whose owner agreed.

A departure needs two consecutive missed passes before it is announced. Bluetooth
advertising is bursty and a wall is enough to lose a device for one pass, so a
single miss would produce constant false alarms.

Alerts for *unknown* devices are available but off by default. In any populated
area they fire constantly, and an alert that always fires is one you learn to
ignore.

### Locate: finding something physically

Pick a device and walk. The screen shows signal strength and, more usefully,
which way it is *moving*: warmer, colder.

There is deliberately no direction arrow. A single antenna cannot determine a
bearing; it can only tell you that a signal is stronger here than it was there.
Walking is what turns that into a location, and an arrow would imply a capability
the hardware does not have.

A rough distance appears when the device advertises its transmit power. Treat it
as an order of magnitude: walls, bodies and antenna orientation each move it by
meters.

### Wardriving: surveying access points

A survey of the access points around you, logged to a WiGLE-compatible CSV.

Each unique access point is recorded once, by BSSID, with its SSID, channel,
signal, encryption, and a GPS position and timestamp when a GPS module is fitted.

**Where it saves:** the SD card when one is mounted (`/sd/nova`), otherwise
onboard flash (`/Vela/nova`). An SD card is worth using: a survey is a great many
small writes. On flash the storage guard applies: a warning near 95% full and a
hard stop at 98%, so a survey cannot fill the disk out from under everything else.

## Staying unidentifiable

Two identifiers go out in the clear whenever this device joins a network, and
they are independent:

- **The MAC address**, in every frame.
- **The DHCP hostname**, in every lease request.

Randomizing one without the other achieves nothing: a fixed hostname re-links
your sessions however often the MAC changes. So *Settings → Security → Privacy →
Random ID* controls both together, and it is **on by default**. The cost is that
a network using MAC-based access control sees a new device each time, which is
what the switch is there for.

**Incognito** is a hard stop, not a request. Earlier it was a flag that Phylax D1
code checked, which meant anything else (the shell's own `wifi scan`, most
obviously) went straight past it and brought the radio back up. The lock now
lives underneath the OS network layer, so there is no path left that can quietly
re-enable a radio. It survives a reboot, because a privacy switch that forgets
itself is not one. From the shell it is `radio off` / `radio on`.

**Ghost mode** (*Privacy → What leaks → Select*) closes everything that speaks:
radios locked, web panel stopped, mesh beacon off, and a fresh identity armed for
when the radios come back. The observer keeps running, because listening
transmits nothing.

The *What leaks* screen is an inventory rather than a single "you are anonymous"
indicator, because that claim would be false. Anonymity is a set of channels, and
closing four of five is not anonymity: knowing which one is still open is the
useful part.

## Where the interesting ideas live

The observer's history is the raw material. These follow naturally from what is
already recorded:

- **A device that follows you.** Something seen across several places over a long
  span, that is not one of yours, is worth flagging. The first-seen, last-seen and
  sighting count this needs are already collected.
- **Rogue access points.** A familiar network name appearing with an unfamiliar
  BSSID falls straight out of the WiFi scan.
- **Channel congestion.** Which WiFi channels are busy, from the same data.
- **Devices on a joined network.** Once the Phylax D1 joins a network it has a full
  TCP/IP stack and can enumerate what is on it. That is a different capability
  from listening to the air, and it is the reliable way to find something that has
  no radio presence of its own.
