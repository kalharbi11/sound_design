import { CatmullRomCurve3, Group, Vector3 } from 'three';
import { DOWNWARD, FERN, FERNS, forms, GRASS, NETTLE, TALL, UPWARD, WEED } from './growth-forms.js';
import { paintedGround } from './growth-map.js';
import { growOnPile } from './growth-pile.js';
import { greenery, LEAVES } from './growth-plants.js';
import { rubble } from './growth-rubble.js';
import { CORNER, DOOR, DOWN, GRID, NICHE, ROOM, STRIP, TILE } from './plan.js';

// What has started to grow in the hall and the small rooms: banks of green, bushes, weeds, ivy, rubble, and the cracks they
// come from. This file says where. How each kind is put together: growth-forms.js and growth-pile.js (the televisions).
// How it is drawn: growth-map.js (cracks, soil, moss, shade), growth-rubble.js, growth-plants.js.

// ---- Numbers to tune -----------------------------------------------------------------------------------------------
export const GROWTH = {
  amount: 1,        // all the plants: 0 = none, 1 = as designed, 1.5 = half as much again
  cracks: 1,        // how many cracks
  cables: 0.1,      // share of the cables a vine has found
  mostVines: 12,    // but never more than this many
  color: 0.72,      // of the leaves: 0 = grey, 1 = as photographed
  pale: 6,          // how light the leaves are
  lift: 0.42,       // how much of a dark place's lack of light they make up for: 0 = none, 1 = all of it
  rim: 0.5,         // extra light on leaves seen from the side
  soft: 0.85,       // how much light passes through them, 0 to 1
  above: 0.9,       // times `pale` for those overhead, near the lamps
  sway: 0.02,       // metres the tips move
  far: 26,          // metres: the haze hides what is further away, so it isn't drawn
  close: 13.5,      // the same for the small weeds and tufts of grass
};
const W = ROOM.width / 2, D = ROOM.depth / 2;
// The broken places in the floor. radius and heap (its height) in metres; sand: a second heap of plain sand and grit, how far
// from the middle (x, z), its radius and height.
const BROKEN = [
  { x: -5.75, z: 4.5, radius: 1.8, heap: 0.2, pieces: 80, stones: 150, open: 0.46, turn: 0.5, sand: [0.5, 0.6, 0.66, 0.13] }, // by a corner where four slabs meet, under a pointed lamp
  { x: 1.75, z: -4.35, radius: 0.95, heap: 0.08, pieces: 44, stones: 50, open: 0.4, turn: 2 },
];
// Bushes: x, z, height, and { wide, lean: which way it grows, full, shoots }
const BUSHES = [
  [-6.6, 3.5, 1.6, { wide: 0.75 }], [-5.1, 3.2, 1.0, { wide: 0.9 }], [-7.5, 4.3, 0.75, { wide: 0.9 }],                       // behind the big broken place
  [5.95, 4.55, 0.8, { wide: 0.9 }],                                                                                       // under the lamp on the right
  [-W + 0.75, 4.4, 1.75, { wide: 0.6, lean: [0.25, 0] }], [-W + 0.6, 2.9, 1.1, { lean: [0.3, 0.1] }],                       // left wall
  [W - 0.7, 5.5, 1.6, { wide: 0.65, lean: [-0.25, 0] }], [W - 0.55, 6.7, 0.9, { lean: [-0.3, 0] }],                          // between the first two rooms
  [2.1, -5.1, 0.95, { wide: 0.8 }], [-3.2, -9.3, 1.15, { wide: 0.75 }], [-2.4, -9, 0.7, {}],                                // at the small broken place, and on the way to the corner
  [7.8, -11.9, 1.8, { wide: 0.7 }], [6.75, -11.7, 0.95, {}], [8.75, -12.5, 1.2, {}],                                          // far right
];
// What people bump into (see `blocks` in src/corner.js): the bushes above knee height, a bit smaller than they look
export const blocks = BUSHES.filter(([, , tall]) => tall > 0.8 && GROWTH.amount > 0).map(([x, z, tall, { wide = 0.8 }]) => ({ x, z, width: tall * (0.25 + 0.5 * wide), depth: tall * (0.25 + 0.5 * wide) }));
// Low islands of green on the floor: x, z, radius, { long, turn, high, mound (its height), ferns, ivy }
const ISLANDS = [
  [-6.2, 3.7, 1.25, { long: 1.35, turn: 0.2, high: 0.45, mound: 0.1, ferns: 1.5 }],
  [5.6, 4.6, 0.75, { long: 1.5, turn: -0.35, high: 0.4, mound: 0.08 }],
  [1.8, -4.95, 0.8, { long: 1.4, turn: 0.5, high: 0.42, mound: 0.06 }],
  [-2.9, -9.1, 0.95, { long: 1.35, turn: -0.3, high: 0.45, mound: 0.09, ferns: 1.6 }],
  [7.6, -12, 1.5, { long: 1.3, high: 0.5, mound: 0.12, ferns: 1.4 }],
];
// Banks along the walls: wall, from, to (metres along it), how far into the room, { high, mound, ferns, ivy }
const BANKS = [
  ['left', 0.2, 6.2, 1.7, { high: 0.5 }], ['left', -10.9, -8.2, 0.9, { high: 0.4 }],
  ['right', 3.5, 7.9, 1.25, { high: 0.45 }], ['right', -6.6, -3.6, 0.9, { high: 0.4 }],
  ['far', 5.6, 9.8, 1.3, { high: 0.45 }], ['far', -8.3, -6.2, 0.8, { high: 0.35 }],
  ['start', -8, -5, 0.9, { high: 0.4 }],
];
// Curtains of ivy: from, to (points on a beam's edge or a pipe), { drop: longest shoots, full, gaps, low: none hang lower }
const B = GRID.bottom + 0.12, beam = (n, side = 1) => n * TILE + side * 0.12, PIPE = -W + 1.17;
const CURTAINS = [
  [[-8.2, B, beam(1)], [-4.2, B, beam(1)], { drop: 3, full: 1.2, gaps: 0.5 }],                 // over the big broken place
  [[3.75, B, beam(1)], [6.3, B, beam(1)], { drop: 2.4, full: 1.1, gaps: 0.55 }],               // beside a strip light on the right
  [[-2.9, B, beam(1)], [-1.75, B, beam(1)], { drop: 1.6, full: 0.8, gaps: 0.6 }],
  [[0.2, B, beam(-1)], [3.1, B, beam(-1)], { drop: 2.8, full: 1, gaps: 0.5 }],                 // over the small broken place
  [[-5.6, B, beam(-2)], [-2.4, B, beam(-2)], { drop: 2.2, full: 0.7, gaps: 0.75 }],
  [[6.2, B, beam(-4)], [9.4, B, beam(-4)], { drop: 3.4, full: 0.9, gaps: 0.6 }],               // over the bushes on the far right
  [[PIPE, 7.05, -0.6], [PIPE, 7.05, 5.6], { drop: 4.6, full: 1, gaps: 0.55, low: 2.4 }],       // off the pipe on the left wall
  [[PIPE, 7.05, -16], [PIPE, 7.05, -10.6], { drop: 2.6, full: 0.8, gaps: 0.6, low: 3.2 }],     // over the televisions
  [[-12.6, B, beam(-4, -1)], [-9.6, B, beam(-4, -1)], { drop: 3, full: 0.7, gaps: 0.7, low: 3.4 }],
  [[W - 0.25, 7.3, 4], [W - 0.25, 7.3, 7.6], { drop: 3.6, full: 0.8, gaps: 0.65, low: 2.5 }],  // off the thin pipes on the right
];
// Lights with ivy over their housing: which strips (by number) and which side of them, and which pointed lamps
const OVER_STRIPS = [[3, 1], [0, -1], [2, -1]], OVER_LAMPS = [3, 1];
// -------------------------------------------------------------------------------------------------------------------

