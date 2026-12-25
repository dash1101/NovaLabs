/* The way to each picture of the Phylax D2's features page.

   Only site/d2_feature_screens.py loads this file. It presses these keys in the interface itself and keeps the
   last picture. The names are the ids in site/data/d2_features.json. A scene goes by the words on the screen,
   so it fails, and says so, when an app was renamed or has moved.

   What a picture must not show: how long a battery lasts, and the page after a card was read, with all of
   its buttons. */

const UP = 0, DOWN = 1, LEFT = 2, RIGHT = 3, OK = 4, HOME = 5, BACK = 6, POWER = 7;
const SET_UPRIGHT = 8, SET_LIGHT = 11;               // enum Setting in d2data.h

const times = async (d, k, n) => { for (let i = 0; i < n; i++) await d.tap(k, 300); };
const upTo = async (d, name) => { for (let i = 0; i < 12 && d.item() !== name; i++) await d.tap(UP, 160); if (d.item() !== name) throw new Error('there is no ' + name + ' above'); };
const talk = async (d, who) => { await d.open('Messages'); await d.row(who); await d.tap(OK, 900); d.expect(who); };
const contact = async (d, who, row) => { await talk(d, who); await d.tap(RIGHT, 700); d.expect('Contact'); await d.row(row); };
const contacts = async (d, row) => { await d.open('Messages'); await upTo(d, 'New message'); await d.tap(RIGHT, 300); await d.tap(OK, 700); d.expect('Contacts'); await d.row(row); };
const setting = async (d, row, title) => { await d.open('System', 'Settings'); await d.row(row); if (title) { await d.tap(OK, 800); d.expect(title); } };
const maps = async (d, rights, title) => { await d.open('Apps', 'Maps'); await d.wait(3400); await d.tap(OK, 400); await times(d, RIGHT, rights); await d.tap(OK, 1000); d.expect(title); };
const file = async (d, folder, name) => { await d.open('Tools', 'Files'); await d.wait(400); await d.row(folder); await d.tap(OK, 600); if (name) await d.row(name); };
const power = async (d, downs) => { await d.hold(POWER, 900); await d.wait(500); await times(d, DOWN, downs); if (downs) { await d.tap(OK, 900); } };
const twice = async (d) => { await d.hold(HOME, 48); await d.wait(64); await d.hold(HOME, 48); await d.wait(900); };
const has = (d, fn) => { if (!d.sim[fn]) throw new Error('this module has no ' + fn); };

