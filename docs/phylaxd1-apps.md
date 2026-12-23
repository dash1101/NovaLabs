# Apps and tools

These apps need no extra parts. They are in the **Tools** folder, except where it says otherwise.

## Two-factor codes (TOTP)

Many websites ask for a six-digit code when you sign in. **TOTP** shows those codes, like an authenticator app on a
phone.

{{screens:totp|Before the first account is added.}}

1. On the website, choose to set up an authenticator app, and look for "enter the key by hand". You need that key.
2. Open **TOTP** and press the knob.
3. Type a name, then the key. Hold the knob to finish each one.

Turn the knob to switch between accounts. Hold it to delete one.

It can be easier to do this from a computer. Put a text file with the key in `/nova/codes/totp`, for example
`github.txt`. See [Files and saved codes](phylaxd1-files.md).

> **The clock must be right**, or the codes will be wrong. And the keys are saved as plain text, so anybody who has
> the device can read them. Keep another copy of anything important.

## Small apps

| App | What it does |
|---|---|
| **Timer** | Counts down from 15 seconds to an hour, then beeps. Keep it open while it runs. |
| **Torch** | Makes the whole screen white. Turn the knob to set how bright. |
| **Dice** | Rolls a die with 4 to 100 sides |
| **Counter** | Counts up when you press. Hold to start again at zero. |
| **Base Conv** | Shows a number in decimal, hex and binary |
| **Clock** | The time. Turn the knob for a stopwatch, which keeps running when you leave. In **Sensors**. |

## Messages from the device

When something happens, such as a timer or a new message, a banner shows for three seconds. With a
[buzzer or motor](phylaxd1-mod-buzzer.md) you hear or feel it too.

- **Alerts** keeps the last 20, until the next restart.
- **Logs** keeps the last 60 lines, even after a restart.

You can send one yourself from a terminal: `d1 notify Tea is ready`

## Commands without typing

**Commands** is a list of twelve ready-made questions, such as memory, storage and pins. Every one of them only
looks. None of them changes anything.

## The shell

**Shell** is the RPCortex command line on the small screen. Hold the knob to type a command, then press to run
it. Pressing with nothing typed shows your last commands.

For more than a few words, use a computer. [Commands](phylaxd1-commands.md) lists what you can type.

## Scripts

A script is a text file with one command on each line. Put it in `/nova/scripts` with a name that ends in
`.rps`. It appears in **Scripts**, where you can run it, read it or delete it.

```
# morning.rps
ntp sync
wifi status
df
```

## The App Store

**App Store** lists the packages for RPCortex and installs them over Wi-Fi. A **\*** marks what you have, and a **^** marks one
with a different version online. Hold the knob to fetch the list again.

Most of these packages are commands for the terminal, not apps with a picture on the home screen. You can also
[browse them on the web](https://rpc.phylaxlabs.app/packages). To add your own icon to the home screen, see
[Make your own app](phylaxd1-own-app.md).

## When you want to look inside

These are in **System**, except Resources.

| App | What it does |
|---|---|
| **Resources** | Network, memory and how busy the board is. In **Tools**. |
| **Hardware** | Every supported part, and whether it answered |
| **Sys Check** | Nine quick tests of the whole device |
| **Repair** | Simple fixes: look for parts again, reset the screen, rejoin Wi-Fi |
| **Tasks** | What is running, and what starts by itself |
