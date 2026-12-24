import { Vector3 } from 'three';
import { KIND, sculptor } from './overhead-mesh.js';
import { add, along, blocked, cross, dot, frame, lengthOf, settle, sub, unit } from './overhead-rope.js';
import { GRID, ROOM } from './plan.js';

// The kinds of cable and tubing, and what holds them: ties, hooks, boxes, pipes. src/overhead.js says what goes where.

const LOWEST = 4.1; // no cable in the hall hangs lower than this

// How often, radius from-to, what it is, shine, colours
const CABLES = [
  [8, 0.0055, 0.008, 'plain', 0.4, 'black'],
  [5, 0.009, 0.013, 'plain', 0.25, 'black'],
  [3, 0.014, 0.022, 'plain', 0.15, 'dark'],
  [1.4, 0.026, 0.036, 'plain', 0.2, 'black'],
  [3.6, 0.0055, 0.009, 'plain', 0.35, 'grey'],
  [2, 0.005, 0.0075, 'plain', 0.3, 'pale'],
  [0.9, 0.016, 0.026, 'ribbed', 0.15, 'dark'],
  [0.6, 0.009, 0.012, 'braided', 0.15, 'grey'],
  [0.2, 0.0055, 0.007, 'plain', 0.4, 'dull'],
  [0.35, 0.022, 0.032, 'ribbon', 0.2, 'grey'], // radius is half its width
];
// How much light comes back: red, green, blue
export const COLORS = {
  black: [[0.011, 0.011, 0.012], [0.017, 0.016, 0.016], [0.022, 0.023, 0.025]],
  dark: [[0.03, 0.03, 0.031], [0.042, 0.041, 0.039], [0.026, 0.029, 0.031]],
  grey: [[0.075, 0.075, 0.074], [0.11, 0.108, 0.1], [0.07, 0.08, 0.068]],
  pale: [[0.27, 0.25, 0.21], [0.22, 0.2, 0.15], [0.17, 0.19, 0.16], [0.3, 0.29, 0.27]],
  dull: [[0.085, 0.03, 0.022], [0.03, 0.045, 0.07], [0.09, 0.07, 0.025]],
  plug: [[0.32, 0.32, 0.31]],
};
export const STEEL = { color: [0.1, 0.102, 0.105], shine: 0.2 }, DARK = { color: [0.03, 0.03, 0.031], shine: 0.35 };
// What the clear tubes carry: colour, how full, how milky the tube is
export const LIQUIDS = [
  [[0.1, 0.1, 0.1], 0, 0], [[0.1, 0.1, 0.1], 0, 0], [[0.1, 0.1, 0.1], 0, 0.6], [[0.1, 0.1, 0.1], 0, 0.85],
  [[0.17, 0.15, 0.075], 0.75, 0], [[0.14, 0.17, 0.095], 0.6, 0.1], [[0.2, 0.22, 0.2], 0.85, 0.05],
];
// Ends: [[metres from the end of the cable, radius], ...]
const PLUGS = [
  [[0, 0.0065], [0.012, 0.0065], [0.02, 0.0095], [0.062, 0.0095], [0.064, 0.0085], [0.07, 0.0085], [0.07, 0.007], [0.05, 0.007]], // a microphone cable's
  [[0, 0.006], [0.03, 0.0065], [0.034, 0.0045], [0.034, 0.0031], [0.06, 0.0031], [0.064, 0.001]], // a jack
];

export const raw = (list) => ({ points: Float64Array.from(list.flat()), press: new Float64Array(list.length * 3) });

