// Where everything in the corner stands. The things themselves are in src/corner-sets.js.
// at: the middle of each, in metres from the corner: along the back wall, up, along the left wall.
// turn: degrees around y (0 faces away from the back wall, 90 away from the left wall), then x, then z.
// They were dropped onto each other once in a physics simulation and stand where they came to rest, so move whole stacks.
// The number is the screen's in src/corner-screens.js. plain: its back faces a wall, so it has no slots there.
// name: for the leads between them, src/corner-leads.js.
export const PILE = [
  // the left end
  { set: 'plastic', at: [0.52, 0.387, 4.055], turn: [64.67, 0, 90] }, // 1
  { set: 'portable', at: [0.488, 0.953, 4.037], turn: [46.43, 0, 0], paint: 'red' }, // 2
  // on the trolley, by the left wall
  { set: 'trolley', at: [0.47, 0.369, 3.009], turn: [84.31, 0, 0] },
  { set: 'studio', at: [0.411, 0.986, 2.784], turn: [68.51, -2.71, 0.84], plain: true }, // 3
  { set: 'filter', at: [0.438, 1.31, 2.792], turn: [82.17, -2.87, 0.18], name: 'left filter' },
  { set: 'scope', at: [0.403, 1.627, 2.807], turn: [60.56, -2.61, 1.22], name: 'left scope' }, // 4
  { set: 'meter', at: [0.458, 0.887, 3.258], turn: [60.55, -0.01, 0], name: 'left meter' }, // 5
  // left of the corner
  { set: 'crate', at: [0.447, 0.209, 2.056], turn: [81.54, 0, -0.02] },
  { set: 'table', at: [0.46, 0.705, 2.012], turn: [69.41, -0.04, -0.24], plain: true }, // 6
  { set: 'plastic', at: [0.49, 1.314, 1.857], turn: [78.63, 0.26, -3.09], plain: true }, // 7
  { set: 'osc', at: [0.586, 1.795, 1.868], turn: [60.69, -0.79, -3.02], name: 'left osc' },
  { set: 'computer', at: [0.525, 2.185, 1.796], turn: [78.78, -5.71, -4.88] }, // 8
  { set: 'tiny', at: [0.525, 2.502, 1.778], turn: [53.87, -7.23, -2.04] }, // 9
  // the tower in the corner
  { set: 'console', at: [1.063, 0.479, 1.045], turn: [42.7, -0.01, 0], plain: true }, // 10
  { set: 'plastic', at: [1.026, 1.272, 0.991], turn: [54.89, -0.83, 1.47], plain: true }, // 11
  { set: 'table', at: [0.966, 1.867, 1.044], turn: [31.29, -0.34, 1.68], plain: true }, // 12
  { set: 'cube', at: [0.98, 2.479, 1.017], turn: [55.37, -4.18, 1.69], plain: true }, // 13
  { set: 'studio', at: [0.92, 3.04, 1.008], turn: [37.38, -0.81, 4.39], plain: true }, // 14
  { set: 'computer', at: [0.872, 3.494, 0.998], turn: [57.29, -2.43, 6.02] }, // 15
  { set: 'portable', at: [0.846, 3.877, 1.068], turn: [35.97, -0.02, 6.5], aerial: true }, // 16
  // right of the corner
  { set: 'crate', at: [2.098, 0.209, 0.429], turn: [8.79, 0.01, 0.02] },
  { set: 'beat', at: [1.861, 0.705, 0.463], turn: [21.39, 0.22, 0.06], name: 'beat', plain: true },
  { set: 'scope', at: [2.283, 0.651, 0.483], turn: [21.8, 0.02, 0.01], name: 'scope' }, // 17
  { set: 'plastic', at: [2.019, 1.301, 0.519], turn: [22.25, 0.43, 0], plain: true }, // 18
  { set: 'studio', at: [1.915, 1.866, 0.538], turn: [36.36, 4.38, -0.04] }, // 19
  { set: 'computer', at: [1.918, 2.31, 0.595], turn: [11.41, 3.94, -1.88] }, // 20
  { set: 'counter', at: [1.927, 2.586, 0.605], turn: [27.68, 4.3, -0.69] }, // 21
  // on the rack
  { set: 'rack', at: [2.98, 0.659, 0.449], turn: [13.23, 0, 0], name: 'rack' }, // 22
  { set: 'cube', at: [2.932, 1.627, 0.507], turn: [30.59, -0.03, -0.02] }, // 23
  { set: 'osc', at: [2.911, 2.109, 0.52], turn: [3.21, -0.04, -0.01], name: 'top osc' },
  // the right end
  { set: 'console', at: [4.004, 0.479, 0.534], turn: [21.65, 0, 0], plain: true }, // 24
  { set: 'table', at: [3.851, 1.253, 0.523], turn: [35.2, -0.22, 1.04] }, // 25
  { set: 'meter', at: [3.79, 1.689, 0.595], turn: [9.88, 0.24, 1.03] }, // 26
  // in front, on the floor
  { set: 'strip', at: [1.42, 0.02, 1.72], turn: [38, 0, 0], name: 'strip' },
  { set: 'table', at: [2.186, 0.247, 1.616], turn: [23.82, -90, 0] }, // 27
  { set: 'noise', at: [1.494, 0.085, 2.404], turn: [52.95, 0, 0.01], name: 'low noise' },
  { set: 'counter', at: [1.5, 0.234, 2.429], turn: [62.82, -0.06, 0.03], name: 'low counter' }, // 28
  { set: 'computer', at: [1.463, 0.509, 2.431], turn: [33.58, -0.08, 0.21] }, // 29
  { set: 'portable', at: [3.094, 0.179, 1.417], turn: [-157.14, 0, 0], name: 'turned' }, // 30
];
