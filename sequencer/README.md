# Zone designer

Design how the music changes from zone to zone, by ear, in Wirescape Shop. A small script plays the notes and moves eight
macros; you shape the sound in Shop. It all ends up in `zones.json`, which the game can play as it is.

## Start
Needs Node.js, nothing else to install. Shop and the script run on the same computer.
1. In Shop: **Open** one of the four patches in `patches/`.
   - `zones-three-tracks.json`: **the owner's choice for the gallery**, matching `zones.json`. A pad, a lead and nature recordings, each with its
     own effects.
   - `zones-c-minor-slow.json`: the hall's patch, with a chord and a melody voice added.
   - `zones-atmosphere.json`: the hall's patch for slow chords: the drone holds, the lead swells (short stabs when Movement is above half),
     and Space also drives a spectral blur. Above half, Movement makes a tape drag the pitch.
   - `zones-blank.json`: three plain voices with echo and reverb, to design something new.
2. Double-click `start.cmd`. The music starts and the page opens (http://127.0.0.1:5199).
3. Click a zone to walk into it. Closing the script's window stops the notes.

## Design a zone
- **Notes** (key, chords, melody, density) and the macros' **value** and **seconds** belong to the zone you are in.
  Every change is heard and saved at once.
- **Options**: the arrows above the notes flip through ideas for this zone, and **Use this idea in every zone** sets the matching ones
  in all three. They replace the zone's notes (key, scale, chords, chord length, melody) and leave the macros and parts alone.
  "Before" is what the zone played on 2026-12-16. Add your own in `options.json` and reload the page.
- **Chords** can be scale degrees (`1 6`) or written out: `1:5,b9,#11` is the bass, then up to four notes, all counted from the key.
  In a written chord semitones may sit side by side, and the bass stays in the octave from G2.
- **The sound** is the patch. Change anything in Shop and cable the eight outputs of the **Zones** module (Macros) to whatever
  should move. How far it moves is the cable's amount. Save the patch in Shop.
- Move macros with the page's sliders, and leave the knobs on the Zones module in Shop at 0: they add to the slider and are not saved
  here. Renaming a macro on the page doesn't rename it in Shop, so give it the same name there.
- Other patches: copy the modules **Sequencer**, **Macros from the zones** and **Zones** into them. An audio input takes one cable, so
  join voices with a Mixer.

| Sequencer output | What |
|---|---|
| Root pitch, gate | One voice, slides from note to note |
| Chord pitch, gate | Six voices on one cable: up to four notes, and the old ones ring on |
| Melody pitch, gate, velocity | Four voices on one cable |

## How zones change
Macros and density start moving when you enter. The notes change at the next chord, or after 16 steps if the chord is longer, starting on the chord of the new zone that shares the most notes
with the old one. Shared notes keep sounding; the others move to the nearest place. Tick "Change the notes at once" to skip the wait.

## For whoever puts it in the game
The chosen patch, its zones and what is left to do: `docs/ZONE-MUSIC.md` in the gallery. In general:

Nothing is connected to the game yet. `sequencer.js` has no clock, network or browser calls, so it can run in `public/sound/processor.js`:
- Each block: `events = sequencer.advance(frames / sampleRate)`. On a zone change: `sequencer.go(name)`. The starter zones are named like
  those in `src/zones.js`.
- The game refuses OSC modules. In the game's copy of the patch, replace **Sequencer** with a MIDI In (`config.endpoint` `root`, `chord`,
  `melody`) and a MIDI to CV per part: root mono with legato and 1 voice, chord 6 voices, melody 4. Announce the three names with the
  `web.midiSources` command and send the events with `wsw_midi`.
- Remove **Macros from the zones** (recable anything else it feeds) and set `knob1` to `knob8` of **Zones** to `sequencer.macros`.
- `seconds` is the same as `glide` in `sound.turn()`: 95% of the way there in that time.

## Files
`sequencer.js` the logic · `zones.json` the score · `options.json` the ideas to flip through · `designer.mjs`, `designer.html` the script and its page · `make-patches.py` made `zones-c-minor-slow.json` and `zones-blank.json`
patches (running it again overwrites them) · `sequencer.test.mjs` tests: `node --test`. Notes go to port 9050 on this computer only.

To check an engine without sound: close Shop and the script, then `python check.py <path to wirescape-engine.exe>`.
