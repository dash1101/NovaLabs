# Music

The **Media** app plays music from the device to a Bluetooth speaker or headphones. It is in **Tools**.

{{status:desk|The player is written and tested on a computer. It has not been tried with a real speaker yet.}}

{{screens:media|The first screen: the speaker, what is playing, and three choices.}}

## Get your music ready

It plays **WAV files only**: 16-bit, 44.1 kHz, mono or stereo. [FFmpeg](https://ffmpeg.org), a free program,
converts other files on your computer:

```
ffmpeg -i song.mp3 -ar 44100 -sample_fmt s16 song.wav
```

Put them in `/nova/music`. A folder works as a playlist. WAV files are big, about 10 MB for each minute in stereo, and the
board has less than 2 MB, so music really needs a [microSD card](phylaxd1-mod-sd.md). To use a folder on the card,
type this once in a terminal:

```
reg set Apps.NovaD1_Music /sd/music
```

## Connect and play

1. Put the speaker in pairing mode.
2. Open **Media**, then **Speaker**, then **Scan for speakers**. It takes about twelve seconds.
3. Press on your speaker to connect. It is remembered for next time.
4. Go back, open **Music**, and press on a song. To play a whole folder, hold the knob on it.

## While it plays

**Now Playing** has four buttons: previous, play or stop, next, and volume. Turn the knob to pick one and press to use it.
Holding the knob always stops the music.

There is no pause. **Stop** goes back to the start of the song.
