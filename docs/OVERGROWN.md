# The overgrown hall

Asked for by the owner on 2026-12-24. The hall becomes an abandoned place: nature is slowly coming in, and the cables overhead
all lead to a pile of old screens in the far left corner, where the music turns frightening.

The word that matters most is **subtle**. It stays the same dark, foggy, quiet, almost colourless hall. Every part should
look real and well made up close, and not shout from far away.

## The parts
| Part | Files it owns | Branch |
|---|---|---|
| Rooms behind doorways, shared light, putting it together, final brightness | `src/plan.js`, `src/shader.js`, `src/space.js`, `src/room.js`, `src/main.js`, `tools/` | `look/overgrown` |
| Cables and tubes overhead | `src/overhead*.js`, `public/overhead/` | `look/cables` |
| Growth: weeds, vines, cracks, rubble, wall texture | `src/growth*.js`, `src/ground.js`, `public/growth/` | `look/growth` |
| The corner: screens and test equipment | `src/corner*.js`, `src/screens.js`, `public/corner/`, `docs/SCREENS.md` | `look/corner` |

Stay in your own files. If you need a change in a shared one, make it small, in a commit of its own, and name it in your report.
Each part adds its own rows to `CREDITS.md` and one short section to this document, under "How it is made".

## What the parts hand each other
`src/space.js` builds them in this order: corner, overhead, growth.

| From | To | What |
|---|---|---|
| corner | overhead | `sockets: [{ at, out }]`: where cables from the ceiling plug in, and the direction each socket faces |
| corner | growth | `footprints: [{ x, z, width, depth, turn }]`: what stands on the floor |
| corner | everything | `src/screens.js`: the light the screens throw on surfaces, in reflections and in the haze |
| overhead | growth | `routes: [{ points, radius, kind }]`: every cable's path, so vines can climb some of them |

Until the real corner is merged, `src/corner.js` is a few plain boxes with sockets on them. The real pile will fill about the same
place: up to 4.6 m along both walls and 4.4 m high (`CORNER` in `src/plan.js`).

## Materials
Everything is drawn with `material({...})` from `src/shader.js`, so it gets the hall's light and haze. The list of what it takes is in
that file. There are no lights in the scene and no shadows: draw darkness where things touch into the surface (`open`, or a darker `albedo`).
Small or thin things use `fast: true`. A picture used as a texture needs mipmaps, and leaves need their edges to survive them.

## Limits
It has to run on a laptop with weak graphics. Before this work a frame was 310k triangles and at most 22 draws.

| Part | Triangles in all | Draws | Download |
|---|---|---|---|
| Cables | 350k | 6 | 0.3 MB |
| Growth | 250k | 10 | 1.5 MB |
| Corner | 150k | 12 | 2.5 MB, of which videos 1.5 MB |

- `src/screens.js` runs for every pixel of everything: at most 4 lights, and skip it quickly where they don't reach.
- No post-processing and no extra passes over the whole scene.
- Same on every visit: use the `random` you are given, not `Math.random`.
- Only CC0 or public domain files, or a licence that clearly allows this use. Each one goes in `CREDITS.md` with its link and licence.
- Keep clear: the panels and signs, the doorways, the walk from the start to every room and to the corner. Nothing hangs below 2.3 m
  where people walk, except close to a wall or over the pile.
- Movement is slow and small, and stops when the visitor's system asks for less motion (`prefers-reduced-motion`). No flashing over
  three times a second.

## Looking at it
`node tools/shots.mjs <folder> [place ...]` takes pictures from fixed places. `--time` measures drawing time, `--against=<folder>` compares.
Ask for the two or three places you are working on, not all of them.

## How it is made
