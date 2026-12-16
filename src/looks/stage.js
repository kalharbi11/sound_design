import {
  BackSide, BoxGeometry, CircleGeometry, Color, CylinderGeometry, DataTexture, FogExp2, HemisphereLight,
  FrontSide, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, PointLight, Quaternion, RepeatWrapping, RGBAFormat, ShaderChunk, SpotLight, Vector3,
} from 'three';

// A very tall, dark film stage: a few hard lamps high up, blooming in cool grey mist.

const room = { width: 30, depth: 38, height: 16 };

// ---- The numbers to play with --------------------------------------------------------------------------------------
const exposure = 1.0; // everything brighter or darker at once

const haze = {
  thickness: 0.03, // how fast things fade with distance: 0.015 thin, 0.05 thick
  low: [0.0135, 0.0148, 0.0178], // colour of the unlit mist near the floor (linear red, green, blue)
  high: [0.0165, 0.0186, 0.0232], // and up by the ceiling
  shafts: 3.0, // how bright the beams are in the mist
  glow: 0.75, // wide bloom around each lamp
  clumps: 0.75, // 0 = perfectly even mist, 1 = strong streaks and clouds
  drift: 0.035, // how fast it moves
  steps: 8, // beam samples per lamp and pixel: fewer is faster and grainier
  grain: 0.006, // film grain; also hides banding
};

// at: where it hangs, aim: the point it looks at, strength: candela, angle: half the beam's width in degrees.
const lamps = [
  { at: [7.2, 11.6, -13.5], aim: [-1.5, 0, 1], strength: 470, angle: 37, color: [0.86, 0.92, 1.0] },
  { at: [-8.5, 13.6, -10], aim: [-3, 0, -1], strength: 280, angle: 38, color: [0.82, 0.9, 1.0] },
  { at: [-12, 12.6, 10], aim: [5, 0, 11.5], strength: 340, angle: 44, color: [0.86, 0.92, 1.0] },
];

const ambient = 0.85; // light with no direction, so nothing goes pure black
const bounce = 45; // light thrown back by the floor onto the lower walls
const floorColor = 0x7c7e82;
const wallColor = 0x696b70;
// --------------------------------------------------------------------------------------------------------------------

const f = (n) => Number(n).toFixed(5);
const v3 = (a) => `vec3(${a.map(f).join(', ')})`;
const direction = (l) => new Vector3(...l.aim).sub(new Vector3(...l.at)).normalize();

