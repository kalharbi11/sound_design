import { CONCRETE, NICHE, ROOM, TILE } from './plan.js';
import { f } from './shader.js';

// What the floor, walls and ceiling are made of. One material for the whole shell; vPos says where on it we are.

const head = /* glsl */`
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
      float worn = smoothstep(0.35, 0.75, b.g);
      albedo = ${f(CONCRETE.floor)} * (0.45 + 0.4 * a.r + 0.6 * b.g + 0.35 * c.r) * (1.0 + 0.14 * tone);
      albedo *= 1.0 - 0.22 * smoothstep(0.35, 1.0, a.b) * (1.0 - 0.6 * worn);
      albedo *= mix(0.5, 1.0, line) * mix(0.86, 1.0, grime);
      sheen = (0.35 + 0.9 * worn) * (0.7 + 0.6 * a.r) * line;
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
    vec2 pour = p / ${f(TILE)};
    float tone = hash(floor(pour) + 7.0) - 0.5;
    float line = min(joint(pour.x, 0.0034), joint(pour.y, 0.0034));
    float marks = (0.35 + 1.1 * b.g) * (0.5 + streak) * (0.4 + 0.4 * a.r + 0.4 * c.r + 0.5 * fine);
    albedo = ${f(CONCRETE.wall)} * mix(0.92, marks, ${f(CONCRETE.wallTexture)}) * (1.0 + 0.16 * tone);
    albedo *= mix(0.5, 1.0, line);
    float side = abs(n.x) > 0.5 ? edge.z : edge.x;
    open = (1.0 - 0.5 * exp(-edge.y * 1.4)) * (1.0 - 0.45 * exp(-side * 1.6));
  }
`;

/** The part to hand to material() (src/shader.js). */
export const shell = { head, surface, sideways: false };
