import {
  BufferGeometry, CustomBlending, DataTexture, DoubleSide, Float32BufferAttribute, Int8BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4,
  Mesh, OneFactor, RepeatWrapping, RGBAFormat, SRGBColorSpace, TextureLoader, Uint16BufferAttribute, Uint8BufferAttribute, Vector3, ZeroFactor,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { daylight, groundUniforms } from './ground.js';

// Everything green: whole plants made from scans (public/growth/plants.glb), and the leaves, stems and roots that are
// drawn along a path here. All of them share one picture (leaves.webp) and one material, in a few meshes by area.

const FROM = 'growth/';
// Where single leaves are in the picture, in pixels of SHEET: left, top, right, bottom, and which way the tip points.
// Each becomes: where the stalk is, the way to the tip and the way across, all in the picture, and how wide it is for its length.
const SHEET = [2048, 2048];
const cell = (x, y, size, boxes, tip) => boxes.map(([l, t, r, b]) => {
  const px = (v) => 4 + v * (size - 8), [L, T, R, B] = [x + px(l), y + px(t), x + px(r), y + px(b)], X = (L + R) / 2, Y = (T + B) / 2, w = R - L, h = B - T;
  const [from, along, across, ratio] = {
    right: [[L, Y], [w, 0], [0, h], h / w], left: [[R, Y], [-w, 0], [0, -h], h / w], up: [[X, B], [0, -h], [w, 0], w / h], down: [[X, T], [0, h], [-w, 0], w / h],
    corner: [[L, B], [w, -h], [h * 0.46, w * 0.46], 0.46], // lying across its box
  }[tip];
  return { from: from.map((v, i) => v / SHEET[i]), along: along.map((v, i) => v / SHEET[i]), across: across.map((v, i) => v / SHEET[i]), ratio };
});
export const LEAVES = {
  ivy: cell(1536, 512, 512, [[0.041, 0.043, 0.301, 0.295], [0.357, 0.051, 0.646, 0.307], [0.707, 0.047, 0.965, 0.285], [0.352, 0.355, 0.652, 0.646], [0.695, 0.348, 0.98, 0.654], [0.016, 0.684, 0.316, 0.986], [0.07, 0.371, 0.291, 0.637]], 'right'),
  old: cell(1536, 512, 512, [[0.414, 0.717, 0.635, 0.943], [0.76, 0.738, 0.947, 0.924]], 'right'), // turning yellow
  dark: cell(1536, 1024, 512, [[0.051, 0.016, 0.381, 0.326], [0.064, 0.369, 0.404, 0.678], [0.627, 0.396, 0.91, 0.637], [0.045, 0.693, 0.432, 0.988], [0.592, 0.691, 0.898, 0.977]], 'up').map((l) => ({ ...l, tone: 0.55 })), // photographed paler than it is
  dead: cell(512, 1024, 512, [[0.109, 0.061, 0.412, 0.191], [0.604, 0.061, 0.906, 0.191], [0.096, 0.293, 0.402, 0.451], [0.584, 0.297, 0.895, 0.453], [0.063, 0.549, 0.443, 0.721], [0.092, 0.791, 0.396, 0.943]], 'left'),
  // Pictures of many leaves at once, for the inside of bushes, curtains and banks. Drawn like one large leaf.
  strand: cell(0, 1536, 512, [[0.095, 0.004, 0.255, 0.996], [0.4, 0.004, 0.63, 0.986], [0.765, 0.004, 0.885, 0.916]], 'down'), // a hanging shoot, 0.9 m
  thatch: cell(512, 1536, 512, [[0.03, 0.01, 0.455, 0.45]], 'down'), // many of them, 0.8 m
  sprig: cell(512, 1536, 512, [[0.51, 0.04, 0.99, 0.499], [0.01, 0.53, 0.49, 1], [0.51, 0.53, 0.99, 1]], 'up'), // ivy climbing, 0.4 m
  twig: cell(1024, 1536, 512, [[0.01, 0.01, 0.49, 0.499], [0.51, 0.01, 0.99, 0.499], [0.01, 0.51, 0.49, 1], [0.51, 0.51, 0.99, 1]], 'up'), // of a bush, 0.36 m
  turf: cell(1536, 1536, 512, [[0, 0.19, 0.95, 0.497], [0, 0.605, 1, 1]], 'up'), // grass, weeds and ferns from the side, 0.35 and 0.45 m high
  small: cell(1024, 1280, 256, [[0.6, 0.79, 0.868, 0.958], [0.325, 0.79, 0.608, 0.958]], 'corner'),
};
// The same ones mirrored, so repeats are harder to see
for (const name of ['strand', 'thatch', 'sprig', 'twig', 'turf']) LEAVES[name].push(...LEAVES[name].map((l) => ({ ...l, across: l.across.map((v) => -v) })));
const BARK = [(1280 + 8) / SHEET[0], (1280 + 8) / SHEET[1], (1280 + 248) / SHEET[0], (1280 + 248) / SHEET[1]];

/**
 * settings: { color: 0 grey to 1 as photographed, pale, soft, lift, rim, sway (metres) }.
 * area: a function (Vector3, small) => name; each name becomes one mesh. small: a scanned weed or tuft of grass.
 */
export function greenery(area, { color, pale, soft, lift = 0, rim = 0, sway }) {
  const areas = {}, plants = [];
  const part = (at, small) => areas[area(at, small)] ??= { position: [], normal: [], uv: [], look: [], index: [] };
  const put = (to, p, n, u, v, warm, shade, swing, tone) => {
    to.position.push(p.x, p.y, p.z);
    to.normal.push(n.x * 127, n.y * 127, n.z * 127);
    to.uv.push(u * 65535, v * 65535);
    to.look.push(warm * 255, Math.min(255, shade * 255), swing * 255, Math.min(255, tone * 127));
  };
  const side = new Vector3(), out = new Vector3(), at = new Vector3(), n = new Vector3();

  /**
   * One leaf from `base`, pointing along `way`, its upper face towards `face`; size: its length. fold: how far the halves
   * lift from the middle, curl: how far the tip drops. normal: which way it shines, instead of its own. shade and swing may be
   * [at the stalk, at the tip].
   */
  const leaf = (kind, base, way, face, size, { warm = 0, shade = 1, swing = 0, tone = 1, fold = 0.25, curl = 0.25, rows = 2, normal } = {}) => {
    const to = part(base), from2 = (v, s) => (v.length ? v[0] + (v[1] - v[0]) * s : v), { from, along, across, ratio } = kind;
    side.crossVectors(way, face).normalize();
    out.crossVectors(side, way).normalize();
    const flat = rows === 1 && (!fold || size < 0.05 || (base.y > 4 && size < 0.2)), points = flat ? 2 : 3; // small or far overhead: no fold, half the triangles
    for (let i = 0; i <= rows; i++) {
      const s = i / rows, drop = -curl * s * s * size, wide = size * ratio * 0.5;
      for (let k = -1; k <= 1; k += flat ? 2 : 1) {
        at.copy(base).addScaledVector(way, s * size * (1 - 0.3 * curl * s)).addScaledVector(out, drop + (flat ? 0 : Math.abs(k) * fold * wide)).addScaledVector(side, k * wide);
        if (normal) n.copy(normal); else n.copy(out).addScaledVector(side, -k * fold).addScaledVector(way, curl * s).normalize();
        put(to, at, n, from[0] + along[0] * s + across[0] * k / 2, from[1] + along[1] * s + across[1] * k / 2, warm, from2(shade, s), from2(swing, s), tone * (kind.tone ?? 1));
        if (i && k > -1) {
          const c = to.position.length / 3 - 1;
          to.index.push(c - points - 1, c - points, c - 1, c - points, c, c - 1);
        }
      }
    }
  };

  /** A stem or root along points (Vector3s), from radius r0 to r1 */
  const stem = (points, r0, r1, { warm = 0.6, shade = 1, tone = 0.8, swing = () => 0, sides = 3 } = {}) => {
    const to = part(points[0]), way = new Vector3(), up = new Vector3(), first = to.position.length / 3, last = points.length - 1;
    let along = 0;
    way.subVectors(points[1], points[0]).normalize();
    side.set(Math.abs(way.x) < 0.8 ? 1 : 0, 0, Math.abs(way.x) < 0.8 ? 0 : 1);
    const lean = side.clone();
    points.forEach((p, i) => {
      way.subVectors(points[Math.min(last, i + 1)], points[Math.max(0, i - 1)]).normalize();
      lean.addScaledVector(way, -lean.dot(way)).normalize();
      up.crossVectors(way, lean);
      if (i) along += p.distanceTo(points[i - 1]);
      const r = r0 + (r1 - r0) * i / last, v = Math.abs(((along * 1.6) % 2) - 1);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        n.copy(lean).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        put(to, at.copy(p).addScaledVector(n, r), n, BARK[0] + (BARK[2] - BARK[0]) * (k / sides) * 0.2, BARK[1] + (BARK[3] - BARK[1]) * v, warm, shade, swing(i / last), tone);
        if (i) {
          const a0 = first + (i - 1) * sides + k, a1 = first + (i - 1) * sides + (k + 1) % sides;
          to.index.push(a0, a1, a0 + sides, a1, a1 + sides, a0 + sides);
        }
      }
    });
  };

  /** A whole plant from plants.glb, placed by matrix. swing: how much its top moves (0 to 1) */
  const plant = (name, matrix, { warm = 0, shade = 1, tone = 1, swing = 0.4 } = {}) => plants.push({ name, matrix, warm, shade, tone, swing });

  /** The meshes, when the files have arrived. group: what to add them to */
  const build = async (group, material, renderer) => {
    const meshes = [];
    const [picture, stuff, scans] = await Promise.all([new TextureLoader().loadAsync(FROM + 'leaves.webp'), new TextureLoader().loadAsync(FROM + 'ground.webp'), new GLTFLoader().loadAsync(FROM + 'plants.glb')]);
    groundUniforms.uStuff.value = tiles(stuff.image, renderer);
    picture.flipY = false;
    picture.colorSpace = SRGBColorSpace;
    picture.minFilter = LinearMipmapLinearFilter;
    picture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const models = {}, world = new Matrix4(), turn = new Matrix3();
    scans.scene.updateMatrixWorld(true);
    scans.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      models[o.name] = { ...o.geometry.attributes, index: o.geometry.index, matrixWorld: o.matrixWorld, top: o.geometry.boundingBox.max.y };
    });
    for (const { name, matrix, warm, shade, tone, swing } of plants) {
      const { position, normal, uv, index, matrixWorld, top } = models[name], to = part(at.setFromMatrixPosition(matrix), !name.startsWith('fern')), first = to.position.length / 3;
      world.multiplyMatrices(matrix, matrixWorld);
      turn.setFromMatrix4(matrix);
      for (let i = 0; i < position.count; i++) {
        const high = Math.min(1, Math.max(0, position.getY(i) / top));
        at.fromBufferAttribute(position, i).applyMatrix4(world);
        n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
        put(to, at, n, uv.getX(i), uv.getY(i), warm, shade * (0.3 + 0.7 * Math.min(1, high * 1.8)), swing * high * high, tone); // darker near the ground
      }
      for (let i = 0; i < index.count; i++) to.index.push(first + index.getX(i));
    }
    const green = material({
      fast: true,
      uniforms: { uLeaves: { value: picture }, uSway: { value: sway } },
      // Soft edges through the antialiasing. The blending leaves the canvas itself opaque, or the page would shine through.
      options: { side: DoubleSide, alphaToCoverage: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor },
      attributes: `attribute vec4 look; centroid varying vec4 vLook; centroid varying vec3 vDay; uniform float uSway; ${daylight}`,
      vertex: /* glsl */`
        vLook = look;
        soft = ${soft.toFixed(2)};
        if (n.y < 0.0) n = -n; // leaves turn towards the light, which is above
        n.y += 0.7;
        vDay = p.x < HALF.x ? dayAt(p.xyz, normalize(n)) * 1.4 : vec3(0.0);
        p.xz += uSway * look.z * vec2(sin(uTime * 0.7 + p.x * 1.3 + p.y * 0.9), cos(uTime * 0.53 + p.z * 1.1 + p.y * 1.4));
      `,
      head: 'centroid varying vec4 vLook; centroid varying vec3 vDay; uniform sampler2D uLeaves;',
      surface: /* glsl */`
        vec4 leaf = texture2D(uLeaves, vUv);
        // Smaller copies of the picture have weaker edges; give them back
        vec2 size = fwidth(vUv) * vec2(${SHEET[0]}.0, ${SHEET[1]}.0);
        float smaller = max(0.0, log2(max(size.x, size.y)));
        bool many = vUv.y > 0.75; // a picture of many leaves
        alpha = leaf.a * (many ? 1.0 : 1.0 + 0.14 * smaller);
        // From further away the gaps between many leaves become half see-through; cut sharply they would close up to a patch
        alpha = clamp((alpha - 0.45) / max(fwidth(alpha), many ? mix(0.02, 0.8, smoothstep(1.7, 4.0, smaller)) : 0.02) + 0.5, 0.0, 1.0);
        // Seen from its edge such a picture is only streaks (grass is looked down on, and may stay longer)
        if (many) alpha *= smoothstep(0.0, 0.28, -(vUv.x > 0.75 ? 0.06 : 0.17) + abs(dot(normalize(vPos - cameraPosition), normalize(cross(dFdx(vPos), dFdy(vPos))))));
        if (alpha < 0.02) discard;
        leaf.rgb /= 1.0 + 3.0 * leaf.g; // evens out dark leaves and pale stalks
        float grey = dot(leaf.rgb, vec3(0.25, 0.6, 0.15));
        tint = mix(vec3(grey), leaf.rgb, ${color.toFixed(2)});
        tint = mix(tint, grey * vec3(1.45, 1.05, 0.6), vLook.x); // towards dry and brown
        albedo = ${pale.toFixed(2)} * vLook.w * 2.0;
        // The eye picks out green in the dark, and right beside a lamp a leaf should not turn white
        albedo *= pow(max(dot(vLight + vDay, vec3(0.333)), 0.012) / 0.3, -${lift.toFixed(2)});
        float edge = 1.0 - abs(dot(normalize(vPos - cameraPosition), n));
        albedo *= 1.0 + ${rim.toFixed(2)} * edge * edge;
        open = vLook.y * (gl_FrontFacing ? 1.0 : 0.85);
        emit = vDay * open * albedo * tint;
      `,
    });
    for (const [name, { position, normal, uv, look, index }] of Object.entries(areas)) {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(position, 3));
      g.setAttribute('normal', new Int8BufferAttribute(normal, 3, true));
      g.setAttribute('uv', new Uint16BufferAttribute(uv, 2, true));
      g.setAttribute('look', new Uint8BufferAttribute(look, 4, true));
      g.setIndex(index);
      g.computeBoundingBox();
      const mesh = new Mesh(g, green);
      mesh.name = name;
      meshes.push(mesh);
      group.add(mesh);
    }
    return meshes;
  };
  return { leaf, stem, plant, build };
}

// ground.webp holds four grey pictures; they become the four channels of one that repeats.
function tiles(image, renderer) {
  const size = image.width / 2, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 2;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  const data = new Uint8Array(size * size * 4);
  [[0, 0], [size, 0], [0, size], [size, size]].forEach(([x, y], channel) => {
    const from = g.getImageData(x, y, size, size).data;
    for (let i = 0; i < data.length; i += 4) data[i + channel] = from[i];
  });
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  return t;
}
