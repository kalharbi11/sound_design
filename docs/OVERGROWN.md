# The overgrown hall

Asked for by the owner on 2026-12-24. The hall becomes an abandoned place: nature is slowly coming in, and the cables overhead
all lead to a pile of old screens in the far left corner, where the music turns frightening.

**Second round (2026-12-24), after seeing the first pictures:** the owner wants clearly more plants. "You can look and then see the green", some
corners fuller, and as much hanging from the cables and light fittings as in the photo with the hole in the roof. Plants also sit on the
televisions and the other things in the corner. Still not overdone: a good part of the floor and walls stays bare.

For everything else the word that matters most is **subtle**. It stays the same dark, foggy, quiet, almost colourless hall. Every part should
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
| corner | growth | `ledges: [{ x, y, z, width, depth, turn, kind }]`: flat tops in the pile where plants can sit |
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
| Growth | 420k, at most 300k from any one place | 18 | 2 MB |
| Corner | 150k | 12 | 2.5 MB, of which videos 1.5 MB |

Together (2026-12-24, walked and pictured with everything in): 400k to 715k triangles and 12 to 37 draws in a frame, 1.1 to 3.3 ms on the
owner's RTX 2060 at 1440 x 810. The hall before this took 0.5 to 2.5 ms. `main.js` lowers the resolution by itself below 40 frames a second.
The look adds 1.8 MB to the download; the videos load only when someone comes near the corner.

The ceiling strips are dim on purpose, so the corner's glow shows: `STRIP.light` 0.27 and `HAZE.ambient` 0.155 in `src/plan.js`
(0.36 and 0.18 is the brighter hall it was built with).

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

### Cables and tubes overhead
Made in code when the page loads, about a third of a second. No files to download.

| File | What is in it |
|---|---|
| `src/overhead.js` | What goes where: the bundles, the tray, the trunk over the corner, slack, coils, the drip. Its tables at the top are the place to edit |
| `src/overhead-parts.js` | The kinds of cable and tubing (how often, how thick, colour), ties, hooks, plugs, pipes |
| `src/overhead-rope.js` | How a cable hangs |
| `src/overhead-mesh.js` | Turning paths into shapes, and the two materials (solid, clear) |

- **Hanging.** A cable is a list of holds with some slack between them. Each stretch starts as a catenary, the curve a hanging line
  takes. Then all of it is settled a few rounds: length is kept, thick cable refuses bends tighter than its weight gives it, beams and walls are solid,
  the boxes in `KEEP_CLEAR` push it out. A cable that still ends up in a light, or under 4.1 m, is left out.
- **Bundles.** The cables of a bundle are packed around each other and each keeps its place along the way. Between two ties every
  one has its own slack. Ties, tape and hooks are drawn last, around where the cables really ended up.
- **Order.** Most bundles in `RUNS` go to the tray on the left or along the beams to the corner. There they are strapped into one trunk, which parts
  into smaller bundles for neighbouring sockets, and then single cables. Every socket gets one; `SPARE` more vanish between the screens.
  Any number of sockets works. A socket on the top, side or back of something keeps cables off the screens' faces.
- **Darkness** where cables press together or lie on a beam is worked out per corner of the mesh (`press`).
- **Clear tubing** shows at its edges and in its highlights, brighter in front of a light. Its liquid and bubbles creep 1 cm a second.
- **Triangles.** `FINE` in `src/overhead-mesh.js` trades roundness for triangles: 335k in all with the stand-in corner, 2 draws.

### Growth
Where things grow is in `src/growth.js`; how each kind is put together is in `src/growth-forms.js`; how it is drawn is in
`src/growth-map.js`, `src/growth-rubble.js` and `src/growth-plants.js`. The pile in the corner has its own rules in `src/growth-pile.js`.

- **Floor and walls** (`src/growth-map.js`, `src/ground.js`): cracks, soil, moss, damp and the darkness under plants are painted into
  pictures once, at load. The cracks grow from slab corners, joints and doorways, branch, and get thinner towards their ends. The
  shader reads the pictures and adds the texture of sand, soil and pores.
- **Broken floor** (`src/growth-rubble.js`): slab pieces lifted over a low heap of soil and sand. One large place under the left
  pointed lamp, a smaller one past the middle. Nobody bumps into heaps and mounds; bushes over 0.8 m are in
  `blocks`, which `src/space.js` adds to the corner's.
- **Green on the floor**: banks along the walls, islands under the lamps, bushes from knee to head high. They stand where light falls,
  because green in the dark can't be seen. Move a pointed lamp (`DOWN` in `src/plan.js`) and its island has to follow by hand.
- **From above**: curtains of ivy from beams and pipes, vines on some cables, ivy over three strip housings and two pointed lamps
  (never across the bright side). The vines pick long cables that hang near a lamp and not close to each other, so they work with
  any `routes`. Nothing hangs below 2.4 m, except along a wall or on the pile.
- **On the pile**: works with any `ledges` and `footprints`. Tops with free space get moss, grass and dead leaves; three get a lot, with
  ferns. Ivy goes over the sides and the back. A set looks along its own +z, turned by `turn`; if that side faces a wall, the side
  facing the hall counts as its front. A front only gets a few short shoots at its outer edges.
