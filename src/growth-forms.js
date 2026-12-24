import { Matrix4, Quaternion, Vector3 } from 'three';
import { LEAVES } from './growth-plants.js';
import { wobble } from './growth-map.js';
import { DOOR, DOWN, KEEP_CLEAR, NICHE, ROOM, STRIP } from './plan.js';

// How each kind of growth is put together: a clump of grass, weeds along a crack, a bush, a bank along a wall, ivy on a wall
// or a cable, a curtain hanging from a beam. Where they go is in src/growth.js.

const W = ROOM.width / 2, D = ROOM.depth / 2;
export const GRASS = ['tuft1', 'tuft2', 'tuft3', 'grass4', 'grass5'], TALL = ['grass1', 'grass2', 'grass3', 'tuft4'], BLADE = ['blade1', 'blade2', 'blade3', 'blade4', 'blade5', 'blade6'];
export const FERN = ['fern1', 'fern2', 'fern3', 'fern4'], FERNS = ['fern5', 'fern5', 'fern6', 'fern6', 'fern1'], WEED = ['dock1', 'dock2', 'dock3', 'dandelion1', 'dandelion2', 'dandelion3', 'celandine1', 'celandine2', 'celandine3'];
export const SORREL = ['sorrel1', 'sorrel2', 'sorrel3'], MOSS = ['moss1', 'moss2', 'moss3', 'moss4', 'moss5', 'moss6'], DEAD = ['dead1', 'dead2'], NETTLE = ['nettle1', 'nettle2'];
// FERNS have fewer triangles, for many together. How far around it each darkens the floor, metres:
const SPREAD = { fern: 0.34, dock: 0.13, dandelion: 0.12, celandine: 0.1, sorrel: 0.05, nettle: 0.07, grass: 0.1, tuft: 0.12, blade: 0.035, dead: 0.04, moss: 0.015 };
export const DOWNWARD = -Math.PI / 2, UPWARD = Math.PI / 2;
const UP = new Vector3(0, 1, 0);

