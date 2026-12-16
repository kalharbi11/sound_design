import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, Timer, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { view } from './design.js';
import { buildExhibit } from './exhibit.js';
import { lookAround } from './look-around.js';
import { buildSwitcher, loadLook } from './looks/index.js';
import { buildPerson } from './person.js';
import { buildSolid } from './room.js';
import { enterGallery, gallery, updateZones } from './zones.js';
import './sound/index.js';

const $ = (id) => document.getElementById(id);
const debug = new URLSearchParams(location.search).has('debug');
const enter = $('enter');

const fov = (2 * Math.atan(12 / view.lens) * 180) / Math.PI; // a full frame is 24 mm high

async function start() {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  $('view').append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 0.1, 200);
  let sharpness = Math.min(devicePixelRatio, 1.5);
  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    // See a little more on tall phone screens.
    camera.fov = camera.aspect < 1 ? fov + 14 : fov;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(sharpness);
    renderer.setSize(innerWidth, innerHeight);
  };
  addEventListener('resize', resize);
  resize();

  const look = await loadLook();
  renderer.toneMappingExposure = look.exposure ?? 1;
  const { solid, backWall } = buildSolid(look.room, look.blocks);
  const animate = await look.build({ scene, renderer, camera });
  const work = await buildExhibit(scene, solid, backWall);
  solid.updateMatrixWorld(true);

  // The controller expects a controls object; ours never takes input.
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = false;

  // Walking follows the camera, so place it before the person is created.
  const head = lookAround(camera, renderer.domElement);
  camera.position.set(look.start.x, view.eyeHeight, look.start.z);
  head.apply();
  const player = await buildPerson({ scene, camera, controls, solid, start: look.start });

  const at = new Vector3();
  const last = new Vector3();
  const locate = () => {
    player.playerModel.getWorldPosition(at);
    const dx = Math.max(work.min.x - at.x, 0, at.x - work.max.x);
    return Math.hypot(dx, Math.max(at.z - work.max.z, 0));
  };
  locate();
  last.copy(at);
  let eyes = at.y;

  const timer = new Timer();
  let frames = 0, since = 0, fps = 0;
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.1);
    player.update(dt);
    const distance = locate();
    updateZones(at.x, at.z, distance, at.distanceTo(last) > 0.2 * dt);
    last.copy(at);

    eyes += (at.y - eyes) * (1 - Math.exp(-12 * dt));
    camera.position.set(at.x, eyes + view.eyeHeight, at.z);
    head.apply();
    animate?.(timer.getElapsed(), dt);
    renderer.render(scene, camera);

    frames++;
    since += timer.getDelta();
    if (since >= 2) {
      fps = frames / since;
      frames = since = 0;
      // Slow graphics: draw fewer pixels rather than fewer frames.
      if (fps < 40 && sharpness > 0.6 && !document.hidden) { sharpness = Math.max(0.6, sharpness * 0.8); resize(); }
    }
    if (debug) {
      const s = gallery.state;
      $('debug').hidden = false;
      $('debug').textContent = `zone      ${s.zone}\ndistance  ${s.distance.toFixed(2)} m\nnearness  ${s.nearness.toFixed(2)}\nposition  ${s.x.toFixed(1)}, ${s.z.toFixed(1)}\nmoving    ${s.moving}\nfps       ${fps.toFixed(0)}\ndraws     ${renderer.info.render.calls}`;
    }
  });

  buildSwitcher();
  enter.disabled = false;
  enter.textContent = 'Enter';
  enter.addEventListener('click', () => {
    $('intro').classList.add('gone');
    enter.blur();
    player.setBindKeyboardEvents(true);
    if (matchMedia('(pointer: fine)').matches) head.capture();
    enterGallery();
  }, { once: true });
  window.gallery = gallery; // handy in the browser console
}

start().catch((error) => {
  console.error(error);
  enter.textContent = 'Could not load the gallery';
});
