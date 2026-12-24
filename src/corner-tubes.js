import {
  AdditiveBlending, BufferGeometry, DataTexture, Float32BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, LinearFilter,
  LinearMipmapLinearFilter, Mesh, TextureLoader, Vector3, Vector4, VideoTexture,
} from 'three';
import { GRIDS, SCREENS } from './corner-screens.js';
import { PRINT } from './corner-print.js';
import { farGlow, LIGHTS, screenUniforms } from './screens.js';
import { gallery } from './zones.js';

// The glass of every screen in the corner: what each shows, the videos behind them, and the light they give.
// What is on which screen: src/corner-screens.js.

// ---- Numbers to tune ----------------------------------------------------------------------------------------------
const FOLDER = 'corner/videos/';
const FILES = 4;            // how many different videos and pictures can be on at once
const WATCH = 19;           // metres from the corner within which the videos run
const LOOKS = 4;            // times a second a video is looked at, for the colour of the light it gives
const BRIGHT = 1.0;         // of a white screen
const HALO = 0.2;           // glow around each screen in the haze
const COLOR = 0.45;         // how much of a video's own colour is left, 0 = none
const EVENTS = [14, 45];    // seconds between two hiccups of one screen (a roll, a tear), far away; closer by it's a third
const DARK = [5, 11];       // seconds between two screens going dark, once the visitor is close
const TINTS = { cool: [0.84, 0.95, 1], green: [0.74, 1, 0.84], lilac: [0.92, 0.8, 1], warm: [1, 0.86, 0.62], amber: [1, 0.36, 0.08], phosphor: [0.22, 1, 0.42] };
// -------------------------------------------------------------------------------------------------------------------

const MODES = ['off', 'static', 'bars', 'glow', 'trace', 'count', 'meter', 'picture'];
const MEAN = { off: 0, static: 0.3, bars: 0.33, glow: 0.8, trace: 0.05, count: 0.06, meter: 0.4, picture: 0 }; // average brightness
const vec4 = (v) => `vec4(${v.map((n) => n.toFixed(6)).join(', ')})`;

const attributes = (count) => /* glsl */`
  attribute float screen;
  uniform vec4 uShow[${count}];   // what (MODES), how far on 0-1, how far the picture has rolled, snow 0-1
  uniform vec4 uTint[${count}];   // colour times brightness; w: how far lines are torn sideways
  uniform vec4 uPart[${count}];   // where in the picture its lower left corner is, and which way across goes
  uniform vec4 uPart2[${count}];  // which way up goes; which file; random
  uniform vec4 uGlass[${count}];  // width, height, number, 1 = round
  flat varying vec4 vShow;
  flat varying vec4 vTint;
  flat varying vec4 vPart;
  flat varying vec4 vPart2;
  flat varying vec4 vGlass;
`;
const vertex = 'int s = int(screen + 0.5); vShow = uShow[s]; vTint = uTint[s]; vPart = uPart[s]; vPart2 = uPart2[s]; vGlass = uGlass[s];';

