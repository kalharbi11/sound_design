import { Mesh } from 'three';
import { clear, KIND, solid } from './overhead-mesh.js';
import { COLORS, DARK, LIQUIDS, parts, raw, STEEL } from './overhead-parts.js';
import { add, frame, hang, inLight, pack, slackFor, sub, unit } from './overhead-rope.js';
import { CORNER, GRID, ROOM } from './plan.js';

// What hangs over the space: cables, clear tubing, a cable tray, vent pipes. Nearly everything leads to the far left corner,
// where it comes down as one thick trunk onto the pile of screens. This file says what goes where. How a cable hangs is in
// src/overhead-rope.js, the kinds of cable and what holds them in src/overhead-parts.js, what they are made of in
// src/overhead-mesh.js. Metres; points are [x, y, z].

const TOP = GRID.top, UNDER = GRID.bottom;
const HOOK = 0.3; // how far below a beam the hooks hang
const beam = (n) => n * (GRID.across[1] - GRID.across[0]); // z of a beam across: -4 (far) to 4 (by the start)

const PIPES = [
  // High along each long wall
  { radius: 0.45, tone: 0.3, collar: 1.65, wall: -1, path: [[-12.5, 6.9, 16.6], [-12.5, 6.9, -16.6]] },
  { radius: 0.36, tone: 0.3, collar: 1.65, wall: 1, path: [[12.6, 10, -1.6], [12.6, 6.2, -1.6], [12.6, 6.2, -16.6]] },
  // In the gap above the grid
  { radius: 0.4, tone: 0.28, collar: 1.65, path: [[-13.3, 9.1, -1.65], [5, 9.1, -1.65], [5, 9.1, -16.6]] },
  { radius: 0.09, tone: 0.2, collar: 3.3, wall: 1, path: [[12.95, 7.3, 16.6], [12.95, 7.3, -16.6]] },
  { radius: 0.06, tone: 0.2, collar: 3.3, wall: 1, path: [[12.98, 7.05, 16.6], [12.98, 7.05, -16.6]] },
];

// The tray along the left side that carries most of them to the corner: width, and z from and to
const TRAY = { x: -8.9, y: 7.55, width: 0.46, rail: 0.07, from: 12.3, to: -10.9, rung: 0.3 };
// Where they come together over the corner: the middle of the trunk on its way down (from the corner: x, height, z)
const TRUNK = [[2.55, 7.45, 3.3], [2.05, 7, 2.35], [1.65, 6.3, 1.6], [1.45, 5.5, 1.2]].map(([x, y, z]) => [CORNER.x + x, y, CORNER.z + z]);
const SPARE = 9; // cables in the trunk beyond one for each socket: they vanish between the screens

const HOSES = [[-12.1, 0.062], [-10.9, 0.045]]; // out of the vent pipe on the left into the corner: z, radius
const STRAYS = [[-10.9, -3], [-8.2, -3], [-6.6, -4], [-10.2, -4], [-9.9, -4], [-11.7, -4], [-7.4, -4]]; // over a beam and straight to the pile: x, beam

