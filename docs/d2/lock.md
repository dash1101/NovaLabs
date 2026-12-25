# The lock

What a PIN or a password on the Phylax D2 protects, and what it does not. The D2 is a prototype that has not been built, so
this guide describes its software as it runs in the simulator.

{{fcc}}

**See it:** in the [D2 simulator](https://phylaxlabs.app/d2-sim/), press **Set it up from the start** and choose a PIN. Later,
press Power to lock it. **Look at the lock screen** shows a message coming in while it is locked.

## Set a code

Open **System**, **Settings**, **Lock**. A PIN has 4 to 8 digits. A password has 4 letters or more. The same code allows changes
to the system, such as installing an app.

The D2 locks when you press Power, and it is locked after every start. It also locks by itself after a minute without a key.
**Lock by itself** makes that 30 seconds, 2, 5, 15 or 30 minutes, or never. What was open is there again after the code, also a message that is half written.

It waits while you follow a route, record or play a memo, or while a ring or an SOS is going on, and locks as soon as that ends. A sub-GHz recording
or a file being sent holds it back for a minute at most. A timer and a GPS track go on under the lock.

**Unlock without OK** is on at first: a PIN opens the screen with its last digit. Switched off, you press OK after the PIN, and
the screen does not show how long the PIN is.

## What it protects

- **The screen.** Without the code nobody opens messages, contacts, places or files on it.
- **Guessing.** After 5 wrong tries on the D2's own keys, each further try has to wait: 30 seconds at first, up to an hour. A
  keyboard or a computer has 5 tries in all. After that only the D2's own keys count. Wrong tries never erase anything.

## What it does not protect

> **Messages and keys are not encrypted in the D2's storage yet.** Somebody who opens the case and reads the memory chip can
> have them, with or without your code. The memory card can be read in any computer.

- A computer that has already logged in stays logged in when the screen locks.
- Without the code, somebody can still answer a ring, send an SOS and restart the D2. After a restart it is locked again.

## On the lock screen

Press **Down** for the list of notifications: who each one is from, what kind it is and when it came. It never shows what a message says.
A group message does not name the group, and somebody you do not know is **Someone new**. **OK** on one asks for the code, then opens it.

Names are shown at first. Switch off **Names on the lock screen** in Settings, Lock to hide them in the list, in the note about a new
message and on a ring. An SOS always shows its name.

## Let a computer log in

**Computers may log in** is off at first, and setting a code does not turn it on. It is for people who use the D2 from a
computer's terminal. It needs a password of 8 or more with a letter in it, never a PIN. That can be the lock's own password or a separate
one. Switching it off ends every open session.

## Unlock from a computer

This is for a D2 that lies on its cable at your desk.

1. Let the D2 [trust the computer](backup.md#trusted-computers).
2. In Settings, Lock, switch on **Unlock from a computer**. It is off at first.
3. Pull the cable and plug it in again. Then run `rpc unlock` on that computer. It asks for the password of the D2's account and for the D2's code.

The D2 shows each time it was unlocked this way, and by which computer. It still needs the code. Somebody who has both the computer and
the D2 has only the code left to guess. `rpc` is part of RPC Studio, and the version that
can do this is not out yet.

## If you forget the code

Nobody can open the D2 then, and Phylax cannot either. The only way on is to
[erase it](backup.md#without-the-code).
