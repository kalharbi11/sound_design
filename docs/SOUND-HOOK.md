# Where the visitor is

The sound side (playing patches, setting knobs) is in `docs/SOUND.md`.

`src/zones.js` exports `gallery`. The sound code needs nothing else from this project.

```js
import { gallery } from '../zones.js';

gallery.addEventListener('enter', () => {});   // the visitor clicked Enter: start the AudioContext here
gallery.addEventListener('zone', (e) => {});   // e.detail.zone is now 'far', 'middle' or 'near'

gallery.state.nearness;   // 0 (20 m or more from the corner) to 1 (2 m or closer), updated every frame
```

- `enter` fires once, inside the click, so the browser allows sound. A first `zone` event follows it immediately.
- `state` is one object, updated in place: `x`, `z` (metres), `distance` (metres to the hall's far left corner, the centre of the zones), `nearness`,
  `zone`, `moving`, `entered`. Read it about 20-30 times a second for parameters; don't send one message per frame.
- A zone change has 0.3 m of slack, so standing on an edge doesn't flip back and forth.
- Crossfade patches over a second or more. Frames stop when the tab is hidden, so fade or hold there.
- Sound code stays in `src/sound/`. Files it loads stay in `public/sound/`, fetched with `import.meta.env.BASE_URL + 'sound/...'`.
- `?debug` in the address shows the live numbers. `gallery` is also available in the browser console.
