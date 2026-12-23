# Wi-Fi and networks

Wi-Fi is on the Pico 2 W, so these apps need no extra parts. They are all in the **Wireless** folder. The board uses
the 2.4 GHz band.

{{status:board|Scanning and joining run on a Pico 2 W from a terminal, and LAN has run from the D1's screen. The other screens here are tested on a computer.}}

## Join a network

{{screens:wifi-status|Joined, with the address and the signal.;wifi|The list after a scan.}}

1. Open **WiFi** and press the knob to scan.
2. Turn to your network and press.
3. Type the password, then hold the knob to finish.

The network is saved. Up to **four** networks can be saved at once.

- **A hidden network:** choose **+ Add network** at the top of the list and type its name.
- **Forget a network:** hold the knob on it. Saved networks have a **\*** next to them.
- **See the saved ones without a scan:** **System**, **Network**, **Saved**.
- **Join by itself at every start:** turn on **Join at boot** in **System**, **Network**.

In a terminal, the same things are `wifi scan`, `wifi connect`, `wifi list` and `wifi forget <name>`.

## See what is on your network

**LAN** checks the 254 addresses next to yours, one by one, and lists the devices that answer a ping. It works after
you have joined a network, and it lists up to 32 devices.

Your own device is marked **me**. The router is marked **gw**. Press on a device to ping it again.

Many phones and PCs ignore a ping. If something is missing here, it can still be on your network.

## Map access points with Wardrive

{{status:desk}}

**Wardrive** scans again and again while you move, and writes each new access point into a file. Hobbyists use
it to map Wi-Fi coverage. It only listens. It never joins anything.

{{screens:wardrive|Ten access points after three passes.}}

1. Open **Wardrive** and press the knob to start.
2. Walk, or let somebody else drive.
3. Press again to stop.

The file is `/nova/logs/wardrive-0.csv`, and the next one is `wardrive-1.csv`. It is written in the format that
[WiGLE](https://wigle.net), a public map of networks, takes. An upload has not been tried yet.

- **With a [GPS](phylaxd1-mod-gps.md)**, each line also says where. Without one, the position is left blank.
- **It saves on the board**, not on a card. It warns you when the memory is 95% full and stops at 98%.

[Move the file to your computer](phylaxd1-files.md#move-files-to-and-from-a-computer) afterwards.

## What it cannot do

The Pico 2 W's radio cannot record other people's Wi-Fi traffic, and it cannot see phones that are only
nearby. No update will change that. [What the radios can see](phylaxd1-radio.md) explains why.
