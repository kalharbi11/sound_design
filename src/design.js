// Shared settings. How the space itself looks is in src/space.js.
// Units are metres. x = left/right, y = up, z = towards the start. The artwork wall is at the back (-z).

// The work on show. kind: 'none' | 'placeholder' | 'stl' | 'glb' | 'image'.
// 'none' leaves its place empty. The zones don't depend on it: they are around a corner (src/zones.js).
// For the last three, put the file in public/exhibit/ and set file: 'exhibit/name.stl' (or .glb, .png, .jpg).
export const exhibit = {
  kind: 'none',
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

export const person = {
  file: 'models/person.glb',
  scale: 0.01,
  walkSpeed: 330, // cm per second
  runSpeed: 330, // with Shift, and with a phone's stick pushed all the way
  // Clip names inside the file. Quaternius characters share this rig and these names.
  clips: { idle: 'Idle_Loop', walk: 'Walk_Loop', run: 'Jog_Fwd_Loop', jump: ['Jump_Start', 'Jump_Loop', 'Jump_Land'] },
  tint: { M_Main: 0x3d5a80, M_Joints: 0x1f2a36 }, // material name -> colour; {} keeps the file's own colours
};

// The visitor's own eyes.
export const view = {
  lens: 29, // focal length in mm on a full-frame camera: higher is tighter
  eyeHeight: 1.65,
  startPitch: 5, // degrees; above 0 looks up a little
  maxPitch: 80,
  mouseSpeed: 0.0018, // radians per pixel while the mouse is captured
  dragSpeed: 0.004, // and when dragging
};
