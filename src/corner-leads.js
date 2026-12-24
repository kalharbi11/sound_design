import { CatmullRomCurve3, CubicBezierCurve3, Matrix4, Vector3 } from 'three';
import { paint } from './corner-sets.js';
import { CORNER } from './plan.js';

// The short leads between the things in the corner. The long ones that come down from the ceiling are in src/overhead.js.
//
// from, to  'rack 5' is a socket of the thing that is called rack in src/corner-pile.js, 'set back' the one on its back, a point
//           is a place out of sight, and { lie: [point, degrees] } a plug that lies on the floor
// sag       the lead hangs between its ends; how far its middle drops, in metres
// via       or the points it runs along. Points are metres from the corner: along the back wall, up, along the left wall
const FLOOR = 0.005;
const LEADS = [
  // Patched on the rack: its sockets 4-19 are the upper row, 20-35 the lower one
  { from: 'rack 5', to: 'rack 24', color: 'red', sag: 0.03 },
  { from: 'rack 8', to: 'rack 13', color: 'cord', sag: 0.05 },
  { from: 'rack 3', to: 'rack 10', color: 'ochre', sag: 0.05 },
  { from: 'rack 15', to: 'rack 36', color: 'slate', sag: 0.07 },
  { from: 'rack 33', to: 'rack 37', color: 'rubber', sag: 0.09 },
  { from: 'rack 34', to: 'rack 39', color: 'red', sag: 0.12 },
  { from: 'rack 1', to: 'rack 20', color: 'rubber', via: [[2.72, 0.93, 0.8], [2.7, 0.83, 0.82]] },
  { from: 'top osc 1', to: 'rack 19', color: 'cord', via: [[3.12, 1.96, 0.77], [3.3, 1.8, 0.74], [3.37, 1.45, 0.74], [3.36, 1.02, 0.77], [3.31, 0.84, 0.75]] },
  // From the big oscillator to the round tube beside it
  { from: 'beat 1', to: 'scope 0', color: 'red', sag: 0.05 },
  { from: 'beat 0', to: 'scope 1', color: 'rubber', sag: 0.08 },
  { from: 'left scope 0', to: 'left filter 1', color: 'ochre', sag: 0.03 },
  { from: 'left scope 3', to: 'left filter 0', color: 'rubber', sag: 0.05 },
  { from: 'left osc 1', to: [0.5, 0.3, 1.36], color: 'rubber', thick: 0.0032, via: [[0.86, 1.64, 1.72], [0.9, 1.5, 1.54], [0.88, 1.1, 1.44], [0.76, 0.55, 1.42]] },
  // One hangs over the edge of the trolley, plugged into nothing
  { from: 'left meter 1', to: { lie: [[0.785, 0.4, 3.4], 0], down: true }, color: 'red', via: [[0.64, 0.765, 3.35], [0.735, 0.752, 3.385], [0.775, 0.7, 3.4], [0.785, 0.55, 3.4]] },
  // On the floor. Everything runs off one strip of sockets, and the strip off nothing
  { from: 'low counter 0', to: 'low noise 1', color: 'slate', sag: 0.05 },
  { from: 'low noise 0', to: 'beat 2', color: 'rubber', via: [[1.96, 0.05, 2.62], [2.02, FLOOR, 2.42], [1.77, FLOOR, 2.14], [1.72, FLOOR, 1.7], [1.62, FLOOR, 1.35], [1.8, FLOOR, 1.05], [1.93, 0.12, 0.83], [2.0, 0.34, 0.74]] },
  { from: 'strip 0', to: [0.55, 0.05, 1.5], color: 'cord', thick: 0.0042, mains: true, via: [[1.22, 0.05, 1.86], [1.08, FLOOR, 1.92], [0.95, FLOOR, 1.78], [0.72, FLOOR, 1.62]] },
  { from: 'strip 1', to: [1.7, 0.05, 0.8], color: 'rubber', thick: 0.0042, mains: true, via: [[1.36, 0.06, 1.62], [1.4, FLOOR, 1.5], [1.58, FLOOR, 1.36], [1.68, FLOOR, 1.02]] },
  { from: 'strip 3', to: [2.0, 0.05, 1.5], color: 'rubber', thick: 0.0042, mains: true, via: [[1.52, 0.05, 1.6], [1.66, FLOOR, 1.56], [1.8, FLOOR, 1.63]] },
  { from: 'strip 4', to: 'low counter back', color: 'slate', thick: 0.0038, mains: true, via: [[1.52, 0.055, 1.78], [1.44, FLOOR, 1.96], [1.2, FLOOR, 2.0], [1.16, FLOOR, 2.12], [1.22, 0.1, 2.2]] },
  { from: { lie: [[2.36, 0.014, 2.62], 28] }, to: [1.48, 0.02, 1.66], color: 'cord', thick: 0.0046, mains: true, via: [[2.2, FLOOR, 2.58], [2.02, FLOOR, 2.36], [2.1, FLOOR, 2.12], [1.86, FLOOR, 1.98], [1.6, FLOOR, 1.82]] },
  { from: 'turned back', to: [4.0, 0.03, 0.75], color: 'rubber', thick: 0.004, via: [[3.24, 0.06, 1.78], [3.32, FLOOR, 1.95], [3.6, FLOOR, 1.86], [3.52, FLOOR, 1.5], [3.72, FLOOR, 1.22], [3.98, FLOOR, 1.02]] },
];