// The mist, for every three.js material in the scene (anything added later gets it too, unless its fog is off).
// Light scattered towards the eye is added up along the line of sight: in closed form for the bloom around a lamp, and
// with a few samples, packed closest to the lamp, for its beam. Beam edges match the SpotLights below.
// fogDensity is not a density here: it carries the clock, the one number three.js passes to every material's fog.
function installHaze() {
  ShaderChunk.fog_pars_vertex = `
    #ifdef USE_FOG
      varying vec3 vHazePoint;
    #endif`;
  ShaderChunk.fog_vertex = `
    #ifdef USE_FOG
      vHazePoint = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;
    #endif`;
  ShaderChunk.fog_pars_fragment = `
    #ifdef USE_FOG
      uniform vec3 fogColor;
      uniform float fogDensity;
      varying vec3 vHazePoint;

      float hazeRandom(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }

      vec3 hazeLamp(vec3 eye, vec3 dir, float len, vec3 at, vec3 axis, float edge, vec3 light, float jitter) {
        vec3 co = eye - at;
        float along = -dot(co, dir);
        float h = sqrt(max(dot(co, co) - along * along, 0.0) + 0.09);
        float a0 = atan(-along / h), a1 = atan((len - along) / h);
        float facing = -dot(dir, axis);
        float fade = exp(-${f(haze.thickness)} * clamp(along, 0.0, len));
        // Bloom: a wide weak part plus a tight one where the lamp points at the eye.
        float glow = (a1 - a0) / h * fade * (0.35 + 0.65 * smoothstep(-0.5, 0.9, facing)) * ${f(haze.glow * 0.16)};

        // Where the line of sight is inside the cone.
        float c2 = edge * edge, da = dot(dir, axis), ca = dot(co, axis);
        float a = da * da - c2, b = da * ca - dot(dir, co) * c2, c = ca * ca - dot(co, co) * c2;
        a = abs(a) < 1e-4 ? 1e-4 : a;
        float disc = b * b - a * c, beam = 0.0;
        if (disc > 0.0) {
          float s = sqrt(disc), r0 = (-b - s) / a, r1 = (-b + s) / a;
          float lo = min(r0, r1), hi = max(r0, r1);
          if (a > 0.0) { if (da > 0.0) { lo = hi; hi = len; } else { hi = lo; lo = 0.0; } }
          else if (ca + da * 0.5 * (lo + hi) < 0.0) hi = lo;
          lo = clamp(lo, 0.0, len); hi = clamp(hi, 0.0, len);
          if (hi > lo) {
            float t0 = atan((lo - along) / h), t1 = atan((hi - along) / h);
            for (int i = 0; i < ${haze.steps}; i++) {
              float t = along + h * tan(mix(t0, t1, (float(i) + jitter) / ${f(haze.steps)}));
              vec3 d = co + dir * t;
              float r = length(d);
              d /= r;
              // Streaks follow the beam, clouds drift through it.
              vec3 q = d * 8.0 + (eye + dir * t) * 0.17 + fogDensity * vec3(1.0, -0.6, 0.7);
              float cloud = dot(sin(q), cos(q.zxy * 1.31));
              // Mist scatters mostly forwards, so a beam coming at you is brighter.
              float g = 0.55 - 0.45 * dot(d, dir);
              float inside = smoothstep(edge, 1.0, dot(d, axis));
              beam += inside * inside * r / (r + 0.9) * (0.3 + 1.1 * g * g * g)
                * (1.0 + ${f(haze.clumps * 0.6)} * cloud) * exp(-${f(haze.thickness)} * (t + r));
            }
            beam *= (t1 - t0) / (h * ${f(haze.steps)});
          }
        }
        return light * (glow + beam * ${f(haze.shafts)}) * ${f(haze.thickness / 12.57)};
      }

      vec3 applyHaze(vec3 color) {
        vec3 ray = vHazePoint - cameraPosition;
        float len = length(ray);
        vec3 dir = ray / len;
        float clear = exp(-${f(haze.thickness)} * len);
        vec2 pixel = gl_FragCoord.xy + 5.588 * floor(64.0 * fract(fogDensity * 37.0));
        float jitter = 0.2 + 0.6 * fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
        vec3 mist = mix(${v3(haze.low)}, ${v3(haze.high)},
          smoothstep(0.0, ${f(room.height)}, mix(cameraPosition.y, vHazePoint.y, 0.7)));
        vec3 q = cameraPosition * 0.12 + dir * 3.0 + fogDensity * vec3(0.5, 0.2, -0.4);
        mist *= 1.0 + ${f(haze.clumps * 0.25)} * dot(sin(q), cos(q.zxy * 1.7));
        color = color * clear + mist * (1.0 - clear);
        ${lamps.map((l) => `color += hazeLamp(cameraPosition, dir, len, ${v3(l.at)}, ${v3(direction(l).toArray())}, ${f(Math.cos(l.angle * Math.PI / 180))}, ${v3(l.color.map((c) => c * l.strength))}, jitter);`).join('\n        ')}
        return color;
      }
    #endif`;
  // Softer edges for the pools of light too: the same curve as the beams.
  ShaderChunk.lights_pars_begin = ShaderChunk.lights_pars_begin.replace('return smoothstep( coneCosine, penumbraCosine, angleCosine );',
    'float inside = smoothstep( coneCosine, penumbraCosine, angleCosine ); return inside * inside;');
  // Mixed in before tone mapping, then grain after it.
  ShaderChunk.opaque_fragment += `
    #ifdef USE_FOG
      gl_FragColor.rgb = applyHaze(gl_FragColor.rgb);
    #endif`;
  ShaderChunk.fog_fragment = `
    #ifdef USE_FOG
      vec2 grainAt = gl_FragCoord.xy + 89.0 * fract(fogDensity * 53.0);
      vec4 grain = vec4(hazeRandom(grainAt), hazeRandom(grainAt + 17.3), hazeRandom(grainAt + 41.7), hazeRandom(grainAt + 73.1));
      gl_FragColor.rgb += (grain.x - 0.5 + grain.yzw - 0.5) * ${f(haze.grain)};
    #endif`;
}

