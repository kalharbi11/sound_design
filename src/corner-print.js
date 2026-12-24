import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from 'three';

// What is printed on the things in the corner: scales, dials, labels. One sheet, drawn when the page loads.
// PANELS says where each control sits, so the knobs (src/corner-sets.js) land in the middle of their scales.
// Every name is invented.

const SIZE = 2048;
const INK = { pale: '#d8d6cb', dark: '#17181a', red: '#a8392c', dim: '#8d8c84' };

// Metres from the middle of the panel, y up. A knob: { at, r: radius, kind, scale, name }.
//   scale: { from, to: degrees, 0 is up and clockwise is plus; marks: [what is written]; fine: small lines between two marks }
const decade = { from: -150, to: 150, marks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], fine: 0 }, turn = { from: -145, to: 145, marks: [0, 2, 4, 6, 8, 10], fine: 3 };
const times = { from: -60, to: 60, marks: ['x1', 'x10', 'x100', 'x1K'], fine: 0 };
export const PANELS = {
  osc: {
    size: [0.46, 0.3], px: [16, 16, 768, 500], ink: 'pale', name: ['ALDERMOOR', -0.205, 0.122, 0.0125], line: ['AUDIO  OSCILLATOR   MOD. 22-C', -0.205, 0.106, 0.006],
    knobs: [
      { at: [0, 0.018], r: 0.078, kind: 'dial', name: 'CYCLES  PER  SECOND', scale: { from: -155, to: 155, marks: [20, 25, 30, 40, 50, 60, 70, 80, 100, 120, 150, 200], fine: 9 } },
      { at: [-0.165, -0.02], r: 0.023, kind: 'bar', name: 'RANGE', scale: times }, { at: [0.165, -0.02], r: 0.023, kind: 'skirt', name: 'AMPLITUDE', scale: turn },
      { at: [0.165, 0.085], r: 0.007, kind: 'lamp' }, { at: [-0.165, -0.112], kind: 'toggle', name: 'POWER' },
      { at: [0.135, -0.112], kind: 'post' }, { at: [0.175, -0.112], kind: 'post', name: '600 OHM' }, { at: [0, -0.118], r: 0.013, kind: 'skirt' },
    ],
  },
  beat: {
    size: [0.42, 0.52], px: [16, 532, 640, 792], ink: 'pale', name: ['MORROW-PIKE', 0, 0.232, 0.013, 'center'], line: ['BEAT  FREQUENCY  GENERATOR   1022', 0, 0.216, 0.006, 'center'],
    knobs: [
      { at: [0, 0.05], r: 0.112, kind: 'dial', name: '', scale: { from: -120, to: 120, marks: [20, 50, 100, 200, 500, '1K', '2K', '5K', '10K', '20K'], fine: 9 }, rings: 3 },
      { at: [-0.13, -0.135], r: 0.024, kind: 'skirt', name: 'FREQ. INCR.', scale: turn }, { at: [0, -0.135], r: 0.024, kind: 'bar', name: 'ATTENUATOR', scale: { from: -120, to: 120, marks: ['.1', '.3', 1, 3, 10, 30, 120], fine: 0 } }, { at: [0.13, -0.135], r: 0.024, kind: 'skirt', name: 'OUTPUT  VOLT', scale: turn },
      { at: [-0.155, -0.222], kind: 'toggle', name: 'MAINS' }, { at: [-0.085, -0.225], r: 0.006, kind: 'lamp' }, { at: [0.07, -0.222], kind: 'jack', name: 'COMP.' }, { at: [0.115, -0.222], kind: 'jack' }, { at: [0.16, -0.222], kind: 'jack', name: 'OUT' },
    ],
  },
  filter: {
    size: [0.46, 0.148], px: [800, 16, 896, 288], ink: 'dark', name: ['QUILLON', -0.212, 0.052, 0.0095], line: ['VARIABLE  FILTER  3550', -0.212, 0.042, 0.005],
    knobs: [
      ...[-0.155, -0.095, 0.045, 0.105].map((x) => ({ at: [x, -0.008], r: 0.0165, kind: 'decade', scale: decade })), { at: [-0.03, -0.012], r: 0.0165, kind: 'bar', name: 'MULTIPLIER', scale: times }, { at: [0.17, -0.012], r: 0.0165, kind: 'bar', name: 'MODE', scale: { from: -45, to: 45, marks: ['LP', 'BP', 'HP'], fine: 0 } },
      { at: [-0.125, -0.052], text: 'LOW  CUTOFF  —  HZ' }, { at: [0.075, -0.052], text: 'HIGH  CUTOFF  —  HZ' }, { at: [0.207, 0.05], r: 0.004, kind: 'lamp' }, { at: [0.207, -0.052], kind: 'jack' }, { at: [-0.207, -0.052], kind: 'jack' },
    ],
  },
  noise: {
    size: [0.46, 0.148], px: [800, 320, 896, 288], ink: 'pale', name: ['OVERLUND', -0.212, 0.052, 0.0095], line: ['RANDOM  SIGNAL  SOURCE   RS-9', -0.212, 0.042, 0.005],
    knobs: [
      { at: [-0.165, -0.014], r: 0.027, kind: 'skirt', name: 'BANDWIDTH', scale: turn }, { at: [-0.075, -0.01], r: 0.019, kind: 'bar', name: 'SPECTRUM', scale: { from: -60, to: 60, marks: ['W', 'P', 'USA', 'ISO'], fine: 0 } },
      ...[0, 1, 2, 3, 4, 5].map((i) => ({ at: [-0.02 + i * 0.024, 0.024], kind: 'button', on: i === 2 })), ...[0, 1, 2, 3, 4, 5].map((i) => ({ at: [-0.02 + i * 0.024, 0.006], kind: 'button', on: i === 4 })),
      { at: [0.04, -0.03], text: 'SEQUENCE  LENGTH' }, { at: [0.17, -0.004], r: 0.03, kind: 'dial', name: 'LEVEL  DB', scale: { from: -135, to: 135, marks: [-60, -40, -20, 0, 10], fine: 4 } }, { at: [-0.02, -0.052], kind: 'jack' }, { at: [0.02, -0.052], kind: 'jack' }, { at: [0.1, -0.052], kind: 'toggle' },
    ],
  },
  counter: {
    size: [0.46, 0.112], px: [800, 624, 896, 218], ink: 'pale', name: ['QUILLON', -0.212, 0.037, 0.0085], line: ['ELECTRONIC  COUNTER', -0.212, 0.0275, 0.0048], // its window is at COUNTER_WINDOW
    knobs: [
      { at: [0.1, 0.018], r: 0.014, kind: 'bar', name: 'TIME BASE', scale: { from: -90, to: 90, marks: ['.1', 1, 10, 100], fine: 0 } }, { at: [0.165, 0.018], r: 0.014, kind: 'bar', name: 'FUNCTION', scale: { from: -60, to: 60, marks: ['F', 'P', 'T'], fine: 0 } },
      { at: [0.1, -0.034], kind: 'jack' }, { at: [0.135, -0.034], kind: 'jack' }, { at: [0.17, -0.034], kind: 'toggle' }, { at: [0.207, -0.034], kind: 'toggle' }, { at: [-0.2, -0.036], kind: 'button' }, { at: [-0.176, -0.036], kind: 'button', on: true },
    ],
  },
  scope: {
    size: [0.27, 0.42], px: [1712, 16, 320, 498], ink: 'pale', name: ['VANTERRE', 0, 0.192, 0.01, 'center'], line: ['OSCILLOGRAPH  TYPE  5-A', 0, 0.181, 0.0052, 'center'],
    knobs: [
      { at: [-0.095, 0.145], r: 0.01, kind: 'skirt', name: 'FOCUS' }, { at: [0.095, 0.145], r: 0.01, kind: 'skirt', name: 'INTENS.' },
      { at: [-0.085, -0.055], r: 0.016, kind: 'skirt', name: 'VERT. GAIN', scale: turn }, { at: [0, -0.055], r: 0.016, kind: 'bar', name: 'SWEEP', scale: { from: -120, to: 120, marks: [10, 100, '1K', '10K', 'EXT'], fine: 0 } }, { at: [0.085, -0.055], r: 0.016, kind: 'skirt', name: 'HOR. GAIN', scale: turn },
      { at: [-0.085, -0.122], r: 0.013, kind: 'skirt', name: 'V. POS' }, { at: [0, -0.122], r: 0.013, kind: 'skirt', name: 'SYNC' }, { at: [0.085, -0.122], r: 0.013, kind: 'skirt', name: 'H. POS' },
      { at: [-0.1, -0.18], kind: 'post', name: 'VERT.' }, { at: [-0.066, -0.18], kind: 'post', name: 'GND' }, { at: [0, -0.18], kind: 'toggle' }, { at: [0.066, -0.18], kind: 'post' }, { at: [0.1, -0.18], kind: 'post', name: 'HOR.' },
    ],
  },
  // The column of controls beside a television's screen
  tuner: {
    size: [0.13, 0.42], px: [672, 848, 200, 646], ink: 'pale', line: ['VHF', 0, 0.195, 0.008, 'center'],
    knobs: [{ at: [0, 0.135], r: 0.034, kind: 'channel', scale: { from: -165, to: 165, marks: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], fine: 0 } }, { at: [0, 0.03], r: 0.034, kind: 'channel', name: 'UHF', scale: { from: -160, to: 160, marks: [14, 20, 30, 40, 50, 60, 70, 83], fine: 4 } }, { at: [-0.03, -0.045], r: 0.009, kind: 'cap', name: 'BRIGHT' }, { at: [0.03, -0.045], r: 0.009, kind: 'cap', name: 'VOLUME' }],
  },
  push: {
    size: [0.1, 0.42], px: [880, 848, 154, 646], ink: 'pale',
    knobs: [...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ at: [-0.018, 0.18 - i * 0.024], kind: 'button', on: i === 3 })), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ at: [0.018, 0.18 - i * 0.024], text: String(i + 1), size: 0.009 })), { at: [0, -0.03], r: 0.011, kind: 'cap', name: 'VOL' }, { at: [0, -0.075], r: 0.011, kind: 'cap', name: 'COLOUR' }],
  },
  strip: {
    size: [0.4, 0.06], px: [1040, 848, 640, 96], ink: 'pale', name: ['OVERLUND', -0.19, 0.012, 0.0085], line: ['MONITOR  14', -0.19, 0.002, 0.005],
    knobs: [...['H HOLD', 'V HOLD', 'BRIGHT', 'CONTR.', 'APERT.'].map((name, i) => ({ at: [-0.09 + i * 0.042, 0.004], r: 0.0095, kind: 'skirt', name, scale: { from: -140, to: 140, marks: ['', '', '', '', '', '', ''], fine: 0 } })), { at: [0.125, 0.004], kind: 'button', on: true }, { at: [0.148, 0.004], kind: 'button' }, { at: [0.18, 0.004], r: 0.006, kind: 'lamp' }],
  },
};
export const COUNTER_WINDOW = { at: [-0.075, -0.003], w: 0.21, h: 0.042 };
// Small plates and stickers: x, y, w, h on the sheet
const PLATES = { aldermoor: ['ALDERMOOR', 0], quillon: ['quillon', 1], morrow: ['Morrow-Pike', 2], overlund: ['OVERLUND', 3], umbral: ['UMBRAL  Colour', 4], vanterre: ['vanterre', 5], solid: ['SOLID STATE', 6], model: ['MODEL  T-1170', 7] };
const STICKERS = 6;

