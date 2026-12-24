import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Int8BufferAttribute, Matrix4, Mesh, Quaternion, Euler, Uint8BufferAttribute, Vector3 } from 'three';
import { kit } from './corner-kit.js';
import { buildLeads } from './corner-leads.js';
import { hit, hull, inside, litBy } from './corner-light.js';
import { PILE } from './corner-pile.js';
import { printedSheet } from './corner-print.js';
import { paint, SETS } from './corner-sets.js';
import { buildTubes } from './corner-tubes.js';
import { CORNER, randomizer } from './plan.js';

// The pile of old televisions and test equipment in the far left corner, where the music turns frightening.
// This file puts it together. What stands where: corner-pile.js. The things: corner-sets.js, made of the shapes in corner-kit.js.
// The leads between them: corner-leads.js. Their print: corner-print.js. What the screens show: corner-screens.js, drawn by corner-tubes.js. Which screen lights what:
// corner-light.js for the pile itself, screens.js for everything else.

// ---- Numbers to tune ----------------------------------------------------------------------------------------------
const GLOW = 14;     // light the screens throw on the pile
const DUST = 0.5;    // on everything that faces up
const WEAR = 1;      // rubbed edges and scratches
// -------------------------------------------------------------------------------------------------------------------

const RAD = Math.PI / 180;
const things = PILE.map(({ set, at: [x, y, z], turn: [ry, rx, rz], ...more }) => {
  const matrix = new Matrix4().compose(new Vector3(CORNER.x + x, y, CORNER.z + z), new Quaternion().setFromEuler(new Euler(rx * RAD, ry * RAD, rz * RAD, 'YXZ')), new Vector3(1, 1, 1));
  // Its size as it stands: one lying on its side is as wide as it was high
  const lying = new Matrix4().makeRotationFromEuler(new Euler(rx * RAD, 0, rz * RAD, 'YXZ')).elements, size = SETS[set].size;
  const [w, h, d] = [0, 1, 2].map((row) => size.reduce((sum, s, i) => sum + Math.abs(lying[i * 4 + row]) * s, 0));
  return { set, more, matrix, x: CORNER.x + x, y, z: CORNER.z + z, w, h, d, turn: ry * RAD };
});
const standing = things.filter((t) => t.y - t.h / 2 < 0.05);
const corners = ({ x, z, w, d, turn }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * Math.cos(turn) + b * d / 2 * Math.sin(turn), z - a * w / 2 * Math.sin(turn) + b * d / 2 * Math.cos(turn)]);

/** Things to bump into: { x, z, width, depth } in metres, along the walls' directions. Strips out from the back wall, as deep as the pile is there. */
export const blocks = (() => {
  const step = 0.2, list = [];
  for (let x = CORNER.x; x < CORNER.x + CORNER.reach + 0.2; x += step) {
    let deep = 0;
    for (const thing of standing) {
      const c = corners(thing);
      for (let i = 0; i < 4; i++) { // where its edges cross this strip
        const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4], from = Math.max(x, Math.min(ax, bx)), to = Math.min(x + step, Math.max(ax, bx));
        if (from > to) continue;
        for (const at of [from, to]) deep = Math.max(deep, (Math.abs(bx - ax) < 1e-6 ? Math.max(az, bz) : az + (bz - az) * (at - ax) / (bx - ax)) - CORNER.z);
      }
    }
    if (deep) list.push({ x: x + step / 2, z: CORNER.z + deep / 2, width: step, depth: deep });
  }
  return list;
})();

