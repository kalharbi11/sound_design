// The building in numbers: sizes, where the lights are, how thick the haze is. Metres.
// x = left/right, y = up, z = towards the start. (0, 0, 0) is the middle of the hall's floor.
// Everything that draws the space reads these, so parts made in different files meet.

// One grid for everything: square wall panels in 3 full rows, and floor slabs exactly 2 wall panels wide, so the joints
// meet at every corner. The room is a whole number of slabs: 4 wide, 5 deep.
export const TILE = 3.3;
export const ROOM = { width: TILE * 8, depth: TILE * 10, height: TILE * 3 };

// Small rooms behind the right wall: 2 wall panels wide, 1.5 high and one floor slab deep (measured from the hall's side of
// the wall). `at` is the middle of each (z); they are evenly spaced around 0.
export const NICHE = { width: TILE * 2, height: TILE * 1.5, depth: TILE * 2, at: [-TILE * 3, 0, TILE * 3] };
// The way into each, in the middle of its wall: as wide as a double door and one wall panel high.
export const DOOR = { width: 2.6, height: TILE, thick: 0.35, frame: 0.05, proud: 0.012 };
// Two of the hall's fluorescent strips against each small room's ceiling, side by side, pointing into the room.
export const NICHE_LIGHT = {
  apart: TILE,             // metres between the two
  light: 0.2,              // light each gives its room
  face: 0.8,               // brightness of the plastic, 1 = as bright as the hall's
  haze: 0.5,               // light hanging in the haze inside, 1 = as thick as in the hall
  ambient: 0.6,            // light reaching everything in there evenly, 1 = as in the hall
};

export const HAZE = {
  density: 0.076,          // per metre: higher hides the far walls sooner
  color: 0x949aa4,         // the murk itself
  ambient: 0.18,           // how bright the murk is away from the lights
  beam: 3,                 // light hanging in the haze under each strip light
  halo: 1.1,               // tight glow around each strip light
  shafts: 11,              // the pointed lamps' beams
  drift: 0.4,              // unevenness of the haze, 0 = perfectly smooth
  speed: 0.12,             // metres per second
};
// The far half of the room is left dark: full light up to `from` (z), fading to `level` at `to`.
export const DARK = { from: 3, to: -9, level: 0.5 };
export const LIGHT = {
  color: 0xedf1f9,
  pool: 30,                // light reaching floor and walls
  spill: 1.6,              // light the strips throw sideways on the beams, pipes and cables
  ambient: 0.08,           // light reaching everything evenly
  sheen: 0.5,              // soft reflection of the strips on the floor
};
export const CONCRETE = { floor: 0.3, wall: 0.22, wallTexture: 0.45, ceiling: 0.13, metal: 0.03 };

// The black grid hangs below the ceiling; cables and pipes use the gap. Main beams run across (x) over the wall joints.
export const GRID = { bottom: 8.1, top: 8.5, across: [], along: [-TILE * 2, 0, TILE * 2] };
for (let z = -ROOM.depth / 2 + TILE; z < ROOM.depth / 2 - 1; z += TILE) GRID.across.push(z);

// Subway-style fluorescent strips with a ribbed plastic cover, up between the beams.
export const STRIP = {
  length: 2.3, width: 0.26, housing: 0.12, y: 8.36,
  face: 0.8,               // brightness of the plastic itself
  light: 0.36,             // light it gives the room
  at: [[-TILE, TILE * 2.5], [TILE, TILE * 2.5], [-TILE, TILE / 2], [TILE, TILE / 2]], // x, z: beams are at every whole TILE
  flicker: [1, 2],         // which of them flicker (0 is the first)
  calm: [5, 14],           // seconds a flickering one stays still in between
};

// Pointed lamps aimed straight down between the cables: x, z, strength. The ones in the far half are only just on.
export const DOWN = { y: 8.25, angle: 15, at: [[0.9, 11.55, 22], [-1.1, 4.95, 24], [5.5, 4.95, 18], [-5.6, 4.95, 18], [1.5, -4.95, 16], [-4.6, -8.25, 12], [7.8, -11.55, 10]] };

// The far left corner, where the music turns frightening (src/zones.js): the pile of screens fills it, from the corner
// `reach` metres along both walls and up to `height`.
export const CORNER = { x: -ROOM.width / 2, z: -ROOM.depth / 2, reach: 4.6, height: 4.4 };

// Boxes around the lights that nothing hanging may enter: x, z, half width, half depth, lowest point
export const KEEP_CLEAR = [
  ...STRIP.at.map(([x, z]) => [x, z, STRIP.width / 2 + 0.4, STRIP.length / 2 + 0.15, STRIP.y - 1.6]),
  ...DOWN.at.map(([x, z]) => [x, z, 0.45, 0.45, DOWN.y - 1.2]),
];

/** Repeatable random numbers (0 to 1), so the space is the same on every visit. */
export function randomizer(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
