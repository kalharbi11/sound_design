import {
  BoxGeometry, Color, DataTexture, FogExp2, HemisphereLight, LinearFilter, LinearSRGBColorSpace, LinearMipmapLinearFilter,
  Mesh, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, UnsignedByteType,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A wide, low, empty hall. Both long sides are fogged-up windows; everything else is lit only by them.
// There are no lamps: light and fog are worked out in the surface shader, one layer per pixel, so it stays cheap.

const tune = {
  fogDensity: 0.05, // higher = foggier; 0.03 is clear, 0.09 hides the far wall
  fogGlow: 1.75, // how bright the mist is beside the open sides
  fogReach: 4.6, // metres the bright mist creeps in from the sides
  fogDark: 0.11, // brightness of the mist in the middle of the hall
  hazeAmount: 0.3, // how uneven the mist is, 0 to 1
  hazeSpeed: 0.012, // how fast it drifts
  daylight: 1.5, // daylight reaching the floor, walls and ceiling
  ambient: 0.45, // soft light everywhere; lower = darker far from the sides
  sheen: 0.22, // how much the floor mirrors the bright sides
  shadowTint: 0xebf0f7, // colour of the dim mist and light (slightly cool)
  lightTint: 0xfbfdff, // colour of the bright mist
  floor: 0.14, ceiling: 0.18, wall: 0.68, pillar: 0.3, // how pale each surface is
  eyes: 2.6, // how much the eyes adjust to the glare beside the windows; 0 = not at all
  grain: 0.012, // faint film grain, which also hides banding
};
const exposure = 1.15;

const W = 30, D = 34, H = 3.6;
const opening = 3.42; // top of the open sides
const kerb = 0.14;
const edge = 0.45; // thickness of the kerb and the beam over the open sides
const door = { width: 2.5, height: 2.95, depth: 7 };
const pillar = { x: 10, size: 0.85, firstZ: -14, gap: 11, count: 3 };

const pillars = [];
for (let i = 0; i < pillar.count; i++) for (const side of [-1, 1]) pillars.push({ x: side * pillar.x, z: pillar.firstZ + i * pillar.gap });

const f = (n) => n.toFixed(5);

const vertexShader = /* glsl */ `
  varying vec3 vPos;
  varying vec3 vNormal;
  void main() {
    vPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal = normal;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
  }`;

const fragmentShader = /* glsl */ `
  #define FLOOR 0
  #define CEILING 1
  #define WALL 2
  #define PILLAR 3
  #define RECESS 4
  #define WINDOW 5
  const float HW = ${f(W / 2)}, HD = ${f(D / 2)}, H = ${f(H)}, OPEN = ${f(opening)};
  const float PX = ${f(pillar.x)}, PS = ${f(pillar.size / 2)}, PZ = ${f(pillar.firstZ)}, GAP = ${f(pillar.gap)}, LAST = ${f(pillar.count - 1)};

  uniform sampler2D noiseMap; // r: clouds, g: fine grain, b: streaks, a: thin veins
  uniform float time, fogDensity, fogGlow, fogReach, fogDark, hazeAmount, daylight, ambient, sheen, albedo, grain, adapt;
  uniform vec3 shadowTint, lightTint;
  varying vec3 vPos;
  varying vec3 vNormal;

  float pillarZ(float z) { return PZ + GAP * clamp(floor((z - PZ) / GAP + 0.5), 0.0, LAST); }

  // Brightness of the mist itself at a distance across the hall.
  float mistAt(float x) {
    return fogDark + fogGlow * (exp((x - HW) / fogReach) + exp((-x - HW) / fogReach));
  }
  // The light a ray gathers on its way through the mist, solved exactly so there are no steps to see.
  float gathered(float from, float slope, float far) {
    float a = slope / fogReach - fogDensity;
    a = abs(a) < 1e-3 ? 1e-3 : a;
    return exp((from - HW) / fogReach) * (exp(a * far) - 1.0) / a;
  }
  float cloud(vec3 p) {
    vec2 uv = p.xz * 0.021 + vec2(p.y * 0.05, -p.y * 0.035);
    return texture2D(noiseMap, uv + vec2(time, time * 0.6)).r + texture2D(noiseMap, uv.yx * 1.9 - vec2(time * 0.8, time)).r - 1.0;
  }

  // Daylight from the two open sides on a surface at p facing n (strip-light form factors).
  float lit(vec3 p, vec3 n, float bump) {
    float sum = 0.0;
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1.0 : 1.0;
      float d = max(HW - s * p.x, 0.02);
      float far = d / sqrt(d * d + OPEN * OPEN);
      float f;
      if (abs(n.y) > 0.5) f = 0.5 * (1.0 - far) + 0.012;
      else { float face = 0.5 + 0.5 * n.x * s; f = face * face * sqrt(max(1.0 - far * far, 0.0)); }
      // Pillars hold back some of the light behind them.
      float behind = PX - s * p.x;
      if (behind > -PS && abs(n.x) < 0.5) {
        float spread = PS + 0.12 + max(behind, 0.0) * 0.42;
        float dz = (p.z - pillarZ(p.z)) / spread;
        f *= 1.0 - 0.75 * PS / spread * exp(-dz * dz) * smoothstep(-PS, PS, behind);
      }
      sum += f * (1.0 + s * bump);
    }
    return sum * daylight;
  }

  float line(float x, float gap, float width, float blur) { // joints, kept from shimmering far away
    float d = abs(fract(x / gap + 0.5) - 0.5) * gap;
    float w = max(width, blur);
    return (1.0 - smoothstep(w * 0.5, w * 0.6 + blur * 0.5, d)) * min(width / w, 1.0);
  }
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }

  void main() {
    vec3 ray = vPos - cameraPosition;
    float dist = length(ray);
    vec3 dir = ray / dist;
    vec3 n = normalize(vNormal);
    float shade = 0.0;
    float reach = dist; // how far the ray travels inside the hall

  #if KIND == WINDOW
    // Fogged-up glass. From across the hall it is a plain glow; the frames and the wet film show as you come near.
    vec2 sky = vec2(atan(dir.z, abs(dir.x)) * 0.22, dir.y * 0.5);
    float c = texture2D(noiseMap, sky + vec2(time * 0.7, time * 0.2)).r + texture2D(noiseMap, sky * 2.1 - vec2(time, 0.0)).r - 1.0;
    shade = (fogGlow + fogDark) * (1.3 + 0.35 * c * hazeAmount) * mix(0.35, 1.05, smoothstep(-0.8, 0.15, dir.y + 0.25 * (vPos.y / OPEN - 0.5)));
    vec2 uv = vPos.zy;
    vec2 px = fwidth(uv);
    float blur = max(px.x, px.y);
    float near = exp(-dist / 7.0);
    float film = texture2D(noiseMap, uv * 0.11 + 0.2).r * 0.6 + texture2D(noiseMap, uv.yx * 0.37).r * 0.4;
    float runs = texture2D(noiseMap, vec2(uv.y * 0.07, uv.x * 0.33 + 0.1)).b;
    float wet = texture2D(noiseMap, uv * 1.3).g;
    shade *= 1.0 + near * ((film - 0.5) * 0.7 + (runs - 0.5) * 0.35 * smoothstep(0.0, 1.5, uv.y) + (wet - 0.5) * 0.16);
    float foot = exp(-uv.y / 0.35) + exp(-(OPEN - uv.y) / 0.2);
    shade *= 1.0 - 0.35 * foot * (0.3 + near);
    float frame = max(line(uv.x, 2.0, 0.05, blur), line(uv.y - 2.55, 20.0, 0.04, blur));
    shade *= 1.0 - frame * (0.1 + 0.75 * near);
  #else
    vec2 uv = abs(n.y) > 0.5 ? vPos.xz : abs(n.x) > 0.5 ? vPos.zy : vPos.xy;
    vec2 px = fwidth(uv);
    float blur = max(px.x, px.y);
    vec4 big = texture2D(noiseMap, uv * 0.037 + 0.31);
    vec4 mid = texture2D(noiseMap, uv.yx * 0.173 + 0.17);
    vec4 small = texture2D(noiseMap, uv * 0.83);
    float tone = albedo;
    float bump = 0.0;
    float gloss = 0.0;

    #if KIND == FLOOR
      float relief = texture2D(noiseMap, uv * 0.83 + vec2(0.004, 0.0)).g - small.g;
      float relief2 = texture2D(noiseMap, uv.yx * 0.173 + vec2(0.17, 0.174)).r - mid.r;
      bump = relief * 1.1 + relief2 * 2.0;
      // Two worn lanes lead to the doorway.
      float lane = abs(abs(uv.x + (big.r - 0.5) * 1.4) - 3.2);
      float worn = (1.0 - smoothstep(0.2, 1.5, lane)) * smoothstep(0.25, 0.65, mid.r + 0.15);
      float stain = smoothstep(0.5, 0.75, big.r * 0.6 + mid.r * 0.4);
      tone *= 0.55 + 0.5 * big.r + 0.45 * mid.r;
      tone *= 1.0 - 0.5 * worn - 0.3 * stain;
      tone *= 0.82 + 0.36 * small.g;
      tone *= 1.0 - 0.25 * smoothstep(0.72, 0.95, small.a) * mid.b;
      tone *= 1.0 - 0.22 * max(line(uv.x + 3.0, 6.0, 0.008, blur), line(uv.y + 1.0, 6.0, 0.008, blur));
      gloss = clamp(0.25 + 0.9 * mid.r - 0.5 * worn + 0.5 * stain, 0.0, 1.2);
    #elif KIND == CEILING
      vec2 size = vec2(1.5, 0.75);
      vec2 cell = floor((uv + vec2(0.75, 0.0)) / size);
      float panel = hash(cell + 17.0);
      vec2 at = fract((uv + vec2(0.75, 0.0)) / size) - 0.5;
      tone *= 0.86 + 0.2 * panel + 0.25 * (big.r - 0.5) + 0.2 * (mid.r - 0.5);
      // Panels hang a hair out of level, so each catches the light slightly differently.
      bump = (hash(cell + 91.0) - 0.5) * 0.35 + at.x * (panel - 0.5) * 0.3;
      tone *= 0.9 + 0.2 * texture2D(noiseMap, uv.yx * vec2(0.31, 0.31) + panel).b;
      tone *= 0.93 + 0.14 * small.g;
      tone *= 1.0 - 0.16 * smoothstep(0.55, 0.8, big.r) * smoothstep(0.45, 0.7, mid.r);
      tone *= 1.0 - 0.55 * max(line(uv.x + 0.75, size.x, 0.011, blur), 0.7 * line(uv.y, size.y, 0.01, blur));
    #else
      // Cast concrete and old paint: cloudy, with runs coming down from the top and a scuffed foot.
      float runs = texture2D(noiseMap, vec2(vPos.y * 0.05 + 0.4, uv.x * 0.21)).b;
      tone *= 0.72 + 0.3 * big.r + 0.26 * mid.r;
      tone *= 1.0 - 0.16 * smoothstep(0.45, 0.85, runs) * smoothstep(0.6, 3.4, vPos.y);
      tone *= 0.92 + 0.16 * small.g;
      tone *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.5, vPos.y + (mid.r - 0.5) * 0.7));
      #if KIND == WALL
        tone *= 1.0 - 0.45 * line(uv.x + 1.5, 3.0, 0.012, blur);
      #endif
      bump = (texture2D(noiseMap, uv * 0.83 + vec2(0.004, 0.0)).g - small.g) * 0.5;
    #endif

    float light = lit(vPos, n, clamp(bump, -0.6, 0.6)) + ambient * mistAt(vPos.x);

    // Corners and the feet of pillars sit a little darker.
    float corner = 1.0;
    #if KIND == FLOOR || KIND == CEILING
      float end = HD - abs(vPos.z);
      light += 0.1 * exp(-end / 5.0); // light bounced off the pale end walls
      corner *= 1.0 - 0.35 * exp(-end / 0.4);
      vec2 q = abs(vec2(abs(vPos.x) - PX, vPos.z - pillarZ(vPos.z))) - PS;
      corner *= 1.0 - 0.5 * exp(-length(max(q, 0.0)) / 0.28);
    #else
      corner *= (1.0 - 0.4 * exp(-vPos.y / 0.3)) * (1.0 - 0.35 * exp(-(H - vPos.y) / 0.4));
    #endif
    shade = tone * light * corner;

    #if KIND == FLOOR
      // The damp floor picks up a blurred mirror image of the open sides.
      vec3 m = reflect(dir, normalize(vec3(bump * 0.12, 1.0, relief2 * 0.1)));
      float s = sign(m.x);
      float run = (HW - s * vPos.x) / max(abs(m.x), 1e-3);
      float endWall = (HD - sign(m.z) * vPos.z) / max(abs(m.z), 1e-3);
      float rise = run * m.y;
      float seen = (1.0 - smoothstep(0.0, OPEN * 2.6, rise)) * smoothstep(-0.35, 0.35, (endWall - run) / (run + 1.0));
      float tp = (PX - s * vPos.x) / max(abs(m.x), 1e-3);
      float zp = vPos.z + m.z * tp;
      if (tp > 0.0) seen *= 1.0 - 0.8 * (1.0 - smoothstep(PS * 0.6, PS * 1.5 + tp * 0.06, abs(zp - pillarZ(zp))));
      float fresnel = 0.03 + 0.97 * pow(1.0 - clamp(-dir.y, 0.0, 1.0), 5.0);
      shade += sheen * gloss * fresnel * seen * (fogGlow * 0.7) * exp(-fogDensity * run);
    #endif

    #if KIND == RECESS
      float into = max(-HD - vPos.z, 0.0);
      shade = shade * 0.6 * exp(-into * 0.6) + fogDark * 0.45 * (1.0 - exp(-into * 0.12));
      reach = min(reach, max((-HD - cameraPosition.z) / min(dir.z, -1e-4), 0.0));
    #endif
  #endif

    float clear = exp(-fogDensity * reach);
    float mist = fogDark * (1.0 - clear)
      + fogDensity * fogGlow * (gathered(cameraPosition.x, dir.x, reach) + gathered(-cameraPosition.x, -dir.x, reach));
    float uneven = 0.4 * cloud(cameraPosition + dir * min(reach, 4.0))
      + 0.6 * cloud(cameraPosition + dir * min(reach, 11.0)) + 0.6 * cloud(cameraPosition + dir * min(reach, 22.0));
    mist *= max(1.0 + hazeAmount * uneven, 0.2);

    float value = (shade * clear + mist) * adapt;
    gl_FragColor = vec4(vec3(value), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Tinted last, because the tone curve would shift the hue of near-greys.
    gl_FragColor.rgb *= mix(shadowTint, lightTint, smoothstep(0.2, 0.9, gl_FragColor.g));
    float dust = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(time * 997.0) * 61.0, vec2(0.06711056, 0.00583715))));
    float dust2 = fract(sin(dot(gl_FragCoord.xy + fract(time * 613.0) * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
    gl_FragColor.rgb += (dust + dust2 - 1.0) * grain;
  }`;

// One repeating noise picture feeds every surface and the mist.
function buildNoise(size = 512) {
  let seed = 7;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const layer = (out, fx, fy, amount, ridged) => {
    const grid = Float32Array.from({ length: fx * fy }, random);
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * fy, y0 = Math.floor(gy), ty = gy - y0, sy = ty * ty * (3 - 2 * ty);
      const r0 = y0 * fx, r1 = ((y0 + 1) % fy) * fx;
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * fx, x0 = Math.floor(gx), tx = gx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % fx;
        const a = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * sx;
        const b = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * sx;
        const v = a + (b - a) * sy;
        out[y * size + x] += amount * (ridged ? 1 - Math.abs(v * 2 - 1) : v);
      }
    }
  };
  const channels = [
    [[4, 4, 1], [8, 8, 0.6], [16, 16, 0.36], [32, 32, 0.2], [64, 64, 0.12], [128, 128, 0.07]],
    [[64, 64, 0.5], [128, 128, 0.7], [256, 256, 1], [512, 512, 0.8]],
    [[3, 48, 1], [5, 96, 0.8], [9, 192, 0.5]],
    [[6, 6, 1, true], [13, 13, 0.5, true], [27, 27, 0.25, true]],
  ];
  const data = new Uint8Array(size * size * 4);
  channels.forEach((layers, c) => {
    const out = new Float32Array(size * size);
    for (const l of layers) layer(out, ...l);
    // Centre every channel on 0.5 with the same spread, so the shader's thresholds mean the same for all.
    let mean = 0, spread = 0;
    for (const v of out) mean += v / out.length;
    for (const v of out) spread += (v - mean) ** 2 / out.length;
    spread = Math.sqrt(spread);
    for (let i = 0; i < out.length; i++) data[i * 4 + c] = Math.max(0, Math.min(255, 127.5 + ((out[i] - mean) / spread) * 46));
  });
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const box = (w, h, d, x, y, z) => new BoxGeometry(w, h, d).translate(x, y, z);
const flat = (w, h, x, y, z, rx = 0, ry = 0) => new PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(x, y, z);

