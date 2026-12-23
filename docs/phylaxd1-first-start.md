# First start

Your screen, knob and buttons are wired and the software is installed. Now turn the screen on.

## Turn on the screen

```
d1 service start
```

A ring opens on the screen, then the name **Phylax D1**, then a short list of checks. After about five seconds you see the
home screen.

{{screens:boot|The checks at the start. A plus is good, a minus is "not there, and that is fine".;home|The home screen.}}

A minus next to **Power** or **Network** is not a fault. It means there is nothing to report.

**Still dark?** Read what the terminal said.

- **No panel answered on I2C** means that the board cannot find the screen. That is a wire. Go to
  [the screen is dark](phylaxd1-fix.md#the-screen-is-dark).
- **Panel** and a name means that the wires are right, and the setting for the kind of screen is probably wrong.

There are three kinds of screen, and the software cannot tell which one you have. Run this and watch it:

```
d1 service stop
d1 display test
```

It tries each kind for four seconds and shows its name. Then tell it which one you could read, for example:

```
d1 display sh1106
d1 service start
```

If nothing shows at all, go to [the screen is dark](phylaxd1-fix.md#the-screen-is-dark).

## Try the knob

Turn it. The big picture in the middle changes. Press the knob to open a folder, and press **Back** to leave
again. If it turns the wrong way inside the menus, open **System**, then **Display**, and press on **Encoder** to flip it.

[Find your way around](phylaxd1-controls.md) explains the rest of the controls.

## Start by itself

This makes the screen come on every time the board has power, without a computer:

```
sudo d1 setup
reboot
```

It also makes the folders for your files, and puts three harmless example scripts in place for
[BadUSB](phylaxd1-badusb.md). Running it again later is safe.

You can unplug the board now and use any USB charger.

## Set the clock

The Pico 2 W forgets the time when it loses power. With Wi-Fi, set it from the internet:

- On the device: **System**, **Settings**, **Clock**, **Sync Clock**.
- Or in the terminal: `ntp sync`

If the hour is wrong, change **Timezone** on the same screen. To join Wi-Fi by itself at each start, turn on
**Join at boot** in **System**, **Network**.

## Next

- [Find your way around](phylaxd1-controls.md): the controls, the home screen and typing.
- [Add a part](phylaxd1-modules.md): a radio, NFC, GPS and more.
