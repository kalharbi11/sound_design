import { BoxGeometry, InstancedMesh, Matrix4, Vector3 } from 'three';
import { CORNER } from './plan.js';

// The pile of old televisions and test equipment in the far left corner (CORNER in src/plan.js).
// PLACEHOLDER: plain boxes, so the cables and weeds have something to connect to until the real pile is built.

/** Things to bump into: { x, z, width, depth } in metres, along the walls' directions. */
export const blocks = [{ x: CORNER.x + 1.5, z: CORNER.z + 1.5, width: 3, depth: 3 }];

/**
 * Returns {
 *   meshes, update(time, dt, eye),
 *   sockets: [{ at, out }] where cables from the ceiling plug in: the point and the direction it faces (Vector3)
 *   footprints: [{ x, z, width, depth, turn }] what stands on the floor, for its shadow and the weeds around it (turn in radians)
 *   ledges: [{ x, y, z, width, depth, turn, kind }] flat tops where plants can sit: the middle of each, its size, turn in radians
 * }
 */
export function buildCorner({ material, renderer, random }) {
  // x and z from the corner, bottom, width, height, depth
  const parts = [[0.8, 0.8, 0, 1, 0.9, 0.9], [2.1, 0.7, 0, 0.9, 0.8, 0.8], [0.7, 2.2, 0, 0.8, 1, 0.9], [3.4, 0.6, 0, 0.8, 0.6, 0.7], [0.6, 3.5, 0, 0.7, 0.7, 0.8],
    [0.8, 0.8, 0.9, 0.8, 0.8, 0.8], [1.9, 0.7, 0.8, 0.7, 0.7, 0.7], [0.7, 2.1, 1, 0.7, 0.6, 0.8], [0.8, 0.9, 1.7, 0.7, 0.7, 0.6], [1.7, 0.6, 1.5, 0.6, 0.6, 0.6], [0.7, 0.8, 2.4, 0.6, 0.6, 0.5]];
  const mesh = new InstancedMesh(new BoxGeometry(), material({ surface: 'albedo = 0.08;' }), parts.length);
  const matrix = new Matrix4(), size = new Vector3();
  parts.forEach(([x, z, y, w, h, d], i) => mesh.setMatrixAt(i, matrix.makeTranslation(CORNER.x + x, y + h / 2, CORNER.z + z).scale(size.set(w, h, d))));
  mesh.frustumCulled = false;
  return {
    meshes: [mesh], update() {},
    sockets: parts.slice(3).map(([x, z, y, , h]) => ({ at: new Vector3(CORNER.x + x, y + h, CORNER.z + z), out: new Vector3(0, 1, 0) })),
    ledges: parts.map(([x, z, y, width, h, depth]) => ({ x: CORNER.x + x, y: y + h, z: CORNER.z + z, width, depth, turn: 0, kind: 'set' })),
    footprints: parts.filter(([, , y]) => y === 0).map(([x, z, , width, , depth]) => ({ x: CORNER.x + x, z: CORNER.z + z, width, depth, turn: 0 })),
  };
}
