# Zone designer

Design how the music changes from zone to zone, by ear, in Wirescape Shop. A small script plays the notes and moves eight
macros; you shape the sound in Shop. It all ends up in `zones.json`, which the game can play as it is.

## Start
Needs Node.js, nothing else to install. Shop and the script run on the same computer.
1. In Shop: **Open** one of the two patches in `patches/`.
   - `zones-c-minor-slow.json`: the hall's patch, with a chord and a melody voice added.
   - `zones-blank.json`: three plain voices with echo and reverb, to design something new.
2. Double-click `start.cmd`. The music starts and the page opens (http://127.0.0.1:5199).
3. Click a zone to walk into it. Closing the script's window stops the notes.

## Design a zone
- **Notes** (key, chords, melody, density) and the macros' **value** and **seconds** belong to the zone you are in.
  Every change is heard and saved at once.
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
Macros and density start moving when you enter. The notes change at the next chord, starting on the chord of the new zone that shares the most notes
with the old one. Shared notes keep sounding; the others move to the nearest place. Tick "Change the notes at once" to skip the wait.

## For whoever puts it in the game
Nothing is connected to the game yet. `sequencer.js` has no clock, network or browser calls, so it can run in `public/sound/processor.js`:
- Each block: `events = sequencer.advance(frames / sampleRate)`. On a zone change: `sequencer.go(name)`. The starter zones are named like
  those in `src/zones.js`.
- The game refuses OSC modules. In the game's copy of the patch, replace **Sequencer** with a MIDI In (`config.endpoint` `root`, `chord`,
  `melody`) and a MIDI to CV per part: root mono with legato and 1 voice, chord 6 voices, melody 4. Announce the three names with the
  `web.midiSources` command and send the events with `wsw_midi`. The current `wirescape.wasm` has both.
- Remove **Macros from the zones** and set `knob1` to `knob8` of **Zones** to `sequencer.macros`.
- `seconds` is the same as `glide` in `sound.turn()`: 95% of the way there in that time.

## Files
`sequencer.js` the logic · `zones.json` the score · `designer.mjs`, `designer.html` the script and its page · `make-patches.py` made the two
patches (running it again overwrites them) · `sequencer.test.mjs` tests: `node --test`. Notes go to port 9050 on this computer only.

To check an engine without sound: close Shop and the script, then `python check.py <path to wirescape-engine.exe>`.
