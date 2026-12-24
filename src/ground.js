import { DataTexture, RGBAFormat } from 'three';
import { CONCRETE, NICHE, ROOM, TILE } from './plan.js';
import { f } from './shader.js';

// What the floor, walls and ceiling are made of. One material for the whole shell; vPos says where on it we are.
// Cracks, soil, moss and damp come from two pictures painted when the page loads (src/growth-map.js): one of the floor and
// one of the hall's four walls. The grain of the soil and rubble is public/growth/ground.webp.

// ---- Numbers to tune -----------------------------------------------------------------------------------------------
export const SURFACE = {
  soil: 0.21, sand: 0.4, rubble: 0.46, // how pale the soil, the sand and the broken concrete are
  soilTint: [1.08, 0.98, 0.84], mossTint: [0.86, 1.0, 0.5],
  moss: 0.12,                    // how pale the moss is
  crack: 0.1,                    // light left inside a crack
  damp: 0.5, dust: 0.3,          // how much darker damp patches are, and paler dry ones
  pores: 0.3, stains: 0.35,      // small holes in the walls' concrete, and old dirt on walls and floor
};
// Soft daylight from gaps in the roof, falling on the banks of green that no lamp reaches: x, z, how wide (metres), strength.
// Only the floor, the walls and what grows catch it.
export const DAYLIGHT = [[-12.3, 3.7, 2.7, 0.24], [12.5, 5.7, 2.1, 0.2], [7.8, -15.6, 2.3, 0.18]];
// -------------------------------------------------------------------------------------------------------------------

// The floor's picture reaches from the hall's left wall to the back of the small rooms.
export const FLOOR = { x: -ROOM.width / 2, z: -ROOM.depth / 2, width: ROOM.width + NICHE.depth, depth: ROOM.depth };
// The walls' picture has the hall's walls above each other: left, right, far, start. Along them it runs with z or x.
export const WALLS = { width: ROOM.depth, height: ROOM.height, rows: 4 };

const blank = (rgba) => {
  const t = new DataTexture(new Uint8Array(rgba), 1, 1, RGBAFormat);
  t.needsUpdate = true;
  return { value: t };
};
/** Filled in by src/growth-map.js and src/growth-plants.js. */
export const groundUniforms = {
  uFloorCracks: blank([0, 0, 0, 0]), // r: over 0.5 inside a crack or hole
  uFloorSoft: blank([0, 0, 0, 128]), // r: soil, g: moss, b: shade under things, a: damp (0) to dusty (1), 0.5 = neither
  uWallCracks: blank([0, 0, 0, 0]),
  uWallSoft: blank([0, 0, 0, 128]),
  uStuff: blank([125, 68, 187, 163]), // r: rubble, g: soil, b: concrete's small holes, a: concrete's dirt
};

export const daylight = /* glsl */`
  const vec4 GAPS[${DAYLIGHT.length}] = vec4[](${DAYLIGHT.map((g) => `vec4(${g.map(f)})`)});
  vec3 dayAt(vec3 p, vec3 n) {
    float day = 0.0;
    for (int i = 0; i < ${DAYLIGHT.length}; i++) { vec2 d = (p.xz - GAPS[i].xy) / GAPS[i].z; day += GAPS[i].w * exp(-dot(d, d)); }
    return uLight * day * (0.45 + 0.55 * max(n.y, 0.0)) * (1.0 - 0.75 * smoothstep(1.5, 9.0, p.y));
  }
`;

// For the shell and for what lies on it (src/growth-rubble.js)
export const groundHead = /* glsl */`
  uniform sampler2D uStuff;
  // Bare concrete of the floor at p, in metres: albedo and sheen
  vec2 slabAt(vec2 p, vec4 a, vec4 b, vec4 c, float dirt) {
    float worn = smoothstep(0.35, 0.75, b.g);
    float albedo = ${f(CONCRETE.floor)} * (0.45 + 0.4 * a.r + 0.6 * b.g + 0.35 * c.r);
    albedo *= 1.0 - 0.22 * smoothstep(0.35, 1.0, a.b) * (1.0 - 0.6 * worn);
    albedo *= 1.0 + ${f(SURFACE.stains)} * (dirt - 0.64);
    return vec2(albedo, (0.35 + 0.9 * worn) * (0.7 + 0.6 * a.r));
  }
  // Soil to sand and rubble (coarse 0 to 1; stony: how much of that is pebbles), and moss over it: colour times albedo
  vec3 soilAt(vec4 stuff, float coarse, float stony, float moss) {
    vec3 sand = ${f(SURFACE.sand)} * mix(vec3(0.85 + 0.5 * stuff.a), vec3(0.25 + 1.4 * stuff.r), stony) * vec3(1.1, 1.0, 0.86);
    vec3 soil = mix(${f(SURFACE.soil)} * (0.3 + 2.4 * stuff.g) * vec3(${SURFACE.soilTint.map(f)}), sand, coarse);
    return mix(soil, ${f(SURFACE.moss)} * (0.35 + 0.9 * stuff.r + 1.2 * stuff.g) * vec3(${SURFACE.mossTint.map(f)}), moss);
  }
`;

