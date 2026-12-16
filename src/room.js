import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';

// Plain boxes used only for collisions, never drawn. What you see is built in src/space.js.
export function buildSolid({ width: w, depth: d, height: h, niches }, blocks = []) {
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
  // The right wall is as thick as its small rooms are deep, with a gap for each
  const { width, depth, at } = niches, middle = w / 2 + depth / 2;
  let from = -d / 2;
  for (const z of [...at, d / 2 + width / 2]) {
    const to = z - width / 2;
    box(depth, h, to - from, middle, h / 2, (from + to) / 2);
    if (z <= d / 2) box(depth, h - niches.height, width, middle, (h + niches.height) / 2, z); // above the opening
    from = z + width / 2;
  }
  box(depth, 0.2, d, middle, -0.1, 0);
  box(t, h, d, w / 2 + depth + t / 2, h / 2, 0);
  for (const b of blocks) box(b.width, h, b.depth, b.x, h / 2, b.z);
  return { solid, backWall: -d / 2 };
}
