# The sound: patches and knobs

The Wirescape engine runs in the browser as WebAssembly. `src/sound/index.js` loads the patches when the visitor clicks
Enter and plays the first one: the owner's "C minor slow" (below). **Nothing is mapped yet**: no knob follows the visitor until someone adds it.

To design notes and macros per zone in Shop, use the zone designer: [sequencer/README.md](../sequencer/README.md).
The owner's patch and zones for the hall, waiting to be put in: [ZONE-MUSIC.md](ZONE-MUSIC.md).

## Mapping
No OSC and no server: any knob in a patch can be set directly from the page. Make `src/sound/map.js`, add
`import './sound/map.js';` to `src/main.js`, and start from this:

```js
import { gallery } from '../zones.js';
import { sound } from './index.js';

setInterval(() => {
  const { nearness, x, zone } = gallery.state;        // see SOUND-HOOK.md
  sound.turn('28.cutoff', 0.4 + 0.3 * nearness);      // knob position: 0 fully left, 1 fully right
  sound.set('35.mix', 0.6 - 0.4 * nearness);          // or a value in the knob's own unit
}, 40);
```

Knobs glide to a new value over 0.2 s, so 25 updates a second sound smooth. Calls before the sound is ready, or with
a knob the patch doesn't have, do nothing and return `false` (an unknown knob also warns once in the console).

| Call | What it does |
|---|---|
| `sound.params()` | Every knob of the playing patch: `id`, `macro`, `module`, `name`, `min`, `max`, `unit`, `value`... |
| `sound.turn(id, 0..1)` | Turn a knob to a position. Frequencies turn by ear, so 0.5 is a musical middle, not 10 kHz |
| `sound.set(id, value)` | Set a knob to a value, kept inside its range |
| `sound.get(id)` | The last value set. LFOs and other cables inside the patch still move the knob around it |
| `sound.play(name, seconds)` | Crossfade to another patch. The old one pauses and later continues from there |
| `sound.pause(seconds)` | Fade out, then stop the engine, so a page's own synth has the processor to itself |
| `sound.resume(seconds)` | Start the engine again where it stopped and fade back in |
| `sound.volume(0..1)` | Overall volume |
| `sound.ready` | Promise: patches loaded and playing |
| `sound.patch`, `sound.patches` | The playing patch, and all names |

`pause`, `resume`, `play` and `volume` can be called at any time, also before Enter, twice in a row, or in the middle of a
fade: the last call counts. While paused, `play` only chooses what `resume` will play. `src/viewer.js` pauses the sound
while a page is open.

`set` and `turn` take options last: `{ glide: 1 }` (seconds) and `{ patch: 'name' }`. **Name the patch when there is more
than one**: without it the call goes to whichever is playing, where the same id can be a different knob.

**Finding a knob:** open the site, click Enter, and run `console.table(sound.params())` in the browser console. Try it
there too: `sound.turn('28.cutoff', 0.2)`. An `id` is the module's number in the patch, a dot, and the knob.

**Macros are the sturdier choice.** In Shop, add a Macros module, name a knob (say "Closeness") and cable its output to
whatever should change. Here it is `sound.turn('Closeness', nearness)`. How far each thing moves is then set by ear in
Shop, and the mapping still works when the patch is rebuilt. Direct ids change if a module is deleted and added again.

## Patches
Save the patch in Shop, put the file in `public/sound/patches/` and add a line in `src/sound/patches.js` (volume, glide
and fade times are there too).
- It should play by itself: there is no keyboard or MIDI here, and OSC modules are refused. Output is stereo.
- **Groove** plays by itself: its Start button is pressed for you, from step 1. With its tempo on "host" it follows the
  patch's own tempo (`settings.transport.bpm` in the file), or 120 when the file has none, as in Shop.
- **Keyboard** stays at velocity 0 until a key is pressed, so a sound that takes its velocity from one is silent here.
  In Shop, one key press is enough to hide this. Unplug that cable before saving.
- All patches load at Enter, before any sound. Most take about 20 ms each; a heavy one took 0.7 s.
- Only the playing patch uses the processor (two during a crossfade). Check heavy patches on a weak laptop and a phone.

### C minor slow
`c-minor-slow.json` is the owner's `cminorslow.json` from Shop, with the Keyboard taken out. To make it again, open the
original in Shop and remove:
- the cable Keyboard velocity -> "Frozen voices" velocity. Without it those voices play at full velocity.
- the modules Keyboard (1) and the Quantizer it fed (30), which then reach nothing.
- the cable from the VCF (28) into Ember's (16) right input. Both inputs got the same signal, and with one Ember does
  half the work for exactly the same sound.

The pattern is 64 steps of one second, so it repeats every 64 s, with a few notes left to chance. Only Groove's pitch output
is connected, which is the first note of each chord: C, F, Eb, Bb and D. The Macro Oscillator (14) builds the chord on it,
and its Harmonics knob, at 0.23, is on "sus4" (root, fourth, fifth). About 0.32 would be minor.

Measured on the PC (i5-10400F), it runs at 6.9 times real time, so about 15% of one core. The two reverbs (about a
quarter) and Ember (a fifth) cost most.

## The engine
`public/sound/wirescape.wasm` (2.3 MB, 1.1 MB compressed) is built from `app/` in `C:\Users\khalid\wirescape-workshop` at
commit `1ad4b63` with one change, `src/sound/engine.patch`. Without it a Groove goes silent after 256 notes (nine minutes
of "C minor slow"), because the web version never empties a queue that the desktop app does. The same fix belongs in the
workshop; until it is there, apply the patch to a copy of `app/` before building (`git apply` from the folder that holds
`app/`). Then, in Git Bash from that folder:

    source C:/Users/khalid/emsdk/emsdk_env.sh
    emcmake cmake -S app/targets/web -B <temp folder> -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build <temp folder>

Copy `wirescape.wasm` from there and change the commit above and in `CREDITS.md`. `public/sound/processor.js` is this
project's own: it runs the engine on the audio thread and does the gliding.
