import { ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RGBAFormat } from 'three';
import { FLOOR, groundUniforms, WALLS } from './ground.js';
import { ROOM } from './plan.js';

// The pictures of the floor and walls that src/ground.js draws from: cracks and holes, soil, moss, shade, damp. They are
// painted once, when the page loads. Everything here is in metres.

// Pixels per metre: fine for cracks, coarse for the soft things
const DETAIL = { floor: [93, 31], walls: [62, 24] };
const REACH = 0.035;  // how far from a crack's middle the picture still knows it
const HOLE = 0.04;    // the same for the edge of a hole

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Smooth random numbers along a line, -1 to 1 */
export function wobble(random) {
  const at = Array.from({ length: 64 }, () => random() * 2 - 1);
  return (t) => {
    const i = Math.floor(t), k = t - i, e = k * k * (3 - 2 * k);
    return at[i & 63] * (1 - e) + at[(i + 1) & 63] * e;
  };
}

/** A picture of a flat surface, width by height metres. */
function sheet(width, height, [fine, coarse]) {
  const W = Math.round(width * fine), H = Math.round(height * fine), cracks = new Uint8Array(W * H);
  const w = Math.round(width * coarse), h = Math.round(height * coarse), soft = new Uint8Array(w * h * 4);
  for (let i = 3; i < soft.length; i += 4) soft[i] = 128;
  const over = (x0, y0, x1, y1, value) => { // the highest of what is there and value(x, y), which is over 0 inside a crack
    for (let j = Math.max(0, Math.floor(y0 * fine)); j <= Math.min(H - 1, y1 * fine); j++) {
      for (let i = Math.max(0, Math.floor(x0 * fine)); i <= Math.min(W - 1, x1 * fine); i++) {
        const v = 128 + 127 * clamp(value((i + 0.5) / fine, (j + 0.5) / fine), -1);
        if (v > cracks[j * W + i]) cracks[j * W + i] = v;
      }
    }
  };
  // Calls each(index, dx, dy) for every coarse pixel within rx and ry of (x, y); dx and dy run from -1 to 1
  const patch = (x, y, rx, ry, each) => {
    for (let j = Math.max(0, Math.floor((y - ry) * coarse)); j <= Math.min(h - 1, (y + ry) * coarse); j++) {
      for (let i = Math.max(0, Math.floor((x - rx) * coarse)); i <= Math.min(w - 1, (x + rx) * coarse); i++) {
        each((j * w + i) * 4, ((i + 0.5) / coarse - x) / rx, ((j + 0.5) / coarse - y) / ry);
      }
    }
  };
  return {
    /** A piece of crack from a to b, half as wide as ha and hb at its ends */
    line(ax, ay, bx, by, ha, hb) {
      const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy + 1e-9, thin = 0.3 / fine ** 2; // `thin` keeps hairlines whole
      over(Math.min(ax, bx) - REACH, Math.min(ay, by) - REACH, Math.max(ax, bx) + REACH, Math.max(ay, by) + REACH, (x, y) => {
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / long), half = ha + (hb - ha) * t;
        return (half * half + thin - (x - ax - dx * t) ** 2 - (y - ay - dy * t) ** 2) / REACH ** 2;
      });
    },
    /** A hole or chip: points around it, in order. It must be convex. */
    hole(points, grow = 0) {
      const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
      let area = 0;
      const sides = points.map(([x, y], i) => {
        const [X, Y] = points[(i + 1) % points.length], l = Math.hypot(X - x, Y - y) || 1;
        area += x * Y - X * y;
        return [x, y, (Y - y) / l, (x - X) / l];
      });
      const turn = Math.sign(area);
      const edge = grow + HOLE;
      over(Math.min(...xs) - edge, Math.min(...ys) - edge, Math.max(...xs) + edge, Math.max(...ys) + edge, (x, y) => {
        let most = -1e9;
        for (const [px, py, nx, ny] of sides) most = Math.max(most, ((x - px) * nx + (y - py) * ny) * turn);
        return (grow - most) / HOLE;
      });
    },
    inCrack: (x, y) => cracks[Math.floor(y * fine) * W + Math.floor(x * fine)] > 128,
    /** A soft round patch. layer 0: soil, 1: moss, 2: shade. `tall` stretches it. */
    dab: (x, y, r, layer, amount, tall = 1) => patch(x, y, r, r * tall, (at, dx, dy) => {
      const near = clamp(amount * Math.max(0, 1 - dx * dx - dy * dy) ** 2), i = at + layer;
      // Soil and moss pile up. Shade does so only a little, or a clump of grass would stand on black.
      soft[i] = layer < 2 ? soft[i] + (255 - soft[i]) * near : Math.max(soft[i], 255 * near) + (255 - soft[i]) * near * 0.12;
    }),
    /** Damp (towards 0) or dust and salts (towards 1) */
    tone: (x, y, r, towards, amount, tall = 1) => patch(x, y, r, r * tall, (at, dx, dy) => {
      soft[at + 3] += (towards * 255 - soft[at + 3]) * amount * Math.max(0, 1 - dx * dx - dy * dy) ** 2;
    }),
    /** The shade under something that stands here, fading out over `reach` metres around it */
    stand(x, y, width, depth, turn, amount, reach = 0.35) {
      const c = Math.cos(turn), s = Math.sin(turn), r = Math.hypot(width, depth) / 2 + reach;
      patch(x, y, r, r, (at, dx, dy) => {
        const u = Math.abs((dx * c - dy * s) * r) - width / 2, v = Math.abs((dx * s + dy * c) * r) - depth / 2;
        const away = Math.hypot(Math.max(u, 0), Math.max(v, 0)) / reach;
        if (away < 1) soft[at + 2] = Math.max(soft[at + 2], 255 * amount * (1 - away) ** 2);
      });
    },
    soilAt: (x, y) => soft[(Math.floor(y * coarse) * w + Math.floor(x * coarse)) * 4] / 255,
    textures(renderer) {
      const finish = (t, format, sharp) => {
        t.format = format;
        t.wrapS = t.wrapT = ClampToEdgeWrapping;
        t.magFilter = LinearFilter;
        t.minFilter = LinearMipmapLinearFilter;
        t.anisotropy = Math.min(sharp, renderer.capabilities.getMaxAnisotropy());
        t.unpackAlignment = 1;
        t.needsUpdate = true;
        return t;
      };
      // Smaller copies that lean towards the crack, so it doesn't vanish as soon as it is thinner than a pixel
      const levels = [{ data: cracks, width: W, height: H }];
      for (let last = levels[0]; last.width > 1 || last.height > 1; levels.push(last)) {
        const { data, width: lw, height: lh } = last, nw = Math.max(1, lw >> 1), nh = Math.max(1, lh >> 1), next = new Uint8Array(nw * nh);
        for (let j = 0; j < nh; j++) {
          for (let i = 0; i < nw; i++) {
            const o = Math.min(lh - 1, j * 2) * lw + i * 2, right = lw > 1 ? 1 : 0, down = lh > 1 ? lw : 0;
            const a = data[o], b = data[o + right], c = data[o + down], d = data[o + right + down];
            if (a | b | c | d) next[j * nw + i] = (a + b + c + d) * 0.1 + Math.max(a, b, c, d) * 0.6;
          }
        }
        last = { data: next, width: nw, height: nh };
      }
      const lines = finish(new DataTexture(cracks, W, H), RedFormat, 8);
      lines.mipmaps = levels;
      const patches = finish(new DataTexture(soft, w, h), RGBAFormat, 4);
      patches.generateMipmaps = true;
      return [lines, patches];
    },
  };
}

