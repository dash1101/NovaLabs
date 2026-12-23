# Bluetooth

Bluetooth is on the Pico 2 W, so these apps need no extra parts. They are in the **Wireless** folder. A scan takes about 12
seconds.

{{status:board|Scanning runs on a Pico 2 W from a terminal, with bt scan. The screens on this page are tested on a computer.}}

## See what is nearby

Open **BLE**. It scans once and lists what it hears, with the strongest signal first. The number is the signal: -50 is
very close, and -90 is far away.

{{screens:ble|Three devices nearby.;ble-device|One of them, opened.}}

Press on a device to see its address, how strong it is and when it was last heard. Hold the knob to scan again.

**(random)** means the device hides its real address. Most phones do.

## Give a device a name

Open a device and choose **Name it**. From then on it has a **\*** in the lists, and it appears in **Presence**.

Name your own things, or ask first. There is room for about four.

## Find a lost gadget

Open a device and choose **Locate**. Walk around and watch the bar and the word next to it.

{{screens:locate|A bar, the signal, and warmer or colder.}}

- **warmer** means you are getting closer, and **colder** means further away.
- It updates once per scan, so walk slowly and give it time.
- There is no arrow. One antenna can hear how loud something is, but not where it comes from.

## Keep looking with Radar

**Radar** is the same list, but it keeps scanning. Hold the knob to change what it shows: all, LE, BR (the older kind of Bluetooth), or only
the devices you named.

**Radar setup**, the top row, has three settings:

- **Scan every**: 8, 20 or 60 seconds between scans.
- **Tell me**: a message when a named device comes or goes.
- **New devices**: a message for every new device. In a busy place that is a lot of messages.

## Know who is home with Presence

**Presence** lists only the devices you named, as here or away. You get a message when one arrives or
leaves.

It only watches while this screen, or Radar, is open. It does not run in the background.

## Ping a phone

The top row of **BLE** is **Ping a phone**. For ten seconds it sends the signal that earbuds send when you
open their case, so a phone nearby may show a pairing card. Choose **iPhone** or **Android** and press.

Use it on your own phone. **Back** stops it at once.