const head = /* glsl */`
  flat varying vec4 vShow;
  flat varying vec4 vTint;
  flat varying vec4 vPart;
  flat varying vec4 vPart2;
  flat varying vec4 vGlass;
  uniform sampler2D uSheet;
  uniform sampler2D ${Array.from({ length: FILES }, (_, i) => `uFile${i}`).join(', ')};
  uniform float uAir;    // brighter from far away, see FAR in src/screens.js
  uniform vec4 uNow;     // still picture 0-1, visitor's distance in metres, nearness 0-1, 1 = show the numbers

  // Fades detail that is finer than the pixels instead of letting it shimmer
  float clearly(float cycles) { return 1.0 - smoothstep(0.3, 0.75, cycles); }
  float wave(float a, float b) { return texture2D(uGrain, vec2(a, b)).g; }

  vec3 fromFile(vec2 q, float blurred) {
    vec2 at = vPart.xy + vPart.zw * q.x + vPart2.xy * q.y;
    float w = vPart2.z;
    vec3 c = ${Array.from({ length: FILES }, (_, i) => `${i < FILES - 1 ? `w < ${i}.5 ? ` : ''}texture2D(uFile${i}, at, blurred).rgb`).join(' : ')};
    c *= c * (0.3 * c + 0.7) * 1.35;
    c /= 1.0 + 0.5 * c * c; // a white background glows, but keeps its lines
    return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, ${COLOR.toFixed(2)});
  }
  // Snow: specks in lines, thicker and thinner in slow bands
  float snow(vec2 q, float seed) {
    vec2 grid = floor(vec2(136.0, 100.0) * sqrt(vGlass.xy / vec2(0.5, 0.39)));
    float tick = floor(uTime * mix(22.0, 1.5, uNow.x)), wide = max(fwidth(q.x * grid.x), fwidth(q.y * grid.y));
    vec2 cell = floor(q * grid);
    float a = hash(cell + fract(tick * 0.37) * 91.0 + seed * 17.0), b = hash(cell + vec2(1.0, 0.0) + fract(tick * 0.37) * 91.0 + seed * 17.0);
    float speck = mix(a, b, 0.45);
    speck = smoothstep(0.42, 0.85, speck);
    float bands = wave(0.13 + seed, q.y * 0.35 - uTime * 0.021) * 0.8 + wave(0.53 + seed, q.y * 1.7 - uTime * 0.05) * 0.4;
    speck = 0.36 + (speck - 0.36) / max(1.0, wide * 1.3); // far away many specks share a pixel, which evens them out
    return speck * (0.3 + 1.35 * bands * bands);
  }
  float figure(float digit, vec2 at) { // one printed figure; at: 0-1 across its place
    vec4 d = ${vec4(PRINT.digits)};
    if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) return 0.0;
    vec2 uv = vec2(mix(d.x, d.z, (digit + at.x) / 10.0), mix(d.y, d.w, at.y));
    return texture2D(uSheet, uv, -0.5).a;
  }
`;

