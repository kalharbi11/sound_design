# Looks

Each file is one version of the space, opened with `?look=<name>` or the 1-3 keys. `panels` is the one picked
(2026-12-16) and opens by default; its cables and pipes are in `panels-overhead.js`. They share nothing, so `hall` and
`stage` can simply be deleted. A look exports:

```js
export default {
  label: 'Low hall',                          // shown on the switcher
  room: { width, depth, height },             // metres; walls at +-width/2 and +-depth/2, floor at y = 0
  start: { x, z },                            // where the visitor begins, facing -z
  blocks: [{ x, z, width, depth }],           // things to bump into, such as pillars
  exposure: 1,                                // renderer exposure (ACES)
  build({ scene, renderer, camera }) {        // adds everything visible; may be async
    return (time, dt) => {};                  // optional, called every frame (seconds)
  },
};
```
