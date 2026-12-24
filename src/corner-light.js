import { Vector3 } from 'three';
import { CORNER } from './plan.js';

// Which screens light each point of the pile, and how much of the hall's light gets to it. Worked out once, with rays against
// boxes the size of the things. The screens' colours are only added when drawing, so they can change.

const NEAR = 0.9; // metres: what stands closer than this keeps light away
const CELL = 0.025; // metres: points closer than this share their light
const RAYS = Array.from({ length: 10 }, (_, i) => { // evenly over a half sphere, more straight up
  const a = i * 2.399963, up = Math.sqrt(1 - (i + 0.5) / 10), out = Math.sqrt(1 - up * up);
  return [Math.cos(a) * out, Math.sin(a) * out, up];
});

/** A box as 15 numbers: its middle, its three directions and half its size along them */
export function hull(matrix, [x, y, z, w, h, d]) {
  const at = new Vector3(x, y, z).applyMatrix4(matrix), axes = [0, 1, 2].map((i) => new Vector3().setFromMatrixColumn(matrix, i));
  return Float32Array.of(...at, ...axes.flatMap((a) => [...a]), w / 2 - 0.004, h / 2 - 0.004, d / 2 - 0.004);
}
export const inside = (b, { x, y, z }) => [0, 1, 2].every((i) => Math.abs((x - b[0]) * b[3 + i * 3] + (y - b[1]) * b[4 + i * 3] + (z - b[2]) * b[5 + i * 3]) < b[12 + i]);
/** How far along a ray a box is hit, 0 to 1 of its length; 2 if it isn't, or if the ray starts inside it */
export function hit(b, px, py, pz, dx, dy, dz) {
  let from = 0, to = 1;
  const x = px - b[0], y = py - b[1], z = pz - b[2];
  let within = true;
  for (let i = 0; i < 3; i++) {
    const k = 3 + i * 3, o = x * b[k] + y * b[k + 1] + z * b[k + 2], d = dx * b[k] + dy * b[k + 1] + dz * b[k + 2], half = b[12 + i];
    if (Math.abs(o) > half) within = false;
    if (Math.abs(d) < 1e-7) { if (Math.abs(o) > half) return 2; continue; }
    const s = 1 / d, a = (-half - o) * s, c = (half - o) * s;
    from = Math.max(from, Math.min(a, c)); to = Math.min(to, Math.max(a, c));
    if (from > to) return 2;
  }
  return within ? 2 : from;
}

/**
 * One thing at a time, so the page never waits for it: each step of this finishes one.
 * things: [{ from, to: its part of the vertices, hulls, thin: true if it keeps no light away }]; faces: [{ at, out, right, up, w, h, thing, lights }] the screens.
 * which: 4 screens per vertex, much: how much of each. shut(vertex, open): how much of the hall's light gets there, 0-1.
 */
