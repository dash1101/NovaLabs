# Commands

You type these in a [terminal](install.md#2-open-a-terminal). `d1` is short for `phylaxd1`, and the old name `novad1` works
too. `d1 help` prints a shorter list on the device.

`sudo` in front means it changes the device and asks for your password.

## The screen

| Command | What it does |
|---|---|
| `sudo d1 setup` | Makes the folders, checks the pins, and starts the screen at every power-on |
| `d1 service start`, `stop`, `restart` | Turns the screen's software on or off |
| `d1 service status` | Says if it is running |
| `d1 display` | Shows the kinds of screen |
| `d1 display ssd1309` | Sets the kind. Also `sh1106`, `ssd1306` and `auto`. |
| `d1 display test` | Tries each kind on the screen, so that you can pick |
| `d1 gui` | Runs the screen from this terminal, until you press Ctrl+C |

## Parts and pins

| Command | What it does |
|---|---|
| `d1 status` | The board, the storage, the pin map and the memory |
| `d1 scan` | Every part, and if it answered |
| `d1 pins` | Every pin, and who chose it |
| `d1 pins check` | Looks for mistakes in the pin map |
| `d1 pins set <name> <gpio>` | Moves a pin |
| `d1 pins clear <name>` | Puts a pin back |

## The home screen

| Command | What it does |
|---|---|
| `d1 style folders`, `gallery`, `menu` | How the home screen looks |
| `d1 apps` | Every app, its folder, and if it is ready |
| `d1 apps hide <name>`, `show <name>`, `reset` | Which apps you see |
| `d1 apps install <address>`, `remove <name>` | Adds or removes [an app somebody made](own-app.md) |
| `d1 fav add <name>`, `remove <name>`, `list` | Your favorites |

## Lock, radios and messages

| Command | What it does |
|---|---|
| `d1 pin set <6 digits>` | Sets a PIN for the screen |
| `d1 pin auto <seconds>` | Locks by itself. 0 means never. |
| `d1 pin clear` | Removes the lock |
| `d1 incognito on`, `off`, `status` | Turns Wi-Fi and Bluetooth off, and keeps them off |
| `d1 notify <text>` | Shows a message on the screen |
| `d1 logs` | The last 20 lines of the log. `d1 logs 60` shows more. |

## Looking under the hood

| Command | What it does |
|---|---|
| `d1 shot` | Prints the picture on the screen as text |
| `d1 tap cw`, `ccw`, `sel`, `hold`, `back`, `home` | Presses a control from the terminal |
| `d1 perf` | How long it takes to draw the screen |
| `d1 selftest` | Checks that the screens can read other commands |
| `d1 wifiprobe` | Explains why this board cannot record Wi-Fi traffic |

## Commands for the radios

These belong to RPCortex, and the apps use them too.

| Command | What it does |
|---|---|
| `subghz status` | Is the CC1101 there, and what is the frequency? |
| `subghz freq 433.92` | Sets the frequency |
| `subghz rx 5` | Listens for 5 seconds and keeps one recording |
| `subghz tx last` | Sends the last recording |
| `subghz tx @/nova/codes/subghz/gate.sub` | Sends a file |
| `lora status` | Is the LoRa radio there, and how is it set? |
| `lora config 915 7 500 5` | Frequency, spreading factor, bandwidth, coding rate. [Set this before you send](mod-lora.md#set-it-up-before-you-send). |
| `lora send 48656c6c6f` | Sends bytes, written in hex. This one says "Hello". |
| `lora recv 10` | Listens for 10 seconds |
| `nfc status 0 1` | If you added an NFC reader: is it there? The numbers are the pins for SDA and SCL. |
| `nfc read 5 0 1` | Waits 5 seconds for a card |
| `ibutton read 2` | Reads a key on GPIO 2 |
| `sd status`, `sd mount`, `sd unmount` | The card slot |
| `badusb hello.txt` | Types a script into the computer |
| `bt scan le 5`, `bt scan classic 5` | Looks for Bluetooth devices |
| `btaudio status` | The Bluetooth speaker |

## Useful RPCortex commands

| Command | What it does |
|---|---|
| `wifi status`, `wifi scan`, `wifi connect` | Wi-Fi |
| `ntp sync` | Sets the clock from the internet |
| `ls`, `cat`, `cp`, `mv`, `rm`, `mkdir` | Files |
| `download` | Shows the board as a USB drive |
| `df`, `free` | Room for files, and memory |
| `pkg list`, `pkg search` | What is installed, and what you can install |
| `reboot` | Restarts the board |
| `help` | All of them. `help wifi` explains one. |

The [RPCortex documentation](../rpcortex/commands.md) has the rest.

## Settings without a menu

A few settings only exist here. The names start with `NovaD1`, the device's old name.

| Setting | What it does | Default |
|---|---|---|
| `Apps.NovaD1_SubRepeats` | How many times **Fire** sends a code, from 1 to 10 | 3 |
| `Apps.NovaD1_BattDiv` | What the battery resistors divide by, a whole number | 2 |
| `Apps.NovaD1_LowPct` | The battery counts as low from this percentage | 15 |
| `Apps.NovaD1_Music` | The folder that Media opens | `/nova/music` |

Set one with `reg set`, for example `reg set Apps.NovaD1_LowPct 20`.
