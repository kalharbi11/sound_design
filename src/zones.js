// Which zone of the hall the person is in. Contract with the sound code: docs/SOUND-HOOK.md.
// The zones are quarter circles around the hall's far left corner, where the back wall meets the left wall.
// Distances are metres along the floor from the person to that corner. The owner's plan is in docs/ZONE-MUSIC.md.
export const zones = [
  { id: 'near', within: 8 }, // zone 3 on the plan
  { id: 'middle', within: 14 }, // zone 2
  { id: 'far', within: Infinity }, // zone 1: the rest of the hall and the small rooms
];
const full = 2; // nearness is 1 at this distance or closer
const none = 20; // and 0 from here on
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

/** corner: { x, z }, where the zones are centred */
export function updateZones(x, z, corner, moving) {
  const distance = Math.hypot(x - corner.x, z - corner.z);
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
