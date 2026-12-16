// Everything about how the gallery LOOKS. A design session should mostly change this file,
// design/ and public/. Units are metres; the person is about 1.8 m tall.
// x = left/right, y = up, z = towards the viewer. The artwork wall is at the back (-z).

export const room = {
  width: 18,
  depth: 13,
  wallHeight: 4,
  frontWallHeight: 0.25, // the wall nearest the camera is cut low so it never hides the person
  wallThickness: 0.25,
  wallColor: 0xf3f1ec,
  floorColor: 0xb9b5ad,
  background: 0xe9e7e2, // what you see outside the room
};

// The work on show. kind: 'placeholder' | 'stl' | 'glb' | 'image'.
// For the last three, put the file in public/exhibit/ and set file: 'exhibit/name.stl' (or .glb, .png, .jpg).
export const exhibit = {
  kind: 'placeholder',
  file: '',
  height: 2, // the file is scaled to this height
  bottom: 0.9, // height of its lower edge above the floor
  x: 0, // along the back wall; it is pushed against the wall automatically
  rotateY: 0, // degrees
  zUp: true, // STL only: most CAD and 3D-print files have z pointing up
  color: 0x2b2d31, // STL and placeholder (STL files carry no colour)
  roughness: 0.45,
  metalness: 0.3,
};

// A low step in front of the work. Set to null to remove it.
export const step = { width: 6, depth: 2.2, height: 0.16, color: 0xa9a59c };

export const person = {
  file: 'models/person.glb',
  scale: 0.01,
  start: { x: 0, z: 4.5 },
  walkSpeed: 130, // cm per second
  runSpeed: 330,
  // Clip names inside the file. Quaternius characters share this rig and these names.
  clips: { idle: 'Idle_Loop', walk: 'Walk_Loop', run: 'Jog_Fwd_Loop', jump: ['Jump_Start', 'Jump_Loop', 'Jump_Land'] },
  tint: { M_Main: 0x3d5a80, M_Joints: 0x1f2a36 }, // material name -> colour; {} keeps the file's own colours
};

// The bird's-eye camera. It sits at person + (x, y, z) and eases from `far` to `near` close to the work.
// `ahead` aims it that many metres past the person, so the work stays in view.
export const view = {
  fov: 38,
  far: { x: 0, y: 13, z: 10, ahead: 2.5 },
  near: { x: 0, y: 7, z: 6.5, ahead: 0 },
  follow: 4, // larger = follows more tightly
};

export const light = {
  sky: 0xffffff,
  ground: 0xcfcac0,
  ambient: 1.7,
  key: 1.9,
  keyFrom: { x: 5, y: 12, z: 7 },
  spot: 60, // on the work
};