// Bundles that go somewhere. n: how many cables; tubes: clear ones with them; sag: metres it hangs through between two holds;
// tie: what keeps it together, every so many metres. by: what carries it, in order:
//   up    out of a box on the ceiling (x, z)       rest  lying along the top of a beam (x, beam)
//   over  across the top of a beam (x, beam)       lay   across a lengthways beam (x, z)
//   hook  on a hook under a beam (x, beam)         wall  out of the wall (x, y, z)
const hooks = (n, ...xs) => xs.map((x) => ['hook', x, n]);
const RUNS = [
  // To the tray on the left
  { to: 'tray', n: 5, tubes: 1, sag: [0.08, 0.2], tie: ['zip', 0.6], by: [['wall', -8.6, 7.9, 16.4], ['over', -8.9, 4]] },
  { to: 'tray', n: 5, tubes: 2, sag: [0.5, 0.9], tie: ['velcro', 1.1], by: [['up', 9.2, 11.6], ['lay', 6.6, 10.9], ['lay', 0, 10.6], ['lay', -6.6, 10.5]] },
  { to: 'tray', n: 8, sag: [0.05, 0.11], tie: ['zip', 0.75], by: [['up', 9.4, 7.3], ...hooks(2, 8, 6.3, 4.7, 3, 1.4, -0.3, -1.9, -3.6, -5.1, -6.9, -8.1)] },
  { to: 'tray', n: 5, tubes: 1, sag: [0.35, 0.8], tie: ['tape', 0.9], by: [['up', -0.6, 13.9], ['over', -2.1, 4], ['over', -4.7, 3], ['over', -7.3, 2]] },
  { to: 'tray', n: 6, tubes: 1, sag: [0.7, 1.3], tie: ['zip', 1.3], by: [['wall', 13.1, 8.1, -0.9], ['lay', 6.6, -0.7], ['lay', 0, -1.1], ['lay', -6.6, -2.2]] },
  // Straight to the corner, from beam to beam
  { to: 'corner', n: 6, tubes: 3, sag: [0.3, 0.75], tie: ['velcro', 0.8],
    by: [['up', 3.1, 12.3], ['over', 2, 3], ['over', -1.9, 2], ['over', -2.1, 1], ['over', -2, 0], ['over', -4.9, -1], ['over', -7.3, -2], ['over', -9.6, -3]] },
  { to: 'corner', n: 7, tubes: 2, sag: [0.3, 0.85], tie: ['tape', 0.8],
    by: [['up', 7.6, 8.1], ['over', 6.7, 2], ['over', 4.8, 1], ['over', 4.5, 0], ['over', 0.5, -1], ['over', -2.5, -2], ['over', -5.9, -3], ['hook', -9, -4]] },
  // Neatly along the back
  { to: 'corner', fill: true, n: 10, tubes: 1, sag: [0.06, 0.13], tie: ['zip', 0.7],
    by: [['up', 10.4, -14.4], ...hooks(-4, 9.4, 7.7, 6, 4.4, 2.7, 1.1, -0.6, -2.2, -3.9, -5.5, -7.2, -8.6)] },
  { to: 'corner', n: 4, sag: [0.4, 0.9], tie: ['zip', 1],
    by: [['up', 10.7, 14.2], ['over', 10.2, 4], ['over', 10, 3], ['over', 10.3, 2], ['over', 9.7, 1], ['over', 9.9, 0], ['over', 9.3, -1], ['over', 8.7, -2], ['over', 4.1, -3], ['over', -1.4, -4], ...hooks(-4, -5.8, -8.8)] },
];
// Slack slung between two places, left over from other times: x and beam, x and beam, how deep, how many, how many clear tubes
const SLUNG = [
  [-0.2, 2, 2.3, 2, 1.5, 6], [-2.4, 1, -2, 2, 1.3, 5], [0.7, 1, 2.4, 0, 1.5, 6], [-0.8, 0, -4.3, 0, 2.2, 8], [2.4, 0, 0.8, -1, 1.3, 5], [0.2, 2, 2.2, 1, 1, 4],
  [6.4, 2, 7.9, 1, 1.5, 5], [5.6, 2, 8.6, 2, 1.8, 5], [5.1, 1, 6.2, 0, 1.7, 5], [8.8, 1, 5.9, 1, 1.3, 4], [6.9, 0, 9.4, -1, 1.6, 5],
  [-5.2, 3, -7.6, 2, 1.4, 5], [-4.6, 3, -7.9, 3, 1.7, 6], [-6.8, 2, -4.4, 2, 1.5, 6], [-6.2, 1, -7.2, 0, 1.4, 5], [-6.2, 0, -4.6, -1, 1.3, 4], [-7.6, 0, -4.4, 0, 1.8, 5], [-10.4, 1, -8.2, 0, 1, 4],
  [-0.6, -2, 2.6, -2, 2.2, 8], [3.2, -1, 2.5, -2, 1.4, 5], [-2.6, -3, 0.6, -2, 1.7, 5], [-3.4, -3, -0.4, -3, 2, 5], [-1.8, -1, -3.9, -2, 1.5, 5], [-6.1, -2, -7.4, -3, 1.4, 5],
  [6.2, -2, 8.7, -3, 1.6, 5], [5.1, -3, 7.9, -3, 2, 5], [3.6, -3, 5.4, -4, 1.4, 4],
  [1.9, 3, 5, 3, 1.2, 5], [3.8, 4, 6.5, 3, 1.2, 4], [-1.8, 4, 1.2, 4, 1.1, 4], [-9.8, 3, -11.6, 2, 1.1, 4],
  [-3.9, -2, 1.1, -2, 2.4, 7], [2.3, -3, 6.3, -2, 2, 6], [0.8, -1, 4.6, -2, 1.8, 6],
  // Deep ones that show from the start
  [-4.6, 2, 0.4, 2, 2.6, 8], [-1.2, 2, 1.7, 1, 1.9, 6], [2.2, 2, 0.3, 1, 1.3, 5], [0.2, 1, 4.5, 1, 1.9, 8], [1.9, 1, -1.4, 0, 1.7, 6], [5.2, 1, 9.6, 1, 2.3, 7], [-2.6, 1, -8.2, 1, 2.4, 7],
  [4.3, 0, 7.7, 0, 1.9, 6], [0.6, 0, 3.4, 0, 1.2, 6], [-1.2, -1, -4, -1, 1.4, 6], [2.4, -1, 7.2, -1, 2.1, 6], [-4.6, -1, -7.9, -1, 1.7, 5], [1.9, 0, 5.2, -1, 1.5, 5],
  // Mostly clear tubing
  [-4.7, 3, -4.5, 2, 0.8, 0, 3], [1.7, 3, 1.9, 2, 1.1, 1, 3], [-1.5, 1, -2, 0, 0.9, 1, 2], [4.7, 2, 4.4, 1, 0.9, 0, 2],
];
const SINGLE = 26; // single cables, wherever
const LOOSE = 22; // ends that hang free
const DRIP = [-0.15, 1]; // a drip chamber with a tube that parts in two: x, beam
const SPIRAL = [[2.3, 2], [3.4, 2]]; // a curled lead like an old telephone's, from hook to hook: x, beam
// Coils on a hook: x, beam, radius, turns, clear tubing
const COILS = [
  [-1.1, 2, 0.21, 7], [2.2, 1, 0.26, 8], [4.1, 2, 0.17, 6], [-4.7, 1, 0.23, 9, true],
  [-6.9, 2, 0.19, 6], [0.9, -1, 0.24, 7], [-3.1, -2, 0.2, 7], [7.3, 0, 0.25, 8], [-7.8, -3, 0.24, 9],
];
// Cables clipped along the left and the back wall at a height, out of a box and into the corner; metres between two clips
const WALLS = { left: { y: 5.7, from: 8.6, n: 4 }, back: { y: 6.5, from: 3.4, n: 4 }, clip: 1.15 };