const surface = /* glsl */`
  float what = vShow.x, on = vShow.y, torn = vTint.w, seed = vPart2.w;
  vec2 c = vUv - 0.5, q = 0.5 + c * (1.015 + 0.09 * dot(c, c) * 4.0);          // the picture bends with the glass
  bool plain = what > 4.5 && what < 6.5;                                       // figures and needles: no tube
  vec2 corner = max(abs(c) * 2.0 - 0.82, 0.0) / 0.18;
  float inside = vGlass.w > 0.5 ? 1.0 - smoothstep(0.46, 0.5, length(c)) : plain ? 1.0 : 1.0 - smoothstep(0.55, 1.0, length(corner));
  // Going dark, the picture falls together into a line
  float flat2 = plain ? 1.0 : max(on * on, 0.004);
  q.y = 0.5 + (q.y - 0.5) / flat2;
  if (!plain) { // the picture ends softly, just inside the glass
    vec2 hem = min(q, 1.0 - q) / (0.012 + 1.5 * fwidth(q));
    inside *= smoothstep(0.0, 1.0, hem.x) * smoothstep(0.0, 1.0, hem.y);
  }
  float power = plain ? on : on * mix(3.0, 1.0, on);

  float lines = clamp(vGlass.y * 420.0, 60.0, 190.0), row = q.y * lines, thick = fwidth(row);
  float rolled = q.y + vShow.z, seam = plain ? 1.0 : smoothstep(0.0, 0.035, abs(fract(rolled + 0.5) - 0.5)) + step(vShow.z, 0.0001);
  vec2 r = vec2(q.x, vShow.z > 0.0001 ? fract(rolled) : q.y);
  float tear = torn * smoothstep(0.35, 0.8, wave(r.y * 0.9 + 0.2, uTime * 0.11 + seed));
  r.x += tear * (0.35 * (wave(r.y * 4.0, uTime * 0.35) - 0.5) + 0.04 * (hash(vec2(floor(row), floor(uTime * 12.0))) - 0.5));
  vec3 picture = vec3(0.0), bleed = vec3(0.0);

  if (what < 0.5) {
  } else if (what < 1.5) {
    picture = bleed = vec3(snow(r, seed));
  } else if (what < 2.5) { // rolling bands
    float y = r.y + uTime * 0.035;
    float b = 0.55 + 0.45 * sin(y * 25.0 + 2.5 * sin(y * 7.0 + seed * 6.0));
    float fine = 0.5 + 0.5 * sin(y * 25.13 * 5.0);
    b = b * b * (0.55 + 0.45 * mix(0.5, fine, clearly(fwidth(y * 20.0)))) + 0.25 * smoothstep(0.55, 0.8, wave(0.3 + seed, y * 0.6));
    picture = bleed = vec3(b * (0.8 + 0.4 * wave(r.x * 0.3 + seed, y * 0.2)) + 0.06 * snow(r, seed));
  } else if (what < 3.5) { // on, but empty
    float uneven = 0.5 + 0.75 * wave(r.x * 0.45 + seed, r.y * 0.4) - 0.9 * dot(c, c);
    float hum = 0.9 + 0.1 * smoothstep(0.0, 0.25, abs(fract(r.y * 0.8 + uTime * 0.045) - 0.5));
    picture = bleed = vec3(uneven * hum * 0.85);
  } else if (what < 4.5) { // a trace
    float shake = 1.0 + 1.6 * uNow.z * uNow.z, line, t = uTime * mix(1.0, 0.0, uNow.x);
    if (seed > 0.5) { // round and round
      vec2 m = (r - 0.5) * vGlass.xy / vGlass.y;
      float a = atan(m.y, m.x), wide = 0.26 + 0.05 * shake * sin(a * 3.0 + t * 0.7) + 0.025 * shake * sin(a * 7.0 - t * 1.3);
      line = abs(length(m) - wide);
    } else { // a slow beat
      float x = r.x * 9.0 - t * 0.9, k = fract(x / 6.2832) * 6.2832;
      float y = 0.06 * sin(x * 2.0) + 0.02 * shake * sin(x * 13.0 + t * 3.0) + 0.3 * exp(-pow((k - 3.0) * 5.0, 2.0)) - 0.14 * exp(-pow((k - 3.5) * 5.0, 2.0));
      line = abs(r.y - 0.5 - y) / sqrt(1.0 + pow(dFdx(y) / max(abs(dFdx(r.x)), 1e-5), 2.0) * 0.5);
    }
    vec2 g = abs(fract(q * 8.0 + 0.5) - 0.5);
    float grid = (1.0 - smoothstep(0.0, 0.03 + fwidth(q.x * 8.0), min(g.x, g.y))) * 0.05;
    float w = 0.007 + 0.6 * fwidth(q.y);
    picture = vec3(1.7 * exp(-line * line / (w * w)) + 0.2 * exp(-line * 26.0) + grid + 0.035);
    bleed = vec3(0.12);
  } else if (what < 5.5) { // figures: how far the visitor is from the corner, in millimetres; the other counters wander
    float n = seed > 0.5 ? uNow.y * 1000.0 : 440.0 * 1000.0 + 700.0 * sin(uTime * 0.21 * (1.0 - uNow.x)) + 90.0 * sin(floor(uTime * 2.0 * (1.0 - uNow.x)));
    float place = floor(q.x * 7.0), unit = pow(10.0, 6.0 - place), digit = mod(floor(n / unit + 0.0001), 10.0);
    vec2 at = vec2((fract(q.x * 7.0) - 0.5) * 1.35 + 0.5, (q.y - 0.5) * 1.15 + 0.5);
    float lit2 = figure(digit, at), halo = exp(-dot((at - 0.5) * vec2(1.6, 1.9), (at - 0.5) * vec2(1.6, 1.9)) * 4.0);
    picture = vec3(1.5 * lit2 + 0.16 * halo + 0.05 * figure(8.0, at));
  } else if (what < 6.5) { // a needle over a lit scale
    vec4 m = ${vec4(PRINT.meter)};
    vec4 ink = texture2D(uSheet, mix(m.xy, m.zw, q));
    float light = 0.35 + 0.75 * exp(-dot((q - vec2(0.5, 1.05)) * vec2(1.1, 1.5), (q - vec2(0.5, 1.05)) * vec2(1.1, 1.5)));
    float level = 0.2 + 0.55 * uNow.z + 0.22 * (wave(uTime * 0.013 * (1.0 - uNow.x) + seed, 0.4) - 0.5) * (1.0 + 2.0 * uNow.z);
    float a = mix(-0.8, 0.8, clamp(level, 0.0, 1.05));
    vec2 d = (q - vec2(0.5, -0.12)) * vec2(1.6, 1.0);
    float off = abs(d.x * cos(a) - d.y * sin(a)), shadow = abs(d.x * cos(a + 0.03) - d.y * sin(a + 0.03)), reach = step(length(d), 0.98);
    picture = vec3(light) * mix(vec3(1.0), pow(ink.rgb / max(ink.a, 0.02), vec3(2.2)), ink.a);
    picture *= 1.0 - 0.35 * reach * (1.0 - smoothstep(0.0, 0.016, shadow));
    picture *= 1.0 - 0.95 * reach * (1.0 - smoothstep(0.003, 0.006 + fwidth(d.x), off));
  } else {
    picture = fromFile(r, 0.0);
    bleed = fromFile(r, 3.5);
  }
  if (what > 6.5) picture = mix(picture, vec3(snow(r, seed)), vShow.w);
  if (uNow.w > 0.5 && vGlass.z > 0.5) { // ?screens: every screen says its number
    vec2 at = c * vec2(vGlass.x / vGlass.y, 1.0) / 0.62 * vec2(1.5, 1.0) + 0.5;
    float ten = floor(vGlass.z / 10.0), n = ten > 0.5 ? max(figure(ten, at + vec2(0.36, 0.0)), figure(mod(vGlass.z, 10.0), at - vec2(0.36, 0.0))) : figure(vGlass.z, at);
    picture = mix(vec3(0.05), vec3(1.2), n); bleed = vec3(0.1); power = 1.0; inside = 1.0; what = 3.0; q = vUv;
  }
  if (!plain) {
    picture *= min(seam, 1.0);
    // Scan lines and the coloured dots of the tube, close by
    float bright = dot(picture, vec3(0.33)), scan = 0.5 + 0.5 * cos(row * 6.2832);
    picture *= mix(1.0, mix(0.35 + 1.1 * scan, 0.75 + 0.4 * scan, clamp(bright, 0.0, 1.0)), clearly(thick));
    float dots = q.x * vGlass.x * 900.0;
    picture *= mix(vec3(1.0), 0.72 + 0.56 * vec3(cos(dots * 6.2832) * 0.5 + 0.5, cos(dots * 6.2832 - 2.0944) * 0.5 + 0.5, cos(dots * 6.2832 + 2.0944) * 0.5 + 0.5), clearly(fwidth(dots)));
  }
  float edge = plain ? 1.0 : 1.0 - 0.55 * smoothstep(0.1, 0.55, dot(c, c));
  // Bright parts bleed inside the glass, a little past the picture's edge
  emit = (picture * inside * edge * 0.9 + bleed * (plain ? 0.0 : 0.07)) * vTint.rgb * power * uAir * ${BRIGHT.toFixed(2)};
  float dust = texture2D(uGrain, vPos.xy * 1.3 + vPos.z).r * (0.4 + 0.6 * texture2D(uGrain, vPos.zy * 0.7 + vPos.x).b), low = smoothstep(0.35, 0.0, vUv.y);
  emit += vTint.rgb * dot(bleed, vec3(0.33)) * power * dust * 0.05;            // dust on the glass, lit from behind
  albedo = 0.012 + 0.05 * dust + 0.03 * low * dust;
  tint = vec3(0.9, 1.0, 0.94);
  sheen = plain ? 2.0 : 3.2 * (1.0 - 0.5 * dust);
  blur = 0.02 + 0.05 * dust;
  float wipe = smoothstep(0.62, 0.7, texture2D(uGrain, vUv * vec2(0.4, 0.3) + seed).g);
  albedo *= 1.0 - 0.5 * wipe;
`;