// ---- The surfaces: plastic, wood, paint, metal, all from noise, with the dirt of years
const skin = {
  attributes: /* glsl */`
    attribute vec4 color, finish, which, much;
    attribute vec2 flow;
    uniform vec3 uGlow[COUNT_FACES];
    uniform vec3 uFace[COUNT_FACES];
    varying vec4 vPaint;
    varying vec4 vFinish;
    varying vec2 vFlow;
    varying vec3 vShine;
    varying vec3 vFrom;
  `,
  vertex: /* glsl */`
    vPaint = vec4(color.rgb * color.rgb, color.a);
    vFinish = finish;
    vFlow = flow;
    vShine = vec3(0.0); vFrom = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      int s = int(which[i] + 0.5);
      vec3 glow = uGlow[s] * much[i] * much[i];
      vShine += glow;
      vFrom += normalize(uFace[s] - p.xyz) * (glow.r + glow.g + glow.b + 1e-5);
    }
  `,
  head: /* glsl */`
    varying vec4 vPaint;
    varying vec4 vFinish;
    varying vec2 vFlow;
    varying vec3 vShine;
    varying vec3 vFrom;
    uniform sampler2D uSheet;
    // The normal, tilted by the slope of a height h
    vec3 dented(vec3 n, float h, float deep) {
      vec3 a = dFdx(vPos), b = dFdy(vPos), r1 = cross(b, n), r2 = cross(n, a);
      float det = dot(a, r1);
      vec3 slope = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
      return normalize(abs(det) * n - deep * slope);
    }
  `,
  surface: /* glsl */`
    vec3 base = vPaint.rgb;
    float kind = floor(vFinish.z * 255.0 + 0.5), wear = vFinish.w;
    sheen = vFinish.x * 2.55; blur = vFinish.y;
    vec4 a = texture2D(uGrain, vFlow * 0.83), b = texture2D(uGrain, vFlow * vec2(3.1, 2.7) + 0.31), fine = texture2D(uGrain, vFlow * 11.0 + 0.7);
    float up = smoothstep(0.45, 0.95, n.y), height = 0.0, deep = 0.0;
    bool metal = kind > 2.5 && kind < 3.5;
    if (kind > 0.5 && kind < 1.5) { // wood: long streaks along the grain
      float bend = (a.g - 0.5) * 0.05;
      float grain = texture2D(uGrain, vec2(vFlow.x * 0.21, (vFlow.y + bend) * 3.1)).g, pores = texture2D(uGrain, vec2(vFlow.x * 1.3, (vFlow.y + bend) * 17.0)).r;
      base *= mix(vec3(0.42, 0.36, 0.32), vec3(1.55, 1.4, 1.2), smoothstep(0.2, 0.8, grain)) * (0.72 + 0.5 * pores);
      height = pores; deep = 0.0006;
      sheen *= 0.6 + 0.6 * a.b;
    } else if (kind > 1.5 && kind < 2.5) { // rough paint
      height = fine.r; deep = 0.0016;
      base *= 0.82 + 0.3 * fine.r;
    } else if (metal) {
      float brushed = texture2D(uGrain, vec2(vFlow.x * 0.9, vFlow.y * 37.0)).r;
      base *= 0.7 + 0.6 * brushed;
      sheen *= 0.6 + 0.8 * brushed;
    } else if (kind > 3.5 && kind < 4.5) { // woven cloth over a loudspeaker
      vec2 weave = vFlow * 330.0;
      float seen = 1.0 - smoothstep(0.3, 0.8, max(fwidth(weave.x), fwidth(weave.y)));
      base *= mix(0.55, (0.35 + 0.65 * abs(sin(weave.x * 3.1416))) * (0.35 + 0.65 * abs(sin(weave.y * 3.1416))), seen) * (0.6 + 0.7 * a.g);
    } else {
      height = fine.r; deep = 0.0003;
    }
    vec4 ink = texture2D(uSheet, vUv);
    base = mix(base, pow(ink.rgb / max(ink.a, 0.02), vec3(2.2)), ink.a);
    if (kind < 4.5) {
      // Years of hands, smoke and damp: blotches, pale rubbed edges, scratches, dust
      base *= 0.62 + 0.62 * a.b * (0.6 + 0.8 * a.g);
      base *= mix(vec3(1.0), vec3(0.86, 0.8, 0.66), 0.7 * smoothstep(0.45, 0.8, a.g));
      float rub = wear * smoothstep(0.5, 0.72, b.r * 0.55 + a.r * 0.55 + 0.02) * ${WEAR.toFixed(2)};
      base = mix(base, base * 1.5 + 0.055, rub * 0.8);
      vec2 turned = mat2(0.8, 0.6, -0.6, 0.8) * vFlow;
      float line = smoothstep(0.8, 0.96, texture2D(uGrain, vec2(turned.x * 0.9, turned.y * 23.0)).r) * smoothstep(0.55, 0.7, b.g);
      base = mix(base, base * 1.35 + 0.035, line * 0.5 * ${WEAR.toFixed(2)});
      float dust = up * (0.5 + 0.6 * a.r) + 0.12 * smoothstep(0.4, 0.8, b.b) * (1.0 - abs(n.y));
      dust *= ${DUST.toFixed(2)} * (1.0 - 0.7 * smoothstep(0.62, 0.7, texture2D(uGrain, vPos.xz * 0.6).g)); // wiped here and there
      base = mix(base, vec3(0.2, 0.19, 0.165), clamp(dust, 0.0, 0.9));
      sheen *= (1.0 - 0.85 * clamp(dust * 1.4, 0.0, 1.0)) * (0.55 + 0.7 * a.r);
      blur += 0.1 * dust + 0.06 * b.r;
      if (deep > 0.0) n = dented(n, height, deep * (1.0 - smoothstep(0.004, 0.012, fwidth(vFlow.x) + fwidth(vFlow.y))));
    }
    albedo = 1.0; tint = base; open = vPaint.a;
    if (kind > 4.5 && kind < 5.5) emit = base * 1.6;
    // The screens' light, from the strongest side
    vec3 toward = normalize(vFrom), ray = normalize(vPos - cameraPosition);
    float square = dot(normalize(vNormal), toward), detail = clamp((dot(n, toward) + 0.25) / (max(square, 0.0) + 0.25), 0.0, 2.0);
    vec3 shine = vShine * ${GLOW.toFixed(2)};
    emit += shine * detail * base * (0.4 + 0.6 * open);
    float glance = max(dot(reflect(ray, n), toward), 0.0), rim = 0.05 + 0.5 * pow(1.0 - max(dot(-ray, n), 0.0), 5.0), wide = blur * blur + 0.004;
    emit += shine * (metal ? base * 2.0 : vec3(rim)) * sheen * 1.3 * pow(wide / (wide + 1.0 - glance * glance), 1.5) * step(0.0, square + 0.3);
    sheen *= 0.25 + 0.75 * open;
  `,
};

