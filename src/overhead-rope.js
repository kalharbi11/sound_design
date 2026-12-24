import { GRID, KEEP_CLEAR, ROOM } from './plan.js';

// How a cable hangs. A cable is a list of holds: the places that carry it, and how much slack it has up to the next one.
// Between two holds it takes the shape any hanging line takes (a catenary). Then it is settled: thick cable refuses tight
// bends, beams are solid, and nothing enters the boxes around the lights. Points are [x, y, z].

const ROUNDS = 24; // of settling: an even number
const STIFF = 28; // how much a cable resists bending, per metre of radius
const TIGHTEST = 9; // the tightest bend it takes by itself, in its own radii
const BEAM = { across: 0.1, along: 0.07, deep: 0.24 }; // half widths, and the depth of the lengthways ones, as in src/space.js
const APART = GRID.across[1] - GRID.across[0];

export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a, b) => add(a, b, -1);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Sideways and up for something running along `t`. */
export const frame = (t) => {
  const side = Math.abs(t[1]) > 0.999 ? [1, 0, 0] : unit(cross(t, [0, 1, 0]));
  return [side, cross(side, t)];
};

/** A line hanging from a to b, `slack` longer than the straight way. Returns at(0..1), evenly spread along it, with at.long, its length. */
export function hang(a, b, slack = 0.01) {
  const d = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), 0.01), h = b[1] - a[1];
  const length = Math.hypot(d, h) * (1 + Math.max(slack, 1e-4));
  const want = Math.sqrt(length * length - h * h) / d; // sinh(u) / u
  let u = want < 3 ? Math.sqrt(6 * (want - 1)) : Math.log(2 * want) + Math.log(Math.log(2 * want));
  for (let i = 0; i < 7; i++) u -= (Math.sinh(u) - want * u) / (Math.cosh(u) - want);
  const c = d / (2 * u), low = d / 2 - c * Math.atanh(h / length), start = Math.sinh(low / c), top = Math.cosh(low / c);
  const at = (t) => {
    const x = low + c * Math.asinh((t * length) / c - start), s = x / d;
    return [a[0] + (b[0] - a[0]) * s, a[1] + c * (Math.cosh((x - low) / c) - top), a[2] + (b[2] - a[2]) * s];
  };
  at.long = length;
  return at;
}

// Moves point k out of the walls, the beams and the boxes around the lights
const LOW = Math.min(...KEEP_CLEAR.map((c) => c[4])) - 0.1;
function keepOut(p, k, r) {
  const wall = ROOM.width / 2 - r;
  if (Math.abs(p[k]) > wall) p[k] = Math.sign(p[k]) * wall;
  if (p[k + 2] < r - ROOM.depth / 2) p[k + 2] = r - ROOM.depth / 2;
  const x = p[k], y = p[k + 1], z = p[k + 2];
  if (y < LOW) return;
  if (y > GRID.bottom - r && y < GRID.top + r) {
    const last = GRID.across.length - 1, near = Math.round((z - GRID.across[0]) / APART);
    let off = z - GRID.across[near < 0 ? 0 : near > last ? last : near], into = BEAM.across + r - Math.abs(off);
    if (into > 0) {
      const up = GRID.top + r - y, down = y - GRID.bottom + r;
      if (up < into || up < 0.06) p[k + 1] += up;
      else if (down < into) p[k + 1] -= down;
      else p[k + 2] += off < 0 ? -into : into;
    }
    if (y > GRID.top - BEAM.deep - r) for (let i = 0; i < GRID.along.length; i++) {
      off = x - GRID.along[i]; into = BEAM.along + r - Math.abs(off);
      if (into <= 0) continue;
      const up = GRID.top + r - y, down = y - GRID.top + BEAM.deep + r;
      if (up < into || up < 0.06) p[k + 1] += up;
      else if (down < into) p[k + 1] -= down;
      else p[k] += off < 0 ? -into : into;
    }
  }
  for (let i = 0; i < KEEP_CLEAR.length; i++) {
    const c = KEEP_CLEAR[i], dx = c[2] + r + 0.02 - Math.abs(x - c[0]);
    if (dx <= 0) continue;
    const dz = c[3] + r + 0.02 - Math.abs(z - c[1]), dy = y - c[4] + r;
    if (dz <= 0 || dy <= 0) continue;
    if (dy < dx && dy < dz) p[k + 1] -= dy;
    else if (dx < dz) p[k] += x < c[0] ? -dx : dx;
    else p[k + 2] += z < c[1] ? -dz : dz;
  }
}
/** The slack that lets a line of this span hang through by `sag` metres */
export const slackFor = (sag, span) => {
  const q = (4 * sag) / span;
  return q < 0.01 ? (q * q) / 6 : (Math.sqrt(1 + q * q) + Math.asinh(q) / q) / 2 - 1;
};
/** Would a cable on these holds hang into a light's box? */
export const inLight = (holds) => holds.slice(1).some(({ at }, i) => {
  const line = hang(holds[i].at, at, holds[i].slack);
  return blocked([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].flatMap(line));
});
/** Does the cable run through a light's box? */
export const blocked = (p) => {
  for (let k = 0; k < p.length; k += 3) {
    if (p[k + 1] > 6 && KEEP_CLEAR.some(([x, z, w, d, low]) => p[k + 1] > low && Math.abs(p[k] - x) < w && Math.abs(p[k + 2] - z) < d)) return true;
  }
  return false;
};