const DOWN = new Vector3(0, -1, 0), spot = ([u, y, v]) => new Vector3(CORNER.x + u, y, CORNER.z + v);

/** Builds them with the kit. plugs: { name: [{ at, out }] }, backs: { name: { at, out } }. Returns [{ from, to }] their vertices, with a hull each. */
export function buildLeads(k, { plugs, backs }) {
  k.begin(new Matrix4(), 50);
  const end = (what) => {
    if (Array.isArray(what)) return { at: spot(what) };
    if (what.lie) { const a = what.lie[1] * Math.PI / 180; return { at: spot(what.lie[0]), out: what.down ? new Vector3(0, 1, 0) : new Vector3(-Math.cos(a), 0, -Math.sin(a)), loose: true }; }
    const name = what.slice(0, what.lastIndexOf(' ')), which = what.slice(name.length + 1);
    return which === 'back' ? backs[name] : plugs[name][which];
  };
  return LEADS.map(({ from, to, color, sag, via, thick = 0.0024, mains }) => {
    const first = k.out.position.length / 3, ends = [end(from), end(to)], long = mains ? 0.042 : 0.026, wide = mains ? 0.0135 : 0.0048;
    const [a, b] = ends.map(({ at, out }) => {
      if (!out) return at;
      const to = (d) => at.clone().addScaledVector(out, d).toArray();
      k.sweep([to(-0.004), to(-0.002), to(long * 0.55), to(long * 0.62), to(long)], [thick * 0.6, wide, wide * 0.92, wide * 0.6, thick], mains ? paint('bakelite', 1.6) : paint(color, 0.8), { sides: 8 });
      return at.clone().addScaledVector(out, long * 0.95);
    });
    // The prongs of a plug that is in nothing
    ends.forEach(({ at, out, loose }) => {
      if (!loose) return;
      const side = new Vector3().crossVectors(out, Math.abs(out.y) > 0.5 ? new Vector3(1, 0, 0) : DOWN).normalize();
      for (const s of mains ? [-0.0065, 0.0065] : [0]) k.sweep([0, -0.019].map((d) => at.clone().addScaledVector(out, d).addScaledVector(side, s).toArray()), mains ? 0.0022 : 0.0018, paint('chrome'), { sides: 6 });
    });
    const stiff = (i, d) => (ends[i].out ? [[a, b][i].clone().addScaledVector(ends[i].out, d)] : []);
    let curve;
    if (via) {
      const points = [a, ...stiff(0, 0.02), ...via.map(spot), ...stiff(1, 0.02), b];
      curve = new CatmullRomCurve3(points, false, 'centripetal');
    } else {
      const far = 0.03 + a.distanceTo(b) * 0.25, drop = sag * 4 / 3;
      curve = new CubicBezierCurve3(a, a.clone().addScaledVector(ends[0].out, far).addScaledVector(DOWN, drop), b.clone().addScaledVector(ends[1].out, far).addScaledVector(DOWN, drop), b);
    }
    const steps = Math.max(12, Math.min(64, Math.round(curve.getLength() / 0.035)));
    k.sweep(curve.getSpacedPoints(steps).map((p) => p.toArray()), thick, paint(color), { sides: 5 });
    return { from: first, to: k.out.position.length / 3, thin: true };
  });
}