// ---- What the other parts get ------------------------------------------------------------------------------------------
const COMING = new Vector3(CORNER.x + 1.45, 5.5, CORNER.z + 1.2); // where the cables from the ceiling part (TRUNK in src/overhead.js)
const LOOKING = [[6, 6], [4, 4], [3, 5]].map(([u, v]) => new Vector3(CORNER.x + u, 1.65, CORNER.z + v)); // and where the visitor sees them from
const PLUGS = 14;
const TOPS = 20;
const blocked = (from, to, hulls) => hulls.some((b) => hit(b, from.x, from.y, from.z, to.x - from.x, to.y - from.y, to.z - from.z) <= 1);

/** The sockets worth a cable from above: free, and with a way there that keeps off the screens. The highest first. */
function reachable(all, faces) {
  const hulls = things.map((thing) => thing.hulls), every = hulls.flat(), between = new Vector3(), ray = new Vector3(), on = new Vector3();
  const rated = all.map((socket) => {
    const { at, out, thing } = socket, start = at.clone().addScaledVector(out, 0.03), free = at.clone().addScaledVector(out, 0.2);
    if (free.x < CORNER.x + 0.03 || free.z < CORNER.z + 0.03 || (out.y > 0.7 && at.y < 1.2) || blocked(start, free, every)) return null;
    let bad = blocked(free, COMING, every) ? 1.5 : 0;
    for (const eye of LOOKING) for (let i = 1; i <= 12; i++) { // does the cable hang in front of a screen here?
      ray.subVectors(between.lerpVectors(free, COMING, i / 13), eye);
      for (const { at: middle, out: facing, right, up, w, h } of faces) {
        const t = on.subVectors(middle, eye).dot(facing) / ray.dot(facing);
        if (!(t > 1)) continue;
        on.copy(eye).addScaledVector(ray, t).sub(middle);
        if (Math.abs(on.dot(right)) < w * 0.55 && Math.abs(on.dot(up)) < h * 0.55) return null;
      }
    }
    return { at, out, thing, bad: bad - at.y * 0.12 - (out.y > 0.7 ? 0.5 : 0) }; // tops first, then what is high up
  }).filter(Boolean).sort((a, b) => a.bad - b.bad);
  const used = new Map();
  return rated.filter(({ thing }) => { const n = used.get(thing) ?? 0; used.set(thing, n + 1); return n < 2; }).slice(0, PLUGS).map(({ at, out }) => ({ at, out }));
}

