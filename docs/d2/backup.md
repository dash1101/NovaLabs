# Backups, computers and factory reset

How to keep a copy of what is on a Phylax D2, which computers it trusts, and how to erase it. The D2 is a prototype that has not been built,
so this guide describes its software, and none of it has run on a real device.

{{fcc}}

## Back up

Open **System**, **Settings**, **Backup**, and choose a password of 8 letters or more. The D2 is to write one encrypted file to the
memory card. The part that writes to the card is not finished yet.

> **Keep the password somewhere safe.** It is stored nowhere, and without it nobody can open the backup.

| In the backup | Never in it |
|---|---|
| Your files | Messages, contacts and their keys |
| Contact pictures and backgrounds | Passwords and saved Wi-Fi |
| Settings | Trusted computers |
| The names of your apps | Whatever else is on the memory card |

Messages and keys are left out because they are not encrypted on the D2 yet. On a new or erased D2 you pair with your contacts again, and
install your apps again.

To put a backup back, connect the D2 to a computer with RPC Studio. The D2 cannot do it alone. The version of RPC
Studio that can is not out yet.

## Trusted computers

A computer on the cable cannot use the D2's radios unless you allow it. The version of RPC Studio for this is not out yet.

1. In RPC Studio on the computer, choose **Trust this computer**.
2. Both screens show six digits. If they are the same, choose **Trust it** on the D2.

**System**, **Settings**, **Computers** lists the computers it trusts, and removes them. Trust alone allows little:

- **Radios.** The computer has to ask each time, and you answer on the D2. While it may send, a sign stands on every page. Hold **Back** to stop it.
  Locking the D2 or pulling the cable stops it too.
- **Copies of messages.** A switch for each computer, off at first.
- **Unlocking.** Only if you [switch it on](lock.md#unlock-from-a-computer), and only with the code.

If a computer is lost or sold, remove it from the list.

## Factory reset

This erases your messages, contacts, keys, settings, saved Wi-Fi, apps and files. RPCortex, the system itself, stays. Do it before you give a D2 away.

1. Open **System**, **Settings**, **Factory reset**.
2. Choose whether to **erase the memory card, too**.
3. Hold **OK**, then type your code. Without a code, press OK once more.

The D2 restarts by itself, and its light blinks red until it is done, at most about two minutes. If the power goes, it carries on when the power is back.

> **Files on the memory card are deleted, not overwritten.** Somebody with the right tools could bring them back. Keep or
> destroy the card if that matters.

The people you know have to pair with you again.

## Without the code

If the code is forgotten, the D2 can still be erased, but not opened.

1. Hold **Power** and choose **Restart**.
2. While it starts, hold **Home** and **Back** for ten seconds, until the light stays red.
3. Let go, then press **OK** within ten seconds.

This erases the same things. It does not touch the memory card.
