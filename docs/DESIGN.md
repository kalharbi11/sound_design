# Changing the look

The numbers are in `src/plan.js`: sizes, haze, strip lights and their flicker, the small rooms (`NICHE`), their doorways (`DOOR`) and lights,
pointed lamps. `src/space.js` builds the shell and puts the parts together, `src/shader.js` is the light and haze everything shares, and
`src/ground.js` is what the floor and walls are made of. The cables and pipes are in `src/overhead.js`. The plants and the corner are described in
[OVERGROWN.md](OVERGROWN.md). Eye height, lens, mouse speed, walking speed and the work are in `src/design.js`.

The panels, their pages and the metal signs: [ROOMS.md](ROOMS.md). Their sizes, brightness and the sign style (dark or light metal) are at
the top of `src/panels.js`. The pop-up and the help text are in `src/viewer.js`, `index.html` and `src/style.css`.

## References
Photos go in `design/refs/`. The useful ones: 1-2 of the overall mood, 1 of the floor and walls, 1 of the lighting,
1 of the work itself with its real height, 1 of the person's style. Write in `design/refs/NOTES.md` what to take from each.

## The work on the wall
Put the file in `public/exhibit/`, then in `src/design.js` set `exhibit.kind` to `stl`, `glb` or `image` and `exhibit.file`
to `exhibit/<name>` (`none` leaves its place empty). It is scaled to `height` and hung on the back wall.
- STL: no colour in the file, so `color`, `roughness` and `metalness` apply. If it lies on its back, flip `zUp`.
  Over about 100,000 triangles or 5 MB, reduce it first (Blender: Decimate).
- GLB: keeps its own colours. Draco-compressed files are not supported yet.
- Image: hangs flat, unlit. 2048 px on the long side is plenty.

## The person
Not drawn at the moment: the view is through their eyes. This applies if they are shown again.

The skeleton is Quaternius's universal rig. Checked 2026-12-15:

| Source | Licence | Notes |
|---|---|---|
| [Universal Base Characters](https://quaternius.itch.io/universal-base-characters) | CC0 | First choice. Men and women; 2 bodies and 5 hairstyles are free. Listed as compatible with the animations we use |
| [KayKit Adventurers](https://kaylousberg.itch.io/kaykit-adventurers) | CC0 | Chunky, toy-like. Its own rig: needs its own clip and bone names |
| [Kenney Blocky Characters](https://kenney.nl/assets/blocky-characters) | CC0 | Very light, block people. Its own rig |
| [Mixamo](https://www.mixamo.com) | Adobe's terms: read them first | Realistic people. Needs an Adobe login. Other bone names (listed in the three-player-controller README) |

To swap: join body, hair and the clips named in `person.clips` into one GLB (Blender, or a glTF tool), save it as
`public/models/person.glb`, and fix `clips` and `tint` in `src/design.js`. Bone names are in `src/person.js`.
Remove unused clips: the current file is 3.7 MB, mostly animations we don't play.

## Textures and light
[Poly Haven](https://polyhaven.com) (CC0) has floors, plaster, concrete and light maps. Use 1K versions.