const across = (px) => [px[0] / SIZE, 1 - (px[1] + px[3]) / SIZE, (px[0] + px[2]) / SIZE, 1 - px[1] / SIZE];
const plate = (i) => [1040 + (i % 2) * 264, 960 + Math.floor(i / 2) * 56, 256, 48], sticker = (i) => [1040 + (i % 3) * 232, 1200 + Math.floor(i / 3) * 150, 224, 140];
const DIGITS = [1040, 1520, 64, 96], METER = [1700, 848, 320, 200], BACK = [672, 1510, 352, 240], HOLES = [1700, 1060, 256, 128];
/** Parts of the sheet as [u0, v0, u1, v1] */
export const PRINT = {
  ...Object.fromEntries(Object.entries(PANELS).map(([name, panel]) => [name, across(panel.px)])),
  ...Object.fromEntries(Object.entries(PLATES).map(([name, [, i]]) => [name, across(plate(i))])),
  stickers: Array.from({ length: STICKERS }, (_, i) => across(sticker(i))),
  digits: across([DIGITS[0], DIGITS[1], DIGITS[2] * 10, DIGITS[3]]), meter: across(METER), back: across(BACK), holes: across(HOLES),
};

export function printedSheet(renderer, random) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const texture = new CanvasTexture(canvas);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.premultiplyAlpha = true;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const ready = document.fonts ? Promise.all([500, 600].map((weight) => document.fonts.load(`${weight} 20px Barlow`))) : Promise.resolve();
  ready.catch(() => {}).then(() => { draw(canvas.getContext('2d'), random); texture.needsUpdate = true; });
  return texture;
}

