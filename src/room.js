import { BoxGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, SpotLight } from 'three';
import { light, room, step } from './design.js';

const box = (w, h, d, color, x, y, z) => {
  const mesh = new Mesh(new BoxGeometry(w, h, d), new MeshStandardMaterial({ color, roughness: 0.95, dithering: true }));
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

// Returns the visible room and a separate group of plain boxes used only for collisions.
export function buildRoom(scene) {
  const { width: w, depth: d, wallHeight: h, wallThickness: t } = room;
  const visible = new Group();
  const solid = new Group();
  scene.background = new Color(room.background);

  const floor = box(w + 2 * t, 0.2, d + 2 * t, room.floorColor, 0, -0.1, 0);
  const wall = (ww, wd, x, z, height = h) => {
    visible.add(box(ww, height, wd, room.wallColor, x, height / 2, z));
    solid.add(box(ww, h, wd, 0, x, h / 2, z));
  };
  visible.add(floor);
  solid.add(floor.clone());
  wall(w + 2 * t, t, 0, -(d + t) / 2);
  wall(w + 2 * t, t, 0, (d + t) / 2, room.frontWallHeight);
  wall(t, d, -(w + t) / 2, 0);
  wall(t, d, (w + t) / 2, 0);
  if (step) {
    const platform = box(step.width, step.height, step.depth, step.color, 0, step.height / 2, -d / 2 + step.depth / 2);
    visible.add(platform);
    solid.add(platform.clone());
  }
  scene.add(visible);

  scene.add(new HemisphereLight(light.sky, light.ground, light.ambient));
  const key = new DirectionalLight(0xffffff, light.key);
  key.position.set(light.keyFrom.x, light.keyFrom.y, light.keyFrom.z);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const reach = Math.max(w, d) / 2 + 2;
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 40 });
  key.shadow.normalBias = 0.04;
  scene.add(key);
  return { solid, backWall: -d / 2 };
}

export function lightWork(scene, centre) {
  if (!light.spot) return;
  const spot = new SpotLight(0xffffff, light.spot, 0, Math.PI / 7, 0.6);
  spot.position.set(centre.x, room.wallHeight + 1.5, centre.z + 4);
  spot.target.position.copy(centre);
  scene.add(spot, spot.target);
}
