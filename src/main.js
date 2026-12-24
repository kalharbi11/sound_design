import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, Timer, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { view } from './design.js';
import { buildExhibit } from './exhibit.js';
import { lookAround } from './look-around.js';
import { pointAt } from './panels.js';
import { buildPerson } from './person.js';
import { buildSolid } from './room.js';
import space from './space.js';
import { buildViewer } from './viewer.js';
import { enterGallery, gallery, updateZones } from './zones.js';
import './sound/index.js';

const $ = (id) => document.getElementById(id);
const debug = new URLSearchParams(location.search).has('debug');
const enter = $('enter');
const mouse = matchMedia('(pointer: fine)').matches;
document.body.classList.toggle('touch', !mouse);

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

  renderer.toneMappingExposure = space.exposure ?? 1;
  const { solid, backWall } = buildSolid(space.room, space.blocks);
  const animate = await space.build({ scene, renderer, camera });
  await buildExhibit(scene, solid, backWall);
  const corner = { x: -space.room.width / 2, z: backWall }; // the zones' centre: far left, seen from the start
  solid.updateMatrixWorld(true);

  // The controller expects a controls object; ours never takes input.
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = false;

  // Walking follows the camera, so place it before the person is created.
  let player;
  const viewer = buildViewer({
    opened() { player.setBindKeyboardEvents(false); },
    closed() {
      player.setBindKeyboardEvents(true);
      if (mouse) head.capture();
    },
  });
  const open = (x, y) => {
    const panel = gallery.state.entered && !viewer.open && pointAt(space.panels, camera, x, y);
    if (panel) viewer.show(panel.work);
    return !!panel;
  };
  const head = lookAround(camera, renderer.domElement, open);
  camera.position.set(space.start.x, view.eyeHeight, space.start.z);
  head.apply();
  player = await buildPerson({ scene, camera, controls, solid, start: space.start });

  const at = new Vector3();
  const last = new Vector3();
  player.playerModel.getWorldPosition(at);
  last.copy(at);
  let eyes = at.y;

  const timer = new Timer();
  const hint = $('hint');
  let pointed = null;
  // The panel the visitor is pointing at brightens, and its name shows under the dot
  const point = () => {
    const next = mouse && gallery.state.entered && !viewer.open ? pointAt(space.panels, camera, head.pointer.x, head.pointer.y) : null;
    if (next === pointed) return;
    if (pointed) pointed.pointed = false;
    if (next) { next.pointed = true; hint.lastElementChild.textContent = `Click to open ${next.work.title}`; }
    pointed = next;
    hint.classList.toggle('on', !!next);
    renderer.domElement.style.cursor = next ? 'pointer' : '';
  };
  let frames = 0, since = 0, fps = 0, skip = 0;
  let fixed = null; // tools/shots.mjs: { x, y, z, yaw, pitch } in metres and degrees, instead of the visitor's own eyes
  renderer.setAnimationLoop((now) => {
    // Behind an open page a quarter of the frames is enough, which leaves the computer to the page.
    if (viewer.open && ++skip % 4) return;
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.1);
    player.update(dt);
    player.playerModel.getWorldPosition(at);
    if (fixed) at.set(fixed.x, at.y, fixed.z);
    updateZones(at.x, at.z, corner, at.distanceTo(last) > 0.2 * dt);
    last.copy(at);

    eyes += (at.y - eyes) * (1 - Math.exp(-12 * dt));
    camera.position.set(at.x, eyes + view.eyeHeight, at.z);
    if (fixed) {
      camera.position.y = fixed.y ?? view.eyeHeight;
      head.angle.set(fixed.pitch * Math.PI / 180, fixed.yaw * Math.PI / 180, 0);
    }
    head.apply();
    camera.updateMatrixWorld();
    point();
    animate?.(timer.getElapsed(), dt);
    renderer.render(scene, camera);

    frames++;
    since += timer.getDelta();
    if (since >= 2) {
      fps = frames / since;
      frames = since = 0;
      // Slow graphics: draw fewer pixels rather than fewer frames.
      if (fps < 40 && !navigator.webdriver && !viewer.open && sharpness > 0.6 && !document.hidden) { sharpness = Math.max(0.6, sharpness * 0.8); resize(); }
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
    $('help').classList.add('in');
    hint.hidden = !mouse;
    player.setBindKeyboardEvents(true);
    if (mouse) head.capture();
    enterGallery();
  }, { once: true });
  // E or Enter does what a click does
  addEventListener('keydown', (e) => { if (['KeyE', 'Enter'].includes(e.code) && !e.repeat && !viewer.open) open(head.pointer.x, head.pointer.y); });
  window.gallery = gallery; // handy in the browser console
  if (debug) {
    const gl = renderer.getContext(), pixel = new Uint8Array(4);
    window.shots = {
      look(place) { fixed = place; },
      picture() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
      /** Average milliseconds the graphics card needs for one frame from here */
      time(count = 60) {
        const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        renderer.render(scene, camera); wait();
        const from = performance.now();
        for (let i = 0; i < count; i++) renderer.render(scene, camera);
        wait();
        return (performance.now() - from) / count;
      },
      get info() { return { draws: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures }; },
    };
  }
}

start().catch((error) => {
  console.error(error);
  enter.textContent = 'Could not load the gallery';
});
