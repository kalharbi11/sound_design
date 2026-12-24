import { CanvasTexture, LinearMipmapLinearFilter, Matrix4, Mesh, PlaneGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3 } from 'three';
import { f } from './shader.js';
import { coverOf, rooms } from './works.js';

// The panels set into the small rooms' walls, and the metal signs beside them and beside each room.
// What hangs where is in src/works.js.

// ---- Numbers to tune (metres) -------------------------------------------------------------------------------------
export const PANEL = {
  width: 2.1, height: 1.3125, middle: 1.6, // 16:10, centred at eye height
  inset: 0.06,               // how far the picture sits back in the wall
  frame: 0.03, proud: 0.006, // the thin metal edge around it, and how far it stands out from the wall
  reach: 9,                  // how close the visitor must be to open it
  glow: 0.3, pointed: 0.6,   // brightness of the picture, and while it is being pointed at
};
const SIGN = { width: 0.36, height: 0.36, gap: 0.2, thick: 0.012, glow: 0.8 }; // beside a panel, to its right
const ROOM_SIGN = { width: 0.8, height: 1.0, gap: 0.55, middle: 1.65, thick: 0.02, glow: 0.9 }; // beside an opening, to its right
// 'dark': dark metal with pale writing. 'light': pale metal with black and red.
const STYLE = 'dark';
const METALS = {
  dark: { metal: 0.06, ink: '#f2f3f0', soft: '#c6c9c8', mark: '#f2f3f0' },
  light: { metal: 0.42, ink: '#111213', soft: '#2b2d2f', mark: '#b3121a' },
};
// -------------------------------------------------------------------------------------------------------------------

const up = new Vector3(0, 1, 0);

/** Every panel and sign: the middle of its place on the wall, and which way is right and out of the wall. */
export function layout(niche, way, wall) {
  const half = niche.width / 2, deep = niche.depth, centre = wall + (way.thick + deep) / 2; // the room starts behind the wall's thickness
  const panels = [], signs = [];
  // The rooms are listed from the start of the hall, which is at +z
  [...niche.at].sort((a, b) => b - a).forEach((mid, i) => {
    const room = rooms[i];
    if (!room) return;
    const door = { x: wall, inner: wall + way.thick, half: way.width / 2, height: way.height, room: half };
    const sides = {
      left: { at: [centre, mid - half], right: [1, 0, 0], out: [0, 0, 1] },
      front: { at: [wall + deep, mid], right: [0, 0, 1], out: [-1, 0, 0] },
      right: { at: [centre, mid + half], right: [-1, 0, 0], out: [0, 0, -1] },
    };
    for (const [side, { at: [x, z], right, out }] of Object.entries(sides)) {
      const work = room[side];
      if (!work) continue;
      const place = { work, side, mid, door, at: new Vector3(x, PANEL.middle, z), right: new Vector3(...right), out: new Vector3(...out) };
      panels.push(place);
      signs.push({
        ...SIGN, title: work.title, line: work.line, right: place.right, out: place.out,
        at: place.at.clone().addScaledVector(place.right, PANEL.width / 2 + SIGN.gap + SIGN.width / 2),
      });
    }
    signs.push({
      ...ROOM_SIGN, big: true, number: i + 1, title: room.name, line: room.text, right: new Vector3(0, 0, 1), out: new Vector3(-1, 0, 0),
      at: new Vector3(wall, ROOM_SIGN.middle, mid + door.half + ROOM_SIGN.gap + ROOM_SIGN.width / 2),
    });
  });
  return { panels, signs };
}

const ray = new Vector3(), from = new Vector3(), hit = new Vector3();
/** The panel under a point on the screen (-1..1 both ways), or null. Its sign counts as part of it. */
export function pointAt(panels, camera, x, y) {
  camera.getWorldPosition(from);
  ray.set(x, y, 0.5).unproject(camera).sub(from).normalize();
  const w = PANEL.width / 2, h = PANEL.height / 2;
  for (const p of panels) {
    const facing = ray.dot(p.out);
    if (facing > -0.05) continue;
    const t = hit.subVectors(p.at, from).dot(p.out) / facing;
    if (t <= 0 || t > PANEL.reach) continue;
    // Looking in from the hall: only through this room's doorway, past both faces of the wall
    const misses = (x) => {
      const s = (x - from.x) / ray.x;
      return Math.abs(from.z + ray.z * s - p.mid) > p.door.half || from.y + ray.y * s > p.door.height;
    };
    if (from.x < p.door.inner) {
      if ((from.x < p.door.x && misses(p.door.x)) || misses(p.door.inner)) continue;
    } else if (Math.abs(from.z - p.mid) > p.door.room) continue;
    hit.copy(from).addScaledVector(ray, t).sub(p.at);
    const across = hit.dot(p.right);
    if (Math.abs(hit.y) < h && across > -w && across < w + SIGN.gap + SIGN.width) return p;
  }
  return null;
}

/** Thin metal parts for the room's one metal mesh: [x, y, z, width, height, depth]. */
export function metalParts({ panels, signs }) {
  const parts = [];
  const add = (place, across, high, out, w, h, d) => {
    const at = place.at.clone().addScaledVector(place.right, across).addScaledVector(up, high).addScaledVector(place.out, out);
    const alongX = Math.abs(place.right.x) > 0.5;
    parts.push([at.x, at.y, at.z, alongX ? w : d, h, alongX ? d : w]);
  };
  const { width, height, inset, frame, proud } = PANEL;
  for (const p of panels) {
    const d = inset + proud + 0.01, out = proud - d / 2;
    for (const s of [-1, 1]) {
      add(p, 0, (s * (height - frame)) / 2, out, width, frame, d);
      add(p, (s * (width - frame)) / 2, 0, out, frame, height - frame * 2, d);
    }
  }
  for (const s of signs) add(s, 0, 0, s.thick / 2 - 0.001, s.width, s.height, s.thick);
  return parts;
}