// The glow around each screen in the haze: a soft patch that always faces the visitor
const halo = (count) => ({
  glows: true,
  attributes: `attribute float screen; attribute vec4 at; attribute vec3 out2; uniform vec3 uGlow[${count}]; uniform float uAir; flat varying vec3 vGlow;`,
  vertex: /* glsl */`
    vec3 look = normalize(cameraPosition - at.xyz), across = normalize(cross(vec3(0.0, 1.0, 0.0), look)), high = cross(look, across);
    vec3 there = at.xyz + (across * position.x + high * position.y) * at.w, back = cameraPosition - there;
    p = vec4(there + normalize(back) * min(0.2 + 0.45 * at.w, 0.6 * length(back)), 1.0); // nearer, so a set that leans doesn't cut through it
    vGlow = uGlow[int(screen + 0.5)] * uAir * uAir * smoothstep(-0.1, 0.9, dot(look, out2));
  `,
  head: /* glsl */`
    flat varying vec3 vGlow;
    #define hazeTo(p, j) vec4(vec3(0.0), exp(-SIGMA * length(p - cameraPosition))) // it is light in the haze itself, so none is added
  `,
  surface: /* glsl */`
    float d = length(vUv - 0.5) * 2.0;
    if (d > 1.0) discard;
    emit = vGlow * (exp(-d * d * 7.0) - 0.0009) * ${HALO.toFixed(2)};
  `,
  options: { transparent: true, depthWrite: false, blending: AdditiveBlending },
});

