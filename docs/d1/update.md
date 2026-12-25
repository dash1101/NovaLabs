# Update or remove

> **The Phylax D1's software is being rebuilt.** The old version can't be installed right now, and the new one will be back here soon.
> A D1 that already has it keeps working.

## See if there is an update

Open **Updates** in **System**. It checks both the Phylax D1 and RPCortex over Wi-Fi.

{{screens:updates|Both are up to date.}}

In a terminal, the same answers come from `pkg update` followed by `pkg info phylaxd1`, and from `update check`.

## Update the Phylax D1

In a terminal:

```
pkg update
sudo pkg install phylaxd1
```

If the screen starts by itself (you ran `sudo d1 setup`), it goes off for a moment and comes back by itself. If you
started the screen by hand, stop it first with `d1 service stop`, and start it again afterwards with `d1 service start`.

Your settings, your saved codes and your files stay where they are.

### From the screen

When there is a new version, press the knob in **Updates**. The board restarts, installs it, and restarts again.

This only works on a board that signs in by itself. Otherwise the install would wait at a password that nobody can type. To allow it,
run `sudo autonomy on` in a terminal. Then anybody with a USB cable is signed in too, so think about whether you want that.

## Update RPCortex

```
sudo update install
```

It downloads the new version, checks it, and restarts. If a new version does not start, the board goes back to the old
one.

## Coming from the Nova D1

Before December 2026 the Phylax D1 was called the Nova D1, and its package was `novad1`. This moves you over:

```
sudo update install
pkg update
sudo pkg upgrade
```

`pkg upgrade` puts `phylaxd1` in the place of `novad1`, with your settings and files. The commands `novad1` and `d1` still
work.

## Take it off

```
d1 service stop
sudo pkg remove phylaxd1
```

What is left is an ordinary RPCortex board. Your files in `/nova` stay, so you can install the Phylax D1 again later and carry
on. If you ran `sudo d1 setup`, the board still tries to start the screen when it powers on. See the list with `service list`, and remove
that line by its number, for example `sudo service remove 1`.