export function* litBy({ position, normal }, things, faces, { which, much, shut }) {
  const open = new Float32Array(position.length / 3);
  const all = things.flatMap((t, i) => t.thin ? [] : t.hulls.map((b) => ({ b, thing: i, r: Math.hypot(b[12], b[13], b[14]) })));
  // A few points on each screen, a little in front of the glass, so its own frame catches light
  const samples = faces.map(({ at, out, right, up, w, h }) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [0, 1, 2].map((c) => at.getComponent(c) + out.getComponent(c) * 0.035 + right.getComponent(c) * w * i * 0.33 + up.getComponent(c) * h * j * 0.33))));
  const best = [0, 0, 0, 0], from = [0, 0, 0, 0];
  for (const [t, thing] of things.entries()) {
    const known = new Map(); // points close together that face the same way share their light: a knob has hundreds
    const mid = thing.hulls.reduce((s, b) => [s[0] + b[0], s[1] + b[1], s[2] + b[2]], [0, 0, 0]).map((v) => v / thing.hulls.length);
    const size = Math.max(...thing.hulls.map((b) => Math.hypot(b[0] - mid[0], b[1] - mid[1], b[2] - mid[2]) + Math.hypot(b[12], b[13], b[14])));
    const close = all.filter(({ b, thing: other, r }) => other !== t && Math.hypot(b[0] - mid[0], b[1] - mid[1], b[2] - mid[2]) < size + r + NEAR).map(({ b }) => b);
    // What can stand between this thing and each screen
    const between = faces.map((face) => {
      const dx = face.at.x - mid[0], dy = face.at.y - mid[1], dz = face.at.z - mid[2], long = dx * dx + dy * dy + dz * dz || 1;
      return all.filter(({ b, thing: other, r }) => {
        if (other === t || other === face.thing) return false;
        const s = Math.min(1, Math.max(0, ((b[0] - mid[0]) * dx + (b[1] - mid[1]) * dy + (b[2] - mid[2]) * dz) / long));
        return Math.hypot(b[0] - mid[0] - dx * s, b[1] - mid[1] - dy * s, b[2] - mid[2] - dz * s) < r + size;
      }).map(({ b }) => b);
    });
    for (let i = thing.from; i < thing.to; i++) {
      const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
      let key = 0;
      for (let c = 0; c < 3; c++) key = (key * 256 + Math.round((position[i * 3 + c] + 20) / CELL) % 256) * 4 + Math.round(normal[i * 3 + c] * 1.45) + 1;
      const same = known.get(key);
      if (same !== undefined) {
        for (let c = i * 4, d = same * 4; c < i * 4 + 4; c++, d++) { which[c] = which[d]; much[c] = much[d]; }
        shut(i, open[i] = open[same]);
        continue;
      }
      known.set(key, i);
      const px = position[i * 3] + nx * 0.012, py = position[i * 3 + 1] + ny * 0.012, pz = position[i * 3 + 2] + nz * 0.012;
      // The hall's light
      const flat = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [1, 0, 0], long = 1 / Math.hypot(...flat), ax = flat[0] * long, az = flat[2] * long;
      const bx = ny * az, by = nz * ax - nx * az, bz = -ny * ax;
      let clear = 0;
      for (const [u, v, w] of RAYS) {
        const dx = (ax * u + bx * v + nx * w) * NEAR, dy = (by * v + ny * w) * NEAR, dz = (az * u + bz * v + nz * w) * NEAR;
        let first = 1;
        for (const b of close) { const s = hit(b, px, py, pz, dx, dy, dz); if (s < first) first = s; }
        if (dy < 0) first = Math.min(first, 0.35 + 0.65 * Math.max(0, -py / dy));
        if (px + dx < CORNER.x) first = Math.min(first, 0.3 + 0.7 * Math.max(0, (CORNER.x - px) / dx));
        if (pz + dz < CORNER.z) first = Math.min(first, 0.3 + 0.7 * Math.max(0, (CORNER.z - pz) / dz));
        clear += Math.min(1, first);
      }
      shut(i, open[i] = clear / RAYS.length);
      // The screens' light
      best.fill(0);
      for (let s = 0; s < faces.length; s++) {
        const { at, out, w, h, lights } = faces[s];
        if (!lights) continue;
        const dx = at.x - px, dy = at.y - py, dz = at.z - pz, r2 = dx * dx + dy * dy + dz * dz, area = w * h;
        if (r2 > 16 || area / r2 < 0.003) continue;
        const big = r2 < 4 * area, points = samples[s];
        let sum = 0;
        for (let q = big ? 0 : 4; q < (big ? 9 : 5); q++) {
          const p = points[q], x = p[0] - px, y = p[1] - py, z = p[2] - pz, d2 = x * x + y * y + z * z;
          const here = nx * x + ny * y + nz * z, there = -(out.x * x + out.y * y + out.z * z);
          if (here <= 0 || there <= 0) continue;
          const part = here * there / (d2 * (d2 + area * 0.06));
          if (part * area < 0.002) continue;
          let free = 1;
          for (const b of between[s]) if (hit(b, px, py, pz, x, y, z) < 0.98) { free = 0; break; }
          sum += part * free;
        }
        sum *= area / (big ? 9 : 1) / Math.PI;
        if (sum <= best[3]) continue;
        let k = 3;
        while (k > 0 && best[k - 1] < sum) { best[k] = best[k - 1]; from[k] = from[k - 1]; k--; }
        best[k] = sum; from[k] = s;
      }
      for (let k = 0; k < 4; k++) if (best[k] > 0) { which[i * 4 + k] = from[k]; much[i * 4 + k] = Math.min(255, Math.sqrt(best[k]) * 255); }
    }
    yield;
  }
}