- **Leaves**: bushes are many small pictures of twigs (`LEAVES.twig`), dark inside and light at the tips, with shoots of single leaves
  reaching out. Ivy on walls climbs from the floor, with sprigs (`LEAVES.sprig`) and single leaves on its stems, so nothing floats.
  Such pictures fade when seen from their edge, and their gaps stay half see-through from far away; otherwise they look like patches.
- **Light**: leaves make up for part of the dark (`lift`), so they show in dim places without turning white beside a lamp. `DAYLIGHT`
  is soft light from gaps in the roof. Only floor, walls and leaves catch it, not cables or the pile.
- **Drawn by area**: one mesh for each part of the hall. What is out of view or beyond `far` isn't drawn, and small weeds in the other
  half are left out beyond `close`. In all about 300,000 triangles, at most about 288,000 from one place, 16 draws.

Numbers to tune:

| Number | Where | What |
|---|---|---|
| `GROWTH.amount` | `src/growth.js` | All the plants: 0 = none, 1 = as designed, 1.5 = half as much again (then over the triangle limit) |
| `GROWTH.cracks`, `GROWTH.cables`, `GROWTH.mostVines` | `src/growth.js` | How many cracks; the share of cables with a vine, and the most there may be |
| `GROWTH.pale`, `GROWTH.color`, `GROWTH.above` | `src/growth.js` | How light and how green the leaves are; the last is for those near the lamps |
| `GROWTH.lift`, `GROWTH.rim`, `GROWTH.soft` | `src/growth.js` | How much they show in the dark, at their edges, and with light behind them |
| `GROWTH.far`, `GROWTH.close` | `src/growth.js` | From how far away they are drawn |
| `BROKEN`, `BUSHES`, `ISLANDS`, `BANKS`, `CURTAINS`, `OVER_STRIPS`, `OVER_LAMPS` | `src/growth.js` | Every place with its size: add, move or delete a line |
| `SHARE`, `LUSH`, `ROOMY` | `src/growth-pile.js` | How many tops of the pile get something, how many a lot, and how much free space it takes |
| `SURFACE`, `DAYLIGHT` | `src/ground.js` | How strong cracks, damp, moss, dust and pores show; where daylight falls, how wide and how strong |

The leaves' soft edges must not make the canvas see-through, or the page shines through as white dots. The blending set in
`src/growth-plants.js` takes care of that; keep it if the material changes.

The files in `public/growth/`: `leaves.webp` (all leaves on one sheet; its bottom row is pictures of many leaves, made from the others),
`ground.webp` (four grey textures: rubble, soil, pores, dirt) and `plants.glb` (the scanned plants with far fewer triangles).

### The corner
The pile is made in code when the page loads, about 0.15 s. Its light is worked out after that, one thing per frame for a second. The only
download is the videos. How to change what is on the screens: [SCREENS.md](SCREENS.md).

| File | What is in it |
|---|---|
| `src/corner-screens.js` | What each screen shows: the list to edit |
| `src/corner-pile.js` | What stands where |
| `src/corner-sets.js` | The things: 8 kinds of televisions and monitors, 7 instruments, rack, trolley, crate, case |
| `src/corner-kit.js` | The shapes they are made of |
| `src/corner-print.js` | Scales, dials and labels, all with invented names, drawn on one sheet |
| `src/corner-leads.js` | The short leads between them |
| `src/corner-tubes.js` | The glass, the pictures, the videos and the glow in the haze |
| `src/corner-light.js` | Which screens light each point of the pile |
| `src/screens.js` | The light that everything else gets from the screens |

- **Where they stand.** The pile was dropped once in a physics simulation, and the list has the places where everything came to rest. Move
  whole stacks. A thing moved by hand has to stand on something. The leads are written as points, so they have to follow.
- **Shapes.** Nearly everything is one skin over a row of rounded rectangles: from the edge of the glass, over the front, to the tube's
  back. All of the pile is one mesh with the paint in its corners, so it is one draw.
- **Light on the pile.** Each corner of the mesh remembers the four screens that light it most and how much. Their colours are added
  when drawing, so the pile follows its pictures.
- **Light in the hall.** Four lights stand in for all the screens. Their colours are the average of what the screens show. From far
  away they count for more (`FAR`), as for eyes that got used to the dark.
- **Coming nearer** (`gallery.state.nearness`): more snow over the videos, pictures that roll and tear more often, and now and then one
  screen goes dark for a few seconds. One counter shows how far away the visitor is, in millimetres. With `prefers-reduced-motion` the pictures
  stand still.
- **Sockets** are only on tops, and on backs with a clear way up. **Ledges** are tops that are flat enough, without what stands on them.
- Playwright's own Chromium can't play MP4 and shows snow. For pictures with videos, set `CHROMIUM` to Edge or Chrome.

| Number | Where | What |
|---|---|---|
| `LIGHT`, `GLOSS`, `HAZE`, `FAR`, `REACH` | `src/screens.js` | The screens' light on surfaces, in reflections, in the haze, from far away, and how far it goes |
| `GLOW`, `DUST`, `WEAR` | `src/corner.js` | The screens' light on the pile itself; how dusty and how worn it is |
| `BRIGHT`, `HALO`, `COLOR` | `src/corner-tubes.js` | Brightness of the glass, the glow around it, how much colour is left in the videos |
| `EVENTS`, `DARK` | `src/corner-tubes.js` | How often a picture rolls or tears, and how often a screen goes dark close by |

In all 149,000 triangles, 3 draws and 0.5 MB.
