import { Box3, BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { exhibit } from './design.js';

const material = () => new MeshStandardMaterial({ color: exhibit.color, roughness: exhibit.roughness, metalness: exhibit.metalness });

const load = {
  async placeholder() {
    const group = new Group();
    const part = (geometry, x, y, z, m = material()) => {
      const mesh = new Mesh(geometry, m);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    part(new BoxGeometry(3.2, 2, 0.35), 0, 1, 0);
    for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) {
      const knob = part(new CylinderGeometry(0.13, 0.15, 0.12, 20), -1.25 + col * 0.5, 0.45 + row * 0.55, 0.22,
        new MeshStandardMaterial({ color: (row + col) % 4 ? 0xd8d4ca : 0xe07a3f, roughness: 0.5 }));
      knob.rotation.x = Math.PI / 2;
    }
    return group;
  },
  async stl(url) {
    const { STLLoader } = await import('three/addons/loaders/STLLoader.js');
    const geometry = await new STLLoader().loadAsync(url);
    if (exhibit.zUp) geometry.rotateX(-Math.PI / 2);
    geometry.computeVertexNormals();
    return new Mesh(geometry, material());
  },
  async glb(url) {
    return (await new GLTFLoader().loadAsync(url)).scene;
  },
  async image(url) {
    const texture = await new TextureLoader().loadAsync(url);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    const { width, height } = texture.image;
    return new Mesh(new PlaneGeometry(width / height, 1), new MeshBasicMaterial({ map: texture, toneMapped: false }));
  },
};

// Loads the work, scales it, hangs it on the back wall and returns its box in the room.
export async function buildExhibit(scene, solid, backWall) {
  if (exhibit.kind === 'none') {
    return new Box3(new Vector3(exhibit.x - 1.6, exhibit.bottom, backWall), new Vector3(exhibit.x + 1.6, exhibit.bottom + exhibit.height, backWall + 0.4));
  }
  const work = new Group();
  const model = await load[exhibit.kind](import.meta.env.BASE_URL + exhibit.file);
  model.rotation.y += (exhibit.rotateY * Math.PI) / 180;
  work.add(model);
  const size = new Box3().setFromObject(work).getSize(new Vector3());
  work.scale.setScalar(exhibit.height / size.y);
  const box = new Box3().setFromObject(work);
  work.position.set(
    exhibit.x - (box.min.x + box.max.x) / 2,
    exhibit.bottom - box.min.y,
    backWall + 0.02 - box.min.z,
  );
  work.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = exhibit.kind !== 'image'; });
  scene.add(work);

  box.setFromObject(work);
  // One plain box stands in for the work in collisions, so a detailed STL costs nothing to walk near.
  const s = box.getSize(new Vector3());
  const blocker = new Mesh(new BoxGeometry(s.x, box.max.y, Math.max(s.z, 0.05)), new MeshBasicMaterial());
  box.getCenter(blocker.position).setY(box.max.y / 2);
  solid.add(blocker);
  return box;
}
