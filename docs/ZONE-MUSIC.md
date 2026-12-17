# Zone music: peaceful from afar, frightening up close

The owner's patch and score, which play in the hall (2026-12-17). This is what they chose, how it works, and what is left to do.

**The idea:** in most of the hall the music is calm and open. Walking towards the far left corner makes it darker and more dissonant, until it
is uncomfortable in the corner itself. The owner is happy with the sound, so keep it: change notes, levels or effects only with them.

| File | What |
|---|---|
| `sequencer/patches/zones-three-tracks.json` | The patch, edited by hand by the owner in Wirescape Shop |
| `sequencer/zones.json` | The score: notes and eight macro values for each zone |
| `sequencer/sequencer.js` | Plays the score. The game and the zone designer run this same file |
| `public/sound/patches/zone-music.json` | The game's copy of the patch, made by `node src/sound/make-patch.mjs`. Run it after editing the patch |
| `sequencer/README.md` | The zone designer, the page the zones were made with |

**To hear it:** open the patch in Shop, double-click `sequencer/start.cmd`, and click far, middle and near on the page. Tick
**Change the notes at once**. Only run one copy of the designer at a time.

## The zones
The owner drew them on a plan of the hall (2026-12-17): two quarter circles around the far left corner, where the back wall meets the left
wall, seen from the start. The small rooms are all far. Distances are metres from that corner, read off the sketch to about a metre; they are
the first numbers in `src/zones.js`. The visitor starts 34 m away.

```
  back wall
  +-----------+-------+-----------------+
  | near      |       |                 |
  | (zone 3)  |       |                 +---- rooms
  +--- 8 m ---+       |                 |
  |   middle (zone 2) |                 |
  +------ 14 m -------+                 |
  |                        far (zone 1) |
  +------------------ start ------------+
```

The tempo is 60 and a step is half a second.

| | far, zone 1 (over 14 m) | middle, zone 2 (8 to 14 m) | near, zone 3 (under 8 m) |
|---|---|---|---|
| Key | C major | C minor | C locrian |
| Chords | `1:5,9,13` `1:5,9,11` | `1:5,9,b13` `1:5,9,#11` | `b5:1,4,5` `b5:1,4,3` |
| Notes in a chord | 4 | 3 | 3 |
| Steps per chord | 40 (20 s) | 28 (14 s) | 20 (10 s) |
| Melody | none | `1 - . . 1 - . . . . . . . . . .` | `1 . 5 . . . . . . . . 1 . . . . . . . . . .` |
| Melody octave | 0 | -1 | -2 |
| Density | 0.2 | 0.1 | 0.28 |

Density changes nothing here: it only affects notes marked `?`, and these melodies have none.

`1:5,9,13` is the bass, then the chord's notes, counted from the key. The table is for reading: `zones.json` is what counts.

The owner had "Change the notes at once" ticked while choosing these. That setting isn't saved in `zones.json`. In the game it is
`sequencer.go(zone, true)`. Without it the notes wait for the next chord, at most 16 steps (8 s).

## The macros
Each cell is the value, then the seconds it takes to get there when the visitor enters that zone.

| # | Macro | far | middle | near | What it moves in this patch |
|---|---|---|---|---|---|
| 1 | Brightness | 0.655, 6 s | 0.495, 5 s | 0.155, 4 s | Pad and lead filters, and the samples' left-right balance |
| 2 | **Dark samples** | **0**, 8 s | **0.10**, 6 s | **0.50**, 5 s | Mixer 148, input A: the distorted samples |
| 3 | Space | 0.895, 8 s | 0.875, 6 s | 0.825, 5 s | Pad reverb mix |
| 4 | Grit | 0.305, 6 s | 0.585, 5 s | 0.945, 4 s | Nothing |
| 5 | Drone | 0.715, 6 s | 0.945, 5 s | 0.9, 4 s | Nothing |
| 6 | Chord | 0.595, 6 s | 0.405, 5 s | 0.275, 4 s | Pad level |
| 7 | Melody | 0.045, 4 s | 0.175, 3 s | 0.465, 2 s | Lead level |
| 8 | Movement | 0.785, 6 s | 0.595, 5 s | 0.905, 4 s | Lead attack and release, and how often its tape drags |

Grit and Drone belonged to a voice the owner deleted. They are free if something else should follow the zones; `sequencer.js` always
wants eight.

## The patch
Three tracks with their own effects. Numbers are module ids.

```
PAD      chord notes -> voice 10 -> filter 12 -> amp 13 -> ensemble 14 -> reverb 15 -> low cut 16 -> EQ 17 --+
LEAD     melody ------> voice 30 -> filter 32 -> amp 33 -> tape echo 34 -> low cut 36 -> EQ 37 --------------+-> mix 40-43 --+
SAMPLES  Sound Field 128 -+-> saturator 143 -> resonator 146 -> A --+                                                        |
                          +-------------- clean --------------> B --+- mixer 148 -> blur 129 -> stereo 116 -> filter 118     |
                                                                         -> gentle compressor 149 -> mix 150-151 <-----------+
                                                                                                          |
                                                                                              limiter 44 -> out
```

