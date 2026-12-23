# BadUSB

Plugged into a computer, the Phylax D1 can act as a keyboard and type out a script you saved. People use it to set up
new machines, and to show how a stranger's USB stick can be dangerous.

{{status:desk|The app is written and tested on a computer. Typing into a real computer from the D1's screen has not been tried yet.}}

> **Only use it on a computer that is yours, or where you have permission.** It types into whatever window is
> open, very fast, and it cannot see what happens.

## Run one

1. Plug the Phylax D1 into the computer.
2. On the computer, click where the text should go. An empty text file is a good start.
3. Open **BadUSB** in **Tools**, pick a script and press.
4. It asks first. Choose **Run**.

`sudo d1 setup` puts three harmless examples in place: one types a line, one shows off the features, and one locks a
Windows PC.

> **A known fault in 1.9.0:** the row you are on is a blank white bar, because the name is drawn in the same color as the
> bar. The question that follows does show the name, so read it before you choose **Run**.

## Write your own

Scripts are text files in `/nova/badusb`. They use DuckyScript, a simple language with one command on each line:

```
REM Opens Notepad on Windows and says hello
DELAY 500
GUI r
DELAY 500
STRING notepad
ENTER
DELAY 1000
STRING Hello from a Phylax D1!
ENTER
```

| Line | What it does |
|---|---|
| `REM` | A note to yourself. It is skipped. |
| `DELAY 500` | Waits 500 milliseconds |
| `STRING hello` | Types the text |
| `ENTER`, `TAB`, `ESC` | Presses that key |
| `GUI r` | Holds the Windows or Command key and presses r |
| `CTRL ALT DELETE` | Presses keys together |

Most Flipper Zero scripts run as they are, including `HOLD`, `REPEAT` and `ALTSTRING`. A script can be up to 8 KB. Leave
a longer `DELAY` when a computer is slow to open something.

## From a terminal

```
badusb hello.txt
usbmode
```

The first one runs a script. The second one shows what the USB port is doing. The keyboard and the
[USB drive](phylaxd1-files.md#move-files-to-and-from-a-computer) cannot be on at the same time.
