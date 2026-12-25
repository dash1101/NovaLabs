"""The pieces a guide in docs/*/*.md can ask for by name, on a line of its own:

    {{status:desk}}              the "has this run on a board?" line of a module page
    {{pico}}                     the Pico 2 W with every pin of the Phylax D1 marked on it
    {{dpad_next}}                that the D-pad needs a package nobody can install yet (site/data/d1-parts.json)
    {{wires:cc1101}}             which wire of a module goes to which pin (WIRES below)
    {{screens:ble|A list;...}}   simulator screens from img/d1/sim/ with a caption each
    {{pages:use}}                the pages of one group of site/data/docs.json, as a list
    {{fcc}}                      the Phylax D2's FCC notice, word for word from the D2 page

The GPIO numbers are never written here. They are read from the generated table in
docs/d1/wiring.md, which comes from the board profiles in the package's code, so the
pictures, the module pages and the pin maps cannot disagree.
"""

import html
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

STATUS = {
    "board": ("ok", "Works on a real board", "It has run on a Pico 2 W with this software."),
    "desk": ("wait", "Not tried on a board yet", "The software is written and tested on a computer. It has not been tried with the real part wired up yet."),
    # the part ran, but not yet with the version people can install; "board" once that one is out
    "newer": ("wait", "Tried with newer software", "It has run on a Pico 2 W with software that is newer than version 1.9.0 and that you cannot install yet. We have not measured it with 1.9.0."),
    "detect": ("wait", "Only sees a signal today", "It can tell that the part is working. It cannot learn, decode or send a remote yet."),
}

# The Pico's own pins that are not GPIO, by name: (pin number, what to call it).
POWER = {"3V3": (36, "3V3"), "5V": (40, "VBUS (5 V from USB)"), "GND": (38, "GND"), "VSYS": (39, "VSYS")}

