import {
  BackSide, BoxGeometry, CircleGeometry, Color, CylinderGeometry, Data3DTexture, DataTexture, FogExp2, HemisphereLight, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PlaneGeometry, Quaternion, RedFormat, RepeatWrapping,
  ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import { buildOverhead } from './overhead.js';

// The space: a dark, foggy hall with cables and pipes overhead and six works on the side walls.

// ---- Numbers to tune ----------------------------------------------------------------------------------------------
// One grid for everything: square wall panels in 3 full rows, and floor slabs exactly 2 wall panels wide, so the joints
// meet at every corner. The room is a whole number of slabs: 4 wide, 5 deep.
const TILE = 3.3;
const ROOM = { width: TILE * 8, depth: TILE * 10, height: TILE * 3 };
const EXPOSURE = 1;

const HAZE = {
  density: 0.076,          // per metre: higher hides the far walls sooner
  color: 0x949aa4,         // the murk itself
  ambient: 0.18,           // how bright the murk is away from the lights
  beam: 3,                 // light hanging in the haze under each strip light
  halo: 1.1,               // tight glow around each strip light
  shafts: 11,              // the pointed lamps' beams
  drift: 0.4,              // unevenness of the haze, 0 = perfectly smooth
  speed: 0.12,             // metres per second
};
// The far half of the room is left dark: full light up to `from` (z), fading to `level` at `to`.
const DARK = { from: 3, to: -9, level: 0.5 };
const LIGHT = {
  color: 0xedf1f9,
  pool: 30,                // light reaching floor and walls
  spill: 1.6,              // light the strips throw sideways on the beams, pipes and cables
  ambient: 0.08,           // light reaching everything evenly
  sheen: 0.5,              // soft reflection of the strips on the floor
};
const CONCRETE = { floor: 0.3, wall: 0.22, wallTexture: 0.45, ceiling: 0.13, metal: 0.03 };

// The black grid hangs below the ceiling; cables and pipes use the gap.
const GRID = { bottom: 8.1, top: 8.5 };
// Subway-style fluorescent strips with a ribbed plastic cover, up between the beams.
const STRIP = {
  length: 2.3, width: 0.26, housing: 0.12, y: 8.36,
  face: 0.8,               // brightness of the plastic itself
  light: 0.36,             // light it gives the room
  at: [[-TILE, TILE * 2.5], [TILE, TILE * 2.5], [-TILE, TILE / 2], [TILE, TILE / 2]], // x, z: beams are at every whole TILE
  flicker: [1, 2],         // which of them flicker (0 is the first)
  calm: [5, 14],           // seconds a flickering one stays still in between
};

// The works: three a side, all in the first half of the room.
const WORK = { width: 2.4, height: 3, bottom: 0.75, border: 0.07, depth: 0.09, at: [1.65, 6.6, 11.55], canvas: 0.42 };
// One lamp per work, hung from the grid and leaning towards the wall. Dark until the visitor is near its work;
// only the nearest one lights.
const LAMP = {
  fromWall: 4.6, y: 7.6, strength: 80, angle: 24,
  near: 5.5,               // metres from the work at which its lamp comes on
  rise: 0.9, fall: 1.6,    // roughly how many seconds it takes to light up and to fade
};
// Pointed lamps aimed straight down between the cables: x, z, strength. The ones in the far half are only just on.
const DOWN = { y: 8.25, angle: 15, at: [[0.9, 11.55, 22], [-1.1, 4.95, 24], [5.5, 4.95, 18], [-5.6, 4.95, 18], [1.5, -4.95, 16], [-4.6, -8.25, 12], [7.8, -11.55, 10]] };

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
const CABLES_LOWEST = 4.1; // no cable hangs lower than this
// -------------------------------------------------------------------------------------------------------------------

// How far above its face each strip's light points sits, for the light in the haze.
const RISE = 0.3;
const SOFT = [0.12, 0.16];

const f = (n) => Number(n).toFixed(5);
const LAMPS = [-1, 1].flatMap((side) => WORK.at.map((z) => {
  const at = new Vector3(side * (ROOM.width / 2 - LAMP.fromWall), LAMP.y, z);
  const aim = new Vector3(side * ROOM.width / 2, WORK.bottom + WORK.height / 2, z);
  return { at, aim: aim.sub(at).normalize(), strength: 0, angle: LAMP.angle, work: [side * ROOM.width / 2, z] };
})).concat(DOWN.at.map(([x, z, strength]) => ({ at: new Vector3(x, DOWN.y, z), aim: new Vector3(0, -1, 0), strength, angle: DOWN.angle })));
// Each strip lights the room from two points, so its glow is long rather than round.
const POINTS = STRIP.at.flatMap(([x, z]) => [-1, 1].map((end) => [x, STRIP.y, z + end * STRIP.length * 0.28]));

const vertexShader = /* glsl */`
  #define COUNT ${POINTS.length}
  #define LAMPS ${LAMPS.length}
  #ifdef TONED
    attribute float tone;
  #endif
  uniform float uPower[COUNT];
  uniform vec4 uLampAt[LAMPS];
  varying float vTone;
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    vPos = (modelMatrix * p).xyz;
    vNormal = mat3(modelMatrix) * n;
    vUv = uv;
    #ifdef TONED
      vTone = tone;
    #else
      vTone = 0.0;
      #ifdef STRIP
        vTone = uPower[gl_InstanceID * 2];
      #endif
      #ifdef LENS
        vTone = uLampAt[gl_InstanceID].w / (uLampAt[gl_InstanceID].w + 8.0);
      #endif
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  precision highp sampler3D;
  #define COUNT ${POINTS.length}
  #define LAMPS ${LAMPS.length}
  const vec3 HALF = vec3(${f(ROOM.width / 2)}, ${f(ROOM.height)}, ${f(ROOM.depth / 2)});
  const float RISE = ${f(RISE)};
  const vec2 SOFT = vec2(${SOFT.map(f)});
  const float SIGMA = ${f(HAZE.density)};
  uniform vec3 uPanels[COUNT];
  uniform float uPower[COUNT];
  uniform vec2 uStart[COUNT];
  uniform vec4 uLampAt[LAMPS];  // w: strength
  uniform vec4 uLampAim[LAMPS]; // w: cosine of the beam's half width
  uniform vec3 uHaze;
  uniform vec3 uLight;
  uniform float uTime;
  uniform sampler2D uGrain;
  uniform sampler3D uDrift;
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying float vTone;

  // 0 on a joint, 1 away from it; stays thin up close and fades instead of shimmering far away.
  float joint(float x, float width) {
    float d = abs(fract(x - 0.5) - 0.5);
    float blur = fwidth(x);
    return 1.0 - (1.0 - smoothstep(width * 0.5, width + blur, d)) * min(1.0, width * 2.0 / max(blur, 1e-5));
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  float lit(float z) { return mix(${f(DARK.level)}, 1.0, smoothstep(${f(DARK.to)}, ${f(DARK.from)}, z)); }

  // Light a pointed lamp leaves in the haze along the view ray: a few samples inside its cone, packed closest to the lamp.
  float shaft(vec3 dir, float len, vec3 at, vec3 axis, float edge, float jitter) {
    vec3 co = cameraPosition - at;
    float c2 = edge * edge, da = dot(dir, axis), ca = dot(co, axis);
    float a = da * da - c2, b = da * ca - dot(dir, co) * c2, c = ca * ca - dot(co, co) * c2;
    a = abs(a) < 1e-4 ? 1e-4 : a;
    float disc = b * b - a * c;
    if (disc <= 0.0) return 0.0;
    float s = sqrt(disc), r0 = (-b - s) / a, r1 = (-b + s) / a;
    float lo = min(r0, r1), hi = max(r0, r1);
    if (a > 0.0) { if (da > 0.0) { lo = hi; hi = len; } else { hi = lo; lo = 0.0; } }
    else if (ca + da * 0.5 * (lo + hi) < 0.0) return 0.0;
    lo = clamp(lo, 0.0, len); hi = clamp(hi, 0.0, len);
    if (hi <= lo) return 0.0;
    float along = -dot(co, dir), h = sqrt(max(dot(co, co) - along * along, 0.0) + 0.06);
    float t0 = atan((lo - along) / h), t1 = atan((hi - along) / h), sum = 0.0;
    for (int i = 0; i < 4; i++) {
      float t = along + h * tan(mix(t0, t1, (float(i) + jitter) / 4.0));
      vec3 d = co + dir * t;
      float r = length(d);
      float inside = smoothstep(edge, 1.0, dot(d, axis) / r);
      sum += inside * inside * r / (r + 0.7) * exp(-SIGMA * (t + r));
    }
    return sum * (t1 - t0) / (h * 4.0);
  }

  void main() {
    #ifdef SHELL
      vec3 n = -normalize(vNormal); // the room is a box seen from inside
    #else
      vec3 n = normalize(vNormal);
    #endif
    vec3 ray = vPos - cameraPosition;
    float far = length(ray);
    ray /= far;

    // ---- What the surface is made of
    float albedo = ${f(CONCRETE.metal)};
    #ifdef TONED
      albedo = vTone;
    #endif
    #ifdef CANVAS
      albedo = ${f(WORK.canvas)} * (0.94 + 0.12 * texture2D(uGrain, vPos.zy * 1.3).r);
    #endif
    float sheen = 0.0;
    float open = 1.0;
    #ifdef SHELL
      vec3 edge = vec3(HALF.x - abs(vPos.x), min(vPos.y, HALF.y - vPos.y), HALF.z - abs(vPos.z));
      if (abs(n.y) > 0.5) {
        vec2 p = vPos.xz;
        vec4 a = texture2D(uGrain, p * 0.31);
        vec4 b = texture2D(uGrain, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.083);
        vec4 c = texture2D(uGrain, mat2(0.6, -0.8, 0.8, 0.6) * p * 1.13);
        open = (1.0 - 0.45 * exp(-edge.x * 1.6)) * (1.0 - 0.45 * exp(-edge.z * 1.6));
        if (n.y > 0.0) {
          vec2 slab = p / ${f(TILE * 2)} + vec2(0.0, 0.5);
          float tone = hash(floor(slab)) - 0.5;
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
    #endif

    // ---- Light reaching the surface, and light hanging in the haze on the way to it
    float direct = 0.0, gloss = 0.0, glow = 0.0;
    vec3 bounce = reflect(ray, n);
    float spill = 0.0;
    for (int i = 0; i < COUNT; i++) {
      vec3 L = uPanels[i] - vPos;
      float r2 = dot(L, L) + 0.15;
      float r = sqrt(r2);
      float fade = exp(-SIGMA * r) * uPower[i];
      float down = max(L.y, 0.0);
      direct += down * down * max(dot(L, n), 0.0) / (r2 * r2 * r) * fade;
      #ifndef SHELL
        spill += (0.35 + 0.65 * max(dot(L, n) / r, 0.0)) / (r2 + 0.6) * fade;
      #endif
      #ifdef SHELL
        if (sheen > 0.0) {
          float along = max(dot(L, bounce), 0.0);
          float miss = (r2 - along * along) / (0.35 + 0.028 * r2);
          gloss += fade / ((1.0 + miss) * (1.0 + miss));
        }
      #endif

      // A downward-facing lamp lights the haze by h / r^3; that has an exact integral along the view ray.
      // The lamp point sits a little above the face, so the haze is brightest right at the glass.
      vec3 v = cameraPosition - uPanels[i];
      float B = dot(ray, v), C = dot(v, v), H = -v.y;
      float end = ray.y > 0.0 ? min(far, H / ray.y) : far;
      float Bl = B - RISE * ray.y, Cl = C + 2.0 * RISE * H + RISE * RISE + SOFT.x, ql = Cl - Bl * Bl;
      H += RISE;
      float beam = ((H * (end + Bl) + ray.y * (Bl * end + Cl)) / sqrt(end * (end + 2.0 * Bl) + Cl)
                  - (H * Bl + ray.y * Cl) * uStart[i].x) / ql;
      C += SOFT.y;
      float q = C - B * B;
      float halo = ((far + B) / sqrt(far * (far + 2.0 * B) + C) - B * uStart[i].y) / q;
      float near = clamp(-B, 0.0, far);
      glow += (${f(HAZE.beam)} * max(beam, 0.0) + ${f(HAZE.halo)} * halo) * exp(-SIGMA * (near + sqrt(q))) * uPower[i];
    }

    // ---- The pointed lamps
    float wash = 0.0, shafts = 0.0;
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    for (int i = 0; i < LAMPS; i++) {
      if (uLampAt[i].w < 0.01) continue; // off
      vec3 L = uLampAt[i].xyz - vPos;
      float r2 = dot(L, L), r = sqrt(r2);
      float inside = smoothstep(uLampAim[i].w, 1.0, -dot(L, uLampAim[i].xyz) / r);
      wash += inside * inside * max(dot(L, n), 0.0) / (r * r2 + 0.1) * exp(-SIGMA * r) * uLampAt[i].w;
      shafts += shaft(ray, far, uLampAt[i].xyz, uLampAim[i].xyz, uLampAim[i].w, jitter) * uLampAt[i].w;
    }
    glow += shafts * ${f(HAZE.shafts / 80)};

    // ---- Slow unevenness of the haze, felt at three depths
    vec3 wind = vec3(uTime, uTime * 0.25, uTime * 0.6) * ${f(HAZE.speed)};
    float drift = 0.0;
    drift += texture(uDrift, (cameraPosition + ray * min(far, 4.0) + wind) / 9.0).r * 0.3;
    drift += texture(uDrift, (cameraPosition + ray * min(far, 9.0) + wind) / 13.0).r * 0.4;
    drift += texture(uDrift, (cameraPosition + ray * min(far, 17.0) + wind) / 19.0).r * 0.3;
    drift = 1.0 + (drift - 0.5) * 2.0 * ${f(HAZE.drift)};

    vec3 color;
    #ifdef FACE
      #ifdef STRIP
        // Two tubes behind milky ribbed plastic, between dark end caps
        vec2 size = vec2(${f(STRIP.width)}, ${f(STRIP.length)});
        vec2 at = (vUv - 0.5) * size;
        vec2 rib = at * vec2(90.0, 45.0);
        float seen = 1.0 - smoothstep(0.25, 0.7, max(fwidth(rib.x), fwidth(rib.y)));
        float ribs = (0.5 + 0.5 * cos(rib.x * 6.2832)) * (0.6 + 0.4 * cos(rib.y * 6.2832));
        float tube = abs(abs(at.x) - size.x * 0.22) / (size.x * 0.16);
        float milky = 0.62 + 0.38 * exp(-tube * tube);
        float ends = smoothstep(0.0, 0.22, size.y * 0.5 - abs(at.y) - 0.03);
        float stains = 0.82 + 0.3 * (texture2D(uGrain, vPos.xz * 0.9).g - 0.5);
        color = uLight * ${f(STRIP.face)} * milky * mix(0.16, 1.0, ends) * stains * (1.0 + 0.5 * (ribs - 0.35) * seen) * (0.06 + 0.94 * vTone / ${f(STRIP.light / 2)});
      #else
        color = uLight * (0.01 + 1.2 * vTone) * mix(1.1, 0.12, smoothstep(0.05, 0.5, length(vUv - 0.5))); // the small lens of a pointed lamp
      #endif
    #else
      float up = 0.5 + 0.5 * n.y;
      color = uLight * albedo * (direct * ${f(LIGHT.pool)} + wash + spill * ${f(LIGHT.spill)} + ${f(LIGHT.ambient)} * lit(vPos.z) * open * (0.8 + 0.2 * up));
      float facing = 1.0 - max(dot(-ray, n), 0.0);
      color += uLight * gloss * sheen * ${f(LIGHT.sheen)} * (0.02 + 0.3 * pow(facing, 5.0));
    #endif

    float clear = exp(-SIGMA * far * mix(1.0, drift, 0.5));
    float height = cameraPosition.y + ray.y * min(far, 9.0);
    float depth = lit(cameraPosition.z + ray.z * min(far, 3.0)) * 0.35 + lit(cameraPosition.z + ray.z * min(far, 9.0)) * 0.35
      + lit(cameraPosition.z + ray.z * min(far, 18.0)) * 0.3;
    float murk = ${f(HAZE.ambient)} * depth * (1.0 - 0.06 * height);
    color = color * clear + uHaze * murk * (1.0 - clear) * drift + uLight * glow * SIGMA * drift;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Fine grain hides colour steps in the dark gradients.
    float g = hash(gl_FragCoord.xy) + hash(gl_FragCoord.yx + 17.3) - 1.0;
    gl_FragColor.rgb += g * 1.6 / 255.0;
  }
`;

// Repeatable random numbers, so the room is the same on every visit.
function randomizer(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Seamlessly repeating smooth noise, 0..1, with the given number of cells across the tile.
function tileNoise(size, cells, random) {
  const grid = Float32Array.from({ length: cells * cells }, random);
  const out = new Float32Array(size * size);
  const ease = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * cells, y0 = Math.floor(gy), ty = ease(gy - y0), r0 = y0 * cells, r1 = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * cells, x0 = Math.floor(gx), tx = ease(gx - x0), x1 = (x0 + 1) % cells;
      const top = grid[r0 + x0] * (1 - tx) + grid[r0 + x1] * tx;
      const low = grid[r1 + x0] * (1 - tx) + grid[r1 + x1] * tx;
      out[y * size + x] = top * (1 - ty) + low * ty;
    }
  }
  return out;
}