/** The free part of each top where a plant could sit */
function tops() {
  const list = [], N = 8, p = new Vector3(), up = new Vector3();
  things.forEach((thing) => {
    const e = thing.matrix.elements, tall = [0, 1, 2].reduce((a, b) => (Math.abs(e[b * 4 + 1]) > Math.abs(e[a * 4 + 1]) ? b : a)), sign = Math.sign(e[tall * 4 + 1]);
    const slope = up.set(e[tall * 4], e[tall * 4 + 1], e[tall * 4 + 2]).multiplyScalar(sign).clone(), high = SETS[thing.set].size[tall] / 2;
    if (tall === 2 || slope.y < 0.96) return; // its screen is on top, or it leans too much
    const kind = ['rack', 'crate', 'trolley', 'case'].includes(thing.set) || tall !== 1 ? 'base' : (['console', 'table', 'plastic', 'cube', 'portable', 'computer', 'studio', 'tiny'].includes(thing.set) ? 'set' : 'instrument');
    const lying = Math.abs(thing.h - SETS[thing.set].size[1]) > 0.02, box = thing.hulls[0], c = Math.cos(thing.turn), s = Math.sin(thing.turn);
    // Only the cabinet of a television is flat on top; the tube's back slopes down behind it
    const deep = lying ? thing.d : box[14] * 2, middle = lying ? 0 : (box[0] - thing.x) * s + (box[2] - thing.z) * c;
    const at = (u, v) => { // on the top as it slopes
      p.set(thing.x + u * c + v * s, 0, thing.z - u * s + v * c);
      return p.setY(thing.y + (high - (p.x - thing.x) * slope.x - (p.z - thing.z) * slope.z) / slope.y);
    };
    const free = Array.from({ length: N }, (_, j) => Array.from({ length: N }, (_, i) => {
      at(((i + 0.5) / N - 0.5) * thing.w, middle + ((j + 0.5) / N - 0.5) * deep);
      up.copy(p).setY(p.y + 0.28); p.y += 0.035;
      return !things.some((other) => other !== thing && (blocked(p, up, other.hulls) || other.hulls.some((b) => inside(b, p))));
    }));
    let best = null; // the largest free rectangle
    for (let i0 = 0; i0 < N; i0++) for (let j0 = 0; j0 < N; j0++) for (let i1 = i0; i1 < N; i1++) for (let j1 = j0; j1 < N; j1++) {
      const w = (i1 - i0 + 1) * thing.w / N, d = (j1 - j0 + 1) * deep / N, score = w * d * Math.min(1, Math.min(w, d) / 0.12);
      if (best && score <= best.score) continue;
      let all = true;
      for (let j = j0; j <= j1 && all; j++) for (let i = i0; i <= i1; i++) if (!free[j][i]) { all = false; break; }
      if (all) best = { score, w, d, u: ((i0 + i1 + 1) / 2 / N - 0.5) * thing.w, v: middle + ((j0 + j1 + 1) / 2 / N - 0.5) * deep };
    }
    if (!best || best.w * best.d < 0.018 || Math.min(best.w, best.d) < 0.11) return;
    const { x, y, z } = at(best.u, best.v);
    list.push({ x, y, z, width: best.w, depth: best.d, turn: thing.turn, kind });
  });
  const worth = (l) => l.width * l.depth * (1 + l.y * 0.35); // a few high ones too
  return list.sort((a, b) => worth(b) - worth(a)).slice(0, TOPS);
}

