# Install the software

> **The Phylax D1's software is being rebuilt.** The old version can't be installed right now, and the new one will be back here soon.
> A D1 that already has it keeps working.

There are two steps. First you put RPCortex, the operating system, on the Pico 2 W. Then you add the
Phylax D1 with one command. It takes about ten minutes.

## 1. Put RPCortex on the board

1. Open [Get RPCortex](https://rpc.phylaxlabs.app/get). Choose version 2 and the **Pico 2 W**, and download the
   file. Its name ends in `.uf2`.
2. Hold down the **BOOTSEL** button on the Pico 2 W while you plug it into your computer. Then let go.
3. A small drive appears on your computer. Drag the `.uf2` file onto it.
4. The drive goes away and the board restarts. That is normal.

You need RPCortex **2.0.1217 or newer** for this version of the Phylax D1.

## 2. Open a terminal

The board talks to you as text, over the USB cable. Any of these works:

- [RPC Studio](https://rpc.phylaxlabs.app/tool), in Chrome or Edge. There is nothing to install.
- **PuTTY** on Windows. Choose Serial, your board's COM port, and a speed of 115200.
- `screen` or `picocom` on Linux or a Mac.

[Open a terminal](../rpcortex/terminal.md) shows each one step by step, and how to find your port.

Press Enter if you see nothing.

## 3. Answer five questions

The first start asks you for:

1. **A password** for the main account, called `root`. Don't lose it. You need it to install things.
2. **Your name**, if you like.
3. **A name for the board.** It is `vela` if you leave it blank.
4. **Wi-Fi.** Say yes, pick your network and type its password. Say yes to reconnecting at every start, too.
5. **Your time zone**, as hours from UTC. New York in winter is `-5`.

## 4. Install the Phylax D1

Type these two lines, one after the other:

```
pkg update
sudo pkg install phylaxd1
```

`pkg update` fetches the list of packages. `sudo` means "I'm allowed to change this device", so it asks for the
password you just chose. The download is about 350 KB.

That's it. You now have a command called `phylaxd1`. Its short name is `d1`, and that is what these guides use.
To check, type:

```
d1 status
```

It should name your board and say that the pin map is valid.

Next: the [first start](first-start.md).

## If it did not work

- **"changes the system. Run it with sudo"**: put `sudo` in front of the command.
- **It cannot reach the network**: check with `wifi status`. Join with `wifi connect`, and it asks for the network
  and the password.
- **It says your RPCortex is too old**: run `sudo update install`, let it restart, and try again.
- **More help** is in [Something is wrong](fix.md).
