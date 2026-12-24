import { COUNTER_WINDOW, PANELS, PRINT } from './corner-print.js';

// The televisions, monitors and test instruments of the corner, each built from a few numbers.
// SETS[name] = { size: [width, height, depth], build(k, o) }. k is the kit (src/corner-kit.js); the thing's own middle is at 0,
// its front faces z. o: { random, tint, face(shape), plain: nobody sees its back }. build returns { hulls, sockets }:
//   hulls    boxes [x, y, z, w, h, d] about as big as its parts, for shadows. None: one box of its whole size.
//   sockets  [at, direction]: where a cable from above can plug in

// kind: 0 plastic, 1 wood, 2 rough paint, 3 brushed metal, 4 cloth, 5 gives light, 6 rubber. sheen: how much it mirrors, blur: how softly
const FINISHES = {
  black: { color: [0.06, 0.061, 0.066], sheen: 1, blur: 0.16 },
  dark: { color: [0.1, 0.1, 0.104], sheen: 0.8, blur: 0.22 },
  grey: { color: [0.2, 0.205, 0.2], sheen: 0.8, blur: 0.25 },
  beige: { color: [0.42, 0.375, 0.275], sheen: 0.8, blur: 0.25 },
  cream: { color: [0.5, 0.47, 0.38], sheen: 1, blur: 0.16 },
  wood: { color: [0.15, 0.085, 0.05], sheen: 1.1, blur: 0.14, kind: 1 },
  crate: { color: [0.3, 0.215, 0.125], sheen: 0, blur: 0.4, kind: 1 },
  steel: { color: [0.16, 0.18, 0.172], sheen: 1.1, blur: 0.2, kind: 2 },
  blue: { color: [0.105, 0.145, 0.165], sheen: 1.1, blur: 0.2, kind: 2 },
  green: { color: [0.13, 0.17, 0.125], sheen: 1.1, blur: 0.2, kind: 2 },
  crackle: { color: [0.055, 0.055, 0.058], sheen: 0.8, blur: 0.3, kind: 2 },
  metal: { color: [0.46, 0.46, 0.45], sheen: 1.8, blur: 0.12, kind: 3 },
  chrome: { color: [0.42, 0.42, 0.42], sheen: 2.5, blur: 0.04 },
  brass: { color: [0.42, 0.31, 0.15], sheen: 2, blur: 0.1, kind: 3 },
  bakelite: { color: [0.022, 0.02, 0.02], sheen: 1.6, blur: 0.07 },
  hole: { color: [0.006, 0.006, 0.006], sheen: 0, blur: 0.4 },
  cloth: { color: [0.2, 0.165, 0.11], sheen: 0, blur: 0.4, kind: 4 },
  rubber: { color: [0.028, 0.028, 0.03], sheen: 0.7, blur: 0.2, kind: 6 },
  red: { color: [0.24, 0.035, 0.025], sheen: 1.2, blur: 0.12 },
  white: { color: [0.62, 0.6, 0.54], sheen: 1, blur: 0.14 },
  lamp: { color: [0.9, 0.26, 0.08], sheen: 0, blur: 0.4, kind: 5 },
  // leads
  cord: { color: [0.2, 0.185, 0.16], sheen: 0.6, blur: 0.22, kind: 6 },
  ochre: { color: [0.27, 0.16, 0.035], sheen: 0.7, blur: 0.2, kind: 6 },
  slate: { color: [0.075, 0.105, 0.15], sheen: 0.7, blur: 0.2, kind: 6 },
  power: { color: [0.2, 0.7, 0.3], sheen: 0, blur: 0.4, kind: 5 },
};
export const paint = (name, shade = 1) => (shade === 1 ? FINISHES[name] : { ...FINISHES[name], color: FINISHES[name].color.map((c) => Math.min(1, c * shade)) });

const RAD = Math.PI / 180;