// What lies loose on the floor at p: colour times albedo, and how much of the floor it hides
export const looseHead = /* glsl */`
  uniform sampler2D uFloorSoft;
  vec4 grownAt(vec2 p) { return texture2D(uFloorSoft, (p - vec2(${f(FLOOR.x)}, ${f(FLOOR.z)})) / vec2(${f(FLOOR.width)}, ${f(FLOOR.depth)})); }
  float mossAt(vec4 grown, vec4 c, vec4 stuff) {
    return smoothstep(0.35, 0.7, grown.g + (c.g - 0.5) * 0.5 + (stuff.g - 0.3) * 0.5) * smoothstep(0.03, 0.2, grown.g);
  }
  // Soil lies thickest where it was painted, and thins out grain by grain
  vec4 looseAt(vec2 p, vec4 a, vec4 b, vec4 c, vec4 stuff) {
    vec4 grown = grownAt(p);
    float loose = grown.r + (stuff.g - 0.3) * 0.5 + (a.b - 0.5) * 0.3 * smoothstep(0.0, 0.2, grown.r);
    float cover = smoothstep(0.32, 0.62, loose) * smoothstep(0.02, 0.12, grown.r), moss = mossAt(grown, c, stuff);
    float fine = texture2D(uGrain, p * 3.9).r;
    vec3 ground = soilAt(stuff, smoothstep(0.35, 0.75, grown.r + (b.b - 0.5) * 0.5), smoothstep(0.5, 0.85, stuff.r * 0.7 + c.b * 0.5) * 0.7, moss * 0.9) * (0.7 + 0.6 * fine);
    return vec4(ground * (1.0 - 0.85 * grown.b), max(cover, 0.85 * moss));
  }
`;

const head = /* glsl */`
  ${daylight}
  ${groundHead}
  ${looseHead}
  uniform sampler2D uFloorCracks, uWallCracks, uWallSoft;
  // 0 on a joint, 1 away from it; stays thin up close and fades instead of shimmering far away.
  float joint(float x, float width) {
    float d = abs(fract(x - 0.5) - 0.5);
    float blur = fwidth(x);
    return 1.0 - (1.0 - smoothstep(width * 0.5, width + blur, d)) * min(1.0, width * 2.0 / max(blur, 1e-5));
  }
`;