/**
 * holds: [{ at: [x, y, z], slack, firm, press }]
 *   slack  how much longer than the straight way the cable is up to the next hold (0.02 = 2%)
 *   firm   0 = only where it starts out from, 1 = cannot move at all
 *   press  a direction with a length of 0-1: which way is open, and how closely something presses against the other side
 * wander: metres an old cable strays from the perfect line, from having been coiled up before.
 * Returns { points, press }, both flat lists: x, y, z, x, y, z... and pins, where in them each hold is.
 */
export function settle(holds, radius, { wander = 0, random } = {}) {
  const step = Math.min(0.13, 0.07 + radius * 2), list = [], rest = [], press = [], pins = [], level = [];
  const none = [0, 0, 0];
  holds.forEach((hold, i) => {
    pins.push([list.length, hold.at, hold.firm ?? 0.35]);
    const next = holds[i + 1], from = hold.press ?? none;
    list.push(...hold.at);
    press.push(...from);
    if (!next) return;
    const line = hang(hold.at, next.at, hold.slack), n = Math.max(1, Math.round(line.long / step)), to = next.press ?? none;
    const steep = Math.min(1, (1.5 * Math.hypot(next.at[0] - hold.at[0], next.at[2] - hold.at[2])) / line.long);
    for (let k = 1; k <= n; k++) {
      rest.push(line.long / n);
      level.push(steep);
      if (k === n) break;
      list.push(...line(k / n));
      const away = Math.min(k, n - k) * step, loose = Math.exp(-away * 3); // strands part between two ties
      for (let c = 0; c < 3; c++) press.push((from[c] + (to[c] - from[c]) * k / n) * loose);
    }
  });
  const p = Float64Array.from(list), last = p.length - 3, bend = Math.min(0.5, Math.max(0.12, radius * STIFF));
  // The bend its own weight gives it, which stiffness leaves alone: none where it goes over something or straight down, and
  // never tighter than it can
  const sag = new Float64Array(p.length), held = new Set(pins.map(([k]) => k)), most = (step * step) / (2 * TIGHTEST * radius);
  for (let k = 3; k < last; k += 3) if (!held.has(k)) {
    const x = (p[k - 3] + p[k + 3]) / 2 - p[k], y = (p[k - 2] + p[k + 4]) / 2 - p[k + 1], z = (p[k - 1] + p[k + 5]) / 2 - p[k + 2], s = level[k / 3] * Math.min(1, most / Math.hypot(x, y, z));
    sag[k] = x * s; sag[k + 1] = y * s; sag[k + 2] = z * s;
  }
  for (const [k] of pins) if (k && k < last && p[k - 2] + p[k + 4] > 2 * p[k + 1]) for (let c = k; c < k + 3; c++) sag[c] = (sag[c - 3] + sag[c + 3]) / 2;
  for (let round = 0; round < ROUNDS; round++) {
    for (let k = 3; k < last; k++) p[k] += bend * ((p[k - 3] + p[k + 3]) / 2 - p[k] - sag[k]);
    for (let sweep = 0; sweep < 2; sweep++) for (let k = 0, i = 0; k < last; k += 3, i++) {
      const x = p[k + 3] - p[k], y = p[k + 4] - p[k + 1], z = p[k + 5] - p[k + 2];
      const l = Math.sqrt(x * x + y * y + z * z) || 1e-6, s = (l - rest[i]) / l / 2;
      p[k] += x * s; p[k + 1] += y * s; p[k + 2] += z * s;
      p[k + 3] -= x * s; p[k + 4] -= y * s; p[k + 5] -= z * s;
    }
    for (const [k, at, firm] of pins) for (let c = 0; c < 3; c++) p[k + c] += (at[c] - p[k + c]) * firm;
    if (round % 2) for (let k = 0; k <= last; k += 3) { p[k + 1] -= 0.0015; keepOut(p, k, radius); }
  }
  if (wander) {
    const waves = [2.5, 4, 7].map((f) => [f * (0.8 + random() * 0.4), random() * 7, random() * 7, random() * 7]); // radians a metre
    let s = 0;
    for (let k = 3; k < last; k += 3) {
      s += rest[k / 3];
      const free = 1 - 0.8 * Math.hypot(press[k], press[k + 1], press[k + 2]);
      for (const [f, a, b, c] of waves) {
        p[k] += wander * free * Math.sin(s * f + a);
        p[k + 1] += wander * free * 0.5 * Math.sin(s * f + b);
        p[k + 2] += wander * free * Math.sin(s * f + c);
      }
      keepOut(p, k, radius);
    }
  }
  // Dark where it lies on a beam
  for (let k = 0; k <= last; k += 3) {
    const y = p[k + 1] - radius, near = (list, at) => list.some((b) => Math.abs(b - at) < 0.12);
    if (Math.abs(y - GRID.top) < 0.02 && (near(GRID.across, p[k + 2]) || near(GRID.along, p[k]))) press[k + 1] += 0.7;
  }
  return { points: p, press, pins: pins.map(([k]) => k) };
}