/** The floor in the hall's own x and z, and the walls by name: { left, right, far, start }, each along (metres from its left end in x or z) and up. */
export function paintedGround(random) {
  const floor = sheet(FLOOR.width, FLOOR.depth, DETAIL.floor), walls = sheet(WALLS.width, WALLS.height * WALLS.rows, DETAIL.walls);
  const shifted = (s, dx, dy) => ({
    line: (ax, ay, bx, by, ha, hb) => s.line(ax - dx, ay - dy, bx - dx, by - dy, ha, hb),
    hole: (points, grow) => s.hole(points.map(([x, y]) => [x - dx, y - dy]), grow),
    inCrack: (x, y) => s.inCrack(x - dx, y - dy),
    dab: (x, y, ...rest) => s.dab(x - dx, y - dy, ...rest),
    tone: (x, y, ...rest) => s.tone(x - dx, y - dy, ...rest),
    stand: (x, y, ...rest) => s.stand(x - dx, y - dy, ...rest),
    soilAt: (x, y) => s.soilAt(x - dx, y - dy),
  });
  const between = (a, b) => a + (b - a) * random();
  /**
   * A crack that wanders from (x, y) and branches, thinner towards its end. It stops at another crack or where stop(x, y)
   * says so. Returns the points along it: [x, y, half width].
   */
  const crack = (on, x, y, heading, { width = 0.004, length = 2, branches = 0.7, wander = 1, stop = () => false }) => {
    const bend = wobble(random), thick = wobble(random), step = 0.05, trail = [[x, y, width]], young = [];
    let kink = 0, half = width * 0.4;
    for (let s = step; s < length; s += step) {
      if (random() < step / 0.3) kink = between(-0.5, 0.5) * wander;
      const way = heading + kink + bend(s * 1.7) * 0.45 * wander;
      const nx = x + Math.cos(way) * step, ny = y + Math.sin(way) * step;
      if (stop(nx, ny)) break;
      const thin = width * (1 - s / length) ** 0.6 * (0.75 + 0.6 * thick(s * 5)) * Math.min(1, 0.4 + s * 3);
      const meets = s > 0.2 && on.inCrack(nx + Math.cos(way) * 0.03, ny + Math.sin(way) * 0.03);
      on.line(x, y, nx, ny, half, thin);
      [x, y, half] = [nx, ny, thin];
      trail.push([x, y, half]);
      if (meets) break;
      if (random() < branches * step && s < length * 0.75) young.push([x, y, way + between(0.5, 1.15) * (random() < 0.5 ? -1 : 1), thin, (length - s) * between(0.3, 0.7)]);
    }
    for (const [bx, by, way, w, l] of young) trail.push(...crack(on, bx, by, way, { width: w * 0.7, length: l, branches: branches * 0.6, wander, stop }));
    return trail;
  };
  return {
    floor: shifted(floor, FLOOR.x, FLOOR.z),
    left: shifted(walls, -ROOM.depth / 2, 0),
    right: shifted(walls, -ROOM.depth / 2, -WALLS.height),
    far: shifted(walls, -ROOM.width / 2, -WALLS.height * 2),
    start: shifted(walls, -ROOM.width / 2, -WALLS.height * 3),
    crack,
    finish(renderer) {
      [groundUniforms.uFloorCracks.value, groundUniforms.uFloorSoft.value] = floor.textures(renderer);
      [groundUniforms.uWallCracks.value, groundUniforms.uWallSoft.value] = walls.textures(renderer);
    },
  };
}