# A module's pins, in the order they are usually printed: (name on the module, signal or power, note).
WIRES = {
    "screen": [("GND", "GND", ""), ("VCC", "3V3", ""), ("SCL", "scl", "May be printed SCK"), ("SDA", "sda", "")],
    "knob": [("CLK (A)", "enc_a", ""), ("DT (B)", "enc_b", ""), ("SW", "enc_sw", "The push switch in the knob"),
             ("+", "3V3", "Only if your module has this pin"), ("GND (C)", "GND", "On a bare encoder, the middle pin of three and one switch pin")],
    "buttons": [("Back, one side", "btn1", ""), ("Back, other side", "GND", ""), ("Home, one side", "btn2", ""), ("Home, other side", "GND", "")],
    # one switch between each signal and ground; the D-pad of the next package
    "dpad": [("Up, one side", "up", "UP on a 5-way module"), ("Down, one side", "down", "DWN"), ("Left, one side", "left", "LFT"),
             ("Right, one side", "right", "RHT"), ("OK, one side", "enc_sw", "MID"), ("The other side of all five", "GND", "COM on a 5-way module")],
    "cc1101": [("VCC", "3V3", "Never 5 V"), ("GND", "GND", ""), ("SCK", "spi_sck", "Shared"), ("MOSI (SI)", "spi_mosi", "Shared"),
               ("MISO (SO)", "spi_miso", "Shared. Some modules print GDO1 here too"), ("CSN (CS)", "cc_cs", ""), ("GDO0", "cc_gdo0", ""), ("GDO2", None, "Leave it unconnected")],
    "lora": [("3V3 (VCC)", "3V3", "Never 5 V"), ("GND", "GND", ""), ("SCK", "spi_sck", "Shared"), ("MOSI", "spi_mosi", "Shared"),
             ("MISO", "spi_miso", "Shared"), ("NSS (CS)", "sx_cs", ""), ("RST", "sx_rst", ""), ("DIO0", None, "Leave it unconnected")],
    "nfc": [("VCC", "3V3", ""), ("GND", "GND", ""), ("SDA", "sda", "Shared with the screen"), ("SCL", "scl", "Shared with the screen")],
    "ir": [("OUT", "ir_rx", ""), ("GND", "GND", ""), ("VCC", "3V3", "")],
    "gps": [("VCC", "3V3", "Or 5 V, if your module asks for it"), ("GND", "GND", ""), ("RX", "gps_tx", "The Pico talks, the GPS listens"), ("TX", "gps_rx", "The GPS talks, the Pico listens")],
    "sd": [("VCC", "5V", "Or 3V3, if your module is a 3.3 V one"), ("GND", "GND", ""), ("SCK", "spi_sck", "Shared"), ("MOSI", "spi_mosi", "Shared"), ("MISO", "spi_miso", "Shared"), ("CS", "sd_cs", "")],
    "dht": [("VCC (+)", "3V3", ""), ("DATA (OUT)", "dht", "With a 10k resistor up to 3V3, if your module has none"), ("GND (-)", "GND", "")],
    "buzzer": [("+", "buzzer", ""), ("-", "GND", "")],
    "vibe": [("Transistor base", "vibe", "Through a resistor, about 1k"), ("Transistor emitter", "GND", ""), ("Motor +", "3V3", ""), ("Motor -", "@", "To the transistor's collector")],
    # asked for by the part picker (site/d1_parts.py); their guides say the same in words
    "led": [("Long leg", "led", "Through a 330 ohm resistor"), ("Short leg", "GND", "")],
    "ibutton": [("Middle contact", "ibutton", "With a 4.7k resistor from here up to 3V3"), ("Outer ring", "GND", "")],
    "battery": [("Resistor 1, one end", "@battery plus", "100k"), ("Resistor 1, other end", "battery", "Joined to resistor 2"),
                ("Resistor 2, one end", "battery", "100k"), ("Resistor 2, other end", "GND", "")],
    "charger": [("Charger B+", "@battery plus", ""), ("Charger B-", "@battery minus", ""), ("Charger OUT-", "GND", ""),
                ("Charger OUT+", "VSYS", "Through a Schottky diode, its stripe towards the Pico")],
    # parts whose software is still being written, for the part picker alone. "?" is a wire whose pin is not decided yet
    "i2c": [("VCC", "3V3", "May be printed VIN or 3V3"), ("GND", "GND", ""), ("SDA", "sda", "Shared"), ("SCL", "scl", "Shared")],
    "irq": [("IRQ", "?", "It may not be needed")],
    "meter": [("VIN+", "@the supply", "Plus of the charger you measure"), ("VIN-", "@the gadget", "Plus of what it feeds")],
    "gauge": [("Battery +", "@battery plus", "It gets its power here"), ("GND", "GND", ""), ("SDA", "sda", "Shared"), ("SCL", "scl", "Shared")],
    "irled": [("Transistor base", "ir_tx", "Through a resistor"), ("Transistor emitter", "GND", ""), ("LED long leg", "3V3", "Through a resistor"),
              ("LED short leg", "@", "To the transistor's collector")],
    "rc522": [("3.3V", "3V3", "Never 5 V"), ("GND", "GND", ""), ("SCK", "spi_sck", "Shared"), ("MOSI", "spi_mosi", "Shared"), ("MISO", "spi_miso", "Shared"),
              ("SDA (CS)", "?", "The chip select, not the screen's SDA"), ("RST", "3V3", "It can stay high"), ("IRQ", None, "Leave it unconnected")],
    "rdm": [("5V", "5V", ""), ("GND", "GND", ""), ("TX", "gps_rx", "Through a divider of two resistors, never straight"), ("RX", None, "Leave it unconnected")],
    "rfm69": [("3.3V", "3V3", "Never 5 V"), ("GND", "GND", ""), ("SCK", "spi_sck", "Shared"), ("MOSI", "spi_mosi", "Shared"), ("MISO", "spi_miso", "Shared"),
              ("NSS (CS)", "cc_cs", ""), ("DIO2", "cc_gdo0", "The raw signal"), ("RESET", "?", "")],
    "sx1262": [("3V3 (VCC)", "3V3", "Never 5 V"), ("GND", "GND", ""), ("SCK", "spi_sck", "Shared"), ("MOSI", "spi_mosi", "Shared"), ("MISO", "spi_miso", "Shared"),
               ("NSS (CS)", "sx_cs", ""), ("RST", "sx_rst", ""), ("BUSY", "?", ""), ("DIO1", "?", ""), ("TXEN, RXEN", None, "Leave them unconnected")],
    "tft": [("VCC", "@see your board", "Go by what is printed there"), ("GND", "GND", ""), ("SCK (CLK)", "?", ""), ("MOSI (SDA, SDI)", "?", ""), ("DC (RS)", "?", ""), ("CS", "GND", ""),
            ("RESET", "@the Pico's RUN pin", ""), ("LED (BL)", "@see your board", "The light stays on")],
    "keys": [("5V", "@not decided yet", "See the voltage above"), ("GND", "GND", ""), ("SDA", "sda", "Shared"), ("SCL", "scl", "Shared")],
}