/** What a screen's line in the list asks for */
function read(number) {
  const [text = 'off', tint = 'cool', bright = 1] = [SCREENS[number] ?? 'off'].flat();
  const [name, part] = String(text).trim().split(/\s+/);
  return MODES.includes(name) && name !== 'picture' ? { mode: name, tint, bright } : { mode: 'picture', name, part, text, tint, bright };
}

/**
 * faces: [{ at, out, right, up, w, h, round, flat }] in the order of their numbers; glass: the kit's tubes.
 * Returns { meshes, glow: { value } the light of each screen, update(time, dt, eye) }.
 */
export function buildTubes({ material, random, faces, glass, sheet }) {
  const between = (a, b) => a + (b - a) * random(), count = faces.length;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const list = faces.map((face, i) => ({ ...read(i + 1), face, on: 1, wish: 1, roll: 0, spin: 0, tear: 0, torn: 0, snow: 1, mean: [0, 0, 0], next: between(2, EVENTS[1]), end: 0 }));
  const vectors = (make) => ({ value: list.map(make) });
  const empty = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  empty.needsUpdate = true;
  const seeds = list.map(({ mode }, i) => { // two kinds of trace and of counter: the first is one, the next the other
    const same = list.slice(0, i).filter((other) => other.mode === mode).length;
    return mode === 'trace' ? (same % 2 ? 0.8 : 0.3) : mode === 'count' ? (same % 2 ? 0.2 : 0.8) : random();
  });
  const uniforms = {
    uShow: vectors(() => new Vector4()), uTint: vectors(() => new Vector4()), uPart: vectors(() => new Vector4(0, 0, 1, 0)), uPart2: vectors((s, i) => new Vector4(0, 1, 0, seeds[i])),
    uGlass: vectors(({ face }, i) => new Vector4(face.w, face.h, i + 1, face.round ? 1 : 0)),
    uGlow: vectors(() => new Vector3()), uAir: { value: 1 }, uSheet: { value: sheet },
    uNow: { value: new Vector4(still ? 1 : 0, 40, 0, new URLSearchParams(location.search).has('screens') ? 1 : 0) },
    ...Object.fromEntries(Array.from({ length: FILES }, (_, i) => [`uFile${i}`, { value: empty }])),
  };

  // ---- Which part of its picture each screen shows
  const names = [...new Set(list.filter((s) => s.mode === 'picture').map((s) => s.name))];
  if (names.length > FILES) console.warn(`The corner shows ${FILES} different files at most. Left out: ${names.slice(FILES).join(', ')}`);
  const right = new Vector3(1, 0, -1).normalize(); // across, for a visitor who faces the corner
  list.forEach((s, i) => {
    if (s.mode !== 'picture') return;
    s.file = names.indexOf(s.name);
    const [across, down] = GRIDS[s.name] ?? [1, 1];
    let part = { o: [0, 0], x: [1, 0], y: [0, 1] };
    if (s.part === 'spread') {
      const group = list.filter((other) => other.text === s.text).map(({ face }) => {
        const flat = (v) => [v.dot(right), v.y], c = flat(face.at), a = flat(face.right), b = flat(face.up);
        return { face, c, a: a.map((v) => v * face.w), b: b.map((v) => v * face.h) };
      });
      const reach = [0, 1].map((k) => { const all = group.flatMap(({ c, a, b }) => [-1, 1].flatMap((p) => [-1, 1].map((q) => c[k] + p * a[k] / 2 + q * b[k] / 2))); return [Math.min(...all), Math.max(...all)]; });
      const size = Math.max((reach[0][1] - reach[0][0]) / (4 / 3), reach[1][1] - reach[1][0]), whole = [size * 4 / 3, size], low = [0, 1].map((k) => (reach[k][0] + reach[k][1] - whole[k]) / 2);
      const { c, a, b } = group.find((g) => g.face === s.face);
      part = { o: [0, 1].map((k) => (c[k] - a[k] / 2 - b[k] / 2 - low[k]) / whole[k]), x: a.map((v, k) => v / whole[k]), y: b.map((v, k) => v / whole[k]) };
    } else if (across * down > 1) {
      const n = Math.max(0, Math.min(across * down, parseInt(s.part, 10) || 1) - 1), hair = 0.006; // a hair inside, so its neighbour never shows
      part = { o: [(n % across + hair) / across, 1 - (Math.floor(n / across) + 1 - hair) / down], x: [(1 - 2 * hair) / across, 0], y: [0, (1 - 2 * hair) / down] };
    }
    uniforms.uPart.value[i].set(...part.o, ...part.x);
    uniforms.uPart2.value[i].set(...part.y, s.file, seeds[i]);
    s.box = [0, 1].map((k) => { const ends = [0, part.x[k], part.y[k], part.x[k] + part.y[k]].map((v) => part.o[k] + v); return [Math.max(0, Math.min(...ends)), Math.min(1, Math.max(...ends))]; });
  });

  // ---- The files. Nothing loads before the visitor has entered.
  const files = names.slice(0, FILES).map((name) => ({ name, ready: false, failed: false }));
  const failed = (file, why) => { if (file.failed) return; file.failed = true; file.ready = false; console.warn(`${file.name} does not play, so its screens show snow.`, why?.message ?? ''); };
  const settle = (texture) => Object.assign(texture, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, needsUpdate: true });
  let watching = false, seen = 0;
  const run = (file) => {
    if (!file.video || file.failed) return;
    if (watching && file.video.paused) file.video.play().catch((e) => { if (e.name === 'NotSupportedError') failed(file, e); });
    if (!watching && !file.video.paused) file.video.pause();
  };
  gallery.addEventListener('enter', () => files.forEach((file, i) => {
    const show = (texture) => { file.ready = true; uniforms[`uFile${i}`].value = settle(texture); };
    if (/\.(jpe?g|png|webp|gif)$/i.test(file.name)) {
      new TextureLoader().load(FOLDER + file.name, (texture) => { file.source = texture.image; show(texture); }, undefined, (e) => failed(file, e));
      return;
    }
    const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
    video.setAttribute('playsinline', ''); // iPhones read the attribute
    video.setAttribute('muted', '');
    video.addEventListener('error', () => failed(file, video.error));
    video.addEventListener('playing', () => {
      if (file.ready) return;
      show(new VideoTexture(video));
      file.source = file.video = video;
      if (still) video.pause(); else run(file);
    });
    video.src = FOLDER + file.name;
    video.play().catch((e) => { if (e.name !== 'AbortError') failed(file, e); }); // now, while the click on Enter still counts as asking for it
  }), { once: true });
  const pause = () => { if (watching) { watching = false; files.forEach(run); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  setInterval(() => { if (performance.now() - seen > 700) pause(); }, 500); // the gallery has stopped drawing

  // Now and then a video is drawn a few pixels small, for the average colour of the light it gives
  const small = document.createElement('canvas');
  small.width = 8; small.height = 6;
  const g = small.getContext('2d', { willReadFrequently: true });
  let turn = 0, looked = 0;
  const lookAt = (time) => {
    if (time - looked < 1 / LOOKS) return;
    looked = time;
    for (let tries = 0; tries < count; tries++) {
      const s = list[turn = (turn + 1) % count], file = files[s.file];
      if (!file?.ready || !file.source) continue;
      const wide = file.source.videoWidth ?? file.source.width, high = file.source.videoHeight ?? file.source.height, [[x0, x1], [y0, y1]] = s.box;
      if (!(x1 > x0 && y1 > y0) || !wide) continue;
      try {
        g.drawImage(file.source, x0 * wide, (1 - y1) * high, (x1 - x0) * wide, (y1 - y0) * high, 0, 0, 8, 6);
        const data = g.getImageData(0, 0, 8, 6).data, sum = [0, 0, 0];
        for (let i = 0; i < data.length; i++) if (i % 4 < 3) sum[i % 4] += (data[i] / 255) ** 2.6 / 48;
        const grey = sum[0] * 0.3 + sum[1] * 0.59 + sum[2] * 0.11;
        s.seen = sum.map((v) => { const c = (grey + (v - grey) * COLOR) * 1.35; return c / (1 + 0.5 * c * c); }); // as in fromFile
      } catch { /* not ready yet */ }
      return;
    }
  };

  // ---- Four lights stand in for all the screens, for everything that isn't the pile
  const lights = [[1.1, 1.0, 3.4], [1.3, 2.9, 1.3], [1.6, 0.9, 1.6], [3.5, 1.2, 1.1]].slice(0, LIGHTS).map((at) => ({ at: new Vector3(...at), shares: [] }));
  const { uScreenAt, uScreenAim, uScreenGlow } = screenUniforms, home = new Vector3(faces.home.x, 0, faces.home.z);
  for (const s of list) {
    const near = lights.map(({ at }) => 1 / (s.face.at.clone().sub(home).distanceToSquared(at) + 0.15) ** 1.5), all = near.reduce((a, b) => a + b);
    lights.forEach((light, i) => { if (near[i] / all > 0.05) light.shares.push({ s, share: near[i] / all * s.face.w * s.face.h }); });
  }
  lights.forEach(({ shares }, i) => {
    const at = new Vector3(), aim = new Vector3();
    let sum = 0, size = 0;
    for (const { s: { face, mode }, share } of shares) { const w = share * (mode === 'off' ? 0 : ['trace', 'count'].includes(mode) ? 0.1 : 1); sum += w; at.addScaledVector(face.at, w).addScaledVector(face.out, w * 0.12); aim.addScaledVector(face.out, w); }
    at.divideScalar(sum);
    for (const { s: { face }, share } of shares) size += share * face.at.distanceToSquared(at);
    uScreenAt.value[i].set(at.x, at.y, at.z, 0.12 + 0.6 * size / shares.reduce((a, { share }) => a + share, 0));
    uScreenAim.value[i].copy(aim.normalize());
  });

  // ---- Every frame
  let outage = between(...DARK), page;
  const update = (time, dt, eye) => {
    seen = performance.now();
    const far = farGlow(Math.hypot(eye.x - faces.home.x, eye.z - faces.home.z));
    screenUniforms.uScreenAir.value = far;
    uniforms.uAir.value = Math.sqrt(far);
    const { distance, nearness: near } = gallery.state;
    page ??= document.getElementById('viewer');
    const watch = gallery.state.entered && distance < WATCH && !document.hidden && !page?.open;
    if (watch !== watching) { watching = watch; if (!still) files.forEach(run); }
    if (watching) lookAt(time);
    uniforms.uNow.value.y = Math.min(distance, 99);
    uniforms.uNow.value.z += (near - uniforms.uNow.value.z) * Math.min(1, dt * 2);
    // Close by, one screen after another goes dark for a while
    if (!still && near > 0.72 && time > outage) {
      const s = list[Math.floor(random() * count)];
      if (s.wish && !['off', 'count', 'meter'].includes(s.mode)) { s.wish = 0; s.back = time + between(1.5, 6); }
      outage = time + between(...DARK) * (1.4 - near);
    }
    list.forEach((s, i) => {
      if (!s.wish && time > s.back) s.wish = 1;
      s.on += (s.wish - s.on) * Math.min(1, dt * (s.wish ? 2.2 : 7));
      if (!still && time > s.next) { // a hiccup: the picture rolls, or its lines tear
        if (random() < 0.45) s.spin = between(0.25, 0.6) * (random() < 0.5 ? -1 : 1); else s.torn = between(0.3, 1);
        s.end = time + between(0.8, 2.6);
        s.next = s.end + between(...EVENTS) * (1 - 0.67 * near);
      }
      if (time > s.end) s.torn = 0;
      s.tear += (s.torn - s.tear) * Math.min(1, dt * 5);
      if (s.spin) {
        s.roll += s.spin * dt;
        if (time > s.end && Math.abs(s.roll - Math.round(s.roll)) < Math.abs(s.spin * dt) * 1.5) { s.spin = 0; s.roll = 0; } // caught again
      }
      const file = files[s.file], picture = s.mode === 'picture', works = file?.ready;
      if (picture) { // tuning in, and noisier as the visitor comes near
        const aim = works ? 0.05 + 0.5 * Math.max(0, near - 0.45) * (0.6 + 0.4 * Math.sin(time * 0.31 + i * 2.1)) : 1;
        s.snow += (aim - s.snow) * Math.min(1, dt * 0.9);
      }
      const mode = picture && !works ? 'static' : s.mode, [r, gr, b] = TINTS[s.tint] ?? TINTS.cool;
      const roll = s.roll - Math.floor(s.roll), breath = still ? 1 : 1 + 0.05 * Math.sin(time * (0.9 + (i % 5) * 0.23) + i) * Math.sin(time * 0.37 + i * 3);
      uniforms.uShow.value[i].set(MODES.indexOf(mode), s.on * breath, s.spin ? Math.max(roll, 0.0002) : 0, s.snow);
      uniforms.uTint.value[i].set(r * s.bright, gr * s.bright, b * s.bright, s.tear);
      // Its light: the average of what it shows, following slowly
      const base = MEAN[mode], power = s.on * s.bright * breath * BRIGHT * 0.8;
      for (let k = 0; k < 3; k++) {
        const aim = mode === 'picture' ? (s.seen?.[k] ?? 0.1) * (1 - s.snow) + MEAN.static * s.snow : base;
        s.mean[k] += (aim - s.mean[k]) * Math.min(1, dt * 1.6);
      }
      uniforms.uGlow.value[i].set(s.mean[0] * r * power, s.mean[1] * gr * power, s.mean[2] * b * power);
    });
    lights.forEach(({ shares }, i) => {
      const sum = uScreenGlow.value[i].set(0, 0, 0);
      for (const { s, share } of shares) sum.addScaledVector(uniforms.uGlow.value[list.indexOf(s)], share);
    });
  };

  // ---- The meshes
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(glass.position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(glass.normal, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(glass.uv, 2));
  geometry.setAttribute('screen', new Float32BufferAttribute(glass.screen, 1));
  geometry.setIndex(glass.index);
  const tubes = new Mesh(geometry, material({ attributes: attributes(count), vertex, head, surface, uniforms }));
  const patches = new InstancedBufferGeometry(), lit = list.map((s, i) => i).filter((i) => MEAN[list[i].mode] > 0.1 || list[i].mode === 'picture');
  patches.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  patches.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  patches.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  patches.setIndex([0, 1, 2, 0, 2, 3]);
  patches.instanceCount = lit.length;
  const each = (size, values) => new InstancedBufferAttribute(Float32Array.from(lit.flatMap(values)), size);
  patches.setAttribute('screen', each(1, (i) => [i]));
  patches.setAttribute('at', each(4, (i) => [...faces[i].at, Math.hypot(faces[i].w, faces[i].h) * 1.35]));
  patches.setAttribute('out2', each(3, (i) => [...faces[i].out]));
  const glows = new Mesh(patches, material({ ...halo(count), uniforms }));
  glows.frustumCulled = false;
  glows.renderOrder = 5;
  return { meshes: [tubes, glows], glow: uniforms.uGlow, update };
}
