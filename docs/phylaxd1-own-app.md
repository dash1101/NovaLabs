# Make your own app

An app for the Phylax D1 is one small text file. It gives you an icon on the home screen, and a list of commands behind it. You do not have to
program anything.

## Your first app

Make a file called `checkup.napp` with this in it:

```
app.name: Checkup
app.ver: 1.0
app.category: System
app.kind: rows

Memory = free
Storage = df
Set the clock = ntp sync
Wi-Fi = wifi status
```

Copy it to `/nova/apps` on the board. If that folder does not exist, make it with `mkdir /nova/apps`.
[Files and saved codes](phylaxd1-files.md#move-files-to-and-from-a-computer) shows how to get a file across. Then type `d1 apps`, which looks for new apps, and go to the home
screen.

Each line is one row in the app: a name, an equals sign, and the command it runs. The answer appears on the screen, and you can scroll through it.

## The lines at the top

| Line | What it does |
|---|---|
| `app.name` | The name under the icon. The only one you must have. |
| `app.ver` | A version, for `d1 apps` |
| `app.category` | The folder: `Wireless`, `Sensors`, `Tools`, `System` or `Testing`. It is `Tools` if you leave it out. |
| `app.kind` | Always `rows` |

A line that starts with `#` is a note for people.

## What you can use

You can run every command that is **part of RPCortex**: `wifi`, `subghz`, `lora`, `nfc`, `bt`, `ls`, `cat`, `df`, `ping`, `ntp`, `script` and so
on.

You cannot run commands that come from **another package**, such as `calc` or `i2cscan`. They work in a terminal, but not from an app.

For more than one command in a row, write a [script](phylaxd1-apps.md#scripts) and start it from your app:

```
Good morning = script /nova/scripts/morning.rps
```

## Some ideas

One button for each code you use at home:

```
app.name: My house
app.category: Wireless
app.kind: rows

Gate = subghz tx @/nova/codes/subghz/gate.sub
Lamp on = subghz tx @/nova/codes/subghz/lamp_on.sub
Lamp off = subghz tx @/nova/codes/subghz/lamp_off.sub
```

This works for codes you recorded and saved on the device. They are sent on the frequency the radio is set to, so set that first in the Sub-GHz app if a
code needs another one.

## Limits

- Eight apps, with up to twelve rows each
- A file of up to 2 KB, with the `app.` lines in the first 512 characters

## Share it

If your file is on the web, somebody else can install it with one command. The address must end in the file's name:

```
d1 apps install https://example.com/checkup.napp
d1 apps remove app_checkup
```

Only install apps from people you trust. An app runs commands on your device.

## If it does not show up

`d1 apps` lists every app, and says **bad file** if something is wrong with yours. Press on its icon to read what.

Python apps from the [older MicroPython build](phylaxd1-v1.md) do not run here.
