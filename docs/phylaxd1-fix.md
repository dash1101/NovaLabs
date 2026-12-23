# Something is wrong

Find what you see, and try the steps in order.

## The screen is dark

1. **Is it on?** Touch the knob. The screen goes dark after two minutes by itself.
2. **Is the software running?** In a terminal:

   ```
   d1 service status
   ```

   If it says **stopped**, type `d1 service start` and read what it says.
3. **"No panel answered on I2C"** means that the screen is not found. Check its four wires. SDA and SCL are swapped more often than anything else. SDA
   goes to GPIO 0 (pin 1), and SCL to GPIO 1 (pin 2).
4. **It is found, but still dark.** The setting for the kind of screen is wrong. Type `d1 service stop`, then `d1 display test`, and
   [set the one you can read](phylaxd1-mod-screen.md#pick-the-right-kind).

## The picture is shifted or torn

The same thing: wrong kind of screen. The SH1106 and the SSD1306 are easy to mix up. Run `d1 display test`.

## The knob or a button does not work

- **It turns the wrong way**: **System**, **Display**, **Encoder**.
- **Nothing happens at all**: check that the GND of the knob is connected.
- **It goes back or home all the time**: a four-legged button needs a quarter turn.

Is it the wiring or the software? You can press the controls from a terminal. If this moves the screen, the software is fine:

```
d1 tap sel
d1 tap back
```

## A part does not answer

1. Unplug the board, and check the wires on the [part's own page](phylaxd1-modules.md).
2. Check its power. Most parts need 3.3 V.
3. Open **System**, **Hardware**, and hold the knob to look again.
4. Check the pins: `d1 pins` shows what the software expects, and `d1 pins check` finds clashes.

An app with **a line through it** means that its part was not found, or has no pin. Press it to read which.

The apps say **Set them in System, Hardware**. That screen only shows the pins. To change one, use `d1 pins set` in a terminal.

## The board restarts by itself

Most often it is power. Radios need the most when they send.

- Use a short USB cable and a good charger.
- Take the parts off, and add them back one by one.
- Stay under 300 mA for everything on the 3.3 V pin.

`logdump` shows what the board wrote down before it restarted.

## A command is refused

- **"changes the system. Run it with sudo"**: put `sudo` in front. It asks for the password you chose at the first start.
- **"sudo needs a password and this job has no terminal"**: the screen wants to do something that needs your password. Type
  `sudo -v` in a terminal, and try again within five minutes. After `sudo d1 setup` and a restart, this does not come back.
- **"needs an admin account"**: you are signed in as `guest`. Sign in as `root`.

## Wi-Fi does not join

- The board only uses **2.4 GHz**. A network with only 5 GHz does not show up.
- **Wrong password**: hold the knob on the network to forget it, and join again.
- **Radio unavailable**: is **Incognito** on? Hold **Home** and look.

## The clock is wrong

The board forgets the time without power. Open **System**, **Settings**, **Clock** and choose **Sync Clock**. If only the hour is wrong, change
**Timezone**.

## An update did not work

- **It says the package is running**: `d1 service stop`, then try again.
- **"Checksum mismatch"**: the list of packages is old. Type `pkg update` and try again.
- **It does not fit in memory**: restart the board and install before you start anything else.

## The screen is locked and I forgot the code

In a terminal:

```
d1 pin clear
```

## Start fresh

From mild to strong:

1. `d1 service restart` starts the screen again.
2. `reboot` restarts the board.
3. **Reset settings**, in **System**, **Settings**, puts every setting back. That includes saved Wi-Fi networks and pins you moved. Your files
   stay.

## Ask for help

Collect these first. They answer most questions:

```
d1 status
d1 scan
d1 pins
d1 logs
```

Then [get in touch](https://phylaxlabs.app/contact).
