import { ACESFilmicToneMapping, MathUtils, PCFShadowMap, PerspectiveCamera, Scene, Timer, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { view } from './design.js';
import { buildExhibit } from './exhibit.js';
import { buildPerson } from './person.js';
import { buildRoom, lightWork } from './room.js';
import { enterGallery, gallery, updateZones } from './zones.js';
import './sound/index.js';

const $ = (id) => document.getElementById(id);
const debug = new URLSearchParams(location.search).has('debug');
const enter = $('enter');

async function start() {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  $('view').append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(view.fov, 1, 0.1, 100);
  let sharpness = Math.min(devicePixelRatio, 1.5);
  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    // Keep the room's width in view on tall phone screens.
    camera.fov = camera.aspect < 1 ? Math.min(62, view.fov / camera.aspect) : view.fov;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(sharpness);
    renderer.setSize(innerWidth, innerHeight);
  };
  addEventListener('resize', resize);
  resize();

  const { solid, backWall } = buildRoom(scene);
  const work = await buildExhibit(scene, solid, backWall);
  lightWork(scene, work.getCenter(new Vector3()));
  solid.updateMatrixWorld(true);

  // The controller expects a controls object; ours never takes input.
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = false;

  // Walking is relative to the camera, so place it before the person is created.
  const focus = new Vector3();
  const offset = new Vector3();
  let ahead = view.far.ahead;
  const frame = () => {
    camera.position.copy(focus).add(offset);
    camera.lookAt(focus.x, focus.y + 0.9, focus.z - ahead);
  };
  offset.copy(view.far);
  frame();
  const player = await buildPerson({ scene, camera, controls, solid });

  const at = new Vector3();
  const last = new Vector3();
  const wanted = new Vector3();
  const locate = () => {
    player.playerModel.getWorldPosition(at);
    const dx = Math.max(work.min.x - at.x, 0, at.x - work.max.x);
    return Math.hypot(dx, Math.max(at.z - work.max.z, 0));
  };
  locate();
  last.copy(at);
  focus.copy(at);

  const timer = new Timer();
  let frames = 0, since = 0, fps = 0;
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.1);
    player.update(dt);
    const distance = locate();
    updateZones(at.x, at.z, distance, at.distanceTo(last) > 0.2 * dt);
    last.copy(at);

    const ease = 1 - Math.exp(-view.follow * dt);
    focus.lerp(at, ease);
    const near = MathUtils.smoothstep(gallery.state.nearness, 0.4, 1);
    offset.lerp(wanted.copy(view.far).lerp(view.near, near), ease * 0.5);
    ahead += (MathUtils.lerp(view.far.ahead, view.near.ahead, near) - ahead) * ease * 0.5;
    frame();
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

  enter.disabled = false;
  enter.textContent = 'Enter';
  enter.addEventListener('click', () => {
    $('intro').classList.add('gone');
    enter.blur();
    player.setBindKeyboardEvents(true);
    enterGallery();
  }, { once: true });
  window.gallery = gallery; // handy in the browser console
}

start().catch((error) => {
  console.error(error);
  enter.textContent = 'Could not load the gallery';
});
