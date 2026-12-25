# Everyday use

The power menu, battery saver, units, sounds, themes, the browser, PDFs and pictures on the Phylax D2. The D2 is a prototype that has not been built, so this guide
describes its software as it runs in the simulator.

{{fcc}}

**See it:** in the [D2 simulator](https://phylaxlabs.app/d2-sim/), press **Hold the power button**, **Wake it from Standby**, **Run the battery low**, **Read a web page**, **Read a
PDF** or **Look at pictures**. **Open your own picture or PDF** shows one of yours. It is read in the page and never sent.

## The power menu

Hold **Power** for about a second.

| Choice | What it does |
|---|---|
| **Deep sleep** | Closes everything and turns the radios off. No message comes in and no timer rings. Hold Power for a second to start again |
| **Standby** | Still in development on the device. It is designed to close everything but LoRa. A message, a ring or an SOS from a contact wakes the D2, and so does a short press of Power |
| **Restart** | Closes everything and starts again. Settings, files and messages stay |
| **Safe mode** | Starts with the interface alone |
| **SOS** | Asks for help from people nearby. Read [how it works](people.md#sos) first |

Before it closes anything, it lists what would end, for example a running timer.

**Standby** is offered while the radios are on and Messages is running. No timer rings in it, and nothing of yours is sent. When a contact wakes the
D2, it is locked if you set a code, and after about a minute it goes back to standby.

The simulator shows how standby is meant to work. The part that does it on the device is still in development.

## Safe mode

Use it when an app or a script makes trouble. Messages, Maps, the browser, Weather, Add-ons, the Shell and Tailnet are not loaded, every radio is off, and the App Store
can only remove apps. A sign stands on every page. To leave it, hold Power and choose **Leave safe mode**.

An SOS cannot be sent from safe mode, because the radios are off.

## Battery saver

It comes on by itself at 20 percent and goes off when you charge. **System**, **Settings**, **Battery saver** switches it by hand or picks another
percentage: 10, 20, 30 or never. A small triangle stands beside the battery while it is on.

- The screen is at most half as bright. In the quick panel, you can have your own brightness back for a minute.
- The screen goes dark after a minute without a key, or earlier if it locks before that, but not on a route, during a memo, a ring or an SOS.
- If nothing is open or running, the D2 is designed to go to [standby](#the-power-menu) after ten dark minutes. That is still in development on the device.
- Keys do not click or tap, and Weather does not refresh by itself.

Your own settings are not changed. They are all back when it goes off.

## What is running

A GPS track, a wardrive or a capture goes on while you do something else. The home screen then has a line that says what runs, and other pages show a small sign at the top. The sign is
red when it writes a file. Press **Home** twice for the list of open apps.

A GPS track goes on in the dark and under the lock too, until you stop it or the radio switch cuts it off. It is then in **Files**.

## Units and the clock

They are in **System**, **Settings**, and count for every screen.

- **Units** is **US** (feet, miles, Fahrenheit) or **Metric** (meters, kilometers, Celsius).
- **Clock** is **12 hours** or **24 hours**.
- **Daylight time** comes and goes by itself in the zones that have it. **On** and **Off** are there for places that do it differently, such as Arizona.

Files that the D2 writes for other programs are always metric, with a 24-hour clock.

## Sounds and menu clicks

They are in **System**, **Settings**, **Sound**.

- **Notification sound** is for messages, **Ringing sound** for rings. You hear each one as you go down the list, and OK takes it. A contact's
  page has the same two lists, so one person can sound different.
- **Menu clicks** and **Menu vibration** answer each key you press. Each has a switch.
- **Do not disturb** and **Quiet hours** keep it silent, and alerts wait in their list. Still loud are an SOS from somebody else, and a ring from a contact you
  allowed to ring even then.

## Themes

**Settings**, **Theme** changes the colors as you go down the list. OK keeps one. **Light mode** can be dark, light, or
by the clock: light from 7 AM to 7 PM at first. **Light from** and **Dark from**, the two lines under it, pick other hours.

**Lock screen picture** and **Home picture** put a picture behind each of them, one of three that come with the D2 or your own from the memory card.

## The browser

It is in **Apps** and needs Wi-Fi. It shows text, links, simple pictures and forms, and it keeps no cookies. It suits articles and
reference pages. Web apps, videos and most shops do not work in it.

- A page that is not encrypted says **Not encrypted** all the time.
- It does not fill in or send passwords, so you cannot log in to a site.

**JavaScript (beta)** is off at first. The switch is on the browser's start page, under **Browser settings**. Some pages show more with it, many do not change, and some
get worse. If a page looks wrong, switch it off again.

## PDFs

Open a PDF in **Tools**, **Files**. The D2 shows the words of a page, set for its small screen, and not what the page looks like on paper. Left and Right turn
the pages. **OK** has the rest: find a word, go to a page, larger letters, or show a picture.

A scanned page has no words to show, and the D2 says so. A PDF that needs a password cannot be opened.

## Pictures

Files also opens JPEG, PNG, GIF and BMP pictures. **OK** goes nearer, the D-pad moves, and Left and Right show the next one in the folder. Of a
moving GIF you see the first picture.
