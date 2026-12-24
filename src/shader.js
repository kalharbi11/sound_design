import { Color, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { screenLight, screenUniforms } from './screens.js';
import { DARK, DOOR, DOWN, HAZE, LIGHT, NICHE, NICHE_LIGHT, ROOM, STRIP } from './plan.js';
import { driftTexture, grainTexture } from './noise.js';

// The light and haze that everything in the space shares. There are no lights in the scene itself: each material works out
// what reaches it from the strips, the pointed lamps and the screens, and what hangs in the haze in front of it.
// makeMaterials() returns material(part), which every other file uses. What a part can say is listed there.

const RISE = 0.3; // how far above its face each strip's light points sit, for the light in the haze
const SOFT = [0.12, 0.16];

export const f = (n) => Number(n).toFixed(5);
const LAMPS = DOWN.at.map(([x, z, strength]) => ({ at: new Vector3(x, DOWN.y, z), aim: new Vector3(0, -1, 0), strength, angle: DOWN.angle }));
// Each strip lights the room from two points, so its glow is long rather than round.
const POINTS = STRIP.at.flatMap(([x, z]) => [-1, 1].map((end) => [x, STRIP.y, z + end * STRIP.length * 0.28]));
export const NICHE_STRIP = { x: ROOM.width / 2 + (DOOR.thick + NICHE.depth) / 2, y: NICHE.height - STRIP.housing - 0.012 }; // middle of their faces: the housing touches the ceiling

const common = /* glsl */`
  precision highp sampler3D;
  #define COUNT ${POINTS.length}
  #define LAMPS ${LAMPS.length}
  const vec3 HALF = vec3(${f(ROOM.width / 2)}, ${f(ROOM.height)}, ${f(ROOM.depth / 2)});
  const vec3 ROOMLET = vec3(${f(NICHE.depth)}, ${f(NICHE.height)}, ${f(NICHE.width / 2)}); // a small room: depth, height, half width
  const vec3 DOOR = vec3(${f(DOOR.thick)}, ${f(DOOR.height)}, ${f(DOOR.width / 2)}); // the way in: thickness of the wall, height, half width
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
  uniform sampler2D uGrain;     // r: fine concrete grain, g: soft clouds, b: blotches
  uniform sampler3D uDrift;

  float lit(float z) { return mix(${f(DARK.level)}, 1.0, smoothstep(${f(DARK.to)}, ${f(DARK.from)}, z)); }

  // How squarely light from d (along the normal) at distance r falls on a surface. soft: 0 = solid, 1 = lets light through
  // from behind, like a leaf or a milky tube.
  float facing(float d, float r, float soft) { return mix(max(d, 0.0), 0.3 * r + 0.4 * abs(d), soft); }

  // ---- The small rooms. Walls block light: it only passes between a small room and the hall through the doorway.
  // Middle (z) of the small room nearest to z
  float middle(float z) { return ${f(NICHE.at[1] - NICHE.at[0])} * clamp(floor(z / ${f(NICHE.at[1] - NICHE.at[0])} + 0.5), -1.0, 1.0); }
  // A pixel on the hall's far corners can land just past the wall, hence all three.
  bool indoors(vec3 p, float mid) { return p.x > HALF.x + 0.003 && p.y < ROOMLET.y + 0.1 && abs(p.z - mid) < ROOMLET.z + 0.1; }
  // Each of the two strips lights its room from two points.
  vec3 nicheLight(int i, float mid) {
    return vec3(${f(NICHE_STRIP.x)} + (i % 2 == 0 ? -1.0 : 1.0) * ${f(STRIP.length * 0.28)}, ${f(NICHE_STRIP.y)}, mid + (i < 2 ? -0.5 : 0.5) * ${f(NICHE_LIGHT.apart)});
  }
  // How much of a light at p + L is seen from p past one face of the doorway; the shadow's edge softens with distance.
  float gate(vec3 p, vec3 L, float mid, float x) {
    float t = (x - p.x) / (abs(L.x) < 1e-5 ? 1e-5 : L.x);
    if (t <= 0.0 || t >= 1.0 || abs(x - p.x) < 0.003) return 1.0; // not in between, or on that face itself
    vec2 at = p.yz + L.yz * t;
    float soft = 0.02 + 0.5 * t;
    return smoothstep(-soft, soft, DOOR.y - at.x) * smoothstep(-soft, soft, DOOR.z - abs(at.y - mid));
  }
  float through(vec3 p, vec3 L, float mid) { return gate(p, L, mid, HALF.x) * gate(p, L, mid, HALF.x + DOOR.x); }

  // ---- Light hanging in the haze
  // Light a strip leaves in the haze along a stretch of the view ray. v: from the strip to where the stretch starts.
  // The same sums as for the hall's strips in hanging(), which have part of them worked out beforehand.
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

  ${screenLight}

  // What the haze does to a surface at p: rgb is the light it adds, a is how much of the surface still shows.
  vec4 hazeTo(vec3 p, float jitter) {
    vec3 ray = p - cameraPosition;
    float far = length(ray);
    ray /= far;
    float mid = middle(p.z);
    bool inside = indoors(p, mid), here = cameraPosition.x > HALF.x;
    float door = (HALF.x - cameraPosition.x) / ray.x; // where the view passes the doorway, if it does
    float hall = inside ? (here ? 0.0 : door) : far;  // how much of the view is through the hall's haze
    float glow = 0.0;
    for (int i = 0; i < COUNT; i++) {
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
    if (inside || here) { // the stretch inside a small room
      float from = here ? 0.0 : door, to = inside ? far : door;
      float which = inside ? mid : middle(cameraPosition.z), sum = 0.0;
      for (int i = 0; i < 4; i++) sum += hang(cameraPosition + ray * from - nicheLight(i, which), ray, to - from);
      glow += sum * exp(-SIGMA * from) * ${f(NICHE_LIGHT.light / 2 * NICHE_LIGHT.haze)};
    }
    float shafts = 0.0;
    for (int i = 0; i < LAMPS; i++) {
      if (uLampAt[i].w < 0.01) continue; // off
      shafts += shaft(ray, hall, uLampAt[i].xyz, uLampAim[i].xyz, uLampAim[i].w, jitter) * uLampAt[i].w;
    }
    glow += shafts * ${f(HAZE.shafts / 80)};
    vec3 colored = uLight * glow;
    if (hall > 0.0) colored += screenHaze(ray, hall, jitter);

    // Slow unevenness of the haze, felt at three depths
    vec3 wind = vec3(uTime, uTime * 0.25, uTime * 0.6) * ${f(HAZE.speed)};
    float drift = 0.0;
    drift += textureLod(uDrift, (cameraPosition + ray * min(far, 4.0) + wind) / 9.0, 0.0).r * 0.3;
    drift += textureLod(uDrift, (cameraPosition + ray * min(far, 9.0) + wind) / 13.0, 0.0).r * 0.4;
    drift += textureLod(uDrift, (cameraPosition + ray * min(far, 17.0) + wind) / 19.0, 0.0).r * 0.3;
    drift = 1.0 + (drift - 0.5) * 2.0 * ${f(HAZE.drift)};

    float clear = exp(-SIGMA * far * mix(1.0, drift, 0.5));
    float height = cameraPosition.y + ray.y * min(far, 9.0);
    float depth = lit(cameraPosition.z + ray.z * min(far, 3.0)) * 0.35 + lit(cameraPosition.z + ray.z * min(far, 9.0)) * 0.35
      + lit(cameraPosition.z + ray.z * min(far, 18.0)) * 0.3;
    float murk = ${f(HAZE.ambient)} * depth * (1.0 - 0.06 * height);
    return vec4(uHaze * murk * (1.0 - clear) * drift + colored * SIGMA * drift, clear);
  }

  // Light reaching a surface at p. sideways: also what the strips throw sideways, for things hanging near them.
  // open: how much of the even light gets there (less in corners).
  vec3 lightAt(vec3 p, vec3 n, float soft, float open, bool sideways) {
    float mid = middle(p.z);
    bool inside = indoors(p, mid);
    float direct = 0.0, spill = 0.0, wash = 0.0;
    for (int i = 0; i < COUNT; i++) {
      vec3 L = uPanels[i] - p;
      float r2 = dot(L, L) + 0.15, r = sqrt(r2);
      float fade = exp(-SIGMA * r) * uPower[i];
      if (inside) fade *= through(p, L, mid);
      float down = max(L.y, 0.0), square = facing(dot(L, n), r, soft);
      direct += down * down * square / (r2 * r2 * r) * fade;
      if (sideways) spill += (0.35 + 0.65 * square / r) / (r2 + 0.6) * fade;
    }
    if (p.x > HALF.x - 6.0) for (int i = 0; i < 4; i++) { // the small rooms' strips
      vec3 L = nicheLight(i, mid) - p;
      float r2 = dot(L, L) + 0.15, r = sqrt(r2);
      float fade = exp(-SIGMA * r) * ${f(NICHE_LIGHT.light / 2)} * through(p, L, mid) * smoothstep(-6.0, -4.0, p.x - HALF.x);
      direct += (0.3 * r + 0.7 * max(L.y, 0.0)) * facing(dot(L, n), r, soft) / (r2 * r2) * fade;
    }
    for (int i = 0; i < LAMPS; i++) {
      if (uLampAt[i].w < 0.01) continue; // off
      vec3 L = uLampAt[i].xyz - p;
      float r2 = dot(L, L), r = sqrt(r2);
      float within = smoothstep(uLampAim[i].w, 1.0, -dot(L, uLampAim[i].xyz) / r);
      wash += within * within * facing(dot(L, n), r, soft) / (r * r2 + 0.1) * exp(-SIGMA * r) * uLampAt[i].w;
    }
    float even = mix(lit(p.z), ${f(NICHE_LIGHT.ambient)}, smoothstep(0.0, 2.0, p.x - HALF.x));
    vec3 sum = uLight * (direct * ${f(LIGHT.pool)} + wash + spill * ${f(LIGHT.spill)} + ${f(LIGHT.ambient)} * even * open * (0.9 + 0.1 * n.y));
    if (!inside) sum += screenLightAt(p, n, soft);
    return sum;
  }

  // Reflections of the lights in a surface at p. blur: 0.35 for worn concrete, less for wet, plastic or glass.
  vec3 glossAt(vec3 p, vec3 n, float blur) {
    float mid = middle(p.z), gloss = 0.0;
    bool inside = indoors(p, mid);
    vec3 ray = normalize(p - cameraPosition), bounce = reflect(ray, n);
    for (int i = 0; i < COUNT; i++) {
      vec3 L = uPanels[i] - p;
      float r2 = dot(L, L) + 0.15, along = max(dot(L, bounce), 0.0);
      float miss = (r2 - along * along) / (blur + 0.08 * blur * r2);
      gloss += exp(-SIGMA * sqrt(r2)) * uPower[i] * (inside ? through(p, L, mid) : 1.0) / ((1.0 + miss) * (1.0 + miss));
    }
    if (p.x > HALF.x - 6.0) for (int i = 0; i < 4; i++) {
      vec3 L = nicheLight(i, mid) - p;
      float r2 = dot(L, L) + 0.15, along = max(dot(L, bounce), 0.0);
      float miss = (r2 - along * along) / (blur + 0.08 * blur * r2);
      gloss += exp(-SIGMA * sqrt(r2)) * ${f(NICHE_LIGHT.light / 2)} * through(p, L, mid) * smoothstep(-6.0, -4.0, p.x - HALF.x) / ((1.0 + miss) * (1.0 + miss));
    }
    vec3 sum = uLight * gloss;
    if (!inside) sum += screenGloss(p, bounce, blur);
    return sum * (0.02 + 0.3 * pow(1.0 - max(dot(-ray, n), 0.0), 5.0));
  }

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

const vertexShader = /* glsl */`
  ${common}
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec2 vUv;
  #ifdef FAST
    centroid varying vec3 vLight; // centroid: or triangles smaller than a pixel, far away, sparkle
    centroid varying vec4 vHaze;
  #endif
  //ATTRIBUTES
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    vUv = uv;
    float soft = 0.0;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    p = modelMatrix * p;
    n = mat3(modelMatrix) * n;
    //VERTEX
    vPos = p.xyz;
    vNormal = n;
    #ifdef FAST
      vLight = lightAt(vPos, normalize(n), soft, 1.0, true);
      vHaze = hazeTo(vPos, 0.5);
    #endif
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`;

const fragmentShader = /* glsl */`
  ${common}
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec2 vUv;
  #ifdef FAST
    centroid varying vec3 vLight; // centroid: or triangles smaller than a pixel, far away, sparkle
    centroid varying vec4 vHaze;
  #endif
  //HEAD
  void main() {
    vec3 n = normalize(vNormal);
    float albedo = 0.03, sheen = 0.0, blur = 0.35, open = 1.0, soft = 0.0, alpha = 1.0;
    vec3 tint = vec3(1.0), emit = vec3(0.0);
    //SURFACE
    vec3 color;
    #ifdef FAST
      color = vLight * open * albedo * tint + emit;
      if (sheen > 0.0) color += glossAt(vPos, n, blur) * sheen * ${f(LIGHT.sheen)};
      color = color * vHaze.a + vHaze.rgb;
    #else
      #ifdef GLOWS
        color = emit; // gives light and catches none
      #else
        color = lightAt(vPos, n, soft, open, /*SIDEWAYS*/) * albedo * tint + emit;
        if (sheen > 0.0) color += glossAt(vPos, n, blur) * sheen * ${f(LIGHT.sheen)};
      #endif
      vec4 haze = hazeTo(vPos, fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
      color = color * haze.a + haze.rgb;
    #endif
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Fine grain hides colour steps in the dark gradients.
    float g = hash(gl_FragCoord.xy) + hash(gl_FragCoord.yx + 17.3) - 1.0;
    gl_FragColor.rgb += g * 1.6 / 255.0;
  }
`;

/** Returns { material, uniforms, update(time, camera) }. */
export function makeMaterials(renderer) {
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
    ...screenUniforms,
  };
  /**
   * A material lit and fogged like everything else. All fields are optional:
   *   surface     GLSL that says what the surface is. It may set: albedo (0-1), tint (vec3), sheen (0 = none, about 1 = worn
   *               concrete), blur (of reflections), emit (vec3, light of its own), open (0-1, dark corners), soft (0-1, lets
   *               light through), n (the normal), alpha, or discard. It can read vPos (metres), vUv, uGrain, uTime.
   *   head        GLSL before main() in the fragment shader: functions, uniforms, varyings
   *   attributes  the same in the vertex shader: attributes, uniforms, varyings
   *   vertex      GLSL in the vertex shader that may change p (vec4, world), n, vUv and soft
   *   uniforms    { name: { value } } of its own; the common ones are shared by every material
   *   fast        true: light and haze are worked out per corner instead of per pixel. For small or thin things (leaves,
   *               cables, rubble); wrong on triangles longer than about half a metre. Set soft in `vertex` then.
   *   glows       true: only gives light (emit)
   *   sideways    false: leave out the light the strips throw sideways. For the walls and floor.
   *   options     for three.js: side, transparent, depthWrite...
   */
  const material = ({ surface = '', head = '', attributes = '', vertex = '', uniforms: own, fast, glows, sideways = true, options } = {}) => {
    const defines = {};
    if (fast) defines.FAST = 1;
    if (glows) defines.GLOWS = 1;
    const m = new ShaderMaterial({
      vertexShader: vertexShader.replace('//ATTRIBUTES', () => attributes).replace('//VERTEX', () => vertex),
      fragmentShader: fragmentShader.replace('/*SIDEWAYS*/', String(!!sideways)).replace('//HEAD', () => head).replace('//SURFACE', () => surface),
      defines, ...options,
    });
    m.uniforms = own ? { ...uniforms, ...own } : uniforms; // the common values stay shared
    return m;
  };
  const update = (time, { x, y, z }) => {
    uniforms.uTime.value = time;
    POINTS.forEach(([px, py, pz], i) => {
      const flat = (x - px) ** 2 + (z - pz) ** 2;
      uniforms.uStart.value[i].set(1 / Math.sqrt(flat + (y - py - RISE) ** 2 + SOFT[0]), 1 / Math.sqrt(flat + (y - py) ** 2 + SOFT[1]));
    });
  };
  return { material, uniforms, update };
}
