# Phylax D1 vs Flipper Zero: feature map

How the Phylax D1 (a Raspberry Pi Pico 2 W + RPCortex + the `phylaxd1` package) lines up with
the Flipper Zero, what's done, and what each missing piece needs. This guides what
to build and what hardware to add. The marks are for the MicroPython build on RPCortex v1, which has the
longer feature list; [Phylax D1 on RPCortex v2](phylaxd1-v2.md) says where the C++ build stands.

Legend: ✅ working · 🟡 partial / device-pending · 🔧 needs hardware · 🗺 roadmap

## Sub-GHz (315/433/868/915 MHz)
| Flipper | Phylax D1 | Notes |
|---|---|---|
| Read/replay fixed-code OOK remotes (your own garage or gate remote) | 🟡 CC1101 detected | Sending saved codes and Flipper `.sub` files is written; capture, save and replay are written in the C++ build. Neither has been tried on the air yet. Rolling codes (KeeLoq) can't be replayed by design. |
| Frequency analyzer / RSSI | 🗺 | CC1101 can report RSSI; a scanner app is straightforward. |

## 125 kHz RFID (LF)
| Flipper | Phylax D1 | Notes |
|---|---|---|
| Read/emulate/write EM4100, HID, T5577 fobs | 🔧 | **Needs added LF hardware**: PN532 is 13.56 MHz only. Add an RDM6300 (read EM4100) and/or a T5577 + 125 kHz coil (write/emulate). Then a driver. |

## NFC (13.56 MHz / HF)
| Flipper | Phylax D1 | Notes |
|---|---|---|
| Read UID / MIFARE Classic | ✅ PN532 | UID read works; the NFC app reads + can save. |
| Save / emulate a card | 🟡 | PN532 can emulate some types (UID); full MIFARE clone is limited vs Flipper's dedicated chip. |

## Infrared  (Flipper `.ir` compatible)
| Flipper | Phylax D1 | Notes |
|---|---|---|
| Receive a remote signal | ✅ | Raw mark/space capture; saved as a Flipper `.ir` file. |
| Send a signal | ✅ | 38 kHz, ~33% duty, frames repeated (as a real remote does). |
| Universal remote + saved IR library | ✅ | The IR app is a `.ir` file library: a file = a remote of named buttons. |
| Learn → store → replay a specific code | ✅ | Record → `.ir` → replay; **Flipper `.ir` files interoperate both ways**. |

## GPIO / hardware
| Flipper | Phylax D1 | Notes |
|---|---|---|
| GPIO read/write, I2C/SPI/UART tools | ✅ (RPCortex `gpio`/`i2cscan` pkgs + Phylax D1 drivers) | |
| iButton (1-Wire) | ✅ (driver present) 🔧 | Reads DS1990 if a reader is wired. |
| 1-Wire / sensors (DHT, etc.) | ✅ DHT11 | |

## Wireless
| Capability | Phylax D1 | Notes |
|---|---|---|
| WiFi scan / connect | ✅ | Background manager + scan app. |
| WiFi recon / deauth-detect / sniff | 🟡 scan ✅ / sniff 🗺 | Promiscuous mode is not available on the Pico 2 W's radio. |
| Bluetooth LE scan | ✅ | BLE scan app. |
| **LoRa P2P / mesh messaging** | 🟡 written, needs a second unit | Flipper Zero has no built-in LoRa radio. The SX1276 answered on the first build. Messages, relaying and AES-128 are written and tested on a computer; two units have not talked over the air yet. |
| GPS | ✅ | NEO-M8N: position, satellites in view. |
| **Web control panel (phone)** | ✅ | Run apps and the shell from a browser. Flipper has its own phone app. |

## Platform / UX
| Flipper | Phylax D1 | Notes |
|---|---|---|
| App/plugin ecosystem | ✅ | The OS has a full package manager, and the D1 has its own app store for small apps. |
| Scripting | ✅ RPCortex `.rps`, Python apps, button grids | A script can be a page of buttons, for example an IR remote. |
| Animated UI, PIN lock, settings | ✅ | Icon gallery, PIN lock, kitted settings, web panel. |
| Battery life | 🟡 platform-bound | A Pico 2 W with WiFi on won't match Flipper's STM32 deep-sleep. The trade is capability for runtime. |

## Where the Phylax D1 WINS
- **Wi-Fi on the main board, with LoRa as a module**: Flipper Zero has Bluetooth built in, and needs an add-on for Wi-Fi or LoRa.
- **A real OS underneath** (RPCortex): shell, package manager, scripting, multitasking.
- **LoRa mesh messaging** (Meshtastic-style): a class of feature Flipper doesn't target.

## What to add to close the biggest gaps
1. **125 kHz LF module** (RDM6300 / T5577 + coil) → match Flipper's 125 kHz reading.
2. **Sub-GHz on the air**: trying capture and replay with the CC1101 wired up.
3. **IR learning in the C++ build**, which only detects a signal today.
4. **Second LoRa board** to actually test/use the mesh.
