# The Phylax mesh

{{fcc}}

A mesh is a group of radios that pass each other's messages on, so that a message reaches further than one radio can. The Phylax
mesh gives each packet an address and a limit on how often it is passed on, ignores copies, and encrypts the text with AES-128. It exists in the
D1's [older MicroPython build](../d1/micropython.md) and is meant to work the same on both devices. It is planned to work in two ways:

- **Open broadcast**: plain text to any Phylax device nearby.
- **Encrypted channels**: named channels with a key that everybody in the channel shares.

Planned for the D2 on top of that (software, not built yet):

- **Private chats and groups:** each contact has an identity key, swapped by an NFC tap or a QR
  code on the screen. Messages are end-to-end encrypted, and no fixed ID is sent in the clear.
  A private group shares a key that is handed to each member over their own encrypted link, and
  changes when someone leaves. An identity can be reset, which makes a new key.
- **Public rooms:** open channels anyone nearby can read, for local groups.
- **Push-to-talk voice:** Codec2 at about 1,200 bit/s, half duplex, at a fast LoRa setting, with
  a "call" that rings the other device until it is answered or times out.

Radio rules still apply: transmissions can be direction-found, encryption is not allowed on
amateur bands, and the EU 868 MHz duty-cycle limits and US 915 MHz dwell rules hold.

True Meshtastic interop (real Meshtastic hardware) requires their LoRa PHY parameters, protobuf
payloads and AES-256-CTR channel keys: a stretch goal for later. The Phylax standard is compatible in
spirit, not on the wire.