// ---- What is written on the metal. Transparent where the metal shows.
function wrap(g, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  return [...lines, line];
}
function writing({ width, height, big, number, title, line }) {
  const { ink, soft, mark } = METALS[STYLE];
  const size = big ? 1024 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((width * size) / height);
  canvas.height = size;
  const g = canvas.getContext('2d');
  const margin = big ? 80 : 48, room = canvas.width - margin * 2;
  const set = (px, weight) => { g.font = `${weight} ${px}px Barlow, system-ui, sans-serif`; };

  // Small screws in the corners
  const inset = big ? 32 : 24, r = big ? 9 : 8;
  for (const x of [inset, canvas.width - inset]) for (const y of [inset, size - inset]) {
    g.fillStyle = 'rgba(0,0,0,.7)';
    g.strokeStyle = 'rgba(190,194,198,.5)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.3); g.lineTo(x + r * 0.6, y + r * 0.3); g.stroke();
  }

  let y = big ? 150 : 60;
  if (big) {
    g.fillStyle = mark; set(64, 500);
    g.fillText(String(number), margin, y);
    y += 70;
  }
  // The title as large as fits: its longest word sets the limit, and it gets three lines at most
  let font = big ? 132 : 74, lines;
  for (;; font--) {
    set(font, 600);
    lines = wrap(g, title, room);
    if (font <= 30 || (lines.length <= 3 && lines.every((l) => g.measureText(l).width <= room))) break;
  }
  g.fillStyle = ink;
  for (const l of lines) { y += font; g.fillText(l, margin, y); }
  y += big ? 60 : 34;
  g.fillStyle = mark;
  g.fillRect(margin, y, big ? 120 : 48, big ? 6 : 4);
  const small = big ? 46 : 36;
  y += big ? 24 : 12;
  g.fillStyle = soft; set(small, 500);
  for (const l of wrap(g, line, room)) { y += small * 1.25; g.fillText(l, margin, y); }
  return canvas;
}

// Brushed metal with a thin bright edge, and the writing on it
const plate = {
  head: 'uniform sampler2D uMap; uniform float uGlow; uniform vec2 uSize;',
  surface: /* glsl */`
    vec4 ink = texture2D(uMap, vUv);
    vec2 rim = min(vUv, 1.0 - vUv) * uSize;
    float metal = ${f(METALS[STYLE].metal)} * (0.75 + 0.5 * texture2D(uGrain, vec2(vUv.x * uSize.x * 0.12, vUv.y * uSize.y * 5.0)).r);
    metal *= 1.0 + 0.8 * (1.0 - smoothstep(0.0, 0.004, min(rim.x, rim.y)));
    albedo = 1.0;
    tint = mix(vec3(metal), ink.rgb * 0.8, ink.a);
    emit = uLight * tint * uGlow; // light of its own, so it can be read in the dark
  `,
};
const picture = {
  head: 'uniform sampler2D uMap; uniform float uGlow;',
  surface: 'albedo = 0.5; tint = texture2D(uMap, vUv).rgb; emit = uLight * tint * uGlow;',
};

/** Puts the pictures and signs in the scene. material(part) makes the space's own foggy material (src/shader.js). */
export function buildPanels({ scene, renderer, material, panels, signs }) {
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const ready = (texture) => {
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = sharp;
    texture.minFilter = LinearMipmapLinearFilter;
    return texture;
  };
  const basis = new Matrix4();
  const hang = (mesh, place, out) => {
    mesh.quaternion.setFromRotationMatrix(basis.makeBasis(place.right, up, place.out));
    mesh.position.copy(place.at).addScaledVector(place.out, out);
    scene.add(mesh);
  };
  const face = new PlaneGeometry(PANEL.width - PANEL.frame * 2, PANEL.height - PANEL.frame * 2);
  const blank = ready(new CanvasTexture(Object.assign(document.createElement('canvas'), { width: 2, height: 2 })));
  const loader = new TextureLoader();
  for (const p of panels) {
    const map = { value: blank };
    p.glow = { value: PANEL.glow };
    loader.load(coverOf(p.work), (texture) => { map.value = ready(texture); }, undefined, () => console.warn(`no picture for ${p.work.id}`));
    hang(new Mesh(face, material({ ...picture, uniforms: { uMap: map, uGlow: p.glow } })), p, -PANEL.inset);
  }
  const font = Promise.allSettled([500, 600].map((weight) => document.fonts.load(`${weight} 40px Barlow`)));
  for (const s of signs) {
    const map = { value: blank };
    font.then(() => { map.value = ready(new CanvasTexture(writing(s))); });
    const own = { uMap: map, uGlow: { value: s.glow }, uSize: { value: new Vector2(s.width, s.height) } };
    hang(new Mesh(new PlaneGeometry(s.width, s.height), material({ ...plate, uniforms: own })), s, s.thick);
  }
  // The pictures brighten while pointed at
  return (dt) => {
    for (const p of panels) p.glow.value += ((p.pointed ? PANEL.pointed : PANEL.glow) - p.glow.value) * (1 - Math.exp(-8 * dt));
  };
}