COLOR = {"3V3": "red", "5V": "orange", "GND": "gray", "scl": "yellow", "sda": "blue",
         "spi_sck": "yellow", "spi_mosi": "blue", "spi_miso": "green"}

# What each signal is for, short enough to sit beside the Pico's pin.
ROLE = {
    "sda": "Screen, NFC: SDA", "scl": "Screen, NFC: SCL", "dht": "DHT11 data", "gps_tx": "to GPS RX", "gps_rx": "from GPS TX",
    "ir_tx": "IR LED", "ir_rx": "IR receiver", "sd_cs": "SD card CS", "sx_rst": "LoRa RST", "enc_sw": "Knob press",
    "enc_a": "Knob A (CLK)", "enc_b": "Knob B (DT)", "spi_miso": "Shared MISO", "cc_cs": "CC1101 CS", "spi_sck": "Shared SCK",
    "spi_mosi": "Shared MOSI", "cc_gdo0": "CC1101 GDO0", "sx_cs": "LoRa CS", "btn1": "Back button", "btn2": "Home button",
    "buzzer": "Buzzer", "vibe": "Vibration", "led": "Alert light", "ibutton": "iButton", "battery": "Battery level", "killsw": "set aside",
    "up": "D-pad up", "down": "D-pad down", "left": "D-pad left", "right": "D-pad right",
}
KIND = {"sda": "bus", "scl": "bus", "spi_sck": "spi", "spi_mosi": "spi", "spi_miso": "spi", "cc_cs": "spi", "cc_gdo0": "spi",
        "sx_cs": "spi", "sx_rst": "spi", "sd_cs": "spi", "enc_a": "ctl", "enc_b": "ctl", "enc_sw": "ctl", "btn1": "ctl", "btn2": "ctl", "killsw": "free",
        "up": "ctl", "down": "ctl", "left": "ctl", "right": "ctl"}

# The Pico 2 W's 40 pins, from its datasheet: pin number -> GPIO, or the name of a power pin.
HEADER = [None, 0, 1, "GND", 2, 3, 4, 5, "GND", 6, 7, 8, 9, "GND", 10, 11, 12, 13, "GND", 14, 15,
          16, 17, "GND", 18, 19, 20, 21, "GND", 22, "RUN", 26, 27, "GND", 28, "VREF", "3V3", "EN", "GND", "VSYS", "VBUS"]


def board_pins(board="pico2w"):
    """signal -> GPIO for one board, from the generated tables of docs/d1/wiring.md."""
    with open(os.path.join(ROOT, "docs", "d1", "wiring.md"), encoding="utf-8") as f:
        text = f.read()
    m = re.search(r"^### [^\n]*<code>%s</code>\n(.*?)(?=^### |<!-- END)" % re.escape(board), text, re.S | re.M)
    if not m:
        raise SystemExit("docs/d1/wiring.md has no table for %s" % board)
    pins = {s: int(g) for s, g in re.findall(r"^\|[^|]*\| `(\w+)` \| \*\*(\d+)\*\* \|", m.group(1), re.M)}
    if len(pins) < 15:
        raise SystemExit("could not read the pin table for %s" % board)
    return pins


