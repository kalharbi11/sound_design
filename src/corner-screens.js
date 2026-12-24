// WHAT THE SCREENS IN THE CORNER SHOW. This is the list to change; docs/SCREENS.md explains it with a picture.
// To see every screen's number in the gallery, open it with ?screens at the end of the address.
//
//   number: ['what', 'tint', brightness]      tint and brightness can be left out
//
// what    'static'   snow, no signal            'bars'     slow rolling bands          'glow'   on, but empty: bright and uneven
//         'trace'    a thin moving line         'off'      dark glass                  'count'  figures    'meter'  a needle
//         'name.mp4'         a video in public/corner/videos/ (a .jpg or .png works too)
//         'name.mp4 2'       the 2nd picture of a video that holds several side by side (GRIDS below)
//         'name.mp4 spread'  one picture over every screen that has this same text
// tint    'cool' 'green' 'lilac' 'warm' 'amber' 'phosphor'     brightness   1 is normal, 0.5 half
export const SCREENS = {
  // The left end, along the left wall
  1: ['bars', 'cool', 0.8],              // big dark set lying on its side
  2: ['nature.mp4 3', 'cool'],           // wooden cabinet
  3: ['off'],                            // small red set, fallen off it
  4: ['glow', 'cool', 0.8],              // turned away, so it only lights the wall
  // The trolley
  5: ['nature.mp4 1', 'green'],          // steel monitor
  6: ['trace', 'phosphor'],              // round tube
  7: ['meter', 'warm'],
  // Left of the corner
  8: ['static', 'cool', 0.9],            // wooden set
  9: ['nature.mp4 4', 'green'],          // big dark set
  // The heap in the corner, from the floor up
  10: ['nature.mp4 2', 'green'],         // wooden cabinet
  11: ['nature.mp4 3', 'lilac', 1.1],
  12: ['nature.mp4 1', 'cool'],          // wooden set, across the gap
  13: ['off'],
  14: ['glow', 'cool', 0.6],
  15: ['bars', 'lilac', 0.8],
  16: ['glow', 'green', 0.6],
  17: ['static', 'cool', 0.8],           // the one with the aerial
  // Right of the corner
  18: ['trace', 'phosphor'],             // round tube
  19: ['static', 'green', 0.9],
  20: ['static', 'cool', 0.8],           // the one that leans
  // The rack
  21: ['count', 'amber'],
  22: ['bars', 'cool', 0.7],             // turned away
  23: ['glow', 'green', 0.7],
  24: ['count', 'amber'],
  // The right end, on the floor
  25: ['glow', 'lilac', 0.8],            // wooden set on its back, facing the ceiling
  26: ['meter', 'warm'],
  // In front, on the floor
  27: ['count', 'amber'],
  28: ['bars', 'green', 0.9],
  29: ['static', 'cool', 0.8],           // turned to the wall
  30: ['nature.mp4 4', 'cool'],          // on its side
  31: ['nature.mp4 2', 'cool'],          // the smallest one, all by itself
};
// Videos that hold several pictures side by side: [across, down]. They are counted from the top left.
export const GRIDS = { 'nature.mp4': [2, 2] };