// One repeating noise picture for every surface: r = broad stains, g = fine grit, b and a = slope of the grit.
function buildNoise(size = 512) {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const layer = (first, octaves, gain) => {
    const out = new Float32Array(size * size);
    let amp = 1, total = 0;
    for (let o = 0, n = first; o < octaves; o++, n *= 2, amp *= gain) {
      const grid = Float32Array.from({ length: n * n }, random);
      total += amp;
      for (let y = 0; y < size; y++) {
        const gy = (y / size) * n, y0 = Math.floor(gy), ty = gy - y0, sy = ty * ty * (3 - 2 * ty);
        const row0 = y0 * n, row1 = ((y0 + 1) % n) * n;
        for (let x = 0; x < size; x++) {
          const gx = (x / size) * n, x0 = Math.floor(gx), tx = gx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % n;
          const top = grid[row0 + x0] + (grid[row0 + x1] - grid[row0 + x0]) * sx;
          const bottom = grid[row1 + x0] + (grid[row1 + x1] - grid[row1 + x0]) * sx;
          out[y * size + x] += amp * (top + (bottom - top) * sy);
        }
      }
    }
    for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, (out[i] / total - 0.5) * 1.9 + 0.5));
    return out;
  };
  const broad = layer(4, 7, 0.58), grit = layer(16, 5, 0.75);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const dx = grit[y * size + ((x + 1) % size)] - grit[y * size + ((x + size - 1) % size)];
    const dy = grit[((y + 1) % size) * size + x] - grit[((y + size - 1) % size) * size + x];
    data.set([broad[i] * 255, grit[i] * 255, 127.5 + dx * 160, 127.5 + dy * 160], i * 4);
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

const half = `vec2(${f(room.width / 2)}, ${f(room.depth / 2)})`;

// Old power-floated concrete: stains, pale scuffs, hairline joints, dirt gathering along the walls.
const floorSurface = `
  vec2 at = vHazePoint.xz;
  vec4 nearGrit = texture2D(uNoise, at / 1.9);
  vec4 midGrit = texture2D(uNoise, mat2(0.8, 0.6, -0.6, 0.8) * at / 7.3);
  float stain = texture2D(uNoise, mat2(0.6, -0.8, 0.8, 0.6) * at / 37.0 + 0.31).r;
  vec4 fine = texture2D(uNoise, mat2(0.9, -0.44, 0.44, 0.9) * at / 0.43);
  float scratch = smoothstep(0.7, 0.95, texture2D(uNoise, mat2(0.97, 0.24, -0.24, 0.97) * at / vec2(5.1, 0.37)).r);
  float scuff = smoothstep(0.52, 0.85, midGrit.r) * smoothstep(0.3, 0.7, nearGrit.r);
  float shade = 0.56 + 0.26 * (stain - 0.5) + 0.12 * (midGrit.r - 0.5) + 0.14 * (midGrit.g - 0.5) + 0.12 * (nearGrit.r - 0.5)
    + 0.24 * (nearGrit.g - 0.5) + 0.36 * (fine.g - 0.5) + 0.16 * scuff + 0.1 * scratch * stain;
  vec2 joint = abs(fract(at / vec2(7.5, 7.6) + vec2(0.5, 0.0)) - 0.5) * 7.5;
  float seam = min(joint.x, joint.y) + (nearGrit.g - 0.5) * 0.012;
  float wide = max(fwidth(at.x) + fwidth(at.y), 0.006);
  shade *= 1.0 - 0.45 * (1.0 - smoothstep(0.004, 0.004 + wide, seam)) * min(1.0, 0.012 / wide);
  vec2 edge = ${half} - abs(at);
  shade *= (0.45 + 0.55 * smoothstep(0.0, 1.6, edge.x + stain * 0.5)) * (0.45 + 0.55 * smoothstep(0.0, 1.6, edge.y + stain * 0.5));
  float rough = 0.62 + 0.3 * (1.0 - stain) - 0.12 * midGrit.r + 0.12 * scuff;
  vec2 slope = (nearGrit.ba - 0.5) * 0.35 + (midGrit.ba - 0.5) * 0.2 + (fine.ba - 0.5) * 0.35;
  vec3 bump = vec3(slope.x, 0.0, slope.y);`;

