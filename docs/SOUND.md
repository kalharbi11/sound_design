# The sound: patches and knobs

The Wirescape engine runs in the browser as WebAssembly. `src/sound/index.js` loads the patches when the visitor clicks
Enter and plays the first one. **Nothing is mapped yet**: no knob follows the visitor until someone adds it.

## Mapping
No OSC and no server: any knob in a patch can be set directly from the page. Make `src/sound/map.js`, add
`import './sound/map.js';` to `src/main.js`, and start from this:

```js
import { gallery } from '../zones.js';
import { sound } from './index.js';

const chapel = { patch: 'hollow-chapel' };
setInterval(() => {
  const { nearness, x, zone } = gallery.state;        // see SOUND-HOOK.md
  sound.turn('4.cutoff', nearness, chapel);                 // knob position: 0 fully left, 1 fully right
  sound.set('11.mix', 0.1 + 0.5 * (1 - nearness), chapel);  // or a value in the knob's own unit
}, 40);

gallery.addEventListener('zone', () => {
  sound.play(gallery.state.zone === 'near' ? 'breathing-walls' : 'hollow-chapel');
});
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
| `sound.volume(0..1)` | Overall volume |
| `sound.ready` | Promise: patches loaded and playing |
| `sound.patch`, `sound.patches` | The playing patch, and all names |

`set` and `turn` take options last: `{ glide: 1 }` (seconds) and `{ patch: 'name' }`. **Name the patch when there is more
than one**: without it the call goes to whichever is playing, where the same id can be a different knob (`4.cutoff` exists
in both placeholder patches, and opening it fully in the second one is harsh noise).

**Finding a knob:** open the site, click Enter, and run `console.table(sound.params())` in the browser console. Try it
there too: `sound.turn('4.cutoff', 0.2)`. An `id` is the module's number in the patch, a dot, and the knob.

**Macros are the sturdier choice.** In Shop, add a Macros module, name a knob (say "Closeness") and cable its output to
whatever should change. Here it is `sound.turn('Closeness', nearness)`. How far each thing moves is then set by ear in
Shop, and the mapping still works when the patch is rebuilt. Direct ids change if a module is deleted and added again.

## Patches
Save the patch in Shop, put the file in `public/sound/patches/` and add a line in `src/sound/patches.js` (volume, glide
and fade times are there too). The two in there now are Wirescape library patches, as placeholders.
- It should play by itself: there is no keyboard or MIDI here, and OSC modules are refused. Output is stereo.
- All patches load at Enter, before any sound. Most take about 20 ms each; a heavy one took 0.7 s.
- Only the playing patch uses the processor (two during a crossfade). Check heavy patches on a weak laptop and a phone.

## The engine
`public/sound/wirescape.wasm` (2.3 MB, 1.1 MB compressed) is built, unmodified, from `app/` in
`C:\Users\khalid\wirescape-workshop` at commit `1ad4b63`. To update it, in Git Bash from that folder:

    source C:/Users/khalid/emsdk/emsdk_env.sh
    emcmake cmake -S app/targets/web -B <temp folder> -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build <temp folder>

Copy `wirescape.wasm` from there and change the commit above and in `CREDITS.md`. `public/sound/processor.js` is this
project's own: it runs the engine on the audio thread and does the gliding.
