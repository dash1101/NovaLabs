# The Phylax D2's software

The D2's interface and most of its apps already run in the [simulator](https://phylaxlabs.app/d2-sim/), with made-up radios. The part
that talks to the real chips is still being written.

{{fcc}}

The D2 is built on RPCortex v2. v2 has no interpreter, so the custom firmware the D2 once needed
(frozen modules, a MicroPython fork, an architecture label on packages) is not needed. The D2
ships as an RPCortex image built for it, or as RPCortex plus a D2 package; the Phylax D1 stays its
own package. RPCortex already schedules tasks on both RP2350 cores, so PIO and radio work can live
on one core while the UI owns the other.

- **Apps:** apps come from the RPCortex package repository and install on the device itself or
  from RPCortex Studio on a computer.
- **Flipper Zero files:** the goal is for the D2 to read Flipper's `.sub`, `.ir` and `.nfc` files
  and its BadUSB scripts, so existing captures and scripts work without converting them.
- **Communication:** Wi-Fi and Bluetooth through the RM2, and one Messages app over LoRa:
  text and voice memos (hold to record; the other D2 plays it through its built-in speaker),
  encrypted private chats and groups, and open public rooms. Push-to-talk is planned. No cell signal or internet needed; range depends on terrain. See
  [the Phylax mesh](mesh.md).

- **Also in it:** offline maps, wardriving, Tailscale and SSH, a small web browser, packet capture, notes, a calculator
  and a game.

The D2 has screens of its own, drawn for its color panel and its D-pad, and they turn when the device is held upright.

---

Flipper Zero is a trademark of Flipper Devices Inc. Phylax is not affiliated with or endorsed by Flipper Devices.
