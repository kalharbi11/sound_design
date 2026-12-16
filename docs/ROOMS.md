# The rooms and their panels

Three small rooms open off the hall's right wall. Walking in from the start, the first is Throat, then Room and Field, then
Sound Design. Standing in the hall and facing into a room, **left, front and right** are its three walls.

| Room | Left | Front | Right |
|---|---|---|---|
| 1 Throat | Chant | GUTTUR | Throat |
| 2 Room and Field | Field and Agent | - | Sound Perception in Space |
| 3 Sound Design | Daha | Wirescape | Conjunctions |

## Adding or changing a work
Everything is listed in `src/works.js`; no other code needs to change.
1. Put the page in `public/works/<id>/index.html`, with any files it loads beside it.
2. Put a picture of it at `public/works/<id>/cover.webp`: 1280 x 800, under about 100 KB.
3. Add it to its room in `src/works.js`: `{ id, title, line }`. `line` is the small text under the title on the sign.
   For a page on another site add `url` and it is used instead of the local file.

## What a page must do
- Work inside an iframe about 1100 x 650 px, and on a phone about 360 x 560. It scrolls inside the rectangle.
- Load its own files by relative paths, because the site is published under a sub-folder.
- Start its sound from a click inside the page. The gallery fades its own sound out while a page is open, and closing the
  page unloads it, which stops its sound.
- Not depend on anything only available on claude.ai (`window.claude`).

## How it is built
| File | Does |
|---|---|
| `src/works.js` | The rooms and works: names, texts, files |
| `src/panels.js` | Where each panel and sign sits, their drawing, and which panel the visitor is pointing at |
| `src/space.js` | The walls with holes for the panels, and the light on everything |
| `src/viewer.js` | The rectangle with the page and its X |