function draw(g, random) {
  const font = (size, weight = 600) => { g.font = `${weight} ${size}px Barlow, "Arial Narrow", Arial, sans-serif`; };
  const write = (text, x, y, size, color, align = 'center', weight) => { font(size, weight); g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, x, y); };

  for (const panel of Object.values(PANELS)) {
    const [px, py, pw, ph] = panel.px, [w, h] = panel.size, unit = pw / w, ink = INK[panel.ink];
    const x = (m) => px + pw / 2 + m * unit, y = (m) => py + ph / 2 - m * unit;
    g.save();
    g.beginPath(); g.rect(px, py, pw, ph); g.clip();
    for (const [i, line] of [panel.name, panel.line].entries()) if (line) write(line[0], x(line[1]), y(line[2]), line[3] * unit, i ? INK.dim : ink, line[4] ?? 'left', i ? 500 : 600);
    for (const { at: [cx, cy], r = 0.008, kind, scale, name, text, size, rings } of panel.knobs) {
      if (text) { write(text, x(cx), y(cy), (size ?? 0.0058) * unit, ink); continue; }
      const edge = r * (kind === 'dial' ? 1.1 : kind === 'skirt' || kind === 'channel' ? 1.42 : 1.3), small = kind !== 'dial', tall = Math.min(0.0125, Math.max(0.0052, r * (small ? 0.3 : 0.1)));
      if (scale) {
        const { from, to, marks, fine } = scale, steps = (marks.length - 1) * (fine + 1);
        g.strokeStyle = ink;
        for (let i = 0; i <= steps; i++) {
          const a = (from + (to - from) * i / steps) * Math.PI / 180, main = i % (fine + 1) === 0, half = fine > 5 && i % ((fine + 1) / 2) === 0;
          const long = r * (small ? (main ? 0.3 : 0.16) : main ? 0.13 : half ? 0.085 : 0.05);
          g.lineWidth = unit * (main ? 0.0009 : 0.0005);
          g.beginPath();
          g.moveTo(x(cx + Math.sin(a) * edge), y(cy + Math.cos(a) * edge));
          g.lineTo(x(cx + Math.sin(a) * (edge + long)), y(cy + Math.cos(a) * (edge + long)));
          g.stroke();
          const out = edge + long + tall * 0.75;
          if (main) write(String(marks[i / (fine + 1)]), x(cx + Math.sin(a) * out), y(cy + Math.cos(a) * out), tall * unit, ink);
        }
        for (let i = 0; i < (rings ?? 1); i++) { // fine circles the scale stands on
          g.lineWidth = unit * 0.0004;
          g.beginPath(); g.arc(x(cx), y(cy), (edge + i * r * 0.2) * unit, (from - 90) * Math.PI / 180, (to - 90) * Math.PI / 180); g.stroke();
        }
      }
      if (name) write(name, x(cx), y(cy - edge - (scale ? tall * 2 : 0) - 0.007), Math.max(0.0055, tall * 0.8) * unit, ink);
    }
    // Fingers and cloths have been over it for years
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 26; i++) {
      const cx = px + random() * pw, cy = py + random() * ph, r = (0.01 + 0.05 * random() ** 2) * unit, fade = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      fade.addColorStop(0, `rgba(0, 0, 0, ${0.15 + 0.5 * random()})`);
      fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = fade;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    for (let i = 0; i < 30; i++) { // scratches
      const cx = px + random() * pw, cy = py + random() * ph, a = random() * 6.3, long = (0.005 + 0.04 * random()) * unit;
      g.lineWidth = 0.6 + random();
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * long, cy + Math.sin(a) * long); g.stroke();
    }
    g.restore();
  }

  for (const [text, i] of Object.values(PLATES)) {
    const [px, py, pw, ph] = plate(i);
    write(text, px + pw / 2, py + ph / 2 + 1, i % 3 === 2 ? 34 : 28, INK.pale, 'center', i % 2 ? 500 : 600);
  }
  // Stickers and tape: paper, so they cover what is under them
  const paper = (i, color, lean = 0) => {
    const [px, py, pw, ph] = sticker(i);
    g.save();
    g.translate(px + pw / 2, py + ph / 2); g.rotate(lean);
    g.fillStyle = color; g.fillRect(-pw / 2 + 8, -ph / 2 + 10, pw - 16, ph - 20);
    return () => g.restore();
  };
  const lines = (rows, color = '#2a2a28') => rows.forEach(([text, y, size, weight]) => write(text, 0, y, size, color, 'center', weight ?? 500));
  const stamped = [
    ['#b9b49c', [['CALIBRATED', -34, 24, 600], ['DATE  14 / 3 / 71', -4, 18], ['BY  K.H.   DUE  9 / 71', 22, 18]]],
    ['#8d9a8c', [['PROPERTY OF', -32, 18], ['STATION 4', -4, 32, 600], ['No. 0117', 30, 20]]],
    ['#c4bfa9', [['do not', -20, 40], ['switch off', 22, 40]]],
    ['#a2522f', [['CAUTION', -26, 32, 600], ['400 VOLTS INSIDE', 6, 19], ['LEAVE IT CLOSED', 30, 19]]],
    ['#bdb8a4', [['CH. 3', -8, 56, 600], ['listening', 36, 22]]],
    ['#aba894', [['REJECTED', -20, 34, 600], ['picture remains', 14, 22], ['after power off', 38, 22]]],
  ];
  stamped.forEach(([color, rows], i) => { const done = paper(i, color, (random() - 0.5) * 0.05); lines(rows); done(); });

  // Digits for the counters and for the screens' numbers: light on nothing
  for (let i = 0; i < 10; i++) write(String(i), DIGITS[0] + (i + 0.5) * DIGITS[2], DIGITS[1] + DIGITS[3] / 2 + 4, 92, '#fff', 'center', 500);
  { // The meter's scale, dark on light: the light comes from behind it
    const [px, py, pw, ph] = METER, cx = px + pw / 2, cy = py + ph * 1.12;
    g.save();
    g.beginPath(); g.rect(px, py, pw, ph); g.clip();
    g.strokeStyle = INK.dark;
    for (const [radius, marks, fine, size, long] of [[ph * 0.86, [-20, -10, -7, -5, -3, -1, 0, 1, 2, 3], 0, 19, 13], [ph * 0.68, [0, 20, 40, 60, 80, 100], 4, 15, 9]]) {
      const steps = (marks.length - 1) * (fine + 1);
      for (let i = 0; i <= steps; i++) {
        const a = -0.78 + 1.56 * (i / steps), main = i % (fine + 1) === 0, l = main ? long : long * 0.5;
        g.strokeStyle = radius > ph * 0.8 && i / steps > 0.62 ? INK.red : INK.dark;
        g.lineWidth = main ? 2.4 : 1.2;
        g.beginPath(); g.moveTo(cx + Math.sin(a) * radius, cy - Math.cos(a) * radius); g.lineTo(cx + Math.sin(a) * (radius + l), cy - Math.cos(a) * (radius + l)); g.stroke();
        if (main) write(String(marks[i / (fine + 1)]), cx + Math.sin(a) * (radius + l + size * 0.6), cy - Math.cos(a) * (radius + l + size * 0.6), size, g.strokeStyle);
      }
      g.lineWidth = 1.4; g.strokeStyle = INK.dark;
      g.beginPath(); g.arc(cx, cy, radius, -0.78 - Math.PI / 2, 0.78 - Math.PI / 2); g.stroke();
    }
    write('DB', px + 26, py + ph - 24, 20, INK.dark); write('UMBRAL', cx, py + ph - 16, 15, INK.dark);
    g.restore();
  }
  { // The plate on a set's back
    const [px, py, pw, ph] = BACK;
    write('ALDERMOOR ELECTRIC', px + pw / 2, py + 28, 24, INK.pale);
    ['TELEVISION RECEIVER', 'MODEL T-1170    SERIAL 004417', '230 V~  50 HZ  160 W', 'DANGER: HIGH VOLTAGE REMAINS', 'AFTER THE SET IS SWITCHED OFF'].forEach((text, i) => write(text, px + pw / 2, py + 64 + i * 30, 19, i > 2 ? '#b5604a' : INK.dim, 'center', 500));
    g.strokeStyle = INK.dim; g.lineWidth = 2; g.strokeRect(px + 6, py + 8, pw - 12, ph - 16);
  }
  { // Holes punched in rows, over a loudspeaker
    const [px, py, pw, ph] = HOLES;
    g.fillStyle = '#050505';
    for (let j = 0; j < 12; j++) for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(px + (i + (j % 2 ? 0.75 : 0.25)) * pw / 24, py + (j + 0.5) * ph / 12, 3.1, 0, 7); g.fill(); }
  }
}
