// The three rooms and what hangs in them. How to add a work: docs/ROOMS.md.
// left, front and right are the walls as you walk in from the hall. A wall can be left out.
// A work: { id, title, line }. Its page is public/works/<id>/index.html and its picture cover.webp beside it.
// For a page on another site add url.
export const rooms = [
  {
    name: 'Throat',
    text: 'Placeholder. A few lines about this room go here.',
    left: { id: 'chant', title: 'Chant', line: 'Rows of synthesized singers' },
    front: { id: 'guttur', title: 'GUTTUR', line: 'Instrument of throats' },
    right: { id: 'throat', title: 'Throat', line: 'An instrument built from the anatomy of the voice' },
  },
  {
    name: 'Room and Field',
    text: 'Placeholder. A few lines about this room go here.',
    left: { id: 'field-and-agent', title: 'Field and Agent', line: 'A dark scene of pads and a low chant' },
    right: { id: 'sound-perception', title: 'Sound Perception in Space', line: 'A review of how sound is perceived in a room' },
  },
  {
    name: 'Sound Design',
    text: 'Placeholder. A few lines about this room go here.',
    left: { id: 'daha', title: 'Daha', line: 'A chant instrument of eight throats' },
    front: { id: 'wirescape', title: 'Wirescape', line: 'A modular synth in your browser', url: 'https://kalharbi11.github.io/wirescape-lab/' },
    right: { id: 'conjunctions', title: 'Conjunctions', line: 'A voice and a warm pad joined into one sound' },
  },
];

const base = import.meta.env.BASE_URL + 'works/';
export const pageOf = (work) => work.url ?? `${base}${work.id}/index.html`;
export const coverOf = (work) => `${base}${work.id}/cover.webp`;