// ---- Small parts -------------------------------------------------------------------------------------------------------
const line = (k, r, z, angle, color = 'white') => k.place([0, 0, 0], [0, 0, -angle * RAD], () => k.box([r * 0.1, r * 0.75, 0.0012], paint(color), { at: [0, r * 0.52, z], bevel: 0.0002, wear: 0, back: false }));
const CONTROLS = {
  // A turning knob on a wide foot, ribbed around its edge
  skirt(k, r, angle) {
    k.turned([[0, r * 1.16], [r * 0.8, r * 1.16, { wear: 0.8 }], [r * 0.9, r * 1.05, { flute: 1 }], [r * 0.98, r * 0.34, { flute: 1, open: 0.7 }], [r * 1.02, r * 0.3], [r * 1.36, r * 0.12, { wear: 0.6 }], [r * 1.38, 0, { open: 0.4 }]], paint('bakelite'), { sides: r < 0.014 ? 16 : 24, flutes: 0.07 });
    k.turned([[0, r * 1.19], [r * 0.6, r * 1.19], [r * 0.63, r * 1.16]], paint('metal'), { sides: r < 0.014 ? 12 : 16 });
    line(k, r * 0.9, r * 1.2, angle);
  },
  // A pointer you grip between two fingers
  bar(k, r, angle) {
    k.turned([[0, r * 0.3], [r * 1.0, r * 0.3], [r * 1.12, r * 0.18, { wear: 0.6 }], [r * 1.15, 0, { open: 0.5 }]], paint('bakelite'), { sides: 20 });
    k.place([0, 0, 0], [0, 0, -angle * RAD], () => {
      k.box([r * 0.52, r * 2.05, r * 0.85], paint('bakelite'), { at: [0, r * 0.12, r * 0.65], bevel: r * 0.12, wear: 0.8, back: false });
      k.box([r * 0.09, r * 0.9, 0.0012], paint('white'), { at: [0, r * 0.7, r * 1.08], bevel: 0.0002, back: false });
    });
  },
  // Decade knob
  decade(k, r, angle) {
    k.turned([[0, r * 0.95], [r * 0.7, r * 0.95], [r * 0.82, r * 0.85, { wear: 0.8, flute: 1 }], [r * 0.86, r * 0.3, { flute: 1 }], [r * 1.05, r * 0.24], [r * 1.22, r * 0.1, { wear: 0.5 }], [r * 1.24, 0, { open: 0.5 }]], paint('black'), { sides: 24, flutes: 0.08 });
    line(k, r * 1.1, r * 0.96, angle);
  },
  cap(k, r) { k.turned([[0, r * 1.5], [r * 0.8, r * 1.5], [r, r * 1.3, { wear: 0.5 }], [r, 0.001], [r * 1.05, 0, { open: 0.4 }]], paint('metal'), { sides: 16 }); },
  // The big dial of an oscillator: a disc with a crank knob in front of it
  dial(k, r, angle) {
    k.turned([[0, 0.012], [r * 0.93, 0.012], [r, 0.008, { wear: 0.6 }], [r * 1.02, 0, { open: 0.4 }]], paint('metal', 0.75), { sides: 40 });
    k.turned([[0, 0.018], [r * 0.43, 0.018, { wear: 0.6 }], [r * 0.45, 0.012, { open: 0.6 }]], paint('black'), { sides: 28 });
    k.place([0, 0, 0.018], [], () => CONTROLS.skirt(k, r * 0.3, angle));
    k.place([0, 0, 0], [0, 0, -angle * RAD], () => k.box([r * 0.035, r * 0.4, 0.002], paint('red'), { at: [0, r * 0.76, 0.0132], bevel: 0.0004, wear: 0.2, back: false }));
  },
  // A television's channel knob: a ring to turn, with a grip across it
  channel(k, r, angle) {
    k.turned([[0, r * 0.35], [r * 0.95, r * 0.35], [r * 1.02, r * 0.28, { flute: 1, wear: 0.8 }], [r * 1.04, 0.001, { flute: 1 }], [r * 1.12, 0, { open: 0.4 }]], paint('metal'), { sides: 36, flutes: 0.04 });
    k.turned([[0, r * 0.4], [r * 0.7, r * 0.4], [r * 0.74, r * 0.33]], paint('bakelite'), { sides: 24 });
    k.place([0, 0, 0], [0, 0, -angle * RAD], () => {
      k.box([r * 0.34, r * 1.36, r * 0.55], paint('bakelite'), { at: [0, 0, r * 0.62], bevel: r * 0.09, wear: 0.9, back: false });
      k.box([r * 0.05, r * 0.4, 0.001], paint('white'), { at: [0, r * 0.42, r * 0.9], bevel: 0.0002, back: false });
    });
  },
  toggle(k) {
    k.turned([[0, 0.005], [0.0055, 0.005], [0.006, 0.0035, { wear: 0.5 }], [0.006, 0]], paint('chrome'), { sides: 8 });
    k.place([0, 0, 0.004], [-0.45, 0, 0], () => k.turned([[0, 0.02], [0.0022, 0.0195], [0.0028, 0.017], [0.0014, 0]], paint('chrome'), { sides: 8 }));
  },
  // Binding post, for a bare wire or a plug
  post(k) {
    k.plugs.push(k.where([0, 0, 0.022], [0, 0, 1]));
    k.turned([[0, 0.022], [0.0045, 0.022], [0.0065, 0.02, { wear: 0.5 }], [0.0065, 0.009], [0.003, 0.008, { open: 0.5 }], [0.003, 0.003, { open: 0.5 }], [0.0075, 0.003], [0.0075, 0]], paint((k.posts = (k.posts ?? 0) + 1) % 2 ? 'red' : 'bakelite'), { sides: 12 });
  },
  jack(k) {
    k.plugs.push(k.where([0, 0, 0.006], [0, 0, 1]));
    k.turned([[0.0032, 0.007], [0.0052, 0.0065, { wear: 0.4 }], [0.0056, 0.002], [0.0085, 0.0015]], paint('chrome'), { sides: 8 });
    k.turned([[0, 0.003], [0.0034, 0.0068]], paint('hole'), { sides: 8 });
  },
  button(k, r, angle, on) { k.box([0.0145, 0.0125, on ? 0.005 : 0.009], paint(on ? 'red' : 'cream', on ? 1.2 : 0.8), { at: [0, 0, on ? 0.002 : 0.004], bevel: 0.0014, back: false }); },
  lamp(k, r) {
    k.turned([[r, r * 0.2], [r * 1.25, r * 0.5, { wear: 0.3 }], [r * 1.35, 0]], paint('chrome'), { sides: 12 });
    k.turned([[0, r], [r * 0.6, r * 0.8], [r, r * 0.15]], paint('lamp'), { sides: 12 });
  },
};
const screw = (k, x, y, z, turn) => {
  k.turned([[0, 0.0016], [0.0034, 0.0014], [0.0044, 0]], paint('metal', 0.8), { sides: 8, at: [x, y, z] });
  k.place([x, y, z + 0.0016], [0, 0, turn], () => k.box([0.0064, 0.0011, 0.0004], paint('hole'), { bevel: 0.0001, back: false }));
};
/** A printed plate with its knobs, on a front at z. */
function panel(k, name, ground, { z, random, screws = true, thick = 0.004, x = 0, y = 0 }) {
  const { size: [w, h], knobs } = PANELS[name];
  k.place([x, y, z], [], () => {
    k.box([w, h, thick], paint(...[ground].flat()), { at: [0, 0, thick / 2], bevel: 0.0012, print: { at: PRINT[name], w, h }, back: false, wear: 0.9 });
    for (const { at: [cx, cy], r = 0.01, kind, on, scale } of knobs) {
      if (!CONTROLS[kind]) continue;
      const angle = scale ? scale.from + (scale.to - scale.from) * Math.round(random() * (scale.marks.length - 1)) / (scale.marks.length - 1) : (random() - 0.5) * 260;
      k.place([cx, cy, thick], [], () => CONTROLS[kind](k, r, angle, on));
    }
    if (screws) for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(k, sx * (w / 2 - 0.009), sy * (h / 2 - 0.009), thick, random() * 3);
  });
}
/** Slots: thin bars over darkness. across: they lie side by side, else on top of each other. */
function slats(k, { at, w, h, n, color, across = false, turn = [], thick = 0.007, share = 0.55 }) {
  k.place(at, turn, () => {
    k.box([w, h, 0.002], paint('hole'), { at: [0, 0, 0.0004], bevel: 0.0002, back: false });
    const step = (across ? w : h) / n, bar = step * share;
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * step - (across ? w : h) / 2;
      k.box(across ? [bar, h, thick] : [w, bar, thick], paint(...[color].flat()), { at: across ? [s, 0, thick / 2] : [0, s, thick / 2], bevel: Math.min(0.0016, bar * 0.3), wear: 0.5, back: false, step: 0.3 });
    }
  });
}
const sticker = (k, i, at, turn = [], w = 0.075) => k.box([w, w * 0.62, 0.0008], paint('grey'), { at, turn, bevel: 0.0001, wear: 0, back: false, print: { at: PRINT.stickers[i], w, h: w * 0.62 } });
const plate = (k, name, at, w = 0.08, ground = 'black') => k.box([w, w * 0.19, 0.0022], paint(ground), { at, bevel: 0.0006, back: false, print: { at: PRINT[name], w, h: w * 0.19 } });
const foot = (k, x, y, z, r = 0.014, h = 0.016) => k.turned([[0, h], [r * 0.8, h], [r, h * 0.7], [r, 0]], paint('rubber'), { sides: 8, at: [x, y, z], turn: [Math.PI / 2] });
/** A bent rod: a grip that stands `out` from a face, `long` between its ends */
function grip(k, at, turn, long, out, r = 0.005, color = 'chrome') {
  k.place(at, turn, () => {
    const b = Math.min(out * 0.6, 0.02), h = long / 2;
    k.sweep([[-h, 0, 0], [-h, 0, out - b], [-h + b * 0.3, 0, out - b * 0.3], [-h + b, 0, out], [h - b, 0, out], [h - b * 0.3, 0, out - b * 0.3], [h, 0, out - b], [h, 0, 0]], r, paint(color), { sides: 8 });
  });
}
/** The plugs and holes on a set's back */
function sockets(k, y, z, { random, plain }) {
  const list = [[[0.055, y, z - 0.014], [0, 0, -1]], [[-0.055 + 0.035 * Math.floor(random() * 3), y, z - 0.01], [0, 0, -1]]];
  if (plain) return list;
  k.box([0.16, 0.05, 0.003], paint('metal', 0.6), { at: [0, y, z], turn: [0, Math.PI], bevel: 0.001, back: false });
  for (const x of [-0.055, -0.02, 0.015]) k.place([x, y, z - 0.0015], [0, Math.PI, 0], () => CONTROLS.jack(k));
  k.place([0.055, y, z - 0.0015], [0, Math.PI, 0], () => k.turned([[0, 0.012], [0.008, 0.012], [0.011, 0.004], [0.012, 0]], paint('bakelite'), { sides: 12 }));
  return list;
}