// Dark painted panels: each a slightly different tone, with streaks running down and grime at the foot.
const wallSurface = `
  vec3 flat3 = abs(vFlat);
  bool top = flat3.y > 0.5;
  vec2 at = top ? vHazePoint.xz : (flat3.x > 0.5 ? vHazePoint.zy : vHazePoint.xy) + vec2(vFlat.x * 5.0 + vFlat.z * 11.0, 0.0);
  vec4 nearGrit = texture2D(uNoise, at / 3.1);
  vec4 fine = texture2D(uNoise, at.yx / 0.27);
  float stain = texture2D(uNoise, mat2(0.8, 0.6, -0.6, 0.8) * at / 23.0).r;
  float streak = texture2D(uNoise, at / vec2(4.7, 41.0)).r;
  vec2 cell = at / vec2(2.5, 5.33);
  vec2 id = floor(cell);
  float tone = fract(sin(dot(id, vec2(12.99, 78.23))) * 437.58);
  vec2 joint = (0.5 - abs(fract(cell) - 0.5)) * vec2(2.5, 5.33);
  float wide = max(fwidth(at.x) + fwidth(at.y), 0.008);
  float seam = 1.0 - smoothstep(0.004, 0.004 + wide, min(joint.x, joint.y));
  float shade = 0.5 + 0.45 * stain + 0.5 * (streak - 0.5) + 0.2 * (nearGrit.r - 0.5) + 0.16 * (nearGrit.g - 0.5) + 0.34 * (fine.g - 0.5) + 0.1 * (tone - 0.5);
  if (top) shade *= 0.4;
  shade *= 1.0 - 0.5 * seam * min(1.0, 0.016 / wide);
  vec3 edge = vec3(${half}.x, ${f(room.height / 2)}, ${half}.y) - abs(vHazePoint - vec3(0.0, ${f(room.height / 2)}, 0.0));
  edge += flat3 * 9.0;
  float corner = min(edge.x, min(edge.y, edge.z));
  shade *= 0.55 + 0.45 * smoothstep(0.0, 1.8, corner + stain * 0.4);
  float rough = 0.8 + 0.15 * (stain - 0.5);
  vec2 slope = (nearGrit.ba - 0.5) * 0.3 + (fine.ab - 0.5) * 0.5;
  vec3 bump = top ? vec3(slope.x, 0.0, slope.y) : (flat3.x > 0.5 ? vec3(0.0, slope.y, slope.x) : vec3(slope, 0.0));`;