/** Where each cable sits in a round bundle: [[across, up], ...], thickest first, each as close to the middle as fits. */
export function pack(radii) {
  const order = radii.map((r, i) => i).sort((a, b) => radii[b] - radii[a]), placed = [], out = [];
  for (const i of order) {
    const r = radii[i];
    let best = placed.length ? null : [0, 0];
    if (placed.length === 1) best = [placed[0][2] + r, 0];
    const recent = placed.slice(-16);
    for (const [ax, ay, ar] of recent) for (const [bx, by, br] of recent) {
      const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy), ra = ar + r, rb = br + r;
      if (d < 1e-6 || d > ra + rb) continue;
      const m = (ra * ra - rb * rb + d * d) / (2 * d), h = Math.sqrt(Math.max(ra * ra - m * m, 0));
      const x = ax + (dx * m - dy * h) / d, y = ay + (dy * m + dx * h) / d;
      if (best && Math.hypot(x, y) >= Math.hypot(...best)) continue;
      if (placed.every(([px, py, pr]) => Math.hypot(px - x, py - y) > pr + r - 1e-4)) best = [x, y];
    }
    best ??= [placed.length * 0.004, 0];
    placed.push([...best, r]);
    out[i] = best;
  }
  const size = Math.max(...out.map(([x, y], i) => Math.hypot(x, y) + radii[i]));
  return { slots: out, size };
}

/** Point and direction s metres along a settled cable, or at its end. */
export function along(points, s) {
  for (let k = 0; k < points.length - 3; k += 3) {
    const d = [points[k + 3] - points[k], points[k + 4] - points[k + 1], points[k + 5] - points[k + 2]], l = Math.hypot(...d);
    if (s <= l || k === points.length - 6) return { at: add([points[k], points[k + 1], points[k + 2]], d, Math.min(1, s / l)), way: unit(d) };
    s -= l;
  }
}
export const lengthOf = (points) => {
  let sum = 0;
  for (let k = 0; k < points.length - 3; k += 3) sum += Math.hypot(points[k + 3] - points[k], points[k + 4] - points[k + 1], points[k + 5] - points[k + 2]);
  return sum;
};
