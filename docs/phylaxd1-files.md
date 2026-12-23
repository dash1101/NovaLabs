# Files and saved codes

Everything you record or save stays on the board, in its own memory. It is still there after a restart.

## Where things are

| Folder | What is in it |
|---|---|
| `/nova/codes/subghz` | Radio recordings, as `.sub` files |
| `/nova/codes/nfc` | Saved cards, as `.nfc` files |
| `/nova/codes/totp` | Keys for two-factor codes |
| `/nova/badusb` | BadUSB scripts |
| `/nova/scripts` | Scripts of RPCortex commands |
| `/nova/apps` | Apps you [made yourself](phylaxd1-own-app.md) |
| `/nova/music` | Songs, unless you chose another folder |
| `/nova/logs` | Wardrive files |
| `/nova/waypoints.txt` | Places you saved with the GPS |
| `/sd` | The [microSD card](phylaxd1-mod-sd.md), when there is one |

If a folder is not there yet, make it in a terminal, for example with `mkdir /nova/music`.

The folder is called `nova` because the Phylax D1 used to be the Nova D1. The name stays, so that nobody's files
get lost.

## Look around on the device

{{screens:files|The board's own memory, and the card.}}

Open **Files** in **Tools**. Press to open a folder or read a file. **Back** goes up. Hold the knob to delete. A
folder has to be empty before you can delete it.

It cannot copy or rename. Use a terminal for that, with `cp` and `mv`.

## Move files to and from a computer

### With RPC Studio

[RPC Studio](https://rpc.phylaxlabs.app/tool) shows the board's files in your browser. Connect the board, open
**Files**, and drag things in and out. This is the easiest way.

### As a USB drive

The board can also show up as a small drive.

**From the board to the computer:**

```
cp /nova/codes/nfc/card_04a1b2c3.nfc /usb/
download
```

**From the computer to the board:** type `download` and copy your files onto the drive called **RPCORTEX**. Press a key in the
terminal when you are done. The files are now in `/usb`. Move them to where they belong:

```
mv /usb/gate.sub /nova/codes/subghz/
```

The drive is a tray for passing things over. It only shows what is in `/usb`, not the whole board.

### On a card

You can read a card, but not write to one. So a card brings files in. Copy them over with `cp /sd/gate.sub /nova/codes/subghz/`.

## Room

A Pico 2 W has about 1.8 MB for files, and packages use some of it. The **Files** app shows how much is free, and so does the
command `df`.

## Your Flipper Zero files

`.sub`, `.nfc` and BadUSB files use the same format here. [With a Flipper Zero](phylaxd1-flipper-map.md) says what
works in which direction.