def dpad_pins():
    """signal -> GPIO for a D-pad, from its own table in docs/d1/wiring.md. It is the one place they are written."""
    with open(os.path.join(ROOT, "docs", "d1", "wiring.md"), encoding="utf-8") as f:
        text = f.read()
    m = re.search(r"^## A D-pad instead of the knob\n(.*?)(?=^## )", text, re.S | re.M)
    pins = {}
    for s, g, n in re.findall(r"^\|[^|]*\| `(\w+)` \| \*\*(\d+)\*\* \| (\d+) \|", m.group(1) if m else "", re.M):
        if header_pin(int(g)) != int(n):
            raise SystemExit("docs/d1/wiring.md: GPIO %s is not pin %s" % (g, n))
        pins[s] = int(g)
    if not {"up", "down", "left", "right", "enc_sw"} <= set(pins):
        raise SystemExit("could not read the D-pad's pins from docs/d1/wiring.md")
    return pins


def dpad_next(arg=""):
    """The one sentence about the D-pad needing a package that is not out yet, or nothing once it is."""
    with open(os.path.join(HERE, "data", "d1-parts.json"), encoding="utf-8") as f:
        text = json.load(f)["dpad_next"]
    return '<p class="note"><strong>%s</strong></p>' % html.escape(text, quote=False) if text else ""


def pin_tables(text):
    """The generated block of the pin maps, without its notes for developers (the lines in italics and the
    profile's status). The file itself has to stay as gen_wiring.py wrote it, so this is done on the way to the page."""
    def block(m):
        out = re.sub(r"(?m)^\*[^*\n].*\*\n", "", m.group(0))
        return re.sub(r" · status: \*\*\w+\*\*", "", out)
    return re.sub(r"<!-- BEGIN GENERATED PINMAPS -->.*?<!-- END GENERATED PINMAPS -->", block, text, flags=re.S)


def header_pin(gpio):
    return HEADER.index(gpio)


def status(arg):
    kind, _, own = arg.partition("|")
    tone, head, text = STATUS[kind]
    return ('<div class="g-status" data-tone="%s"><i aria-hidden="true"></i><div><strong>%s</strong><span>%s</span></div></div>'
            % (tone, head, html.escape(own or text, quote=False)))


def wires(key):
    pins = dict(board_pins(), **(dpad_pins() if key == "dpad" else {}))
    rows = ""
    for name, sig, note in WIRES[key]:
        color = COLOR.get(sig or "", "plain")
        if sig is None:
            to, cls = '<span class="w-none">nothing</span>', ' class="w-off"'
        elif sig.startswith("@"):                        # not on the Pico at all
            to, cls = '<span class="w-none">%s</span>' % (sig[1:] or "transistor"), ""
        elif sig in POWER:
            n, label = POWER[sig]
            to, cls = '<b>%s</b> <span class="w-pin">%s</span>' % (label, "any GND pin" if sig == "GND" else "pin %d" % n), ""
        else:
            g = pins[sig]
            to, cls = '<b>GPIO %d</b> <span class="w-pin">pin %d</span>' % (g, header_pin(g)), ""
        rows += ('<tr%s style="--w:var(--w-%s)"><td><span class="w-end">%s</span></td><td class="w-line" aria-hidden="true"><i></i></td><td>%s</td><td class="w-note">%s</td></tr>'
                 % (cls, color, html.escape(name), to, html.escape(note, quote=False)))
    return ('<div class="wires"><table><thead><tr><th scope="col">On the module</th><td></td><th scope="col">On the Pico 2 W</th><th scope="col"><span class="vh">Note</span></th></tr></thead>'
            '<tbody>%s</tbody></table></div>' % rows)


