import { CatmullRomCurve3, Group, Matrix4, Quaternion, Vector3 } from 'three';
import { paintedGround, wobble } from './growth-map.js';
import { greenery, LEAVES } from './growth-plants.js';
import { rubble } from './growth-rubble.js';
import { CORNER, DOOR, DOWN, GRID, KEEP_CLEAR, NICHE, ROOM, STRIP, TILE } from './plan.js';

// What has started to grow in the hall and the small rooms: weeds, moss, vines, rubble, and the cracks they come from.
// This file says where. How it is drawn: growth-map.js (cracks, soil, moss, shade), growth-rubble.js, growth-plants.js.

// ---- Numbers to tune -----------------------------------------------------------------------------------------------
export const GROWTH = {
  amount: 1,        // all the plants: 0 = none, 1 = as designed, 1.5 = half as much again
  cracks: 1,        // how many cracks
  cables: 0.1,      // share of the cables a vine has found
  mostVines: 12,    // but never more than this many
  color: 0.55,      // of the leaves: 0 = grey, 1 = as photographed
  pale: 6.5,        // how light the leaves are
  soft: 0.8,        // how much light passes through them, 0 to 1
  above: 0.9,       // times this for those overhead, near the lamps
  sway: 0.012,      // metres the tips move
};
const W = ROOM.width / 2, D = ROOM.depth / 2;
// The broken places in the floor. radius and heap (its height) in metres; sand: a second heap of plain sand and grit, how far
// from the middle (x, z), its radius and height.
const BROKEN = [
  { x: -5.75, z: 4.5, radius: 1.8, heap: 0.2, pieces: 80, stones: 190, open: 0.46, turn: 0.5, sand: [0.5, 0.6, 0.66, 0.13] }, // by a corner where four slabs meet, under a pointed lamp
  { x: 1.75, z: -4.35, radius: 0.95, heap: 0.06, pieces: 44, stones: 60, open: 0.4, turn: 2 },
];
// -------------------------------------------------------------------------------------------------------------------

const GRASS = ['tuft1', 'tuft2', 'tuft3', 'grass4', 'grass5'], TALL = ['grass1', 'grass2', 'grass3', 'tuft4'], BLADE = ['blade1', 'blade2', 'blade3', 'blade4', 'blade5', 'blade6'];
const FERN = ['fern1', 'fern2', 'fern3', 'fern4'], WEED = ['dock1', 'dock2', 'dock3', 'dandelion1', 'dandelion2', 'dandelion3', 'celandine1', 'celandine2', 'celandine3'];
const SORREL = ['sorrel1', 'sorrel2', 'sorrel3'], MOSS = ['moss1', 'moss2', 'moss3', 'moss4', 'moss5', 'moss6'], DEAD = ['dead1', 'dead2'], NETTLE = ['nettle1', 'nettle2'];
// How far around it each darkens the floor, metres
const SPREAD = { fern: 0.34, dock: 0.13, dandelion: 0.12, celandine: 0.1, sorrel: 0.05, nettle: 0.07, grass: 0.1, tuft: 0.12, blade: 0.035, dead: 0.04, moss: 0.015 };
const DOWNWARD = -Math.PI / 2, UPWARD = Math.PI / 2;

/**
 * routes: the cables' paths from src/overhead.js; footprints: what stands on the floor, from src/corner.js.
 * Returns { meshes, update(time, dt, eye) }.
 */