// ---- A television or monitor -------------------------------------------------------------------------------------------------
/**
 * hole: the opening for the tube { w, h, r, x, y }. deep: how much of the depth is cabinet; the tube's back sticks out behind it,
 * back: [width, height, up] of that. slope: width of the slanting edge around the glass; recess: how deep the glass sits.
 */
function cabinet(k, o, { size: [w, h, d], hole, shell, front, tail = 'black', recess = 0.03, slope = 0.018, edge = 0.012, radius = 0.02, deep = 0.6, back = [0.7, 0.66, 0.01], dome = 0.022, wide = 0 }) {
  const z = d / 2, c = z - d * deep, at = { x: hole.x ?? 0, y: hole.y ?? 0 }, s = slope * 2, r = Math.max(radius - edge, 0.004);
  k.loft([
    [hole.w, hole.h, hole.r, z - recess, { ...at, bulge: 0.018, open: 0.45 }],
    [hole.w + s * 0.5, hole.h + s * 0.5, hole.r * 0.95, z - recess * 0.55, { ...at, bulge: 0.014, open: 0.75 }],
    [hole.w + s, hole.h + s, hole.r * 0.85, z - 0.004, { ...at, bulge: 0.006, open: 0.95 }],
    [hole.w + s + 0.007, hole.h + s + 0.007, hole.r * 0.8, z, { ...at, bulge: 0.004, wear: 0.4 }],
    [w - edge * 2, h - edge * 2, r, z],
    [w - edge * 0.6, h - edge * 0.6, radius - edge * 0.3, z - edge * 0.3, { wear: 0.9 }],
    [w, h, radius, z - edge, { wear: 0.8 }],
    [w, h, radius, z - edge - 0.014],
    [w - 0.01, h - 0.01, radius - 0.005, z - edge - 0.016, { open: 0.3 }],
  ], front, { corner: 4, step: 0.09 });
  // `wide`: a wooden case can stand a little proud of its front
  k.loft([
    [w - 0.01, h - 0.01, radius - 0.005, z - edge - 0.021, { open: 0.3 }], [w + wide, h + wide, radius, z - edge - 0.0235, { wear: 0.7 }],
    [w + wide, h + wide, radius, c + 0.008], [w + wide - 0.005, h + wide - 0.005, radius, c + 0.002, { wear: 0.8 }], [w - 0.02, h - 0.02, radius * 0.7, c], [w - 0.03, h - 0.03, radius * 0.7, c], [w - 0.034, h - 0.034, radius * 0.7, c + 0.012, { open: 0.4 }],
  ], shell, { corner: 3, step: 0.11 });
  const [bw, bh, by] = back, tw = w * bw, th = h * bh, e = -d / 2;
  k.loft([
    [w - 0.034, h - 0.034, radius, c + 0.004, { open: 0.5 }], [w * 0.95, h * 0.95, radius * 1.5, c - 0.006, { y: 0 }], [tw + (w - tw) * 0.45, th + (h - th) * 0.45, 0.03, c - (c - e) * 0.32, { y: by }],
    [tw, th, 0.035, c - (c - e) * 0.42, { y: by }], [tw * 0.94, th * 0.94, 0.03, e + 0.012, { y: by }], [tw * 0.88, th * 0.88, 0.025, e, { y: by, wear: 0.5 }], [0, 0, 0, e, { y: by }],
  ], paint(tail), { corner: 3, step: o.plain ? 0.25 : 0.13 });
  o.face({ w: hole.w + 0.012, h: hole.h + 0.012, r: hole.r, dome, at: [at.x, at.y, z - recess - 0.002] });
  // Slots for the heat
  if (!o.plain) slats(k, { at: [0, by + th * 0.15, e], w: tw * 0.7, h: th * 0.42, n: 9, color: tail, turn: [0, Math.PI] });
  return {
    hulls: [[0, 0, (z + c) / 2, w, h, z - c], [0, by, (c + e) / 2, tw * 1.1, th * 1.1, c - e]],
    sockets: sockets(k, by - th * 0.24, e, o),
  };
}
const topSlots = (k, w, h, z, n, color, long = 0.12) => slats(k, { at: [0, h / 2, z], w, h: long, n, color, across: true, turn: [-Math.PI / 2], thick: 0.004 });
/** One rod of an aerial, pulled out */
function rod(k, at, a, long, dz = -0.1) {
  const to = (t) => [at[0] + Math.sin(a) * long * t, at[1] + Math.cos(a) * long * t, at[2] + dz * long * t];
  k.sweep([to(0), to(0.35)], 0.0032, paint('chrome')); k.sweep([to(0.34), to(0.7)], 0.0024, paint('chrome')); k.sweep([to(0.69), to(1)], 0.0016, paint('chrome'));
  k.turned([[0, 0.004], [0.003, 0.003], [0.004, 0], [0.003, -0.003], [0, -0.004]], paint('chrome'), { sides: 6, at: to(1) });
}