def pico():
    pins = board_pins()
    by = {g: s for s, g in pins.items()}
    row, top = 27, 46
    out = []

    def one(n, x_side, y):
        v = HEADER[n]
        left = x_side == "l"
        if isinstance(v, int):
            sig = by.get(v)
            name = "GP%d" % v
            role = ROLE[sig] if sig else "free"
            kind = KIND.get(sig, "io") if sig else "free"
        else:
            name, kind = v, {"GND": "gnd", "3V3": "v3", "VBUS": "v5"}.get(v, "none")
            role = {"GND": "", "3V3": "3.3 V for the parts", "VBUS": "5 V from USB", "VSYS": "battery power in"}.get(v, "")
        px = 143 if left else 257
        s = '<rect class="k-%s" x="%d" y="%d" width="12" height="12" rx="3"/>' % (kind, px - 6, y - 6)
        s += '<text class="n" x="%d" y="%d" text-anchor="%s">%d</text>' % (px + (12 if left else -12), y + 4, "start" if left else "end", n)
        s += '<text class="g" x="%d" y="%d" text-anchor="%s">%s</text>' % (px + (28 if left else -28), y + 4, "start" if left else "end", name)
        if role:
            s += '<text class="r%s" x="%d" y="%d" text-anchor="%s">%s</text>' % (" f" if kind in ("free", "none") else "", px + (-13 if left else 13), y + 4, "end" if left else "start", role)
        return s

    for i in range(20):
        y = top + i * row
        out.append(one(i + 1, "l", y))
        out.append(one(40 - i, "r", y))
    h = top + 19 * row + 40
    svg = ('<svg viewBox="0 0 400 %d" role="img" aria-labelledby="pico-t">'
           '<title id="pico-t">The Pico 2 W seen from above, USB port at the top, with the Phylax D1 part on each pin</title>'
           '<rect class="usb" x="180" y="2" width="40" height="22" rx="3"/>'
           '<rect class="pcb" x="136" y="14" width="128" height="%d" rx="9"/>%s</svg>' % (h, h - 22, "".join(out)))
    key = "".join('<span><i class="k-%s"></i>%s</span>' % k for k in (("bus", "screen and NFC"), ("spi", "radios and SD card"), ("ctl", "knob and buttons"), ("io", "other parts"), ("v3", "3.3 V"), ("v5", "5 V"), ("gnd", "ground"), ("free", "free")))
    return ('<figure class="pico">%s<figcaption><span class="pico-key">%s</span>The small number is the pin&rsquo;s place on the board, counted from the USB end. '
            'GP is short for GPIO, the number the software uses.</figcaption></figure>' % (svg, key))


def screens(arg):
    figs = ""
    items = [s.strip().split("|", 1) for s in arg.split(";")]
    for name, cap in items:
        if not os.path.exists(os.path.join(ROOT, "img", "d1", "sim", name + ".png")):
            raise SystemExit("no simulator screen called %s (site/d1_screens.py makes them)" % name)
        figs += ('<figure><img src="pic:img/d1/sim/%s.png" width="512" height="256" alt="%s" loading="lazy" decoding="async"><figcaption>%s</figcaption></figure>'
                 % (name, html.escape(re.sub(r"[*`]", "", cap), quote=True), html.escape(cap, quote=False)))
    return '<div class="shots%s">%s</div>' % (" one" if len(items) == 1 else "", figs)


def fcc():
    with open(os.path.join(HERE, "pages", "d2.html"), encoding="utf-8") as f:
        m = re.search(r'<p class="fcc-note">(.*?)</p>', f.read(), re.S)
    if not m:
        raise SystemExit("the D2 page has no FCC notice to copy")
    return '<p class="fcc-note">%s</p>' % m.group(1)


def expand(text, pages):
    """Replace every {{...}} line of a guide with its HTML. `pages(group)` lists a group's pages."""
    parts = {"status": status, "wires": wires, "pico": lambda a: pico(), "screens": screens, "fcc": lambda a: fcc(), "dpad_next": dpad_next, "pages": pages}

    def one(m):
        name, _, arg = m.group(1).partition(":")
        if name not in parts:
            raise SystemExit("a guide asks for {{%s}}, which does not exist" % m.group(1))
        return parts[name](arg)
    return re.sub(r"(?m)^\{\{([^{}]+)\}\}$", one, text)