/**
 * Returns {
 *   meshes, update(time, dt, eye),
 *   sockets: [{ at, out }] where cables from the ceiling plug in: the point and the direction it faces (Vector3)
 *   footprints: [{ x, z, width, depth, turn }] what stands on the floor, for its shadow and the weeds around it (turn in radians)
 *   ledges: [{ x, y, z, width, depth, turn, kind }] flat tops where plants can sit, without what stands on them: the middle of
 *     each, its size, turn in radians. kind: 'set', 'instrument' or 'base'
 * }
 */
export function buildCorner({ material, renderer, random }) {
  const sheet = printedSheet(renderer, randomizer(8));
  const k = kit(), faces = [], sockets = [], plugs = {}, backs = {};
  things.forEach((thing, i) => {
    thing.from = k.out.position.length / 3;
    k.begin(thing.matrix, i);
    const made = SETS[thing.set].build(k, {
      random, tint: 0.8 + 0.4 * random(), ...thing.more,
      face({ flat, round, ...shape }) {
        const [x, y, z] = shape.at, place = k.where([x, y, z + shape.dome], [0, 0, 1]);
        faces.push({ ...place, right: k.where([0, 0, 0], [1, 0, 0]).out, up: k.where([0, 0, 0], [0, 1, 0]).out, w: shape.w, h: shape.h, thing: i, flat, round, lights: !flat });
        k.tube(faces.length - 1, shape);
      },
    });
    thing.to = k.out.position.length / 3;
    thing.hulls = (made.hulls ?? [[0, 0, 0, ...SETS[thing.set].size]]).map((box) => hull(thing.matrix, box));
    for (const [at, out] of made.sockets) sockets.push({ ...k.where(at, out), thing: i });
    const { name } = thing.more;
    if (name) { plugs[name] = k.plugs; if (made.sockets.length) backs[name] = k.where(...made.sockets[0]); }
  });
  const still = new Matrix4(), leads = buildLeads(k, { plugs, backs }).map((lead) => {
    const low = [9, 9, 9], high = [-99, -99, -99];
    for (let i = lead.from * 3; i < lead.to * 3; i++) { low[i % 3] = Math.min(low[i % 3], k.out.position[i]); high[i % 3] = Math.max(high[i % 3], k.out.position[i]); }
    return { ...lead, hulls: [hull(still, [...low.map((v, c) => (v + high[c]) / 2), ...low.map((v, c) => high[c] - v + 0.02)])] };
  });
  faces.home = { x: CORNER.x, z: CORNER.z };
  const tubes = buildTubes({ material, random, faces, glass: k.glass, sheet });

  const { position, normal, uv, flow, color, finish, index } = k.out;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Int8BufferAttribute(normal.map((v) => v * 127), 3, true));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('flow', new Float32BufferAttribute(flow, 2));
  geometry.setAttribute('color', new Uint8BufferAttribute(color, 4, true));
  geometry.setAttribute('finish', new Uint8BufferAttribute(finish, 4, true));
  const count = position.length / 3, which = new BufferAttribute(new Uint8Array(count * 4), 4), much = new BufferAttribute(new Uint8Array(count * 4), 4, true);
  geometry.setAttribute('which', which);
  geometry.setAttribute('much', much);
  geometry.setIndex(index);
  // Its light is worked out one thing per frame, while the visitor is still far away
  const shade = geometry.attributes.color, light = litBy(k.out, [...things, ...leads], faces, { which: which.array, much: much.array, shut(i, v) { shade.array[i * 4 + 3] = color[i * 4 + 3] * v; } });
  let dark = true;
  const update = (...frame) => {
    if (dark && light.next().done) { dark = false; which.needsUpdate = much.needsUpdate = shade.needsUpdate = true; }
    tubes.update(...frame);
  };
  const sized = (text) => text.replaceAll('COUNT_FACES', faces.length);
  const body = material({
    ...skin, attributes: sized(skin.attributes),
    uniforms: { uGlow: tubes.glow, uFace: { value: faces.map((face) => face.at) }, uSheet: { value: sheet } },
  });
  body.defines.OWN_SCREENS = 1;

  return {
    meshes: [new Mesh(geometry, body), ...tubes.meshes], update,
    sockets: reachable(sockets, faces), ledges: tops(),
    footprints: standing.map(({ x, z, w, d, turn }) => ({ x, z, width: w, depth: d, turn })),
  };
}