export const SETS = {
  // A piece of furniture: wooden cabinet, loudspeaker cloth under the screen
  console: { size: [1.02, 0.96, 0.58], build(k, o) {
    const [, h, d] = this.size, z = d / 2, on = { x: -0.12, y: 0.13, bulge: 0.01 };
    const made = cabinet(k, o, { size: this.size, hole: { w: 0.66, h: 0.5, r: 0.075, x: -0.12, y: 0.13 }, shell: paint('wood', o.tint), front: paint('wood', o.tint * 0.85), recess: 0.045, slope: 0.028, edge: 0.016, radius: 0.012, deep: 0.72, back: [0.62, 0.6, 0.08] });
    k.loft([[0.724, 0.564, 0.07, z + 0.001, on], [0.728, 0.568, 0.07, z + 0.007, { ...on, wear: 0.5 }], [0.746, 0.586, 0.075, z + 0.007, { ...on, wear: 0.5 }], [0.75, 0.59, 0.075, z, on]], paint('brass'), { corner: 4, step: 0.2 });
    panel(k, 'tuner', 'black', { z: z - 0.002, random: o.random, x: 0.385, y: 0.185 });
    k.box([0.9, 0.2, 0.004], paint('cloth'), { at: [0, -0.3, z], bevel: 0.001, back: false, step: 0.08, open: 0.8 });
    for (let i = 0; i < 13; i++) k.box([0.011, 0.2, 0.016], paint('wood', o.tint * 1.1), { at: [-0.42 + i * 0.07, -0.3, z + 0.006], bevel: 0.003, back: false });
    for (const y of [-0.195, -0.405]) k.box([0.92, 0.012, 0.018], paint('wood', o.tint * 1.1), { at: [0, y, z + 0.007], bevel: 0.003, back: false });
    plate(k, 'morrow', [0.385, -0.17, z], 0.1, 'brass');
    return { ...made, sockets: [...made.sockets, [[0.2, h / 2, -0.12], [0, 1, 0]]] };
  } },
  // Table set with a veneered case and a metal front
  table: { size: [0.8, 0.58, 0.5], build(k, o) {
    const [, h, d] = this.size, z = d / 2;
    const made = cabinet(k, o, { size: this.size, hole: { w: 0.54, h: 0.43, r: 0.05, x: -0.085, y: 0.012 }, shell: paint('wood', o.tint), front: paint('metal', 0.55), recess: 0.034, slope: 0.024, edge: 0.01, radius: 0.012, deep: 0.62, wide: 0.012 });
    panel(k, 'tuner', 'black', { z: z - 0.001, random: o.random, x: 0.31, y: 0.045 });
    slats(k, { at: [0.31, -0.215, z], w: 0.12, h: 0.09, n: 10, color: ['metal', 0.5] });
    plate(k, 'aldermoor', [-0.27, -0.262, z], 0.11);
    for (const x of [-0.32, 0.32]) for (const s of [-0.14, 0.18]) foot(k, x, -h / 2 + 0.002, s);
    sticker(k, 0, [0.4065, 0.1, 0.05], [0, Math.PI / 2, 0.05]);
    return made;
  } },
  // Big dark plastic set
  plastic: { size: [0.78, 0.62, 0.52], build(k, o) {
    const [, h, d] = this.size, z = d / 2;
    const made = cabinet(k, o, { size: this.size, hole: { w: 0.58, h: 0.45, r: 0.04, x: -0.055, y: 0.035 }, shell: paint('dark', o.tint), front: paint('black', 1.1), recess: 0.03, slope: 0.02, edge: 0.014, radius: 0.026, deep: 0.5 });
    panel(k, 'push', 'black', { z: z - 0.001, random: o.random, x: 0.317, y: 0.04, screws: false });
    k.box([0.55, 0.045, 0.006], paint('black', 1.4), { at: [-0.06, -0.267, z + 0.001], bevel: 0.002, back: false });
    slats(k, { at: [0.317, -0.24, z], w: 0.09, h: 0.09, n: 8, color: 'black' });
    plate(k, 'umbral', [-0.27, -0.267, z + 0.004], 0.1);
    k.box([0.012, 0.012, 0.004], paint('lamp'), { at: [0.19, -0.267, z + 0.004], bevel: 0.002, back: false });
    topSlots(k, 0.5, h, -0.02, 26, 'dark', 0.09);
    for (const x of [-0.3, 0.3]) for (const s of [-0.12, 0.2]) foot(k, x, -h / 2 + 0.002, s);
    return made;
  } },
  // Grey set with its controls under the screen
  cube: { size: [0.62, 0.62, 0.5], build(k, o) {
    const [, h, d] = this.size, z = d / 2;
    const made = cabinet(k, o, { size: this.size, hole: { w: 0.5, h: 0.385, r: 0.045, x: 0, y: 0.07 }, shell: paint('grey', o.tint), front: paint('black', 1.2), recess: 0.032, slope: 0.024, edge: 0.012, radius: 0.03, deep: 0.55 });
    k.box([0.57, 0.1, 0.008], paint('metal', 0.7), { at: [0, -0.23, z + 0.002], bevel: 0.002, back: false });
    slats(k, { at: [-0.13, -0.235, z + 0.006], w: 0.26, h: 0.065, n: 7, color: ['metal', 0.6] });
    for (let i = 0; i < 6; i++) k.box([0.026, 0.016, 0.012], paint('black', 1.5), { at: [0.07 + i * 0.034, -0.215, z + 0.01], bevel: 0.002, back: false });
    plate(k, 'overlund', [0.15, -0.252, z + 0.0055], 0.09);
    for (const x of [-0.25, 0.25]) for (const s of [-0.12, 0.2]) foot(k, x, -h / 2 + 0.002, s);
    return made;
  } },
  // A set to carry around, with a handle
  portable: { size: [0.46, 0.36, 0.34], build(k, o) {
    const [, h, d] = this.size, z = d / 2;
    const made = cabinet(k, o, { size: this.size, hole: { w: 0.29, h: 0.23, r: 0.045, x: -0.05, y: 0.012 }, shell: paint(o.paint ?? 'cream', o.tint), front: paint('black', 1.2), recess: 0.024, slope: 0.018, edge: 0.012, radius: 0.045, deep: 0.55, dome: 0.018, back: [0.74, 0.7, 0] });
    k.place([0.16, 0.1, z], [], () => CONTROLS.channel(k, 0.026, 40));
    k.place([0.16, 0.035, z], [], () => CONTROLS.channel(k, 0.02, -70));
    k.box([0.075, 0.075, 0.003], paint('grey', 0.7), { at: [0.16, -0.075, z], bevel: 0.0008, back: false, print: { at: PRINT.holes, w: 0.15, h: 0.075 } });
    plate(k, 'vanterre', [-0.12, -0.146, z], 0.07);
    k.sweep([[-0.15, h / 2 - 0.02, -0.01], [-0.15, h / 2 + 0.035, -0.01], [-0.135, h / 2 + 0.05, -0.01], [0.135, h / 2 + 0.05, -0.01], [0.15, h / 2 + 0.035, -0.01], [0.15, h / 2 - 0.02, -0.01]], 0.007, paint('chrome'), { sides: 8 });
    if (o.aerial) for (const s of [-1, 1]) rod(k, [s * 0.05 + 0.1, h / 2 - 0.01, -0.09], s * (0.4 + o.random() * 0.4), 0.5);
    for (const x of [-0.17, 0.17]) for (const s of [-0.06, 0.13]) foot(k, x, -h / 2 + 0.002, s, 0.011);
    return { ...made, sockets: made.sockets.slice(0, 1) };
  } },
  // Computer monitor, yellowed, on a foot that tilts
  computer: { size: [0.42, 0.42, 0.42], build(k, o) {
    const w = 0.42, h = 0.365, d = 0.42, z = d / 2, up = 0.0275;
    let made;
    k.place([0, up, 0], [], () => {
      made = cabinet(k, o, { size: [w, h, d], hole: { w: 0.3, h: 0.228, r: 0.028, x: 0, y: 0.024 }, shell: paint('beige', o.tint), front: paint('beige', o.tint), tail: 'beige', recess: 0.03, slope: 0.026, edge: 0.008, radius: 0.016, deep: 0.34, back: [0.76, 0.74, -0.012], dome: 0.018 });
      k.box([0.36, 0.028, 0.004], paint('beige', o.tint * 0.9), { at: [0, -0.143, z], bevel: 0.001, back: false });
      plate(k, 'quillon', [-0.12, -0.143, z + 0.002], 0.075, 'dark');
      for (const x of [0.08, 0.105]) k.place([x, -0.143, z + 0.002], [], () => CONTROLS.cap(k, 0.007));
      k.box([0.008, 0.005, 0.002], paint('power'), { at: [0.15, -0.143, z + 0.0025], bevel: 0.0005, back: false });
      topSlots(k, 0.24, h, z - 0.075, 14, ['beige', o.tint], 0.06);
    });
    k.turned([[0.06, 0.032], [0.09, 0.02], [0.145, 0.014, { wear: 0.5 }], [0.15, 0]], paint('beige', o.tint * 0.9), { sides: 32, at: [0, -0.21, 0.02], turn: [-Math.PI / 2] });
    return { hulls: made.hulls.map(([x, y, a, ...rest]) => [x, y + up, a, ...rest]), sockets: made.sockets.map(([[x, y, a], out]) => [[x, y + up, a], out]) };
  } },
  // Studio monitor: a steel box with handles and a strip of small knobs
  studio: { size: [0.5, 0.48, 0.52], build(k, o) {
    const [w, h, d] = this.size, z = d / 2, shell = [o.paint ?? 'steel', o.tint];
    const made = cabinet(k, o, { size: this.size, hole: { w: 0.4, h: 0.31, r: 0.032, x: 0, y: 0.045 }, shell: paint(...shell), front: paint('black', 1.1), tail: 'steel', recess: 0.02, slope: 0.014, edge: 0.005, radius: 0.008, deep: 0.94, back: [0.92, 0.92, 0] });
    panel(k, 'strip', 'crackle', { z: z - 0.002, random: o.random, y: -0.192 });
    for (const s of [-1, 1]) grip(k, [s * 0.236, 0.01, z], [0, 0, Math.PI / 2], 0.2, 0.034, 0.005);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(k, sx * 0.238, sy * 0.227, z, o.random() * 3);
    for (const s of [-1, 1]) slats(k, { at: [s * w / 2, 0.05, -0.02], w: 0.26, h: 0.18, n: 9, color: shell, turn: [0, s * Math.PI / 2] });
    for (const x of [-0.2, 0.2]) for (const s of [-0.2, 0.2]) foot(k, x, -h / 2 + 0.002, s);
    k.turned([[0, 0.012], [0.02, 0.012], [0.024, 0.004], [0.024, 0]], paint('lamp', 0.12), { sides: 12, at: [0, h / 2, z - 0.04], turn: [-Math.PI / 2] });
    return { hulls: [[0, 0, 0, w, h, d]], sockets: [...made.sockets, [[-0.12, h / 2, -0.15], [0, 1, 0]]] };
  } },
  // The smallest one
  tiny: { size: [0.25, 0.22, 0.24], build(k, o) {
    const [w, h, d] = this.size, z = d / 2;
    const made = cabinet(k, o, { size: this.size, hole: { w: 0.15, h: 0.118, r: 0.022, x: -0.022, y: 0.018 }, shell: paint(o.paint ?? 'red', o.tint), front: paint('black', 1.3), recess: 0.016, slope: 0.012, edge: 0.007, radius: 0.026, deep: 0.55, dome: 0.011, back: [0.8, 0.8, 0] });
    k.box([0.18, 0.02, 0.003], paint('metal', 0.7), { at: [-0.012, -0.076, z], bevel: 0.0008, back: false });
    for (const y of [0.055, 0.02]) k.place([0.092, y, z], [], () => CONTROLS.cap(k, 0.0105));
    slats(k, { at: [0.092, -0.035, z], w: 0.034, h: 0.05, n: 6, color: 'black' });
    grip(k, [0, h / 2 - 0.004, 0], [-Math.PI / 2], 0.15, 0.03, 0.0045, 'chrome');
    return { hulls: [[0, 0, 0, w, h, d]], sockets: made.sockets.slice(0, 1) };
  } },

  // ---- Instruments
  osc: { size: [0.5, 0.35, 0.33], build: instrument('osc', { shell: 'steel', ground: 'crackle', feet: true, handle: true }) },
  beat: { size: [0.47, 0.58, 0.34], build: instrument('beat', { shell: 'crackle', ground: ['blue', 0.75] }) },
  filter: { size: [0.49, 0.172, 0.38], build: instrument('filter', { shell: 'blue', ground: ['cream', 0.72], feet: true, grips: true }) },
  noise: { size: [0.49, 0.172, 0.38], build: instrument('noise', { shell: 'steel', ground: ['steel', 0.8], feet: true, grips: true }) },
  counter: { size: [0.49, 0.136, 0.4], build(k, o) {
    const made = instrument('counter', { shell: 'grey', ground: 'black', feet: true, grips: true }).call(this, k, o);
    digits(k, o, this.size[2] / 2);
    return made;
  } },
  // Round tube, green trace
  scope: { size: [0.31, 0.47, 0.5], build(k, o) {
    const made = instrument('scope', { shell: 'blue', ground: ['blue', 1.15], feet: true, strap: true }).call(this, k, o), z = this.size[2] / 2 + 0.004, r = 0.066;
    k.turned([[r, -0.002, { open: 0.3 }], [r + 0.002, 0.012, { open: 0.8 }], [r + 0.006, 0.016, { wear: 0.6 }], [r + 0.014, 0.014, { wear: 0.4 }], [r + 0.017, 0]], paint('black', 1.2), { sides: 40, at: [0, 0.082, z] });
    for (const a of [0.8, 2.35, 3.9, 5.5]) screw(k, Math.cos(a) * (r + 0.01), 0.082 + Math.sin(a) * (r + 0.01), z + 0.013, a);
    o.face({ w: r * 2.03, h: r * 2.03, r, dome: 0.008, at: [0, 0.082, z + 0.0015], round: true });
    return made;
  } },
  // One big needle over a lit scale
  meter: { size: [0.26, 0.3, 0.2], build(k, o) {
    const [w, h, d] = this.size, z = d / 2;
    k.box([w, h, d], paint('crackle', 1.6), { bevel: 0.008, wear: 1 });
    k.loft([[0.196, 0.122, 0.006, z - 0.002, { y: 0.062, open: 0.4 }], [0.2, 0.126, 0.006, z + 0.008, { y: 0.062, open: 0.8 }], [0.214, 0.14, 0.012, z + 0.01, { y: 0.062, wear: 0.6 }], [0.224, 0.15, 0.014, z, { y: 0.062 }]], paint('bakelite'), { corner: 3, step: 0.3 });
    o.face({ w: 0.198, h: 0.124, r: 0.004, dome: 0.0001, at: [0, 0.062, z + 0.0015], flat: true });
    k.place([0, -0.075, z], [], () => CONTROLS.bar(k, 0.024, -40));
    for (const x of [-0.085, 0.085]) k.place([x, -0.095, z], [], () => CONTROLS.post(k));
    plate(k, 'umbral', [0, -0.13, z], 0.07);
    grip(k, [0, h / 2 - 0.002, 0], [-Math.PI / 2], 0.16, 0.035, 0.006, 'black');
    sticker(k, 0, [w / 2, 0.02, 0.01], [0, Math.PI / 2, -0.08], 0.07);
    return { sockets: [[[0.06, h / 2, -0.06], [0, 1, 0]]] };
  } },

  // ---- What it all stands on
  // Half a rack: steel posts, with instruments bolted in
  rack: { size: [0.6, 1.32, 0.56], build(k, o) {
    const [w, h, d] = this.size, z = d / 2, hulls = [], steel = paint('steel', 0.7);
    for (const x of [-1, 1]) for (const s of [-1, 1]) k.box([0.035, h, 0.04], steel, { at: [x * (w / 2 - 0.0175), 0, s * (z - 0.02)], bevel: 0.002, wear: 1, step: 0.35 });
    for (const y of [-h / 2 + 0.03, h / 2 - 0.015]) {
      for (const s of [-1, 1]) k.box([w, 0.03, 0.03], steel, { at: [0, y, s * (z - 0.036)], bevel: 0.002, step: 0.35 });
      for (const x of [-1, 1]) k.box([0.03, 0.03, d - 0.06], steel, { at: [x * (w / 2 - 0.03), y, 0], bevel: 0.002, step: 0.35 });
    }
    k.box([w - 0.02, 0.004, d - 0.04], steel, { at: [0, h / 2 - 0.001, 0], bevel: 0.001 });
    let y = h / 2 - 0.05;
    const slot = (tall, build) => { y -= tall / 2; k.place([0, y, z - 0.012], [], build); hulls.push([0, y, 0, 0.52, tall, 0.46]); y -= tall / 2 + 0.006; };
    const sheet = (tall, ground) => k.box([0.53, tall, 0.004], paint(...[ground].flat()), { at: [0, 0, 0.002], bevel: 0.001, wear: 1 });
    const front = (name, ground, tall, more) => slot(tall, () => {
      sheet(tall, ground);
      panel(k, name, ground, { z: 0.004, random: o.random, thick: 0.001, screws: false });
      for (const s of [-1, 1]) for (const e of [-1, 1]) screw(k, s * 0.254, e * (tall / 2 - 0.018), 0.004, o.random() * 3);
      k.box([0.47, tall - 0.012, 0.4], paint('grey', 0.5), { at: [0, 0, -0.202], bevel: 0.002, step: 0.25 });
      more?.();
    });
    front('filter', ['cream', 0.6], 0.177);
    front('noise', ['steel', 0.8], 0.177);
    slot(0.044, () => sheet(0.044, ['crackle', 1.5]));
    slot(0.088, () => { // sockets to patch from one thing to another
      sheet(0.088, ['black', 1.4]);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 16; i++) k.place([-0.225 + i * 0.03, 0.02 - j * 0.04, 0.004], [], () => CONTROLS.jack(k));
    });
    front('counter', 'black', 0.133, () => digits(k, o, 0.002));
    front('osc', 'crackle', 0.31);
    slot(0.088, () => { sheet(0.088, ['crackle', 1.5]); slats(k, { at: [0, 0, 0.004], w: 0.42, h: 0.058, n: 3, color: ['crackle', 1.5], thick: 0.004 }); });
    return { hulls: [...hulls, [0, h / 2, 0, w, 0.02, d]], sockets: [[[-0.18, h / 2 - 0.06, -z], [0, 0, -1]], [[0.15, h / 2, -0.12], [0, 1, 0]]] };
  } },
  // A wooden crate of slats
  crate: { size: [0.74, 0.42, 0.52], build(k, o) {
    const [w, h, d] = this.size, wood = () => paint('crate', 0.65 + o.random() * 0.5), hw = w / 2, hh = h / 2, hd = d / 2;
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([0.045, h, 0.045], wood(), { at: [x * (hw - 0.045), 0, z * (hd - 0.045)], bevel: 0.003, wear: 1 });
    for (let i = 0; i < 4; i++) {
      const y = -hh + 0.05 + i * (h - 0.1) / 3, tall = 0.082 + o.random() * 0.012;
      for (const s of [-1, 1]) {
        k.box([w, tall, 0.018], wood(), { at: [0, y, s * (hd - 0.01)], turn: [0, 0, (o.random() - 0.5) * 0.012], bevel: 0.003, wear: 1, step: 0.26 });
        k.box([0.018, tall, d - 0.04], wood(), { at: [s * (hw - 0.012), y, 0], bevel: 0.003, wear: 1, step: 0.26 });
      }
    }
    for (let i = 0; i < 5; i++) k.box([w - 0.03, 0.016, 0.092], wood(), { at: [0, hh - 0.008, -hd + 0.06 + i * 0.1], bevel: 0.003, wear: 1, step: 0.26 });
    k.box([w - 0.1, h - 0.06, d - 0.1], paint('hole'), { open: 0.2, bevel: 0.01, step: 1 });
    sticker(k, 3, [0.16, 0.02, hd + 0.0002], [0, 0, 0.06], 0.13);
    return { sockets: [] };
  } },
  // A dented steel case, for the holes behind
  case: { size: [0.36, 0.76, 0.3], build(k, o) {
    const [w, h, d] = this.size, coat = [o.paint ?? 'steel', o.tint];
    k.box([w, h, d], paint(...coat), { bevel: 0.008, wear: 1 });
    for (const y of [-0.29, 0.29]) k.box([w + 0.008, 0.03, d + 0.008], paint('metal', 0.5), { at: [0, y, 0], bevel: 0.003, wear: 1, step: 0.4 });
    grip(k, [0, 0.12, d / 2], [0, 0, 0], 0.13, 0.03, 0.005, 'black');
    sticker(k, 2, [0.06, -0.12, d / 2 + 0.0004], [0, 0, 0.1], 0.13);
    return { sockets: [] };
  } },
  // A strip of mains sockets on the floor
  strip: { size: [0.36, 0.04, 0.062], build(k) {
    const [w, h, d] = this.size;
    k.box([w, h, d], paint('cream', 0.8), { bevel: 0.006, wear: 1 });
    for (let i = 0; i < 5; i++) k.place([-0.13 + i * 0.056, h / 2, 0], [-Math.PI / 2, 0, 0], () => {
      k.turned([[0, 0.0004], [0.016, 0.0004], [0.0175, 0.003, { wear: 0.6 }], [0.019, 0]], paint('dark'), { sides: 16 });
      k.plugs.push(k.where([0, 0, 0.002], [0, 0, 1]));
    });
    k.place([0.155, h / 2, 0], [-Math.PI / 2, 0, 0], () => CONTROLS.lamp(k, 0.005));
    return { sockets: [] };
  } },
  // A steel laboratory trolley
  trolley: { size: [0.84, 0.74, 0.54], build(k, o) {
    const [w, h, d] = this.size, hh = h / 2, tube = paint('chrome', 0.7), sheet = paint('grey', 0.8);
    for (const y of [hh - 0.043, -0.12]) {
      k.box([w - 0.05, 0.012, d - 0.05], sheet, { at: [0, y, 0], bevel: 0.003 });
      for (const s of [-1, 1]) { k.box([w - 0.05, 0.045, 0.006], sheet, { at: [0, y + 0.018, s * (d / 2 - 0.028)], bevel: 0.002, wear: 1, step: 0.3 }); k.box([0.006, 0.045, d - 0.05], sheet, { at: [s * (w / 2 - 0.028), y + 0.018, 0], bevel: 0.002, wear: 1, step: 0.3 }); }
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const cx = x * (w / 2 - 0.018), cz = z * (d / 2 - 0.018);
      k.sweep([[cx, -hh + 0.09, cz], [cx, 0, cz], [cx, hh - 0.012, cz]], 0.012, tube, { sides: 8 });
      k.place([cx, -hh + 0.045, cz], [0, 0.4 + o.random() * 5, 0], () => {
        k.turned([[0, 0.012], [0.03, 0.012], [0.045, 0.008], [0.045, -0.008], [0.03, -0.012], [0, -0.012]], paint('rubber'), { sides: 20, turn: [0, Math.PI / 2] });
        for (const s of [-1, 1]) k.box([0.003, 0.07, 0.03], tube, { at: [s * 0.016, 0.022, 0], bevel: 0.0008 });
      });
    }
    return { hulls: [[0, hh - 0.04, 0, w, 0.05, d], [0, -0.11, 0, w, 0.05, d]], sockets: [] };
  } },
};

