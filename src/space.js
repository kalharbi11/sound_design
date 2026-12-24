import {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, Float32BufferAttribute, FogExp2, HemisphereLight, InstancedMesh,
  Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import { blocks as cornerBlocks, buildCorner } from './corner.js';
import { shell } from './ground.js';
import { blocks as bushes, buildGrowth } from './growth.js';
import { buildOverhead } from './overhead.js';
import { buildPanels, layout, metalParts, PANEL } from './panels.js';
import { DOOR, DOWN, GRID, HAZE, NICHE, NICHE_LIGHT, randomizer, ROOM, STRIP, TILE } from './plan.js';
import { f, makeMaterials, NICHE_STRIP } from './shader.js';

// The space: a dark, foggy hall with cables and pipes overhead, and three small rooms behind doorways in the right wall.
// This file builds the shell, the black grid and the lights, and puts the other parts together. The numbers are in src/plan.js.

const EXPOSURE = 1;
const PLACES = layout(NICHE, DOOR, ROOM.width / 2); // the panels and signs

// The hall's floor, walls and ceiling with the small rooms opening off it, all facing inwards.
function shellGeometry() {
  const position = [], normal = [], index = [];
  const lap = 0.002; // pieces overlap by a hair, or the background shows through as specks where they meet
  const quad = (o, u, v) => {
    const first = position.length / 3, n = new Vector3(...u).cross(new Vector3(...v)).normalize();
    const p = lap / Math.hypot(...u), q = lap / Math.hypot(...v);
    for (const [a, b] of [[-p, -q], [1 + p, -q], [1 + p, 1 + q], [-p, 1 + q]]) {
      position.push(...o.map((c, i) => c + a * u[i] + b * v[i]));
      normal.push(...n);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  // A wall of a small room, from corner o along u and v, with a hole for its panel if it has one
  const holed = (o, u, v, panel) => {
    if (!panel) return quad(o, u, v);
    const a = 0.5 - PANEL.width / 2 / Math.hypot(...u), high = Math.hypot(...v);
    const low = (PANEL.middle - PANEL.height / 2) / high, top = (PANEL.middle + PANEL.height / 2) / high;
    const part = (a0, a1, b0, b1) => quad(o.map((c, i) => c + a0 * u[i] + b0 * v[i]), u.map((c) => c * (a1 - a0)), v.map((c) => c * (b1 - b0)));
    part(0, a, 0, 1);
    part(1 - a, 1, 0, 1);
    part(a, 1 - a, 0, low);
    part(a, 1 - a, top, 1);
  };
  const wall = ROOM.width / 2, end = ROOM.depth / 2, half = NICHE.width / 2;
  const X = [ROOM.width, 0, 0], Y = [0, ROOM.height, 0], Z = [0, 0, ROOM.depth];
  quad([-wall, 0, -end], Z, X); // floor
  quad([-wall, ROOM.height, -end], X, Z); // ceiling
  quad([-wall, 0, -end], X, Y); // far wall
  quad([-wall, 0, end], Y, X); // wall by the start
  quad([-wall, 0, -end], Y, Z); // left wall
  // The hall's right wall, and the inner side of the same wall in each small room, with the doorways left out
  const inner = wall + DOOR.thick, deep = NICHE.depth - DOOR.thick, way = DOOR.width / 2;
  const outside = (from, to, bottom, top) => quad([wall, bottom, from], [0, 0, to - from], [0, top - bottom, 0]);
  const within = (from, to, bottom, top) => quad([inner, bottom, from], [0, top - bottom, 0], [0, 0, to - from]);
  let z = -end;
  for (const mid of NICHE.at) {
    outside(z, mid - way, 0, DOOR.height);
    z = mid + way;
    within(mid - half, mid - way, 0, DOOR.height);
    within(mid + way, mid + half, 0, DOOR.height);
    within(mid - half, mid + half, DOOR.height, NICHE.height);
    // The doorway through the wall
    quad([wall, 0, mid - way], [0, 0, DOOR.width], [DOOR.thick, 0, 0]);
    quad([wall, DOOR.height, mid - way], [DOOR.thick, 0, 0], [0, 0, DOOR.width]);
    quad([wall, 0, mid - way], [DOOR.thick, 0, 0], [0, DOOR.height, 0]);
    quad([inner, 0, mid + way], [-DOOR.thick, 0, 0], [0, DOOR.height, 0]);
    // The room behind it
    const across = [0, 0, NICHE.width], into = [deep, 0, 0], up = [0, NICHE.height, 0];
    const on = (side) => PLACES.panels.find((p) => p.mid === mid && p.side === side);
    quad([inner, 0, mid - half], across, into);
    quad([inner, NICHE.height, mid - half], into, across);
    holed([inner, 0, mid - half], into, up, on('left'));
    holed([inner + deep, 0, mid - half], across, up, on('front'));
    holed([inner + deep, 0, mid + half], [-deep, 0, 0], up, on('right'));
  }
  outside(z, end, 0, DOOR.height);
  outside(-end, end, DOOR.height, ROOM.height);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

// parts: [x, y, z, width, height, depth, turn]
function boxes(parts, material, geometry = new BoxGeometry()) {
  const mesh = new InstancedMesh(geometry, material, parts.length);
  const matrix = new Matrix4(), turn = new Quaternion(), up = new Vector3(0, 1, 0);
  parts.forEach(([x, y, z, w, h, d, angle = 0], i) => {
    mesh.setMatrixAt(i, matrix.compose(new Vector3(x, y, z), turn.setFromAxisAngle(up, angle), new Vector3(w, h, d)));
  });
  mesh.frustumCulled = false;
  return mesh;
}

// For each flickering strip, its brightness over time: still for a while, then two to four uneven dips.
function flickering() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const between = (a, b) => a + (b - a) * Math.random();
  return STRIP.flicker.map(() => {
    let dips = [], next = between(2, STRIP.calm[1]);
    return (time) => {
      if (still) return 1;
      if (time > next) {
        dips = [];
        let at = time;
        for (let n = Math.floor(between(2, 5)); n > 0; n--) {
          const end = at + between(0.05, 0.16);
          dips.push([at, end, between(0.1, 0.6)]);
          at = end + between(0.3, 0.6); // under three a second, easy on sensitive eyes
        }
        next = at + between(...STRIP.calm);
      }
      return dips.find(([from, to]) => time >= from && time < to)?.[2] ?? 1;
    };
  });
}

// The bright plastic of a strip light: two tubes behind milky ribs, between dark end caps
const stripFace = (power) => ({
  glows: true,
  attributes: 'varying float vPower;',
  vertex: `vPower = ${power};`,
  head: 'varying float vPower;',
  surface: /* glsl */`
    vec2 size = vec2(${f(STRIP.width)}, ${f(STRIP.length)});
    vec2 at = (vUv - 0.5) * size;
    vec2 rib = at * vec2(90.0, 45.0);
    float seen = 1.0 - smoothstep(0.25, 0.7, max(fwidth(rib.x), fwidth(rib.y)));
    float ribs = (0.5 + 0.5 * cos(rib.x * 6.2832)) * (0.6 + 0.4 * cos(rib.y * 6.2832));
    float tube = abs(abs(at.x) - size.x * 0.22) / (size.x * 0.16);
    float milky = 0.62 + 0.38 * exp(-tube * tube);
    float ends = smoothstep(0.0, 0.22, size.y * 0.5 - abs(at.y) - 0.03);
    float stains = 0.82 + 0.3 * (texture2D(uGrain, vPos.xz * 0.9).g - 0.5);
    emit = uLight * ${f(STRIP.face)} * milky * mix(0.16, 1.0, ends) * stains * (1.0 + 0.5 * (ribs - 0.35) * seen) * (0.06 + 0.94 * vPower / ${f(STRIP.light / 2)});
  `,
});
// The small lens of a pointed lamp
const lens = {
  glows: true,
  attributes: 'varying float vPower;',
  vertex: 'vPower = uLampAt[gl_InstanceID].w / (uLampAt[gl_InstanceID].w + 8.0);',
  head: 'varying float vPower;',
  surface: 'emit = uLight * (0.01 + 1.2 * vPower) * mix(1.1, 0.12, smoothstep(0.05, 0.5, length(vUv - 0.5)));',
};

export default {
  room: { ...ROOM, niches: NICHE, door: DOOR },
  start: { x: 0, z: 15 },
  panels: PLACES.panels,
  blocks: [...cornerBlocks, ...bushes], // things to bump into: { x, z, width, depth }
  exposure: EXPOSURE,
  build({ scene, renderer, camera }) {
    // For ordinary materials added later; the room itself works out its own haze.
    scene.background = new Color(0x15171a);
    scene.fog = new FogExp2(0x4b4f55, HAZE.density);
    scene.add(new HemisphereLight(0xe6eeff, 0x50555c, 1.2));

    const { material, uniforms, update } = makeMaterials(renderer);
    const { width, depth, height } = ROOM;
    const walls = new Mesh(shellGeometry(), material(shell));
    walls.renderOrder = 1; // drawn last, so hidden parts of the room cost nothing
    scene.add(walls);

    const metal = [];
    for (const [x, z] of STRIP.at) {
      const { width: w, length: l, housing: h, y } = STRIP;
      metal.push([x, y + h / 2 + 0.012, z, w + 0.1, h, l + 0.08]);
      for (const end of [-1, 1]) metal.push([x, (y + h + height) / 2, z + end * l * 0.38, 0.018, height - y - h, 0.018]);
    }
    // The grid: main beams over the wall joints, lighter ones lengthways, hangers up to the ceiling
    const deep = GRID.top - GRID.bottom;
    for (const z of GRID.across) {
      metal.push([0, GRID.bottom + deep / 2, z, width, deep, 0.2]);
      for (const x of GRID.along) metal.push([x, (GRID.top + height) / 2, z, 0.05, height - GRID.top, 0.05]);
    }
    for (const x of GRID.along) metal.push([x, GRID.top - 0.12, 0, 0.14, 0.24, depth]);
    // A thin steel frame around each doorway, wrapping the wall's thickness
    for (const mid of NICHE.at) {
      const { width: w, height: h, thick, frame, proud } = DOOR, x = width / 2 + thick / 2, d = thick + proud * 2;
      for (const side of [-1, 1]) metal.push([x, (h + frame) / 2, mid + side * (w / 2 + frame / 2 - 0.012), d, h + frame, frame]);
      metal.push([x, h + frame / 2 - 0.012, mid, d, frame, w]);
    }

    // The small rooms' strips: x, y, z of the middle of each face
    const nicheStrips = NICHE.at.flatMap((z) => [-0.5, 0.5].map((side) => [NICHE_STRIP.x, NICHE_STRIP.y, z + side * NICHE_LIGHT.apart]));
    for (const [x, y, z] of nicheStrips) metal.push([x, y + STRIP.housing / 2 + 0.012, z, STRIP.length + 0.08, STRIP.housing, STRIP.width + 0.1]);
    metal.push(...metalParts(PLACES));
    const panels = buildPanels({ scene, renderer, material, ...PLACES });

    // Lamp bodies and their small bright lenses
    const bodies = new InstancedMesh(new CylinderGeometry(0.13, 0.17, 0.36, 16), material(), DOWN.at.length);
    const lenses = new InstancedMesh(new CircleGeometry(0.13, 20).rotateX(Math.PI / 2), material(lens), DOWN.at.length);
    const matrix = new Matrix4();
    DOWN.at.forEach(([x, z], i) => {
      bodies.setMatrixAt(i, matrix.makeTranslation(x, DOWN.y + 0.19, z));
      lenses.setMatrixAt(i, matrix.makeTranslation(x, DOWN.y, z));
      metal.push([x, (DOWN.y + 0.2 + height) / 2, z, 0.03, height - DOWN.y - 0.2, 0.03]);
    });
    bodies.frustumCulled = lenses.frustumCulled = false;
    const face = new PlaneGeometry().rotateX(Math.PI / 2);
    const faces = boxes(STRIP.at.map(([x, z]) => [x, STRIP.y, z, STRIP.width, 1, STRIP.length]), material(stripFace('uPower[gl_InstanceID * 2]')), face);
    const nicheFaces = boxes(nicheStrips.map(([x, y, z]) => [x, y, z, STRIP.width, 1, STRIP.length, Math.PI / 2]), material(stripFace(f(NICHE_LIGHT.face * STRIP.light / 2))), face);
    scene.add(boxes(metal, material()), bodies, lenses, faces, nicheFaces);

    // The parts with files of their own. Each gets what the earlier ones hand over.
    const common = { material, renderer };
    const corner = buildCorner({ ...common, random: randomizer(21) });
    const overhead = buildOverhead({ ...common, random: randomizer(3), sockets: corner.sockets });
    const growth = buildGrowth({ ...common, random: randomizer(34), routes: overhead.routes, footprints: corner.footprints, ledges: corner.ledges ?? [] });
    const parts = [corner, overhead, growth];
    for (const part of parts) if (part.meshes.length) scene.add(...part.meshes);

    const flicker = flickering();
    return (time, dt) => {
      update(time, camera.position);
      panels(dt);
      STRIP.flicker.forEach((strip, i) => {
        const power = flicker[i](time) * STRIP.light / 2;
        uniforms.uPower.value[strip * 2] = uniforms.uPower.value[strip * 2 + 1] = power;
      });
      for (const part of parts) part.update(time, dt, camera.position);
    };
  },
};
