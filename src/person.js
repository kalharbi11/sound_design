import { Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { playerController } from 'three-player-controller';
import { FootIK } from 'three-player-controller/foot-ik';
import { person } from './design.js';

// Bone names of the Quaternius universal rig. A character on another rig needs its own names here.
const leg = (side) => ({ upper: `thigh_${side}`, lower: `calf_${side}`, foot: `foot_${side}`, toe: `ball_${side}` });
const skeleton = { hips: 'pelvis', legs: { left: leg('l'), right: leg('r') } };

export async function buildPerson({ scene, camera, controls, solid, start }) {
  const gltf = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + person.file);
  const { clips } = person;
  const player = new playerController();
  await player.init({
    scene, camera, controls,
    manageCamera: false, // main.js puts the camera at the eyes
    bindKeyboardEvents: false, // switched on when the visitor enters
    colliders: [{ motion: 'static', shape: { kind: 'mesh', source: solid } }],
    initPos: new Vector3(start.x, 0.1, start.z),
    mobileControls: { joystick: true, jump: false, fly: false, view: false, vehicle: false },
    keyMap: { toggleView: null, toggleFly: null, toggleVehicle: null },
    playerModelConfig: {
      model: gltf.scene,
      animations: gltf.animations,
      scale: person.scale,
      idleAnim: clips.idle, walkAnim: clips.walk, runAnim: clips.run, jumpAnim: clips.jump,
      speed: person.walkSpeed, runSpeed: person.runSpeed,
      acceleration: 10, deceleration: 12,
      rotateY: Math.PI,
    },
  });
  player.use(new FootIK({
    skeleton, soleHalfWidth: 7, soleToeExtend: 7, soleSkinThickness: 1.6,
    plantedHeightSpeed: 200, penetrationLiftSpeed: 200, predictivePlacement: true, straightPoleEnabled: true,
  }));
  player.playerModel.visible = false; // you are looking out of their eyes
  player.playerModel.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;
    const tint = person.tint[o.material.name];
    if (tint !== undefined) o.material.color.set(tint);
  });
  return player;
}