/** The counter's window with its lit figures; z: the front of its plate */
function digits(k, o, z) {
  const { at: [x, y], w, h } = COUNTER_WINDOW;
  k.loft([[w, h, 0.003, z + 0.003, { x, y, open: 0.5 }], [w, h, 0.003, z + 0.009, { x, y }], [w + 0.008, h + 0.008, 0.005, z + 0.0095, { x, y, wear: 0.5 }], [w + 0.012, h + 0.012, 0.006, z + 0.002, { x, y }]], paint('metal', 0.7), { corner: 2, step: 0.3 });
  o.face({ w, h, r: 0.002, dome: 0.0001, at: [x, y, z + 0.0045], flat: true });
}

/** A test instrument: a printed front in a metal case */
function instrument(name, { shell, ground, feet, grips, handle, strap }) {
  return function build(k, o) {
    const [w, h, d] = this.size, z = d / 2, [pw, ph] = PANELS[name].size, coat = [o.paint ?? shell, o.tint];
    k.loft([
      [pw - 0.006, ph - 0.006, 0.004, z - 0.004, { open: 0.5 }], [pw + 0.004, ph + 0.004, 0.006, z - 0.002, { open: 0.7 }], [pw + 0.006, ph + 0.006, 0.006, z + 0.002, { wear: 0.6 }], [w - 0.006, h - 0.006, 0.01, z + 0.002], [w, h, 0.012, z - 0.004, { wear: 1 }],
      [w, h, 0.012, -z + 0.006], [w - 0.012, h - 0.012, 0.01, -z, { wear: 0.8 }], [w - 0.03, h - 0.03, 0.008, -z], [w - 0.03, h - 0.03, 0.008, -z + 0.012, { open: 0.5 }], [0, 0, 0, -z + 0.012, { open: 0.7 }],
    ], paint(...coat), { corner: 2, step: 0.11 });
    panel(k, name, ground, { z: z - 0.003, random: o.random });
    if (feet) for (const x of [-0.42, 0.42]) for (const s of [-0.36, 0.38]) foot(k, x * w, -h / 2 + 0.002, s * d, 0.011, 0.012);
    if (grips) for (const s of [-1, 1]) grip(k, [s * (w / 2 - 0.008), 0, z], [0, 0, Math.PI / 2], h * 0.62, 0.036, 0.0045);
    if (handle) grip(k, [0, h / 2 - 0.002, 0], [-Math.PI / 2], 0.16, 0.034, 0.006, 'black');
    if (strap) k.sweep([-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((t) => [0, h / 2 + 0.034 * (1 - t ** 4) + 0.004, t * 0.12]), 0.0075, paint('rubber'), { sides: 6 });
    if (h > 0.3) for (const s of [-1, 1]) slats(k, { at: [s * w / 2, h * 0.14, -d * 0.1], w: d * 0.5, h: h * 0.3, n: 8, color: coat, turn: [0, s * Math.PI / 2], thick: 0.004 });
    if (!strap && !handle) slats(k, { at: [0, h / 2, -d * 0.12], w: w * 0.6, h: d * 0.4, n: 10, color: coat, turn: [-Math.PI / 2], thick: 0.004 });
    return { sockets: [...sockets(k, -h * 0.1, -z + 0.012, o), [[w * 0.28, h / 2, -d * 0.3], [0, 1, 0]]] };
  };
}
