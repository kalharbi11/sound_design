// Where everything in the corner stands. The things themselves are in src/corner-sets.js.
// at: the middle of each, in metres from the corner: along the back wall, up, along the left wall.
// turn: degrees around y (0 faces away from the back wall, 90 away from the left wall), then x, then z.
// They were dropped onto each other once in a physics simulation and stand where they came to rest, so move whole stacks.
// The number is the screen's in src/corner-screens.js. plain: its back faces a wall, so it has no slots there.
// name: for the leads between them, src/corner-leads.js.
export const PILE = [
  // the left end, along the left wall
  { set: 'plastic', at: [0.49, 0.387, 4.658], turn: [76.1, 0, 90] }, // 1
  { set: 'console', plain: true, at: [0.391, 0.479, 3.644], turn: [82.28, -0.01, 0.01] }, // 2
  { set: 'portable', paint: 'red', at: [1.009, 0.227, 3.62], turn: [58.07, 0, -90] }, // 3
  { set: 'computer', at: [0.348, 1.187, 3.535], turn: [151.36, -1.55, -4.81] }, // 4
  // on the trolley
  { set: 'trolley', at: [0.464, 0.371, 2.703], turn: [86.83, 0.2, 0.18] },
  { set: 'studio', plain: true, at: [0.418, 0.98, 2.551], turn: [73.38, 0.17, 0.49] }, // 5
  { set: 'filter', name: 'left filter', at: [0.423, 1.303, 2.549], turn: [84.93, -0.01, 0.56] },
  { set: 'scope', name: 'left scope', at: [0.432, 1.621, 2.612], turn: [56.26, 0.32, 0.52] }, // 6
  { set: 'meter', name: 'left meter', at: [0.448, 0.889, 2.968], turn: [60.2, 0.38, 0.4] }, // 7
  // left of the corner
  { set: 'crate', at: [0.427, 0.208, 1.852], turn: [83.1, 0.07, -0.07] },
  { set: 'table', plain: true, at: [0.48, 0.703, 1.838], turn: [71.05, 0.25, -0.08] }, // 8
  { set: 'plastic', plain: true, at: [0.484, 1.316, 1.886], turn: [82.95, 1.56, 1.89] }, // 9
  { set: 'osc', name: 'left osc', at: [0.441, 1.792, 2.114], turn: [71.09, 1.91, 1.53] },
  // the heap in the corner
  { set: 'console', plain: true, at: [1.103, 0.479, 1.035], turn: [38.17, 0, 0] }, // 10
  { set: 'plastic', plain: true, at: [1.206, 1.266, 0.904], turn: [34.17, -0.08, -0.02] }, // 11
  { set: 'table', plain: true, at: [0.747, 1.906, 1.392], turn: [63.97, -0.55, -6.43] }, // 12
  { set: 'cube', plain: true, at: [1.305, 1.898, 0.642], turn: [27, -6.35, 1.69] }, // 13
  { set: 'plastic', plain: true, at: [0.648, 2.476, 0.872], turn: [59.16, -22.73, -1.06] }, // 14
  { set: 'studio', plain: true, at: [0.608, 3.006, 0.661], turn: [14.71, -17.32, 14.81] }, // 15
  { set: 'computer', at: [0.484, 3.421, 0.49], turn: [94.29, -18.13, -16.88] }, // 16
  { set: 'portable', aerial: true, at: [0.316, 3.773, 0.437], turn: [52.02, -23.39, -0.18] }, // 17
  // cases in the holes behind
  { set: 'case', plain: true, at: [0.334, 0.388, 1.223], turn: [41.43, -4.02, -0.01] },
  { set: 'case', paint: 'green', at: [0.312, 1.145, 1.192], turn: [38.22, -4.03, 0.22] },
  { set: 'case', at: [3.427, 0.379, 0.272], turn: [9.01, 0, 0] },
  // right of the corner
  { set: 'crate', at: [2.031, 0.209, 0.454], turn: [1.31, -0.01, 0.01] },
  { set: 'beat', name: 'beat', plain: true, at: [1.862, 0.705, 0.444], turn: [16.26, -0.05, 0.01] },
  { set: 'scope', name: 'scope', at: [2.296, 0.652, 0.445], turn: [24.18, 0.15, -0.23] }, // 18
  { set: 'table', plain: true, at: [1.965, 1.288, 0.464], turn: [12.62, 1.51, -1.76] }, // 19
  { set: 'studio', at: [1.938, 1.857, 0.515], turn: [31.15, 2, 9.17] }, // 20
  // the rack and what is on it
  { set: 'rack', name: 'rack', at: [2.852, 0.659, 0.435], turn: [9.1, 0, 0] }, // 21
  { set: 'cube', at: [2.817, 1.636, 0.464], turn: [-63.18, 2.52, 0.4] }, // 22
  { set: 'osc', name: 'top osc', at: [2.72, 2.114, 0.499], turn: [0.36, 0.71, 2.42] },
  { set: 'computer', at: [2.78, 2.499, 0.513], turn: [49.18, -1.4, 2.03] }, // 23
  { set: 'counter', at: [2.768, 2.785, 0.495], turn: [22.63, 1.08, 0.24] }, // 24
  // the right end, on the floor
  { set: 'table', at: [3.714, 0.247, 0.719], turn: [14.12, -90, 0] }, // 25
  { set: 'meter', at: [3.237, 0.149, 1.041], turn: [26.43, -0.12, 0.04] }, // 26
  // in front, on the floor
  { set: 'strip', name: 'strip', at: [1.407, 0.019, 1.733], turn: [34.94, 0, 0] },
  { set: 'noise', name: 'low noise', at: [1.52, 0.085, 2.359], turn: [47.04, 0.01, 0.01] },
  { set: 'counter', name: 'low counter', at: [1.555, 0.234, 2.396], turn: [67.86, -0.08, -0.01] }, // 27
  { set: 'computer', at: [1.495, 0.526, 2.375], turn: [33.53, -4.34, -1.52] }, // 28
  { set: 'portable', name: 'turned', at: [2.517, 0.179, 1.49], turn: [-156.47, 0, 0.01] }, // 29
  { set: 'cube', at: [2.031, 0.307, 1.899], turn: [76.84, 0, -90] }, // 30
  { set: 'tiny', at: [1.01, 0.109, 2.991], turn: [30.11, 0, 0] }, // 31
];
