import { BufferGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Mesh, Uint8BufferAttribute, Vector3 } from 'three';
import { daylight, FLOOR, groundHead, groundUniforms, looseHead, SURFACE } from './ground.js';
import { wobble } from './growth-map.js';
import { f } from './shader.js';

// Broken floor: slab pieces lifted by what grows under them, a low heap of soil and grit, and loose stones. All one mesh.

const THICK = 0.085; // of the floor slab

const clip = (points, nx, ny, d) => { // the part of a polygon where x * nx + y * ny < d
  const out = [];
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length], a = ax * nx + ay * ny - d, b = bx * nx + by * ny - d;
    if (a < 0) out.push([ax, ay]);
    if (a < 0 !== b < 0) out.push([ax + (bx - ax) * a / (a - b), ay + (by - ay) * a / (a - b)]);
  });
  return out;
};

/** ground: from paintedGround(). Returns { breakUp(spot), mound(...), stone(...), heightAt(x, z), build(material) }. */
export function rubble(ground, random) {
  const { floor } = ground;
  const between = (a, b) => a + (b - a) * random();
  const position = [], normal = [], rest = [], look = [];
  const heaps = [];
  // look: 0 = the floor's face, 1 = broken concrete, 2 = heap; then shade, brightness
  const triangle = (a, b, c, n, ra, rb, rc, kind, shades = [1, 1, 1], pale = 1) => {
    [[a, ra, shades[0]], [b, rb, shades[1]], [c, rc, shades[2]]].forEach(([p, r, shade]) => {
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      rest.push(...r);
      look.push(kind * 100, shade * 255, pale * 127, 255);
    });
  };
  const heightAt = (x, z) => heaps.reduce((most, h) => Math.max(most, h(x, z)), 0);

  // A piece of slab: points around it on the floor (x, z), moved by matrix
  const piece = (points, matrix, thick = THICK, from = [0, 0], face = 0) => {
    const n = points.length, mx = points.reduce((s, p) => s + p[0], 0) / n, mz = points.reduce((s, p) => s + p[1], 0) / n;
    const chamfer = Math.min(0.012, thick * 0.3), to = (x, y, z) => new Vector3(x, y, z).applyMatrix4(matrix), turn = new Matrix4().extractRotation(matrix);
    const inner = points.map(([x, z]) => { const l = Math.hypot(x - mx, z - mz); return [x + (mx - x) / l * chamfer * between(0.6, 1.6), z + (mz - z) / l * chamfer * between(0.6, 1.6)]; });
    const under = points.map(([x, z]) => { const l = Math.hypot(x - mx, z - mz), k = between(-0.02, 0.03); return [x + (mx - x) / l * k, z + (mz - z) / l * k]; });
    const up = new Vector3(0, 1, 0).applyMatrix4(turn), side = new Vector3();
    const area = points.reduce((s, [x, z], i) => { const [X, Z] = points[(i + 1) % n]; return s + x * Z - X * z; }, 0);
    for (let k = 0; k < n; k++) {
      const i = area > 0 ? (k + 1) % n : k, j = area > 0 ? k : (k + 1) % n;
      const [a, b, A, B, u, v] = [inner[i], inner[j], points[i], points[j], under[i], under[j]];
      triangle(to(mx, 0, mz), to(a[0], 0, a[1]), to(b[0], 0, b[1]), up, ...[[mx, mz], a, b].map(([rx, rz]) => [rx + from[0], rz + from[1]]), face);
      side.set(B[1] - A[1], 0, A[0] - B[0]).normalize();
      if (side.x * (A[0] - mx) + side.z * (A[1] - mz) < 0) side.negate();
      const slope = side.clone().setY(1).normalize().applyMatrix4(turn), flat = side.clone().applyMatrix4(turn);
      const top = [to(a[0], 0, a[1]), to(b[0], 0, b[1])], lip = [to(A[0], -chamfer, A[1]), to(B[0], -chamfer, B[1])], foot = [to(u[0], -thick, u[1]), to(v[0], -thick, v[1])];
      const along = (p, y) => [p[0] + p[1] + from[0], y + from[1]];
      triangle(top[0], lip[0], lip[1], slope, along(a, 0), along(A, 0.02), along(B, 0.02), 1);
      triangle(top[0], lip[1], top[1], slope, along(a, 0), along(B, 0.02), along(b, 0), 1);
      triangle(lip[0], foot[0], foot[1], flat, along(A, 0.02), along(u, thick), along(v, thick), 1, [0.8, 0.3, 0.3]);
      triangle(lip[0], foot[1], lip[1], flat, along(A, 0.02), along(v, thick), along(B, 0.02), 1, [0.8, 0.3, 0.8]);
    }
  };

  const ball = new IcosahedronGeometry(1, 0).attributes.position;
  /** A loose stone, size across, lying on whatever is at (x, z) */
  const stone = (x, z, size, pale = between(0.6, 1.1)) => {
    const matrix = new Matrix4().makeTranslation(x, heightAt(x, z) + size * 0.12, z).multiply(new Matrix4().makeRotationY(between(0, 6.283)))
      .multiply(new Matrix4().makeScale(size * between(0.42, 0.62), size * between(0.2, 0.36), size * between(0.32, 0.5)))
      .multiply(new Matrix4().makeRotationAxis(new Vector3(between(-1, 1), between(-1, 1), between(-1, 1)).normalize(), between(0, 6)));
    const corners = new Map(), at = (i) => {
      const key = [ball.getX(i), ball.getY(i), ball.getZ(i)].map((v) => v.toFixed(2)).join();
      if (!corners.has(key)) corners.set(key, new Vector3().fromBufferAttribute(ball, i).multiplyScalar(between(0.72, 1.2)).applyMatrix4(matrix));
      return corners.get(key);
    };
    const n = new Vector3(), side = new Vector3();
    for (let i = 0; i < ball.count; i += 3) {
      const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
      n.subVectors(b, a).cross(side.subVectors(c, a)).normalize();
      const low = [a, b, c].map((p) => 0.35 + 0.65 * Math.min(1, Math.max(0, (p.y - heightAt(x, z)) / size * 3)));
      triangle(a, b, c, n, [a.x + a.y, a.z], [b.x + b.y, b.z], [c.x + c.y, c.z], 1, low, pale);
    }
    floor.dab(x, z, Math.max(size * 1.1, 0.05), 2, Math.min(0.75, 0.35 + size * 4));
  };

  /** A flat chip broken off the slab, size across, lying at (x, z) */
  const chip = (x, z, size) => {
    const n = 5 + Math.floor(random() * 3), first = between(0, 6), long = between(0.5, 1), thick = size * between(0.12, 0.3);
    const points = Array.from({ length: n }, (_, k) => { const a = first + (k / n) * 6.283 + between(-0.3, 0.3), d = size * 0.5 * between(0.7, 1.15); return [Math.cos(a) * d, Math.sin(a) * d * long]; });
    const m = new Matrix4().makeRotationAxis(new Vector3(between(-1, 1), 0, between(-1, 1)).normalize(), between(0, 0.3)).premultiply(new Matrix4().makeRotationY(between(0, 6.283)));
    piece(points, m.premultiply(new Matrix4().makeTranslation(x, heightAt(x, z) + thick * 0.85, z)), thick, [x, z], random() < 0.45 ? 1 : 0);
    floor.dab(x, z, size * 0.85, 2, 0.6);
  };

  // A low heap: soil pushed up from below, and grit that has slid down from it
  const heap = (cx, cz, r, high, turn, rings = 14, sides = 40, rough = 1) => {
    const bumps = wobble(random), c = Math.cos(turn), s = Math.sin(turn), shape = (x, z) => {
      const u = ((x - cx) * c + (z - cz) * s) / r, v = ((z - cz) * c - (x - cx) * s) / (r * 0.72), d = Math.hypot(u, v), a = Math.atan2(v, u) * 32 / Math.PI + 32;
      const reach = 1 + 0.16 * bumps(a * 0.25) + 0.09 * bumps(a * 0.75 + 9);
      const k = Math.max(0, 1 - (d / reach) ** 2);
      return high * k ** 1.4 * (1 + 0.35 * rough * bumps(u * 3.1 + 20) * bumps(v * 3.7 + 40)) + 0.012 * rough * bumps(u * 9 + v * 5) * Math.min(1, k * 4) - 0.02 * (1 - Math.min(1, k * 6));
    };
    heaps.push(shape);
    const at = (i, j) => {
      const a = (j / sides) * Math.PI * 2, d = (i / rings) ** 0.8 * r * 1.15, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      return new Vector3(x, shape(x, z), z);
    };
    const bent = (p) => new Vector3(shape(p.x - 0.03, p.z) - shape(p.x + 0.03, p.z), 0.06, shape(p.x, p.z - 0.03) - shape(p.x, p.z + 0.03)).normalize();
    for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      for (const t of i ? [[0, 2, 1], [0, 3, 2]] : [[0, 2, 1]]) {
        for (const k of t) {
          position.push(...q[k]);
          normal.push(...bent(q[k]));
          rest.push(q[k].x, q[k].z);
          look.push(200, 255, 127, 255);
        }
      }
    }
    for (let i = 0; i < 26; i++) { // the soil on the floor, thinning out around it
      const a = between(0, 6.283), d = r * random() ** 0.7 * 1.25;
      floor.dab(cx + Math.cos(a) * d, cz + Math.sin(a) * d, r * between(0.35, 0.65), 0, 0.42);
    }
    for (let i = 0; i < 9; i++) floor.dab(cx + r * 0.6 * Math.cos(i * 0.785) * (i && 1), cz + r * 0.6 * Math.sin(i * 0.785) * (i && 1), r * 0.8, 0, 0.75);
  };

  /** A broken place in the floor. spot: { x, z, radius, pieces, heap (height), stones, open (how much of it is a hole) } */
  const breakUp = ({ x, z, radius, pieces = 40, heap: high = 0.15, stones = 80, open = 0.45, turn = 0, sand }) => {
    const seeds = [];
    for (let i = 0; i < pieces; i++) {
      const a = between(0, 6.283), d = radius * random() ** 0.75;
      seeds.push([x + Math.cos(a) * d, z + Math.sin(a) * d]);
    }
    if (high) heap(x, z, radius * 0.62, high, turn);
    if (sand) heap(x + sand[0], z + sand[1], sand[2], sand[3], turn + 1);
    const edges = new Map(); // so neighbours share the same ragged edge
    const ragged = (a, b) => {
      const key = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])].map((v) => v.toFixed(3)).join();
      if (!edges.has(key)) {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.min(9, Math.floor(l / 0.05)), nx = (b[1] - a[1]) / l, nz = (a[0] - b[0]) / l, wave = wobble(random);
        edges.set(key, { from: a, drawn: false, points: Array.from({ length: Math.max(0, n) }, (_, i) => { const t = (i + 1) / (n + 1), k = (wave(i * 0.45) + 0.7 * between(-1, 1)) * Math.min(0.022, l * 0.05); return [a[0] + (b[0] - a[0]) * t + nx * k, a[1] + (b[1] - a[1]) * t + nz * k]; }) });
      }
      const e = edges.get(key), same = Math.hypot(e.from[0] - a[0], e.from[1] - a[1]) < 1e-3;
      return { e, points: same ? e.points : [...e.points].reverse() };
    };
    const reach = radius * 1.5;
    for (const s of seeds) {
      let cell = [[x - reach, z - reach], [x + reach, z - reach], [x + reach, z + reach], [x - reach, z + reach]];
      for (const o of seeds) {
        if (o === s) continue;
        const nx = o[0] - s[0], nz = o[1] - s[1];
        cell = clip(cell, nx, nz, (nx * (o[0] + s[0]) + nz * (o[1] + s[1])) / 2);
      }
      if (cell.length < 3) continue;
      const cx = cell.reduce((t, p) => t + p[0], 0) / cell.length, cz = cell.reduce((t, p) => t + p[1], 0) / cell.length;
      const far = Math.hypot(cx - x, cz - z) / radius, wide = Math.max(...cell.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
      const outline = [];
      for (let i = 0; i < cell.length; i++) {
        const a = cell[i], b = cell[(i + 1) % cell.length];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.012) continue;
        const { e, points } = ragged(a, b);
        outline.push(a, ...points);
        const d = Math.max(Math.hypot(a[0] - x, a[1] - z), Math.hypot(b[0] - x, b[1] - z)) / radius;
        if (!e.drawn && d < 1.25 && random() < 1.5 - d) { // the crack around it, finer further out
          e.drawn = true;
          const half = Math.max(0.0015, 0.011 * (1 - d * 0.8)) * between(0.7, 1.3), line = [a, ...points, b];
          for (let k = 1; k < line.length; k++) floor.line(...line[k - 1], ...line[k], half * between(0.6, 1.2), half * between(0.6, 1.2));
        }
      }
      if (far > 1 || wide > radius * 0.6) continue;
      if (far < open * between(0.7, 1.2) && wide < 0.3) { // gone, or lifted by the heap underneath
        floor.hole(cell, 0.03);
        floor.dab(cx, cz, wide * 1.2, 0, 0.5);
        if (high && random() < 0.35 && wide > 0.12) {
          const lift = heightAt(cx, cz), m = new Matrix4().makeTranslation(-cx, 0, -cz);
          m.premultiply(new Matrix4().makeRotationY(between(-0.5, 0.5))).premultiply(new Matrix4().makeRotationAxis(new Vector3(between(-1, 1), 0, between(-1, 1)).normalize(), between(0.1, 0.45)));
          m.premultiply(new Matrix4().makeTranslation(cx + between(-0.1, 0.1), lift + between(0, 0.035), cz + between(-0.1, 0.1)));
          piece(outline.map(([a, b]) => [cx + (a - cx) * 0.9, cz + (b - cz) * 0.9]), m);
          floor.dab(cx, cz, wide * 1.3, 2, 0.6);
        }
      } else if (far < open + 0.42 && wide > 0.1 && random() < 0.75) { // still in its place, its inner side pushed up
        const dx = (cx - x) / (far * radius), dz = (cz - z) / (far * radius);
        const outer = Math.max(...cell.map((p) => (p[0] - cx) * dx + (p[1] - cz) * dz));
        const px = cx + dx * outer, pz = cz + dz * outer, angle = between(0.05, 0.24) * (1 - Math.max(0, far - open) * 1.4);
        const m = new Matrix4().makeTranslation(-px, 0, -pz);
        m.premultiply(new Matrix4().makeRotationAxis(new Vector3(dz, 0, -dx), angle)).premultiply(new Matrix4().makeTranslation(px, 0.004, pz));
        piece(outline.map(([a, b]) => [cx + (a - cx) * 0.965, cz + (b - cz) * 0.965]), m);
        floor.hole(cell);
        floor.dab(cx - dx * wide * 0.6, cz - dz * wide * 0.6, wide * 1.2, 2, 0.85);
      } else floor.tone(cx, cz, wide * 0.9, random() < 0.5 ? 0.25 : 0.8, between(0.1, 0.5)); // each piece a little different
    }
    for (let i = 0; i < stones; i++) {
      const a = between(0, 6.283), d = radius * (0.15 + 1.1 * random() ** 1.3);
      stone(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.01 + 0.07 * random() ** 4 * (1.2 - d / radius / 1.5));
    }
    for (let i = 0; i < stones * 0.35; i++) {
      const a = between(0, 6.283), d = radius * (0.1 + 1.15 * random() ** 1.2);
      chip(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.025 + 0.12 * random() ** 2.5);
    }
  };

  /** A low mound of soil for a bank of green to stand on */
  const mound = (x, z, r, high, turn = 0) => heap(x, z, r, high, turn, 6, 20, 0.2);

  const build = (material) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
    g.setAttribute('rest', new Float32BufferAttribute(rest, 2));
    g.setAttribute('look', new Uint8BufferAttribute(look, 4, true));
    return new Mesh(g, material({
      fast: true,
      uniforms: groundUniforms,
      options: { side: DoubleSide },
      attributes: 'attribute vec2 rest; attribute vec4 look; varying vec2 vRest; varying vec4 vLook;',
      vertex: 'vRest = rest; vLook = look;',
      head: `varying vec2 vRest; varying vec4 vLook; ${groundHead} ${looseHead} ${daylight}`,
      surface: /* glsl */`
        vec4 a = texture2D(uGrain, vRest * 0.31);
        vec4 c = texture2D(uGrain, mat2(0.6, -0.8, 0.8, 0.6) * vRest * 1.13);
        vec4 stuff = texture2D(uStuff, mat2(0.96, 0.28, -0.28, 0.96) * vRest * 0.9);
        float kind = vLook.x * 2.55;
        open = vLook.y;
        if (kind > 1.5) {
          vec4 loose = looseAt(vRest, a, texture2D(uGrain, mat2(0.8, 0.6, -0.6, 0.8) * vRest * 0.083), c, stuff);
          if (loose.a < 0.3) discard;
          albedo = 1.0;
          tint = loose.rgb;
        } else if (kind > 0.5) {
          albedo = ${f(SURFACE.rubble)} * (0.1 + 0.45 * stuff.r + 0.9 * a.b * c.g + 0.4 * c.r) * vLook.z * 2.0;
          tint = vec3(1.0, 0.985, 0.95);
        } else {
          albedo = slabAt(vRest, a, texture2D(uGrain, mat2(0.8, 0.6, -0.6, 0.8) * vRest * 0.083), c, texture2D(uStuff, mat2(0.8, -0.6, 0.6, 0.8) * vRest * 0.21).a).x * 1.05;
          albedo *= 1.0 - 0.45 * smoothstep(0.3, 0.75, a.b * 0.7 + c.b * 0.35 + stuff.g * 0.15); // dirt washed over it
        }
        emit = dayAt(vPos, n) * albedo * tint * open;
      `,
    }));
  };
  return { breakUp, mound, stone, heightAt, build };
}
