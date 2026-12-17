# The sound: patches and knobs

The Wirescape engine runs in the browser as WebAssembly. When the visitor clicks Enter, `src/sound/index.js` loads one patch, the
owner's zone music, and a sequencer plays it: notes and eight macros for each zone (far, middle, near).

| What | Where |
|---|---|
| The music: what it is, the zones, how it runs in the game | [ZONE-MUSIC.md](ZONE-MUSIC.md) |
| Designing notes and macros per zone in Shop | [sequencer/README.md](../sequencer/README.md) |
| The score and the sequencer, shared by the game and the zone designer | `sequencer/zones.json`, `sequencer/sequencer.js` |
| The audio thread: engine, sequencer, knob gliding | `src/sound/processor.js` |
| Which patches load | `src/sound/patches.js` |

## Moving more knobs
The eight macros already follow the zones. Any other knob in a patch can be set directly from the page. Make `src/sound/map.js`, add
`import './sound/map.js';` to `src/main.js`, and start from this:

```js
import { gallery } from '../zones.js';
import { sound } from './index.js';

setInterval(() => {
  const { nearness, x, zone } = gallery.state;        // see SOUND-HOOK.md
  sound.turn('12.cutoff', 0.4 + 0.3 * nearness);      // knob position: 0 fully left, 1 fully right
  sound.set('148.level_b', 0.4 + 0.2 * nearness);     // or a value in the knob's own unit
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
there too: `sound.turn('12.cutoff', 0.2)`. An `id` is the module's number in the patch, a dot, and the knob.

**The eight zone macros** (module 103: Brightness, Dark samples, Space...) belong to the score. Setting one from here works
until the visitor reaches another zone, then the score moves it again. Change them in `zones.json` instead.

**Macros are the sturdier choice.** In Shop, add a Macros module, name a knob (say "Closeness") and cable its output to
whatever should change. Here it is `sound.turn('Closeness', nearness)`. How far each thing moves is then set by ear in
Shop, and the mapping still works when the patch is rebuilt. Direct ids change if a module is deleted and added again.

## Patches
Save the patch in Shop, put the file in `public/sound/patches/` and add a line in `src/sound/patches.js` (volume, glide
and fade times are there too). Every patch listed there loads, so list only what plays.
- It plays by itself, or from a score: give it `score` and `macros` in `patches.js`, and MIDI In modules whose endpoint is
  `root`, `chord` or `melody`. There is no keyboard, and OSC modules are refused. Output is stereo.
- **Groove** plays by itself: its Start button is pressed for you, from step 1. With its tempo on "host" it follows the
  patch's own tempo (`settings.transport.bpm` in the file), or 120 when the file has none, as in Shop.
- **Keyboard** stays at velocity 0 until a key is pressed, so a sound that takes its velocity from one is silent here.
  In Shop, one key press is enough to hide this. Unplug that cable before saving.
- All patches load at Enter, before any sound. The zone music takes 0.25 s on the PC.
- Only the playing patch uses the processor (two during a crossfade). Check heavy patches on a weak laptop and a phone.

### The zone music
`public/sound/patches/zone-music.json` is made from the owner's `sequencer/patches/zones-three-tracks.json`. **After every edit of
that patch, run:**

    node src/sound/make-patch.mjs

It replaces the two OSC modules (the notes arrive as MIDI and the macros are set directly), leaves out modules that reach no output,
and stops with a message if it meets something it doesn't know. It changes nothing that can be heard. A new `zones.json` needs no step.

`c-minor-slow.json` beside it isn't loaded. It stays because `sequencer/make-patches.py` builds two of the zone designer's patches from it.

### Load
Measured 2026-12-17 on the PC (i7-14700HX), as time in the engine against real time. One core; the same in every zone:

| | far | middle | near |
|---|---|---|---|
| Engine alone, in Node, 60 s | 46% | 46% | 44% |
| In the hall, Edge without a window | 46% | 54% | 56% |

When other programs kept the PC busy it read up to twice as high. A block has 2.67 ms: in near the middle value is 1.2 ms and 99% are
under 2.2 ms. **The resonator (146) costs the most by far**: without it the patch takes 27% instead of about 48% (near, 2 minutes in Node). It
costs the same in far, where mixer 148 mutes it. Sound Field alone takes 0.7%. Removing it looks like a big saving only because the resonator
idles when nothing feeds it. Fewer recordings save download, not processor ([ZONE-MUSIC.md](ZONE-MUSIC.md), "What each recording costs"). **A phone or weak laptop may not keep up (crackling); that hasn't been tried.**

## The engine
`public/sound/wirescape.wasm` (7.0 MB, 4.9 MB compressed) is built from `app/` in `C:\Users\khalid\wirescape-workshop` at commit
`30d6261dcd8ac258fca9202b691fd89c3d04896a` with Emscripten 3.1.74, every module included, and one change, `src/sound/engine.patch`. 4.5 MB of
it is Sound Field's six recordings. The change empties a queue that the desktop app empties and the web version doesn't. Without it the
engine refuses notes once 256 have played. The same fix belongs in the workshop; until it is there, apply it to a copy.

To build, in Git Bash from an empty folder outside the workshop:

    git -C C:/Users/khalid/wirescape-workshop archive main app | tar x
    git init && git apply <gallery>/src/sound/engine.patch
    source C:/Users/khalid/emsdk/emsdk_env.sh
    emcmake cmake -S app/targets/web -B build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build build

Copy `build/wirescape.wasm` here and change the commit above and in `CREDITS.md`. Publish the matching source before the site
([PUBLISH.md](PUBLISH.md)).

**Download:** `npm run build` makes 16 MB, but nobody downloads all of it. Opening the hall takes 11.7 MB, or 9.6 MB if the server
compresses the engine. That is over the 10 MB guideline, which the owner accepted until the recordings are swapped for lighter ones.
