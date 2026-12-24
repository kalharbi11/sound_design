import { BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute } from 'three';
import { add, cross, frame, unit } from './overhead-rope.js';

// Turns the paths of cables into shapes, and says what cables, metal and clear tubing are made of.

const FINE = 0.0013; // how far a bend may differ from a true curve, per metre above the eye; smaller is rounder and costs more triangles
const LONGEST = 0.9; // metres between two rings: how closely the dark near a tie is followed
const DIM = { z: -3, coarser: 2 }; // the far half is dark: high up there, both may be this much longer
const LAYOUT = [['position', 3], ['normal', 3], ['uv', 2], ['paint', 3], ['look', 3]], EACH = 14;
export const KIND = { plain: 0, ribbed: 1, /* plus the metres between two ribs */ braided: 2, ribbon: 3, duct: 4 };

/** Collects shapes into one geometry. paint: [r, g, b], how much light comes back. shine: 0 = dead matt, 1 = smooth plastic. */
export function sculptor() {
  const index = [];
  let data = new Float32Array(EACH * 65536), made = 0; // all the numbers of a corner side by side
  const count = () => made;
  const vertex = (at, n, u, v, color, kind, shine, open) => {
    if ((made + 1) * EACH > data.length) { const more = new Float32Array(data.length * 2); more.set(data); data = more; }
    let i = made++ * EACH;
    data[i++] = at[0]; data[i++] = at[1]; data[i++] = at[2];
    data[i++] = n[0]; data[i++] = n[1]; data[i++] = n[2];
    data[i++] = u; data[i++] = v;
    data[i++] = color[0]; data[i++] = color[1]; data[i++] = color[2];
    data[i++] = kind; data[i++] = shine; data[i] = open;
  };
  // Joins the last two rings of `n` points
  const join = (first, n, closed) => {
    for (let k = 0; k < (closed ? n : n - 1); k++) {
      const a = first + k, b = first + ((k + 1) % n);
      index.push(a, b, a + n, b, b + n, a + n);
    }
  };

  /** A cable along a path from settle(). flat: [half width, half thickness] for ribbon. fine: instead of FINE, in metres. */
  const tube = ({ points: p, press }, { radius, color, kind = 0, shine = 0.3, sides, flat, twist = 0, fine, from = 0, side: start, open = 1 }) => {
    sides ??= radius > 0.024 ? 8 : radius > 0.016 ? 7 : radius > 0.0105 ? 6 : radius > 0.0072 ? 5 : 4;
    const seam = kind === KIND.braided || kind === KIND.duct, n = flat ? 4 : sides + (seam ? 1 : 0), end = p.length - 3;
    const tangent = (k) => unit([p[Math.min(k + 3, end)] - p[Math.max(k - 3, 0)], p[Math.min(k + 3, end) + 1] - p[Math.max(k - 3, 0) + 1], p[Math.min(k + 3, end) + 2] - p[Math.max(k - 3, 0) + 2]]);
    let t = tangent(0), side = start ?? frame(t)[0], s = from, rings = 0;
    const o = [0, 0, 0], q = [0, 0, 0];
    const ring = (at, way, k, mix) => {
      const lean = side[0] * way[0] + side[1] * way[1] + side[2] * way[2];
      side = unit(add(side, way, -lean)); // carried along, so the tube never twists
      const up = cross(way, side), first = count(), next = Math.min(k + 3, end);
      const px = press[k] + (press[next] - press[k]) * mix, py = press[k + 1] + (press[next + 1] - press[k + 1]) * mix, pz = press[k + 2] + (press[next + 2] - press[k + 2]) * mix;
      const close = Math.min(1, Math.hypot(px, py, pz));
      for (let i = 0; i < n; i++) {
        if (flat) {
          const a = twist * s, w = i === 0 || i === 3 ? 1 : -1, h = i < 2 ? 1 : -1;
          for (let c = 0; c < 3; c++) q[c] = side[c] * Math.cos(a) + up[c] * Math.sin(a);
          const over = cross(way, q);
          for (let c = 0; c < 3; c++) { o[c] = over[c] * h; q[c] = at[c] + q[c] * w * flat[0] + o[c] * flat[1]; }
        } else {
          const a = (i / sides) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
          for (let c = 0; c < 3; c++) { o[c] = side[c] * x + up[c] * y; q[c] = at[c] + o[c] * radius; }
        }
        // Dark on the side that presses against another cable or a beam
        const free = close ? (o[0] * px + o[1] * py + o[2] * pz) / close : 1, e = Math.min(1, Math.max(0, (free + 0.75) / 1.25));
        vertex(q, o, flat ? (i === 0 || i === 3 ? 0 : 1) : i / sides, s, color, kind, shine, open * (1 - close * 0.85 * (1 - e * e * (3 - 2 * e))));
      }
      if (rings++) join(first - n, n, !seam);
    };
    ring([p[0], p[1], p[2]], t, 0, 0);
    let turned = 0, gone = 0;
    for (let k = 0; k < end; k += 3) {
      const a = [p[k], p[k + 1], p[k + 2]], b = [p[k + 3], p[k + 4], p[k + 5]], next = tangent(k + 3);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const angle = Math.acos(Math.min(1, t[0] * next[0] + t[1] * next[1] + t[2] * next[2]));
      const dim = a[2] < DIM.z && a[1] > 6.5 ? DIM.coarser : 1, off = fine ?? FINE * dim * Math.max(1.5, a[1] - 1.6), parts = Math.min(5, Math.ceil(Math.sqrt((angle * l) / 8 / off)));
      if (gone && (((turned + angle) * (gone + l)) / 8 > off || gone + l > LONGEST * dim || parts > 1)) {
        s += gone;
        ring(a, t, k, 0);
        turned = gone = 0;
      }
      for (let i = 1; i < parts; i++) { // a tight bend: extra rings on a smooth curve through the points
        const u = i / parts, u2 = u * u, u3 = u2 * u, h = [2 * u3 - 3 * u2 + 1, (u3 - 2 * u2 + u) * l, 3 * u2 - 2 * u3, (u3 - u2) * l];
        s += l / parts;
        ring([0, 1, 2].map((c) => a[c] * h[0] + t[c] * h[1] + b[c] * h[2] + next[c] * h[3]), unit(add([t[0] * (1 - u), t[1] * (1 - u), t[2] * (1 - u)], next, u)), k, u);
      }
      if (parts > 1) { s += l / parts; ring(b, next, k, 1); } else { turned += angle; gone += l; }
      t = next;
    }
    if (gone) { s += gone; ring([p[end], p[end + 1], p[end + 2]], t, end, 0); }
  };

  /** Something turned on a lathe (plugs, collars, ties) along `way` from `at`. rings: [[metres along, radius], ...] */
  const turned = (at, way, rings, { color, shine = 0.3, sides = 8, kind = 0, open = 1 }) => {
    way = unit(way);
    const [side, up] = frame(way);
    rings.forEach(([d, r], i) => {
      const [d0, r0] = rings[Math.max(0, i - 1)], [d1, r1] = rings[Math.min(rings.length - 1, i + 1)], first = count();
      const slope = Math.hypot(d1 - d0, r1 - r0) || 1, out = (d1 - d0) / slope, face = -(r1 - r0) / slope;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2, o = add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], up, Math.sin(a));
        vertex(add(add(at, way, d), o, r), add([o[0] * out, o[1] * out, o[2] * out], way, face), k / sides, d, color, kind, shine, open);
      }
      if (i) join(first - sides - 1, sides + 1, false);
    });
  };
  /** A band around a bundle: a cable tie, tape, a strap */
  const band = (at, way, radius, wide, thick, options) => turned(at, way,
    [[-wide / 2, radius - thick], [-wide / 2, radius + thick], [wide / 2, radius + thick], [wide / 2, radius - thick]], { sides: radius > 0.05 ? 14 : 9, ...options });
  /** A block around `at`. axes: its three directions with their full lengths. */
  const block = (at, [w, h, d], { color, shine = 0.2, open = 1, turn = 0, tilt }) => {
    const c = Math.cos(turn), q = Math.sin(turn), X = tilt?.[0] ?? [c, 0, -q], Y = tilt?.[1] ?? [0, 1, 0], Z = tilt?.[2] ?? [q, 0, c];
    for (const [U, V, N, u, v, n] of [[X, Y, Z, w, h, d], [Y, Z, X, h, d, w], [Z, X, Y, d, w, h]]) for (const f of [-1, 1]) {
      const first = count();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) vertex(add(add(add(at, N, f * n / 2), U, a * u / 2), V, b * v / 2), [N[0] * f, N[1] * f, N[2] * f], 0, 0, color, 0, shine, open);
      index.push(...(f > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => first + i));
    }
  };
  /** A straight rod */
  const rod = (a, b, radius, options) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), n = Math.ceil(l / 0.6);
    turned(a, d, Array.from({ length: n + 1 }, (_, i) => [(l * i) / n, radius]), { sides: 5, ...options });
  };
  const build = () => {
    const g = new BufferGeometry(), all = new InterleavedBuffer(data.slice(0, made * EACH), EACH);
    let at = 0;
    for (const [name, size] of LAYOUT) { g.setAttribute(name, new InterleavedBufferAttribute(all, size, at)); at += size; }
    g.setIndex(index);
    return g;
  };
  return { tube, turned, band, block, rod, build };
}