function surfaceMaterial(color, noise, surface, side = FrontSide) {
  const material = new MeshStandardMaterial({ color, side, dithering: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: noise };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFlat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = normalize(mat3(modelMatrix) * normal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;\nvarying vec3 vFlat;')
      .replace('#include <map_fragment>', `${surface}\ndiffuseColor.rgb *= max(shade, 0.05);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, 0.3, 1.0);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - mat3(viewMatrix) * bump);');
  };
  material.customProgramCacheKey = () => surface;
  return material;
}

// Steel joists under the roof, only just visible through the mist.
function buildJoists(scene) {
  const n = 9;
  const joists = new InstancedMesh(new BoxGeometry(room.width, 0.32, 0.12), new MeshStandardMaterial({ color: 0x26282b, roughness: 0.8, dithering: true }), n + 4);
  const m = new Matrix4();
  for (let i = 0; i < n; i++) joists.setMatrixAt(i, m.makeTranslation(0, room.height - 0.3, -room.depth / 2 + (i + 0.5) * (room.depth / n)));
  for (let i = 0; i < 4; i++) {
    m.makeRotationY(Math.PI / 2).scale(new Vector3(room.depth / room.width, 0.5, 0.8)).setPosition(-11.25 + i * 7.5, room.height - 0.55, 0);
    joists.setMatrixAt(n + i, m);
  }
  scene.add(joists);
}

function buildLamps(scene) {
  const n = lamps.length;
  const black = new MeshStandardMaterial({ color: 0x17181a, roughness: 0.6, dithering: true });
  const body = new InstancedMesh(new CylinderGeometry(0.2, 0.27, 0.5, 20).rotateX(Math.PI / 2), black, n);
  const rod = new InstancedMesh(new CylinderGeometry(0.025, 0.025, 1, 6), black, n);
  const lens = new InstancedMesh(new CircleGeometry(0.22, 24), new MeshBasicMaterial({ color: new Color(30, 32, 36) }), n);
  const one = new Vector3(1, 1, 1), turn = new Quaternion(), m = new Matrix4();
  lamps.forEach((lamp, i) => {
    const dir = direction(lamp), at = new Vector3(...lamp.at);
    turn.setFromUnitVectors(new Vector3(0, 0, 1), dir);
    body.setMatrixAt(i, m.compose(at.clone().addScaledVector(dir, -0.27), turn, one));
    lens.setMatrixAt(i, m.compose(at, turn, one));
    const top = room.height - lamp.at[1];
    rod.setMatrixAt(i, m.makeScale(1, top, 1).setPosition(at.x - dir.x * 0.27, at.y + top / 2, at.z - dir.z * 0.27));

    const spot = new SpotLight(new Color(...lamp.color), lamp.strength, 0, (lamp.angle * Math.PI) / 180, 1, 2);
    spot.position.copy(at);
    spot.target.position.set(...lamp.aim);
    scene.add(spot, spot.target);
  });
  scene.add(body, rod, lens);
}

export default {
  label: 'Film stage',
  room,
  start: { x: 1.5, z: 16 },
  blocks: [],
  exposure,
  build({ scene }) {
    installHaze();
    scene.background = new Color(0x000000);
    scene.fog = new FogExp2(0x000000, 0);

    const noise = buildNoise();
    const floor = new Mesh(new PlaneGeometry(room.width, room.depth).rotateX(-Math.PI / 2), surfaceMaterial(floorColor, noise, floorSurface));
    const shell = new Mesh(new BoxGeometry(room.width, room.height, room.depth), surfaceMaterial(wallColor, noise, wallSurface, BackSide));
    shell.position.y = room.height / 2 - 0.02;
    scene.add(floor, shell);
    buildJoists(scene);
    buildLamps(scene);

    scene.add(new HemisphereLight(0xcad1db, 0x90959c, ambient));
    // Just under the floor, so it reaches the walls but not the floor itself.
    const back = new PointLight(0xced5e0, bounce, 0, 1.6);
    back.position.set(-1, -0.6, -1);
    scene.add(back);

    return (time) => { scene.fog.density = 5 + time * haze.drift; };
  },
};
