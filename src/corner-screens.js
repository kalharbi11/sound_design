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
  1: ['bars', 'cool', 0.8],              // dark set lying on its side
  2: ['nature.mp4 3', 'cool'],           // small red set on top of it
  // The trolley
  3: ['nature.mp4 1', 'green'],          // steel monitor
  4: ['trace', 'phosphor'],              // round tube
  5: ['meter', 'warm'],
  // Left of the tower
  6: ['static', 'cool', 0.9],            // wooden set
  7: ['nature.mp4 4', 'green'],          // big dark set
  8: ['off'],                            // yellowed computer monitor
  9: ['nature.mp4 2', 'cool'],           // the smallest one
  // The tower, from the floor up
  10: ['nature.mp4 2', 'green', 1.1],    // the wooden cabinet
  11: ['static', 'green'],
  12: ['glow', 'cool', 1.1],
  13: ['nature.mp4 1', 'cool'],
  14: ['off'],
  15: ['bars', 'lilac', 0.8],
  16: ['static', 'cool', 0.8],           // the one with the aerial
  // Right of the tower
  17: ['trace', 'phosphor'],             // round tube
  18: ['nature.mp4 3', 'lilac', 1.1],
  19: ['static', 'cool', 0.8],
  20: ['glow', 'green', 0.7],
  21: ['count', 'amber'],
  // The rack
  22: ['count', 'amber'],
  23: ['off'],
  // The right end, along the back wall
  24: ['static', 'green', 0.7],          // the second wooden cabinet
  25: ['nature.mp4 4', 'cool'],
  26: ['meter', 'warm'],
  // In front, on the floor
  27: ['glow', 'lilac', 0.8],            // wooden set on its back, facing the ceiling
  28: ['count', 'amber'],
  29: ['bars', 'green', 0.9],
  30: ['static', 'cool', 0.8],           // turned to the wall
};
// Videos that hold several pictures side by side: [across, down]. They are counted from the top left.
export const GRIDS = { 'nature.mp4': [2, 2] };
