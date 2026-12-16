# Connecting the sound

`src/zones.js` exports `gallery`. The sound code needs nothing else from this project.

```js
import { gallery } from '../zones.js';

gallery.addEventListener('enter', () => {});   // the visitor clicked Enter: start the AudioContext here
gallery.addEventListener('zone', (e) => {});   // e.detail.zone is now 'far', 'middle' or 'near'

gallery.state.nearness;   // 0 (10 m or more away) to 1 (1 m or closer), updated every frame
```

- `enter` fires once, inside the click, so the browser allows sound. A first `zone` event follows it immediately.
- `state` is one object, updated in place: `x`, `z` (metres), `distance` (metres to the front of the work), `nearness`,
  `zone`, `moving`, `entered`. Read it about 20-30 times a second for parameters; don't send one message per frame.
- A zone change has 0.3 m of slack, so standing on an edge doesn't flip back and forth.
- Crossfade patches over a second or more. Frames stop when the tab is hidden, so fade or hold there.
- Add `import './sound/index.js';` to `src/main.js`, and keep everything else in `src/sound/`. Put the wasm and worklet
  files in `public/sound/` and load them with `import.meta.env.BASE_URL + 'sound/...'`.
- `?debug` in the address shows the live numbers. `gallery` is also available in the browser console.
