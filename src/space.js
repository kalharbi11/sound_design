import {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, Data3DTexture, DataTexture, Float32BufferAttribute, FogExp2, HemisphereLight, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PlaneGeometry, Quaternion, RedFormat, RepeatWrapping,
  ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import { buildOverhead } from './overhead.js';
import { buildPanels, layout, metalParts, PANEL } from './panels.js';

// The space: a dark, foggy hall with cables and pipes overhead and three small rooms set into the right wall.

// ---- Numbers to tune ----------------------------------------------------------------------------------------------
// One grid for everything: square wall panels in 3 full rows, and floor slabs exactly 2 wall panels wide, so the joints
// meet at every corner. The room is a whole number of slabs: 4 wide, 5 deep.
const TILE = 3.3;
const ROOM = { width: TILE * 8, depth: TILE * 10, height: TILE * 3 };
const EXPOSURE = 1;

// Small open rooms set into the right wall: 2 wall panels wide, 1.5 high and one floor slab deep, with 1 panel of wall
// between them and at each end. `at` is the middle of each (z); they are evenly spaced around 0.
const NICHE = { width: TILE * 2, height: TILE * 1.5, depth: TILE * 2, at: [-TILE * 3, 0, TILE * 3] };
// Two of the hall's fluorescent strips against each small room's ceiling, side by side, pointing into the room.
const NICHE_LIGHT = {
  apart: TILE,             // metres between the two
  light: 0.2,              // light each gives its room
  face: 0.8,               // brightness of the plastic, 1 = as bright as the hall's
  haze: 0.5,               // light hanging in the haze inside, 1 = as thick as in the hall
  ambient: 0.6,            // light reaching everything in there evenly, 1 = as in the hall
};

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
const LAMPS = DOWN.at.map(([x, z, strength]) => ({ at: new Vector3(x, DOWN.y, z), aim: new Vector3(0, -1, 0), strength, angle: DOWN.angle }));
// Each strip lights the room from two points, so its glow is long rather than round.
const POINTS = STRIP.at.flatMap(([x, z]) => [-1, 1].map((end) => [x, STRIP.y, z + end * STRIP.length * 0.28]));
const PLACES = layout(NICHE, ROOM.width / 2); // the panels and signs
const NICHE_STRIP_Y = NICHE.height - STRIP.housing - 0.012; // their faces: the housing touches the ceiling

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
        #ifdef NICHE
          vTone = ${f(NICHE_LIGHT.face * STRIP.light / 2)};
        #else
          vTone = uPower[gl_InstanceID * 2];
        #endif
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
  const vec3 ROOMLET = vec3(${f(NICHE.depth)}, ${f(NICHE.height)}, ${f(NICHE.width / 2)}); // a small room: depth, height, half width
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
  #if defined(SCREEN) || defined(PLATE)
    uniform sampler2D uMap;
    uniform float uGlow; // light of its own, so it can be read in the dark
    uniform vec2 uSize;
  #endif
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

  // ---- The small rooms. Walls block light: it only passes between a small room and the hall through the opening.
  // Middle (z) of the small room nearest to z
  float middle(float z) { return ${f(NICHE.at[1] - NICHE.at[0])} * clamp(floor(z / ${f(NICHE.at[1] - NICHE.at[0])} + 0.5), -1.0, 1.0); }
  // Each of the two strips lights its room from two points.
  vec3 nicheLight(int i, float mid) {
    return vec3(HALF.x + ROOMLET.x * 0.5 + (i % 2 == 0 ? -1.0 : 1.0) * ${f(STRIP.length * 0.28)}, ${f(NICHE_STRIP_Y)}, mid + (i < 2 ? -0.5 : 0.5) * ${f(NICHE_LIGHT.apart)});
  }
  // How much of a light at p + L is seen from p through the opening; the shadow's edge softens with distance.
  float through(vec3 p, vec3 L, float mid) {
    float t = (HALF.x - p.x) / L.x;
    vec2 at = p.yz + L.yz * t;
    float soft = 0.02 + 0.5 * t;
    return smoothstep(-soft, soft, ROOMLET.y - at.x) * smoothstep(-soft, soft, ROOMLET.z - abs(at.y - mid));
  }
  // Light a strip leaves in the haze along a stretch of the view ray. v: from the strip to where the stretch starts.
  // The same sums as for the hall's strips in main(), which have part of them worked out beforehand.
  float hang(vec3 v, vec3 dir, float len) {
    float B = dot(dir, v), C = dot(v, v), H = -v.y;
    float end = dir.y > 0.0 ? clamp(H / dir.y, 0.0, len) : len;
    float Bl = B - RISE * dir.y, Cl = C + 2.0 * RISE * H + RISE * RISE + SOFT.x, ql = Cl - Bl * Bl;
    H += RISE;
    float beam = ((H * (end + Bl) + dir.y * (Bl * end + Cl)) / sqrt(end * (end + 2.0 * Bl) + Cl) - (H * Bl + dir.y * Cl) / sqrt(Cl)) / ql;
    C += SOFT.y;
    float q = C - B * B;
    float halo = ((len + B) / sqrt(len * (len + 2.0 * B) + C) - B / sqrt(C)) / q;
    return (${f(HAZE.beam)} * max(beam, 0.0) + ${f(HAZE.halo)} * halo) * exp(-SIGMA * (clamp(-B, 0.0, len) + sqrt(q)));
  }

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
    vec3 n = normalize(vNormal);
    vec3 ray = vPos - cameraPosition;
    float far = length(ray);
    ray /= far;

    float mid = middle(vPos.z);
    // In a small room: the surface, the visitor. A pixel on the hall's far corners can land just past the wall, hence all three.
    bool inside = vPos.x > HALF.x + 0.003 && vPos.y < ROOMLET.y + 0.1 && abs(vPos.z - mid) < ROOMLET.z + 0.1;
    bool here = cameraPosition.x > HALF.x;
    float door = (HALF.x - cameraPosition.x) / ray.x; // where the view passes the opening, if it does
    float hall = inside ? (here ? 0.0 : door) : far;  // how much of the view is through the hall's haze

    // ---- What the surface is made of
    float albedo = ${f(CONCRETE.metal)};
    #ifdef TONED
      albedo = vTone;
    #endif
    vec3 tint = vec3(1.0);
    #ifdef PLATE
      // Brushed metal with a thin bright edge, and the writing on it
      vec4 ink = texture2D(uMap, vUv);
      vec2 rim = min(vUv, 1.0 - vUv) * uSize;
      float metal = PLATE * (0.75 + 0.5 * texture2D(uGrain, vec2(vUv.x * uSize.x * 0.12, vUv.y * uSize.y * 5.0)).r);
      metal *= 1.0 + 0.8 * (1.0 - smoothstep(0.0, 0.004, min(rim.x, rim.y)));
      albedo = 1.0;
      tint = mix(vec3(metal), ink.rgb * 0.8, ink.a);
    #endif
    #ifdef SCREEN
      albedo = 0.5;
      tint = texture2D(uMap, vUv).rgb;
    #endif
    float sheen = 0.0;
    float open = 1.0;
    #ifdef SHELL
      vec3 edge = vec3(HALF.x - abs(vPos.x), min(vPos.y, HALF.y - vPos.y), HALF.z - abs(vPos.z));
      if (inside) edge = vec3(HALF.x + ROOMLET.x - vPos.x, min(vPos.y, ROOMLET.y - vPos.y), ROOMLET.z - abs(vPos.z - mid));
      else if (vPos.x > 0.0 && n.y > 0.5) edge.x = length(vec2(edge.x, max(ROOMLET.z - abs(vPos.z - mid), 0.0))); // no wall at an opening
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
      if (inside) fade *= through(vPos, L, mid);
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
      float end = ray.y > 0.0 ? min(hall, H / ray.y) : hall;
      float Bl = B - RISE * ray.y, Cl = C + 2.0 * RISE * H + RISE * RISE + SOFT.x, ql = Cl - Bl * Bl;
      H += RISE;
      float beam = ((H * (end + Bl) + ray.y * (Bl * end + Cl)) / sqrt(end * (end + 2.0 * Bl) + Cl)
                  - (H * Bl + ray.y * Cl) * uStart[i].x) / ql;
      C += SOFT.y;
      float q = C - B * B;
      float halo = ((hall + B) / sqrt(hall * (hall + 2.0 * B) + C) - B * uStart[i].y) / q;
      float near = clamp(-B, 0.0, hall);
      glow += (${f(HAZE.beam)} * max(beam, 0.0) + ${f(HAZE.halo)} * halo) * exp(-SIGMA * (near + sqrt(q))) * uPower[i];
    }

    // ---- The small rooms' strips: light on surfaces, and in the stretch of haze inside the room
    #if defined(SHELL) || defined(PLATE) || defined(SCREEN)
      for (int i = 0; i < 4; i++) {
        vec3 L = nicheLight(i, mid) - vPos;
        float r2 = dot(L, L) + 0.15, r = sqrt(r2);
        float fade = exp(-SIGMA * r) * ${f(NICHE_LIGHT.light / 2)};
        if (!inside) fade *= through(vPos, L, mid);
        direct += (0.3 * r + 0.7 * max(L.y, 0.0)) * max(dot(L, n), 0.0) / (r2 * r2) * fade;
        if (sheen > 0.0) {
          float along = max(dot(L, bounce), 0.0);
          float miss = (r2 - along * along) / (0.35 + 0.028 * r2);
          gloss += fade / ((1.0 + miss) * (1.0 + miss));
        }
      }
    #endif
    if (inside || here) {
      float from = here ? 0.0 : door, to = inside ? far : door;
      float which = inside ? mid : middle(cameraPosition.z), sum = 0.0;
      for (int i = 0; i < 4; i++) sum += hang(cameraPosition + ray * from - nicheLight(i, which), ray, to - from);
      glow += sum * exp(-SIGMA * from) * ${f(NICHE_LIGHT.light / 2 * NICHE_LIGHT.haze)};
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
      shafts += shaft(ray, hall, uLampAt[i].xyz, uLampAim[i].xyz, uLampAim[i].w, jitter) * uLampAt[i].w;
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
      float even = mix(lit(vPos.z), ${f(NICHE_LIGHT.ambient)}, smoothstep(0.0, 2.0, vPos.x - HALF.x));
      color = uLight * albedo * (direct * ${f(LIGHT.pool)} + wash + spill * ${f(LIGHT.spill)} + ${f(LIGHT.ambient)} * even * open * (0.8 + 0.2 * up));
      color *= tint;
      #if defined(SCREEN) || defined(PLATE)
        color += uLight * tint * uGlow;
      #endif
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
  let z = -end;
  const panel = (to, bottom, top) => quad([wall, bottom, z], [0, 0, to - z], [0, top - bottom, 0]);
  for (const mid of [...NICHE.at, null]) {
    const to = mid === null ? end : mid - half;
    panel(to, 0, NICHE.height);
    panel(to, NICHE.height, ROOM.height);
    if (mid === null) break;
    z = to;
    panel(mid + half, NICHE.height, ROOM.height); // above the opening
    z = mid + half;
    const across = [0, 0, NICHE.width], into = [NICHE.depth, 0, 0], up = [0, NICHE.height, 0];
    const on = (side) => PLACES.panels.find((p) => p.mid === mid && p.side === side);
    quad([wall, 0, mid - half], across, into);
    quad([wall, NICHE.height, mid - half], into, across);
    holed([wall, 0, mid - half], into, up, on('left'));
    holed([wall + NICHE.depth, 0, mid - half], across, up, on('front'));
    holed([wall + NICHE.depth, 0, mid + half], [-NICHE.depth, 0, 0], up, on('right'));
  }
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

export default {
  room: { ...ROOM, niches: NICHE },
  start: { x: 0, z: 15 },
  panels: PLACES.panels,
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
    const material = (defines, own) => {
      const m = new ShaderMaterial({ vertexShader, fragmentShader, defines });
      m.uniforms = own ? { ...uniforms, ...own } : uniforms; // the common values stay shared
      return m;
    };

    const { width, depth, height } = ROOM;
    const shell = new Mesh(shellGeometry(), material({ SHELL: 1 }));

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

    // The small rooms' strips: x, y, z of the middle of each face
    const nicheStrips = NICHE.at.flatMap((z) => [-0.5, 0.5].map((side) => [width / 2 + NICHE.depth / 2, NICHE_STRIP_Y, z + side * NICHE_LIGHT.apart]));
    for (const [x, y, z] of nicheStrips) metal.push([x, y + STRIP.housing / 2 + 0.012, z, STRIP.length + 0.08, STRIP.housing, STRIP.width + 0.1]);

    metal.push(...metalParts(PLACES));
    const panels = buildPanels({ scene, renderer, material, ...PLACES });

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
      metal.push([at.x, (at.y + 0.2 + height) / 2, at.z, 0.03, height - at.y - 0.2, 0.03]);
    });
    const face = new PlaneGeometry().rotateX(Math.PI / 2);
    const faces = boxes(STRIP.at.map(([x, z]) => [x, STRIP.y, z, STRIP.width, 1, STRIP.length]), material({ FACE: 1, STRIP: 1 }), face);
    const nicheFaces = boxes(nicheStrips.map(([x, y, z]) => [x, y, z, STRIP.width, 1, STRIP.length, Math.PI / 2]), material({ FACE: 1, STRIP: 1, NICHE: 1 }), face);
    shell.renderOrder = 1; // drawn last, so hidden parts of the room cost nothing
    scene.add(shell, boxes(metal, material({})), overhead, bodies, lenses, faces, nicheFaces);

    const flicker = flickering();
    return (time, dt) => {
      uniforms.uTime.value = time;
      panels(dt);
      STRIP.flicker.forEach((strip, i) => {
        const power = flicker[i](time) * STRIP.light / 2;
        uniforms.uPower.value[strip * 2] = uniforms.uPower.value[strip * 2 + 1] = power;
      });
      const { x, y, z } = camera.position;

      POINTS.forEach(([px, py, pz], i) => {
        const flat = (x - px) ** 2 + (z - pz) ** 2;
        uniforms.uStart.value[i].set(1 / Math.sqrt(flat + (y - py - RISE) ** 2 + SOFT[0]), 1 / Math.sqrt(flat + (y - py) ** 2 + SOFT[1]));
      });
    };
  },
};