export const SCENES = {
  // Messages
  messages: async (d) => { await d.open('Messages'); await d.wait(500); },
  replies: async (d) => { await talk(d, 'Juniper'); await d.tap(OK, 900); if (d.item() !== 'Write a message') throw new Error('no ready replies'); await d.tap(DOWN, 400); },
  suggest: async (d) => { await talk(d, 'Juniper'); await d.tap(OK, 700); await d.type('Can you br', 60); d.sim.sim_button(OK, 1); await d.wait(64); d.sim.sim_button(OK, 0); await d.wait(1200); },      // a button of the case: the keys on the screen come back
  memo: async (d) => { await d.speaker(); await talk(d, 'Juniper'); d.press(OK); await d.wait(3400); d.expect('Voice memo'); },
  ring: async (d) => { await contact(d, 'Juniper', 'Ring them'); await d.tap(OK, 1500); d.expect('Ring'); },
  receipts: async (d) => { await talk(d, 'Juniper'); await d.tap(OK, 700); await d.type('Meet at the bridge?', 40); await d.type('\n', 0); await d.wait(4200); },
  pair: async (d) => { await contacts(d, 'Pair'); await d.tap(OK, 5000); d.expect('Pair'); },
  touch: async (d) => { await contacts(d, 'Touch to pair'); await d.tap(OK, 1200); d.expect('Touch to pair'); },
  nearby: async (d) => { await contacts(d, 'Nearby'); await d.tap(OK, 900); d.expect('Nearby'); await d.tap(OK, 9000); },
  groups: async (d) => { await talk(d, 'Night hike'); },
  rooms: async (d) => { await talk(d, 'Trail'); },
  faces: async (d) => { await contacts(d, 'Juniper'); await d.wait(300); },
  person: async (d) => { await contact(d, 'Juniper', 'Mute rings'); await d.wait(300); },
  // Maps and GPS
  maps: async (d) => { await d.open('Apps', 'Maps'); await d.wait(4200); },
  mapget: async (d) => { await maps(d, 7, 'Maps settings'); await d.row('Street maps'); await d.tap(OK, 1500); d.expect('Street maps'); await times(d, DOWN, 1); },
  search: async (d) => { await maps(d, 1, 'Search'); await d.type('honolulu', 60); await d.wait(900); },
  places: async (d) => { await maps(d, 3, 'Places'); },
  route: async (d) => { await maps(d, 3, 'Places'); await d.row('Waikiki Beach'); await d.tap(OK, 900); await d.tap(OK, 6000); },
  share: async (d) => { await contact(d, 'Juniper', 'Share my position'); await d.tap(OK, 800); },
  friend: async (d) => { await talk(d, 'Juniper'); d.sim.sim_friend(1); await d.wait(2600); await d.tap(UP, 700); await d.tap(OK, 4200); d.expect('Maps'); },
  gps: async (d) => { await maps(d, 7, 'Maps settings'); await d.row('GPS'); await d.tap(OK, 4500); d.expect('GPS'); },
  directions: async (d) => { await maps(d, 7, 'Maps settings'); await d.row('Spoken directions'); await d.tap(OK, 900); d.expect('Spoken directions'); },
  turnlock: async (d) => { await maps(d, 3, 'Places'); await d.row('Waikiki Beach'); await d.tap(OK, 900); await d.tap(OK, 9000); await d.tap(POWER, 1500); await d.tap(RIGHT, 1200); },
  drives: async (d) => { await maps(d, 5, 'Drives, tracks'); await d.row('sample-drive-1.wigle.csv'); await d.tap(RIGHT, 900); await d.tap(OK, 900); },
  // Radio
  subghz: async (d) => { await d.open('Wireless', 'Sub-GHz'); await d.wait(4000); },
  lora: async (d) => { await d.open('Messages'); await d.row('Radio'); await d.tap(OK, 2200); d.expect('LoRa'); },
  sensors: async (d) => { await d.open('Apps', 'Weather'); await d.wait(2600); await d.tap(OK, 900); d.expect('Sensors'); },
  listen: async (d) => { await setting(d, 'Listen only'); await d.tap(OK, 900); },
  rules: async (d) => { await setting(d, 'Radio rules', 'Radio rules'); },
  // Wi-Fi and Bluetooth
  wifi: async (d) => { await d.open('Wireless', 'Wi-Fi'); await d.wait(3000); },
  network: async (d) => { await d.open('Wireless', 'Wi-Fi'); await d.wait(3000); await d.tap(DOWN); await d.tap(OK, 900); d.expect('Network'); },
  bluetooth: async (d) => { await d.open('Wireless', 'Bluetooth'); await d.wait(2800); },
  signal: async (d) => { await d.open('Wireless', 'Bluetooth'); await d.wait(2800); await d.tap(DOWN); await d.tap(OK, 17000); d.expect('Device'); },
  capture: async (d) => { await d.open('Tools', 'Capture'); await d.tap(OK, 4600); },
  wardrive: async (d) => { await d.open('Sensors', 'Wardrive'); await d.tap(OK, 26000); },
  // Cards and remotes
  nfc: async (d) => { await d.open('Wireless', 'NFC'); await d.wait(900); },
  lf: async (d) => { await d.open('Wireless', '125 kHz'); await d.wait(3400); await times(d, RIGHT, 3); await d.tap(OK, 700); },
  lfwrite: async (d) => { await d.open('Wireless', '125 kHz'); await d.wait(3400); await times(d, RIGHT, 2); await d.tap(OK, 700); },
  ibutton: async (d) => { await d.open('Wireless', 'NFC'); await d.tap(RIGHT, 300); await d.tap(RIGHT, 900); },
  remote: async (d) => { await d.open('Wireless', 'Infrared'); await d.wait(400); if (d.item() === 'Record') await d.tap(DOWN); await d.tap(OK, 1200); d.expect('Remote'); },
  learn: async (d) => { await d.open('Wireless', 'Infrared'); await d.wait(400); await d.tap(UP); await d.tap(OK, 600); await d.type('Lamp\n', 60); await d.wait(900); },
  testremote: async (d) => { await d.open('Wireless', 'Infrared'); await d.wait(400); await d.row('Test a remote'); await d.tap(OK, 3000); d.expect('Test a remote'); },
  layout: async (d) => { await d.open('Wireless', 'Infrared'); await d.wait(400); await d.tap(OK, 1200); d.expect('Remote'); await times(d, RIGHT, 3); await d.tap(DOWN); await d.tap(OK, 700); d.expect('Edit'); await times(d, DOWN, 1); await d.tap(OK, 700); },
  flipper: async (d) => { await file(d, 'infrared', 'my-tv.ir'); await d.wait(300); },
  // Internet
  browser: async (d) => { await d.open('Apps', 'Browser'); await d.wait(700); await d.row('https://lakes.example/heron.html'); await d.tap(OK, 2500); },
  scripts: async (d) => { await d.open('Apps', 'Browser'); await d.wait(700); await d.row('about:scripts'); await d.wait(400); },
  forecast: async (d) => { await d.open('Apps', 'Weather'); await d.wait(2800); },
  hours: async (d) => { await d.open('Apps', 'Weather'); await d.wait(2600); await d.row('Hours'); await d.tap(OK, 1200); await times(d, RIGHT, 6); d.expect('Next hours'); },
  tailnet: async (d) => { await setting(d, 'Tailnet', 'Tailnet'); await d.tap(OK, 6000); },
  lightning: async (d) => { await d.open('Apps', 'Weather'); await d.wait(2600); await times(d, DOWN, 4); await d.tap(LEFT, 300); await d.tap(OK, 900); d.expect('Lightning'); await d.tap(OK, 6000); await d.tap(OK, 900); },
  town: async (d) => { await d.open('Apps', 'Weather'); await d.wait(2600); await times(d, DOWN, 4); await d.tap(RIGHT, 300); await d.tap(OK, 900); d.expect('Options'); await d.row('Place'); await d.tap(OK, 900); await d.row('Find a town'); await d.tap(OK, 900); await d.type('denver co', 60); await d.wait(1500); },
  ssh: async (d) => { await setting(d, 'Lock', 'Lock'); await d.row('Computers may log in'); await d.wait(300); },
  store: async (d) => { await d.open('Tools', 'App Store'); await d.wait(1000); await d.tap(RIGHT, 900); },
  plugins: async (d) => { await d.open('Tools', 'App Store'); await d.wait(1200); },
  // Tools
  scriptedit: async (d) => { await file(d, 'badusb', 'hello-world.txt'); await d.tap(OK, 900); d.expect('File'); await d.tap(RIGHT, 300); await d.tap(OK, 900); d.expect('Script'); await times(d, DOWN, 2); },
  files: async (d) => { await d.open('Tools', 'Files'); await d.wait(500); },
  tidy: async (d) => { await file(d, 'infrared', 'my-tv.ir'); await d.hold(OK, 700); await d.wait(500); },
  usb: async (d) => { await file(d, 'badusb', 'hello-world.txt'); await d.tap(OK, 900); d.expect('File'); },
  pictures: async (d) => { await file(d, 'pictures', 'lagoon-evening.jpg'); await d.tap(OK, 500); await d.tap(OK, 2600); },
  pdf: async (d) => { await file(d, 'documents', 'kestrel-point-station.pdf'); await d.tap(OK, 500); await d.tap(OK, 2600); },
  shell: async (d) => { await d.open('Tools', 'Shell'); await d.wait(400); await d.type('uptime\nps\n', 60); await d.wait(700); },
  tasks: async (d) => { await d.open('System', 'Task Manager'); await d.wait(2600); await d.row('counter'); },
  addons: async (d) => { await d.open('Sensors', 'Add-ons'); await d.tap(OK, 3000); },
  // Security and safety
  lock: async (d) => { await setting(d, 'Lock', 'Lock'); await d.tap(OK, 900); d.expect('PIN'); },
  autolock: async (d) => {
    has(d, 'sim_button');
    await setting(d, 'Lock', 'Lock'); await d.tap(OK, 900); d.expect('PIN');
    for (let i = 0; i < 2; i++) { await d.type('246810', 90); await times(d, DOWN, 2); await d.tap(RIGHT, 300); d.sim.sim_button(OK, 1); await d.tap(OK, 1500); d.sim.sim_button(OK, 0); }      // the button of the case: RPCortex wants to see that one pressed
    d.expect('Lock'); await d.row('Lock by itself'); await d.wait(400);
  },
  notices: async (d) => { await d.tap(POWER, 700); if (d.sim.sim_says) d.sim.sim_says(); else d.sim.sim_friend(1); await d.wait(3200); await d.tap(RIGHT, 900); await d.tap(DOWN, 900); if (d.item() !== 'Juniper') throw new Error('no list on the lock screen'); },
  killswitch: async (d) => { d.radios(false); await d.wait(900); },
  sos: async (d) => { await setting(d, 'SOS', 'SOS'); await d.tap(OK, 900); },
  sosin: async (d) => { d.sim.sim_sos(1); await d.wait(1800); },
  safemode: async (d) => { await power(d, d.sim.sim_battery ? 3 : 2); },       // one more line in its menu since Standby
  computers: async (d) => { await setting(d, 'Computers', 'Computers'); },
  backup: async (d) => { await setting(d, 'Backup', 'Backup'); },
  updates: async (d) => { await d.open('System', 'About'); await d.wait(600); },
  reset: async (d) => { await setting(d, 'Factory reset', 'Factory reset'); },
  // Everyday
  quick: async (d) => { await d.hold(HOME, 620); await d.wait(700); },
  helpkeys: async (d) => { await d.hold(HOME, 620); await d.wait(600); await times(d, DOWN, 3); await times(d, RIGHT, 4); await d.tap(OK, 900); d.expect('Home'); },
  openapps: async (d) => {
    await d.open('Apps', 'Clock'); await d.tap(RIGHT); await d.tap(DOWN); await d.tap(OK, 500); await d.tap(HOME, 700);
    await d.open('Apps', 'Notes'); await d.wait(400); await d.tap(HOME, 700);
    await d.open('Tools', 'Capture'); await d.tap(OK, 3000); await d.tap(HOME, 1200); await twice(d);
  },
  clock: async (d) => { await d.open('Apps', 'Clock'); await d.wait(700); },
  alarm: async (d) => { await d.open('Apps', 'Clock'); await d.wait(300); await times(d, RIGHT, 3); await d.wait(400); },
  together: async (d) => { await d.open('Apps', 'Clock'); await times(d, RIGHT, 2); await times(d, DOWN, 2); await d.tap(RIGHT, 300); await d.tap(OK, 900); d.expect('Together'); await d.tap(OK, 900); },
  music: async (d) => { await d.open('Apps', 'Music'); await d.wait(900); await d.tap(OK, 800); await d.tap(DOWN, 300); await d.tap(OK, 9000); d.expect('Now playing'); },
  speaker: async (d) => { await d.open('Apps', 'Music'); await d.wait(900); await times(d, RIGHT, 2); await d.wait(900); },
  voicenote: async (d) => { await d.speaker(); await d.open('Apps', 'Notes'); await d.wait(500); await d.tap(RIGHT, 300); await d.tap(OK, 4200); d.expect('Voice note'); },
  flashlight: async (d) => { await d.tap(UP, 900); await d.row('Flashlight'); await d.tap(OK, 900); await d.tap(OK, 900); d.expect('Flashlight'); },
  favorites: async (d) => { await d.tap(UP, 900); d.expect('Favorites'); },
  allapps: async (d) => { await d.tap(UP, 900); await d.row('All apps'); await d.tap(OK, 900); d.expect('All apps'); },
  timer: async (d) => { await d.open('Apps', 'Clock'); await d.wait(300); await times(d, RIGHT, 2); await d.row('Start'); await d.tap(OK, 41000); d.expect('Timer'); },
  notes: async (d) => { await d.open('Apps', 'Notes'); await d.wait(500); await d.row('packing.txt'); await d.tap(OK, 900); },
  calculator: async (d) => { await d.open('Apps', 'Calculator'); await d.wait(400); await d.type('18*(4+3)', 60); await d.wait(300); await d.type('\n', 60); await d.wait(700); },
  alerts: async (d) => { if (d.sim.sim_battery) { d.sim.sim_battery(20, 0); await d.wait(6000); d.sim.sim_battery(87, 0); d.sim.sim_says(); } else d.sim.sim_friend(1); await d.wait(6000); await d.open('System', 'Alerts'); await d.wait(600); },
  battery: async (d) => { await d.open('Sensors', 'Battery'); await d.wait(1000); await d.tap(RIGHT, 700); },
  powermenu: async (d) => { await power(d, 0); },
  saver: async (d) => { has(d, 'sim_battery'); d.sim.sim_battery(20, 0); await d.wait(2200); },
  standby: async (d) => { has(d, 'sim_battery'); await power(d, 1); },
  quiet: async (d) => { await setting(d, 'Sound', 'Sound'); await d.row('Quiet hours'); await d.tap(OK, 700); await d.tap(DOWN, 200); await d.tap(DOWN, 400); },
  // Make it yours
  themes: async (d) => { await setting(d, 'Theme', 'Theme'); await times(d, UP, 2); await d.wait(500); },
  light: async (d) => { d.sim.sim_setting_put(SET_LIGHT, 1); await d.wait(600); await d.open('Apps'); await d.wait(400); },
  wallpaper: async (d) => { await setting(d, 'Home picture', 'Behind Home'); await d.tap(RIGHT, 1200); },
  upright: async (d) => { d.sim.sim_setting_put(SET_UPRIGHT, 1); await d.wait(900); await d.open('Apps'); await d.wait(600); },
  tones: async (d) => { await setting(d, 'Sound', 'Sound'); await d.row('Ringing sound'); await d.tap(OK, 800); d.expect('Ringing sound'); },
  presses: async (d) => { await setting(d, 'Buttons', 'Buttons'); },
  feel: async (d) => { await setting(d, 'Status light'); await d.wait(400); },
  units: async (d) => { await setting(d, 'Units'); await d.wait(300); },
  setup: async (d) => { d.sim.sim_fresh(); await d.wait(4000); await d.tap(OK, 700); await d.tap(OK, 900); d.expect('Setup'); },
  tour: async (d) => { d.sim.sim_tour(1); await d.wait(900); },
  // Games and fun
  dot: async (d) => { await d.tap(POWER, 700); await d.tap(RIGHT, 1500); },
  stack: async (d) => {
    await d.open('Apps', 'Signal Stack'); await d.wait(400); await d.tap(OK, 700);
    for (const m of [-4, 3, -1, 4, 1, -3]) { await times(d, m < 0 ? LEFT : RIGHT, Math.abs(m)); await d.hold(DOWN, 900); await d.wait(300); }
  },
  santa: async (d) => { d.sim.sim_santa(); await d.wait(2200); }
};
