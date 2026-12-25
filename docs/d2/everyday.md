# Everyday use

The power menu, battery saver, favorites, music, voice notes, spoken directions, units, sounds, themes, the browser, PDFs and pictures on the Phylax D2. The D2 is a prototype that has not been built, so this guide
describes its software as it runs in the simulator.

{{fcc}}

**See it:** in the [D2 simulator](https://phylaxlabs.app/d2-sim/), press **Hold the power button**, **Wake it from Standby**, **Run the battery low**, **Read a web page**, **Read a
PDF** or **Look at pictures**. **Open your own picture or PDF** shows one of yours. It is read in the page and never sent.

## The power menu

Hold **Power** for about a second.

| Choice | What it does |
|---|---|
| **Deep sleep** | Closes everything and turns the radios off. No message comes in and no timer rings. Hold Power for a second to start again |
| **Standby** | Still in development on the device. It is designed to close everything but LoRa. A short press of Power ends it |
| **Restart** | Closes everything and starts again. Settings, files and messages stay |
| **Safe mode** | Starts with the interface alone |
| **SOS** | Asks for help from people nearby. Read [how it works](people.md#sos) first |

Before it closes anything, it lists what would end, for example a running timer.

**Standby** is offered while the radios are on and Messages is running. No timer rings in it, and nothing of yours is sent.

In the simulator, a contact can wake the D2 from standby. That shows how it is meant to work. The part that does it on the device is still in development, and nothing of it
has run on hardware, so do not count on being reached in standby.

## Two or three presses of Power

One press locks and darkens the screen. **System**, **Settings**, **Buttons** chooses what two or three quick presses do. Two are the flashlight at first, and three do
nothing yet.

You can pick the flashlight, battery saver, do not disturb, music, a pin on the map, a voice note, a memo to one friend, the SOS page, a ring, or an app from your favorites.
While the D2 is locked, a ring, the drive log or an app asks for your code first. A memo to the friend you chose can go without it, but only if you allow that there. The SOS
page still waits until you hold OK, so no number of presses sends one.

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

## Favorites and all apps

Press **Up** on the home screen. **Favorites** holds up to eight things, and **Choose them** picks which. **All apps** under it is one list of everything, also of what has no tile of
its own.

Three things live inside other apps: **Radio**, the LoRa page, is the last line of **Messages**. **GPS** is in **Maps**, under Maps settings. **Tailnet** is in **Settings**, and gets a tile in
**Tools** once it was connected.

## Flashlight

It is the screen itself, white, or a dim red that is kinder to eyes in the dark. **OK** changes between the two, Up and Down the brightness. It is among the favorites, in the quick panel, and on two
quick presses of Power. It goes out ten minutes after the last key.

## Alarm, timer and stopwatch

They are the pages of **Clock**; Left and Right go between them, and **Watch** is the stopwatch. The alarm rings once, every day, or Monday to Friday, also in quiet hours and with the sound off. **Stop** ends it, and any
other key gives you nine more minutes, three times. The D2 has to be on: nothing wakes it from deep sleep to ring.

**Together**, beside the timer, starts [a countdown with other people](people.md#count-down-together).

## Voice notes

Open **Notes** and choose **Voice note**, or put it on [two or three presses of Power](#two-or-three-presses-of-power). It records for up to ten minutes. One press of Power saves it,
two fast ones throw it away. It stays on your D2, and listening to it needs your code. A note of up to 30 seconds can be sent to a friend.

## Music

**Apps**, **Music** plays the MP3 and WAV songs in the folder **music** of your memory card: by song, artist, album or folder, with a queue, shuffle and covers. It goes on
while you use other apps and with the screen off, and the lock screen has keys for it. It waits for a ring, an alarm, an SOS or a recording, and then goes on.

Other kinds of file, such as FLAC, Ogg and M4A, do not play. The D2 is designed to play through its own speaker or a Bluetooth speaker, and neither has been tried on real hardware. The songs in
the simulator are made up.

## Spoken directions

With a route on the map, each turn is said once early and once when you are there. **Maps**, **Maps settings**, **Spoken directions** has the choices:

- **Say** can be **Nothing**, **The turns**, or **Everything**: then also long straight stretches, and when you have left the route.
- **Buzz at turns** is two short ones for left, one long one for right, and three when you are there. It works with the voice off, too.
- **On the lock screen** shows the next turn while the D2 is locked, without a code and without a name or a map. The screen is dark between turns and lights up before each.

Watch the road and not the screen. The way it finds can be wrong, for example where a road is closed.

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
