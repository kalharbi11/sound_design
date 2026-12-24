import { Matrix4, Vector3 } from 'three';

// Shapes for the things in the corner (src/corner-sets.js). Everything goes into one mesh.
// Nearly all of it is one shape: a skin drawn over a row of rounded rectangles, from the edge of the glass, over the front, to
// the back. A knob is the same with circles.
//
// In a thing's own space x is right, y up and z out of its front, in metres.
// A paint is { color: [r, g, b], sheen, blur, kind }: see FINISHES in src/corner-sets.js.

const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), p = new Vector3(), n = new Vector3(), t = new Vector3(), side = new Vector3();
const NONE = [0, 0, 0, 0]; // the empty first corner of the printed sheet
const apart = (ring, j) => Math.abs(ring[j][0] - ring[j + 1][0]) + Math.abs(ring[j][1] - ring[j + 1][1]) > 1e-4; // else the triangle has no size

export function kit() {
  const out = { position: [], normal: [], uv: [], flow: [], color: [], finish: [], index: [] };
  const glass = { position: [], normal: [], uv: [], screen: [], index: [] };
  let matrix = new Matrix4(), offset = 0; // offset: so no two things share their stains

  const put = (paint, open, wear, u, v, along, across) => {
    p.applyMatrix4(matrix);
    n.transformDirection(matrix);
    out.position.push(p.x, p.y, p.z);
    out.normal.push(n.x, n.y, n.z);
    out.uv.push(u, v);
    out.flow.push(along + offset, across + offset * 0.7);
    const [r, g, b] = paint.color;
    out.color.push(Math.sqrt(r) * 255, Math.sqrt(g) * 255, Math.sqrt(b) * 255, open * 255);
    out.finish.push(paint.sheen * 100, paint.blur * 255, paint.kind ?? 0, wear * 255);
    return out.position.length / 3 - 1;
  };

  // The points around a rounded rectangle, anticlockwise seen from the front, each with the direction it faces in the plane.
  // Every ring of one skin has the same number of points: `corner` steps in each corner, across and high along the sides.
  const around = ({ w, h, r, x = 0, y = 0, bulge = 0 }, corner, across, high) => {
    r = Math.min(r, w / 2, h / 2);
    const points = [], hw = w / 2, hh = h / 2;
    for (let q = 0; q < 4; q++) {
      const cx = (q === 0 || q === 3 ? 1 : -1) * (hw - r), cy = (q < 2 ? 1 : -1) * (hh - r);
      for (let i = 0; i <= corner; i++) {
        const a = (q + i / corner) * Math.PI / 2;
        points.push([cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]);
      }
      const count = q % 2 ? high : across, [ax, ay, nx, ny] = points.at(-1);
      const bx = q === 0 ? -(hw - r) : q === 2 ? hw - r : ax, by = q === 1 ? -(hh - r) : q === 3 ? hh - r : ay;
      for (let i = 1; i < count; i++) points.push([ax + (bx - ax) * i / count, ay + (by - ay) * i / count, nx, ny]);
    }
    points.push([...points[0]]);
    for (const at of points) {
      const [px, py] = at;
      if (bulge) { at[0] = px * (1 + bulge * (1 - (py / hh) ** 2)); at[1] = py * (1 + bulge * (1 - (px / hw) ** 2)); }
      at[0] += x; at[1] += y;
    }
    return points;
  };

  /**
   * rings: [width, height, radius, z, { x, y, bulge, open, wear, hard }]. open: 0-1, how much light gets there. wear: 0-1, how
   * often it was knocked. Edges are smooth unless they are sharp or `hard`.
   * corner: steps in each rounded corner. step: longest side of a triangle. print: { at: [u0, v0, u1, v1], w, h, x, y }, a part
   * of the printed sheet laid over an area of the front.
   */
  const loft = (rings, paint, { corner = 3, step = 0.14, print, flutes = 0 } = {}) => {
    const all = rings.map(([w, h, r, z, more]) => ({ w: Math.max(w, 1e-5), h: Math.max(h, 1e-5), r, z, open: 1, wear: 0, ...more }));
    // Long stretches front to back get rings in between, so light can fall off along them
    const list = [];
    all.forEach((a, i) => {
      const b = all[i - 1];
      if (b) {
        const far = Math.max(Math.abs(a.z - b.z), Math.abs(a.w - b.w) / 2, Math.abs(a.h - b.h) / 2), cuts = Math.min(8, Math.ceil(far / step));
        for (let k = 1; k < cuts; k++) {
          const mix = (key) => (b[key] ?? 0) + ((a[key] ?? 0) - (b[key] ?? 0)) * k / cuts;
          list.push({ w: mix('w'), h: mix('h'), r: mix('r'), z: mix('z'), x: mix('x'), y: mix('y'), bulge: mix('bulge'), open: mix('open'), wear: Math.min(a.wear, b.wear) });
        }
      }
      list.push(a);
    });
    const straight = (key) => Math.max(...list.map((a) => a[key] - 2 * Math.min(a.r, a.w / 2, a.h / 2)));
    const across = Math.min(9, Math.ceil((straight('w') - 1e-4) / step)), high = Math.min(9, Math.ceil((straight('h') - 1e-4) / step));
    const points = list.map((ring) => around(ring, corner, across, high)), count = points[0].length;
    if (flutes) points.forEach((ring, k) => { if (list[k].flute) ring.forEach((at, j) => { if (j % 2) { at[0] *= 1 - flutes; at[1] *= 1 - flutes; } }); });
    // Which way each strip between two rings faces
    const strips = list.slice(1).map((ring, k) => points[k].map(([ax, ay, nx, ny], j) => {
      t.set(points[k + 1][j][0] - ax, points[k + 1][j][1] - ay, ring.z - list[k].z);
      const length = t.length();
      t.cross(side.set(-ny, nx, 0)).normalize();
      return [t.x, t.y, t.z, length];
    }));
    const middle = Math.floor(corner / 2);
    const row = (k, before, after) => {
      const { z, open, wear } = list[k];
      let along = 0;
      const first = out.position.length / 3;
      const deep = list.slice(0, k).reduce((sum, _, i) => sum + strips[i][middle][3], 0);
      points[k].forEach(([x, y], j) => {
        if (j) along += Math.hypot(x - points[k][j - 1][0], y - points[k][j - 1][1]);
        n.set(0, 0, 0);
        for (const s of [before, after]) if (s) n.addScaledVector(side.fromArray(s[j]), s[j][3] ** 2 + 1e-12); // the wider strip decides, so narrow bevels shade round
        n.normalize();
        p.set(x, y, z);
        const [u0, v0, u1, v1] = print?.at ?? NONE;
        const u = print ? Math.min(1, Math.max(0, (x - (print.x ?? 0)) / print.w + 0.5)) : 0, v = print ? Math.min(1, Math.max(0, (y - (print.y ?? 0)) / print.h + 0.5)) : 0;
        put(paint, open, wear, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v, along, deep);
      });
      return first;
    };
    let last = row(0, null, strips[0]);
    for (let k = 0; k < strips.length; k++) {
      const next = strips[k + 1], [ax, ay, az] = strips[k][middle], [bx, by, bz] = next?.[middle] ?? [0, 0, 0];
      const sharp = next && (list[k + 1].hard || ax * bx + ay * by + az * bz < 0.45);
      const here = row(k + 1, strips[k], sharp ? null : next);
      for (let j = 0; j < count - 1; j++) {
        const a = last + j, b = here + j;
        if (apart(points[k + 1], j)) out.index.push(a, b, b + 1);
        if (apart(points[k], j)) out.index.push(a, b + 1, a + 1);
      }
      last = sharp ? row(k + 1, null, next) : here;
    }
  };

  const api = {
    out, glass, loft,
    plugs: [], // where a lead can go into the thing being built: { at, out }
    /** Everything built inside `build` is placed there: position, then turns around x, y and z. */
    place([x = 0, y = 0, z = 0], [rx = 0, ry = 0, rz = 0], build) {
      const outer = matrix;
      matrix = outer.clone().multiply(new Matrix4().makeTranslation(x, y, z));
      if (ry) matrix.multiply(new Matrix4().makeRotationY(ry));
      if (rx) matrix.multiply(new Matrix4().makeRotationX(rx));
      if (rz) matrix.multiply(new Matrix4().makeRotationZ(rz));
      const made = build();
      matrix = outer;
      return made;
    },
    /** Start on another thing, at this matrix */
    begin(at, number) { matrix = at; offset = number * 3.7; api.plugs = []; },
    /** A point and a direction of the thing being built, in the hall */
    where: (at, dir) => ({ at: new Vector3(...at).applyMatrix4(matrix), out: new Vector3(...dir).transformDirection(matrix) }),

    /** A block with its edges taken off */
    box([w, h, d], paint, { at = [0, 0, 0], bevel = 0.003, wear = 0.6, open = 1, print, step = 0.14, back = true, turn = [] } = {}) {
      api.place(at, turn, () => {
        const b = Math.min(bevel, w / 3, h / 3, d / 3), z = d / 2, x = { open, wear: 0 }, e = { open, wear };
        const face = (z, dir) => [[1e-5, 1e-5, 0, z, x], [w - 2 * b, h - 2 * b, 0, z, { ...e, wear: wear * 0.5 }]][dir > 0 ? 'slice' : 'toReversed']();
        loft([...face(z, 1), [w, h, 0, z - b, e], [w, h, 0, -z + b, e], ...(back ? face(-z, -1) : [])], paint, { corner: 1, step, print });
      });
    },
    /** Turned around z: [radius, z, { open, wear }] from the front to the back. */
    turned(profile, paint, { sides = 16, at = [0, 0, 0], turn = [], ...more } = {}) {
      api.place(at, turn, () => loft(profile.map(([r, z, extra]) => [r * 2, r * 2, r, z, extra]), paint, { corner: Math.max(1, Math.round(sides / 4)), step: 9, ...more }));
    },
    /** A cable, a handle or a rod along points. radius: one, [first, last] or one for each point */
    sweep(points, radius, paint, { sides = 6, open = 1 } = {}) {
      const path = points.map((at) => new Vector3(...at)), first = out.position.length / 3;
      X.set(0, 0, 0);
      let along = 0;
      path.forEach((at, i) => {
        Z.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize();
        if (!i) X.set(Math.abs(Z.y) > 0.9 ? 1 : 0, Math.abs(Z.y) > 0.9 ? 0 : 1, 0);
        else along += at.distanceTo(path[i - 1]);
        X.addScaledVector(Z, -X.dot(Z)).normalize();
        Y.crossVectors(Z, X);
        const r = !Array.isArray(radius) ? radius : radius.length === path.length ? radius[i] : radius[0] + (radius[1] - radius[0]) * i / (path.length - 1);
        for (let j = 0; j <= sides; j++) {
          const a = (j / sides) * Math.PI * 2;
          n.copy(X).multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a));
          p.copy(at).addScaledVector(n, r);
          put(paint, open, 0.2, 0, 0, along, j * 0.004);
        }
        if (!i) return;
        for (let j = 0; j < sides; j++) {
          const b = first + i * (sides + 1) + j, a = b - sides - 1;
          out.index.push(a, a + 1, b + 1, a, b + 1, b);
        }
      });
    },
    /** The glass of a tube. The picture covers it from edge to edge; `dome` is how far the middle stands out. */
    tube(screen, { w, h, r, dome, at = [0, 0, 0], bulge = 0.02 }) {
      const rows = dome > 0.001 ? 6 : 1, corner = 4, first = glass.position.length / 3;
      for (let k = 0; k <= rows; k++) {
        const s = k / rows, ring = around({ w: w * s || 1e-5, h: h * s || 1e-5, r: r * s ** 3, bulge: bulge * s }, corner, 5, 4);
        for (const [x, y] of ring) {
          const a = (2 * x) / w, b = (2 * y) / h, d = Math.max(a * a, b * b) * 0.5 + (a * a + b * b) * 0.25;
          p.set(x + at[0], y + at[1], at[2] + dome * (1 - d)).applyMatrix4(matrix);
          n.set(a * dome * 1.5 / w * 2, b * dome * 1.5 / h * 2, 1).normalize().transformDirection(matrix);
          glass.position.push(p.x, p.y, p.z);
          glass.normal.push(n.x, n.y, n.z);
          glass.uv.push(x / w + 0.5, y / h + 0.5);
          glass.screen.push(screen);
        }
        if (!k) continue;
        for (let j = 0; j < ring.length - 1; j++) {
          const b = first + k * ring.length + j, a = b - ring.length;
          if (k > 1) glass.index.push(a, b + 1, a + 1);
          glass.index.push(a, b, b + 1);
        }
      }
    },
  };
  return api;
}