const surface = /* glsl */`
  float mid = middle(vPos.z);
  bool inside = indoors(vPos, mid);
  // Distance to the nearest wall across (x), floor or ceiling (y), wall lengthways (z)
  vec3 edge = vec3(HALF.x - abs(vPos.x), min(vPos.y, HALF.y - vPos.y), HALF.z - abs(vPos.z));
  float beside = max(abs(vPos.z - mid) - DOOR.z, 0.0); // 0 in front of a doorway
  if (inside) {
    edge = vec3(HALF.x + ROOMLET.x - vPos.x, min(vPos.y, ROOMLET.y - vPos.y), ROOMLET.z - abs(vPos.z - mid));
    if (vPos.x < HALF.x + DOOR.x + 0.003) edge = vec3(1.0, min(vPos.y, DOOR.y - vPos.y), DOOR.z - abs(vPos.z - mid)); // in the doorway
    else if (abs(n.y) > 0.5) edge.x = min(edge.x, length(vec2(vPos.x - HALF.x - DOOR.x, n.y > 0.0 ? max(DOOR.z - abs(vPos.z - mid), 0.0) : 0.0)));
  } else if (vPos.x > 0.0 && n.y > 0.5) edge.x = length(vec2(edge.x, max(DOOR.z - abs(vPos.z - mid), 0.0))); // no wall at a doorway
  edge = max(edge, 0.0);
  if (abs(n.y) > 0.5) {
    vec2 p = vPos.xz;
    vec4 a = texture2D(uGrain, p * 0.31);
    vec4 b = texture2D(uGrain, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.083);
    vec4 c = texture2D(uGrain, mat2(0.6, -0.8, 0.8, 0.6) * p * 1.13);
    open = (1.0 - 0.45 * exp(-edge.x * 1.6)) * (1.0 - 0.45 * exp(-edge.z * 1.6));
    if (n.y > 0.0) {
      vec2 slab = vec2(p.x, inside ? p.y - mid : p.y) / ${f(TILE * 2)} + vec2(0.0, 0.5); // each small room is one whole slab
      float tone = hash(floor(slab) + (inside ? mid : 0.0)) - 0.5;
      float line = min(joint(slab.x, 0.0017), joint(slab.y, 0.0017));
      float grime = min(joint(slab.x, 0.03 + 0.03 * a.g), joint(slab.y, 0.03 + 0.03 * a.b));
      vec4 stuff = texture2D(uStuff, mat2(0.96, 0.28, -0.28, 0.96) * p * 0.9);
      vec2 bare = slabAt(p, a, b, c, texture2D(uStuff, mat2(0.8, -0.6, 0.6, 0.8) * p * 0.21).a);
      albedo = bare.x * (1.0 + 0.14 * tone) * mix(0.5, 1.0, line) * mix(0.86, 1.0, grime);
      sheen = bare.y * line;

      vec2 q = (p - vec2(${f(FLOOR.x)}, ${f(FLOOR.z)})) / vec2(${f(FLOOR.width)}, ${f(FLOOR.depth)});
      vec4 grown = grownAt(p);
      // Damp is darker and shinier, dust paler and dull
      float damp = smoothstep(0.1, 0.6, (0.5 - grown.a) * 2.0 + (a.g - 0.5) * 0.5), dust = max(grown.a - 0.5, 0.0) * 2.0;
      albedo *= (1.0 - ${f(SURFACE.damp)} * damp) * (1.0 + ${f(SURFACE.dust)} * dust * (0.4 + 1.2 * c.r));
      sheen *= (1.0 + 0.8 * damp) * (1.0 - 0.7 * dust);
      blur = mix(blur, 0.12, damp);
      // Cracks and holes. The small shift makes their edges ragged.
      float deep = texture2D(uFloorCracks, q + ((vec2(c.b, c.g) - 0.5) * 0.028 + (c.r - 0.5) * 0.008) / ${f(FLOOR.width)}).r * 2.0 - 1.0;
      float soften = max(fwidth(deep), 0.02);
      float broken = smoothstep(-soften, soften, deep), rim = smoothstep(-0.75, 0.0, deep) * (1.0 - broken);
      albedo *= 1.0 - 0.3 * rim * (1.0 - 0.9 * smoothstep(0.52, 0.6, c.r)); // dirt beside the crack, with small pale chips
      sheen *= 1.0 - max(rim * 0.6, broken);
      vec4 loose = looseAt(p, a, b, c, stuff);
      float moss = mossAt(grown, c, stuff);
      vec3 pit = soilAt(stuff, 0.6 * smoothstep(0.5, 1.0, deep), 0.6, 0.5 * moss) * mix(${f(SURFACE.crack)}, 0.6, smoothstep(0.3, 1.0, deep));
      float laid = loose.a * (1.0 - 0.8 * broken * (1.0 - smoothstep(0.3, 0.6, grown.r)));
      float shade = 1.0 - 0.85 * grown.b;
      tint = mix(mix(vec3(albedo), pit, broken) * shade, loose.rgb, laid);
      albedo = 1.0;
      sheen *= (1.0 - laid) * shade;
    } else {
      albedo = ${f(CONCRETE.ceiling)} * (0.5 + a.r * 0.5 + b.g * 0.5);
    }
  } else {
    vec2 p = vec2(abs(n.x) > 0.5 ? vPos.z + ${f(ROOM.depth / 2 + TILE * 20)} : vPos.x, vPos.y);
    vec4 a = texture2D(uGrain, p * 0.27);
    vec4 b = texture2D(uGrain, p.yx * vec2(0.071, 0.09) + 0.37);
    vec4 c = texture2D(uGrain, p * 1.07);
    float fine = texture2D(uGrain, p * vec2(3.7, 2.3)).r;
    float streak = texture2D(uGrain, vec2(p.x * 0.11, p.y * 0.009 + b.g * 0.02)).r;
    vec4 stuff = texture2D(uStuff, p * 0.41);
    float dirt = texture2D(uStuff, p.yx * vec2(0.13, 0.17) + 0.2).a;
    vec2 pour = p / ${f(TILE)};
    float tone = hash(floor(pour) + 7.0) - 0.5;
    float line = min(joint(pour.x, 0.0034), joint(pour.y, 0.0034));
    float marks = (0.35 + 1.1 * b.g) * (0.5 + streak) * (0.4 + 0.4 * a.r + 0.4 * c.r + 0.5 * fine);
    albedo = ${f(CONCRETE.wall)} * mix(0.92, marks, ${f(CONCRETE.wallTexture)}) * (1.0 + 0.16 * tone);
    albedo *= mix(0.5, 1.0, line) * (1.0 + ${f(SURFACE.pores)} * (stuff.b - 0.73) * (0.6 + 3.0 * b.b * b.b)) * (1.0 + ${f(SURFACE.stains)} * 1.4 * (dirt - 0.64));
    float side = abs(n.x) > 0.5 ? edge.z : edge.x;
    open = (1.0 - 0.5 * exp(-edge.y * 1.4)) * (1.0 - 0.45 * exp(-side * 1.6));
    if (!inside) {
      bool across = abs(n.x) > 0.5;
      float row = across ? (n.x > 0.0 ? 0.0 : 1.0) : (n.z > 0.0 ? 2.0 : 3.0);
      vec2 at = vec2(across ? vPos.z + HALF.z : vPos.x + HALF.x, clamp(vPos.y, 0.06, HALF.y - 0.06));
      vec2 q = vec2(at.x / ${f(WALLS.width)}, (at.y / HALF.y + row) / ${f(WALLS.rows)});
      vec4 grown = texture2D(uWallSoft, q);
      // Water marks run down in streaks: dark where damp, pale where salts came out
      float runs = (streak - 0.5) * 1.1 + (a.g - 0.5) * 0.4;
      float damp = smoothstep(0.08, 0.6, (0.5 - grown.a) * 2.0 + runs * smoothstep(0.5, 0.35, grown.a));
      float salt = smoothstep(0.1, 0.7, (grown.a - 0.5) * 2.0 + runs * smoothstep(0.5, 0.65, grown.a));
      albedo *= (1.0 - ${f(SURFACE.damp)} * damp) * (1.0 + 1.1 * salt * (0.4 + fine));
      float deep = texture2D(uWallCracks, q + ((vec2(c.b, c.g) - 0.5) * 0.03 + (c.r - 0.5) * 0.008) / vec2(${f(WALLS.width)}, HALF.y * ${f(WALLS.rows)})).r * 2.0 - 1.0;
      float soften = max(fwidth(deep), 0.02);
      float broken = smoothstep(-soften, soften, deep), rim = smoothstep(-0.8, 0.0, deep) * (1.0 - broken);
      albedo *= 1.0 - 0.25 * rim;
      float rough = smoothstep(0.03, 0.45, deep); // a chipped patch shows the stones in the concrete
      albedo = mix(albedo, ${f(CONCRETE.wall)} * mix(${f(SURFACE.crack * 2)}, 0.2 + 0.95 * stuff.r, rough), broken);
      float moss = smoothstep(0.35, 0.8, grown.g + (c.g - 0.5) * 0.6 + (a.b - 0.5) * 0.5) * smoothstep(0.03, 0.25, grown.g);
      tint = mix(vec3(albedo), ${f(SURFACE.moss * 0.8)} * (0.4 + 0.8 * c.r + 0.6 * fine) * vec3(${SURFACE.mossTint.map(f)}), moss * 0.75);
      tint = mix(tint, ${f(SURFACE.soil * 0.8)} * (0.5 + c.r) * vec3(${SURFACE.soilTint.map(f)}), 0.6 * grown.r); // soil splashed up from the floor
      albedo = 1.0;
      sheen = 0.5 * damp * damp;
      blur = 0.2;
      open *= 1.0 - 0.8 * grown.b;
    }
  }
  if (!inside) emit = dayAt(vPos, n) * albedo * tint * open;
`;

/** The part to hand to material() (src/shader.js). */
export const shell = { head, surface, sideways: false, uniforms: groundUniforms };