const passed = { attributes: 'attribute vec3 paint; attribute vec3 look; varying vec3 vPaint; varying vec3 vLook;', head: 'varying vec3 vPaint; varying vec3 vLook;' };

/** Everything solid: cables, ties, trays, pipes. Lit per pixel: with this many corners that is quicker than `fast`. */
export const solid = {
  ...passed,
  // From far off a cable is thinner than a pixel and would break up into dots, so it is drawn a little thicker there
  vertex: 'vPaint = paint; vLook = look; p.xyz += normalize(n) * distance(p.xyz, cameraPosition) * 0.00045;',
  surface: /* glsl */`
    float kind = floor(vLook.x + 0.5), shine = vLook.y;
    albedo = 1.0;
    tint = vPaint;
    open = vLook.z;
    float wear = texture2D(uGrain, vec2(vUv.y * 0.9 + vPaint.r * 40.0, vUv.x * 0.25 + vPaint.g * 60.0)).g;
    tint *= 0.6 + 0.8 * wear;
    vec3 T = dFdx(vPos) * dFdy(vUv.y) - dFdy(vPos) * dFdx(vUv.y); // which way along the cable is
    T /= max(length(T), 1e-7);
    if (kind == 1.0 || kind == 4.0) { // ribbed hose; sheet metal duct with a spiral seam
      float x = kind == 1.0 ? vUv.y / (vLook.x - 1.0) : vUv.y / 0.15 + vUv.x, seen = 1.0 - smoothstep(0.25, 0.6, fwidth(x));
      float wave = kind == 1.0 ? 1.0 : smoothstep(0.86, 0.9, abs(fract(x) - 0.5) * 2.0);
      n = normalize(n + T * sin(x * 6.2832) * 0.7 * seen * wave);
      if (kind == 1.0) open *= mix(0.75, 0.5 + 0.5 * cos(x * 6.2832), seen);
      else {
        vec4 dirt = texture2D(uGrain, vPos.zy * vec2(0.21, 0.3) + vPos.x * 0.1);
        tint *= (0.45 + 0.8 * dirt.g) * (0.7 + 0.5 * texture2D(uGrain, vPos.zy * 1.3).r);
      }
    } else if (kind == 2.0) { // braid
      vec2 x = vec2(vUv.x * 7.0 + vUv.y / 0.011, vUv.x * 7.0 - vUv.y / 0.011);
      float seen = 1.0 - smoothstep(0.2, 0.55, fwidth(vUv.y) / 0.011);
      tint *= mix(0.8, 0.45 + 0.8 * step(0.0, sin(x.x * 6.2832) * sin(x.y * 6.2832)), seen);
    } else if (kind == 3.0) { // ribbon: side by side wires, one edge marked
      float x = vUv.x * 26.0, seen = 1.0 - smoothstep(0.25, 0.6, fwidth(x));
      open *= mix(0.8, 0.45 + 0.55 * abs(sin(x * 3.1416)), seen);
      if (vUv.x < 0.045) tint = vec3(0.12, 0.03, 0.025);
    }
    // A cable only a pixel or two wide gets one shade across, or its light and dark side take turns along it as dots
    vec3 bent = fwidth(n), eye = normalize(cameraPosition - vPos);
    float thin = smoothstep(0.1, 0.9, dot(bent, bent)) * smoothstep(2.0, 6.0, distance(vPos, cameraPosition));
    n = normalize(mix(n, normalize(eye - T * dot(eye, T)), thin * 0.92));
    // Dust settles on whatever faces up
    float dust = smoothstep(0.25, 0.95, n.y) * (0.4 + 0.9 * wear);
    tint = mix(tint, vec3(0.085, 0.083, 0.078), dust * 0.55 * open);
    sheen = shine * 9.0 * open * (1.0 - 0.7 * dust) * (0.6 + 0.8 * wear);
    blur = mix(0.4, 0.035, shine) + min(0.5, dot(bent, bent) * 0.6); // a highlight thinner than a pixel would sparkle
    sheen *= 1.0 - 0.75 * thin;
  `,
};

