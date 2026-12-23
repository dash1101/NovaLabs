# Settings, lock and radios off

The settings are apps in the **System** folder. A change is saved when you press **Back**.

{{screens:display|Display;home-settings|Home;security|Security}}

## Display

| Setting | What it does |
|---|---|
| **Brightness** | How bright the screen is |
| **Dim After** | Seconds until it goes dim. The default is 30. |
| **Screen Off** | Seconds until it goes dark. The default is 120. |
| **Invert** | Swaps light and dark |
| **Encoder** | Flips the direction of the knob |
| **Panel** | The kind of [screen](phylaxd1-mod-screen.md). It needs a restart of the screen: `d1 service restart` |

## Home

**Layout**, **Manage Apps**, **Favourites** and **Name** shape the [home screen](phylaxd1-controls.md#the-home-screen).
**Notify** turns messages on or off. **Alert LED** and **Buzz** choose [how you notice them](phylaxd1-mod-buzzer.md).

## Network

**WiFi** and **Saved** open the [Wi-Fi apps](phylaxd1-wifi.md). **Radio** turns [Wi-Fi and Bluetooth
off](#turn-wi-fi-and-bluetooth-off). **Join at boot** connects by itself at every start.

## Settings

| Row | What is in it |
|---|---|
| **Clock** | Set the time, the time zone, 24-hour time and the processor speed, or **Sync Clock** from the internet |
| **Versions** | Which board, which RPCortex and which Phylax D1 you have |
| **Device ID** and **Owner** | The names you see in the terminal |
| **Reboot** | Restarts the board |
| **Reset settings** | Puts every setting back to its default and restarts. Your files stay. |

The time zone is in whole hours, so a zone like UTC+5:30 cannot be set exactly.

## Lock the screen

1. Open **System**, then **Security**.
2. Press on **Lock type** until it says **pin** or **password**.
3. Choose **Change code**. For a PIN, turn to each of the six digits and press for the next one. Hold the knob when you
   are done.
4. Set **Auto-Lock** if it should lock by itself after a while.

To lock it right away, hold **Home** and choose **Lock**.

The same from a terminal:

```
d1 pin set 482915
d1 pin auto 300
d1 pin clear
```

> **What the lock is good for:** it keeps curious hands off the screen. It does not protect the files or the terminal, and it is
> not on right after a restart. Somebody with a USB cable can still get in. If you forget the code, `d1 pin clear` removes it.

## Turn Wi-Fi and Bluetooth off

**Incognito** switches Wi-Fi and Bluetooth off and keeps them off, even after a restart. Nothing on the device can
turn them on again until you do.

- On the device: hold **Home**, then **Incognito**. Or use **Radio** in **System**, **Network**.
- In a terminal: `d1 incognito on` and `d1 incognito off`

It covers the two radios on the Pico itself. The add-on radios and the NFC reader only send when you tell them to, and
Incognito does not block them.
