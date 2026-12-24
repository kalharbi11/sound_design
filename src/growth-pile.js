import { Vector3 } from 'three';
import { BLADE, FERNS, GRASS, MOSS, SORREL, UPWARD, WEED } from './growth-forms.js';
import { LEAVES } from './growth-plants.js';
import { ROOM } from './plan.js';

// What grows on and around the televisions and instruments in the corner. It works from the list of flat tops (ledges) and of
// what stands on the floor (footprints), so it follows whatever is there: tops with room on them get something, the best few
// a lot. Ivy goes over the sides and the back. In front only a few shoots by the edges, so the screens stay clear.

// ---- Numbers to tune -----------------------------------------------------------------------------------------------
const SHARE = 0.55;     // of the tops that get something
const LUSH = 3;         // of them get a lot
const ROOMY = 0.045;    // square metres of free top it takes
// -------------------------------------------------------------------------------------------------------------------

const W = ROOM.width / 2, D = ROOM.depth / 2;

/** ledges, footprints: from src/corner.js; form: forms() */
export function growOnPile({ ledges, footprints, form, green, random, amount }) {
  const { between, pick, many, grow, clump, deadLeaf, fallen, strand, hang, climb, flat, carpet } = form;
  const world = (l, u, v, y = 0) => { const c = Math.cos(l.turn ?? 0), s = Math.sin(l.turn ?? 0); return new Vector3(l.x + u * c + v * s, y, l.z - u * s + v * c); };
  const within = (l, p, by = 0) => { const c = Math.cos(l.turn ?? 0), s = Math.sin(l.turn ?? 0), x = p.x - l.x, z = p.z - l.z; return Math.abs(x * c - z * s) < l.width / 2 + by && Math.abs(x * s + z * c) < l.depth / 2 + by; };
  const covered = (l, p) => ledges.some((o) => o !== l && o.y > l.y + 0.03 && within(o, p, 0.02)); // something stands there
  const solid = (p) => Math.abs(p.x) > W - 0.02 || Math.abs(p.z) > D - 0.02 || ledges.some((o) => o.y > p.y + 0.01 && within(o, p, -0.01));
  // Sides of a set: along it (local x, z), how long, how far from the middle. A set looks along its own z, turned by `turn`.
  const sides = (l) => {
    const all = [[0, 1, l.width, l.depth / 2], [0, -1, l.width, l.depth / 2], [1, 0, l.depth, l.width / 2], [-1, 0, l.depth, l.width / 2]].map(([u, v, long, off]) => ({ u, v, long, off, out: world({ x: 0, z: 0, turn: l.turn }, u, v) }));
    const hall = new Vector3(-4 - l.x, 0, -7 - l.z).normalize();
    const front = all[0].out.dot(hall) > 0.1 ? all[0] : all.reduce((a, b) => (b.out.dot(hall) > a.out.dot(hall) ? b : a));
    return { front, rest: all.filter((s) => s !== front) };
  };
  const edge = (l, s, t, by = 0.015) => world(l, s.u * (s.off + by) + s.v * t * s.long / 2, s.v * (s.off + by) + s.u * t * s.long / 2, l.y);

  const tops = ledges.map((l) => {
    let open = 0;
    for (let i = 0; i < 25; i++) if (!covered(l, world(l, ((i % 5 + 0.5) / 5 - 0.5) * l.width, ((Math.floor(i / 5) + 0.5) / 5 - 0.5) * l.depth))) open++;
    const room = l.width * l.depth * open / 25;
    return { l, room, good: room * between(0.6, 1.4) };
  }).filter((t) => t.room > ROOMY).sort((a, b) => b.good - a.good);

  const lush = [];
  for (const { l, room } of tops.slice(0, Math.ceil(ledges.length * SHARE * Math.min(1.4, amount)))) {
    const much = lush.length < LUSH && !lush.some((o) => Math.hypot(o.x - l.x, o.y - l.y, o.z - l.z) < 0.9), k = much ? 1 : 0.4, { front, rest } = sides(l);
    if (much) lush.push(l);
    // Most of it to the back and to one side; nothing on what is covered by something else
    const lean = between(-0.35, 0.35), spot = () => {
      const p = world(l, (Math.max(-1, Math.min(1, between(-1, 1) * (much ? 1 : 0.6) + lean)) * 0.47) * l.width, (random() ** (much ? 0.9 : 0.6) - 0.5) * 0.94 * l.depth, l.y);
      if (front.v !== 1) p.lerp(world(l, 0, 0, l.y).addScaledVector(front.out, -front.off * 0.5), 0.15);
      return covered(l, p) ? null : p;
    };
    const place = (n, each) => { for (let i = many(n * room / 0.35); i > 0; i--) { const p = spot(); if (p) each(p); } };
    place(50 * k, (p) => grow(MOSS, p.x, p.z, { y: p.y - 0.004, size: between(2.4, 5), lean: 0.4, tone: between(0.7, 1.3), warm: between(0, 0.35) }));
    place(34 * k, (p) => green.leaf(pick(LEAVES.turf), p, new Vector3(between(-0.3, 0.3), 1, between(-0.3, 0.3)).normalize(), new Vector3(between(-1, 1), 0.2, between(-1, 1)), between(0.07, 0.17) * (0.6 + 0.6 * k), { rows: 1, normal: new Vector3(between(-0.4, 0.4), 1, between(-0.4, 0.4)).normalize(), shade: [0.45, 1], tone: between(0.8, 1.3), warm: between(0, 0.3) }));
    place(22 * k, (p) => grow(pick([BLADE, BLADE, SORREL, SORREL, GRASS]), p.x, p.z, { y: p.y, size: between(0.6, 1.1) }));
    place(much ? 3 : 0.6, (p) => grow(FERNS, p.x, p.z, { y: p.y, size: between(0.45, 0.85), lean: 0.3 }));
    place(much ? 2 : 0.5, (p) => grow(WEED, p.x, p.z, { y: p.y, size: between(0.6, 1) }));
    place(18 * k, (p) => deadLeaf(p.x, p.y, p.z));
    // Ivy lying on it and going over the sides
    const over = (s, t, length) => {
      const p = edge(l, s, t);
      if (solid(p) || covered(l, edge(l, s, t, -0.04))) return;
      let free = 0;
      while (free < length && !solid(new Vector3(p.x, l.y - free - 0.08, p.z)) && l.y - free > 0.05) free += 0.08;
      if (free < 0.12) return;
      if (free > 0.3) strand(p, free, { out: s.out, free: true, size: between(0.45, 0.7), tone: between(0.6, 1) });
      else hang(p.x, p.y, p.z, free, { leaves: 26, size: 0.055, thick: 0.002, tone: 0.8, free: true });
      const long = between(0.2, 0.34), along = world({ x: 0, z: 0, turn: l.turn }, s.v, s.u).multiplyScalar(between(-0.5, 0.5)), tone = between(0.55, 1), warm = between(0, 0.18);
      green.leaf(pick(LEAVES.thatch), edge(l, s, t, 0.02 - long).setY(l.y + 0.05), s.out.clone().add(along).normalize(), new Vector3(0, 1, 0), long, { fold: -0.15, curl: 0.12, tone, warm }); // on top
      if (free > 0.22) green.leaf(pick(LEAVES.thatch), edge(l, s, t, between(0.01, 0.05)).setY(l.y + 0.05), new Vector3(along.x, -1, along.z).normalize(), s.out, Math.min(free, between(0.25, 0.5)), { fold: -0.15, curl: 0, normal: s.out.clone().add(new Vector3(0, 0.5, 0)).normalize(), tone, warm }); // and down the side
    };
    for (const s of rest) for (let i = many(s.long * 9 * k); i > 0; i--) over(s, between(-1, 1), (much ? 1.3 : 0.7) * (0.2 + 0.8 * random() ** 1.5));
    for (let i = many(much ? 3 : 1); i > 0; i--) { // past the edges of the screen
      const t = (random() < 0.5 ? -1 : 1) * between(0.8, 0.98), p = edge(l, front, t);
      if (!solid(p.clone().setY(l.y - 0.1))) hang(p.x, p.y, p.z, between(0.1, 0.38), { leaves: 24, size: 0.05, thick: 0.002, tone: 0.9, free: true });
    }
  }

  // Round what stands on the floor: a ragged fringe, thickest where the walls' water collects behind it, and ivy up the sides
  for (const l of footprints) {
    const { rest } = sides(l), around = 2 * (l.width + l.depth), all = [...rest, ...rest, sides(l).front]; // less in front
    const where = () => {
      const s = pick(all), far = random() ** 1.6, p = edge(l, s, between(-1, 1), 0.02 + far * 0.4).setY(0);
      return Math.abs(p.x) > W - 0.05 || Math.abs(p.z) > D - 0.05 || footprints.some((o) => within(o, p)) ? null : { x: p.x, z: p.z, near: (1 - far) * 0.6, out: s.out };
    };
    carpet(where, around * 0.3, { high: 0.36, ferns: 1.4, ivy: 0.7 });
    for (let i = many(around * 0.5); i > 0; i--) { const p = where(); if (p) clump(pick([GRASS, WEED, FERNS]), p.x, p.z, { size: between(0.6, 1.1), around: 1 }); }
    fallen(l.x, l.z, Math.max(l.width, l.depth) * 0.9, 5);
    const top = Math.max(0.3, ...ledges.filter((o) => within(l, o, -0.1)).map((o) => o.y).sort((a, b) => a - b).slice(0, 1));
    for (const s of rest) if (random() < 0.55 * amount && !solid(edge(l, s, 0, 0.05).setY(0.2))) {
      const side = flat((u, y, o) => edge(l, s, 2 * u / s.long, o + 0.004).setY(y), world({ x: 0, z: 0, turn: l.turn }, s.v, s.u).toArray(), s.out.toArray(), null, (u, y) => Math.abs(u) > s.long / 2 || y > top);
      climb(side, between(-0.3, 0.3) * s.long, 0.02, UPWARD, between(0.7, 1.7), { leaves: 46, branches: 2.4, size: 0.05 });
    }
  }
}
