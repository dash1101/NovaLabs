# Phylax D2 roadmap

What is done, and what comes next.

{{fcc}}

1. Schematic, checked against the datasheets. **Done.**
2. An independent review of the schematic, with its fixes applied. **Done.**
3. NFC moved to the ST25R3916. **Done.**
4. Board layout and routing, and a case drawn around the board. **Done.**
5. The first prototype board, built and brought up on the bench.
6. The ESP32-C5 capture firmware, then the D2 package on RPCortex v2, then 125 kHz emulation.

The D1 keeps getting software work alongside.

**Concept: a shared library.** A community repository of scripts and codes that a Phylax device
can browse and download from its own menus. Someone records the remote layout for their Samsung TV
and uploads it, and anyone with the same TV picks it from a list. The same would work for sub-GHz
codes for the CC1101, wardriving profiles, infrared sets and BadUSB scripts. This is an idea, not
a plan with a date.