/** green: greenery(), stones: rubble(), ground: paintedGround(). amount and above: see GROWTH in src/growth.js */
export function forms({ green, stones, ground, random, amount, above }) {
  const { floor } = ground;
  const between = (a, b) => a + (b - a) * random();
  const pick = (list) => list[Math.floor(random() * list.length)];
  const many = (n) => Math.floor(n * amount + random());
  const coarser = (points) => points.filter((_, i) => i % 2 === 0 || i === points.length - 1); // for thin stems
  const hung = (p) => KEEP_CLEAR.some(([x, z, w, d, low]) => p.y > low && Math.abs(p.x - x) < w && Math.abs(p.z - z) < d);
  // Light reaching the floor, about 0 to 1: under the strips and the pointed lamps
  const bright = (x, z) => Math.min(1, STRIP.at.reduce((s, [a, b]) => s + 0.5 * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / 12), 0)
    + DOWN.at.reduce((s, [a, b, strength]) => s + (strength / 24) * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / 5), 0));

  // ---- On the floor
  const grow = (names, x, z, { size = 1, lean = 0.14, warm = between(0, 0.25), tone = between(0.8, 1.15), y, swing } = {}) => {
    const name = pick(names), scale = size * between(0.8, 1.2), r = SPREAD[name.replace(/\d/, '')] * scale;
    const turn = new Quaternion().setFromAxisAngle(new Vector3(between(-1, 1), 0, between(-1, 1)).normalize(), lean * random());
    green.plant(name, new Matrix4().compose(new Vector3(x, y ?? stones.heightAt(x, z) - 0.004, z), turn.multiply(new Quaternion().setFromAxisAngle(UP, between(0, 6.283))), new Vector3(scale, scale, scale)), { warm, tone, swing });
    if (y !== undefined) return; // not on the floor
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
  const deadLeaf = (x, y, z) => green.leaf(pick(LEAVES.dead), new Vector3(x, y + 0.012, z), new Vector3(between(-1, 1), between(-0.03, 0.05), between(-1, 1)).normalize(), new Vector3(between(-0.2, 0.2), 1, between(-0.2, 0.2)),
    between(0.035, 0.065), { warm: between(0.35, 0.8), tone: between(0.18, 0.4), fold: between(-0.1, 0.3), curl: between(-0.2, 0.2) });
  const fallen = (x, z, wide, n) => { // dead leaves and twigs
    for (let i = many(n); i > 0; i--) {
      const a = between(0, 6.283), d = wide * random() ** 0.7, lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d, y = stones.heightAt(lx, lz);
      if (Math.abs(lx) > W - 0.02 && lx < W || Math.abs(lz) > D - 0.02) continue;
      if (random() < 0.8) deadLeaf(lx, y, lz);
      else {
        const points = [new Vector3(lx, y + 0.008, lz)], l = between(0.02, 0.06), way = new Vector3(between(-1, 1), 0, between(-1, 1)).normalize();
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
      for (let n = here * perMetre * l * amount; n > random(); n--) {
        grow(random() < 0.08 * here ? pick([WEED, GRASS]) : pick([BLADE, BLADE, BLADE, BLADE, SORREL, SORREL, MOSS, DEAD]), x + between(-0.012, 0.012), z + between(-0.012, 0.012), { size: size * between(0.55, 1.1) });
      }
    });
  };
  const straight = (ax, az, bx, bz) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.06);
    return Array.from({ length: n + 1 }, (_, i) => [ax + (bx - ax) * i / n, az + (bz - az) * i / n]);
  };

  /**
   * A low carpet of grass, weeds, ferns and ivy on a mound of soil. where(): a random place in it as { x, z, near, out }:
   * near: 1 where it is thickest to 0 at its edge, out: the way (Vector3) to its edge. area: square metres, high: metres.
   */
  const carpet = (where, area, { high = 0.4, ferns = 1, ivy = 1 } = {}) => {
    const place = (each, n) => { for (let i = many(n); i > 0; i--) { const p = where(); if (p) each(p, stones.heightAt(p.x, p.z)); } };
    place(({ x, z, near, out }, y) => {
      const way = new Vector3(between(-0.3, 0.3), 1, between(-0.3, 0.3)).addScaledVector(out, between(0, 0.5)).normalize(), a = between(-0.9, 0.9) + Math.atan2(out.z, out.x);
      green.leaf(pick(LEAVES.turf), new Vector3(x, y - 0.03, z), way, new Vector3(Math.cos(a), 0.2, Math.sin(a)), high * (0.4 + 0.75 * near) * between(0.7, 1.25),
        { rows: 1, fold: 0, curl: between(0, 0.3), normal: new Vector3(between(-0.4, 0.4), 1, between(-0.4, 0.4)).addScaledVector(out, 0.4).normalize(), shade: [0.4, 1], swing: [0, 0.3], tone: between(0.75, 1.3), warm: between(0, 0.14) });
      floor.dab(x, z, 0.32, 2, 0.6);
      floor.dab(x, z, 0.4, 0, 0.35);
    }, area * 22);
    place(({ x, z, near, out }, y) => { // ivy lying over it
      if (near < 0.2) return;
      const way = out.clone().add(new Vector3(between(-0.9, 0.9), between(-0.1, 0.3), between(-0.9, 0.9))).normalize();
      green.leaf(pick(LEAVES.sprig), new Vector3(x, y + 0.03 + 0.3 * high * near, z), way, new Vector3(between(-0.4, 0.4), 1, between(-0.4, 0.4)), between(0.3, 0.45), { fold: -0.18, curl: 0.35, shade: [0.6, 1], tone: between(0.6, 1), warm: between(0, 0.2) });
      floor.dab(x, z, 0.35, 2, 0.6);
    }, area * 2.4 * ivy);
    place(({ x, z, near }) => clump(pick([GRASS, GRASS, TALL, WEED, NETTLE, GRASS]), x, z, { size: between(0.8, 1.3) + 0.3 * near, around: 1 }), area * 1.4);
    place(({ x, z, near }) => clump(FERNS, x, z, { size: between(0.75, 1.15) + 0.35 * near, around: 1, spread: 0.3 }), area * 0.65 * ferns);
    place(({ x, z }) => { floor.dab(x, z, between(0.3, 0.6), 1, between(0.4, 0.8)); }, area * 5);
  };
  /** Such a carpet round (x, z), uneven */
  const island = (x, z, r, { mound = 0.1, long = 1, turn = 0, ...options } = {}) => {
    const shape = wobble(random), c = Math.cos(turn), s = Math.sin(turn);
    if (mound && many(1)) stones.mound(x, z, r * 0.8, mound, turn);
    carpet(() => {
      const a = between(0, 6.283), far = random() ** 0.62, d = far * r * (1 + 0.35 * shape(a * 1.27 + 7)), u = Math.cos(a) * d * long, v = Math.sin(a) * d;
      return { x: x + u * c - v * s, z: z + u * s + v * c, near: 1 - far, out: new Vector3(Math.cos(a + turn), 0, Math.sin(a + turn)) };
    }, 2.2 * r * r * long, options);
  };
  /** A bank of green along the foot of a wall, from u to v along it and up to `deep` metres into the room */
  const bank = (on, u, v, deep, { mound = 0.12, ...options } = {}) => {
    const shape = wobble(random), long = v - u, reach = (t) => Math.min(1, Math.sin(Math.PI * t) * 1.7) * (0.62 + 0.42 * shape(t * long * 0.8 + 3));
    if (many(1)) for (let t = 0.12; t < 0.95; t += 0.7 / long) {
      const p = on.at(u + t * long, 0, deep * 0.12);
      stones.mound(p.x, p.z, deep * 0.62 * Math.max(0.4, reach(t)), mound * reach(t), between(0, 3));
    }
    carpet(() => {
      const t = random(), far = random() ** 1.35, p = on.at(u + t * long, 0, 0.04 + far * deep * reach(t));
      return random() > reach(t) || on.blocked(u + t * long, 1) ? null : { x: p.x, z: p.z, near: (1 - far) * reach(t), out: on.out };
    }, long * deep, options);
    for (let i = many(long * 2.5); i > 0; i--) { const t = random(), p = on.at(u + t * long, 0, deep * between(0.4, 1.3)); fallen(p.x, p.z, 0.3, 1); }
  };

  /** A bush, `tall` metres high: branches full of leaves around a few middles, and thin shoots reaching out of it */
  const bush = (x, z, tall, { wide = 0.8, lean = [0, 0], full = 1, shoots = 12 } = {}) => {
    const y0 = stones.heightAt(x, z), root = new Vector3(x, y0, z);
    const middles = Array.from({ length: 5 }, (_, i) => {
      const a = i * 2.4 + between(-0.4, 0.4), d = i ? wide * tall * between(0.2, 0.42) : 0, h = i ? between(0.3, 0.62) : 0.62;
      return { at: new Vector3(x + Math.cos(a) * d + lean[0] * h * tall, y0 + h * tall, z + Math.sin(a) * d + lean[1] * h * tall), r: tall * (i ? between(0.2, 0.3) : 0.3) };
    });
    for (const { at } of middles) for (let k = 0; k < 2; k++) {
      const points = Array.from({ length: 6 }, (_, i) => root.clone().lerp(at, i / 5).add(new Vector3(between(-0.03, 0.03) * i / 5, 0.12 * tall * Math.sin(Math.PI * i / 5), between(-0.03, 0.03) * i / 5)));
      green.stem(points, 0.007, 0.003, { tone: 0.5, warm: 0.45, shade: 0.5 });
    }
    for (let i = many(150 * full * tall ** 1.6); i > 0; i--) {
      // Twigs over each other, tips up and outwards: dark inside and below, light at the tips and on top
      const { at, r } = pick(middles), out = new Vector3(between(-1, 1), between(-0.7, 1), between(-1, 1)).normalize(), deep = random() ** 0.7, base = at.clone().addScaledVector(out, r * 0.8 * deep);
      const way = new Vector3(between(-0.6, 0.6) + lean[0], between(0.1, 1), between(-0.6, 0.6) + lean[1]).addScaledVector(out, between(0.2, 1)).normalize();
      base.addScaledVector(way, -0.1);
      if (base.y < y0 + 0.02) base.y = y0 + 0.02;
      const high = Math.min(1, (base.y - y0) / tall), sun = Math.max(0, 0.45 + 0.4 * out.y + 0.25 * (high - 0.4));
      green.leaf(pick(LEAVES.twig), base, way, out.clone().add(new Vector3(between(-0.6, 0.6), between(-0.2, 0.5), between(-0.6, 0.6))), between(0.26, 0.42) * Math.min(1, 0.6 + 0.4 * tall),
        { rows: 1, normal: out.add(new Vector3(0, 0.35, 0)).normalize(), fold: between(-0.25, 0.25), shade: [(0.05 + 0.3 * sun) * (0.3 + 0.8 * deep), (0.35 + 0.95 * sun) * (0.25 + deep)], swing: [high * 0.4, high * 0.7], tone: between(0.55, 1.5), warm: between(0, 0.18) });
      if (i % 24 === 0) green.stem([root.clone().add(new Vector3(between(-0.1, 0.1), 0, between(-0.1, 0.1))), root.clone().lerp(base, 0.5).add(new Vector3(between(-0.06, 0.06), 0.06 * tall, between(-0.06, 0.06))), base], between(0.004, 0.009), 0.002, { tone: 0.32, warm: 0.3, shade: 0.5 });
    }
    const sprig = (start, way, length, thick, depth) => { // single leaves, for the edge of it
      const points = [start], n = Math.max(3, Math.ceil(length / 0.06)), dir = way.clone();
      for (let i = 1; i <= n; i++) {
        dir.add(new Vector3(between(-0.14, 0.14), -0.05 * (i / n), between(-0.14, 0.14))).normalize();
        points.push(points[i - 1].clone().addScaledVector(dir, length / n));
        const high = Math.max(0, Math.min(1, (points[i].y - y0) / tall));
        if (!depth && i > n * 0.3 && random() < 0.4) sprig(points[i], dir.clone().add(new Vector3(between(-0.8, 0.8), between(-0.1, 0.5), between(-0.8, 0.8))).normalize(), length * between(0.25, 0.45), thick * 0.6, 1);
        for (let k = many(2.2); k > 0; k--) {
          const a = between(0, 6.283);
          green.leaf(pick(LEAVES.small), points[i], new Vector3(Math.cos(a) + dir.x * 0.6, between(-0.6, 0.8), Math.sin(a) + dir.z * 0.6).normalize(), new Vector3(between(-0.9, 0.9), 1, between(-0.9, 0.9)), between(0.025, 0.055) * (1.1 - 0.4 * i / n),
            { rows: 1, tone: between(0.7, 1.25), warm: random() < 0.06 ? 0.6 : between(0, 0.2), shade: 0.45 + 0.55 * high, swing: high * 0.8 });
        }
      }
      green.stem(coarser(points), thick, thick * 0.4, { tone: 0.55, warm: 0.4, shade: 0.7, swing: (t) => t * 0.5 * Math.min(1, (start.y - y0) / tall + 0.2) });
    };
    for (let i = many(shoots * tall); i > 0; i--) {
      const { at, r } = pick(middles), out = new Vector3(between(-1, 1), between(0, 1.3), between(-1, 1)).normalize();
      sprig(at.clone().addScaledVector(out, r * 0.6), out.add(new Vector3(lean[0], 0.35, lean[1])).normalize(), tall * between(0.25, 0.5), 0.004, 0);
    }
    floor.dab(x + lean[0] * tall * 0.4, z + lean[1] * tall * 0.4, tall * (0.4 + wide * 0.55), 2, 0.65);
    floor.dab(x, z, tall * 0.6, 0, 0.6);
  };

  // ---- Hanging and climbing
  /** A thin root or shoot hanging from (x, y, z). leaves: how many per metre */
  const hang = (x, y, z, length, { leaves = 0, thick = 0.0028, size = 0.04, warm = 0.5, tone = above, free = false } = {}) => {
    const bend = wobble(random), turn = wobble(random), n = Math.max(4, Math.ceil(length / 0.13)), points = [], drift = between(0.02, 0.07);
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * length;
      const p = new Vector3(x + bend(s * 1.4) * drift * s ** 0.6, y - s, z + turn(s * 1.4) * drift * s ** 0.6);
      if (!free && hung(p)) return;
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
  /** Longer and fuller shoots, from pictures of several leaves: `length` metres down from p. out: roughly where it faces */
  const strand = (p, length, { out = null, tone = above, free = false, size = 0.9 } = {}) => {
    const swing = (y) => Math.min(1, ((p.y - y) / 3) ** 2 * 1.4), at = p.clone();
    for (let left = length; left > 0.12;) {
      const long = Math.min(size * between(0.75, 1.05), Math.max(left, 0.3)), a = out ? Math.atan2(out.z, out.x) + between(-0.9, 0.9) : between(0, 6.283), face = new Vector3(Math.cos(a), 0, Math.sin(a));
      const way = new Vector3(between(-0.05, 0.05), -1, between(-0.05, 0.05)).normalize(), end = at.clone().addScaledVector(way, long);
      if (!free && (hung(at) || hung(end))) return;
      const kind = LEAVES.strand[(left < 0.9 * size ? (random() < 0.5 ? 0 : 2) : 1) + (random() < 0.5 ? 3 : 0)]; // thinner at the end
      green.leaf(kind, at, way, face, long, { rows: 1, fold: 0.5, curl: 0, normal: face.clone().addScaledVector(UP, 0.4).normalize(), swing: [swing(at.y), swing(end.y)], tone: tone * between(0.75, 1.2), warm: between(0, 0.2) });
      at.copy(end).addScaledVector(way, -0.07);
      left -= long - 0.07;
    }
  };
  /**
   * Ivy hanging in thick and thin places from a line, a to b (a beam's edge, a pipe). drop: how far the longest shoots reach;
   * they stop at `low`. gaps: 0 = a closed curtain, 1 = a few tufts
   */
  const curtain = (a, b, { drop = 2, full = 1, gaps = 0.5, low = 3.3, out = null, loose = 0.09, free = false, tone = above } = {}) => {
    const long = a.distanceTo(b), groups = wobble(random), way = b.clone().sub(a).normalize();
    const here = (t) => Math.max(0, Math.min(1, 1 - gaps * 0.75 + groups(t * long * 1.1) * (0.35 + gaps))) * Math.min(1, 5 * t, 5 * (1 - t));
    const start = (t) => a.clone().lerp(b, t).add(new Vector3(between(-loose, loose), between(-0.05, 0.05), between(-loose, loose)));
    const face = () => (out ?? new Vector3(-way.z, 0, way.x).multiplyScalar(random() < 0.5 ? -1 : 1)).clone().add(new Vector3(between(-0.6, 0.6), 0, between(-0.6, 0.6))).normalize();
    for (let i = many(long * full * 7); i > 0; i--) {
      const t = random(), k = here(t), p = start(t), f = face();
      if (random() > k) continue;
      const reach = (l) => Math.min(l, p.y - low);
      if (random() < 0.42) {
        const size = Math.min(between(0.45, 0.95) * (0.55 + 0.45 * k), reach(9));
        if (size > 0.25 && (free || !hung(p.clone().addScaledVector(UP, -size)))) green.leaf(pick(LEAVES.thatch), p.addScaledVector(UP, 0.05), new Vector3(f.x * 0.12, -1, f.z * 0.12).normalize(), f, size, { fold: -0.15, curl: 0.05, normal: f.clone().addScaledVector(UP, 0.5).normalize(), swing: [0, 0.12], shade: [0.8, 1], tone: tone * between(0.7, 1.15), warm: between(0, 0.2) });
      } else strand(p, reach(drop * k * (0.2 + 0.8 * random() ** 1.7)), { out: f, free, tone });
    }
    for (let i = many(long * full * 3.2); i > 0; i--) { // single leaves around them, and bare roots
      const t = random(), k = here(t), p = start(t), leafy = random() < 0.7, l = Math.min(drop * (0.15 + random() ** 1.6) * (0.4 + 0.7 * k), p.y - low);
      if (l > 0.15 && random() < 0.25 + k) hang(p.x, p.y, p.z, l, { leaves: leafy ? between(14, 26) : 0, size: 0.085, thick: 0.0024, free, tone });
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
  /**
   * A climber on a wall from (u, y), heading: an angle, 0 along the wall. Leaves get smaller and fewer towards its ends.
   * leaves: how many per metre, sprigs: how many pictures of several leaves per metre, for thick places
   */
  const climb = (on, u, y, heading, length, { kinds = LEAVES.ivy, size = 0.05, leaves = 20, branches = 1.6, thick = 0.006, wander = 1, bare = 0, sprigs = 0 } = {}) => {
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
        const dir = on.along.clone().multiplyScalar(Math.cos(a) * (1 - droop)).addScaledVector(UP, Math.sin(a) * (1 - droop) - droop).addScaledVector(on.out, between(0.1, 0.55)).normalize();
        const from = 0.008 + between(0, 0.04), stalk = l * between(0.1, 1.3); // leaves stand off the stem on stalks
        green.leaf(pick(random() < 0.05 ? LEAVES.old : kinds), on.at(u + Math.cos(a) * stalk, Math.max(0.02, y + Math.sin(a) * stalk * 0.7), from), dir,
          on.out.clone().addScaledVector(UP, between(0.1, 0.9)).addScaledVector(on.along, between(-0.5, 0.5)), l, { tone: between(0.6, 1.1), warm: between(0, 0.22), curl: between(0.05, 0.45), fold: between(0.05, 0.35), swing: 0.06, rows: 1 });
        on.sheet?.dab(u + Math.cos(a) * (stalk + l * 0.3), y - l * 0.6, l * 1.4, 2, 0.4);
      }
      if (random() < sprigs * step * (1.2 - t)) {
        const a = way + between(-1.3, 1.3), l = between(0.24, 0.42) * (1 - 0.35 * t), low = Math.min(1, 0.45 + y * 0.5);
        if (!on.blocked(u + Math.cos(a) * l * 1.2, y + Math.sin(a) * l) && y + Math.sin(a) * l > 0) {
          green.leaf(pick(LEAVES.sprig), on.at(u, y, between(0.01, 0.07)), on.along.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)).addScaledVector(on.out, between(0.02, 0.3)).normalize(), on.out.clone().addScaledVector(on.along, between(-0.4, 0.4)), l,
            { rows: 1, fold: between(-0.2, 0.2), normal: on.out.clone().addScaledVector(UP, 0.5).normalize(), shade: [0.6 * low, 1.1 * low], tone: between(0.55, 1.15), warm: between(0, 0.18), swing: [0, 0.05] });
          on.sheet?.dab(u + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, l * 0.6, 2, 0.5);
        }
      }
      if (random() < branches * step && t < 0.8) young.push([u, y, way + between(0.4, 1) * (random() < 0.5 ? -1 : 1), (length - s) * between(0.35, 0.8)]);
    }
    if (points.length > 2) green.stem(coarser(points), thick, thick * 0.35, { warm: 0.35, tone: 0.6 });
    for (const [bu, by, way, l] of young) if (l > 0.15) climb(on, bu, by, way, l, { kinds, size: size * 0.9, leaves, branches: branches * 0.6, thick: thick * 0.7, wander, sprigs });
  };
  /** Ivy grown thick on a wall at u, about `wide` and `tall` metres: climbers from the floor, close together, highest in the middle */
  const cover = (on, u, wide, tall, { full = 1 } = {}) => {
    for (let i = many(wide * 5.5 * full); i > 0; i--) {
      const side = between(-1, 1) * random() ** 0.4;
      climb(on, u + side * wide * 0.5, 0.03, UPWARD - side * between(-0.1, 0.5), tall * (1.1 - 0.65 * Math.abs(side)) * between(0.45, 1.15), { sprigs: 9, leaves: 22, size: 0.06, branches: 1.5 });
    }
  };

  /**
   * A vine wound round a cable between two distances along it, with shoots hanging down. curve: the cable, radius: the cable's.
   */
  const twine = (curve, radius, from, to, { leaves = 60, size = 0.1, shoots = 4.5, longest = 1.1, tone = above, free = false } = {}) => {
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
      if (!free && hung(q)) { if (points.length > 2) break; next = s; continue; }
      points.push(q);
      while (next < s) {
        next += between(0.3, 1.7) / (leaves * (0.12 + 1.5 * full * full) * Math.max(0.2, amount));
        const b = between(0, 6.283), dir = side.clone().multiplyScalar(Math.cos(b)).addScaledVector(over, Math.sin(b)).addScaledVector(way, between(-0.6, 0.6));
        dir.y -= 0.7;
        green.leaf(pick(random() < 0.05 ? LEAVES.old : LEAVES.ivy), q, dir.normalize(), new Vector3(dir.x * 0.7 + between(-0.3, 0.3), 1, dir.z * 0.7 + between(-0.3, 0.3)), size * between(0.5, 1.3) * (0.6 + 0.4 * full), { tone: tone * between(0.6, 1.3), warm: between(0, 0.2), curl: between(0.1, 0.5), swing: 0.08, rows: 1 });
      }
      if (random() < shoots * 0.055 * full) {
        const l = Math.min(longest * (0.12 + 0.88 * random() ** 2.2), q.y - 3.3); // most stay short: even lengths look like a comb
        if (l > 0.5 && random() < 0.6) strand(q, l, { tone, free });
        else if (l > 0.12) hang(q.x, q.y, q.z, l, { leaves: between(13, 24), size: size * 0.95, thick: 0.002, tone, free });
      }
    }
    if (points.length > 3) green.stem(coarser(points), 0.0035, 0.002, { tone: 0.7, warm: 0.4 });
  };

  return { between, pick, many, grow, clump, deadLeaf, fallen, weeds, straight, carpet, island, bank, bush, hang, strand, curtain, wall, roomlet, climb, cover, twine, flat };
}