/** Returns the things to build with. They all end up in `body` (solid) or `glass` (see-through), and cables' paths in `routes`. */
export function parts(random) {
  const body = sculptor(), glass = sculptor(), routes = [];
  const between = (a, b) => a + (b - a) * random();
  const pick = (list) => list[Math.floor(random() * list.length)];
  const shuffled = (list) => list.map((v) => [random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const tinted = (name) => { const k = between(0.8, 1.2); return pick(COLORS[name]).map((c) => c * k); };

  const often = CABLES.reduce((sum, [n]) => sum + n, 0);
  const choose = () => { let at = random() * often; return CABLES.find(([n]) => (at -= n) < 0) ?? CABLES[0]; };
  /** Some cable. size: 'thin' = only the supple kinds, 'thick' = only the heavy ones */
  const cable = (size) => {
    let kind = choose();
    while ((size === 'thin' && (kind[2] > 0.014 || kind[3] === 'ribbon')) || (size === 'thick' && kind[1] < 0.014)) kind = choose();
    const [, from, to, what, shine, color] = kind, wide = between(from, to), ribbon = what === 'ribbon';
    return {
      what, kind: KIND[what] + (what === 'ribbed' ? between(0.012, 0.02) : 0), radius: ribbon ? wide * 0.35 : wide, color: tinted(color), shine: shine * between(0.6, 1.2),
      ...(ribbon && { flat: [wide, 0.0012], twist: between(-0.5, 0.5) }),
    };
  };
  /** Clear tubing. liquid: see LIQUIDS */
  const tubing = (liquid = pick(LIQUIDS)) => ({ what: 'tube', radius: between(0.0055, 0.0095), color: liquid[0], kind: liquid[1], shine: liquid[2], open: random(), sides: 5 });
  const mix = (n, tubes = 0, thick = 0) => [...Array.from({ length: n }, (_, i) => cable(i < thick && 'thick')), ...Array.from({ length: tubes }, () => tubing())];

  const show = (line, spec, kind) => {
    (spec.what === 'tube' ? glass : body).tube(line, spec);
    const p = line.points, points = [];
    for (let k = 0; k < p.length - 3; k += 6) points.push(new Vector3(p[k], p[k + 1], p[k + 2]));
    points.push(new Vector3(...p.slice(-3)));
    if (spec.what === 'tube') for (let s = between(0.8, 3); s < lengthOf(p); s += between(1.5, 4.5)) { // joints and pinch clamps
      const { at, way } = along(p, s), r = spec.radius;
      if (random() < 0.7) body.turned(at, way, [[-0.022, r * 0.9], [-0.02, r + 0.003], [-0.004, r + 0.0025], [0, r + 0.005], [0.004, r + 0.0025], [0.02, r + 0.003], [0.022, r * 0.9]], { color: COLORS.pale[3], shine: 0.6 });
      else { const [side, up] = frame(way); body.block(add(at, up, 0.004), [0.026, 0.016, 0.034], { color: random() < 0.3 ? COLORS.dull[1] : COLORS.pale[3], shine: 0.5, tilt: [side, up, way] }); }
    }
    routes.push({ points, radius: spec.radius, kind: kind ?? { tube: 'tube', ribbed: 'conduit', ribbon: 'ribbon' }[spec.what] ?? 'cable' });
    return line;
  };
  /** Hangs a cable from its holds and draws it. One that would run through a light, or too low, is left out (null). */
  const draw = ({ spec, holds, kind, low }) => {
    const line = settle(holds, spec.radius, { random, wander: spec.radius < 0.01 ? 0.011 : 0.006 }), p = line.points;
    let lowest = Infinity;
    for (let k = 1; k < p.length; k += 3) lowest = Math.min(lowest, p[k]);
    if (blocked(p) || (!low && lowest < LOWEST)) return null;
    hung.set(holds, { line, radius: spec.radius });
    return show(line, spec, kind);
  };
  const hung = new Map(), knots = [];

  /** What keeps a bundle of radius r together at a point */
  const ties = {
    zip: (at, way, r) => {
      const color = random() < 0.25 ? COLORS.pale[3] : COLORS.black[1], [side, up] = frame(way), a = between(0, 6.3);
      const out = add(side.map((c) => c * Math.cos(a)), up, Math.sin(a)), knot = add(at, out, r + 0.003);
      body.band(at, way, r, 0.005, 0.0012, { color, shine: 0.4 });
      body.block(knot, [0.007, 0.007, 0.007], { color, tilt: [out, way, cross(out, way)] });
      body.rod(knot, add(add(knot, out, between(0.02, 0.07)), way, between(-0.02, 0.02)), 0.0014, { color, sides: 4 });
    },
    velcro: (at, way, r) => body.band(at, way, r, 0.02, 0.002, { color: COLORS.black[0], shine: 0 }),
    tape: (at, way, r) => body.band(at, way, r, between(0.04, 0.09), 0.001, { color: tinted(random() < 0.4 ? 'grey' : 'dark'), shine: 0.3 }),
  };
  /** Three tubes meeting at a point; way: where the one goes on, as the other two part */
  const yPiece = (at, way, r) => {
    const [side] = frame(way), color = COLORS.pale[3], arm = [[0, r + 0.0035], [0.024, r + 0.003], [0.026, r]];
    body.turned(at, way, [[-0.03, r], [-0.028, r + 0.003], [0, r + 0.0045], [0.006, 0.001]], { color, shine: 0.6 });
    for (const s of [-1, 1]) body.turned(at, add(way, side, s * 0.6), arm, { color, shine: 0.6 });
  };
  /** A clamp on the beam's underside, a rod, and a hook of flat steel around a bundle of radius r */
  ties.hook = (at, way, r) => {
    const swing = frame(way)[0].map((c) => c * pick([-1, 1])), R = r + 0.004;
    const points = Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI / 2 - (i / 12) * Math.PI * 1.45;
      return add(add(at, swing, -Math.cos(a) * R), [0, Math.sin(a) * R, 0]);
    });
    body.tube(raw(points), { radius: 0.01, flat: [0.012, 0.0015], side: way, ...STEEL });
    body.rod(add(at, [0, R, 0]), [at[0], GRID.bottom, at[2]], 0.004, STEEL);
    body.block([at[0], GRID.bottom - 0.012, at[2]], [0.05, 0.03, 0.05], STEEL);
  };
  /** Puts one of `ties` around these holds: [[a strand's holds, which of them], ...]. They settle a little and it has to fit
   *  them, so tieAll() draws it when all of them hang. */
  const knot = (kind, list, way) => knots.push([kind, list, way]);
  const tieAll = () => {
    for (const [kind, list, way] of knots) {
      const found = list.flatMap(([holds, i]) => {
        const it = hung.get(holds), k = it?.line.pins[i];
        return it ? [{ at: [...it.line.points.slice(k, k + 3)], r: it.radius }] : [];
      });
      if (!found.length) continue;
      const at = [0, 1, 2].map((c) => (Math.min(...found.map((f) => f.at[c] - f.r)) + Math.max(...found.map((f) => f.at[c] + f.r))) / 2);
      const size = Math.max(...found.map((f) => { const d = sub(f.at, at), on = dot(d, way); return Math.sqrt(Math.max(0, dot(d, d) - on * on)) + f.r; }));
      ties[kind](at, way, size + 0.001);
    }
  };
  const box = (at, size) => body.block(at, size, { color: COLORS.dark[1], shine: 0.3 });
  const plug = (line) => {
    const { at, way } = along(line.points, 1e9);
    body.turned(add(at, way, -0.004), way, pick(PLUGS), { color: COLORS.plug[0], shine: 0.6 });
  };

  /** A vent pipe or a conduit through corner points, with collars, straps and what carries it. wall: which wall it runs along. */
  const pipe = ({ radius, tone, collar, wall, path }) => {
    const points = [], bend = radius * 2.2, big = radius > 0.2, sides = big ? 14 : 8, color = [tone, tone, tone * 0.98], shine = big ? 0.12 : 0.3;
    path.forEach((c, i) => {
      if (!i || i === path.length - 1) return points.push(c);
      const back = unit(sub(path[i - 1], c)), on = unit(sub(path[i + 1], c));
      for (let k = 0; k <= 10; k++) points.push(add(add(c, back, bend * (1 - k / 10) ** 2), on, bend * (k / 10) ** 2));
    });
    const dense = [points[0]];
    for (const p of points.slice(1)) {
      const a = dense.at(-1), n = Math.ceil(Math.hypot(...sub(p, a)) / 0.42);
      for (let k = 1; k <= n; k++) dense.push(add(a, sub(p, a), k / n));
    }
    const line = raw(dense), length = lengthOf(line.points), lip = Math.max(0.006, radius * 0.05);
    body.tube(line, { radius, color, shine, kind: big ? KIND.duct : KIND.plain, sides, fine: 0.004 });
    for (let s = collar / 2; s < length; s += collar) {
      const { at, way } = along(line.points, s);
      const rings = [[-0.05, 0], [-0.045, 1], [-0.012, 1], [0, 0.2], [0.012, 1], [0.045, 1], [0.05, 0]];
      body.turned(at, way, rings.map(([d, out]) => [d, radius + lip * out]), { color: color.map((c) => c * 0.55), shine, sides });
    }
    for (let s = collar * 0.9; s < length - 0.3; s += big ? collar * 2 : collar / 2) {
      const { at, way } = along(line.points, s);
      if (Math.abs(way[1]) > 0.1) continue;
      body.band(at, way, radius + 0.002, 0.035, 0.004, { ...DARK, sides });
      if (wall) { // an arm from the wall under it
        const from = wall * ROOM.width / 2, w = Math.abs(from - at[0]) + radius * 0.5;
        body.block([from - wall * w / 2, at[1] - radius - 0.02, at[2]], [w, 0.04, 0.04], DARK);
        body.block([from - wall * 0.01, at[1] - radius - 0.08, at[2]], [0.02, 0.24, 0.1], DARK);
      } else for (const side of [-1, 1]) {
        const p = add(at, frame(way)[0], side * radius);
        body.rod(p, [p[0], ROOM.height, p[2]], 0.006, STEEL);
      }
    }
  };
  return { body, glass, routes, between, pick, shuffled, tinted, cable, tubing, mix, show, draw, ties, knot, tieAll, yPiece, box, plug, pipe };
}
