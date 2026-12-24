import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Mesh, Vector3 } from 'three';
import { GRID, KEEP_CLEAR, ROOM } from './plan.js';

// What hangs over the space: cables draped over the beams, and vent pipes in the gap above them.
// Everything becomes one mesh. `tone` is how pale each part is.

const PIPES = [
  // High along each long wall
  { radius: 0.45, tone: 0.3, collar: 1.65, path: [[-12.5, 6.9, 16.6], [-12.5, 6.9, -16.6]] },
  { radius: 0.36, tone: 0.3, collar: 1.65, path: [[12.6, 10, -1.6], [12.6, 6.2, -1.6], [12.6, 6.2, -16.6]] },
  // In the gap above the grid
  { radius: 0.4, tone: 0.28, collar: 1.65, path: [[-13.3, 9.1, -1.65], [5, 9.1, -1.65], [5, 9.1, -16.6]] },
  { radius: 0.09, tone: 0.2, collar: 3.3, path: [[12.95, 7.3, 16.6], [12.95, 7.3, -16.6]] },
  { radius: 0.06, tone: 0.2, collar: 3.3, path: [[12.98, 7.05, 16.6], [12.98, 7.05, -16.6]] },
];
// Where cables gather: x, z, spread in metres, how many
const CABLES = [[-1.4, 4.4, 2.4, 5], [1.8, 0.4, 2.4, 5], [-6.4, -0.5, 2.2, 4], [0.6, -5.5, 3.4, 6], [6.6, 6.4, 2, 3], [-6, 9, 1.8, 2.5], [-3, -11, 3.2, 4], [6.5, -8, 3, 4]];
const LOWEST = 4.1; // no cable hangs lower than this

function tubes() {
  const position = [], normal = [], tone = [], index = [];
  // radius: a number, or a list of [distance along, radius] for pipes with collars
  const add = (points, radius, shade, { sides = 5, step = 0.22 } = {}) => {
    const curve = new CatmullRomCurve3(points, false, 'centripetal');
    const length = curve.getLength();
    const rings = Array.isArray(radius) ? radius.map(([s, r]) => [s / length, r])
      : Array.from({ length: Math.max(3, Math.ceil(length / step)) + 1 }, (_, i) => [i / Math.max(3, Math.ceil(length / step)), radius]);
    const plain = Math.min(...rings.map(([, r]) => r)) + 1e-4;
    const tangent = new Vector3(), side = new Vector3(), up = new Vector3(), at = new Vector3(), out = new Vector3();
    curve.getTangentAt(0, tangent);
    side.set(Math.abs(tangent.x) < 0.8 ? 1 : 0, 0, Math.abs(tangent.x) < 0.8 ? 0 : 1);
    const first = position.length / 3;
    rings.forEach(([t, r], i) => {
      t = Math.min(1, Math.max(0, t));
      curve.getPointAt(t, at);
      curve.getTangentAt(t, tangent);
      side.addScaledVector(tangent, -side.dot(tangent)).normalize(); // carried along, so the tube never twists
      up.crossVectors(tangent, side);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        position.push(at.x + out.x * r, at.y + out.y * r, at.z + out.z * r);
        normal.push(out.x, out.y, out.z);
        tone.push(Array.isArray(radius) && r > plain ? shade * 0.4 : shade); // collars are darker
        if (i) {
          const a0 = first + (i - 1) * sides + k, a1 = first + (i - 1) * sides + ((k + 1) % sides);
          index.push(a0, a1, a0 + sides, a1, a1 + sides, a0 + sides);
        }
      }
    });
  };
  const build = () => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
    g.setAttribute('tone', new Float32BufferAttribute(tone, 1));
    g.setIndex(index);
    return g;
  };
  return { add, build };
}

// A pipe through corner points: straight runs, rounded elbows, a raised collar at every joint.
function pipe(add, corners, r, shade, collar) {
  const points = [];
  const bend = r * 2.2;
  corners = corners.map((c) => new Vector3(...c));
  corners.forEach((c, i) => {
    if (!i || i === corners.length - 1) return points.push(c);
    const back = corners[i - 1].clone().sub(c).normalize(), on = corners[i + 1].clone().sub(c).normalize();
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      points.push(c.clone().addScaledVector(back, bend * (1 - t) ** 2).addScaledVector(on, bend * t ** 2));
    }
  });
  const length = new CatmullRomCurve3(points, false, 'centripetal').getLength();
  const rings = [];
  const lip = r * 0.09, half = 0.045;
  for (let s = 0; s < length; s += 0.12) {
    const near = Math.round(s / collar) * collar;
    if (Math.abs(s - near) > half * 2) rings.push([s, r]);
  }
  for (let s = 0; s <= length; s += collar) rings.push([s - half - 0.004, r], [s - half, r + lip], [s + half, r + lip], [s + half + 0.004, r]);
  add(points, rings.filter(([s]) => s >= 0 && s <= length).sort((a, b) => a[0] - b[0]), shade, { sides: 18 });
}

/**
 * sockets: [{ at, out }] on the pile of screens in the corner, where cables from up here plug in (src/corner.js).
 * Returns {
 *   meshes, update(time, dt, eye),
 *   routes: [{ points, radius }] every cable's path (Vector3s from one end to the other), for the vines (src/growth.js)
 * }
 */
