// The patches the gallery can play. Each is a patch file saved from Wirescape Shop, in public/sound/patches/.
// All of them load when the visitor clicks Enter, so changing patch later is instant. The first one starts playing.
// `score` gives a patch its notes and macros for each zone; `macros` is the id of the Macros module it moves.
import zones from '../../sequencer/zones.json';

export const patches = {
  'zone-music': { file: 'zone-music.json', score: zones, macros: 103 }, // the file is made by make-patch.mjs
};

export const volume = 0.8; // 0 to 1
export const glide = 0.2; // seconds a knob takes to reach a new value, unless set() says otherwise
export const fade = 2; // seconds to crossfade between patches