/**
 * sockets: [{ at, out }] on the pile of screens in the corner, where cables from up here plug in (src/corner.js).
 * Returns {
 *   meshes, update(time, dt, eye),
 *   routes: [{ points, radius, kind }] every cable's path (Vector3s from one end to the other), for the vines (src/growth.js).
 *     kind: 'cable', 'conduit' (ribbed hose), 'ribbon', 'tube' (clear), 'trunk' (ends in the corner), 'wall' (clipped along
 *     a wall), 'slung' (deep slack between two beams), 'loose' (one end hangs free, or coiled up). A 'trunk' starts far off
 *     in the hall: only its last few metres come down over the corner.
 * }
 */
export function buildOverhead({ material, random, sockets }) {
  const {
    body, glass, routes, between, pick, shuffled, tinted, cable, tubing, mix, show, draw, ties, knot, tieAll, yPiece, box, plug, pipe,
  } = parts(random);
  for (const p of PIPES) pipe(p);

  // A bundle: cables that share a way. Returns them as strands { spec, holds }, not drawn yet, so they can lead on somewhere
  // else. uneven: how differently the cables in it hang.
  const bundle = (specs, by, { sag, tie, uneven = 0.25 }) => {
    const { slots, size } = pack(specs.map((s) => s.radius)), strands = specs.map((spec) => ({ spec, holds: [] }));
    const order = slots.map((_, i) => i).sort((a, b) => slots[a][0] - slots[b][0]), loose = specs.map(() => between(1 - uneven, 1 + uneven));
    const middle = by.map(([what, x, y, z]) => (what === 'wall' ? [x, y, z] : what === 'up' ? [x, ROOM.height - 0.14, y]
      : what === 'lay' ? [x, TOP + 0.02, y] : what === 'hook' ? [x, UNDER - HOOK - size, beam(y)] : [x, TOP + 0.02, beam(y)]));
    const here = () => strands.map(({ holds }) => [holds, holds.length - 1]);
    let turn = 0;
    const round = (at, way, slack) => { // pressed together in a round bundle
      const [side, up] = frame(way), c = Math.cos(turn), s = Math.sin(turn);
      strands.forEach(({ holds }, i) => {
        const [a, b] = slots[i], off = add(side.map((v) => v * (a * c - b * s)), up, a * s + b * c);
        holds.push({ at: add(at, off), press: off.map((v) => (v / size) * 0.95), slack: slack(i) });
      });
    };
    const flat = (at, axis, sign, slack) => { // side by side on top of a beam, some on top of others
      const place = [];
      let x = 0;
      for (const i of order) {
        const r = specs[i].radius, stacked = random() < 0.25 && x > 0;
        place[i] = [x + r, stacked ? r * 3 : r];
        x += stacked ? 0 : r * between(2, 5);
      }
      strands.forEach(({ holds }, i) => {
        const point = [at[0], TOP + place[i][1], at[2]];
        point[axis] += (place[i][0] - x / 2) * sign;
        holds.push({ at: point, slack: slack(i) });
      });
    };
    middle.forEach((at, j) => {
      const [what] = by[j], on = middle[j + 1], way = unit(sub(on ?? at, middle[j - 1] ?? at)), level = unit([way[0], 0, way[2]]);
      const lies = what === 'rest' || by[j + 1]?.[0] === 'rest', tied = tie && on && !lies && random() < 0.8; // on the beam: nothing hangs
      const span = on ? Math.hypot(...sub(on, at)) : 1, droop = lies ? 0.01 : slackFor(between(...sag), span);
      // Where it is tied before the next hold; between two ties each cable follows the curve of the whole, more or less
      const line = tied && hang(at, on, droop), n = tied && Math.max(1, Math.round((line.long - 0.5) / (tie[1] * between(0.85, 1.2))));
      const spots = tied ? [0, ...Array.from({ length: n }, (_, k) => (0.3 + ((line.long - 0.6) * (k + 0.5)) / n + between(-0.06, 0.06)) / line.long), 1] : [];
      const follow = (k) => { const more = ((spots[k + 1] - spots[k]) * line.long) / Math.hypot(...sub(line(spots[k + 1]), line(spots[k]))) - 1; return () => more + between(0.0002, 0.003); };
      const slack = tied ? follow(0) : (i) => droop * loose[i] ** 2 * between(0.9, 1.1) + 0.002;
      if (what === 'hook') { round(at, level, slack); knot('hook', here(), level); }
      else if (what === 'up') {
        box([at[0], ROOM.height - 0.07, at[2]], [0.34, 0.14, 0.26]);
        round(at, [0, -1, 0.01], () => 0.001);
        round(add(at, [0, -0.15, 0]), [0, -1, 0.01], slack);
      } else if (what === 'wall') {
        round(at, way, slack);
        body.turned(at, way, [[-0.4, size + 0.03], [0.03, size + 0.03], [0.03, size + 0.01], [-0.05, size + 0.01]], { ...DARK, sides: 14 });
      } else flat(at, what === 'lay' ? 2 : 0, Math.sign(frame(level)[0][what === 'lay' ? 2 : 0]) || 1, slack);
      for (let k = 1; k < spots.length - 1; k++) {
        const f = spots[k], dir = unit(sub(line(Math.min(1, f + 0.02)), line(Math.max(0, f - 0.02))));
        turn += between(-0.1, 0.5);
        round(line(f), dir, follow(k));
        knot(tie[0], here(), dir);
      }
    });
    return strands;
  };

  // ---- The runs
  const tray = [], trunk = [], others = RUNS.reduce((sum, r) => sum + r.n + (r.tubes ?? 0), 0);
  for (const { to, fill, n, tubes, by, ...how } of RUNS) {
    const more = fill ? Math.max(0, sockets.length + SPARE - others) : 0; // enough for every socket
    (to === 'tray' ? tray : trunk).push(...bundle(mix(n + more, tubes), by, how));
  }

  // ---- The tray: they come in over the side and lie in layers
  {
    const { x, y, width, rail, from, to, rung } = TRAY, lanes = 11, lane = shuffled(Array.from({ length: lanes }, (_, i) => i));
    tray.sort((a, b) => b.holds.at(-1).at[2] - a.holds.at(-1).at[2]);
    tray.forEach((strand, i) => {
      const { holds, spec: { radius: r } } = strand, last = holds.at(-1), gap = last.at[0] - x, level = Math.floor(i / lanes), drift = between(0, 7);
      const across = ((lane[i % lanes] + 0.5) / lanes - 0.5) * (width - 0.05), press = [0, level ? 0.5 : -0.75, 0];
      const at = (z) => [x + across + 0.03 * Math.sin(z * 0.55 + drift), y + r + level * 0.021, z];
      let z = Math.min(from, last.at[2] - Math.max(0.5, Math.abs(gap) * 0.8));
      last.slack = 0.03;
      if (Math.abs(gap) > 0.6) holds.push({ at: [x + Math.sign(gap) * (width / 2 + 0.01), y + rail + r + 0.01, z + 0.35], slack: 0.02 });
      for (; z > to + 0.3; z -= between(0.9, 1.5)) holds.push({ at: at(z), slack: 0.0015, press });
      holds.push({ at: at(to), slack: 0.05, press });
      trunk.push(strand);
    });
    for (const side of [-1, 1]) for (let z = from; z > to; z -= 0.4) {
      const l = Math.min(0.4, z - to);
      body.block([x + side * width / 2, y + rail / 2 - 0.015, z - l / 2], [0.012, rail, l], DARK);
    }
    for (let z = from - 0.1; z > to; z -= rung) body.block([x, y - 0.012, z], [width, 0.016, 0.028], DARK);
    for (const z of GRID.across) if (z < from && z > to) {
      body.block([x, y - 0.045, z], [width + 0.16, 0.041, 0.041], STEEL);
      for (const side of [-1, 1]) body.rod([x + side * (width / 2 + 0.05), y - 0.08, z], [x + side * (width / 2 + 0.05), UNDER, z], 0.005, STEEL);
    }
  }

  // ---- The trunk over the corner. It parts into a few smaller bundles, each tied once more, and those into single cables:
  // one to each socket, and the rest down behind something there.
  {
    const { slots, size } = pack(trunk.map((s) => s.spec.radius)), ways = TRUNK.map((at, i) => unit(sub(TRUNK[i + 1] ?? at, TRUNK[i - 1] ?? at)));
    ways[0] = unit([-0.6, -0.25, -0.75]);
    // Neighbouring sockets share a bundle: sorted around the corner, from the back wall to the left one
    const around = ({ at }) => Math.atan2(at.z - CORNER.z, at.x - CORNER.x), sorted = [...sockets].sort((a, b) => around(a) - around(b));
    const groups = Array.from({ length: Math.min(5, Math.max(2, Math.round(sockets.length / 4))) }, () => []);
    sorted.forEach((socket, i) => groups[Math.floor((i * groups.length) / sorted.length)].push({ socket }));
    // Thin ones first: they can take the bends
    const queue = trunk.map((strand, i) => ({ ...strand, slot: slots[i], sort: random() + (strand.spec.radius > 0.014 ? 1 : 0) })).sort((a, b) => a.sort - b.sort);
    queue.slice(sockets.length).forEach((_, i) => { const g = groups[i % groups.length]; g.push({ socket: pick(g).socket, spare: true }); });
    const plugged = groups.flat().sort((a, b) => !!a.spare - !!b.spare);
    queue.forEach((strand, i) => Object.assign(plugged[i], strand));
    const gathered = [[], []];
    for (const group of groups) {
      const middle = [0, 1, 2].map((c) => group.reduce((sum, { socket }) => sum + socket.at.getComponent(c), 0) / group.length);
      const far = Math.hypot(middle[0] - TRUNK[3][0], middle[2] - TRUNK[3][2]), leaves = far > 1.3 ? 1 : far > 1 ? 2 : 3; // which of TRUNK it parts at: early, so it goes round the tallest sets
      const own = pack(group.map((s) => s.spec.radius)), line = hang(TRUNK[leaves], add(middle, [0, 0.35, 0]), 0.05), spots = [0.3, 0.55], tiedAt = [[], []];
      for (const strand of group) {
        const { holds, spec: { radius: r }, slot, socket, spare } = strand, mine = own.slots[group.indexOf(strand)];
        const tied = (at, way, [a, b], turn, whole, slack) => {
          const [side, up] = frame(way), c = Math.cos(turn), s = Math.sin(turn), off = add(side.map((v) => v * (a * c - b * s)), up, a * s + b * c);
          holds.push({ at: add(at, off), press: off.map((v) => v / whole), slack });
        };
        holds.at(-1).slack = between(0.02, 0.05);
        for (let k = 0; k <= leaves; k++) {
          tied(TRUNK[k], ways[k], slot, k / 2, size, between(0.006, 0.02));
          gathered[k]?.push([holds, holds.length - 1]);
        }
        spots.forEach((t, k) => {
          tied(line(t), unit(sub(line(t + 0.05), line(t - 0.05))), mine, k, own.size, k ? between(0.02, 0.14) : between(0.002, 0.012));
          tiedAt[k].push([holds, holds.length - 1]);
        });
        const at = socket.at.toArray(), out = unit(socket.out.toArray());
        if (spare) { // in behind it: down along the nearer wall, or into the corner
          const u = at[0] - CORNER.x, v = at[2] - CORNER.z, by = r + between(0.03, 0.1);
          const back = u < v / 2 ? [CORNER.x + by, at[1], at[2]] : v < u / 2 ? [at[0], at[1], CORNER.z + by] : add(at, [-u, 0, -v], between(0.12, 0.3));
          holds.push({ at: add(back, [between(-0.02, 0.1), 0.3, between(-0.02, 0.1)]), firm: 0.2, slack: 0.01 }, { at: add(back, [0, -0.5, 0]), firm: 1 });
        } else {
          holds.push({ at: add(at, out, 0.16), firm: 0.25, slack: 0.002 }, { at: add(at, out, 0.05), firm: 1, slack: 0 }, { at: add(at, out, 0.02), firm: 1 });
          const rings = [[-0.01, 0.0001], [-0.01, 0.006], [0.028, 0.006], [0.032, 0.003], [0.055, 0.0015], [0.056, -r * 0.1]];
          body.turned(at, out, rings.map(([d, over]) => [d, r + over]), { color: tinted(random() < 0.3 ? 'grey' : 'black'), shine: 0.3 });
        }
        draw({ spec: strand.spec, holds, kind: 'trunk', low: true });
      }
      spots.forEach((t, k) => knot(k ? 'zip' : 'tape', tiedAt[k], unit(sub(line(t + 0.05), line(t - 0.05)))));
    }
    // Two ribbed hoses out of the vent pipe, and strays that never joined the others
    const near = (y, x, z) => [CORNER.x + x, y, CORNER.z + z];
    HOSES.forEach(([z, radius], i) => {
      const from = [PIPES[0].path[0][0] + PIPES[0].radius - 0.05, PIPES[0].path[0][1] + 0.1, z], side = i ? 0.26 : -0.24;
      body.turned(from, [1, 0, 0], [[-0.05, radius + 0.03], [0.08, radius + 0.03], [0.1, radius + 0.005], [0.13, radius + 0.005]], { color: COLORS.dark[0], shine: 0.3, sides: 14 });
      draw({ low: true, kind: 'conduit', spec: { what: 'ribbed', kind: KIND.ribbed + 0.024, radius, color: COLORS.dark[i], shine: 0.35, sides: 12 }, holds: [
        { at: from, firm: 1, slack: 0 }, { at: add(from, [0.25, 0, 0]), firm: 0.8, slack: 0.12 }, { at: add(TRUNK[1], [side * 0.5, 0.1, -side]), slack: 0.02 },
        { at: add(TRUNK[3], [side * 0.7, 0.2, -side]), slack: 0.03 }, { at: near(3.2, ...(i ? [1.75, 0.2] : [0.22, 1.9])) }, { at: near(1.5, ...(i ? [1.6, 0.1] : [0.1, 1.6])) }, // along the walls, beside the pile
      ] });
    });
    // Strays come from the front, so they go into something on top, the nearest across for someone who faces the corner; else they
    // would hang in front of the screens
    const tops = sockets.filter(({ out }) => out.y > 0.7);
    for (const [x, n] of STRAYS) {
      const spec = cable('thin'), z = beam(n), across = ({ at }) => Math.abs(at.x - at.z - x + z), { at } = tops.reduce((a, b) => (across(b) < across(a) ? b : a));
      const end = [at.x + between(-0.12, 0.08), at.y, at.z - between(0.02, 0.08)];
      draw({ spec, low: true, kind: 'trunk', holds: [
        { at: [x + 1.2, TOP + spec.radius, z], slack: 0.01 }, { at: [x, TOP + spec.radius, z], slack: between(0.05, 0.2) }, { at: add(end, [0, 0.16, 0]), firm: 0.3, slack: 0.01 }, { at: end, firm: 1 },
      ] });
    }
    knot('velcro', gathered[0], ways[0]);
    knot('tape', gathered[1], ways[1]);
    // It hangs from the last beam in two loops of strap
    for (const d of [-0.12, 0.16]) {
      const at = add(TRUNK[0], ways[0], d), R = size + 0.006, way = unit([ways[0][0], 0, ways[0][2]]), [side] = frame(way);
      const loop = Array.from({ length: 13 }, (_, k) => add(add(at, side, Math.cos((k / 12) * Math.PI) * R), [0, -Math.sin((k / 12) * Math.PI) * R, 0]));
      const end = (s) => [at[0] + side[0] * 0.03 * s, UNDER, beam(-4) + d * 0.5];
      body.tube(raw([end(1), ...loop, end(-1)]), { radius: 0.02, flat: [0.022, 0.0015], color: COLORS.black[1], shine: 0.1, side: way });
    }
  }

  // ---- Clipped along the left and the back wall, then down behind the pile. on(distance, height, off the wall)
  const wallRun = ({ y, from, n }, end, on) => {
    const strands = Array.from({ length: n }, (_, i) => ({ spec: cable('thin'), holds: [], kind: 'wall', low: true, row: y - i * 0.028 })), low = y - (n - 1) * 0.028;
    const way = unit(sub(on(1, y, 0), on(0, y, 0))), out = unit(sub(on(0, y, 1), on(0, y, 0))), tilt = [way, [0, 1, 0], out];
    body.block(on(from + 0.14, (y + low) / 2, 0.05), [0.3, 0.2, 0.12], { color: COLORS.dark[1], tilt });
    let last;
    for (let d = from; d > end; d -= WALLS.clip * between(0.9, 1.1)) {
      last = d;
      for (const { spec, holds, row } of strands) holds.push({ at: on(d, row, spec.radius + 0.006), slack: between(0.0002, 0.0018), firm: 0.6 });
      body.block(on(d, (y + low) / 2, 0.012), [0.016, y - low + 0.05, 0.024], { ...STEEL, tilt });
    }
    for (const strand of strands) {
      const { spec: { radius: r }, holds } = strand;
      holds.push({ at: on(last + between(-0.12, 0.03), 0.02, r + 0.02), firm: 1 });
      draw(strand);
    }
  };
  wallRun(WALLS.left, CORNER.z + 1.6, (d, y, off) => [CORNER.x + off, y, d]);
  wallRun(WALLS.back, CORNER.x + 1.8, (d, y, off) => [d, y, CORNER.z + off]);

  // ---- The rest: slack, single cables, loose ends, coils
  const away = () => pick([-1, 1]) * between(0.7, 1.6); // how far along the beam its hidden end lies
  const sling = (specs, x0, b0, x1, b1, how, kind) => {
    let hung = 0;
    for (const s of bundle(specs, [['rest', x0 + away(), b0], ['over', x0, b0], ['over', x1, b1], ['rest', x1 + away(), b1]], how)) {
      if (!inLight(s.holds) && draw({ ...s, kind: s.spec.what === 'tube' ? 'tube' : kind })) hung++;
    }
    return hung;
  };
  for (const [x0, b0, x1, b1, sag, n, tubes = random() < 0.2 ? 1 : 0] of SLUNG) {
    const tie = random() < 0.4 && !tubes && [pick(['zip', 'tape', 'velcro']), 1.3];
    sling(mix(n, tubes, sag > 1.6 ? 2 : 0), x0, b0, x1, b1, { sag: [sag * 0.9, sag * 1.1], uneven: 0.16, tie }, 'slung');
  }
  const within = (v, most) => Math.max(-most, Math.min(most, v));
  for (let i = 0, tries = 0; i < SINGLE && tries < SINGLE * 3; tries++) {
    const x = between(-11, 11), b = Math.round(between(-4, 4));
    i += sling([random() < 0.12 ? tubing() : cable('thin')], x, b, within(x + between(-4, 4), 11.5), within(b + pick([-2, -1, 1, 2]), 4), { sag: [0.25, 1.4] });
  }
  for (let i = 0; i < LOOSE; i++) {
    const b = Math.round(between(-4, 4)), x = between(-10.5, 10.5), side = pick([-1, 1]), spec = cable('thin'), z = beam(b) + side * 0.13;
    const line = draw({ spec, kind: 'loose', holds: [
      { at: [x + away(), TOP + spec.radius, beam(b)], slack: 0.01 }, { at: [x, TOP + spec.radius, beam(b)], slack: 0.02 },
      { at: [x + between(-0.03, 0.03), UNDER - 0.05, z], firm: 0.05, slack: 0.001 },
      { at: [x + between(-0.12, 0.12), UNDER - between(0.3, 1.5), z + side * between(-0.03, 0.12)], firm: 0.02 },
    ] });
    if (line) plug(line);
  }
  for (const [x, b, r, turns, tube] of COILS) {
    const spec = { ...(tube ? { ...tubing(LIQUIDS[2]), radius: 0.0065 } : cable('thin')), fine: 0.002 }, side = pick([-1, 1]), top = [x, UNDER - 0.1, beam(b) + side * 0.14], face = between(-0.5, 0.5), seed = between(0, 9);
    const u = [Math.cos(face), 0, Math.sin(face)], v = [-u[2], 0, u[0]], thick = Math.sqrt(turns) * spec.radius;
    const wave = (a, k) => Math.sin(a * 0.39 + k) * 0.6 + Math.sin(a * 0.93 + k * 2) * 0.4, points = [], press = [];
    for (let a = 0; a <= turns * Math.PI * 2; a += Math.PI / 9) { // tight together where it hangs, looser below
      const low = (1 - Math.cos(a)) / 2, R = r * (1 + 0.11 * wave(a, seed) * low), across = wave(a, seed + 3) * thick * (0.8 + 2.4 * low);
      points.push(...add(add(add(top, u, Math.sin(a) * R * 0.94), v, across), [0, -2.16 * R * low + wave(a, seed + 5) * thick * 0.7, 0]));
      press.push(...add(v.map((c) => c * Math.sign(across) * 0.45), [0, -Math.cos(a) * 0.3, 0]));
    }
    show({ points: Float64Array.from(points), press }, spec, 'loose');
    draw({ spec, kind: 'loose', holds: [
      { at: [x + away(), TOP + spec.radius, beam(b)], slack: 0.01 }, { at: [x, TOP + spec.radius, beam(b)], slack: 0.03 },
      { at: [x, UNDER, top[2]], firm: 0.1 }, { at: top, firm: 1 },
    ] });
    ties.velcro(top, u, thick * 1.35 + 0.002);
    const at = add(add(top, u, r * 0.94), [0, -r * 1.08, 0]), wrap = []; // a few turns of its own end around one side
    for (let a = 0; a < 4 * 6.3; a += 0.8) wrap.push(add(add(add(at, u, Math.cos(a) * thick * 1.9), v, Math.sin(a) * thick * 1.9), [0, 0.35 * spec.radius * (a - 12), 0]));
    if (!tube) body.tube(raw(wrap), { ...spec, sides: 5 });
    body.rod(add(top, [0, thick + 0.004, 0]), [x, UNDER, beam(b) + side * 0.09], 0.004, STEEL);
  }

  // Clear tubing with a drip chamber, parting in two below it
  {
    const [x, b] = DRIP, z = beam(b) + 0.3, spec = tubing(LIQUIDS[4]), r = spec.radius = 0.008, high = 7.3, y = [x - 0.06, 6.45, z + 0.02], fork = (s) => add(y, [s * 0.026, -0.045, 0]);
    draw({ spec, holds: [
      { at: [x + 1.4, TOP + r, beam(b)], slack: 0.01 }, { at: [x + 0.35, TOP + r, beam(b)], slack: 0.05 }, { at: [x, high + 0.25, z], slack: 0, firm: 0.25 },
      { at: [x, high, z], firm: 1, slack: 0 }, { at: [x, high - 0.13, z], firm: 1, slack: 0.003 }, { at: add(y, [0, 0.05, 0]), firm: 1, slack: 0 }, { at: y, firm: 1 },
    ] });
    draw({ spec: { ...spec, open: 0.3 }, holds: [{ at: y, firm: 1, slack: 0 }, { at: fork(-1), firm: 1, slack: 0.22 }, { at: [x - 1.3, TOP + r, beam(b)], slack: 0.01 }, { at: [x - 2.2, TOP + r, beam(b)] }] });
    draw({ spec: { ...spec, open: 0.7 }, holds: [{ at: y, firm: 1, slack: 0 }, { at: fork(1), firm: 1, slack: 0.09 }, { at: [x + 1, TOP + r, beam(b + 1)], slack: 0.01 }, { at: [x + 2, TOP + r, beam(b + 1)] }] });
    yPiece(y, [0, -1, 0], r);
    const chamber = (rings, color, full) => glass.turned([x, high, z], [0, -1, 0], rings, { color, kind: full, shine: 0, open: 0.4, sides: 12 });
    chamber([[0, 0.009], [0.006, 0.017], [0.075, 0.018]], LIQUIDS[0][0], 0);
    chamber([[0.075, 0.018], [0.125, 0.017], [0.14, 0.009]], LIQUIDS[4][0], 2);
    body.band([x, high - 0.004, z], [0, 1, 0], 0.018, 0.012, 0.002, { color: COLORS.pale[3], shine: 0.6 });
    body.rod([x, high + 0.25, z], [x, UNDER, beam(b) + 0.09], 0.003, STEEL);
  }
  // The curled lead: a spring along the path of a hanging cable
  {
    const [a, b] = SPIRAL.map(([x, n]) => [x, UNDER, beam(n) + 0.12]), spec = { ...cable('thin'), what: 'plain', kind: 0, color: COLORS.dark[2], shine: 0.5, radius: 0.0032 }, line = hang(a, b, 0.4), points = [];
    for (let k = 0, n = Math.round(line.long / 0.013) * 7; k <= n; k++) {
      const t = k / n, [side, up] = frame(unit(sub(line(Math.min(1, t + 0.01)), line(Math.max(0, t - 0.01))))), w = 0.012 * Math.min(1, t * 12, (1 - t) * 12), turn = (k / 7) * Math.PI * 2;
      points.push(add(add(line(t), side, Math.cos(turn) * w), up, Math.sin(turn) * w));
    }
    show(raw(points), { ...spec, sides: 4, fine: 0.002 }, 'loose');
  }

  tieAll();

  const creep = { value: 0 }, still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return {
    meshes: [new Mesh(body.build(), material(solid)), new Mesh(glass.build(), material(clear(creep)))],
    update(time, dt) { if (!still) creep.value += dt * 0.012; },
    routes,
  };
}
