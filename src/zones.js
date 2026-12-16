// Where the person is relative to the work. Contract with the sound code: docs/SOUND-HOOK.md.
// Distances are metres along the floor from the person to the front of the work.
export const zones = [
  { id: 'near', within: 2.5 },
  { id: 'middle', within: 6 },
  { id: 'far', within: Infinity },
];
const full = 1; // nearness is 1 at this distance or closer
const none = 10; // and 0 from here on
const margin = 0.3; // a zone is left only this far past its edge, so it can't flicker

export const gallery = new EventTarget();
gallery.state = { x: 0, z: 0, distance: Infinity, nearness: 0, zone: 'far', moving: false, entered: false };

const say = (type) => gallery.dispatchEvent(new CustomEvent(type, { detail: gallery.state }));

export function enterGallery() {
  if (gallery.state.entered) return;
  gallery.state.entered = true;
  say('enter');
  say('zone');
}

export function updateZones(x, z, distance, moving) {
  const s = gallery.state;
  Object.assign(s, { x, z, distance, moving, nearness: Math.min(1, Math.max(0, (none - distance) / (none - full))) });
  const current = zones.findIndex((zone) => zone.id === s.zone);
  let next = zones.findIndex((zone) => distance <= zone.within);
  if (next > current && distance <= zones[current].within + margin) next = current;
  if (next !== current) {
    s.zone = zones[next].id;
    if (s.entered) say('zone');
  }
}
