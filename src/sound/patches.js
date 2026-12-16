// The patches the gallery can play. Each is a patch file saved from Wirescape Shop, in public/sound/patches/.
// All of them load when the visitor clicks Enter, so changing patch later is instant. The first one starts playing.
export const patches = {
  'hollow-chapel': 'hollow-chapel.json',
  'breathing-walls': 'breathing-walls.json',
};

export const volume = 0.8; // 0 to 1
export const glide = 0.2; // seconds a knob takes to reach a new value, unless set() says otherwise
export const fade = 2; // seconds to crossfade between patches
