# NFC reader (PN532)

NFC is the short-range radio in tap cards, key tags and phone stickers. With a **PN532** module you can see what kind of card you have, and save what is on it.

The reader is optional. The recommended parts do without it, and you can add it at any time.

{{status:newer}}

## What to expect

We measured this on our own breadboard in December 2026, with that newer software:

- **Finding a card:** a card that lay still on the reader was found 150 times out of 150.
- **Reading and saving:** a whole MIFARE Classic 1K card with well-known keys takes about 4 to 5 seconds.
- **Hold the card still for all of that time.** A card that moves may be read only in part, or not at all.
- **It reads and saves, and that is all.** It cannot imitate a MIFARE Classic card, so it does not replace the card.

## Before you buy one

Elechouse, the maker of the common red board, warns that there are copies which perform badly.
Buy from a shop that takes parts back.

## Set the switches first

The PN532 can talk in three ways, and it has two tiny switches to choose one. The Phylax D1 needs **I2C**. The setting is usually
printed next to the switches. On most red "V3" boards it is switch 1 on and switch 2 off. Go by what is printed on yours.

## Wires

{{wires:nfc}}

The two data wires go to the same pins as the screen's. That is right. They share them.

## Test it

Open **System**, **Hardware**. **NFC** should say **ok**. In a terminal, give the two pins as well:

```
nfc status 0 1
```

## Read a card

{{screens:nfc-read|After Read: the card's number and its kind.;nfc-dump|After Dump & save.}}

1. Open **NFC** in **Wireless**.
2. Hold the card flat on the antenna, the big square on the module.
3. Choose **Read**. It waits up to five seconds.

You see the card's number, called the UID, and what kind of card it is.

## Save a card

**Dump & save** reads the memory as well, and writes a file. Keep the card still until it says **Saved**.

- **NTAG and MIFARE Ultralight** tags are read in full.
- **MIFARE Classic** cards are locked in blocks. The app tries the well-known factory keys. Blocks with another key stay
  unread, and the file marks them with `??`.
- **Other cards**, such as bank cards, only give their number.

The files are in `/nova/codes/nfc`, with names like `card_04a1b2c3.nfc`. It is the Flipper Zero format.

## What it cannot do

- It cannot write to a card, and it cannot imitate one.
- The app has no list of saved cards. Look in **Files**.
- It cannot read 125 kHz fobs, the older kind of building key. That is a different radio.

Only read cards that are yours.

## If it does not work

- **no reader**: check the switches, then the wires. Unplug the board after you change a switch, because the PN532 only looks at them when it
  gets power.
- **No card**, or only part of it was read: lay the card flat on the reader and do not move it. Metal behind the module makes it worse.