// r: fine concrete grain, g: soft clouds, b: blotches
function grainTexture(renderer) {
  const size = 512, random = randomizer(11);
  const mixes = [[[16, 0.2], [40, 0.2], [100, 0.2], [230, 0.25], [512, 0.15]], [[3, 0.4], [7, 0.3], [17, 0.18], [43, 0.12]], [[6, 0.4], [14, 0.3], [37, 0.3]]];
  const data = new Uint8Array(size * size * 4).fill(255);
  mixes.forEach((octaves, channel) => {
    const sum = new Float32Array(size * size);
    for (const [cells, weight] of octaves) tileNoise(size, cells, random).forEach((v, i) => { sum[i] += v * weight; });
    sum.forEach((v, i) => { data[i * 4 + channel] = Math.max(0, Math.min(1, 0.5 + (v - 0.5) * 1.9)) * 255; });
  });
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

function driftTexture() {
  const size = 32, random = randomizer(5), data = new Uint8Array(size ** 3);
  const ease = (t) => t * t * (3 - 2 * t);
  const octaves = [[4, 0.6], [8, 0.4]].map(([cells, weight]) => ({ cells, weight, grid: Float32Array.from({ length: cells ** 3 }, random) }));
  for (let i = 0; i < data.length; i++) {
    const at = [i % size, Math.floor(i / size) % size, Math.floor(i / size / size)];
    let sum = 0;
    for (const { cells, weight, grid } of octaves) {
      for (let corner = 0; corner < 8; corner++) {
        let share = weight, index = 0, stride = 1;
        for (let axis = 0; axis < 3; axis++) {
          const g = (at[axis] / size) * cells, g0 = Math.floor(g), t = ease(g - g0), hi = (corner >> axis) & 1;
          share *= hi ? t : 1 - t;
          index += ((g0 + hi) % cells) * stride;
          stride *= cells;
        }
        sum += grid[index] * share;
      }
    }
    data[i] = Math.max(0, Math.min(1, 0.5 + (sum - 0.5) * 1.6)) * 255;
  }
  const texture = new Data3DTexture(data, size, size, size);
  texture.format = RedFormat;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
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

export default {
  room: ROOM,
  start: { x: 0, z: 15 },
  blocks: [], // things to bump into: { x, z, width, depth }
  exposure: EXPOSURE,
  build({ scene, renderer, camera }) {
    // For ordinary materials added later; the room itself works out its own haze.
    scene.background = new Color(0x15171a);
    scene.fog = new FogExp2(0x4b4f55, HAZE.density);
    scene.add(new HemisphereLight(0xe6eeff, 0x50555c, 1.2));

    const uniforms = {
      uPanels: { value: POINTS.map((p) => new Vector3(...p)) },
      uPower: { value: POINTS.map(() => STRIP.light / 2) },
      uLampAt: { value: LAMPS.map((l) => new Vector4(...l.at, l.strength)) },
      uLampAim: { value: LAMPS.map((l) => new Vector4(...l.aim, Math.cos(l.angle * Math.PI / 180))) },
      uHaze: { value: new Color(HAZE.color) },
      uLight: { value: new Color(LIGHT.color) },
      // The half of each haze sum that only depends on where the visitor stands
      uStart: { value: POINTS.map(() => new Vector2()) },
      uTime: { value: 0 },
      uGrain: { value: grainTexture(renderer) },
      uDrift: { value: driftTexture() },
    };
    const material = (defines, options) => {
      const m = new ShaderMaterial({ vertexShader, fragmentShader, defines, ...options });
      m.uniforms = uniforms;
      return m;
    };

    const { width, depth, height } = ROOM;
    const shell = new Mesh(new BoxGeometry(width, height, depth), material({ SHELL: 1 }, { side: BackSide }));
    shell.position.y = height / 2;

    const random = randomizer(3);
    const metal = [];
    for (const [x, z] of STRIP.at) {
      const { width: w, length: l, housing: h, y } = STRIP;
      metal.push([x, y + h / 2 + 0.012, z, w + 0.1, h, l + 0.08]);
      for (const end of [-1, 1]) metal.push([x, (y + h + height) / 2, z + end * l * 0.38, 0.018, height - y - h, 0.018]);
    }
    // The grid: main beams over the wall joints, lighter ones lengthways, hangers up to the ceiling
    const beams = { ...GRID, z: [] };
    for (let z = -depth / 2 + TILE; z < depth / 2 - 1; z += TILE) beams.z.push(z);
    const deep = GRID.top - GRID.bottom;
    for (const z of beams.z) {
      metal.push([0, GRID.bottom + deep / 2, z, width, deep, 0.2]);
      for (const x of [-TILE * 2, 0, TILE * 2]) metal.push([x, (GRID.top + height) / 2, z, 0.05, height - GRID.top, 0.05]);
    }
    for (const x of [-TILE * 2, 0, TILE * 2]) metal.push([x, GRID.top - 0.12, 0, 0.14, 0.24, depth]);

    const canvases = [];
    for (const side of [-1, 1]) for (const z of WORK.at) {
      const x = side * (width / 2 - WORK.depth / 2), y = WORK.bottom + WORK.height / 2, edge = WORK.border;
      metal.push([x, y - WORK.height / 2 + edge / 2, z, WORK.depth, edge, WORK.width], [x, y + WORK.height / 2 - edge / 2, z, WORK.depth, edge, WORK.width]);
      for (const end of [-1, 1]) metal.push([x, y, z + end * (WORK.width - edge) / 2, WORK.depth, WORK.height, edge]);
      canvases.push([side * (width / 2 - WORK.depth * 0.3), y, z, WORK.depth * 0.6, WORK.height - edge * 2, WORK.width - edge * 2]);
    }

    // Boxes no cable may enter: x, z, half width, half depth, lowest point
    const keepClear = [
      ...STRIP.at.map(([x, z]) => [x, z, STRIP.width / 2 + 0.4, STRIP.length / 2 + 0.15, STRIP.y - 1.6]),
      ...LAMPS.map(({ at }) => [at.x, at.z, 0.45, 0.45, at.y - 1.2]),
    ];
    const overhead = new Mesh(buildOverhead({ beams, keepClear, pipes: PIPES, clusters: CABLES, ceiling: height, lowest: CABLES_LOWEST, random }), material({ TONED: 1 }));

    // Lamp bodies and their small bright lenses
    const bodies = new InstancedMesh(new CylinderGeometry(0.13, 0.17, 0.36, 16).rotateX(Math.PI / 2), material({}), LAMPS.length);
    const lenses = new InstancedMesh(new CircleGeometry(0.13, 20), material({ FACE: 1, LENS: 1 }), LAMPS.length);
    const turn = new Quaternion(), one = new Vector3(1, 1, 1), matrix = new Matrix4();
    LAMPS.forEach(({ at, aim }, i) => {
      turn.setFromUnitVectors(new Vector3(0, 0, 1), aim);
      bodies.setMatrixAt(i, matrix.compose(at.clone().addScaledVector(aim, -0.19), turn, one));
      lenses.setMatrixAt(i, matrix.compose(at, turn, one));
      const hook = aim.x ? GRID.top : height;
      metal.push([at.x - aim.x * 0.19, (at.y + 0.2 + hook) / 2, at.z, 0.03, hook - at.y - 0.2, 0.03]);
    });
    // The wall lamps hang between beams, so a rail carries each row
    for (const side of [-1, 1]) metal.push([side * (width / 2 - LAMP.fromWall - 0.12), GRID.bottom + 0.06, 6.6, 0.08, 0.08, TILE * 5]);

    const face = new PlaneGeometry().rotateX(Math.PI / 2);
    const faces = boxes(STRIP.at.map(([x, z]) => [x, STRIP.y, z, STRIP.width, 1, STRIP.length]), material({ FACE: 1, STRIP: 1 }), face);
    shell.renderOrder = 1; // drawn last, so hidden parts of the room cost nothing
    scene.add(shell, boxes(metal, material({})), boxes(canvases, material({ CANVAS: 1 })), overhead, bodies, lenses, faces);

    const flicker = flickering();
    let lit = null;
    return (time, dt) => {
      uniforms.uTime.value = time;
      STRIP.flicker.forEach((strip, i) => {
        const power = flicker[i](time) * STRIP.light / 2;
        uniforms.uPower.value[strip * 2] = uniforms.uPower.value[strip * 2 + 1] = power;
      });
      const { x, y, z } = camera.position;

      // The lamp of the nearest work comes on. The one already lit keeps a little slack, so an edge can't flicker.
      const away = (lamp) => Math.hypot(x - lamp.work[0], z - lamp.work[1]) - (lamp === lit ? 0.5 : 0);
      const nearest = LAMPS.filter((lamp) => lamp.work).reduce((a, b) => (away(b) < away(a) ? b : a));
      lit = away(nearest) < LAMP.near ? nearest : null;
      LAMPS.forEach((lamp, i) => {
        if (!lamp.work) return;
        const at = uniforms.uLampAt.value[i], goal = lamp === lit ? LAMP.strength : 0;
        at.w += (goal - at.w) * (1 - Math.exp((-3 * dt) / (goal ? LAMP.rise : LAMP.fall)));
      });

      POINTS.forEach(([px, py, pz], i) => {
        const flat = (x - px) ** 2 + (z - pz) ** 2;
        uniforms.uStart.value[i].set(1 / Math.sqrt(flat + (y - py - RISE) ** 2 + SOFT[0]), 1 / Math.sqrt(flat + (y - py) ** 2 + SOFT[1]));
      });
    };
  },
};