export function buildGrowth({ material, renderer, random, routes, footprints }) {
  const between = (a, b) => a + (b - a) * random();
  const pick = (list) => list[Math.floor(random() * list.length)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ground = paintedGround(random), { floor, crack } = ground;
  const stones = rubble(ground, random);
  const area = (p) => (p.x > W ? 'rooms' : p.y > 3 ? (p.z > 0 ? 'above start' : 'above end') : p.z > 0 ? 'start' : 'end');
  const green = greenery(area, { color: GROWTH.color, pale: GROWTH.pale, soft: GROWTH.soft, sway: still ? 0 : GROWTH.sway });
  const many = (n) => Math.floor(n * GROWTH.amount + random());
  const hung = (p) => KEEP_CLEAR.some(([x, z, w, d, low]) => p.y > low && Math.abs(p.x - x) < w && Math.abs(p.z - z) < d);
  // Light reaching the floor, about 0 to 1: under the strips and the pointed lamps
  const bright = (x, z) => Math.min(1, STRIP.at.reduce((s, [a, b]) => s + 0.5 * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / 12), 0)
    + DOWN.at.reduce((s, [a, b, strength]) => s + (strength / 24) * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / 5), 0));

  // ---- On the floor
  const grow = (names, x, z, { size = 1, lean = 0.14, warm = between(0, 0.25), tone = between(0.8, 1.15), y = stones.heightAt(x, z) - 0.004, swing } = {}) => {
    const name = pick(names), scale = size * between(0.8, 1.2), r = SPREAD[name.replace(/\d/, '')] * scale;
    const turn = new Quaternion().setFromAxisAngle(new Vector3(between(-1, 1), 0, between(-1, 1)).normalize(), lean * random());
    green.plant(name, new Matrix4().compose(new Vector3(x, y, z), turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), between(0, 6.283))), new Vector3(scale, scale, scale)), { warm, tone, swing });
    floor.dab(x, z, Math.max(r * 1.1, 0.06), 2, 0.55);
    if (r > 0.06) floor.dab(x, z, r * 0.8, 0, 0.4);
  };
  // A clump: one bigger plant with grass, small weeds and moss around it
  const clump = (names, x, z, { size = 1, around = 5, spread = 0.16 } = {}) => {
    grow(names, x, z, { size });
    for (let i = many(around); i > 0; i--) {
      const a = between(0, 6.283), d = spread * size * between(0.4, 1.4);
      grow(pick([BLADE, BLADE, BLADE, GRASS, SORREL, SORREL, DEAD]), x + Math.cos(a) * d, z + Math.sin(a) * d, { size: between(0.7, 1.1) * size });
    }
    floor.dab(x, z, spread * size * 2, 1, between(0.3, 0.7));
  };
  const fallen = (x, z, wide, n) => { // dead leaves and twigs
    for (let i = many(n); i > 0; i--) {
      const a = between(0, 6.283), d = wide * random() ** 0.7, lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d, y = stones.heightAt(lx, lz);
      if (Math.abs(lx) > W - 0.02 && lx < W || Math.abs(lz) > D - 0.02) continue;
      const way = new Vector3(between(-1, 1), between(-0.03, 0.05), between(-1, 1)).normalize();
      if (random() < 0.8) green.leaf(pick(LEAVES.dead), new Vector3(lx, y + 0.012, lz), way, new Vector3(between(-0.2, 0.2), 1, between(-0.2, 0.2)), between(0.035, 0.065), { warm: between(0.35, 0.8), tone: between(0.18, 0.4), fold: between(-0.1, 0.3), curl: between(-0.2, 0.2) });
      else {
        const points = [new Vector3(lx, y + 0.008, lz)], l = between(0.02, 0.06);
        for (let k = 0; k < 5; k++) points.push(points.at(-1).clone().addScaledVector(way.add(new Vector3(between(-0.35, 0.35), 0, between(-0.35, 0.35))).normalize(), l));
        green.stem(points, between(0.002, 0.005), 0.001, { tone: between(0.8, 1.3), warm: 0.5 });
      }
      floor.dab(lx, lz, 0.07, 2, 0.45);
    }
  };
  // Weeds along a line in the floor, in loose groups, more of them where there is light
  const weeds = (trail, perMetre, { size = 1, wet = 0.5 } = {}) => {
    const groups = wobble(random);
    let s = 0;
    trail.forEach(([x, z, half = 0.004], i) => {
      if (!i) return;
      const l = Math.hypot(x - trail[i - 1][0], z - trail[i - 1][1]);
      if (l > 0.3) return; // the start of a branch
      s += l;
      const here = Math.max(0, groups(s * 0.9) + 0.25) * (0.2 + 1.1 * bright(x, z)) * Math.min(1, half / 0.004);
      if (random() < here * wet) floor.dab(x, z, between(0.05, 0.16), 1, between(0.2, 0.7));
      if (random() < here * 0.5) floor.dab(x, z, between(0.06, 0.2), 0, between(0.15, 0.4));
      for (let n = here * perMetre * l * GROWTH.amount; n > random(); n--) {
        grow(random() < 0.1 * here ? WEED : pick([BLADE, BLADE, BLADE, BLADE, SORREL, SORREL, MOSS, DEAD, GRASS]), x + between(-0.012, 0.012), z + between(-0.012, 0.012), { size: size * between(0.55, 1.1) });
      }
    });
  };
  const straight = (ax, az, bx, bz) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.06);
    return Array.from({ length: n + 1 }, (_, i) => [ax + (bx - ax) * i / n, az + (bz - az) * i / n]);
  };

  // ---- Hanging and climbing
  /** A thin root or shoot hanging from (x, y, z). leaves: how many per metre */
  const hang = (x, y, z, length, { leaves = 0, thick = 0.0028, size = 0.04, warm = 0.5, tone = GROWTH.above } = {}) => {
    const bend = wobble(random), turn = wobble(random), n = Math.max(4, Math.ceil(length / 0.13)), points = [], drift = between(0.02, 0.07);
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * length;
      const p = new Vector3(x + bend(s * 1.4) * drift * s ** 0.6, y - s, z + turn(s * 1.4) * drift * s ** 0.6);
      if (hung(p)) return;
      points.push(p);
    }
    const swing = (t) => t * t * Math.min(1, length / 2);
    green.stem(points, thick, thick * 0.4, { swing, warm, tone: leaves ? 0.7 : 1.5 });
    for (let s = between(0, 0.1); s < length * 0.98; s += between(0.5, 1.5) / Math.max(leaves, 1e-3)) {
      const t = s / length, i = Math.min(n - 1, Math.floor(t * n)), a = between(0, 6.283);
      const base = points[i].clone().lerp(points[i + 1], t * n - i);
      green.leaf(pick(random() < 0.06 ? LEAVES.old : LEAVES.ivy), base, new Vector3(Math.cos(a), between(-1.6, -0.3), Math.sin(a)).normalize(), new Vector3(Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8),
        size * between(0.55, 1.3) * (1 - 0.55 * t), { swing: swing(t), tone: tone * between(0.6, 1.3), warm: between(0, 0.2), curl: between(0.1, 0.5), rows: 1 });
    }
  };

  // The walls: a point on each from metres along it, height and distance out; and where nothing may grow
  const flat = (at, along, out, sheet, blocked = () => false) => ({ at, along: new Vector3(...along), out: new Vector3(...out), sheet, blocked });
  const doorway = (z, y) => NICHE.at.some((mid) => (Math.abs(z - mid) < DOOR.width / 2 + 0.07 && y < DOOR.height + 0.07) || (z - mid > 1.4 && z - mid < 3.1 && y > 0.7 && y < 2.6)); // and the sign beside it
  const wall = {
    left: flat((u, y, o) => new Vector3(-W + o, y, u), [0, 0, 1], [1, 0, 0], ground.left),
    right: flat((u, y, o) => new Vector3(W - o, y, u), [0, 0, 1], [-1, 0, 0], ground.right, doorway),
    far: flat((u, y, o) => new Vector3(u, y, -D + o), [1, 0, 0], [0, 0, 1], ground.far),
    start: flat((u, y, o) => new Vector3(u, y, D - o), [1, 0, 0], [0, 0, -1], ground.start),
  };
  const inner = W + DOOR.thick, half = NICHE.width / 2;
  const roomlet = (mid) => ({ // the small rooms' walls: beside the doorway, and to the left and right as you come in
    door: flat((u, y, o) => new Vector3(inner + o, y, mid + u), [0, 0, 1], [1, 0, 0], null, (u, y) => Math.abs(u) < DOOR.width / 2 + 0.07 && y < DOOR.height + 0.07 || Math.abs(u) > half || y > NICHE.height),
    left: flat((u, y, o) => new Vector3(u, y, mid - half + o), [1, 0, 0], [0, 0, 1], null, (u, y) => u < inner || y > NICHE.height),
    right: flat((u, y, o) => new Vector3(u, y, mid + half - o), [1, 0, 0], [0, 0, -1], null, (u, y) => u > W + NICHE.depth || y > NICHE.height),
  });
  const up = new Vector3(0, 1, 0);
  /** A climber on a wall from (u, y), heading: an angle, 0 along the wall. Leaves get smaller and fewer towards its ends. */
  const climb = (on, u, y, heading, length, { kinds = LEAVES.ivy, size = 0.05, leaves = 20, branches = 1.6, thick = 0.006, wander = 1, bare = 0 } = {}) => {
    const bend = wobble(random), step = 0.07, points = [on.at(u, y, 0.006)], young = [];
    let kink = 0, next = bare * length;
    for (let s = step; s < length; s += step) {
      if (random() < step / 0.35) kink = between(-0.7, 0.7) * wander;
      const way = heading + kink + bend(s * 1.1) * 0.6 * wander, t = s / length;
      const nu = u + Math.cos(way) * step, ny = y + Math.sin(way) * step;
      if (on.blocked(nu, ny) || ny < 0.01 || ny > ROOM.height) break;
      [u, y] = [nu, ny];
      points.push(on.at(u, y, 0.005 + 0.004 * random()));
      while (next < s) {
        next += between(0.4, 1.6) / (leaves * (1 - 0.5 * t));
        const a = way + between(0.5, 1.5) * (random() < 0.5 ? -1 : 1), droop = between(0.3, 0.8), l = size * between(0.55, 1.25) * (1 - 0.5 * t);
        const dir = on.along.clone().multiplyScalar(Math.cos(a) * (1 - droop)).addScaledVector(up, Math.sin(a) * (1 - droop) - droop).addScaledVector(on.out, between(0.1, 0.55)).normalize();
        const from = 0.008 + between(0, 0.04), stalk = l * between(0.1, 1.3); // leaves stand off the stem on stalks
        green.leaf(pick(random() < 0.05 ? LEAVES.old : kinds), on.at(u + Math.cos(a) * stalk, Math.max(0.02, y + Math.sin(a) * stalk * 0.7), from), dir,
          on.out.clone().addScaledVector(up, between(0.1, 0.9)).addScaledVector(on.along, between(-0.5, 0.5)), l, { tone: between(0.6, 1.1), warm: between(0, 0.22), curl: between(0.05, 0.45), fold: between(0.05, 0.35), swing: 0.06, rows: y > 3 ? 1 : 2 });
        on.sheet?.dab(u + Math.cos(a) * (stalk + l * 0.3), y - l * 0.6, l * 1.4, 2, 0.4);
      }
      if (random() < branches * step && t < 0.8) young.push([u, y, way + between(0.4, 1) * (random() < 0.5 ? -1 : 1), (length - s) * between(0.35, 0.8)]);
    }
    if (points.length > 2) green.stem(points, thick, thick * 0.35, { warm: 0.35, tone: 0.6 });
    for (const [bu, by, way, l] of young) if (l > 0.15) climb(on, bu, by, way, l, { kinds, size: size * 0.9, leaves, branches: branches * 0.6, thick: thick * 0.7, wander });
  };

  /** Ivy spilling down a wall from a ledge: many short runners and a few long ones. drop: how far the longest reach */
  const spill = (on, u, y, wide, drop, options) => {
    for (let k = many(wide * 13); k > 0; k--) {
      const t = between(-1, 1), full = 1 - 0.6 * Math.abs(t);
      climb(on, u + t * wide / 2, y + between(-0.1, 0.1), DOWNWARD + between(-0.35, 0.35), drop * full * (0.12 + 0.88 * random() ** 2.6), { leaves: 40, branches: 1.4, size: 0.07, wander: 0.7, thick: 0.004, ...options });
    }
  };

  /** A shrub with small leaves: thin branches spreading from (x, z) */
  const shrub = (x, z, tall, { stems = 7, spread = 0.5, leaves = 60, lean = [0, 0] } = {}) => {
    const y0 = stones.heightAt(x, z);
    const branch = (from, way, length, thick, depth) => {
      const points = [from], n = Math.max(3, Math.ceil(length / 0.09)), dir = way.clone();
      for (let i = 1; i <= n; i++) {
        dir.add(new Vector3(between(-0.16, 0.16), 0.03 - 0.05 * (i / n), between(-0.16, 0.16))).normalize();
        points.push(points[i - 1].clone().addScaledVector(dir, length / n));
        const high = Math.min(1, (points[i].y - y0) / tall);
        if (depth < 2 && i > n * 0.2 && random() < 0.65) branch(points[i], dir.clone().add(new Vector3(between(-0.9, 0.9), between(-0.1, 0.5), between(-0.9, 0.9))).normalize(), length * between(0.25, 0.5), thick * 0.6, depth + 1);
        if (i > n * (depth ? 0.1 : 0.45)) for (let k = many(leaves / 60 * (depth ? 2.4 : 1.6)); k > 0; k--) {
          const a = between(0, 6.283);
          green.leaf(pick(LEAVES.small), points[i], new Vector3(Math.cos(a) + dir.x * 0.6, between(-0.7, 0.8), Math.sin(a) + dir.z * 0.6).normalize(), new Vector3(between(-0.9, 0.9), 1, between(-0.9, 0.9)), between(0.018, 0.045),
            { rows: 1, tone: between(0.6, 1.1), warm: random() < 0.06 ? 0.6 : between(0, 0.2), shade: 0.35 + 0.65 * high, swing: high * 0.8 });
        }
      }
      green.stem(points, thick, thick * 0.4, { tone: 0.55, warm: 0.4, shade: 0.7, swing: (t) => t * 0.5 * Math.min(1, (from.y - y0) / tall + 0.2) });
    };
    for (let i = 0; i < stems; i++) {
      const a = (i / stems) * 6.283 + between(-0.4, 0.4), k = spread * between(0.3, 1);
      branch(new Vector3(x + Math.cos(a) * 0.04, y0 - 0.01, z + Math.sin(a) * 0.04), new Vector3(Math.cos(a) * k + lean[0], 1, Math.sin(a) * k + lean[1]).normalize(), tall * between(0.65, 1.05), 0.006, 0);
    }
    floor.dab(x, z, tall * (0.35 + spread * 0.6), 2, 0.75);
    floor.dab(x, z, tall * 0.5, 0, 0.5);
  };

  // ---- Where: the floor -----------------------------------------------------------------------------------------------------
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
  for (const [x, z, heading, length, width] of floorCracks) if (random() < GROWTH.cracks) split(x, z, heading, { length, width });
  for (const mid of NICHE.at) for (const s of [-1, 1]) if (random() < 0.75 * GROWTH.cracks) split(W - 0.03, mid + s * DOOR.width / 2, Math.PI + s * -between(0.5, 1), { length: between(0.9, 2.4), width: 0.004 });
  for (let i = 0; i < 4 * GROWTH.cracks; i++) split(CORNER.x + between(1, 4.4), CORNER.z + between(1, 4.4), between(0, 1.6), { length: between(1.5, 3), width: 0.006 });
  // Slab corners that broke off
  for (const [x, z, sx, sz] of [[0, 3 * S, -1, 1], [2 * S, S, 1, 1], [-2 * S, -S, 1, -1], [0, -3 * S, 1, 1], [2 * S, -S, -1, -1], [0, S, 1, -1]]) {
    const a = between(0.35, 1.1), b = between(0.35, 1.1);
    cracks.push(crack(floor, x + sx * a, z, Math.atan2(sz * b, -sx * a), { length: Math.hypot(a, b) * 1.15, width: 0.005, branches: 0.4, wander: 0.7, stop: (px) => (px - x) * sx < 0 }));
    floor.tone(x + sx * a * 0.3, z + sz * b * 0.3, 0.5, 0.2, 0.5);
  }
  // Stretches of joint whose edge has crumbled
  for (let i = 0; i < 26 * GROWTH.cracks; i++) {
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

  // Under the pointed lamp: the big broken place, green on its lit side
  {
    const { x, z } = BROKEN[0];
    for (const [dx, dz, size] of [[-0.45, -0.3, 1.25], [0.85, -0.25, 0.95], [-0.95, 0.5, 0.8]]) if (many(1)) clump(FERN, x + dx, z + dz, { size, around: 4, spread: 0.3 });
    for (let i = many(34); i > 0; i--) { const a = between(2.2, 6.6), d = 1.2 * random() ** 0.8; clump(pick([GRASS, GRASS, TALL, WEED]), x + 0.1 + Math.cos(a) * d, z - 0.1 + Math.sin(a) * d * 0.8, { size: between(0.85, 1.6) * (1.15 - 0.4 * d), around: 6 }); }
    fallen(x, z, 2.2, 46);
    floor.tone(x, z, 2.6, 0.3, 0.5);
  }
  {
    const { x, z } = BROKEN[1];
    for (let i = many(6); i > 0; i--) clump(pick([GRASS, WEED, GRASS]), x + between(-0.45, 0.45), z + between(-0.4, 0.4), { size: between(0.7, 1.1), around: 4 });
    fallen(x, z, 1.4, 12);
  }
  // Under the lamp in the far right: shrubs in a crack, a green island in the dark
  {
    const [x, z] = DOWN.at.at(-1);
    cracks.push(crack(floor, x - 1.6, z - 0.2, -0.35, { length: 3.6, width: 0.008 }), crack(floor, x + 0.2, z - 0.8, 1.9, { length: 1.8, width: 0.006 }));
    if (many(1)) { shrub(x - 0.1, z - 0.7, 1.35, { stems: 8 }); shrub(x - 0.95, z - 0.55, 0.8, { stems: 6 }); shrub(x + 0.75, z - 1.05, 1.0, { stems: 6 }); }
    for (let i = many(16); i > 0; i--) { const a = between(0, 6.283), d = 1.35 * random() ** 0.7; clump(pick([GRASS, FERN, WEED, GRASS, NETTLE]), x - 0.1 + Math.cos(a) * d, z - 0.7 + Math.sin(a) * d * 0.6, { size: between(0.75, 1.25), around: 4 }); }
    floor.dab(x - 0.1, z - 0.75, 1.5, 0, 0.8, 0.6);
    for (let i = 0; i < 40; i++) stones.stone(x + between(-1.6, 1.4), z - 0.7 + between(-0.9, 0.9), 0.01 + 0.05 * random() ** 3);
    fallen(x, z - 0.6, 1.9, 22);
  }
  cracks.forEach((trail) => weeds(trail, 7));
  // Round what stands in the corner: grass where the walls' water collects behind it, thinner towards the hall
  for (const { x, z, width, depth, turn = 0 } of footprints) {
    for (let i = many((width + depth) * 2.2); i > 0; i--) {
      const along = random() < width / (width + depth), side = random() < 0.65 ? 1 : -1;
      const u = along ? between(-0.5, 0.5) * width : side * (width / 2 + between(0.02, 0.12)), v = along ? side * (depth / 2 + between(0.02, 0.12)) : between(-0.5, 0.5) * depth;
      const px = x + u * Math.cos(turn) + v * Math.sin(turn), pz = z - u * Math.sin(turn) + v * Math.cos(turn);
      if (px < -W + 0.05 || pz < -D + 0.05) continue;
      if (random() < 0.4) clump(pick([GRASS, GRASS, WEED, FERN]), px, pz, { size: between(0.6, 1.1), around: 3 });
      else grow(pick([BLADE, BLADE, SORREL, GRASS, DEAD]), px, pz, { size: between(0.7, 1.2) });
      floor.dab(px, pz, between(0.15, 0.4), 0, 0.4);
    }
    fallen(x, z, Math.max(width, depth) * 0.9, 3);
  }
  // One small thing in each small room, away from the panels
  {
    const [a, b, c] = [...NICHE.at].sort((p, q) => q - p);
    split(inner + 0.02, a - half + 0.9, 0.35, { length: 1.7, width: 0.005 });
    split(W + NICHE.depth - 0.9, b + half - 0.02, -2.1, { length: 1.5, width: 0.005 });
    split(inner - 0.1, c - DOOR.width / 2, 0.5, { length: 2.2, width: 0.005 });
    if (many(1)) {
      clump(FERN, inner + 0.3, a - half + 0.3, { size: 0.95, around: 6, spread: 0.24 });
      clump(GRASS, inner + 0.62, a - half + 0.95, { size: 0.7, around: 4 });
      clump(WEED, W + NICHE.depth - 0.3, b + half - 0.28, { size: 0.9, around: 5 });
      clump(GRASS, W + NICHE.depth - 0.75, b + half - 0.22, { size: 0.8, around: 4 });
      clump(GRASS, inner + 0.12, c - DOOR.width / 2 - 0.16, { size: 0.9, around: 7 });
    }
    fallen(inner + 0.6, a - half + 0.6, 0.8, 5); fallen(W + NICHE.depth - 0.6, b + half - 0.6, 0.8, 4); fallen(inner + 0.5, c - 0.9, 0.9, 5);
  }
  // Weeds in the slab joints: straight ahead from the start, and here and there further in
  weeds(straight(0, 13.2, 0, 7.6), 13, { size: 0.9 });
  for (const [z, size] of [[11.75, 0.85], [11.3, 0.6], [9.3, 1.05], [7.9, 0.7]]) if (many(1)) clump(GRASS, between(-0.02, 0.02), z, { size, around: 6, spread: 0.12 });
  weeds(straight(-2 * S, 7, -2 * S, 1), 16);
  weeds(straight(-7.8, S, -3.4, S), 14);
  weeds(straight(0.2, -S, 3.8, -S), 12);
  weeds(straight(0, 2.5, 0, -8), 5, { size: 0.8 });
  weeds(straight(2 * S, 6.4, 2 * S, 2), 7, { size: 0.8 });
  fallen(0.4, 11, 2.4, 14);

  // ---- The walls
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
  ]) if (random() < GROWTH.cracks) splitWall(name, u, y, heading, { length, width });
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

  // Climbers: down from the pipe on the left wall, up a crack below it, at the back, and beside the middle doorway
  const n = GROWTH.amount;
  for (const [name, u, y, heading, length, options] of [
    ['left', 5.15, 0.03, UPWARD + 0.25, 2.5, { size: 0.055, kinds: LEAVES.dark }], ['left', 5.3, 0.03, UPWARD - 0.45, 1.7, {}],
    ['far', 7.1, 9.8, DOWNWARD, 4.2, { size: 0.055, bare: 0.1 }], ['far', 8.1, 0.03, UPWARD - 0.3, 1.8, { kinds: LEAVES.dark }],
    ['right', -1.55, 0.03, UPWARD + 0.12, 3.4, { size: 0.045, branches: 0.7 }], ['right', -1.7, 0.03, UPWARD + 0.5, 1.3, { size: 0.04 }],
    // out of the ceiling's corner, over the screens
    ['left', -15.9, 9.8, DOWNWARD - 0.1, 4.2, { size: 0.065 }], ['left', -14.6, 9.8, DOWNWARD + 0.1, 2.2, {}], ['far', -12.5, 9.8, DOWNWARD, 3.4, { size: 0.065 }], ['far', -11.2, 9.8, DOWNWARD + 0.2, 1.8, { kinds: LEAVES.dark }],
  ]) climb(wall[name], u, y, heading, length * Math.min(1.3, 0.4 + 0.6 * n) * (n > 0 ? 1 : 0), { leaves: 48 * n, branches: 2.4, ...options });

  spill(wall.left, 6.3, 6.9, 1.9, 3.8);
  spill(wall.left, 7.7, 7, 0.7, 1.3, { kinds: LEAVES.dark });

  {
    const [a, b, c] = [...NICHE.at].sort((p, q) => q - p).map(roomlet), some = { leaves: 40 * n, size: 0.045 };
    if (many(1)) {
      climb(a.door, -half + 0.12, 0.03, UPWARD + 0.1, 1.9, some); climb(a.left, inner + 0.15, 0.03, UPWARD - 0.2, 1.3, some);
      climb(b.right, W + NICHE.depth - 0.15, NICHE.height, DOWNWARD - 0.15, 2.1, some);
      climb(c.door, -DOOR.width / 2 - 0.2, 0.03, UPWARD - 0.05, 2.6, some);
    }
    for (let i = many(9); i > 0; i--) hang(W + NICHE.depth - between(0.04, 0.5), NICHE.height, NICHE.at[1] + half - between(0.04, 0.5), between(0.3, 1.7), { thick: between(0.0015, 0.003), warm: 0.6 });
  }

  // Along the foot of the walls
  const foot = (name, u, wide, count, list, size = 1) => {
    for (let k = many(count); k > 0; k--) {
      const p = wall[name].at(u + between(-1, 1) * wide * random() ** 0.5, 0, 0.06 + 0.5 * random() ** 2);
      if (!wall[name].blocked(p.x > W - 1 ? p.z : 99, 1)) clump(pick(list), p.x, p.z, { size: size * between(0.7, 1.3), around: 4 });
      floor.dab(p.x, p.z, between(0.2, 0.45), 0, 0.4);
    }
  };
  foot('left', 5.6, 1.5, 12, [FERN, GRASS, GRASS, WEED, TALL, NETTLE]);
  foot('left', -8.4, 1, 6, [GRASS, WEED, FERN]);
  foot('far', 7.8, 1.2, 6, [FERN, GRASS, GRASS, TALL, WEED, NETTLE]);
  foot('right', -1.75, 0.35, 3, [GRASS, WEED], 0.75);
  foot('right', -5.1, 0.9, 5, [GRASS, WEED, TALL]);
  foot('right', 15.6, 0.7, 5, [FERN, GRASS, WEED]);
  foot('start', -6.4, 1, 4, [GRASS, WEED]);
  if (many(1)) { shrub(-W + 0.4, 6.7, 1.05, { stems: 6, lean: [0.25, 0] }); }
  fallen(-W + 0.8, 5.8, 1.3, 16);
  fallen(7.8, -D + 0.8, 1.6, 18);

  // ---- Overhead
  // Roots that came through the ceiling round the lamp over the big broken place
  {
    const near = (l) => Math.hypot(l[0] - BROKEN[0].x, l[1] - BROKEN[0].z), [lx, lz] = [...DOWN.at].sort((a, b) => near(a) - near(b))[0];
    for (let i = many(40); i > 0; i--) {
      const a = between(1.6, 6.4), d = between(0.5, 1.25), leafy = random() < 0.4;
      hang(lx + Math.cos(a) * d, ROOM.height, lz + Math.sin(a) * d, between(1.8, leafy ? 4.6 : 6.2), { leaves: leafy ? between(12, 26) : 0, size: 0.075, thick: between(0.003, 0.0065), warm: between(0.35, 0.8) });
    }
  }
  /**
   * A vine wound round a cable between two distances along it, with shoots hanging down. cable: a curve, radius: the cable's.
   */
  const twine = (curve, radius, from, to, { leaves = 60, size = 0.1, shoots = 4.5, longest = 1.1, tone = GROWTH.above } = {}) => {
    const length = curve.getLength(), pitch = between(0.35, 0.7) * (random() < 0.5 ? -1 : 1), lush = wobble(random), points = [], way = new Vector3(), side = new Vector3(), over = new Vector3();
    let next = from;
    for (let s = from; s <= to; s += 0.055) {
      const p = curve.getPointAt(Math.min(1, s / length)), a = (s / pitch) * 6.283, t = (s - from) / (to - from), full = Math.max(0.04, Math.min(1, Math.sin(Math.PI * t) * 1.6) * Math.min(1, 0.45 + 0.9 * lush(s * 1.6))); // in clumps, not evenly
      curve.getTangentAt(Math.min(1, s / length), way);
      side.set(0, 1, 0).addScaledVector(way, -way.y);
      if (side.lengthSq() < 0.05) side.set(1, 0, 0).addScaledVector(way, -way.x);
      side.normalize();
      over.crossVectors(way, side);
      const off = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a)), q = p.clone().addScaledVector(off, radius + 0.005);
      if (hung(q)) { if (points.length > 2) break; next = s; continue; }
      points.push(q);
      while (next < s) {
        next += between(0.3, 1.7) / (leaves * (0.12 + 1.5 * full * full));
        const b = between(0, 6.283), dir = side.clone().multiplyScalar(Math.cos(b)).addScaledVector(over, Math.sin(b)).addScaledVector(way, between(-0.6, 0.6));
        dir.y -= 0.7;
        green.leaf(pick(random() < 0.05 ? LEAVES.old : LEAVES.ivy), q, dir.normalize(), new Vector3(dir.x * 0.7 + between(-0.3, 0.3), 1, dir.z * 0.7 + between(-0.3, 0.3)), size * between(0.5, 1.3) * (0.6 + 0.4 * full), { tone: tone * between(0.6, 1.3), warm: between(0, 0.2), curl: between(0.1, 0.5), swing: 0.08, rows: 1 });
      }
      if (random() < shoots * 0.055 * full) {
        const l = Math.min(longest * (0.12 + 0.88 * random() ** 2.2), q.y - 3.3); // most stay short: even lengths look like a comb
        if (l > 0.12) hang(q.x, q.y, q.z, l, { leaves: between(13, 24), size: size * 0.95, thick: 0.002, tone });
      }
    }
    if (points.length > 3) green.stem(points, 0.0035, 0.002, { tone: 0.7, warm: 0.4 });
  };
  // The cables a vine has found: long ones that hang where some light falls on them, spread over the hall
  {
    const seen = routes.map(({ points, radius }) => {
      const curve = new CatmullRomCurve3(points, false, 'centripetal'), some = curve.getPoints(24), low = some.reduce((a, b) => (b.y < a.y ? b : a));
      const close = Math.min(...[...STRIP.at, ...DOWN.at].map(([x, z]) => Math.hypot(low.x - x, low.z - z)));
      return { curve, radius, low, good: curve.getLength() > 3 && low.y < 7.6 && low.y > 3.6 ? 1 / (1 + close * close * 0.5) * (0.4 + random()) : 0 };
    }).filter((c) => c.good).sort((a, b) => b.good - a.good);
    const chosen = [];
    for (const c of seen) {
      if (chosen.length >= Math.min(GROWTH.mostVines, routes.length * GROWTH.cables) * GROWTH.amount) break;
      if (chosen.some((o) => o.low.distanceTo(c.low) < 1.3)) continue;
      chosen.push(c);
      const length = c.curve.getLength(), long = Math.min(length * 0.7, between(1.5, 4)), middle = length * between(0.4, 0.6);
      twine(c.curve, c.radius, middle - long / 2, middle + long / 2, { tone: GROWTH.above * between(0.5, 1.05), longest: between(0.5, 1.9) });
    }
  }
  // Over two of the lamps: along the beam beside a strip and over the end of its housing, never across its face
  const line = (...points) => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
  for (const [i, end] of [[0, 1], [3, -1]]) {
    const [x, z] = STRIP.at[i], beam = GRID.across.reduce((best, b) => (Math.abs(b - z - end * 1.65) < Math.abs(best - z - end * 1.65) ? b : best));
    const face = beam - end * 0.11, y = GRID.top + 0.02;
    twine(line([x - 1.7, y, beam], [x - 0.8, y + 0.04, beam], [x, y + 0.02, face], [x + 0.7, y + 0.03, beam], [x + 1.3, y, beam]), 0.02, 0.1, 2.8, { leaves: 90, shoots: 10, longest: 1.3 });
    twine(line([x - 0.5, GRID.bottom + 0.05, face], [x - 0.1, GRID.bottom + 0.2, face], [x + 0.5, GRID.bottom + 0.04, face]), 0.01, 0, 1, { leaves: 70, shoots: 8, longest: 0.8 });
  }

  ground.finish(renderer);
  const group = new Group();
  group.add(stones.build(material));
  green.build(group, material, renderer);
  return { meshes: [group], update() {} };
}