export function buildOverhead({ material, random, sockets }) {
  const { add, build } = tubes();
  const routes = [];
  const beams = { top: GRID.top, bottom: GRID.bottom, z: GRID.across };
  const between = (a, b) => a + (b - a) * random();
  const pick = (list) => list[Math.floor(random() * list.length)];

  for (const p of PIPES) pipe(add, p.path, p.radius, p.tone, p.collar);

  const thickness = () => pick([0.007, 0.007, 0.009, 0.009, 0.012, 0.012, 0.018, 0.024, 0.032, 0.042]);
  const thin = () => pick([0.006, 0.007, 0.009]);
  const shade = () => between(0.006, 0.022);
  const top = beams.top + 0.04, under = beams.bottom;
  // A cable that would run through a light is left out.
  const cable = (points, radius, options) => {
    const curve = new CatmullRomCurve3(points, false, 'centripetal');
    const blocked = curve.getPoints(points.length * 6).some((p) => KEEP_CLEAR.some(([x, z, w, d, low]) => p.y > low && Math.abs(p.x - x) < w && Math.abs(p.z - z) < d));
    if (!blocked) {
      add(points, radius, shade(), options);
      routes.push({ points, radius });
    }
    return !blocked;
  };
  const nearestBeam = (z, skip = 0) => beams.z[Math.min(beams.z.length - 1, Math.max(0,
    beams.z.reduce((best, b, i) => (Math.abs(b - z) < Math.abs(beams.z[best] - z) ? i : best), 0) + skip))];

  // Out of the ceiling, over the beam, down its side, then whatever comes next.
  const over = (x, z, way) => [
    new Vector3(x + between(-0.9, 0.9), ROOM.height + 0.1, z - way * between(0.5, 1.5)),
    new Vector3(x + between(-0.2, 0.2), top + between(0.15, 0.5), z - way * between(0.3, 0.6)),
    new Vector3(x, top, z), new Vector3(x, under + 0.1, z + way * 0.17),
  ];

  for (const [cx, cz, spread, amount] of CABLES) {
    const spot = () => [cx + between(-spread, spread), nearestBeam(cz + between(-spread, spread))];

    // Bundles slung from one beam to another
    for (let i = 0; i < amount * 3.2; i++) {
      const [x0, z0] = spot();
      const same = random() < 0.6; // along one beam, or across to another
      const x1 = x0 + (same ? between(2.4, 5.4) * pick([-1, 1]) : between(1.2, 3.6) * pick([-1, 1]));
      const z1 = same ? z0 : nearestBeam(z0, pick([-2, -1, -1, 1, 1, 2]));
      const way = Math.sign(z1 - z0) || pick([-1, 1]);
      const sag = Math.min(between(0.5, 2.7), 0.55 * Math.hypot(x1 - x0, z1 - z0)), // never a narrow hairpin
        strands = Math.round(between(2, 8));
      for (let s = 0; s < strands; s++) {
        const drop = Math.min(sag * between(0.75, 1.2), under - LOWEST);
        const ax = x0 + between(-0.16, 0.16), bx = x1 + between(-0.16, 0.16), skew = between(0.8, 1.25);
        const points = over(ax, z0, way);
        for (let k = 1; k < 8; k++) {
          const t = (k / 8) ** skew;
          points.push(new Vector3(ax + (bx - ax) * t + between(-0.06, 0.06), under - drop * 4 * t * (1 - t) + between(-0.05, 0.05),
            z0 + way * 0.17 + (z1 - z0 - way * 0.34) * t + between(-0.07, 0.07)));
        }
        points.push(...over(bx, z1, same ? way : -way).reverse());
        cable(points, thickness());
      }
    }

    // A few loose ends: thin audio cables with a silver plug, kept above the slung ones
    for (let i = 0; i < amount * 1.1; i++) {
      const [x, z] = spot();
      const way = pick([-1, 1]), length = between(0.35, 1.1);
      const points = over(x, z, way);
      let px = x, pz = z + way * 0.17;
      const lean = between(-0.05, 0.05);
      for (let k = 1; k <= 6; k++) {
        px += lean * 0.5 + between(-0.02, 0.02);
        pz += between(-0.02, 0.02);
        points.push(new Vector3(px, under - (length * k) / 6, pz));
      }
      if (cable(points, thin())) {
        const end = points.at(-1), down = (d) => new Vector3(end.x, end.y - d, end.z);
        add([end, down(0.05)], 0.013, 0.5, { sides: 6 });
        add([down(0.05), down(0.085)], 0.006, 0.6);
      }
    }

    // Slack wound round itself just under the beam
    for (let i = 0; i < amount * 1.6; i++) {
      const [x, z] = spot();
      const way = pick([-1, 1]), points = over(x, z, way);
      const turns = between(1.4, 3.2), r = between(0.22, 0.5), facing = between(0, Math.PI);
      const n = Math.ceil(turns * 8);
      for (let k = 0; k <= n; k++) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 2, rr = r * between(0.8, 1.2), along = Math.cos(a) * rr + (k / n - 0.5) * 0.5;
        points.push(new Vector3(x + Math.cos(facing) * along, under - r * 1.1 + Math.sin(a) * rr, z + way * 0.3 + Math.sin(facing) * along * 0.6));
      }
      points.push(...over(x + between(-0.4, 0.4), z, way).reverse()); // tucked back up, so no end shows
      cable(points, thickness(), { step: 0.12 });
    }
  }
  const mesh = new Mesh(build(), material({
    attributes: 'attribute float tone; varying float vTone;', vertex: 'vTone = tone;',
    head: 'varying float vTone;', surface: 'albedo = vTone;',
  }));
  return { meshes: [mesh], update() {}, routes };
}