export default {
  label: 'Low hall',
  room: { width: W, depth: D, height: H },
  start: { x: 0, z: 14 },
  blocks: pillars.map(({ x, z }) => ({ x, z, width: pillar.size, depth: pillar.size })),
  exposure,
  build({ scene, camera }) {
    const common = { noiseMap: { value: buildNoise() }, time: { value: 0 }, adapt: { value: 1 } };
    for (const name of ['fogDensity', 'fogGlow', 'fogReach', 'fogDark', 'hazeAmount', 'daylight', 'ambient', 'sheen', 'grain']) common[name] = { value: tune[name] };
    for (const name of ['shadowTint', 'lightTint']) common[name] = { value: new Color().setHex(tune[name], LinearSRGBColorSpace) };
    const add = (kind, albedo, parts, options) => {
      const material = new ShaderMaterial({ vertexShader, fragmentShader, defines: { KIND: kind }, uniforms: { ...common, albedo: { value: albedo } }, ...options });
      const mesh = new Mesh(parts.length > 1 ? mergeGeometries(parts) : parts[0], material);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    };

    const full = W + edge * 2;
    const sideWall = (full - door.width) / 2;
    const sideX = (full + door.width) / 4;
    const back = -D / 2;
    add('PILLAR', tune.pillar, [
      ...pillars.map(({ x, z }) => box(pillar.size, H, pillar.size, x, H / 2, z)),
      ...[-1, 1].flatMap((s) => [
        box(edge, H - opening, D, (s * (W + edge)) / 2, (H + opening) / 2, 0),
        box(edge, kerb, D, (s * (W + edge)) / 2, kerb / 2, 0),
      ]),
    ]);
    add('WALL', tune.wall, [
      flat(sideWall, H, -sideX, H / 2, back),
      flat(sideWall, H, sideX, H / 2, back),
      flat(door.width, H - door.height, 0, (H + door.height) / 2, back),
      flat(full, H, 0, H / 2, D / 2, 0, Math.PI),
    ]);
    add('RECESS', tune.wall * 0.6, [
      flat(door.depth, door.height, -door.width / 2, door.height / 2, back - door.depth / 2, 0, Math.PI / 2),
      flat(door.depth, door.height, door.width / 2, door.height / 2, back - door.depth / 2, 0, -Math.PI / 2),
      flat(door.width, door.depth, 0, door.height, back - door.depth / 2, Math.PI / 2),
      flat(door.width, door.depth, 0, 0, back - door.depth / 2, -Math.PI / 2),
      flat(door.width, door.height, 0, door.height / 2, back - door.depth),
    ]);
    add('FLOOR', tune.floor, [flat(full, D, 0, 0, 0, -Math.PI / 2)]);
    add('CEILING', tune.ceiling, [flat(full, D, 0, H, 0, Math.PI / 2)]);
    add('WINDOW', 0, [-1, 1].map((s) => flat(D, opening, (s * (W + edge)) / 2, opening / 2, 0, 0, (-s * Math.PI) / 2)));

    // Not used by anything above: a plain match for ordinary materials added later (cables and so on).
    scene.fog = new FogExp2(0x6d7174, tune.fogDensity * 0.8);
    scene.add(new HemisphereLight(0xe6edf5, 0x4a4d52, 0.7));

    return (time) => {
      common.time.value = time * tune.hazeSpeed;
      common.adapt.value = 1 / (1 + tune.eyes * Math.exp((Math.abs(camera.position.x) - W / 2) / 4));
    };
  },
};
