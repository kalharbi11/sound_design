import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';

// Plain boxes used only for collisions, never drawn. What you see is built by the look (src/looks/).
export function buildSolid({ width: w, depth: d, height: h }, blocks = []) {
  const solid = new Group();
  const material = new MeshBasicMaterial();
  const t = 0.5;
  const box = (ww, hh, dd, x, y, z) => {
    const mesh = new Mesh(new BoxGeometry(ww, hh, dd), material);
    mesh.position.set(x, y, z);
    solid.add(mesh);
  };
  box(w + 2 * t, 0.2, d + 2 * t, 0, -0.1, 0);
  box(w + 2 * t, h, t, 0, h / 2, -(d + t) / 2);
  box(w + 2 * t, h, t, 0, h / 2, (d + t) / 2);
  box(t, h, d, -(w + t) / 2, h / 2, 0);
  box(t, h, d, (w + t) / 2, h / 2, 0);
  for (const b of blocks) box(b.width, h, b.depth, b.x, h / 2, b.z);
  return { solid, backWall: -d / 2 };
}
