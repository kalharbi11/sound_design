# Zone music: peaceful from afar, frightening up close

The owner's patch and score for the hall (2026-12-17), ready to put in the game. **Nothing here plays on the site yet.** This is for whoever
does that with the owner: what they chose, how it works, and what is left to do.

**The idea:** far from the work the music is calm and open. Walking closer makes it darker and more dissonant, until it is uncomfortable
at the work itself. The owner is happy with the sound, so keep it: change notes, levels or effects only with them.

| File | What |
|---|---|
| `sequencer/patches/zones-three-tracks.json` | The patch, edited by hand by the owner in Wirescape Shop |
| `sequencer/zones.json` | The score: notes and eight macro values for each zone |
| `sequencer/sequencer.js` | Plays the score. No clock, network or browser calls, so the game can use it as it is |
| `sequencer/README.md` | The zone designer, the page the zones were made with |

**To hear it:** open the patch in Shop, double-click `sequencer/start.cmd`, and click far, middle and near on the page. Tick
**Change the notes at once**. Only run one copy of the designer at a time.

## The zones
Distances are the ones in `src/zones.js`. The tempo is 60 and a step is half a second.

| | far (over 6 m) | middle (2.5 to 6 m) | near (under 2.5 m) |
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
- Modules 21, 113, 114, 124, 125 and 134 end nowhere. They can go from the game's copy to save processor time, not from the original.

## What is left to do
1. **Build a newer engine.** `public/sound/wirescape.wasm` (workshop commit `1ad4b63`) doesn't have five of the modules: Sound Field
   (`essentials.sound_field`), Lush Reverb (`essentials.lush_reverb`), Ensemble (`essentials.ensemble`), Tape (`essentials.tape`) and Spectral
   Blur (`fx.spectral_blur`). The workshop's `main` has them (checked at `30d6261d`). The steps are in [SOUND.md](SOUND.md), "The engine";
   `src/sound/engine.patch` is still needed. Publish the matching source and update the commit in `CREDITS.md` and `SOUND.md`.
2. **Watch the download.** Sound Field's six recordings are built into the engine: 4.5 MB, on top of today's 2.3 MB. The limit for the
   whole site is about 10 MB. If that is too much, ask the owner which recordings can go. A patch stores a recording by its number, so
   removing one changes which sound the others play.
3. **Credit the recordings** in `CREDITS.md` when that engine goes in. All six are CC0 from Freesound; authors and links are in the workshop's
   `app/modules/sound_field/README.md`.
4. **Make the game's copy of the patch** in `public/sound/patches/`. The engine refuses OSC, so both OSC modules go:
   - **Sequencer (101):** replace with MIDI In and MIDI to CV, as in `sequencer/README.md`. Only chord and melody are needed: row 3 (pitch) and
     row 4 (gate) feed 10 and 11, and row 5 and row 6 feed 30 and 31.
   - **Macros from the zones (102):** remove, and set `knob1` to `knob8` of Zones (103) from `sequencer.macros`. **Row 1 also goes straight to the samples'
     balance** (116 `balance`, amount 0.75), past the macro module. Cable 103 `out1` there instead with the same amount, or the samples stay on the left.
5. **Run the sequencer** in `public/sound/processor.js`, and call `sequencer.go(zone, true)` on the `zone` event from `src/zones.js`
   ([SOUND-HOOK.md](SOUND-HOOK.md)). The zone names already match. `sequencer.macros` already glides over the seconds above, so
   don't glide it a second time.
6. **Check the load** on a weak laptop and a phone. This patch has never run in a browser.

## Measured, not judged by ear
Rendered silently on the desktop engine, 60 s per zone. Mixer 148 A settled at 0, 0.10 and 0.50. No clipping, no crackle.

| | far | middle | near |
|---|---|---|---|
| Whole song, average L / R (dB) | -31 / -27 | -32 / -30 | -25 / -27 |
| Highest peak (dB) | -13 | -12 | -5.7 |
| Samples track alone, average L / R (dB) | -63 / -57 | -40 / -37 | -26 / -29 |

Near is louder than the other zones because of the dark samples.

## Settled with the owner
- This replaces "C minor slow" in the hall.
- The clean samples stay at 0.40 in every zone; they are background that blends in.
- The samples stay in the engine for now (4.5 MB). The owner plans to replace them with fewer or lighter ones for the website.

## To settle with the owner
- Should zones switch at their edges, as now, or should some macros follow `nearness` smoothly?