/**
 * routes: the cables' paths from src/overhead.js; footprints and ledges: what stands on the floor and its flat tops, from
 * src/corner.js. Returns { meshes, update(time, dt, eye) }.
 */
export function buildGrowth({ material, renderer, random, routes, footprints, ledges = [] }) {
  const { amount, above, cracks: share } = GROWTH;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ground = paintedGround(random), { floor, crack } = ground;
  const stones = rubble(ground, random);
  // One mesh for each of these, so that what is behind the visitor or lost in the haze isn't drawn
  const area = (p, small) => {
    if (p.x > W) return 'rooms';
    if (p.x < CORNER.x + 5.4 && p.z < CORNER.z + 6) return p.y > 4.2 ? 'over the corner' : small ? 'corner, small' : 'corner';
    if (small) return p.z > 1 ? 'near, small' : 'far, small'; // halfway: from either end the other half's are left out
    if (p.z < -1) return `${p.y > 3.2 ? 'above' : 'floor'} far ${p.x < 0 ? 'left' : 'right'}`;
    return `${p.y > 3.2 ? 'above' : 'floor'} near ${p.x < -9.4 && p.y < 3.2 ? 'wall' : p.x < 1 ? 'left' : 'right'}`;
  };
  const green = greenery(area, { ...GROWTH, sway: still ? 0 : GROWTH.sway });
  const form = forms({ green, stones, ground, random, amount, above });
  const { between, pick, many, clump, fallen, weeds, straight, island, bank, bush, hang, strand, curtain, wall, roomlet, climb, cover, twine } = form;
  const inner = W + DOOR.thick, half = NICHE.width / 2;

  // ---- The floor ------------------------------------------------------------------------------------------------------------
  for (const { x, z, width, depth, turn = 0 } of footprints) floor.stand(x, z, width, depth, turn, 0.95, 0.4);
  BROKEN.forEach((spot) => stones.breakUp(spot));

  // Cracks in the floor: across the slabs from joint to joint, off slab corners, out of the doorways' corners, and around the
  // weight in the corner
  const S = TILE, out = (x, z) => Math.abs(x) > W || Math.abs(z) > D;
  const cracks = [];
  const split = (x, z, heading, options) => cracks.push(crack(floor, x, z, heading, { stop: out, ...options }));
  const floorCracks = [
    [-4.2, 5.4, 0.35, 3.4, 0.008], [-7.2, 5.4, 2.3, 2.8, 0.007], [-6.2, 3, -1.2, 2.6, 0.007], [-4.6, 3.6, -0.35, 2.4, 0.006], // out of the big broken place
    [2.5, -4.1, 0.5, 2.8, 0.006], [1.1, -4.9, 2.5, 2.2, 0.006], [1.6, -5.1, -1.7, 2.6, 0.005],
    [2 * S, S * 2.2, 2.9, 4.6, 0.005], [-2 * S, S * 4.1, 0.25, 5, 0.005], [0, S * 3.35, 2.75, 2.4, 0.005], [0, S * 3.6, -0.3, 2.6, 0.004],
    [2 * S, -S * 1.6, 0.4, 3.5, 0.005], [-0.8, -S * 3, -1.3, 3.8, 0.005], [-2 * S, -S * 2.3, 2.7, 3, 0.005], [2 * S, -S * 3.4, -0.6, 4, 0.005],
  ];
  for (const [x, z, heading, length, width] of floorCracks) if (random() < share) split(x, z, heading, { length, width });
  for (const mid of NICHE.at) for (const s of [-1, 1]) if (random() < 0.75 * share) split(W - 0.03, mid + s * DOOR.width / 2, Math.PI + s * -between(0.5, 1), { length: between(0.9, 2.4), width: 0.004 });
  for (let i = 0; i < 4 * share; i++) split(CORNER.x + between(1, 4.4), CORNER.z + between(1, 4.4), between(0, 1.6), { length: between(1.5, 3), width: 0.006 });
  // Slab corners that broke off
  for (const [x, z, sx, sz] of [[0, 3 * S, -1, 1], [2 * S, S, 1, 1], [-2 * S, -S, 1, -1], [0, -3 * S, 1, 1], [2 * S, -S, -1, -1], [0, S, 1, -1]]) {
    const a = between(0.35, 1.1), b = between(0.35, 1.1);
    cracks.push(crack(floor, x + sx * a, z, Math.atan2(sz * b, -sx * a), { length: Math.hypot(a, b) * 1.15, width: 0.005, branches: 0.4, wander: 0.7, stop: (px) => (px - x) * sx < 0 }));
    floor.tone(x + sx * a * 0.3, z + sz * b * 0.3, 0.5, 0.2, 0.5);
  }
  // Stretches of joint whose edge has crumbled
  for (let i = 0; i < 26 * share; i++) {
    const across = random() < 0.5, line = pick(across ? [-3, -1, 1, 3] : [-2, 0, 2]) * S, edge = random() < 0.5 ? -1 : 1, size = between(0.4, 1);
    let along = between(-0.97, 0.97) * (across ? W : D);
    for (let k = Math.ceil(between(1, 7)); k > 0; k--) {
      const r = size * between(0.008, 0.032), off = line + edge * r * between(0.2, 0.7), first = between(0, 6);
      floor.hole(Array.from({ length: 5 }, (_, j) => {
        const a = first + (j / 5) * 6.283 + between(-0.4, 0.4), u = along + Math.cos(a) * r * 1.6, v = off + Math.sin(a) * r;
        return across ? [u, v] : [v, u];
      }), -0.012);
      along += r * between(1.2, 3.5);
    }
  }

  // Around the broken places: ferns, grass and weeds out of the soil, most of it on the lit side
  {
    const { x, z } = BROKEN[0];
    for (const [dx, dz, size] of [[-0.45, -0.3, 1.35], [0.85, -0.25, 1.05], [-0.95, 0.5, 0.95], [1.35, 0.4, 0.8]]) if (many(1)) clump(FERN, x + dx, z + dz, { size, around: 4, spread: 0.3 });
    for (let i = many(26); i > 0; i--) { const a = between(2.2, 6.6), d = 1.5 * random() ** 0.7; clump(pick([GRASS, GRASS, TALL, WEED]), x + 0.1 + Math.cos(a) * d, z - 0.1 + Math.sin(a) * d * 0.8, { size: between(0.9, 1.6) * (1.15 - 0.35 * d), around: 3 }); }
    fallen(x, z, 2.2, 46);
    floor.tone(x, z, 2.6, 0.3, 0.5);
  }
  {
    const { x, z } = BROKEN[1];
    for (let i = many(12); i > 0; i--) clump(pick([GRASS, WEED, GRASS, FERNS]), x + between(-0.75, 0.75), z + between(-0.6, 0.5), { size: between(0.75, 1.2), around: 4 });
    fallen(x, z, 1.4, 14);
  }
  {
    const [x, z] = DOWN.at.at(-1);
    cracks.push(crack(floor, x - 1.6, z - 0.2, -0.35, { length: 3.6, width: 0.008 }), crack(floor, x + 0.2, z - 0.8, 1.9, { length: 1.8, width: 0.006 }));
    for (let i = 0; i < 40; i++) stones.stone(x + between(-1.6, 1.4), z - 0.7 + between(-0.9, 0.9), 0.01 + 0.05 * random() ** 3);
    fallen(x, z - 0.6, 1.9, 22);
  }
  cracks.push(crack(floor, -4.2, -9.4, 0.25, { length: 3.4, width: 0.007 }), crack(floor, -3, -9.2, 1.7, { length: 2, width: 0.006 }));
  cracks.push(crack(floor, 6.6, 4.1, 2.6, { length: 2.6, width: 0.007 }), crack(floor, 5.3, 4.8, 1.2, { length: 1.6, width: 0.006 }));
  for (const [x, z, r, options] of ISLANDS) island(x, z, r, options);
  for (const [name, from, to, deep, options] of BANKS) bank(wall[name], from, to, deep, options);
  for (const [x, z, tall, options] of BUSHES) if (many(1)) bush(x, z, tall, options);
  cracks.forEach((trail) => weeds(trail, 8));
  growOnPile({ ledges, footprints, form, green, random, amount });

  // Weeds in the slab joints: straight ahead from the start, and here and there further in
  weeds(straight(0, 13.2, 0, 7.6), 16, { size: 0.95 });
  for (const [z, size] of [[11.75, 0.9], [11.3, 0.65], [9.3, 1.15], [8.95, 0.8], [7.9, 0.8]]) if (many(1)) clump(GRASS, between(-0.02, 0.02), z, { size, around: 6, spread: 0.12 });
  weeds(straight(-2 * S, 7, -2 * S, 1), 20);
  weeds(straight(-W, S, -3.4, S), 18);
  weeds(straight(3.4, S, W, S), 14);
  weeds(straight(0.2, -S, 3.8, -S), 16);
  weeds(straight(0, 2.5, 0, -8), 7, { size: 0.8 });
  weeds(straight(2 * S, 6.4, 2 * S, 2), 12, { size: 0.9 });
  fallen(0.4, 11, 2.4, 14);

  // ---- The walls ------------------------------------------------------------------------------------------------------------
  // Cracks: up from the doorways' corners, down from the top, and hairlines off the panels' joints
  const inHall = (on) => (u, y) => y < 0.02 || y > ROOM.height - 0.02 || on.blocked(u, y);
  const splitWall = (name, u, y, heading, options) => crack(wall[name].sheet, u, y, heading, { stop: inHall(wall[name]), width: 0.003, ...options });
  for (const mid of NICHE.at) {
    splitWall('right', mid - DOOR.width / 2 - 0.08, DOOR.height + 0.08, 2.2, { length: between(1.6, 3.2), width: 0.004 });
    if (random() < 0.6) splitWall('right', mid + DOOR.width / 2 + 0.08, DOOR.height + 0.08, 0.9, { length: between(1, 2.2) });
  }
  for (const [name, u, y, heading, length, width] of [
    ['left', 7.6, 9.8, -1.5, 5.5, 0.005], ['left', 5.1, 0.05, 1.8, 2.8, 0.004], ['left', -3.3, 6.6, -0.9, 3, 0.003], ['left', 0.4, 9.8, -1.7, 3.2, 0.004], ['left', -9, 9.8, -1.4, 5, 0.005], ['left', 12.4, 3.3, -0.6, 2.4, 0.003],
    ['far', 7.1, 9.8, -1.65, 6, 0.005], ['far', 2.2, 0.05, 1.3, 2.6, 0.004], ['far', -5, 9.8, -1.9, 4.5, 0.005], ['far', 10.6, 3.3, 2.4, 2.2, 0.003],
    ['right', 5.2, 9.8, -1.6, 3.6, 0.004], ['right', -14, 0.05, 1.5, 2.6, 0.004], ['right', -5.4, 6.6, -2, 2.4, 0.003], ['start', -6, 9.8, -1.5, 5, 0.005], ['start', 6.6, 3.3, 0.8, 2.6, 0.003],
  ]) if (random() < share) splitWall(name, u, y, heading, { length, width });
  // Patches where the face has come off, along a joint or near the floor
  for (const [name, u, y, r] of [['left', 5.3, 0.35, 0.22], ['left', 9.8, 3.3, 0.16], ['left', -7.2, 0.2, 0.25], ['far', 7.9, 0.3, 0.26], ['far', -1.2, 3.3, 0.13], ['right', 5.6, 0.18, 0.2], ['right', -4.7, 0.25, 0.24], ['start', 4, 0.2, 0.2]]) {
    for (let k = 0; k < 6; k++) {
      const cu = u + between(-1.2, 1.2) * r, cy = y + between(-0.7, 0.7) * r, first = between(0, 6), d = r * between(0.3, 0.75);
      wall[name].sheet.hole(Array.from({ length: 6 }, (_, j) => [cu + Math.cos(first + j * 1.047) * d * between(0.8, 1.2), cy + Math.sin(first + j * 1.047) * d * between(0.6, 0.95)]));
    }
  }
  // Damp running down, with pale salts at its edges, and a green film where it reaches the floor
  const seep = (name, u, top, bottom, wide, amount = 0.8) => {
    const { sheet } = wall[name];
    for (let k = Math.ceil(wide * 5); k > 0; k--) {
      const cu = u + between(-1, 1) * wide * 0.7, end = bottom + between(0, 0.45) * (top - bottom), middle = (top + end) / 2, half = (top - end) / 2;
      sheet.tone(cu, middle, between(0.12, 0.4), 0.05, amount * between(0.4, 0.9), half / 0.25);
      if (random() < 0.35) sheet.tone(cu + between(-0.3, 0.3), middle + between(-0.5, 0.8), between(0.05, 0.14), 1, 0.6, between(4, 9));
    }
    if (bottom < 1) for (let k = Math.ceil(wide * 7); k > 0; k--) sheet.dab(u + between(-1.1, 1.1) * wide, between(0, 0.35), between(0.25, 0.7), 1, between(0.2, 0.55), 0.8);
  };
  seep('left', 6.2, 7, 0, 1.3); seep('left', -8.6, 7, 0.5, 0.9); seep('left', 13.1, 7, 3, 0.6, 0.6); seep('left', -1.6, 6.6, 2.2, 0.5, 0.6);
  seep('far', 7.4, 9.6, 0, 1.2); seep('far', -4.6, 9.7, 3.6, 0.8, 0.7); seep('far', 1.2, 6.6, 0, 0.5, 0.5);
  seep('right', -4.9, 6.4, 0, 0.8); seep('right', 5.3, 9.6, 1, 0.7, 0.7); seep('start', -6.3, 9.6, 1, 0.9, 0.7);
  // Dirt splashed up along the foot of every wall
  for (const [name, half] of [['left', D], ['right', D], ['far', W], ['start', W]]) {
    for (let u = -half; u < half; u += 0.35) wall[name].sheet.dab(u, 0, between(0.2, 0.5), 0, between(0.15, 0.5), 0.45);
  }

  // Ivy: thick in a few places above the banks, and climbers from there and from the top
  for (const [name, u, wide, tall, full] of [['left', 4.6, 2.4, 2.5, 1], ['left', 1.7, 1.5, 1.3, 0.8], ['right', 5.9, 1.9, 2.1, 1], ['right', -1.72, 0.5, 1.6, 0.8], ['far', 7.6, 2.4, 2.3, 0.6]]) cover(wall[name], u, wide, tall, { full });
  const n = amount, lengthen = Math.min(1.3, 0.4 + 0.6 * n) * (n > 0 ? 1 : 0);
  for (const [name, u, y, heading, length, options] of [
    ['left', 5.15, 0.03, UPWARD + 0.15, 3.8, { size: 0.06 }], ['left', 4.2, 0.03, UPWARD - 0.1, 4, { size: 0.06 }], ['left', 3.4, 0.03, UPWARD - 0.3, 2.4, {}], ['left', 1.7, 0.03, UPWARD - 0.3, 2.6, {}], ['left', 0.9, 0.03, UPWARD + 0.2, 1.7, {}],
    ['far', 7.1, 9.8, DOWNWARD, 4.2, { size: 0.06, bare: 0.1 }], ['far', 8.1, 0.03, UPWARD - 0.3, 3.4, { kinds: LEAVES.dark }], ['far', 7.2, 0.03, UPWARD + 0.2, 3.2, {}],
    ['right', 5.9, 0.03, UPWARD + 0.1, 4, { size: 0.055 }], ['right', 6.4, 0.03, UPWARD - 0.3, 2.8, {}], ['right', 5.3, 0.03, UPWARD + 0.3, 2.6, {}],
    ['right', -1.55, 0.03, UPWARD + 0.12, 3.6, { size: 0.05, branches: 1 }], ['right', -1.7, 0.03, UPWARD + 0.5, 2, { size: 0.045 }],
    // out of the ceiling's corner, over the screens
    ['left', -15.9, 9.8, DOWNWARD - 0.1, 4.6, { size: 0.07 }], ['left', -14.6, 9.8, DOWNWARD + 0.1, 3, {}], ['left', -13, 9.8, DOWNWARD, 2, {}],
    ['far', -12.5, 9.8, DOWNWARD, 4.4, { size: 0.07 }], ['far', -11.2, 9.8, DOWNWARD + 0.2, 3.2, {}], ['far', -9.7, 9.8, DOWNWARD, 2.2, { kinds: LEAVES.dark }],
    ['left', -11.4, 0.03, UPWARD - 0.3, 2.6, {}], ['far', -8.2, 0.03, UPWARD + 0.3, 2.4, {}],
  ]) climb(wall[name], u, y, heading, length * lengthen, { leaves: 48 * n, branches: 2.4, ...options });
  const foot = (name, u, wide, count, list, size = 1) => {
    for (let k = many(count); k > 0; k--) {
      const p = wall[name].at(u + between(-1, 1) * wide * random() ** 0.5, 0, 0.06 + 0.5 * random() ** 2);
      if (!wall[name].blocked(p.x > W - 1 ? p.z : 99, 1)) clump(pick(list), p.x, p.z, { size: size * between(0.7, 1.3), around: 4 });
      floor.dab(p.x, p.z, between(0.2, 0.45), 0, 0.4);
    }
  };
  foot('right', -1.75, 0.35, 5, [GRASS, WEED, FERN], 0.85);
  foot('right', 15.6, 0.7, 6, [FERNS, GRASS, WEED]);
  foot('left', 9, 1.6, 6, [GRASS, WEED, NETTLE, FERNS]);

  // ---- The small rooms, away from the panels: one corner each
  {
    const [a, b, c] = [...NICHE.at].sort((p, q) => q - p), [ra, rb, rc] = [a, b, c].map(roomlet), deep = W + NICHE.depth, some = { leaves: 40 * n, size: 0.05 };
    split(inner + 0.02, a - half + 0.9, 0.35, { length: 1.7, width: 0.005 });
    split(deep - 0.9, b + half - 0.02, -2.1, { length: 1.5, width: 0.005 });
    split(inner - 0.1, c - DOOR.width / 2, 0.5, { length: 2.2, width: 0.005 });
    if (many(1)) {
      island(inner + 0.35, a - half + 0.4, 0.5, { high: 0.3, mound: 0.06, ferns: 2, ivy: 0.6 });
      clump(FERN, inner + 0.3, a - half + 0.3, { size: 1.1, around: 6, spread: 0.24 });
      climb(ra.door, -half + 0.12, 0.03, UPWARD + 0.1, 2.4, some); climb(ra.left, inner + 0.15, 0.03, UPWARD - 0.2, 1.8, some);
      bush(deep - 0.42, b + half - 0.42, 0.8, { wide: 0.6, lean: [-0.2, -0.2], shoots: 9 });
      island(deep - 0.45, b + half - 0.4, 0.45, { high: 0.26, mound: 0.05, ivy: 0.5 });
      climb(rb.right, deep - 0.15, NICHE.height, DOWNWARD - 0.15, 2.4, some); climb(rb.right, deep - 0.5, NICHE.height, DOWNWARD - 0.3, 1.3, some);
      island(inner + 0.25, c - DOOR.width / 2 - 0.45, 0.4, { high: 0.28, mound: 0.05, ivy: 0.6 });
      cover(rc.door, -DOOR.width / 2 - 0.7, 1, 0.8, { full: 1.4 });
      climb(rc.door, -DOOR.width / 2 - 0.2, 0.03, UPWARD - 0.05, 3, some); climb(rc.door, -DOOR.width / 2 - 0.8, 0.03, UPWARD + 0.1, 2.6, some);
    }
    for (let i = many(14); i > 0; i--) hang(deep - between(0.04, 0.6), NICHE.height, b + half - between(0.04, 0.6), between(0.3, 2), { leaves: random() < 0.4 ? 18 : 0, size: 0.05, thick: between(0.0015, 0.003), warm: 0.6 });
    fallen(inner + 0.6, a - half + 0.6, 0.8, 6); fallen(deep - 0.6, b + half - 0.6, 0.8, 6); fallen(inner + 0.5, c - 0.9, 0.9, 6);
  }

  // ---- Overhead -------------------------------------------------------------------------------------------------------------
  // Roots that came through the ceiling round the lamp over the big broken place
  {
    const near = (l) => Math.hypot(l[0] - BROKEN[0].x, l[1] - BROKEN[0].z), [lx, lz] = [...DOWN.at].sort((a, b) => near(a) - near(b))[0];
    for (let i = many(44); i > 0; i--) {
      const a = between(1.6, 6.4), d = between(0.5, 1.35), leafy = random() < 0.5;
      hang(lx + Math.cos(a) * d, ROOM.height, lz + Math.sin(a) * d, between(1.8, leafy ? 4.6 : 6.2), { leaves: leafy ? between(12, 26) : 0, size: 0.08, thick: between(0.003, 0.0065), warm: between(0.35, 0.8) });
    }
  }
  const line = (...points) => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
  for (const [a, b, options] of CURTAINS) {
    const from = new Vector3(...a), to = new Vector3(...b), long = from.distanceTo(to), m = from.clone().lerp(to, 0.5);
    curtain(from, to, options);
    if (n > 0) twine(line(a, [m.x, m.y + 0.05, m.z], b), 0.03, long * 0.06, long * 0.94, { leaves: 46, size: 0.095, shoots: 2, longest: 1 }); // the stems it hangs from
  }
  // The cables a vine has found: long ones that hang where some light falls on them, spread over the hall
  {
    const seen = routes.map(({ points, radius }) => {
      const curve = new CatmullRomCurve3(points, false, 'centripetal'), some = curve.getSpacedPoints(24), low = some.reduce((a, b) => (b.y < a.y ? b : a));
      const close = Math.min(...[...STRIP.at, ...DOWN.at].map(([x, z]) => Math.hypot(low.x - x, low.z - z)));
      return { curve, radius, low, at: some.indexOf(low) / 24, good: curve.getLength() > 3 && low.y < 7.8 && low.y > 3.6 ? 1 / (1 + close * close * 0.35) * (0.4 + random()) : 0 };
    }).filter((c) => c.good).sort((a, b) => b.good - a.good);
    const chosen = [];
    for (const c of seen) {
      if (chosen.length >= Math.min(GROWTH.mostVines, routes.length * GROWTH.cables) * n) break;
      if (chosen.some((o) => o.low.distanceTo(c.low) < 1.6)) continue;
      chosen.push(c);
      const length = c.curve.getLength();
      const long = Math.min(length * 0.7, between(1.8, 4.2)), middle = Math.min(length - long / 2, Math.max(long / 2, c.at * length));
      twine(c.curve, c.radius, middle - long / 2, middle + long / 2, { tone: above * between(0.55, 1.05), leaves: 75, shoots: 6, longest: between(1, 2.8) });
    }
  }
  // Over some of the lights: on top of the housing and down its side, beside the bright face and not across it
  if (n > 0) for (const [i, side] of OVER_STRIPS) {
    const [x, z] = STRIP.at[i], end = Math.abs(z + 1.65 - Math.round((z + 1.65) / TILE) * TILE) < 0.2 ? 1 : -1, edge = x + side * (STRIP.width / 2 + 0.07), top = STRIP.y + STRIP.housing + 0.03, z1 = z + end * 1.55, z0 = z - end * 0.35;
    twine(line([x + side * 0.9, B + 0.35, z1], [x + side * 0.3, top + 0.06, z1 - end * 0.15], [x, top, z + end * 0.9], [x + side * 0.05, top, z0]), 0.012, 0, 2.5, { leaves: 100, shoots: 0, free: true });
    curtain(new Vector3(edge, top, z1), new Vector3(edge, top, z0), { drop: 1.3, full: 1.5, gaps: 0.35, loose: 0.03, free: true, out: new Vector3(side, 0, 0), tone: 0.75 });
    curtain(new Vector3(x - side * 0.3, B + 0.1, z1), new Vector3(x + side * 1.1, B + 0.1, z1), { drop: 1.5, full: 1.2, gaps: 0.45, loose: 0.05, free: true, tone: 0.8 });
  }
  for (const i of OVER_LAMPS) { // round the lamp, outside its beam
    const [x, z] = DOWN.at[i];
    for (let k = many(16); k > 0; k--) {
      const a = between(0, 6.283), d = between(0.3, 0.5), out = new Vector3(Math.cos(a), 0, Math.sin(a)), l = Math.min(1.7, (d - 0.24) * between(3, 8));
      strand(new Vector3(x, DOWN.y + between(0.1, 0.3), z).addScaledVector(out, d), l, { out, free: true, tone: 0.7 });
      twine(line([x + out.x * 0.05, DOWN.y + 0.34, z + out.z * 0.05], [x + out.x * d * 0.6, DOWN.y + 0.32, z + out.z * d * 0.6], [x + out.x * d, DOWN.y + 0.15, z + out.z * d]), 0.004, 0, 0.45, { leaves: 40, size: 0.08, shoots: 0, free: true, tone: 0.7 });
    }
  }

  ground.finish(renderer);
  const group = new Group(), chunks = [];
  group.add(stones.build(material));
  green.build(group, material, renderer).then((meshes) => chunks.push(...meshes));
  return {
    meshes: [group],
    update(time, dt, eye) { for (const mesh of chunks) mesh.visible = mesh.geometry.boundingBox.distanceToPoint(eye) < (mesh.name.endsWith('small') ? GROWTH.close : GROWTH.far); },
  };
}