**Mixer 148 is the main zone effect.**
- **B, the clean nature recordings, stays at 0.40 in every zone.** No macro moves it.
- **A, the same recordings heavily saturated and through a resonator, is the frightening part:** 0 far, 0.10 middle, 0.50 near.
- Macro 2 reaches `level_a` through a cable with amount 0.5. The knob goes from 0 to 2, so the macro's value is the level. Leave the
  knob itself at 0, because the macro adds to it.

Worth knowing:
- All three tracks go through one limiter, so nothing can pass -0.38 dB. It is a safety net: in the measurements below it never had to act.
- The samples' compressor (149) only works on the loud moments in near: 5.5 dB at most, usually nothing.
- `level_b` on mixers 150 and 151 is the samples' level. 0.229 cancels the limiter's 12.8 dB input gain, so change the two together.
- Pad and lead share the octave from middle C. In middle they were equally loud from 240 to 310 Hz, which sounded muddy, so the pad's EQ dips
  5 dB at 285 Hz and the lead's low cut is at 90 Hz.
- The sequencer's root note plays nothing here: its voice was deleted. The notes still pass through, so nothing needs changing.
- Modules 21, 113, 114, 124, 125 and 134 end nowhere. The game's copy leaves them out, with 122, 123 and 132, which only feed them.

## How it runs in the game
- `src/sound/index.js` loads the patch and the score at Enter and passes each `zone` event on ([SOUND-HOOK.md](SOUND-HOOK.md)).
- `src/sound/processor.js` runs `sequencer.js` on the audio thread. A zone change is `sequencer.go(zone, true)`: new notes at the next step,
  within half a second. Chord and melody go to MIDI In and MIDI to CV modules. `sequencer.macros`, which already glide, go to Zones (103).
- The sequencer counts the sound made, not a clock. When a page is opened on a wall it stops with the engine, then goes on from the same
  note. If the visitor is in another zone by then, the music moves there.
- The game's copy of the patch takes the samples' balance (116) from Zones `out1`, because the browser engine has no OSC.

Checked 2026-12-17 in Edge without a window, muted: far, middle and near give 148 A = 0, 0.10 and 0.50 with each zone's notes;
pause, resume and a zone change while paused work; no errors, invalid samples or clipping. The average levels match the table below within 0.5 dB.

## What is left to do
1. **Listen to it in the hall.** Nobody has heard it in a browser yet.
2. **Try a weak laptop and a phone.** It takes about half of one core on the PC ([SOUND.md](SOUND.md), "Load").
3. **Before publishing:** put the engine's source (workshop `30d6261d` with `src/sound/engine.patch`) on the branch `gallery-engine` of
   `wirescape-lab`, and put its commit in `CREDITS.md`. Only then push this repository.
4. **Lighter recordings** for Sound Field, to bring the download under 10 MB. A patch stores a recording by its number, so keep the order.

## Measured, not judged by ear
Rendered silently on the desktop engine, 60 s per zone. Mixer 148 A settled at 0, 0.10 and 0.50. No clipping, no crackle.

| | far | middle | near |
|---|---|---|---|
| Whole song, average L / R (dB) | -31 / -27 | -32 / -30 | -25 / -27 |
| Highest peak (dB) | -13 | -12 | -5.7 |
| Samples track alone, average L / R (dB) | -63 / -57 | -40 / -37 | -26 / -29 |

Near is louder than the other zones because of the dark samples.

## What each recording costs
Measured 2026-12-17 in Node with the browser engine: samples track alone, one recording at a time, 5 minutes per zone. Each is 17 s and 750 KB.
The processor load is the same with any of them removed.

| Recording (number in the patch) | Compressed | middle (dB) | near (dB) |
|---|---|---|---|
| All six | 3.7 MB | -39 | -28 |
| Blackbird (2) | 600 KB | -41 | -29 |
| Song thrush (3) | 587 KB | -42 | -30 |
| Tawny owl (4) | 596 KB | -44 | -33 |
| Waterfall (5) | 668 KB | -45 | -31 |
| Forest song (7) | 624 KB | -56 | -42 |
| Wind in leaves (6) | 664 KB | -60 | -46 |

Wind in leaves and Forest song are the ones to drop first: 1.3 MB compressed, and 14 to 18 dB under the whole track in near. In far, where only the clean
samples play, Forest song is about as loud as the others (Sound Field alone), so listen there before dropping it.

## Settled with the owner
- This replaces "C minor slow" in the hall.
- The clean samples stay at 0.40 in every zone; they are background that blends in.
- The samples stay in the engine for now (4.5 MB). The owner plans to replace them with fewer or lighter ones for the website.

## To settle with the owner
- Should zones switch at their edges, as now, or should some macros follow `nearness` smoothly?