/**
 * Clear and milky silicone tubing. paint: colour of what is in it; look: how full (0-1), how milky (0-1), a number of its own.
 * Drawn with see-through, after everything solid.
 */
export const clear = (creep) => ({
  ...passed, uniforms: { uCreep: creep },
  head: `${passed.head} uniform float uCreep;`,
  vertex: 'vPaint = paint; vLook = look; p.xyz += normalize(n) * distance(p.xyz, cameraPosition) * 0.00045;', // as for the solid ones
  surface: /* glsl */`
    soft = 1.0;
    float milk = vLook.y, square = clamp(dot(n, normalize(cameraPosition - vPos)), 0.0, 1.0), across = sqrt(1.0 - square * square);
    // The wall looks thickest at the edges
    float edge = smoothstep(0.55, 1.0, across);
    tint = vec3(0.92, 1.0, 0.97);
    albedo = mix(0.16, 0.34, milk);
    alpha = mix(mix(0.07, 0.5, edge), 0.82, milk);
    // What is in it creeps along, with bubbles in between
    float s = vUv.y - uCreep * (0.5 + fract(vLook.z * 7.3)), cell = floor(s / 0.045), wet = 0.0;
    float slow = texture2D(uGrain, vec2(s * 0.13, vLook.z)).g;
    if (vLook.x > 0.01) {
      wet = smoothstep(-0.02, 0.02, vLook.x * 1.25 - 0.125 - slow);
      float bubble = hash(vec2(cell, vLook.z * 91.0));
      float at = (fract(s / 0.045) - 0.5) * 0.045 / 0.006;
      if (bubble > 0.86) wet *= smoothstep(0.7, 1.0, length(vec2(at, across * 1.2)));
      float core = 1.0 - smoothstep(0.82, 0.92, across); // the wall bends light, so the liquid seems to fill it
      wet *= core;
      tint = mix(tint, vPaint, wet);
      albedo = mix(albedo, 1.0, wet);
      alpha = mix(alpha, max(alpha, 0.55), wet);
    }
    vec3 bent = fwidth(n);
    float fine = dot(bent, bent); // thinner than a few pixels: a sharp highlight would break up into dots
    vec3 shine = (glossAt(vPos, n, 0.02 + min(0.5, fine * 0.4)) * 5.0 + glossAt(vPos, n, 0.25) * 1.5) / (1.0 + 2.0 * fine);
    shine *= 1.0 - 0.8 * smoothstep(0.1, 0.9, fine) * smoothstep(2.0, 6.0, distance(vPos, cameraPosition));
    emit = shine;
    alpha = clamp(alpha + shine.g * 6.0, 0.0, 0.95);
  `,
  options: { transparent: true, depthWrite: false },
});
